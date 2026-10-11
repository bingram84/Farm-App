import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-stone-900/90 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold text-yellow-300 shadow-xl border border-purple-500/40 animate-pulse">
      <WifiOff className="w-3.5 h-3.5 text-yellow-400" />
      <span>Offline Mode — Using cached farm records</span>
    </div>
  );
};
