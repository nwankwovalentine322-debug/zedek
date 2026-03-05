import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { SolanaToken } from '@zedek/shared';

export class PumpFunMonitor extends EventEmitter {
  private ws: WebSocket | null = null;
  private reconnectDelay = 3000;
  private isRunning = false;
  private readonly WS_URL = 'wss://pumpportal.fun/api/data';

  start() { this.isRunning = true; this.connect(); }
  stop()  { this.isRunning = false; this.ws?.close(); this.ws = null; }

  private connect() {
    if (!this.isRunning) return;
    console.log('🔌 Connecting to Pump.fun WS...');
    this.ws = new WebSocket(this.WS_URL);

    this.ws.on('open', () => {
      console.log('✅ Pump.fun WS connected');
      this.reconnectDelay = 3000;
      this.ws?.send(JSON.stringify({ method: 'subscribeNewToken' }));
      this.emit('connected');
    });

    this.ws.on('message', async (data: WebSocket.Data) => {
      try {
        const event = JSON.parse(data.toString());
        if (event.txType === 'create' && event.mint) {
          await this.handleNewToken(event);
        }
      } catch { /* ignore */ }
    });

    this.ws.on('close', () => {
      console.log('🔴 Pump.fun WS disconnected');
      if (this.isRunning) setTimeout(() => this.connect(), this.reconnectDelay);
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 30000);
    });

    this.ws.on('error', (err: Error) => console.error('Pump.fun WS error:', err.message));
  }

  private async handleNewToken(event: Record<string, unknown>) {
    let meta: Record<string, unknown> = {};
    if (event.uri && typeof event.uri === 'string') {
      try {
        const res = await fetch(event.uri, { signal: AbortSignal.timeout(5000) });
        if (res.ok) meta = await res.json() as Record<string, unknown>;
      } catch { /* metadata optional */ }
    }

    const token: Omit<SolanaToken, 'id' | 'created_at'> = {
      mint:        (event.mint as string),
      name:        (event.name as string) || (meta.name as string) || 'Unknown',
      symbol:      (event.symbol as string) || (meta.symbol as string) || 'UNKNOWN',
      description: (event.description as string) || (meta.description as string),
      image_url:   (meta.image as string),
      website:     (meta.website as string),
      twitter:     (meta.twitter as string),
      telegram:    (meta.telegram as string),
      source:      'pump_fun',
      metadata: {
        signature:               event.signature,
        initial_sol:             event.solAmount,
        market_cap_sol:          event.marketCapSol,
        bonding_curve:           event.bondingCurveKey,
        v_sol_in_bonding_curve:  event.vSolInBondingCurve,
        trader:                  event.traderPublicKey,
      },
    };
    this.emit('new_token', token);
  }
}
