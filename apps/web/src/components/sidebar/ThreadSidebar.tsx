'use client';
import { useEffect } from 'react';
import { useThreadStore } from '../../store/useThreadStore';
import { useWebSocket } from '../../hooks/useWebSocket';
import { Plus, Trash2, MessageSquare } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { StatusDot } from '../ui/StatusDot';

interface Props { onSelectThread?: (id: string) => void }

export function ThreadSidebar({ onSelectThread }: Props) {
  const threads         = useThreadStore(s => s.threads);
  const activeThreadId  = useThreadStore(s => s.activeThreadId);
  const isLoading       = useThreadStore(s => s.isLoading);
  const loadThreads     = useThreadStore(s => s.loadThreads);
  const createThread    = useThreadStore(s => s.createThread);
  const selectThread    = useThreadStore(s => s.selectThread);
  const deleteThread    = useThreadStore(s => s.deleteThread);
  const { isConnected } = useWebSocket();

  useEffect(() => { loadThreads(); }, [loadThreads]);

  const handleNew = async () => {
    const t = await createThread();
    onSelectThread?.(t.id);
  };

  const handleSelect = async (id: string) => {
    await selectThread(id);
    onSelectThread?.(id);
  };

  return (
    <div className="flex flex-col h-full bg-gray-950/80 border-r border-gray-800/50">
      {/* Header */}
      <div className="p-4 border-b border-gray-800/50">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xl font-black solana-gradient">ZEDEK</div>
          <StatusDot status={isConnected ? 'online' : 'offline'} label={isConnected ? 'Live' : 'Offline'} />
        </div>
        <button
          onClick={handleNew}
          className="w-full flex items-center gap-2 px-3 py-2 bg-green-500/10 hover:bg-green-500/20 border border-green-500/30 rounded-lg text-green-400 text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Thread
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading && <div className="text-center text-gray-600 text-xs py-6">Loading...</div>}
        {threads.map(t => (
          <div
            key={t.id}
            onClick={() => handleSelect(t.id)}
            className={`group flex items-start gap-2 p-2.5 rounded-lg cursor-pointer transition-colors ${
              activeThreadId === t.id ? 'bg-gray-800/80 text-white' : 'text-gray-400 hover:bg-gray-800/40 hover:text-gray-200'
            }`}
          >
            <MessageSquare className="w-4 h-4 flex-shrink-0 mt-0.5 opacity-60" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{t.title}</div>
              <div className="text-xs text-gray-600 mt-0.5">
                {t.message_count} msgs · {formatDistanceToNow(new Date(t.updated_at), { addSuffix: true })}
              </div>
            </div>
            <button
              onClick={e => { e.stopPropagation(); deleteThread(t.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/20 hover:text-red-400 transition-all"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
        {!isLoading && threads.length === 0 && (
          <div className="text-center text-gray-700 text-xs py-10">
            No threads yet.<br />Start a conversation.
          </div>
        )}
      </div>
    </div>
  );
}
