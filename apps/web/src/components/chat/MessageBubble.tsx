'use client';
import type { Message } from '@zedek/shared';
import { formatDistanceToNow } from 'date-fns';

function SimpleMarkdown({ text }: { text: string }) {
  const html = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
    .replace(/`([^`\n]+)`/g, '<code class="bg-gray-800 text-green-400 px-1 py-0.5 rounded text-xs font-mono">$1</code>')
    .replace(/^### (.+)$/gm, '<h3 class="text-sm font-bold text-white mt-3 mb-1">$1</h3>')
    .replace(/^## (.+)$/gm,  '<h2 class="text-base font-bold text-white mt-4 mb-1">$1</h2>')
    .replace(/^# (.+)$/gm,   '<h1 class="text-lg font-bold text-white mt-4 mb-2">$1</h1>')
    .replace(/^[-*] (.+)$/gm, '<li class="ml-4 list-disc text-gray-300">$1</li>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');
  return <div className="text-sm text-gray-300 leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
}

interface Props { message: Message; isStreaming?: boolean }

export function MessageBubble({ message, isStreaming }: Props) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} animate-fade-in`}>
      <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold mt-1 ${
        isUser ? 'bg-purple-500/30 text-purple-300' : 'bg-green-500/20 text-green-400'
      }`}>
        {isUser ? 'U' : 'Z'}
      </div>
      <div className={`max-w-[80%] flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-purple-500/15 border border-purple-500/30 text-gray-200'
            : 'bg-gray-800/80 border border-gray-700/50'
        }`}>
          {isUser
            ? <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">{message.content}</p>
            : <SimpleMarkdown text={message.content} />
          }
          {isStreaming && <span className="inline-block w-1.5 h-4 bg-green-400 ml-1 animate-pulse rounded-sm align-middle" />}
        </div>
        <span className="text-xs text-gray-600 px-1">
          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
        </span>
      </div>
    </div>
  );
}
