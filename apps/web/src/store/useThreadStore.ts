import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Thread, Message } from '@zedek/shared';
import { threadApi } from '../lib/api';

interface ThreadState {
  threads: Thread[];
  activeThreadId: string | null;
  messages: Record<string, Message[]>;
  streamingContent: Record<string, string>;
  isStreaming: Record<string, boolean>;
  isLoading: boolean;
  loadThreads: () => Promise<void>;
  createThread: (title?: string) => Promise<Thread>;
  selectThread: (id: string) => Promise<void>;
  deleteThread: (id: string) => Promise<void>;
  sendMessage: (threadId: string, content: string) => Promise<void>;
  addMessage: (threadId: string, msg: Message) => void;
}

export const useThreadStore = create<ThreadState>()(
  persist(
    (set, get) => ({
      threads: [], activeThreadId: null, messages: {},
      streamingContent: {}, isStreaming: {}, isLoading: false,

      loadThreads: async () => {
        set({ isLoading: true });
        try { set({ threads: await threadApi.list(), isLoading: false }); }
        catch { set({ isLoading: false }); }
      },

      createThread: async (title) => {
        const t = await threadApi.create(title);
        set(s => ({ threads: [t, ...s.threads], activeThreadId: t.id, messages: { ...s.messages, [t.id]: [] } }));
        return t;
      },

      selectThread: async (id) => {
        set({ activeThreadId: id });
        if (!get().messages[id]) {
          try {
            const msgs = await threadApi.getMessages(id);
            set(s => ({ messages: { ...s.messages, [id]: msgs } }));
          } catch { /* non-critical */ }
        }
      },

      deleteThread: async (id) => {
        await threadApi.delete(id);
        set(s => ({
          threads: s.threads.filter(t => t.id !== id),
          activeThreadId: s.activeThreadId === id ? null : s.activeThreadId,
          messages: Object.fromEntries(Object.entries(s.messages).filter(([k]) => k !== id)),
        }));
      },

      sendMessage: async (threadId, content) => {
        const userMsg: Message = {
          id: `tmp-${Date.now()}`, thread_id: threadId, role: 'user',
          content, created_at: new Date().toISOString(),
        };
        get().addMessage(threadId, userMsg);
        set(s => ({ isStreaming: { ...s.isStreaming, [threadId]: true }, streamingContent: { ...s.streamingContent, [threadId]: '' } }));

        try {
          let full = '';
          for await (const ev of threadApi.streamChat(threadId, content)) {
            if (ev.type === 'chunk' && ev.content) {
              full += ev.content;
              set(s => ({ streamingContent: { ...s.streamingContent, [threadId]: full } }));
            } else if (ev.type === 'done') {
              const assistantMsg: Message = {
                id: `ai-${Date.now()}`, thread_id: threadId, role: 'assistant',
                content: full, created_at: new Date().toISOString(),
              };
              get().addMessage(threadId, assistantMsg);
              set(s => ({ isStreaming: { ...s.isStreaming, [threadId]: false }, streamingContent: { ...s.streamingContent, [threadId]: '' } }));
              get().loadThreads();
              break;
            }
          }
        } catch (err) {
          console.error('Chat error:', err);
          set(s => ({ isStreaming: { ...s.isStreaming, [threadId]: false } }));
        }
      },

      addMessage: (threadId, msg) => {
        set(s => ({ messages: { ...s.messages, [threadId]: [...(s.messages[threadId] ?? []), msg] } }));
      },
    }),
    { name: 'zedek-threads', partialize: s => ({ activeThreadId: s.activeThreadId }) }
  )
);
