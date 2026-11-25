import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { onAuthStateChanged, User } from 'firebase/auth';
import { SubscriptionPlan, SubscriptionState, SubscriptionStatus } from '../types/subscription';
import { auth } from '../utils/googleAuth';
import { reportError } from '../utils/errorReporting';
import { useFarmSharing } from './FarmSharingContext';
import { canShowAndroidBanner } from '../utils/androidAdEligibility';
import {
  GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
  GooglePlayBilling,
  GooglePlayProduct,
  GooglePlayPurchase,
  getPlanForProduct,
  getReplacementMode,
  getSubscriptionProduct,
} from '../utils/googlePlayBilling';

interface GooglePlayConfig {
  configured: boolean;
  packageName: string;
  productIds: string[];
  lifetimeProductId: string;
  basePlanIds: string[];
}

interface SubscriptionContextType {
  subscription: SubscriptionState;
  isPro: boolean;
  androidAdsAllowed: boolean;
  isLifetimeAccess: boolean;
  hasQRCodeAccess: boolean;
  maxAnimals: number;
  trialDaysLeft: number;
  canAddAnimal: (currentCount: number) => boolean;
  openSubscriptionModal: () => void;
  closeSubscriptionModal: () => void;
  isModalOpen: boolean;
  isSignedIn: boolean;
  subscriptionLoading: boolean;
  subscriptionError: string | null;
  googlePlayConfig: GooglePlayConfig;
  googlePlayProducts: Record<string, GooglePlayProduct>;
  purchaseLoading: string | null;
  purchaseError: string | null;
  purchasePlan: (basePlanId: string) => Promise<void>;
}

interface LoadedSubscription {
  subscription: SubscriptionState;
  serverNow: string;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (Capacitor.isNativePlatform() ? 'https://qklabs.us' : '')
).replace(/\/$/, '');

const freeSubscription: SubscriptionState = {
  plan: 'free',
  status: 'canceled',
  trialStartDate: '',
  trialEndDate: '',
  currentPeriodEnd: '',
  autoRenew: false,
  billingVerified: false,
};

const unavailableGooglePlayConfig: GooglePlayConfig = {
  configured: false,
  packageName: 'com.qkfarm.managment',
  productIds: [],
  lifetimeProductId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
  basePlanIds: [],
};

const knownProductIds = [
  'qk_basic_monthly',
  'qk_basic_qr_monthly',
  'qk_pro_unlimited_monthly',
  'qk_pro_unlimited_yearly',
];

const knownBasePlanIds = [
  'basic-monthly',
  'basic-qr-monthly',
  'pro-unlimited-monthly',
  'pro-unlimited-yearly',
];

function isExactStringArray(value: unknown, expected: string[], isRequired: boolean): value is string[] {
  if (!Array.isArray(value)) return false;
  if (!isRequired) return value.length === 0;
  return value.length === expected.length &&
    value.every((id) => typeof id === 'string' && expected.includes(id)) &&
    expected.every((id) => value.includes(id));
}

const plans: SubscriptionPlan[] = [
  'trial',
  'free',
  'basic',
  'basic_qr',
  'pro_unlimited',
  'pro_unlimited_yearly',
];
const statuses: SubscriptionStatus[] = ['trialing', 'active', 'past_due', 'canceled'];

function isSubscriptionState(value: unknown): value is SubscriptionState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return plans.includes(candidate.plan as SubscriptionPlan) &&
    statuses.includes(candidate.status as SubscriptionStatus) &&
    typeof candidate.trialStartDate === 'string' &&
    typeof candidate.trialEndDate === 'string' &&
    typeof candidate.currentPeriodEnd === 'string' &&
    typeof candidate.autoRenew === 'boolean' &&
    (candidate.billingVerified === undefined || typeof candidate.billingVerified === 'boolean') &&
    (candidate.pendingPlan === undefined ||
      (typeof candidate.pendingPlan === 'string' && plans.includes(candidate.pendingPlan as SubscriptionPlan))) &&
    (candidate.lifetimeAccess === undefined || typeof candidate.lifetimeAccess === 'boolean');
}

async function loadSubscription(user: User): Promise<LoadedSubscription> {
  const idToken = await user.getIdToken();
  const response = await fetch(`${API_BASE_URL}/api/subscription/ensure-trial`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
  });
  if (!response.ok) {
    throw new Error(`Subscription service returned HTTP ${response.status}`);
  }

  return parseLoadedSubscription(await response.json());
}

function parseLoadedSubscription(result: unknown): LoadedSubscription {
  if (!result || typeof result !== 'object' || !('subscription' in result) ||
      !('serverNow' in result) || typeof result.serverNow !== 'string' ||
      !Number.isFinite(Date.parse(result.serverNow)) ||
      !isSubscriptionState(result.subscription)) {
    throw new Error('Subscription service returned an invalid response');
  }
  return { subscription: result.subscription, serverNow: result.serverNow };
}

async function loadGooglePlayConfig(user: User): Promise<GooglePlayConfig> {
  const idToken = await user.getIdToken();
  const response = await fetch(`${API_BASE_URL}/api/google-play/config`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!response.ok) throw new Error(`Google Play service returned HTTP ${response.status}`);

  const result: unknown = await response.json();
  if (!result || typeof result !== 'object') throw new Error('Google Play service returned an invalid response');
  const candidate = result as Record<string, unknown>;
  const configured = candidate.configured;
  const productIds = candidate.productIds;
  const basePlanIds = candidate.basePlanIds;
  if (
    typeof configured !== 'boolean' ||
    typeof candidate.packageName !== 'string' ||
    !isExactStringArray(productIds, knownProductIds, configured) ||
    (candidate.lifetimeProductId !== undefined &&
      candidate.lifetimeProductId !== GOOGLE_PLAY_LIFETIME_PRODUCT_ID) ||
    !isExactStringArray(basePlanIds, knownBasePlanIds, configured)
  ) {
    throw new Error('Google Play service returned an invalid configuration');
  }
  return {
    configured,
    packageName: candidate.packageName,
    productIds,
    lifetimeProductId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    basePlanIds,
  };
}

async function verifyGooglePlayPurchase(user: User, purchase: GooglePlayPurchase): Promise<LoadedSubscription> {
  const idToken = await user.getIdToken();
  const endpoint = purchase.productId === GOOGLE_PLAY_LIFETIME_PRODUCT_ID
    ? 'verify-lifetime'
    : 'verify-subscription';
  const response = await fetch(`${API_BASE_URL}/api/google-play/${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      productId: purchase.productId,
      purchaseToken: purchase.purchaseToken,
    }),
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
      ? body.error
      : `Google Play verification returned HTTP ${response.status}`;
    throw new Error(message);
  }
  return parseLoadedSubscription(await response.json());
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionState>(freeSubscription);
  const [isSignedIn, setIsSignedIn] = useState(Boolean(auth.currentUser));
  const [authReady, setAuthReady] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(Boolean(auth.currentUser));
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [serverClock, setServerClock] = useState<{ serverNowMs: number; monotonicNow: number } | null>(null);
  const [googlePlayConfig, setGooglePlayConfig] = useState(unavailableGooglePlayConfig);
  const [googlePlayProducts, setGooglePlayProducts] = useState<Record<string, GooglePlayProduct>>({});
  const [purchaseLoading, setPurchaseLoading] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [billingInitializationFailed, setBillingInitializationFailed] = useState(false);
  const requestId = useRef(0);
  const purchaseListener = useRef<PluginListenerHandle | null>(null);

  const applyLoadedSubscription = (loaded: LoadedSubscription, currentRequestId: number) => {
    if (requestId.current !== currentRequestId) return;
    setSubscription(loaded.subscription);
    const serverNowMs = Date.parse(loaded.serverNow);
    const monotonicNow = performance.now();
    setServerClock({ serverNowMs, monotonicNow });
    setNowMs(serverNowMs);
  };

  const initializeGooglePlay = async (user: User, currentRequestId: number) => {
    const config = await loadGooglePlayConfig(user);
    if (requestId.current !== currentRequestId) return;
    setGooglePlayConfig(config);
    if (!config.configured || Capacitor.getPlatform() !== 'android' ||
        !Capacitor.isPluginAvailable('GooglePlayBilling')) {
      return;
    }

    const productResult = await GooglePlayBilling.getProducts();
    if (requestId.current !== currentRequestId) return;
    const products = Object.fromEntries(productResult.products.map((product) => [product.basePlanId, product]));
    setGooglePlayProducts(products);

    if (!purchaseListener.current) {
      purchaseListener.current = await GooglePlayBilling.addListener('purchaseUpdated', (event) => {
        void (async () => {
          for (const purchase of event.purchases) {
            if (requestId.current !== currentRequestId || purchase.state !== 'purchased') continue;
            const restored = await verifyGooglePlayPurchase(user, purchase);
            applyLoadedSubscription(restored, currentRequestId);
          }
        })().catch((error: unknown) => {
          if (requestId.current !== currentRequestId) return;
          console.error('Could not verify an updated Google Play purchase:', error);
          reportError(error, 'third_party', 'verify-google-play-update');
          setPurchaseError(error instanceof Error
            ? error.message
            : 'The updated Google Play purchase could not be verified.');
        });
      });
    }

    const restoredPurchases = await GooglePlayBilling.restorePurchases();
    for (const purchase of restoredPurchases.purchases) {
      if (purchase.state !== 'purchased') continue;
      const restored = await verifyGooglePlayPurchase(user, purchase);
      applyLoadedSubscription(restored, currentRequestId);
    }
  };

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const currentRequestId = ++requestId.current;
      setIsSignedIn(Boolean(user));
      setAuthReady(true);
      setSubscription(freeSubscription);
      setSubscriptionError(null);
      setServerClock(null);
      setSubscriptionLoading(Boolean(user));
      setGooglePlayConfig(unavailableGooglePlayConfig);
      setGooglePlayProducts({});
      setPurchaseLoading(null);
      setPurchaseError(null);
      setBillingInitializationFailed(false);
      if (purchaseListener.current) {
        void purchaseListener.current.remove();
        purchaseListener.current = null;
      }

      if (!user) return;

      void loadSubscription(user)
        .then(async (loadedSubscription) => {
          if (active && requestId.current === currentRequestId) {
            applyLoadedSubscription(loadedSubscription, currentRequestId);
            await initializeGooglePlay(user, currentRequestId).catch((error: unknown) => {
              if (requestId.current !== currentRequestId) return;
              console.error('Could not initialize Google Play subscriptions:', error);
              reportError(error, 'third_party', 'initialize-google-play');
              setBillingInitializationFailed(true);
              setPurchaseError(error instanceof Error
                ? error.message
                : 'Google Play subscriptions could not be initialized.');
            });
          }
        })
        .catch((error: unknown) => {
          if (active && requestId.current === currentRequestId) {
            console.error('Could not verify subscription status:', error);
            reportError(error, 'database', 'load-subscription');
            setSubscriptionError('Your subscription status could not be verified. Please check your connection and try again.');
          }
        })
        .finally(() => {
          if (active && requestId.current === currentRequestId) {
            setSubscriptionLoading(false);
          }
        });
    });

    return () => {
      active = false;
      requestId.current++;
      if (purchaseListener.current) {
        void purchaseListener.current.remove();
        purchaseListener.current = null;
      }
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(serverClock
        ? serverClock.serverNowMs + performance.now() - serverClock.monotonicNow
        : Date.now());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [serverClock]);

  const trialEndMs = Date.parse(subscription.trialEndDate);
  const trialDaysLeft = Number.isFinite(trialEndMs)
    ? Math.max(0, Math.ceil((trialEndMs - nowMs) / (1000 * 60 * 60 * 24)))
    : 0;
  const isTrialActive =
    subscription.plan === 'trial' &&
    subscription.status === 'trialing' &&
    trialDaysLeft > 0;
  const paidPeriodEndMs = Date.parse(subscription.currentPeriodEnd);
  const isActivePaid =
    subscription.billingVerified === true &&
    ['active', 'canceled'].includes(subscription.status) &&
    Number.isFinite(paidPeriodEndMs) &&
    paidPeriodEndMs > nowMs &&
    subscription.plan !== 'trial' &&
    subscription.plan !== 'free';
  const isLifetimeAccess = subscription.lifetimeAccess === true;
  const isPro = isActivePaid || isTrialActive || isLifetimeAccess;

  const hasQRCodeAccess =
    isLifetimeAccess ||
    isTrialActive ||
    (isActivePaid &&
      (subscription.plan === 'basic_qr' ||
        subscription.plan === 'pro_unlimited' ||
        subscription.plan === 'pro_unlimited_yearly'));

  let maxAnimals = 20;
  if (isLifetimeAccess || isTrialActive || (
    isActivePaid &&
    (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly')
  )) {
    maxAnimals = Infinity;
  } else if (isActivePaid && (subscription.plan === 'basic' || subscription.plan === 'basic_qr')) {
    maxAnimals = 100;
  }

  const canAddAnimal = (currentCount: number): boolean =>
    maxAnimals === Infinity || currentCount < maxAnimals;

  const purchasePlan = async (basePlanId: string) => {
    setPurchaseLoading(basePlanId);
    setPurchaseError(null);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Sign in with Google before purchasing a subscription.');
      const currentRequestId = requestId.current;
      if (isLifetimeAccess) throw new Error('Lifetime access is already active on this account.');
      if (!googlePlayConfig.configured) throw new Error('Google Play purchases are not configured yet.');
      if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('GooglePlayBilling')) {
        throw new Error('Subscriptions can only be purchased in the Android app.');
      }
      const product = googlePlayProducts[basePlanId];
      if (!product) throw new Error('This subscription plan is not currently available in Google Play.');

      const hasCurrentPlaySubscription =
        subscription.billingVerified === true &&
        ['active', 'canceled'].includes(subscription.status) &&
        Date.parse(subscription.currentPeriodEnd) > nowMs;
      if (
        subscription.plan === 'trial' &&
        subscription.status === 'trialing' &&
        Date.parse(subscription.trialEndDate) > nowMs
      ) {
        throw new Error('Your 14-day trial is active. You can choose a paid plan after it ends.');
      }

      let replacement: { oldProductId: string; oldPurchaseToken: string; mode: 'immediate' | 'deferred' } | undefined;
      if (hasCurrentPlaySubscription) {
        const currentProduct = getSubscriptionProduct(subscription.plan);
        const targetPlan = getPlanForProduct(product.productId);
        if (!currentProduct || !targetPlan) throw new Error('The current subscription plan is not supported.');
        if (subscription.pendingPlan) {
          throw new Error('A plan change is already scheduled. Manage it in Google Play subscriptions.');
        }
        const restored = await GooglePlayBilling.restorePurchases();
        const currentPurchase = restored.purchases.find((item) =>
          item.productId === currentProduct.productId && item.state === 'purchased'
        );
        if (!currentPurchase) {
          throw new Error('The current subscription was not found on this Google Play account. Use the account that purchased it.');
        }
        const current = await verifyGooglePlayPurchase(user, currentPurchase);
        if (requestId.current !== currentRequestId) throw new Error('The signed-in account changed during the purchase.');
        applyLoadedSubscription(current, currentRequestId);
        if (current.subscription.plan !== subscription.plan || current.subscription.pendingPlan) {
          throw new Error('Your subscription has changed. Review the current plan before trying again.');
        }
        replacement = {
          oldProductId: currentPurchase.productId,
          oldPurchaseToken: currentPurchase.purchaseToken,
          mode: getReplacementMode(current.subscription.plan, targetPlan),
        };
      }

      const result = await GooglePlayBilling.purchase({
        productId: product.productId,
        basePlanId,
        offerToken: product.offerToken,
        firebaseUid: user.uid,
        replacement,
      });
      if (requestId.current !== currentRequestId) throw new Error('The signed-in account changed during the purchase.');
      const purchase = result.purchases.find((item) => replacement
        ? item.purchaseToken !== replacement.oldPurchaseToken && Boolean(getPlanForProduct(item.productId))
        : item.productId === product.productId);
      if (!purchase) throw new Error('Google Play did not return a subscription purchase.');
      if (purchase.state === 'pending') {
        throw new Error('Your payment is pending. The subscription will activate after Google confirms it.');
      }

      const verified = await verifyGooglePlayPurchase(user, purchase);
      applyLoadedSubscription(verified, currentRequestId);
    } catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'PURCHASE_CANCELED')) {
        const message = error instanceof Error ? error.message : 'The subscription purchase could not be completed.';
        setPurchaseError(message);
        reportError(error, 'third_party', 'purchase-google-play');
      }
      throw error;
    } finally {
      setPurchaseLoading(null);
    }
  };

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        isPro,
        androidAdsAllowed: canShowAndroidBanner({
          authReady, isSignedIn, subscriptionLoading, subscriptionError,
          billingInitializationFailed, subscription, nowMs,
        }),
        isLifetimeAccess,
        hasQRCodeAccess,
        maxAnimals,
        trialDaysLeft,
        canAddAnimal,
        openSubscriptionModal: () => setIsModalOpen(true),
        closeSubscriptionModal: () => setIsModalOpen(false),
        isModalOpen,
        isSignedIn,
        subscriptionLoading,
        subscriptionError,
        googlePlayConfig,
        googlePlayProducts,
        purchaseLoading,
        purchaseError,
        purchasePlan,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const usePersonalSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

export const useSubscription = () => {
  const personal = usePersonalSubscription();
  const { selectedFarm } = useFarmSharing();
  if (!selectedFarm) return personal;
  return {
    ...personal,
    isPro: true,
    isLifetimeAccess: selectedFarm.plan === 'lifetime',
    androidAdsAllowed: selectedFarm.plan === 'lifetime',
    hasQRCodeAccess: true,
    maxAnimals: Infinity,
    canAddAnimal: () => true,
    subscriptionLoading: false,
    subscriptionError: null,
  };
};
