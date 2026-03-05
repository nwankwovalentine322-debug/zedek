import axios from 'axios';
import type { Thread, Message, SolanaToken, LiquidityPool, TokenAlert } from '@zedek/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

const api = axios.create({ baseURL: API_BASE, timeout: 30000 });

export const threadApi = {
  list: () => api.get<{ data: Thread[] }>('/threads').then(r => r.data.data),
  create: (title?: string) => api.post<{ data: Thread }>('/threads', { title }).then(r => r.data.data),
  get: (id: string) => api.get<{ data: Thread }>(`/threads/${id}`).then(r => r.data.data),
  delete: (id: string) => api.delete(`/threads/${id}`),
  updateTitle: (id: string, title: string) => api.patch<{ data: Thread }>(`/threads/${id}/title`, { title }).then(r => r.data.data),
  getMessages: (id: string, limit = 50) => api.get<{ data: Message[] }>(`/threads/${id}/messages?limit=${limit}`).then(r => r.data.data),

  async *streamChat(threadId: string, message: string): AsyncGenerator<{ type: 'chunk' | 'done' | 'error'; content?: string; error?: string; message_id?: string }> {
    const resp = await fetch(`${API_BASE}/threads/${threadId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ message }),
    });
    if (!resp.ok) throw new Error(`Chat failed: ${resp.status}`);
    const reader = resp.body?.getReader();
    if (!reader) throw new Error('No response body');
    const dec = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const data = JSON.parse(line.slice(6));
          yield data;
          if (data.type === 'done') return;
        } catch { /* skip */ }
      }
    }
  },
};

export const tokenApi = {
  list: (limit = 20, offset = 0) =>
    api.get<{ data: SolanaToken[]; meta: { total: number; has_more: boolean } }>(`/tokens?limit=${limit}&offset=${offset}`).then(r => r.data),
  get: (mint: string) =>
    api.get<{ data: { token: SolanaToken; pool: LiquidityPool | null } }>(`/tokens/${mint}`).then(r => r.data.data),
  analyze: (mint: string) => api.post(`/tokens/${mint}/analyze`).then(r => r.data.data),
  getAlerts: (limit = 20, offset = 0) =>
    api.get<{ data: TokenAlert[]; meta: { total: number; unread_count: number; has_more: boolean } }>(`/tokens/alerts/feed?limit=${limit}&offset=${offset}`).then(r => r.data),
  markRead: (id: string) => api.patch(`/tokens/alerts/${id}/read`),
};

export const healthApi = {
  check: () => api.get('/health').then(r => r.data),
};

export default api;
