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
  ExternalLink, 
  X, 
  Settings, 
  Info, 
  Check, 
  RotateCw,
  Tractor,
  Wheat,
  ShieldCheck
} from 'lucide-react';

interface BannerAdSpotProps {
  placement?: 'top-leaderboard' | 'in-feed' | 'bottom-sticky';
  className?: string;
  onAdConsentChange?: (canRequestAds: boolean) => void;
}

interface SponsorCampaign {
  id: string;
  sponsorName: string;
  headline: string;
  subline: string;
  ctaText: string;
  badge: string;
  bgColor: string;
  textColor: string;
  badgeColor: string;
  icon: 'tractor' | 'wheat' | 'shield';
  linkUrl: string;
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

const DEFAULT_CAMPAIGNS: SponsorCampaign[] = [
  {
    id: 'camp-1',
    sponsorName: 'Titan Ag Equipment & Precision Steer',
    headline: 'Spring Financing: 0% APR for 48 Months on Utility Tractors',
    subline: 'Heavy-duty front loaders, balers & automated GPS guidance for livestock operations.',
    ctaText: 'Claim 0% Offer',
    badge: 'Equipment Partner',
    bgColor: 'bg-gradient-to-r from-emerald-950 via-emerald-900 to-stone-900',
    textColor: 'text-white',
    badgeColor: 'bg-amber-400 text-stone-950 font-bold',
    icon: 'tractor',
    linkUrl: '#'
  },
  {
    id: 'camp-2',
    sponsorName: 'Pioneer & Corteva Genetics',
    headline: 'High-Protein Alfalfa & Drought-Resilient Seed Mixes',
    subline: 'Maximize tons/acre yield with verified non-GMO rotational grazing varieties.',
    ctaText: 'View 2026 Seed Guide',
    badge: 'Seed & Forage Sponsor',
    bgColor: 'bg-gradient-to-r from-stone-900 via-stone-850 to-emerald-950',
    textColor: 'text-white',
    badgeColor: 'bg-emerald-400 text-stone-950 font-bold',
    icon: 'wheat',
    linkUrl: '#'
  },
  {
    id: 'camp-3',
    sponsorName: 'HerdGuard Veterinary & Vaccine Systems',
    headline: 'Comprehensive 7-Way Livestock Immunization & Pour-On Kits',
    subline: 'Veterinary-formulated herd protection with zero meat withdrawal penalties on routine doses.',
    ctaText: 'Request Herd Kit',
    badge: 'Animal Health',
    bgColor: 'bg-gradient-to-r from-sky-950 via-stone-900 to-emerald-950',
    textColor: 'text-white',
    badgeColor: 'bg-sky-400 text-stone-950 font-bold',
    icon: 'shield',
    linkUrl: '#'
  }
];

const WebBannerAdSpot: React.FC<BannerAdSpotProps> = ({
  placement = 'top-leaderboard',
  className = ''
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [currentCampaignIndex, setCurrentCampaignIndex] = useState(0);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  
  // Custom Ad Configuration
  const [customHtml, setCustomHtml] = useState<string>('');
  const [useCustomAd, setUseCustomAd] = useState<boolean>(false);
  const [customBannerImageUrl, setCustomBannerImageUrl] = useState<string>('');
  const [customLinkUrl, setCustomLinkUrl] = useState<string>('');
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [clickNotification, setClickNotification] = useState<string | null>(null);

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
        if (parsed.autoRotate !== undefined) setAutoRotate(parsed.autoRotate);
        if (parsed.isVisible !== undefined) setIsVisible(parsed.isVisible);
      }
    } catch {}
  }, []);

  // Save configuration changes
  const saveConfig = () => {
    try {
      localStorage.setItem('agricore_banner_ad_config', JSON.stringify({
        customHtml,
        useCustomAd,
        customBannerImageUrl,
        customLinkUrl,
        autoRotate,
        isVisible
      }));
    } catch {}
    setIsConfigOpen(false);
  };

  // Auto-rotate default campaigns every 12 seconds
  useEffect(() => {
    if (!autoRotate || useCustomAd) return;
    const interval = setInterval(() => {
      setCurrentCampaignIndex((prev) => (prev + 1) % DEFAULT_CAMPAIGNS.length);
    }, 12000);
    return () => clearInterval(interval);
  }, [autoRotate, useCustomAd]);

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

  const campaign = DEFAULT_CAMPAIGNS[currentCampaignIndex];

  return (
    <div className={`w-full ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1">
        
        {/* Banner Frame Header Info (Standard IAB Compliance) */}
        <div className="flex items-center justify-between px-1 mb-1 text-[10px] font-mono text-stone-400">
          <div className="flex items-center gap-1.5 uppercase tracking-wider font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-700 inline-block" />
            <span>Advertisement</span>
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

        {/* Custom Ad / Script Render or Native Sponsor Banner */}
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
        ) : (
          /* Native High-Impact Agricultural Sponsor Banner (728x90 scale) */
          <div className={`relative rounded-xl overflow-hidden shadow-2xs border border-stone-800 ${campaign.bgColor} ${campaign.textColor} p-3 sm:py-3.5 sm:px-5 transition-all`}>
            
            {/* Subtle Texture Highlights */}
            <div className="absolute top-0 right-0 -mt-4 -mr-4 w-36 h-36 rounded-full bg-white/5 blur-2xl pointer-events-none" />
            
            <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              
              {/* Left Side: Badge + Copy */}
              <div className="flex items-start sm:items-center gap-3">
                <div className="hidden md:flex w-10 h-10 rounded-xl bg-white/10 items-center justify-center shrink-0 border border-white/10">
                  {campaign.icon === 'tractor' && <Tractor className="w-5 h-5 text-amber-300" />}
                  {campaign.icon === 'wheat' && <Wheat className="w-5 h-5 text-emerald-300" />}
                  {campaign.icon === 'shield' && <ShieldCheck className="w-5 h-5 text-sky-300" />}
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-mono ${campaign.badgeColor}`}>
                      {campaign.badge}
                    </span>
                    <span className="text-[11px] font-bold text-stone-300">
                      {campaign.sponsorName}
                    </span>
                  </div>
                  
                  <div className="text-xs sm:text-sm font-extrabold tracking-tight text-white leading-snug">
                    {campaign.headline}
                  </div>

                  <p className="text-[11px] text-stone-300 hidden sm:block max-w-2xl leading-normal">
                    {campaign.subline}
                  </p>
                </div>
              </div>

              {/* Right Side: CTA Button */}
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <a
                  href={campaign.linkUrl}
                  onClick={(e) => {
                    e.preventDefault();
                    setClickNotification(`Demo sponsor ad clicked: "${campaign.sponsorName}". You can customize banner assets, destination links, or ad networks in Ad Settings.`);
                    setTimeout(() => setClickNotification(null), 5000);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs transition-transform active:scale-95 shadow-xs flex items-center gap-1.5 whitespace-nowrap min-h-[36px]"
                >
                  <span>{campaign.ctaText}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-stone-900" />
                </a>

                {/* Next Ad Rotator Button */}
                <button
                  onClick={() => setCurrentCampaignIndex((prev) => (prev + 1) % DEFAULT_CAMPAIGNS.length)}
                  className="p-2 text-stone-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                  title="Next Sponsor Campaign"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>

          </div>
        )}

        {clickNotification && (
          <div className="mt-1.5 p-2 bg-stone-900 text-stone-100 rounded-lg text-xs flex items-center justify-between border border-stone-700 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{clickNotification}</span>
            </div>
            <button
              onClick={() => setClickNotification(null)}
              className="text-stone-400 hover:text-white p-0.5 ml-2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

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
                  This banner spot is positioned prominently at the top of all operational views (Overview, Livestock, Grazing, Harvests, Medical). You can use built-in agricultural sponsor campaigns or paste custom Google AdSense / affiliate banner code.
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
                    <div>🌾 Built-in Farm Sponsors</div>
                    <div className="text-[10px] text-stone-500 font-normal">Rotating Tractor, Seed & Health campaigns</div>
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
              ) : (
                <div className="pt-2 border-t border-stone-100">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoRotate}
                      onChange={(e) => setAutoRotate(e.target.checked)}
                      className="rounded text-emerald-800 focus:ring-emerald-800"
                    />
                    <span className="text-stone-700 font-medium text-xs">
                      Automatically rotate between sponsor campaigns every 12 seconds
                    </span>
                  </label>
                </div>
              )}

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
                  setAutoRotate(true);
                  saveConfig();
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
                  onClick={saveConfig}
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
