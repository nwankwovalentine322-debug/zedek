'use client';
import { useEffect } from 'react';
import { useTokenStore } from '../../store/useTokenStore';
import { TokenCard } from '../ui/TokenCard';
import { Bell, RefreshCw } from 'lucide-react';
import type { TokenAlert, SolanaToken } from '@zedek/shared';

export function AlertFeed() {
  const alerts         = useTokenStore(s => s.alerts);
  const unreadCount    = useTokenStore(s => s.unreadCount);
  const isLoading      = useTokenStore(s => s.isLoadingAlerts);
  const loadAlerts     = useTokenStore(s => s.loadAlerts);
  const markAlertRead  = useTokenStore(s => s.markAlertRead);

  useEffect(() => { loadAlerts(true); }, [loadAlerts]);

  return (
    <div className="flex flex-col h-full border-l border-gray-800/50">
      {/* Header */}
      <div className="p-4 border-b border-gray-800/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-green-400" />
          <span className="text-sm font-semibold text-white">Live Alerts</span>
          {unreadCount > 0 && (
            <span className="bg-green-500 text-gray-950 text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">
              {unreadCount}
            </span>
          )}
        </div>
        <button
          onClick={() => loadAlerts(true)}
          className="p-1 hover:bg-gray-800 rounded text-gray-500 hover:text-gray-300 transition-colors"
          title="Refresh"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {alerts.length === 0 && !isLoading && (
          <div className="text-center py-16">
            <Bell className="w-8 h-8 mx-auto mb-3 text-gray-800" />
            <p className="text-gray-700 text-xs leading-relaxed">
              Watching for new launches...<br />
              Alerts appear here in real-time
            </p>
          </div>
        )}
        {alerts.map(alert => (
          <TokenCard
            key={alert.id}
            alert={alert as TokenAlert & { token?: SolanaToken }}
            onClick={() => { if (!alert.is_read) markAlertRead(alert.id); }}
          />
        ))}
      </div>
    </div>
  );
}
