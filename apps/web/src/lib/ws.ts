import type { WSMessage } from '@zedek/shared';

type Handler<T = unknown> = (payload: T) => void;

class WebSocketManager {
  private ws: WebSocket | null = null;
  private handlers = new Map<string, Set<Handler>>();
  private reconnectDelay = 2000;
  private reconnect = true;
  private connecting = false;

  connect() {
    if (typeof window === 'undefined' || this.ws?.readyState === WebSocket.OPEN || this.connecting) return;
    const url = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:3001/ws';
    this.connecting = true;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectDelay = 2000;
      this.connecting = false;
      this.emit('connected', {});
      console.log('✅ WS connected');
    };

    this.ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string) as WSMessage;
        this.emit(msg.type, msg.payload);
        this.emit('*', msg);
      } catch { /* ignore */ }
    };

    this.ws.onclose = () => {
      this.connecting = false;
      this.emit('disconnected', {});
      if (this.reconnect) {
        setTimeout(() => this.connect(), this.reconnectDelay);
        this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 30000);
      }
    };

    this.ws.onerror = () => { this.connecting = false; };
  }

  disconnect() { this.reconnect = false; this.ws?.close(); }

  on<T = unknown>(event: string, handler: Handler<T>): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler as Handler);
    return () => this.handlers.get(event)?.delete(handler as Handler);
  }

  private emit(event: string, payload: unknown) {
    this.handlers.get(event)?.forEach(h => h(payload));
  }

  get isConnected() { return this.ws?.readyState === WebSocket.OPEN; }
}

export const wsManager = typeof window !== 'undefined' ? new WebSocketManager() : null as unknown as WebSocketManager;
