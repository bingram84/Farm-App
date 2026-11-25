import React, { useEffect, useRef, useState } from 'react';
import { reportError } from '../utils/errorReporting';
import { startWebAdSense, showWebPrivacyChoices, WEB_AD_CLIENT, WEB_AD_SLOT } from '../utils/webAdSense';

export const WebAdSenseBanner: React.FC<{ mode: 'privacy-test' | 'live'; className?: string }> = ({ mode, className = '' }) => {
  const slot = useRef<HTMLDivElement>(null);
  const [privacyReady, setPrivacyReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!slot.current) return;
    return startWebAdSense(slot.current, mode === 'live', () => setPrivacyReady(true), (error) => {
      reportError(error, 'third_party', 'adsense_web');
      setUnavailable(true);
    });
  }, [mode]);

  const openPrivacyChoices = () => {
    try {
      showWebPrivacyChoices();
    } catch (error) {
      reportError(error, 'third_party', 'adsense_privacy_options');
      setUnavailable(true);
    }
  };

  return (
    <div ref={slot} className={`w-full ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-1">
        <div className="flex items-center justify-between mb-1 text-[10px] text-stone-500">
          <span className="uppercase tracking-wider font-semibold">{mode === 'live' ? 'Advertisement' : ''}</span>
          {privacyReady && (
            <button type="button" onClick={openPrivacyChoices} className="underline underline-offset-2">
              European privacy and cookie settings
            </button>
          )}
        </div>
        {mode === 'live' && (
          <ins
            className="adsbygoogle"
            style={{ display: 'block' }}
            data-ad-client={WEB_AD_CLIENT}
            data-ad-slot={WEB_AD_SLOT}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        )}
        {unavailable && <p className="text-xs text-stone-500">Advertising or privacy options are unavailable.</p>}
      </div>
    </div>
  );
};
