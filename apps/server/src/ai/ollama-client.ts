import axios from 'axios';

const BASE  = () => process.env.OLLAMA_BASE_URL  || 'http://localhost:11434';
const CHAT  = () => process.env.OLLAMA_MODEL      || 'llama3.2';
const EMBED = () => process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';

export interface OllamaMsg { role: 'system' | 'user' | 'assistant'; content: string; }

export const ollamaClient = {
  async chat(messages: OllamaMsg[], temperature = 0.7): Promise<string> {
    const res = await axios.post(
      `${BASE()}/api/chat`,
      { model: CHAT(), messages, stream: false, options: { temperature } },
      { timeout: 120000 }
    );
    return res.data.message?.content ?? '';
  },

  async *chatStream(messages: OllamaMsg[], temperature = 0.7): AsyncGenerator<string> {
    const response = await axios.post(
      `${BASE()}/api/chat`,
      { model: CHAT(), messages, stream: true, options: { temperature } },
      { responseType: 'stream', timeout: 120000 }
    );
    let buffer = '';
    for await (const chunk of response.data) {
      buffer += (chunk as Buffer).toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.message?.content) yield parsed.message.content as string;
          if (parsed.done) return;
        } catch { /* skip */ }
      }
    }
  },

  async embed(text: string): Promise<number[]> {
    const res = await axios.post(
      `${BASE()}/api/embeddings`,
      { model: EMBED(), prompt: text },
      { timeout: 30000 }
    );
    return (res.data.embedding as number[]) ?? [];
  },

  async isAvailable(): Promise<boolean> {
    try { await axios.get(`${BASE()}/api/tags`, { timeout: 3000 }); return true; }
    catch { return false; }
  },

  async listModels(): Promise<string[]> {
    try {
      const res = await axios.get(`${BASE()}/api/tags`, { timeout: 5000 });
      return ((res.data.models as Array<{name:string}>) ?? []).map(m => m.name);
    } catch { return []; }
  },
};
