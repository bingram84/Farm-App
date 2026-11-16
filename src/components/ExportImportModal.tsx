import React, { useState } from 'react';
import { useFarm } from '../context/FarmContext';
import { X, Download, Upload, RotateCcw, FileText, CheckCircle2, AlertCircle, Trash2, Sparkles, Layers, FileSpreadsheet } from 'lucide-react';

interface ExportImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenClearData?: () => void;
  onOpenHerdMigration?: () => void;
}

export const ExportImportModal: React.FC<ExportImportModalProps> = ({
  isOpen,
  onClose,
  onOpenClearData,
  onOpenHerdMigration
}) => {
  const { 
    exportDataJSON, 
    importDataJSON, 
    exportLivestockCSV, 
    exportHarvestCSV, 
    exportAnimalHarvestCSV,
    exportMedicalCSV, 
    resetToDemoData 
  } = useFarm();

  const [importStatus, setImportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [jsonInput, setJsonInput] = useState('');

  if (!isOpen) return null;

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJSON = () => {
    const jsonStr = exportDataJSON();
    downloadFile(jsonStr, `agricore_farm_backup_${new Date().toISOString().split('T')[0]}.json`, 'application/json');
  };

  const handleExportLivestockCSV = () => {
    const csv = exportLivestockCSV();
    downloadFile(csv, `livestock_registry_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  const handleExportHarvestCSV = () => {
    const csv = exportHarvestCSV();
    downloadFile(csv, `crop_harvest_yields_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  const handleExportWoolCSV = () => {
    const csv = exportAnimalHarvestCSV();
    downloadFile(csv, `animal_wool_harvests_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  const handleExportMedicalCSV = () => {
    const csv = exportMedicalCSV();
    downloadFile(csv, `medical_veterinary_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jsonInput.trim()) return;
    const ok = importDataJSON(jsonInput.trim());
    if (ok) {
      setImportStatus('success');
      setTimeout(() => {
        onClose();
        setImportStatus('idle');
        setJsonInput('');
      }, 1200);
    } else {
      setImportStatus('error');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        setJsonInput(text);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Farm Data Portability & Reports
            </h2>
            <p className="text-xs text-stone-500">
              Download CSV spreadsheets, create JSON backup archives, or restore data.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs">
          
          {/* Cloud Sync & Offline Status */}
          <div className="p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-2.5 h-2.5 rounded-full ${useFarm().syncStatus.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></div>
                <span className="font-bold text-stone-900">
                  {useFarm().syncStatus.isOnline ? 'Cloud Database Connected' : 'Offline Mode (Local Storage)'}
                </span>
              </div>
              <button
                onClick={() => useFarm().syncStatus.forceSync()}
                disabled={useFarm().syncStatus.isSyncing}
                className="px-2.5 py-1 bg-purple-900 text-yellow-300 font-semibold rounded-lg hover:bg-purple-950 disabled:opacity-50 transition-colors text-[11px] flex items-center gap-1.5 shadow-xs"
              >
                <span>{useFarm().syncStatus.isSyncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-stone-600 text-[11px]">
              <div>
                <span>Pending Offline Mutations: </span>
                <span className="font-mono font-bold text-stone-900">{useFarm().syncStatus.pendingCount}</span>
              </div>
              <div>
                <span>Last Cloud Sync: </span>
                <span className="font-medium text-stone-700">
                  {useFarm().syncStatus.lastSyncedAt 
                    ? new Date(useFarm().syncStatus.lastSyncedAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                    : 'Just now'}
                </span>
              </div>
            </div>

            {useFarm().syncStatus.pendingCount > 0 && (
              <div className="pt-2 border-t border-purple-200/60 text-[11px] text-purple-900">
                <div className="font-semibold mb-1">Queued Actions Waiting for Network:</div>
                <div className="max-h-24 overflow-y-auto space-y-1 font-mono text-[10px] bg-white/70 p-2 rounded border border-purple-200">
                  {useFarm().syncStatus.pendingQueue.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-stone-700">
                      <span>[{item.type.toUpperCase()}] {item.collectionName} ({item.docId})</span>
                      <span className="text-stone-400 text-[9px]">{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          
          {/* Mass Herd & Flock Migration CTA */}
          {onOpenHerdMigration && (
            <div className="p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-xs flex items-center gap-1.5">
                    <span>Migrate Herd or Flock in Mass</span>
                    <span className="px-1.5 py-0.2 text-[9px] font-bold bg-emerald-200 text-emerald-950 rounded">New</span>
                  </h3>
                  <p className="text-[11px] text-stone-600 mt-0.5 max-w-sm">
                    Import existing animals from CSV/Excel spreadsheets, CattleMax, or generate commercial tag sequences with lineage auto-linking.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenHerdMigration();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs shrink-0 self-start sm:self-auto"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Launch Migration Wizard</span>
              </button>
            </div>
          )}

          {/* CSV Reports */}
          <div>
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-2">
              Export Spreadsheets (CSV)
            </h3>
            <p className="text-stone-500 mb-3">
              Export clean CSV files compatible with Excel, Google Sheets, or farm accounting software.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                onClick={handleExportLivestockCSV}
                className="p-3 bg-stone-50 border border-stone-200 hover:border-emerald-700 hover:bg-emerald-50/30 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="font-semibold text-stone-900">Livestock Roster</div>
                <div className="text-[11px] text-stone-500 mt-1">Tags, breeds, weights & progeny</div>
                <div className="mt-2 text-emerald-800 font-medium flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </div>
              </button>

              <button
                onClick={handleExportHarvestCSV}
                className="p-3 bg-stone-50 border border-stone-200 hover:border-emerald-700 hover:bg-emerald-50/30 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="font-semibold text-stone-900">Crop Harvests</div>
                <div className="text-[11px] text-stone-500 mt-1">Grain & hay yields, acres, moisture</div>
                <div className="mt-2 text-emerald-800 font-medium flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </div>
              </button>

              <button
                onClick={handleExportWoolCSV}
                className="p-3 bg-stone-50 border border-stone-200 hover:border-amber-700 hover:bg-amber-50/30 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="font-semibold text-stone-900">Wool & Fiber</div>
                <div className="text-[11px] text-stone-500 mt-1">Fleece weights, quality & color</div>
                <div className="mt-2 text-amber-800 font-medium flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </div>
              </button>

              <button
                onClick={handleExportMedicalCSV}
                className="p-3 bg-stone-50 border border-stone-200 hover:border-rose-700 hover:bg-rose-50/30 rounded-lg text-left transition-colors flex flex-col justify-between"
              >
                <div className="font-semibold text-stone-900">Medical Ledger</div>
                <div className="text-[11px] text-stone-500 mt-1">Vaccinations & withdrawals</div>
                <div className="mt-2 text-rose-700 font-medium flex items-center gap-1">
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </div>
              </button>
            </div>
          </div>

          {/* Full JSON Backup */}
          <div className="pt-4 border-t border-stone-200">
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-2">
              Full System Backup (JSON)
            </h3>
            <p className="text-stone-500 mb-3">
              Export complete farm state (all animals, lineage, pedigree trees, medical treatments, and harvest logs) into a portable backup file.
            </p>
            <button
              onClick={handleExportJSON}
              className="px-4 py-2 bg-emerald-800 text-white font-semibold rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Download Full Backup Archive (.JSON)</span>
            </button>
          </div>

          {/* Restore from JSON */}
          <div className="pt-4 border-t border-stone-200">
            <h3 className="text-xs font-semibold text-stone-900 uppercase tracking-wider mb-2">
              Restore from Backup
            </h3>
            <form onSubmit={handleImportSubmit} className="space-y-3">
              <div>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="block w-full text-xs text-stone-500 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-stone-100 file:text-stone-700 hover:file:bg-stone-200"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Or paste backup JSON payload here..."
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                className="w-full px-3 py-2 font-mono text-[11px] bg-stone-50 border border-stone-200 rounded text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-800"
              />

              {importStatus === 'success' && (
                <div className="p-2 bg-emerald-50 text-emerald-800 rounded flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Farm backup restored successfully!</span>
                </div>
              )}

              {importStatus === 'error' && (
                <div className="p-2 bg-rose-50 text-rose-800 rounded flex items-center gap-1.5 font-medium">
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                  <span>Invalid backup JSON format. Please verify the file.</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={!jsonInput.trim()}
                  className="px-4 py-1.5 bg-stone-900 text-white font-medium rounded hover:bg-stone-800 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Restore Database</span>
                </button>
              </div>
            </form>
          </div>

          {/* Fresh Start / Clear Database */}
          <div className="pt-4 border-t border-stone-200">
            <h3 className="text-xs font-semibold text-rose-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>Clear Data & Start Fresh</span>
            </h3>
            <p className="text-stone-500 mb-2">
              Wipe all demo animals, medical logs, harvest yields, and field notes to start fresh with a clean slate for your actual farm.
            </p>
            <div className="flex items-center gap-3">
              {onOpenClearData && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenClearData();
                  }}
                  className="px-3 py-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded font-medium transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-600" />
                  <span>Clear All Data & Start Fresh</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (confirm('Reset to default farm demo dataset? Any local modifications will be replaced.')) {
                    resetToDemoData();
                    onClose();
                  }
                }}
                className="px-3 py-1.5 text-stone-600 bg-stone-100 hover:bg-stone-200 rounded font-medium transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Demo Data</span>
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
