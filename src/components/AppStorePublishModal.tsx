import React, { useState } from 'react';
import { 
  Download, 
  Smartphone, 
  Apple, 
  Package, 
  CheckCircle2, 
  Copy, 
  ExternalLink, 
  Sparkles, 
  ShieldCheck, 
  FileCode, 
  Layers, 
  HelpCircle,
  X,
  FileText,
  Terminal,
  Check
} from 'lucide-react';

interface AppStorePublishModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AppStorePublishModal: React.FC<AppStorePublishModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'quick' | 'capacitor' | 'metadata' | 'pwa'>('quick');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleDownloadCapacitorConfig = () => {
    const config = {
      appId: "com.qkfarm.management",
      appName: "QK Farm Management",
      webDir: "dist",
      bundledWebRuntime: false,
      server: {
        androidScheme: "https"
      },
      plugins: {
        SplashScreen: {
          launchShowDuration: 2000,
          backgroundColor: "#4c1d95",
          showSpinner: false
        },
        StatusBar: {
          style: "DARK",
          backgroundColor: "#4c1d95"
        }
      }
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capacitor.config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAppBundleInfo = () => {
    const readmeContent = `# QK Farm Management - App Store Publishing Package

## Package Identifiers
- App Name: QK Farm Management
- Bundle ID: com.qkfarm.management
- Version: 1.0.0
- Theme Colors: Primary Purple (#4c1d95), Accent Yellow (#eab308)

## 1. Google Play Store Publishing (Android)
Option A: PWABuilder (Easiest - No Android Studio Required)
1. Visit https://www.pwabuilder.com
2. Enter your deployed app URL: ${window.location.origin}
3. Click "Package for Android" (.aab file for Play Store)
4. Upload the generated .aab to Google Play Console.

Option B: Capacitor Native Build
1. Run in terminal:
   npm install
   npm run build
   npx cap add android
   npx cap open android
2. In Android Studio, select "Build > Generate Signed Bundle / APK"
3. Upload to Google Play Console (https://play.google.com/console)

## 2. Apple App Store Publishing (iOS)
1. Run in terminal:
   npm install
   npm run build
   npx cap add ios
   npx cap open ios
2. In Xcode, configure your Apple Developer Signing Team.
3. Select "Product > Archive" and click "Distribute App" to App Store Connect.

## Store Listing Info
- Category: Business / Productivity / Agriculture
- Content Rating: Everyone (4+)
- Keywords: farm management, livestock tracker, cattle, harvest log, grazing rotation, veterinary, herd manager
`;

    const blob = new Blob([readmeContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'QK-Farm-AppStore-Publishing-Guide.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white dark:bg-stone-900 border border-purple-200 dark:border-purple-900/50 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-purple-900 via-purple-800 to-indigo-900 p-5 sm:p-6 text-white relative flex-shrink-0">
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 text-purple-200 hover:text-white bg-purple-950/40 hover:bg-purple-950/80 rounded-full p-2 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-2">
            <img src="/icon.svg" alt="QK Farm Icon" className="w-9 h-9 rounded-xl shadow-md border border-amber-400/60 object-cover" />
            <span className="px-3 py-1 bg-amber-400 text-purple-950 text-xs font-bold rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" /> App Store Ready
            </span>
            <span className="text-xs text-purple-200 font-mono">v1.0.0 (com.qkfarm.management)</span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-amber-300">
            Publish QK Farm to App Stores
          </h2>
          <p className="text-purple-100 text-sm mt-1 max-w-2xl">
            QK Farm Management is pre-configured for both Apple App Store (iOS) and Google Play Store (Android) using Capacitor & PWABuilder.
          </p>

          {/* Navigation Tabs */}
          <div className="flex gap-2 mt-5 border-b border-purple-700/60 pb-0 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab('quick')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'quick'
                  ? 'bg-white text-purple-900 shadow-md font-bold'
                  : 'text-purple-200 hover:text-white hover:bg-purple-800/40'
              }`}
            >
              <Package className="w-4 h-4 text-amber-500" /> 1-Click Publishing (PWABuilder)
            </button>

            <button
              onClick={() => setActiveTab('capacitor')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'capacitor'
                  ? 'bg-white text-purple-900 shadow-md font-bold'
                  : 'text-purple-200 hover:text-white hover:bg-purple-800/40'
              }`}
            >
              <Terminal className="w-4 h-4 text-purple-600" /> Capacitor Native Xcode & Android
            </button>

            <button
              onClick={() => setActiveTab('metadata')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'metadata'
                  ? 'bg-white text-purple-900 shadow-md font-bold'
                  : 'text-purple-200 hover:text-white hover:bg-purple-800/40'
              }`}
            >
              <FileText className="w-4 h-4 text-emerald-600" /> Store Listing Assets
            </button>

            <button
              onClick={() => setActiveTab('pwa')}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'pwa'
                  ? 'bg-white text-purple-900 shadow-md font-bold'
                  : 'text-purple-200 hover:text-white hover:bg-purple-800/40'
              }`}
            >
              <Smartphone className="w-4 h-4 text-amber-500" /> Direct PWA Install
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 text-stone-800 dark:text-stone-100 bg-stone-50/50 dark:bg-stone-900">
          
          {/* TAB 1: QUICK 1-CLICK PUBLISHING */}
          {activeTab === 'quick' && (
            <div className="space-y-6">
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl p-4 flex items-start gap-3">
                <Sparkles className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-amber-900 dark:text-amber-200 text-sm">
                    Fastest Method: PWABuilder Store Exporter
                  </h3>
                  <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-1">
                    PWABuilder (backed by Microsoft & Google) wraps your web application into native Google Play Store (<code className="font-mono bg-amber-100 dark:bg-amber-900/50 px-1 rounded">.aab</code>) and Apple App Store packages with zero native code required!
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {/* Play Store Box */}
                <div className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl p-5 space-y-3 shadow-sm hover:border-purple-300 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-stone-900 dark:text-stone-100">Google Play Store</h4>
                        <p className="text-xs text-stone-500">Android App Bundle (.aab)</p>
                      </div>
                    </div>
                    <span className="text-xs bg-emerald-100 text-emerald-800 font-medium px-2 py-0.5 rounded-full">
                      Ready
                    </span>
                  </div>

                  <ul className="text-xs space-y-2 text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-100 dark:border-stone-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Web App Manifest with standalone display & splash screen configured</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Service worker offline caching enabled for field use</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>Full Play Store Trusted Web Activity (TWA) compliance</span>
                    </li>
                  </ul>

                  <div className="pt-2">
                    <a 
                      href="https://www.pwabuilder.com" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-4 rounded-lg text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                      Export Play Store Package <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {/* App Store Box */}
                <div className="bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl p-5 space-y-3 shadow-sm hover:border-purple-300 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold">
                        <Apple className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-stone-900 dark:text-stone-100">Apple App Store</h4>
                        <p className="text-xs text-stone-500">iOS / iPadOS Package</p>
                      </div>
                    </div>
                    <span className="text-xs bg-purple-100 text-purple-800 font-medium px-2 py-0.5 rounded-full">
                      Ready
                    </span>
                  </div>

                  <ul className="text-xs space-y-2 text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-100 dark:border-stone-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                      <span>iOS Apple Touch icons & viewport-fit=cover status bar styling</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                      <span>Capacitor iOS project structure pre-built in repository</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                      <span>WKWebView hardware accelerated touch performance</span>
                    </li>
                  </ul>

                  <div className="pt-2">
                    <button
                      onClick={() => setActiveTab('capacitor')}
                      className="w-full bg-purple-900 hover:bg-purple-950 text-white font-semibold py-2.5 px-4 rounded-lg text-xs flex items-center justify-center gap-2 transition-colors shadow-sm"
                    >
                      View Xcode / Capacitor Steps <Terminal className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Download README & Config */}
              <div className="bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800/40 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-900 text-amber-300 flex items-center justify-center font-bold shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-purple-950 dark:text-purple-200 text-sm">Download App Store Deployment Guide</h4>
                    <p className="text-xs text-purple-800 dark:text-purple-300">Contains full submission parameters, bundle IDs, and asset specifications.</p>
                  </div>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    onClick={handleDownloadAppBundleInfo}
                    className="flex-1 sm:flex-initial bg-amber-400 hover:bg-amber-300 text-purple-950 font-bold px-4 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Guide (.md)
                  </button>
                  <button
                    onClick={handleDownloadCapacitorConfig}
                    className="flex-1 sm:flex-initial bg-purple-900 hover:bg-purple-800 text-white font-semibold px-4 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  >
                    <FileCode className="w-3.5 h-3.5" /> capacitor.config.json
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CAPACITOR COMMANDS */}
          {activeTab === 'capacitor' && (
            <div className="space-y-5">
              <div className="bg-stone-900 text-stone-100 rounded-xl p-4 font-mono text-xs space-y-3 relative">
                <div className="flex items-center justify-between text-stone-400 border-b border-stone-800 pb-2">
                  <span className="flex items-center gap-2 text-amber-400 font-bold">
                    <Terminal className="w-4 h-4" /> Native Capacitor Build Commands
                  </span>
                  <span className="text-[10px] bg-purple-900/60 text-purple-200 px-2 py-0.5 rounded">
                    @capacitor/core v7 installed
                  </span>
                </div>

                <div className="space-y-4 pt-1">
                  <div>
                    <div className="text-stone-400 text-[11px] mb-1"># 1. Build web bundle & sync native platforms</div>
                    <div className="flex items-center justify-between bg-stone-950 p-2.5 rounded border border-stone-800">
                      <code className="text-emerald-400">npm run cap:build</code>
                      <button
                        onClick={() => handleCopy('npm run cap:build', 'cap:build')}
                        className="text-stone-400 hover:text-white p-1 rounded"
                      >
                        {copiedKey === 'cap:build' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-stone-400 text-[11px] mb-1"># 2. Add and open Android Studio (Creates .aab for Play Store)</div>
                    <div className="flex items-center justify-between bg-stone-950 p-2.5 rounded border border-stone-800">
                      <code className="text-emerald-400">npm run cap:add:android && npx cap open android</code>
                      <button
                        onClick={() => handleCopy('npm run cap:add:android && npx cap open android', 'cap:android')}
                        className="text-stone-400 hover:text-white p-1 rounded"
                      >
                        {copiedKey === 'cap:android' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-stone-400 text-[11px] mb-1"># 3. Add and open Xcode (Creates iOS App Store archive)</div>
                    <div className="flex items-center justify-between bg-stone-950 p-2.5 rounded border border-stone-800">
                      <code className="text-emerald-400">npm run cap:add:ios && npx cap open ios</code>
                      <button
                        onClick={() => handleCopy('npm run cap:add:ios && npx cap open ios', 'cap:ios')}
                        className="text-stone-400 hover:text-white p-1 rounded"
                      >
                        {copiedKey === 'cap:ios' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step-by-step Workflow */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="border border-stone-200 dark:border-stone-800 rounded-xl p-4 bg-white dark:bg-stone-800 space-y-2">
                  <h4 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">1</span>
                    Google Play Submission Steps
                  </h4>
                  <ol className="text-xs text-stone-600 dark:text-stone-300 space-y-1.5 list-decimal pl-5">
                    <li>Create developer account at <strong>play.google.com/console</strong> ($25 fee)</li>
                    <li>Open project in Android Studio using command above</li>
                    <li>Select <strong>Build &gt; Generate Signed Bundle / APK</strong></li>
                    <li>Create new keystore file and choose <strong>Android App Bundle (.aab)</strong></li>
                    <li>Upload <code className="bg-stone-100 dark:bg-stone-700 px-1 rounded">app-release.aab</code> in Google Play Console under Production / Closed Testing.</li>
                  </ol>
                </div>

                <div className="border border-stone-200 dark:border-stone-800 rounded-xl p-4 bg-white dark:bg-stone-800 space-y-2">
                  <h4 className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-purple-100 text-purple-800 font-bold text-xs flex items-center justify-center">2</span>
                    Apple App Store Submission Steps
                  </h4>
                  <ol className="text-xs text-stone-600 dark:text-stone-300 space-y-1.5 list-decimal pl-5">
                    <li>Enroll in Apple Developer Program at <strong>developer.apple.com</strong> ($99/yr)</li>
                    <li>Open iOS project in Xcode using command above</li>
                    <li>Select target device as <strong>Any iOS Device (arm64)</strong></li>
                    <li>Select <strong>Product &gt; Archive</strong> from Xcode menu</li>
                    <li>Click <strong>Distribute App</strong> to send binary directly to App Store Connect / TestFlight.</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: STORE METADATA */}
          {activeTab === 'metadata' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
                <h3 className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                  Ready-To-Use App Store Listing Copy & Details
                </h3>
                <span className="text-xs text-purple-700 dark:text-purple-400 font-medium">
                  Copy & paste into Play Console & App Store Connect
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {/* App Icon Asset */}
                <div className="bg-purple-50/70 dark:bg-purple-950/30 p-3.5 rounded-xl border border-purple-200 dark:border-purple-800/60 flex items-center justify-between">
                  <div className="flex items-center gap-3.5">
                    <img src="/icon.svg" alt="App Store Icon" className="w-14 h-14 rounded-2xl shadow-md border-2 border-amber-400 object-cover shrink-0" />
                    <div>
                      <span className="text-purple-700 dark:text-purple-300 block text-[10px] uppercase font-bold tracking-wider">App Store Icon Asset</span>
                      <span className="font-bold text-stone-900 dark:text-stone-100 text-sm block">Purple & Yellow QK Icon</span>
                      <span className="text-[11px] text-stone-600 dark:text-stone-400">Vector SVG (512x512) · iOS App Store & Google Play ready</span>
                    </div>
                  </div>
                  <a
                    href="/icon.svg"
                    download="qk-farm-app-icon.svg"
                    className="px-3 py-1.5 bg-purple-900 hover:bg-purple-950 text-amber-300 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors shadow-sm shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Icon
                  </a>
                </div>

                {/* App Name */}
                <div className="bg-white dark:bg-stone-800 p-3 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-between">
                  <div>
                    <span className="text-stone-400 block text-[10px] uppercase font-bold">App Name (30 char limit)</span>
                    <span className="font-semibold text-stone-900 dark:text-stone-100">QK Farm Management</span>
                  </div>
                  <button
                    onClick={() => handleCopy('QK Farm Management', 'meta:name')}
                    className="px-2.5 py-1 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 rounded font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1"
                  >
                    {copiedKey === 'meta:name' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />} Copy
                  </button>
                </div>

                {/* Subtitle */}
                <div className="bg-white dark:bg-stone-800 p-3 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-between">
                  <div>
                    <span className="text-stone-400 block text-[10px] uppercase font-bold">Short Description / Subtitle</span>
                    <span className="font-semibold text-stone-900 dark:text-stone-100">Smart Livestock, Pasture, Feed & Harvest Manager</span>
                  </div>
                  <button
                    onClick={() => handleCopy('Smart Livestock, Pasture, Feed & Harvest Manager', 'meta:sub')}
                    className="px-2.5 py-1 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 rounded font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1"
                  >
                    {copiedKey === 'meta:sub' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />} Copy
                  </button>
                </div>

                {/* Bundle ID */}
                <div className="bg-white dark:bg-stone-800 p-3 rounded-lg border border-stone-200 dark:border-stone-700 flex items-center justify-between">
                  <div>
                    <span className="text-stone-400 block text-[10px] uppercase font-bold">App Bundle Identifier</span>
                    <span className="font-mono font-semibold text-purple-700 dark:text-purple-400">com.qkfarm.management</span>
                  </div>
                  <button
                    onClick={() => handleCopy('com.qkfarm.management', 'meta:id')}
                    className="px-2.5 py-1 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 rounded font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1"
                  >
                    {copiedKey === 'meta:id' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />} Copy
                  </button>
                </div>

                {/* Description */}
                <div className="bg-white dark:bg-stone-800 p-3.5 rounded-lg border border-stone-200 dark:border-stone-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400 block text-[10px] uppercase font-bold">Full Description</span>
                    <button
                      onClick={() => handleCopy(`QK Farm Management is the all-in-one mobile livestock, pasture rotation, harvest logging, medical records, and feed inventory tracker designed for modern farmers, ranchers, and homesteaders.

Key Features:
• Complete Livestock Records: Track ear tags, breeds, status, sire/dam lineage, vaccinations, weight gain, and health notes.
• Smart Pasture & Rotational Grazing: Interactive map view, resting days calculation, and forage condition indicators.
• Voice Assistant ("Hey Google / Siri"): Enter animal logs hands-free in the field using natural voice dictation.
• Harvest & Meat Yield Logging: Track crop yields, butchering weights, cuts, and cold storage inventory.
• Feed Inventory & Reorder Alerts: Monitor hay bales, grain bags, mineral blocks, and low-stock warnings.
• Offline Capabilities: Fully functional in rural areas with low or zero cell coverage.`, 'meta:desc')}
                      className="px-2.5 py-1 bg-stone-100 dark:bg-stone-700 hover:bg-stone-200 rounded font-medium text-stone-700 dark:text-stone-200 flex items-center gap-1"
                    >
                      {copiedKey === 'meta:desc' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />} Copy Text
                    </button>
                  </div>
                  <p className="text-stone-600 dark:text-stone-300 leading-relaxed text-[11px] whitespace-pre-line bg-stone-50 dark:bg-stone-900/50 p-2.5 rounded border border-stone-100 dark:border-stone-800">
                    QK Farm Management is the all-in-one mobile livestock, pasture rotation, harvest logging, medical records, and feed inventory tracker designed for modern farmers, ranchers, and homesteaders...
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: DIRECT PWA INSTALL */}
          {activeTab === 'pwa' && (
            <div className="space-y-4">
              <div className="bg-purple-900 text-white rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <img src="/icon.svg" alt="QK Icon" className="w-12 h-12 rounded-xl shadow-md border border-amber-400/60 object-cover" />
                  <div>
                    <h3 className="text-lg font-bold text-amber-300">Install Directly as Phone App Now</h3>
                    <p className="text-xs text-purple-200">You don't need to wait for store review — install QK Farm directly to your phone right now!</p>
                  </div>
                </div>

                <div className="pt-2 grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-purple-950/60 p-3 rounded-lg border border-purple-800/80">
                    <span className="font-bold text-amber-300 block mb-1">iPhone / iPad (Safari):</span>
                    <ol className="list-decimal pl-4 space-y-1 text-purple-200">
                      <li>Tap the <strong>Share</strong> button at bottom of Safari</li>
                      <li>Scroll down and tap <strong>"Add to Home Screen"</strong></li>
                      <li>Tap <strong>Add</strong> in top right corner</li>
                    </ol>
                  </div>

                  <div className="bg-purple-950/60 p-3 rounded-lg border border-purple-800/80">
                    <span className="font-bold text-amber-300 block mb-1">Android Phone (Chrome):</span>
                    <ol className="list-decimal pl-4 space-y-1 text-purple-200">
                      <li>Tap the <strong>3 dots menu</strong> in top right of Chrome</li>
                      <li>Tap <strong>"Install app"</strong> or <strong>"Add to Home Screen"</strong></li>
                      <li>Confirm installation</li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-100 dark:bg-stone-950 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Capacitor & Web App Manifest Validated</span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 bg-purple-900 hover:bg-purple-950 text-white font-semibold text-xs rounded-lg transition-colors shadow-sm"
          >
            Close Publishing Center
          </button>
        </div>

      </div>
    </div>
  );
};
