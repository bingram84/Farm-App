import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { SubscriptionState } from '../types/subscription';
import { auth } from '../utils/googleAuth';
import { onAuthStateChanged } from 'firebase/auth';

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
  googlePlayConfig: { configured: boolean; packageName: string };
}

const STORAGE_KEY = 'agricore_subscription_state_v3';
const getSubscriptionStorageKey = (userId: string | null) =>
  userId ? `${STORAGE_KEY}__${userId}` : `${STORAGE_KEY}__local_guest_v1`;

const createTrialSubscription = (): SubscriptionState => {
  const now = new Date();
  const trialEnd = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  return {
    plan: 'trial',
    status: 'trialing',
    trialStartDate: now.toISOString(),
    trialEndDate: trialEnd.toISOString(),
    currentPeriodEnd: trialEnd.toISOString(),
    autoRenew: true,
  };
};

const readSubscription = (userId: string | null): SubscriptionState => {
  try {
    const saved = localStorage.getItem(getSubscriptionStorageKey(userId));
    if (saved) {
      const cached = JSON.parse(saved) as SubscriptionState;
      if (cached.plan === 'trial' && cached.status === 'trialing') return cached;
      if (cached.plan === 'free' && (cached.status === 'canceled' || cached.status === 'past_due')) return cached;
    }
  } catch (error) {
    console.error('Failed to load subscription state:', error);
  }
  return createTrialSubscription();
};

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const initialUserId = auth.currentUser?.uid ?? null;
  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [authReady, setAuthReady] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionState>(() => readSubscription(initialUserId));

  useEffect(() => onAuthStateChanged(auth, (user) => {
    const nextUserId = user?.uid ?? null;
    if (userId !== nextUserId) {
      setUserId(nextUserId);
      setSubscription(readSubscription(nextUserId));
    }
    setAuthReady(true);
  }), [userId]);

  useEffect(() => {
    if (!authReady) return;
    try {
      localStorage.setItem(getSubscriptionStorageKey(userId), JSON.stringify(subscription));
    } catch (e) {
      console.error('Failed to persist subscription state:', e);
    }
  }, [authReady, subscription, userId]);

  // Trial countdown
  const nowMs = Date.now();
  const trialEndMs = new Date(subscription.trialEndDate).getTime();
  const trialDaysLeft = Math.max(0, Math.ceil((trialEndMs - nowMs) / (1000 * 60 * 60 * 24)));

  const isTrialActive = subscription.status === 'trialing' && trialDaysLeft > 0;
  const isActivePaid = subscription.status === 'active';

  // Pro status covers any active paid plan or active free trial
  const isPro = isActivePaid || isTrialActive;

  // QR Code access check: Trial, Basic + QR ($14.99/mo), or Pro Unlimited ($19.99/mo or yearly)
  const hasQRCodeAccess =
    isTrialActive ||
    (isActivePaid &&
      (subscription.plan === 'basic_qr' ||
        subscription.plan === 'pro_unlimited' ||
        subscription.plan === 'pro_unlimited_yearly'));

  // Maximum allowed animals based on active tier
  let maxAnimals = 10;
  if (isTrialActive || (
    isActivePaid &&
    (subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly')
  )) {
    maxAnimals = Infinity;
  } else if (isActivePaid && (subscription.plan === 'basic' || subscription.plan === 'basic_qr')) {
    maxAnimals = 100;
  }

  const canAddAnimal = (currentCount: number): boolean => {
    if (maxAnimals === Infinity) return true;
    return currentCount < maxAnimals;
  };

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
