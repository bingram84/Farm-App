import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { AdMob, InterstitialAdPluginEvents } from '@capacitor-community/admob';
import { auth } from '../utils/googleAuth';
import { reportError } from '../utils/errorReporting';
import { interstitialDue, reserveWithinDeadline } from '../utils/interstitialTransition';
import type { ActiveTab } from '../types/farm';

const TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const PRODUCTION_INTERSTITIAL_ID = 'ca-app-pub-1781959429664740/6188996522';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://qklabs.us').replace(/\/$/, '');
const ENABLED = import.meta.env.VITE_ADMOB_INTERSTITIALS === 'true';
const USE_TEST_ADS = import.meta.env.VITE_ADMOB_USE_TEST_ADS !== 'false';
const AD_UNIT_ID = USE_TEST_ADS ? TEST_INTERSTITIAL_ID : PRODUCTION_INTERSTITIAL_ID;

export function useAndroidInterstitial(
  eligible: boolean,
  activeTab: ActiveTab,
  setActiveTab: (tab: ActiveTab) => void
) {
  const allowed = ENABLED && Capacitor.getPlatform() === 'android' && eligible;
  const allowedRef = useRef(allowed);
  const tabRef = useRef(activeTab);
  const ready = useRef(false);
  const loadedAt = useRef(0);
  const actions = useRef(0);
  const lastShown = useRef(0);
  const dailyBlock = useRef<{ uid: string; until: number } | null>(null);
  const generation = useRef(0);
  const pending = useRef<AbortController | null>(null);
  const showing = useRef(false);
  const preparationBarrier = useRef<Promise<void>>(Promise.resolve());
  const preload = useRef<() => void>(() => {});
  allowedRef.current = allowed;
  tabRef.current = activeTab;

  useEffect(() => {
    if (!allowed) {
      pending.current?.abort();
      ready.current = false;
      actions.current = 0;
      return;
    }

    allowedRef.current = true;
    let active = true;
    let preparing = false;
    let nextAttempt = 0;
    const listeners: PluginListenerHandle[] = [];
    const prepare = async () => {
      if (!active || !allowedRef.current || preparing || ready.current || performance.now() < nextAttempt) return;
      preparing = true;
      try {
        const load = preparationBarrier.current.then(async () => {
          if (!active || !allowedRef.current) return;
          await AdMob.prepareInterstitial({ adId: AD_UNIT_ID, isTesting: USE_TEST_ADS });
          if (active && allowedRef.current) {
            ready.current = true;
            loadedAt.current = performance.now();
          }
        });
        preparationBarrier.current = load.catch(() => {});
        await load;
      } catch (error) {
        nextAttempt = performance.now() + 60_000;
        if (active) reportError(error, 'third_party', 'admob_interstitial_load');
      } finally {
        preparing = false;
      }
    };
    preload.current = () => { void prepare(); };
    const setup = async () => {
      listeners.push(await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
        if (active) void prepare();
      }));
      listeners.push(await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, (error) => {
        if (active) {
          reportError(new Error(`Interstitial failed to show: ${error.message}`), 'third_party', 'admob_interstitial_show');
          void prepare();
        }
      }));
      if (active) await prepare();
    };
    const started = setup().catch((error: unknown) => {
      if (active) reportError(error, 'third_party', 'admob_interstitial_setup');
    });
    return () => {
      active = false;
      allowedRef.current = false;
      ready.current = false;
      preload.current = () => {};
      pending.current?.abort();
      void started.then(async () => {
        for (const listener of listeners) await listener.remove();
      }).catch((error: unknown) => reportError(error, 'third_party', 'admob_interstitial_cleanup'));
    };
  }, [allowed]);

  const navigate = (tab: ActiveTab) => {
    if (showing.current) return;
    if (pending.current) {
      generation.current++;
      pending.current.abort();
      pending.current = null;
      if (tab !== tabRef.current) setActiveTab(tab);
      return;
    }
    if (tab === tabRef.current) return;
    if (!allowedRef.current) {
      setActiveTab(tab);
      return;
    }
    actions.current++;
    const user = auth.currentUser;
    const now = performance.now();
    if (!user || !navigator.onLine ||
        (dailyBlock.current?.uid === user.uid && now < dailyBlock.current.until) ||
        !interstitialDue({ ready: ready.current, actions: actions.current, loadedAt: loadedAt.current, lastShown: lastShown.current, now })) {
      if (now - loadedAt.current >= 55 * 60_000) ready.current = false;
      preload.current();
      setActiveTab(tab);
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    const requestGeneration = ++generation.current;
    const sourceTab = tabRef.current;
    const startedAt = performance.now();
    void (async () => {
      const reserved = await reserveWithinDeadline(async (signal) => {
        const token = await user.getIdToken();
        if (signal.aborted) return false;
        const response = await fetch(`${API_BASE_URL}/api/ads/reserve-interstitial`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          signal,
        });
        if (!response.ok) throw new Error(`Interstitial reservation returned HTTP ${response.status}`);
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object' || !('allowed' in body) || typeof body.allowed !== 'boolean') {
          throw new Error('Interstitial reservation returned an invalid response');
        }
        if (!body.allowed && 'reason' in body && (body.reason === 'daily_limit' || body.reason === 'day_boundary') &&
            'day' in body && typeof body.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.day) &&
            'serverNow' in body && typeof body.serverNow === 'string') {
          const end = Date.parse(`${body.day}T00:00:00.000Z`) + 24 * 60 * 60_000;
          const serverNow = Date.parse(body.serverNow);
          if (Number.isFinite(end) && Number.isFinite(serverNow)) {
            dailyBlock.current = { uid: user.uid, until: startedAt + Math.max(0, end - serverNow) };
          }
        }
        return body.allowed;
      }, controller, (error) => reportError(error, 'third_party', 'admob_interstitial_reservation'));

      if (generation.current !== requestGeneration || tabRef.current !== sourceTab) {
        if (pending.current === controller) pending.current = null;
        return;
      }
      pending.current = null;
      if (reserved && !controller.signal.aborted && allowedRef.current &&
          auth.currentUser?.uid === user.uid && document.visibilityState === 'visible' && ready.current) {
        ready.current = false;
        showing.current = true;
        try {
          await AdMob.showInterstitial({ adId: AD_UNIT_ID });
          actions.current = 0;
          lastShown.current = performance.now();
        } catch (error) {
          reportError(error, 'third_party', 'admob_interstitial_show');
          preload.current();
        } finally {
          showing.current = false;
        }
      }
      if (generation.current === requestGeneration && tabRef.current === sourceTab) setActiveTab(tab);
    })();
  };

  return navigate;
}
