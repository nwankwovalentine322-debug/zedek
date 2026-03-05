'use client';
interface Props { status: 'online' | 'offline' | 'loading'; label?: string }
export function StatusDot({ status, label }: Props) {
  const c = { online: 'bg-green-500', offline: 'bg-red-500', loading: 'bg-yellow-500 animate-pulse' }[status];
  return (
    <div className="flex items-center gap-1.5">
      <div className={`w-2 h-2 rounded-full ${c}`} />
      {label && <span className="text-xs text-gray-400">{label}</span>}
    </div>
  );
}
