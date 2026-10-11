import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Smartphone, Download, X, Share, PlusSquare, CheckCircle2 } from 'lucide-react';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // If already installed in standalone mode, show a small subtle badge
  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-purple-950 bg-purple-100 rounded-full border border-purple-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-purple-800" />
        <span>Phone App Installed</span>
      </div>
    );
  }

  // Chromium / Android / Desktop install trigger
  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-yellow-300 bg-purple-900 hover:bg-purple-800 rounded-lg shadow-sm transition-all border border-purple-950 active:scale-95"
      >
        <Smartphone className="w-3.5 h-3.5 text-yellow-400" />
        <span>Install Phone App</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-purple-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg shadow-sm transition-all border border-yellow-500 active:scale-95"
        >
          <Smartphone className="w-3.5 h-3.5 text-purple-900" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/70 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 text-stone-900 space-y-4 animate-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2 font-bold text-stone-900 text-base">
                  <Smartphone className="w-5 h-5 text-purple-900" />
                  <span>Install QK Farm on iPhone</span>
                </div>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-stone-400 hover:text-stone-700 rounded-md"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-stone-600">
                <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-xl border border-purple-100">
                  <div className="p-2 bg-purple-900 text-yellow-300 rounded-lg shrink-0">
                    <Share className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-stone-900">Step 1:</span> Tap the <strong>Share</strong> button in Safari toolbar at the bottom of screen.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-purple-50 rounded-xl border border-purple-100">
                  <div className="p-2 bg-purple-900 text-yellow-300 rounded-lg shrink-0">
                    <PlusSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-stone-900">Step 2:</span> Scroll down and select <strong>Add to Home Screen</strong>.
                  </div>
                </div>
              </div>

              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 bg-purple-900 hover:bg-purple-800 text-yellow-300 font-bold rounded-xl text-xs transition-colors shadow-xs"
              >
                Got it, thanks!
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // General install prompt fallback
  return (
    <button
      onClick={() => {
        alert("To install QK Farm Management on your mobile phone:\n\n1. Open this website in Chrome, Safari, or Edge on your phone.\n2. Tap 'Add to Home Screen' or 'Install App' in your browser menu.");
      }}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-purple-950 bg-yellow-400 hover:bg-yellow-300 rounded-lg shadow-sm transition-all border border-yellow-500"
    >
      <Download className="w-3.5 h-3.5 text-purple-900" />
      <span>Install Phone App</span>
    </button>
  );
};
