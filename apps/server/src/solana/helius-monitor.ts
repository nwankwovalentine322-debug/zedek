import WebSocket from 'ws';
import { EventEmitter } from 'events';

export class HeliusMonitor extends EventEmitter {
  private ws: WebSocket | null = null;
  private isRunning = false;
  private reconnectDelay = 3000;
  private readonly wsUrl: string;

  constructor() {
    super();
    const key = process.env.HELIUS_API_KEY;
    this.wsUrl = key
      ? `wss://mainnet.helius-rpc.com/?api-key=${key}`
      : 'wss://api.mainnet-beta.solana.com';
  }

  start() { this.isRunning = true; this.connect(); }
  stop()  { this.isRunning = false; this.ws?.close(); this.ws = null; }

  private connect() {
    if (!this.isRunning) return;
    console.log('🔌 Connecting to Helius RPC WS...');
    this.ws = new WebSocket(this.wsUrl);

    this.ws.on('open', () => {
      console.log('✅ Helius RPC WS connected');
      this.reconnectDelay = 3000;
      this.ws?.send(JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'logsSubscribe',
        params: [{ mentions: ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'] }, { commitment: 'confirmed' }],
      }));
    });

    this.ws.on('message', (data: WebSocket.Data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.method === 'logsNotification') {
          const logs: string[] = msg.params?.result?.value?.logs ?? [];
          const sig: string | undefined = msg.params?.result?.value?.signature;
          const hasErr = msg.params?.result?.value?.err;
          if (!hasErr && sig && logs.some((l: string) => l.includes('InitializeMint'))) {
            this.emit('potential_new_mint', { signature: sig, slot: msg.params?.result?.context?.slot ?? 0 });
          }
        }
      } catch { /* ignore */ }
    });

    this.ws.on('close', () => {
      if (this.isRunning) setTimeout(() => this.connect(), this.reconnectDelay);
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 30000);
    });

    this.ws.on('error', (err: Error) => console.error('Helius WS error:', err.message));
  }
}
