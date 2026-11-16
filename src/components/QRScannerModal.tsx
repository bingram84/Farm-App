import React, { useState, useRef, useEffect } from 'react';
import { X, QrCode, Search, Camera, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { Animal } from '../types/farm';

interface QRScannerModalProps {
  animals: Animal[];
  isOpen: boolean;
  onClose: () => void;
  onSelectAnimal: (animal: Animal) => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({ animals, isOpen, onClose, onSelectAnimal }) => {
  const [manualInput, setManualInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (isOpen && cameraActive) {
      navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } })
        .then(stream => {
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        })
        .catch(err => {
          console.error('Camera access error:', err);
          setErrorMsg('Camera access unavailable or denied. Use manual Tag ID search below.');
          setCameraActive(false);
        });
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [isOpen, cameraActive]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  if (!isOpen) return null;

  const handleSearchTag = (tagQuery: string) => {
    setErrorMsg('');
    const clean = tagQuery.trim().toLowerCase().replace(/^#/, '');
    if (!clean) return;

    // Check by tag number, id, or registration
    const match = animals.find(a => 
      a.tagNumber.toLowerCase() === clean ||
      a.id.toLowerCase() === clean ||
      (a.registrationNumber && a.registrationNumber.toLowerCase() === clean) ||
      (a.name && a.name.toLowerCase() === clean)
    );

    if (match) {
      onSelectAnimal(match);
      onClose();
    } else {
      setErrorMsg(`No animal found matching Tag #${tagQuery}. Please verify the tag ID.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 border border-purple-200 dark:border-purple-900/50 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-900 via-purple-800 to-indigo-900 p-5 text-white relative">
          <button 
            onClick={() => { stopCamera(); onClose(); }}
            className="absolute top-4 right-4 text-purple-200 hover:text-white bg-purple-950/40 hover:bg-purple-950/80 rounded-full p-2 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-amber-400 text-purple-950 text-xs font-black rounded-full uppercase tracking-wider flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" /> Field Tag Scanner
            </span>
          </div>

          <h3 className="text-xl font-bold text-amber-300">
            Scan Animal Ear Tag
          </h3>
          <p className="text-xs text-purple-200 mt-0.5">
            Point camera at animal ear tag QR code or enter tag ID manually.
          </p>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-stone-800 dark:text-stone-100">
          
          {/* Camera Viewfinder */}
          {cameraActive ? (
            <div className="relative bg-black rounded-2xl overflow-hidden aspect-video border-2 border-purple-500 shadow-inner flex items-center justify-center">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 border-2 border-dashed border-amber-400/80 m-8 rounded-xl pointer-events-none animate-pulse flex items-center justify-center">
                <div className="bg-purple-950/80 text-amber-300 px-3 py-1 rounded-full text-[11px] font-bold">
                  Align Tag QR Code
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-purple-50 dark:bg-purple-950/20 border-2 border-dashed border-purple-300 dark:border-purple-800 rounded-2xl p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-900 dark:text-purple-300 flex items-center justify-center mx-auto">
                <Camera className="w-6 h-6 text-purple-800 dark:text-purple-300" />
              </div>
              <div>
                <h4 className="font-bold text-stone-900 dark:text-stone-100 text-sm">Camera Tag Scanner</h4>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">Use device camera to instantly scan QR tags on ear tags</p>
              </div>
              <button
                onClick={() => { setErrorMsg(''); setCameraActive(true); }}
                className="px-4 py-2 bg-purple-900 hover:bg-purple-950 text-amber-300 font-bold text-xs rounded-xl transition-transform active:scale-95 shadow-sm inline-flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4 text-amber-400" /> Start Camera Scanner
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl flex items-start gap-2 text-xs text-red-800 dark:text-red-300">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Manual Tag Lookup Input */}
          <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-stone-800">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
              Or Enter Animal Tag # / Name:
            </label>
            <form 
              onSubmit={(e) => { e.preventDefault(); handleSearchTag(manualInput); }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="e.g. 101 or Tag #..."
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-purple-950 font-bold rounded-xl text-xs flex items-center gap-1 shadow-sm transition-transform active:scale-95 shrink-0"
              >
                <span>Find Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Quick Herd Shortcut Buttons */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">Recent Herd Tags:</span>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
              {animals.slice(0, 10).map(a => (
                <button
                  key={a.id}
                  onClick={() => { onSelectAnimal(a); onClose(); }}
                  className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 transition-colors flex items-center gap-1"
                >
                  <span className="font-bold text-purple-700 dark:text-purple-400">#{a.tagNumber}</span>
                  {a.name && <span className="text-stone-500 text-[10px]">({a.name})</span>}
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
