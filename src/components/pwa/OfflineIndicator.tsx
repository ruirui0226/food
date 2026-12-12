import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#C47861]/35 bg-[#C47861]/12 px-3.5 py-2.5 text-xs font-medium text-[#46382F]"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#C47861]" strokeWidth={1.75} />
      <span>当前处于离线模式 — 本地食谱、食材与制作计时器均可正常使用，外链视频需联网打开。</span>
    </div>
  );
};
