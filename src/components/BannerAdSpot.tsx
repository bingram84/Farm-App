import React, { useState, useEffect, useRef } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  AdMob,
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize
} from '@capacitor-community/admob';
import { reportError } from '../utils/errorReporting';
import { webAdSenseMode } from '../utils/webAdSense';
import { WebAdSenseBanner } from './WebAdSenseBanner';
import { useSubscription } from '../context/SubscriptionContext';
import { 
  Megaphone, 
  X, 
  Settings, 
  Info, 
  Check
} from 'lucide-react';

interface BannerAdSpotProps {
  placement?: 'top-leaderboard' | 'in-feed' | 'bottom-sticky';
  className?: string;
  onAdConsentChange?: (canRequestAds: boolean) => void;
}

const TEST_BANNER_AD_ID = 'ca-app-pub-3940256099942544/6300978111';
const PRODUCTION_BANNER_AD_ID = 'ca-app-pub-1781959429664740/7194711619';
const useTestAds = import.meta.env.VITE_ADMOB_USE_TEST_ADS !== 'false';
let admobInitialization: Promise<void> | undefined;
const BannerLayout = registerPlugin<{ setHeight(options: { height: number }): Promise<void> }>('BannerLayout');

const getBannerOptions = () => ({
  adId: useTestAds ? TEST_BANNER_AD_ID : PRODUCTION_BANNER_AD_ID,
  adSize: BannerAdSize.ADAPTIVE_BANNER,
  position: BannerAdPosition.TOP_CENTER,
  margin: 0,
  isTesting: useTestAds
});

const initializeAdMob = () => {
  if (!admobInitialization) {
    admobInitialization = AdMob.initialize().catch((error: unknown) => {
      admobInitialization = undefined;
      throw error;
    });
  }
  return admobInitialization;
};

const AndroidAdMobBannerSpot: React.FC<{ className?: string; onAdConsentChange?: (allowed: boolean) => void }> = ({ className = '', onAdConsentChange }) => {
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);
  const [privacyOptionsPending, setPrivacyOptionsPending] = useState(false);
  const bannerVisible = useRef(false);
  const active = useRef(false);
  const operations = useRef<Promise<void>>(Promise.resolve());

  const enqueue = (operation: () => Promise<void>, context: string) => {
    operations.current = operations.current.then(operation).catch((error: unknown) => {
      reportError(error, 'third_party', context);
    });
    return operations.current;
  };

  const showBanner = async () => {
    if (bannerVisible.current) return;
    const options = getBannerOptions();
    await AdMob.prepareBanner(options);
    if (!active.current) return;
    const { height } = await AdMob.getAdaptiveBannerSize();
    if (!active.current) return;
    await BannerLayout.setHeight({ height });
    if (!active.current) return;
    try {
      await AdMob.showBanner(options);
      bannerVisible.current = true;
    } catch (error) {
      await AdMob.removeBanner();
      await BannerLayout.setHeight({ height: 0 });
      throw error;
    }
  };

  useEffect(() => {
    active.current = true;
    const listeners: PluginListenerHandle[] = [];

    const requestAndShowBanner = async () => {
      const sizeListener = await AdMob.addListener(BannerAdPluginEvents.SizeChanged, ({ height }) => {
        if (!active.current) return;
        void enqueue(async () => {
          if (!active.current) return;
          try {
            await BannerLayout.setHeight({ height });
          } catch (error) {
            await AdMob.removeBanner();
            bannerVisible.current = false;
            throw error;
          }
        }, 'admob_banner_layout');
      });
      listeners.push(sizeListener);
      if (!active.current) return;
      const errorListener = await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, (error) => {
        bannerVisible.current = false;
        reportError(
          new Error(`AdMob banner failed to load: ${error.message}`),
          'third_party',
          'admob_banner_load',
          String(error.code)
        );
      });
      listeners.push(errorListener);
      if (!active.current) return;

      let consentInfo = await AdMob.requestConsentInfo();
      if (consentInfo.isConsentFormAvailable && consentInfo.status === AdmobConsentStatus.REQUIRED) {
        consentInfo = await AdMob.showConsentForm();
      }

      if (!active.current) return;
      setPrivacyOptionsRequired(
        consentInfo.privacyOptionsRequirementStatus === 'REQUIRED'
      );
      if (!consentInfo.canRequestAds) return;

      await initializeAdMob();
      if (!active.current) return;
      onAdConsentChange?.(true);
      await enqueue(showBanner, 'admob_banner_setup');
    };

    const setup = requestAndShowBanner().catch((error: unknown) => {
      reportError(error, 'third_party', 'admob_banner_setup');
    });

    return () => {
      active.current = false;
      onAdConsentChange?.(false);
      void setup.then(() => enqueue(async () => {
        try {
          for (const listener of listeners) {
            await listener.remove();
          }
        } finally {
          await AdMob.removeBanner();
          bannerVisible.current = false;
          await BannerLayout.setHeight({ height: 0 });
        }
      }, 'admob_banner_cleanup'));
    };
  }, []);

  const showPrivacyOptions = async () => {
    onAdConsentChange?.(false);
    setPrivacyOptionsPending(true);
    try {
      await AdMob.showPrivacyOptionsForm();
      const consentInfo = await AdMob.requestConsentInfo();
      if (!active.current) return;
      setPrivacyOptionsRequired(
        consentInfo.privacyOptionsRequirementStatus === 'REQUIRED'
      );
      if (consentInfo.canRequestAds) {
        await initializeAdMob();
        if (!active.current) return;
        onAdConsentChange?.(true);
        await enqueue(showBanner, 'admob_banner_setup');
      } else {
        await enqueue(async () => {
          await AdMob.removeBanner();
          bannerVisible.current = false;
          await BannerLayout.setHeight({ height: 0 });
        }, 'admob_banner_remove');
      }
    } catch (error) {
      reportError(error, 'third_party', 'admob_privacy_options');
    } finally {
      if (active.current) setPrivacyOptionsPending(false);
    }
  };

  return (
    <div className={`w-full px-3 ${className}`}>
      {privacyOptionsRequired && (
        <div className="flex justify-end pb-1">
          <button
            type="button"
            onClick={showPrivacyOptions}
            disabled={privacyOptionsPending}
            className="text-xs text-stone-600 underline underline-offset-2 disabled:opacity-50"
          >
            Privacy choices
          </button>
        </div>
      )}
    </div>
  );
};

const WebBannerAdSpot: React.FC<BannerAdSpotProps> = ({
  className = ''
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  
  // Custom Ad Configuration
  const [customHtml, setCustomHtml] = useState<string>('');
  const [useCustomAd, setUseCustomAd] = useState<boolean>(false);
  const [customBannerImageUrl, setCustomBannerImageUrl] = useState<string>('');
  const [customLinkUrl, setCustomLinkUrl] = useState<string>('');

  // Load configuration from localStorage if present
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('agricore_banner_ad_config');
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig);
        if (parsed.customHtml) setCustomHtml(parsed.customHtml);
        if (parsed.useCustomAd !== undefined) setUseCustomAd(parsed.useCustomAd);
        if (parsed.customBannerImageUrl) setCustomBannerImageUrl(parsed.customBannerImageUrl);
        if (parsed.customLinkUrl) setCustomLinkUrl(parsed.customLinkUrl);
        if (parsed.isVisible !== undefined) setIsVisible(parsed.isVisible);
      }
    } catch (error) {
      reportError(error, 'storage', 'read-sponsor-config');
    }
  }, []);

  // Save configuration changes
  const saveConfig = (config = { customHtml, useCustomAd, customBannerImageUrl, customLinkUrl, isVisible }) => {
    try {
      localStorage.setItem('agricore_banner_ad_config', JSON.stringify(config));
    } catch (error) {
      reportError(error, 'storage', 'save-sponsor-config');
      return;
    }
    setIsConfigOpen(false);
  };

  if (!isVisible) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex justify-end">
        <button
          onClick={() => setIsVisible(true)}
          className="text-[10px] text-stone-400 hover:text-stone-600 flex items-center gap-1 transition-colors"
          title="Show Banner Ad"
        >
          <Megaphone className="w-3 h-3" />
          <span>Show Sponsor Banner</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1">
        
        {/* Banner Frame Header Info (Standard IAB Compliance) */}
        <div className="flex items-center justify-between px-1 mb-1 text-[10px] font-mono text-stone-400">
          <div className="flex items-center gap-1.5 uppercase tracking-wider font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-700 inline-block" />
            <span>{useCustomAd && (customHtml || customBannerImageUrl) ? 'Advertisement' : 'Sponsor settings'}</span>
            <span className="text-stone-300">·</span>
            <span className="hidden sm:inline">Leaderboard 728×90 / Responsive Mobile Unit</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsConfigOpen(true)}
              className="hover:text-stone-700 flex items-center gap-1 transition-colors"
              title="Configure Ad Unit / Embed Code"
            >
              <Settings className="w-3 h-3" />
              <span className="hidden xs:inline">Ad Settings</span>
            </button>
            <button
              onClick={() => setIsVisible(false)}
              className="hover:text-stone-700 transition-colors p-0.5"
              title="Dismiss Banner"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Custom sponsor banner */}
        {useCustomAd ? (
          customHtml ? (
            <div 
              className="w-full bg-stone-100 border border-stone-200 rounded-xl overflow-hidden min-h-[90px] flex items-center justify-center p-2"
              dangerouslySetInnerHTML={{ __html: customHtml }}
            />
          ) : customBannerImageUrl ? (
            <a
              href={customLinkUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-xl overflow-hidden border border-stone-200 shadow-2xs hover:opacity-95 transition-opacity"
            >
              <img
                src={customBannerImageUrl}
                alt="Banner Advertisement"
                className="w-full h-auto max-h-[110px] object-cover"
              />
            </a>
          ) : (
            <div className="p-4 bg-stone-100 border border-stone-200 rounded-xl text-center text-xs text-stone-500">
              Custom ad slot active. Click "Ad Settings" above to insert your ad embed code or image banner URL.
            </div>
          )
        ) : null}

      </div>

      {/* Ad Settings Modal */}
      {isConfigOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 shadow-2xl border border-stone-200 space-y-4 animate-in slide-in-from-bottom duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-800" />
                <h3 className="font-bold text-sm text-stone-900">Banner Ad Placement & Custom Embed</h3>
              </div>
              <button
                onClick={() => setIsConfigOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              
              {/* Placement explanation */}
              <div className="p-3 bg-stone-50 border border-stone-200 rounded-lg text-stone-600 space-y-1">
                <div className="font-semibold text-stone-800 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-emerald-800" />
                  <span>Standard 728×90 Leaderboard / Mobile 320×50 Ad Spot</span>
                </div>
                <p className="text-[11px]">
                  Configure an optional custom sponsor banner for this browser. No sponsor is displayed by default.
                </p>
              </div>

              {/* Mode Selector */}
              <div>
                <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                  Banner Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setUseCustomAd(false)}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      !useCustomAd 
                        ? 'border-emerald-700 bg-emerald-50/60 text-emerald-950 font-bold' 
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <div>No sponsor banner</div>
                    <div className="text-[10px] text-stone-500 font-normal">Do not display a custom banner</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setUseCustomAd(true)}
                    className={`p-2.5 rounded-lg border text-left transition-colors ${
                      useCustomAd 
                        ? 'border-emerald-700 bg-emerald-50/60 text-emerald-950 font-bold' 
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <div>💻 Custom Ad / Script</div>
                    <div className="text-[10px] text-stone-500 font-normal">AdSense code or custom image URL</div>
                  </button>
                </div>
              </div>

              {/* Custom Ad inputs */}
              {useCustomAd ? (
                <div className="space-y-3 pt-1 border-t border-stone-100">
                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      HTML / AdSense Script Embed (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={customHtml}
                      onChange={(e) => setCustomHtml(e.target.value)}
                      placeholder='<ins class="adsbygoogle" style="display:inline-block;width:728px;height:90px"...></ins>'
                      className="w-full px-3 py-2 font-mono text-[11px] bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Or Banner Image URL (728×90 or 320×50 image)
                    </label>
                    <input
                      type="url"
                      value={customBannerImageUrl}
                      onChange={(e) => setCustomBannerImageUrl(e.target.value)}
                      placeholder="https://example.com/banner-728x90.jpg"
                      className="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-stone-700 mb-1">
                      Target Click URL
                    </label>
                    <input
                      type="url"
                      value={customLinkUrl}
                      onChange={(e) => setCustomLinkUrl(e.target.value)}
                      placeholder="https://mysponsor.com/promo"
                      className="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-800"
                    />
                  </div>
                </div>
              ) : null}

            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setUseCustomAd(false);
                  setCustomHtml('');
                  setCustomBannerImageUrl('');
                  setCustomLinkUrl('');
                  saveConfig({ customHtml: '', useCustomAd: false, customBannerImageUrl: '', customLinkUrl: '', isVisible });
                }}
                className="text-stone-400 hover:text-stone-700 text-xs"
              >
                Reset to Defaults
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfigOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-stone-600 hover:bg-stone-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => saveConfig()}
                  className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-xs flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Apply Ad Settings</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export const BannerAdSpot: React.FC<BannerAdSpotProps> = (props) => {
  const { androidAdsAllowed } = useSubscription();
  if (Capacitor.getPlatform() === 'android') {
    return androidAdsAllowed
      ? <AndroidAdMobBannerSpot className={props.className} onAdConsentChange={props.onAdConsentChange} />
      : null;
  }
  const mode = webAdSenseMode(Capacitor.getPlatform(), import.meta.env.VITE_ADSENSE_MODE, window.location.hostname);
  if (mode === 'live') {
    return <WebAdSenseBanner mode={mode} className={props.className} />;
  }
  if (mode === 'privacy-test') {
    return <><WebAdSenseBanner mode={mode} className={props.className} /><WebBannerAdSpot {...props} /></>;
  }
  return <WebBannerAdSpot {...props} />;
};
