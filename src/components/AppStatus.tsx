import React, { useState, useEffect, ReactNode } from 'react';
import { useFarm } from '../context/FarmContext';
import { 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Trash2, 
  Database, 
  Wifi, 
  WifiOff, 
  Sparkles,
  ShieldAlert
} from 'lucide-react';

interface AppStatusProps {
  children?: ReactNode;
  timeoutMs?: number; // default 3500ms
}

export const AppStatus: React.FC<AppStatusProps> = ({ children, timeoutMs = 3500 }) => {
  const { animals, farmName, syncStatus, resetToDemoData } = useFarm();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isHanging, setIsHanging] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    // Check if initial state is loaded
    if (farmName && Array.isArray(animals)) {
      setIsLoaded(true);
    }

    // Liveness safety timer to detect state loading hangs
    const timer = setTimeout(() => {
      if (!farmName || !Array.isArray(animals)) {
        setIsHanging(true);
      }
    }, timeoutMs);

    return () => clearTimeout(timer);
  }, [farmName, animals, timeoutMs]);

  const handleClearLocalCache = () => {
    setClearing(true);
    try {
      for (const storage of [localStorage, sessionStorage]) {
        const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
        keys.filter((key): key is string => key !== null && (key.startsWith('agricore_') || key.startsWith('qk_')))
          .forEach((key) => storage.removeItem(key));
      }

      // Unregister any active service workers
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          const scope = new URL(import.meta.env.BASE_URL, window.location.origin).href;
          registrations.filter((reg) => reg.scope === scope).forEach((reg) => void reg.unregister());
        });
      }
    } catch (e) {
      console.warn('Error clearing local cache:', e);
    }

    setTimeout(() => {
      window.location.href = new URL(import.meta.env.BASE_URL, window.location.origin).href;
    }, 400);
  };

  const handleForceReload = () => {
    window.location.reload();
  };

  // If hanging on startup due to persistence failure or corrupted storage, render full Recovery Card
  if (isHanging && !isLoaded) {
    return (
      <div className="min-h-screen bg-[#090b0e] text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#0d0f14] border border-stone-800 rounded-3xl p-6 sm:p-8 text-center space-y-5 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shrink-0">
            <AlertTriangle className="w-7 h-7 stroke-[2.5]" />
          </div>

          <div>
            <h2 className="text-xl font-black text-white">Startup Delay Detected</h2>
            <p className="text-xs text-stone-300 mt-2 leading-relaxed">
              The application is taking longer than expected to load local farm records from persistence. You can trigger an instant recovery below.
            </p>
          </div>

          <div className="bg-stone-900/90 p-4 rounded-2xl border border-stone-800 text-left space-y-2 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone-400">Farm Name:</span>
              <span className="text-amber-300 font-bold">{farmName || 'Loading...'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-400">Animals Registered:</span>
              <span className="text-emerald-400 font-bold">{Array.isArray(animals) ? animals.length : '0'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-400">Connection:</span>
              <span className="text-cyan-300 flex items-center gap-1 font-bold">
                {syncStatus.isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
                <span>{syncStatus.isOnline ? 'Online' : 'Offline Mode'}</span>
              </span>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              onClick={handleClearLocalCache}
              disabled={clearing}
              className="w-full py-3 px-4 bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              <span>{clearing ? 'Clearing Cache & Restarting...' : 'Clear Local Cache & Recover'}</span>
            </button>

            <button
              onClick={handleForceReload}
              className="w-full py-2.5 px-4 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2 border border-stone-700"
            >
              <RefreshCw className="w-4 h-4 text-stone-400" />
              <span>Force Page Reload</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {children}
    </>
  );
};
