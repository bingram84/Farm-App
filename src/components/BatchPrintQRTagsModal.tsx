import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Animal } from '../types/farm';
import { speciesLabel } from '../utils/speciesLabel';
import { X, Printer, QrCode, CheckCircle2, Sparkles, Filter } from 'lucide-react';
import { useFarm } from '../context/FarmContext';
import { getAppWebUrl } from '../utils/appWebUrl';

interface BatchPrintQRTagsModalProps {
  animals: Animal[];
  isOpen: boolean;
  onClose: () => void;
}

export const BatchPrintQRTagsModal: React.FC<BatchPrintQRTagsModalProps> = ({ animals, isOpen, onClose }) => {
  const { farmName } = useFarm();
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [selectedSpecies, setSelectedSpecies] = useState<string>('All');
  const [isGenerating, setIsGenerating] = useState(false);

  const filteredAnimals = selectedSpecies === 'All'
    ? animals
    : animals.filter(a => a.species === selectedSpecies);

  useEffect(() => {
    if (isOpen && animals.length > 0) {
      setIsGenerating(true);
      const generateAll = async () => {
        const map: Record<string, string> = {};
        const appUrl = getAppWebUrl();
        
        for (const a of animals) {
          try {
            const url = `${appUrl}?animalTag=${encodeURIComponent(a.tagNumber)}`;
            const dataUrl = await QRCode.toDataURL(url, {
              width: 200,
              margin: 1,
              color: { dark: '#3b0764', light: '#ffffff' }
            });
            map[a.id] = dataUrl;
          } catch (e) {
            console.error('Failed batch QR for tag:', a.tagNumber, e);
          }
        }
        setQrMap(map);
        setIsGenerating(false);
      };

      generateAll();
    }
  }, [isOpen, animals]);

  if (!isOpen) return null;

  const handlePrintSheet = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const cardsHtml = filteredAnimals.map(a => `
      <div class="tag-card">
        <div class="farm-header">${farmName || 'QK Farm'} Tag</div>
        <div class="tag-number">#${a.tagNumber}</div>
        <div class="animal-name">${a.name || a.breed}</div>
        <div class="details">${speciesLabel(a.species)} · ${a.sex} ${a.pasture ? `· ${a.pasture}` : ''}</div>
        <img src="${qrMap[a.id] || ''}" class="qr-img" />
        <div class="scan-tip">Scan Camera to Open</div>
      </div>
    `).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${farmName || 'QK Farm'} - Herd Ear Tags Printable Sheet</title>
          <style>
            @page { size: portrait; margin: 10mm; }
            body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 10px; background: #fff; }
            .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
            .tag-card { border: 2px solid #4c1d95; border-radius: 12px; padding: 12px; text-align: center; page-break-inside: avoid; }
            .farm-header { font-size: 10px; font-weight: 800; color: #4c1d95; text-transform: uppercase; }
            .tag-number { font-size: 22px; font-weight: 900; color: #1c1917; margin: 2px 0; }
            .animal-name { font-size: 13px; font-weight: 700; color: #6d28d9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .details { font-size: 10px; color: #57534e; margin: 4px 0; }
            .qr-img { width: 130px; height: 130px; margin: 0 auto; display: block; border: 1px solid #e7e5e4; border-radius: 8px; }
            .scan-tip { font-size: 8px; font-weight: 700; color: #78350f; text-transform: uppercase; margin-top: 6px; }
          </style>
        </head>
        <body>
          <h2 style="text-align: center; color: #4c1d95; margin-bottom: 16px;">
            ${farmName || 'QK Farm'} Ear Tags Sheet (${filteredAnimals.length} Animals)
          </h2>
          <div class="grid">
            ${cardsHtml}
          </div>
          <script>
            window.onload = function() { window.print(); window.close(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const speciesList = ['All', ...Array.from(new Set(animals.map(a => a.species)))];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 border border-purple-200 dark:border-purple-900/50 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-900 via-purple-800 to-indigo-900 p-5 text-white relative flex-shrink-0">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-purple-200 hover:text-white bg-purple-950/40 hover:bg-purple-950/80 rounded-full p-2 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-amber-400 text-purple-950 text-xs font-black rounded-full uppercase tracking-wider flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Batch Print Ear Tags
            </span>
            <span className="text-xs text-purple-200 font-mono">
              {filteredAnimals.length} Tags Selected
            </span>
          </div>

          <h3 className="text-xl font-bold text-amber-300">
            Herd QR Ear Tag Printable Sheet
          </h3>
          <p className="text-xs text-purple-200 mt-0.5">
            Print high-resolution QR ear tags formatted for standard label sheets or ear tag printers.
          </p>

          {/* Species Filter Bar */}
          <div className="flex items-center gap-2 mt-4 overflow-x-auto no-scrollbar">
            <Filter className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            <span className="text-xs text-purple-200 shrink-0">Filter Species:</span>
            {speciesList.map(sp => (
              <button
                key={sp}
                onClick={() => setSelectedSpecies(sp)}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  selectedSpecies === sp
                    ? 'bg-amber-400 text-purple-950 shadow-sm'
                    : 'bg-purple-950/50 text-purple-200 hover:bg-purple-800/60'
                }`}
              >
                {speciesLabel(sp)}
              </button>
            ))}
          </div>
        </div>

        {/* Grid Preview */}
        <div className="p-5 overflow-y-auto flex-1 bg-stone-50 dark:bg-stone-900/50 space-y-4">
          {isGenerating ? (
            <div className="py-12 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-purple-600 animate-spin mx-auto" />
              <p className="text-sm font-semibold text-purple-900 dark:text-purple-300">Generating Herd QR Codes...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredAnimals.map(a => (
                <div key={a.id} className="bg-white dark:bg-stone-800 border border-purple-200 dark:border-purple-800/60 rounded-xl p-3 text-center space-y-1.5 shadow-xs">
                  <div className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
                    {farmName || 'QK Farm'}
                  </div>
                  <div className="text-lg font-black text-stone-900 dark:text-stone-100 font-mono leading-none">
                    #{a.tagNumber}
                  </div>
                  <div className="text-xs font-bold text-purple-900 dark:text-purple-300 truncate">
                    {a.name || a.breed}
                  </div>
                  
                  {qrMap[a.id] ? (
                    <img src={qrMap[a.id]} alt={`QR ${a.tagNumber}`} className="w-28 h-28 mx-auto rounded-lg border border-stone-200 dark:border-stone-700 p-1 bg-white" />
                  ) : (
                    <div className="w-28 h-28 mx-auto bg-stone-100 dark:bg-stone-700 rounded-lg flex items-center justify-center text-[10px] text-stone-400">
                      Loading...
                    </div>
                  )}

                  <div className="text-[9px] text-stone-500 truncate">
                    {speciesLabel(a.species)} · {a.sex}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-white dark:bg-stone-950 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between flex-shrink-0">
          <span className="text-xs text-stone-500">
            Formatted 3-column printable sheet
          </span>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 font-semibold text-xs rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handlePrintSheet}
              disabled={isGenerating || filteredAnimals.length === 0}
              className="px-5 py-2 bg-purple-900 hover:bg-purple-950 text-amber-300 font-bold text-xs rounded-xl transition-transform active:scale-95 shadow-sm flex items-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Print {filteredAnimals.length} Ear Tags</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
