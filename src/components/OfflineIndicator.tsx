import React from 'react';
import { useFarm } from '../context/FarmContext';
import { RefreshCw, CheckCircle2, WifiOff, Cloud } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const { syncStatus } = useFarm();

  if (!syncStatus.isOnline) {
    return (
      <div 
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-[11px] font-bold text-amber-900 dark:text-amber-300 shadow-2xs shrink-0"
        title="Offline mode — all changes saved locally and synced when connection returns"
      >
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
        <span>Offline</span>
        {syncStatus.pendingCount > 0 && (
          <span className="px-1.5 py-0.2 bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-200 rounded-full text-[10px] font-mono">
            {syncStatus.pendingCount}
          </span>
        )}
      </div>
    );
  }

  if (syncStatus.isSyncing) {
    return (
      <div 
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 border border-purple-300 dark:border-purple-800/80 text-[11px] font-bold text-purple-950 dark:text-purple-200 shadow-2xs shrink-0"
        title="Syncing farm database updates to cloud..."
      >
        <RefreshCw className="w-3 h-3 text-purple-700 dark:text-purple-300 animate-spin shrink-0" />
        <span>Syncing...</span>
        {syncStatus.pendingCount > 0 && (
          <span className="px-1.5 py-0.2 bg-purple-200 dark:bg-purple-900 text-purple-950 dark:text-purple-200 rounded-full text-[10px] font-mono">
            {syncStatus.pendingCount}
          </span>
        )}
      </div>
    );
  }

  if (syncStatus.pendingCount > 0) {
    return (
      <button
        type="button"
        onClick={() => void syncStatus.forceSync()}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-900 shadow-2xs shrink-0"
        title="Some changes have not synced. Select to retry."
      >
        <RefreshCw className="w-3 h-3" />
        <span>Sync pending ({syncStatus.pendingCount})</span>
      </button>
    );
  }

  return (
    <div 
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 shadow-2xs shrink-0"
      title="All farm data up to date and synced to cloud"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
      <span>Synced</span>
    </div>
  );
};
