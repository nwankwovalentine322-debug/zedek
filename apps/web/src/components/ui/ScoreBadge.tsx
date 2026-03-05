'use client';
interface Props { score: number; size?: 'sm' | 'md' | 'lg' }
export function ScoreBadge({ score, size = 'md' }: Props) {
  const color = score >= 70 ? 'text-green-400 bg-green-500/20 border-green-500/30'
    : score >= 40 ? 'text-yellow-400 bg-yellow-500/20 border-yellow-500/30'
    : 'text-red-400 bg-red-500/20 border-red-500/30';
  const sz = size === 'sm' ? 'text-xs px-1.5 py-0.5' : size === 'lg' ? 'text-base px-3 py-1' : 'text-sm px-2 py-0.5';
  return (
    <span className={`inline-flex items-center font-bold rounded-full border ${color} ${sz}`}>
      {score}<span className="opacity-60 text-xs ml-0.5">/100</span>
    </span>
  );
}
