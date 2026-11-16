import React, { useState } from 'react';
import { 
  Monitor, 
  Smartphone, 
  Laptop, 
  Download, 
  X, 
  CheckCircle2, 
  ExternalLink, 
  Copy, 
  Check, 
  Sparkles, 
  ShieldCheck, 
  RefreshCw,
  ArrowRightLeft,
  Share2
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PCDesktopDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PCDesktopDownloadModal: React.FC<PCDesktopDownloadModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<'install-pc' | 'play-store-pc' | 'sync'>('install-pc');

  if (!isOpen) return null;

  const getAppWebUrl = (): string => {
    const appWebUrl = 'https://gen-lang-client-0588394786.web.app';
    if (typeof window === 'undefined') return appWebUrl;
    const host = window.location.hostname;
    const protocol = window.location.protocol;
    if (!host || host === 'localhost' || host === '127.0.0.1' || protocol === 'file:' || protocol === 'capacitor:') {
      return appWebUrl;
    }
    return window.location.origin;
  };

  const currentUrl = getAppWebUrl();

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150">
      <div 
        className="relative my-auto bg-[#0d0f14] text-white rounded-3xl shadow-2xl border border-stone-800 w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pc-modal-title"
      >
        {/* Header Banner */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-950/80 via-purple-950/60 to-stone-900 border-b border-stone-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-400 text-stone-950 flex items-center justify-center font-bold shadow-lg shadow-emerald-950/50 shrink-0">
              <Monitor className="w-6 h-6 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="pc-modal-title" className="text-lg sm:text-xl font-black text-white">
                  Switch Between Phone & PC
                </h2>
                <span className="text-[10px] bg-emerald-400/20 text-emerald-300 font-mono font-bold px-2 py-0.5 rounded-full border border-emerald-400/30">
                  Cross-Platform
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-1">
                Download and install QK Farm Management onto your PC, Mac, or Chromebook for full desktop office management.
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

        {/* Navigation Tabs */}
        <div className="flex border-b border-stone-800 bg-[#090b0e] px-4 pt-2 gap-2 text-xs font-bold overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('install-pc')}
            className={`px-4 py-2.5 rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'install-pc'
                ? 'border-emerald-400 text-emerald-300 bg-stone-900/60 font-black'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Laptop className="w-4 h-4" />
            <span>1-Click PC & Desktop App</span>
          </button>

          <button
            onClick={() => setActiveTab('play-store-pc')}
            className={`px-4 py-2.5 rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'play-store-pc'
                ? 'border-emerald-400 text-emerald-300 bg-stone-900/60 font-black'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Google Play Store on PC</span>
          </button>

          <button
            onClick={() => setActiveTab('sync')}
            className={`px-4 py-2.5 rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'sync'
                ? 'border-emerald-400 text-emerald-300 bg-stone-900/60 font-black'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ArrowRightLeft className="w-4 h-4 text-amber-400" />
            <span>Field & Office Sync</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5 text-xs max-h-[65vh] overflow-y-auto">
          
          {/* TAB 1: 1-Click PC & Desktop App */}
          {activeTab === 'install-pc' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-emerald-950/40 via-stone-900 to-stone-900 p-4 rounded-2xl border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <span className="font-extrabold text-sm text-white">Direct PC / Mac / Windows App</span>
                  </div>
                  <p className="text-stone-300 text-xs mt-1 leading-relaxed">
                    Installs natively on Windows 10/11, macOS, and Linux. Runs in a dedicated widescreen window without browser tabs, with full offline capability and Windows Taskbar / Start Menu integration.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isInstalled ? (
                    <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-xl font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>App Installed on this Device</span>
                    </div>
                  ) : isInstallable ? (
                    <button
                      onClick={handleInstallClick}
                      className="flex items-center gap-2 px-5 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black rounded-xl shadow-lg shadow-emerald-950/40 active:scale-95 transition-all"
                    >
                      <Download className="w-4 h-4 stroke-[2.5]" />
                      <span>Install on this PC</span>
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => window.open(currentUrl, '_blank')}
                        className="flex items-center gap-2 px-4 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black rounded-xl shadow-md active:scale-95 transition-all"
                      >
                        <ExternalLink className="w-4 h-4 stroke-[2.5]" />
                        <span>Open Direct Tab to Install</span>
                      </button>

                      <a
                        href="/qk-farm-android-project.zip"
                        download="qk-farm-android-project.zip"
                        className="flex items-center gap-2 px-4 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-black rounded-xl shadow-md active:scale-95 transition-all"
                      >
                        <Download className="w-4 h-4 stroke-[2.5]" />
                        <span>Download Project ZIP (.zip)</span>
                      </a>

                      <button
                        onClick={handleCopyLink}
                        className="flex items-center gap-2 px-3.5 py-2.5 bg-stone-800 hover:bg-stone-700 text-emerald-300 font-bold rounded-xl border border-emerald-500/40 active:scale-95 transition-all"
                      >
                        {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Step-by-step for browser install */}
              <div className="bg-[#12161f] p-4 rounded-2xl border border-stone-800 space-y-3">
                <h3 className="font-bold text-white text-xs uppercase tracking-wider text-stone-400">
                  How to Install on Your PC or Mac in 10 Seconds
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-stone-900/80 p-3 rounded-xl border border-stone-800">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">1</div>
                    <div className="font-bold text-stone-200">Open on PC Browser</div>
                    <p className="text-[11px] text-stone-400 mt-1">Open this link in Google Chrome, Microsoft Edge, or Brave on your PC or Mac.</p>
                  </div>
                  <div className="bg-stone-900/80 p-3 rounded-xl border border-stone-800">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">2</div>
                    <div className="font-bold text-stone-200">Click Install Icon</div>
                    <p className="text-[11px] text-stone-400 mt-1">Click the computer screen icon with a down arrow located at the right end of the address bar.</p>
                  </div>
                  <div className="bg-stone-900/80 p-3 rounded-xl border border-stone-800">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs mb-2">3</div>
                    <div className="font-bold text-stone-200">Pin to Taskbar</div>
                    <p className="text-[11px] text-stone-400 mt-1">Select "Install" and click "Pin to Taskbar" or "Create Desktop Shortcut".</p>
                  </div>
                </div>
              </div>

              {/* Share link to PC */}
              <div className="flex items-center justify-between p-3.5 bg-stone-900 rounded-xl border border-stone-800">
                <div className="flex items-center gap-2.5 truncate mr-2">
                  <Share2 className="w-4 h-4 text-stone-400 shrink-0" />
                  <span className="text-stone-300 truncate font-mono text-[11px]">{currentUrl}</span>
                </div>
                <button
                  onClick={handleCopyLink}
                  className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white rounded-lg font-bold text-xs transition-colors shrink-0 flex items-center gap-1.5"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: Google Play Store on PC */}
          {activeTab === 'play-store-pc' && (
            <div className="space-y-4">
              <div className="bg-purple-950/30 border border-purple-500/30 p-4 rounded-2xl space-y-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-yellow-300" />
                  <span className="font-black text-white text-sm">Google Play Store on PC & Chromebooks</span>
                </div>
                <p className="text-stone-300 leading-relaxed text-xs">
                  We have fully updated your app package (<span className="font-mono text-emerald-400 font-bold">versionCode 4</span> / <span className="font-mono text-emerald-400 font-bold">versionName 1.0.3</span>) with Google Play's required PC & Chromebook hardware declarations:
                </p>
              </div>

              {/* Checklist configured */}
              <div className="bg-[#12161f] p-4 rounded-2xl border border-stone-800 space-y-2.5">
                <h4 className="font-bold text-white text-xs uppercase tracking-wider text-stone-400">
                  Configured Play Store PC Requirements (Ready in Build v1.0.3):
                </h4>
                <div className="space-y-2">
                  <div className="flex items-start gap-2.5 bg-stone-900/60 p-2.5 rounded-xl border border-stone-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-stone-200">Touchscreen Hardware Not Required</div>
                      <div className="text-[11px] text-stone-400">
                        Added <code className="text-emerald-400 font-mono">android.hardware.touchscreen=false</code>. This unblocks Google Play from hiding the app on desktop PCs, laptops, and monitors without touchscreens.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 bg-stone-900/60 p-2.5 rounded-xl border border-stone-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-stone-200">Mouse, Keyboard & Trackpad Navigation Support</div>
                      <div className="text-[11px] text-stone-400">
                        Added <code className="text-emerald-400 font-mono">android.hardware.type.pc=false</code> and <code className="text-emerald-400 font-mono">android.hardware.faketouch=false</code>.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 bg-stone-900/60 p-2.5 rounded-xl border border-stone-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-stone-200">Multi-Window & Dynamic Desktop Resizing</div>
                      <div className="text-[11px] text-stone-400">
                        Configured <code className="text-emerald-400 font-mono">resizeableActivity=true</code> and large screens support for 4K desktop monitors and multi-tasking split screens.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Instructions in Play Console */}
              <div className="bg-stone-900 p-4 rounded-2xl border border-stone-800 space-y-2">
                <div className="font-extrabold text-white text-xs">Steps in Google Play Console to enable PC download:</div>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-stone-300 leading-relaxed">
                  <li>Log in to your <strong>Google Play Console</strong>.</li>
                  <li>In the left sidebar, navigate to <strong>Setup</strong> &gt; <strong>Advanced settings</strong> &gt; <strong>Form factors</strong>.</li>
                  <li>Click <strong>+ Add form factor</strong> and select <strong>ChromeOS</strong> and <strong>Tablets / Large screens</strong>.</li>
                  <li>Create a new release under your Closed Testing track and upload the updated build (v1.0.3).</li>
                  <li>Google Play will now allow testers on Chromebooks, PCs, and laptops to download directly!</li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 3: Field & Office Sync */}
          {activeTab === 'sync' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-gradient-to-br from-amber-950/30 to-stone-900 p-4 rounded-2xl border border-amber-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-amber-300 font-extrabold text-sm">
                    <Smartphone className="w-5 h-5" />
                    <span>In the Field (Mobile)</span>
                  </div>
                  <ul className="text-[11px] text-stone-300 space-y-1.5 list-disc list-inside">
                    <li>QR Ear-tag field scanning with phone camera</li>
                    <li>Pasture moves and quick birthing notes on the spot</li>
                    <li>Full offline caching when deep in the pastures</li>
                  </ul>
                </div>

                <div className="bg-gradient-to-br from-cyan-950/30 to-stone-900 p-4 rounded-2xl border border-cyan-500/30 space-y-2">
                  <div className="flex items-center gap-2 text-cyan-300 font-extrabold text-sm">
                    <Monitor className="w-5 h-5" />
                    <span>In the Office (PC / Desktop)</span>
                  </div>
                  <ul className="text-[11px] text-stone-300 space-y-1.5 list-disc list-inside">
                    <li>Batch CSV / Excel mass herd & flock migration</li>
                    <li>Deep pedigree ancestry exploration across generations</li>
                    <li>Print full batch sheets of QR ear tags on farm printers</li>
                    <li>Export farm compliance reports to Google Docs & PDF</li>
                  </ul>
                </div>
              </div>

              <div className="bg-emerald-950/30 p-4 rounded-2xl border border-emerald-500/30 flex items-center gap-3">
                <RefreshCw className="w-5 h-5 text-emerald-400 shrink-0" />
                <p className="text-xs text-stone-300 leading-relaxed">
                  <strong>Automatic Real-Time Cloud Sync:</strong> Any record entered on your phone while in the field updates your office PC in real time through your cloud database.
                </p>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-[#090b0e] border-t border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-stone-400 text-[11px] flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Version 1.0.3 (Code 4) · PC & Large-Screen Ready</span>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleCopyLink}
              className="flex-1 sm:flex-none px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy PC Link'}</span>
            </button>
            <button
              onClick={onClose}
              className="flex-1 sm:flex-none px-5 py-2 bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black rounded-xl transition-colors"
            >
              Done
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
