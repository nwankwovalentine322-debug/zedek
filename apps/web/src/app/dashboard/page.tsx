'use client';
import { ThreadSidebar } from '../../components/sidebar/ThreadSidebar';
import { ChatPanel } from '../../components/chat/ChatPanel';
import { AlertFeed } from '../../components/feed/AlertFeed';
import { useThreadStore } from '../../store/useThreadStore';

export default function DashboardPage() {
  const activeThreadId = useThreadStore(s => s.activeThreadId);

  return (
    <div className="h-screen flex overflow-hidden bg-gray-950">
      {/* Left — Thread Sidebar */}
      <div className="w-64 flex-shrink-0">
        <ThreadSidebar />
      </div>

      {/* Center — Chat */}
      <div className="flex-1 min-w-0 flex flex-col">
        {activeThreadId ? (
          <ChatPanel threadId={activeThreadId} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-center p-8">
            <div>
              <div className="text-7xl font-black solana-gradient mb-4">ZEDEK</div>
              <p className="text-gray-500 text-base mb-1">Solana AI Trading Intelligence</p>
              <p className="text-gray-700 text-sm">Real-time token monitoring · AI analysis · Durable memory</p>
              <p className="text-gray-800 text-xs mt-4">← Select a thread or create a new one to start</p>
            </div>
          </div>
        )}
      </div>

      {/* Right — Alert Feed */}
      <div className="w-80 flex-shrink-0">
        <AlertFeed />
      </div>
    </div>
  );
}
