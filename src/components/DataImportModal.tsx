import React, { useState } from 'react';
import { 
  Upload, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  X,
  Info
} from 'lucide-react';
import { handleFileUpload } from '../utils/fileHandler';

interface DataImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DataImportModal: React.FC<DataImportModalProps> = ({ isOpen, onClose }) => {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string>('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setStatus('idle');
      setMessage('');
    }
  };

  const handleImport = async () => {
    if (!file) return;

    setStatus('uploading');
    setMessage('Processing file...');

    try {
      const data = await handleFileUpload(file);
      console.log('Imported Data:', data);
      
      // Here you would typically update your global state or database
      // For now, we'll just show a success message
      setStatus('success');
      setMessage(`Successfully imported ${data.length} records!`);
    } catch (err: any) {
      console.error(err);
      setStatus('error');
      setMessage(err.message || 'An error occurred during import.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
      <div 
        className="relative my-auto bg-[#0d0f14] text-white rounded-3xl shadow-2xl border border-stone-800 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-modal-title"
      >
        <div className="p-6 sm:p-8 bg-gradient-to-r from-emerald-950/80 via-purple-950/60 to-stone-900 border-b border-stone-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-400 text-stone-950 flex items-center justify-center font-bold shadow-lg shadow-emerald-950/50 shrink-0">
              <Upload className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="import-modal-title" className="text-lg sm:text-xl font-black text-white">
                  Import Farm Data
                </h2>
                <span className="text-[10px] bg-emerald-400/20 text-emerald-300 font-mono font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
                  Bulk Upload
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-1">
                Upload your livestock, pasture, or harvest records in .csv, .tsv, or .xlsx format.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800/80 rounded-xl transition-colors shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 sm:p-8">
          <div className="border-2 border-dashed border-stone-800 rounded-2xl p-8 text-center hover:border-emerald-400/50 transition-colors">
            <input
              type="file"
              accept=".csv, .tsv, .xlsx, .xls"
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="cursor-pointer flex flex-col items-center gap-4"
            >
              <div className="w-16 h-16 rounded-full bg-stone-900 flex items-center justify-center border border-stone-800">
                <FileText className="w-8 h-8 text-stone-400" />
              </div>
              <span className="text-sm font-bold text-stone-300">
                {file ? file.name : 'Click to select or drag and drop'}
              </span>
              <span className="text-xs text-stone-500">
                Supports .csv, .tsv, .xlsx
              </span>
            </label>
          </div>

          {status !== 'idle' && (
            <div className="mt-6 flex items-center gap-3 p-4 rounded-xl bg-stone-900/50 border border-stone-800">
              {status === 'uploading' && (
                <>
                  <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm text-emerald-300 font-medium">Processing file...</span>
                </>
              )}
              {status === 'success' && (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span className="text-sm text-emerald-300 font-medium">{message}</span>
                </>
              )}
              {status === 'error' && (
                <>
                  <AlertCircle className="w-5 h-5 text-red-400" />
                  <span className="text-sm text-red-300 font-medium">{message}</span>
                </>
              )}
            </div>
          )}

          <div className="mt-8 flex justify-end gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-bold text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={!file || status === 'uploading'}
              className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${
                !file || status === 'uploading'
                  ? 'bg-stone-800 text-stone-600 cursor-not-allowed'
                  : 'bg-emerald-500 text-stone-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/20'
              }`}
            >
              Confirm Import
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
