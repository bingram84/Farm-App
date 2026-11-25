export const WEB_AD_CLIENT = 'ca-pub-1781959429664740';
export const WEB_AD_SLOT = '8224646271';

type GoogleCallback = () => void;
type GoogleCallbackQueue = {
  push(callback: GoogleCallback | { CONSENT_API_READY?: GoogleCallback; CONSENT_DATA_READY?: GoogleCallback }): number;
};

declare global {
  interface Window {
    googlefc?: {
      callbackQueue?: GoogleCallbackQueue;
      showRevocationMessage?: GoogleCallback;
    };
    adsbygoogle?: { push(ad: Record<string, never>): number };
  }
}

export type WebAdSenseMode = 'off' | 'privacy-test' | 'live';

export function webAdSenseMode(platform: string, mode: string | undefined, hostname: string): WebAdSenseMode {
  if (platform !== 'web' || hostname !== 'gen-lang-client-0588394786.web.app') return 'off';
  return mode === 'privacy-test' || mode === 'live' ? mode : 'off';
}

export function startWebAdSense(
  slot: HTMLElement,
  requestAds: boolean,
  onPrivacyReady: () => void,
  onError: (error: unknown) => void
): () => void {
  let active = true;
  let scriptLoaded = false;
  let consentReady = false;
  let requested = false;
  const googlefc = window.googlefc || {};
  window.googlefc = googlefc;
  googlefc.callbackQueue = googlefc.callbackQueue || [];

  const requestAd = () => {
    if (!requestAds || !active || !scriptLoaded || !consentReady || requested || slot.dataset.qkAdRequested === 'true') return;
    requested = true;
    slot.dataset.qkAdRequested = 'true';
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch (error) {
      onError(error);
    }
  };

  googlefc.callbackQueue.push({
    CONSENT_API_READY: () => {
      if (active) onPrivacyReady();
    }
  });
  googlefc.callbackQueue.push({
    CONSENT_DATA_READY: () => {
      consentReady = true;
      requestAd();
    }
  });

  let script = document.querySelector<HTMLScriptElement>('script[data-qk-adsense]');
  const isNewScript = !script;
  if (!script) {
    script = document.createElement('script');
    script.dataset.qkAdsense = 'true';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${WEB_AD_CLIENT}`;
  }

  const onLoad = () => {
    scriptLoaded = true;
    script!.dataset.qkLoaded = 'true';
    requestAd();
  };
  const onLoadError = () => {
    script!.dataset.qkFailed = 'true';
    if (active) onError(new Error('The AdSense script could not be loaded.'));
  };
  script.addEventListener('load', onLoad);
  script.addEventListener('error', onLoadError);
  if (script.dataset.qkLoaded === 'true') onLoad();
  if (script.dataset.qkFailed === 'true') onLoadError();
  if (isNewScript) document.head.appendChild(script);

  return () => {
    active = false;
    script.removeEventListener('load', onLoad);
    script.removeEventListener('error', onLoadError);
  };
}

export function showWebPrivacyChoices(): void {
  const googlefc = window.googlefc;
  if (!googlefc?.showRevocationMessage || !googlefc.callbackQueue) {
    throw new Error('Advertising privacy choices are not available.');
  }
  googlefc.callbackQueue.push(googlefc.showRevocationMessage);
}
