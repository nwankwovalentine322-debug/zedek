'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useThreadStore } from '../../store/useThreadStore';
import { MessageBubble } from './MessageBubble';
import { Send, Loader2, Zap } from 'lucide-react';
import type { Message } from '@zedek/shared';

interface Props { threadId: string }

const SUGGESTIONS = [
  'What are the latest token launches?',
  'Explain Solana rug pull warning signs',
  'What makes a memecoin high risk?',
  'Show me tokens with the best liquidity',
];

export function ChatPanel({ threadId }: Props) {
  const messages         = useThreadStore(s => s.messages[threadId] ?? []);
  const streamingContent = useThreadStore(s => s.streamingContent[threadId] ?? '');
  const isStreaming       = useThreadStore(s => s.isStreaming[threadId] ?? false);
  const sendMessage       = useThreadStore(s => s.sendMessage);

  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streamingContent]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    await sendMessage(threadId, text);
  }, [input, isStreaming, sendMessage, threadId]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const streamMsg: Message = {
    id: 'streaming', thread_id: threadId, role: 'assistant',
    content: streamingContent, created_at: new Date().toISOString(),
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && !isStreaming && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-8 py-12">
            <div>
              <div className="text-5xl font-black solana-gradient mb-3">ZEDEK</div>
              <p className="text-gray-500 text-sm">Your Solana AI trading intelligence agent</p>
              <p className="text-gray-700 text-xs mt-1">Watching live token launches · Analyzing with AI</p>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full max-w-sm">
              {SUGGESTIONS.map(s => (
                <button key={s} onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  className="glass-hover rounded-lg p-3 text-xs text-gray-400 text-left hover:text-gray-200 transition-colors">
                  <Zap className="w-3 h-3 text-green-400 mb-1.5" />
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => <MessageBubble key={msg.id} message={msg} />)}
        {isStreaming && streamingContent && <MessageBubble message={streamMsg} isStreaming />}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-800/50">
        <div className="flex gap-2 items-end glass rounded-xl p-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask about tokens, paste a mint address to analyze, or ask market questions..."
            className="flex-1 bg-transparent text-sm text-gray-200 placeholder-gray-600 resize-none outline-none min-h-[40px] max-h-[120px] py-1.5 px-2"
            rows={1}
            disabled={isStreaming}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            className="flex-shrink-0 w-8 h-8 rounded-lg bg-green-500/20 hover:bg-green-500/30 text-green-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
          >
            {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-xs text-gray-700 text-center mt-1.5">Enter to send · Shift+Enter for newline</p>
      </div>
    </div>
  );
}
