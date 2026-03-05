import WebSocket, { WebSocketServer } from 'ws';
import { IncomingMessage } from 'http';
import { WSMessage, SolanaToken, LiquidityPool, TokenAlert } from '@zedek/shared';
import { v4 as uuidv4 } from 'uuid';

interface Client {
  id: string;
  ws: WebSocket;
  lastPing: number;
}

export class WSBroadcaster {
  private clients = new Map<string, Client>();
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  constructor(wss: WebSocketServer) {
    wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
      const id = uuidv4();
      this.clients.set(id, { id, ws, lastPing: Date.now() });
      console.log(`🔗 WS connect: ${id} (total: ${this.clients.size})`);

      this.send(id, { type: 'ping', payload: { client_id: id }, timestamp: new Date().toISOString() });

      ws.on('message', (data: WebSocket.Data) => {
        try {
          const msg = JSON.parse(data.toString()) as WSMessage;
          if (msg.type === 'pong') {
            const c = this.clients.get(id);
            if (c) c.lastPing = Date.now();
          }
        } catch { /* ignore */ }
      });

      ws.on('close', () => { this.clients.delete(id); console.log(`❌ WS disconnect: ${id}`); });
      ws.on('pong', () => { const c = this.clients.get(id); if (c) c.lastPing = Date.now(); });
      ws.on('error', (e: Error) => console.error(`WS error ${id}:`, e.message));
    });

    this.pingTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, c] of this.clients) {
        if (now - c.lastPing > 60000) { c.ws.terminate(); this.clients.delete(id); }
        else if (c.ws.readyState === WebSocket.OPEN) c.ws.ping();
      }
    }, 30000);
  }

  broadcast(msg: WSMessage): number {
    const payload = JSON.stringify(msg);
    let sent = 0;
    for (const [, c] of this.clients) {
      if (c.ws.readyState === WebSocket.OPEN) { c.ws.send(payload); sent++; }
    }
    return sent;
  }

  send(clientId: string, msg: WSMessage): void {
    const c = this.clients.get(clientId);
    if (c?.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
  }

  broadcastNewToken(token: SolanaToken, pool?: LiquidityPool | null) {
    this.broadcast({ type: 'new_token', payload: { token, pool }, timestamp: new Date().toISOString(), id: uuidv4() });
  }

  broadcastAlert(alert: TokenAlert) {
    this.broadcast({ type: 'new_alert', payload: { alert }, timestamp: new Date().toISOString(), id: uuidv4() });
  }

  getStats() {
    return { connected_clients: this.clients.size };
  }

  shutdown() {
    if (this.pingTimer) clearInterval(this.pingTimer);
    for (const [, c] of this.clients) c.ws.close();
  }
}
