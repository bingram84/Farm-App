import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { onAuthStateChanged, User } from 'firebase/auth';
import { SubscriptionPlan, SubscriptionState, SubscriptionStatus } from '../types/subscription';
import { auth } from '../utils/googleAuth';
import { reportError } from '../utils/errorReporting';

interface SubscriptionContextType {
  subscription: SubscriptionState;
  isPro: boolean;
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
  googlePlayConfig: { configured: boolean; packageName: string };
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
    (candidate.billingVerified === undefined || typeof candidate.billingVerified === 'boolean');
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

  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || !('subscription' in result) ||
      !('serverNow' in result) || typeof result.serverNow !== 'string' ||
      !Number.isFinite(Date.parse(result.serverNow)) ||
      !isSubscriptionState(result.subscription)) {
    throw new Error('Subscription service returned an invalid response');
  }
  return { subscription: result.subscription, serverNow: result.serverNow };
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionState>(freeSubscription);
  const [isSignedIn, setIsSignedIn] = useState(Boolean(auth.currentUser));
  const [subscriptionLoading, setSubscriptionLoading] = useState(Boolean(auth.currentUser));
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [serverClock, setServerClock] = useState<{ serverNowMs: number; monotonicNow: number } | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const currentRequestId = ++requestId.current;
      setIsSignedIn(Boolean(user));
      setSubscription(freeSubscription);
      setSubscriptionError(null);
      setServerClock(null);
      setSubscriptionLoading(Boolean(user));

      if (!user) return;

      void loadSubscription(user)
        .then((loadedSubscription) => {
          if (active && requestId.current === currentRequestId) {
            setSubscription(loadedSubscription.subscription);
            const serverNowMs = Date.parse(loadedSubscription.serverNow);
            const monotonicNow = performance.now();
            setServerClock({ serverNowMs, monotonicNow });
            setNowMs(serverNowMs);
          }
        })
        .catch((error: unknown) => {
          if (active && requestId.current === currentRequestId) {
            console.error('Could not verify subscription status:', error);
            reportError(error, 'database', 'load-subscription');
            setSubscriptionError('Your trial status could not be verified. Please check your connection and try again.');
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
  const isActivePaid =
    subscription.billingVerified === true &&
    subscription.status === 'active' &&
    subscription.plan !== 'trial' &&
    subscription.plan !== 'free';
  const isPro = isActivePaid || isTrialActive;

  const hasQRCodeAccess =
    isTrialActive ||
    (isActivePaid &&
      (subscription.plan === 'basic_qr' ||
        subscription.plan === 'pro_unlimited' ||
        subscription.plan === 'pro_unlimited_yearly'));

  let maxAnimals = 10;
  if (isTrialActive || (
    isActivePaid &&
    (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly')
  )) {
    maxAnimals = Infinity;
  } else if (isActivePaid && (subscription.plan === 'basic' || subscription.plan === 'basic_qr')) {
    maxAnimals = 100;
  }

  const canAddAnimal = (currentCount: number): boolean =>
    maxAnimals === Infinity || currentCount < maxAnimals;

  const googlePlayConfig = {
    configured: false,
    packageName: 'com.qkfarm.managment',
  };

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        isPro,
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
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
