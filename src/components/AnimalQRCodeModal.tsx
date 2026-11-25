import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Animal } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { X, Printer, Download, Copy, Check, QrCode, ExternalLink, Sparkles, Tag } from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { getAppWebUrl, PUBLIC_APP_URL } from '../utils/appWebUrl';

interface AnimalQRCodeModalProps {
  animal: Animal | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AnimalQRCodeModal: React.FC<AnimalQRCodeModalProps> = ({ animal, isOpen, onClose }) => {
  const { farmName } = useFarm();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const profileUrl = typeof window !== 'undefined' && animal
    ? `${getAppWebUrl()}?animalTag=${encodeURIComponent(animal.tagNumber)}`
    : '';

  useEffect(() => {
    if (isOpen && animal) {
      const targetUrl = profileUrl || `${PUBLIC_APP_URL}?animalTag=${encodeURIComponent(animal.tagNumber)}`;
      QRCode.toDataURL(targetUrl, {
        width: 300,
        margin: 2,
        color: {
          dark: '#3b0764',
          light: '#ffffff'
        }
      })
        .then(url => setQrDataUrl(url))
        .catch(err => console.error('Failed to generate animal QR code:', err));
    }
  }, [isOpen, animal, profileUrl]);

  if (!isOpen || !animal) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(profileUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPNG = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `Tag-${animal.tagNumber}-QR.png`;
    a.click();
  };

  const handlePrintTag = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Ear Tag - ${animal.tagNumber} (${animal.name || 'Unnamed'})</title>
          <style>
            @page { size: auto; margin: 10mm; }
            body { font-family: system-ui, -apple-system, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #fff; }
            .tag-card { border: 3px solid #4c1d95; border-radius: 16px; width: 320px; padding: 20px; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
            .farm-header { font-size: 14px; font-weight: 800; color: #4c1d95; text-transform: uppercase; letter-spacing: 1px; }
            .tag-number { font-size: 32px; font-weight: 900; color: #1c1917; margin: 6px 0; }
            .animal-name { font-size: 18px; font-weight: 700; color: #6d28d9; }
            .details { font-size: 12px; color: #57534e; margin: 8px 0 14px 0; }
            .qr-img { width: 200px; height: 200px; margin: 0 auto; display: block; border: 2px solid #e7e5e4; border-radius: 12px; padding: 4px; }
            .scan-tip { font-size: 10px; font-weight: 700; color: #78350f; text-transform: uppercase; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="tag-card">
            <div class="farm-header">${farmName || 'QK Farm'} Ear Tag</div>
            <div class="tag-number">#${animal.tagNumber}</div>
            <div class="animal-name">${animal.name || 'Livestock Record'}</div>
            <div class="details">${animal.breed} · ${speciesLabel(animal.species)} · ${animal.sex} ${animal.pasture ? `· Pasture: ${animal.pasture}` : ''}</div>
            <img src="${qrDataUrl}" class="qr-img" alt="QR Code" />
            <div class="scan-tip">Scan Camera to Open Animal Profile</div>
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 border border-purple-200 dark:border-purple-900/50 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-900 via-purple-800 to-indigo-900 p-5 text-white relative">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-purple-200 hover:text-white bg-purple-950/40 hover:bg-purple-950/80 rounded-full p-2 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-amber-400 text-purple-950 text-xs font-black rounded-full uppercase tracking-wider flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" /> Printable Ear Tag QR
            </span>
          </div>

          <h3 className="text-xl font-bold text-amber-300">
            Ear Tag #{animal.tagNumber}
          </h3>
          <p className="text-xs text-purple-200 mt-0.5">
            {animal.name ? `${animal.name} · ` : ''}{animal.breed} {speciesLabel(animal.species)}
          </p>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5 text-stone-800 dark:text-stone-100 flex flex-col items-center text-center">
          
          {/* Printable Ear Tag Card Mockup */}
          <div className="bg-gradient-to-b from-purple-50 via-purple-50/50 to-white dark:from-stone-800 dark:to-stone-850 border-2 border-purple-300 dark:border-purple-700/70 rounded-2xl p-5 shadow-md w-full max-w-xs relative flex flex-col items-center">
            <div className="text-[11px] font-black uppercase text-purple-900 dark:text-purple-300 tracking-wider">
              {farmName || 'QK Farm'} Tag
            </div>
            
            <div className="text-3xl font-black text-stone-900 dark:text-stone-100 my-1 font-mono tracking-tight">
              #{animal.tagNumber}
            </div>

            {animal.name && (
              <div className="text-sm font-bold text-purple-800 dark:text-purple-300 mb-0.5">
                {animal.name}
              </div>
            )}

            <div className="text-xs text-stone-600 dark:text-stone-400 mb-3">
              {animal.breed} · {speciesLabel(animal.species)} ({animal.sex})
            </div>

            {/* QR Code Container */}
            {qrDataUrl ? (
              <div className="p-2 bg-white rounded-xl border-2 border-purple-200 dark:border-purple-800 shadow-inner">
                <img src={qrDataUrl} alt={`QR Code for Tag ${animal.tagNumber}`} className="w-48 h-48 rounded-lg object-contain" />
              </div>
            ) : (
              <div className="w-48 h-48 bg-purple-100 dark:bg-stone-700 rounded-xl flex items-center justify-center text-xs text-purple-800 animate-pulse">
                Generating QR...
              </div>
            )}

            <div className="text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase mt-3 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> Scan with Phone Camera to Open Profile
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
            <button
              onClick={handlePrintTag}
              className="py-2.5 px-3 bg-purple-900 hover:bg-purple-950 text-amber-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform active:scale-95"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Print Ear Tag</span>
            </button>

            <button
              onClick={handleDownloadPNG}
              className="py-2.5 px-3 bg-amber-400 hover:bg-amber-300 text-purple-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition-transform active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>Download PNG</span>
            </button>

            <button
              onClick={handleCopyLink}
              className="col-span-2 py-2 px-3 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-stone-200 dark:border-stone-700 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-500" />}
              <span>{copied ? 'Direct Link Copied!' : 'Copy Direct Profile URL'}</span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};
