'use client';
import type { TokenAlert, SolanaToken } from '@zedek/shared';
import { ScoreBadge } from './ScoreBadge';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  alert: TokenAlert & { token?: SolanaToken };
  onClick?: () => void;
}

const alertLabels: Record<string, string> = {
  new_launch: '🚀 New Launch',
  liquidity_spike: '💧 Liq Spike',
  volume_spike: '📈 Vol Spike',
  high_score: '⭐ High Score',
  rug_risk: '☠️ Rug Risk',
};

export function TokenCard({ alert, onClick }: Props) {
  const token = alert.token;
  const borderColor = alert.alert_type === 'rug_risk' ? 'border-l-red-500'
    : alert.score >= 70 ? 'border-l-green-500'
    : alert.score >= 40 ? 'border-l-yellow-500'
    : 'border-l-gray-600';

  return (
    <div
      onClick={onClick}
      className={`glass rounded-xl p-3 cursor-pointer hover:bg-gray-800/60 transition-all duration-200 border-l-2 ${borderColor} ${!alert.is_read ? 'ring-1 ring-purple-500/20' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {token?.image_url ? (
            <img src={token.image_url} alt="" className="w-8 h-8 rounded-full flex-shrink-0 object-cover"
              onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-green-400 flex-shrink-0 flex items-center justify-center text-xs font-bold text-white">
              {token?.symbol?.slice(0, 2) ?? '??'}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-bold text-sm text-white truncate">{token?.symbol ?? '???'}</div>
            <div className="text-xs text-gray-400 truncate">{token?.name ?? 'Unknown'}</div>
          </div>
        </div>
        <ScoreBadge score={alert.score} size="sm" />
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-gray-500 bg-gray-800/60 px-1.5 py-0.5 rounded">
          {alertLabels[alert.alert_type] ?? alert.alert_type}
        </span>
        <span className="text-xs text-gray-600">
          {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
        </span>
      </div>

      {alert.ai_analysis && !alert.ai_analysis.includes('pending') && (
        <p className="mt-2 text-xs text-gray-400 line-clamp-2 leading-relaxed">
          {alert.ai_analysis.replace(/Recommendation:.*$/i, '').trim()}
        </p>
      )}

      {token && (
        <div className="mt-2 flex gap-1">
          {token.twitter && <span className="text-xs text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">𝕏</span>}
          {token.telegram && <span className="text-xs text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded">TG</span>}
          {token.website && <span className="text-xs text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded">WEB</span>}
        </div>
      )}
    </div>
  );
}
