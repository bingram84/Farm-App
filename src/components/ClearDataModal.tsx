import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { 
  Trash2, 
  Sparkles, 
  Download, 
  AlertTriangle, 
  Check, 
  X, 
  ShieldAlert,
  Loader2,
  RotateCcw
} from 'lucide-react';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose
}) => {
  const { 
    animals, 
    medicalRecords, 
    harvestYields, 
    animalHarvests, 
    fieldNotes, 
    grazingRotations,
    farmName, 
    clearAllData,
    exportDataJSON,
    exportLivestockCSV
  } = useFarm();

  const [confirmed, setConfirmed] = useState(false);
  const [keepPastures, setKeepPastures] = useState(true);
  const [newFarmName, setNewFarmName] = useState(farmName);
  const [isClearing, setIsClearing] = useState(false);
  const [backedUp, setBackedUp] = useState(false);

  if (!isOpen) return null;

  const totalRecordsCount = 
    animals.length + 
    medicalRecords.length + 
    harvestYields.length + 
    animalHarvests.length + 
    fieldNotes.length + 
    grazingRotations.length;

  const handleDownloadBackup = () => {
    try {
      const jsonStr = exportDataJSON();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${farmName.toLowerCase().replace(/\s+/g, '_')}_backup_before_clear_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackedUp(true);
    } catch (e) {
      console.error('Backup error:', e);
    }
  };

  const handleClear = async () => {
    if (!confirmed) return;
    setIsClearing(true);
    try {
      await clearAllData({
        keepPastures,
        newFarmName: newFarmName.trim() || farmName
      });
      setIsClearing(false);
      onClose();
    } catch (err) {
      console.error('Failed to clear data:', err);
      setIsClearing(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-[#0d0f12] text-white rounded-2xl shadow-2xl border border-stone-800 overflow-hidden animate-in zoom-in-95 duration-150 my-auto">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-stone-800 bg-[#090b0e] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                  Clear Farm Data & Start Fresh
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-rose-950/80 text-rose-300 border border-rose-700/50 rounded-md">
                  Clean Slate
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Remove demo dataset and start tracking your real farm operations.
              </p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            disabled={isClearing}
            className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4 text-xs">
          
          {/* Summary of items to be cleared */}
          <div className="bg-[#12151b] border border-stone-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-stone-300 font-semibold border-b border-stone-800 pb-2">
              <span className="flex items-center gap-1.5 text-rose-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Records to be removed:</span>
              </span>
              <span className="font-mono text-white bg-stone-800 px-2 py-0.5 rounded text-[11px]">
                {totalRecordsCount} total records
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-300 font-mono">
              <div className="flex items-center justify-between bg-stone-900/60 px-2.5 py-1.5 rounded border border-stone-850">
                <span className="text-stone-400">Livestock Animals:</span>
                <span className="font-bold text-white">{animals.length}</span>
              </div>
              <div className="flex items-center justify-between bg-stone-900/60 px-2.5 py-1.5 rounded border border-stone-850">
                <span className="text-stone-400">Medical Logs:</span>
                <span className="font-bold text-white">{medicalRecords.length}</span>
              </div>
              <div className="flex items-center justify-between bg-stone-900/60 px-2.5 py-1.5 rounded border border-stone-850">
                <span className="text-stone-400">Harvests & Wool:</span>
                <span className="font-bold text-white">{harvestYields.length + animalHarvests.length}</span>
              </div>
              <div className="flex items-center justify-between bg-stone-900/60 px-2.5 py-1.5 rounded border border-stone-850">
                <span className="text-stone-400">Field Notes & Rotations:</span>
                <span className="font-bold text-white">{fieldNotes.length + grazingRotations.length}</span>
              </div>
            </div>
          </div>

          {/* Backup Safeguard Option */}
          <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-bold text-emerald-300 text-xs flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" />
                <span>Safety Backup Recommendation</span>
              </div>
              <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                Export a full JSON/CSV copy before clearing, just in case you want to reference or restore it later.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors flex items-center gap-1.5 shadow-sm ${
                backedUp 
                  ? 'bg-emerald-500 text-stone-950' 
                  : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40'
              }`}
            >
              {backedUp ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Backed Up</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Save Backup</span>
                </>
              )}
            </button>
          </div>

          {/* Configuration Options */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-stone-400 text-[11px] font-semibold mb-1">
                Farm Name for Fresh Start:
              </label>
              <input
                type="text"
                value={newFarmName}
                onChange={(e) => setNewFarmName(e.target.value)}
                placeholder="e.g. Oak Ridge Farm"
                className="w-full bg-[#13171f] border border-stone-700/80 rounded-lg px-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-400"
              />
            </div>

            <label className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-stone-850/50 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepPastures}
                onChange={(e) => setKeepPastures(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-stone-700 text-emerald-500 focus:ring-0 focus:ring-offset-0 bg-stone-900"
              />
              <div className="text-left">
                <span className="font-semibold text-stone-200 block">
                  Keep empty starter pasture outlines
                </span>
                <span className="text-[11px] text-stone-400">
                  Keeps Pasture 1 and Pasture 2 paddocks ready for grazing rotations (with 0 animals assigned).
                </span>
              </div>
            </label>
          </div>

          {/* Required Final Confirmation Checkbox */}
          <div className="p-3 bg-rose-950/20 border border-rose-500/40 rounded-xl">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-rose-600 text-rose-500 focus:ring-0 focus:ring-offset-0 bg-stone-900"
              />
              <div className="text-left">
                <span className="font-bold text-rose-300 block">
                  I confirm: Clear all current data and start fresh
                </span>
                <span className="text-[11px] text-stone-400">
                  This wipes local storage and remote cloud sync documents so you have a completely fresh farm.
                </span>
              </div>
            </label>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-stone-800 bg-[#090b0e] flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <div className="text-[11px] text-stone-500 flex items-center gap-1.5 self-start sm:self-center">
            <RotateCcw className="w-3.5 h-3.5 text-stone-500 shrink-0" />
            <span>You can restore sample demo data anytime later</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isClearing}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-semibold text-stone-300 bg-stone-800 hover:bg-stone-700 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!confirmed || isClearing}
              onClick={handleClear}
              className="flex-1 sm:flex-none px-4 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-rose-600 via-rose-500 to-red-600 hover:from-rose-500 hover:to-red-500 transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
            >
              {isClearing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Clearing Database...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Clear All & Start Fresh</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
