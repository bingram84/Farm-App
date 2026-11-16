import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { SubscriptionState, SubscriptionPlan } from '../types/subscription';
import { syncManager } from '../utils/syncManager';
import { auth, db } from '../utils/googleAuth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { reportError } from '../utils/errorReporting';

interface SubscriptionContextType {
  subscription: SubscriptionState;
  isPro: boolean;
  hasQRCodeAccess: boolean;
  maxAnimals: number;
  trialDaysLeft: number;
  canAddAnimal: (currentCount: number) => boolean;
  upgradeToPlan: (plan: SubscriptionPlan) => void;
  cancelSubscription: () => void;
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
    if (saved) return JSON.parse(saved);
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
  const userIdRef = useRef<string | null>(initialUserId);
  const [authReady, setAuthReady] = useState(false);
  const [remoteReady, setRemoteReady] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionState>(() => readSubscription(initialUserId));

  useEffect(() => onAuthStateChanged(auth, (user) => {
    const nextUserId = user?.uid ?? null;
    if (userIdRef.current !== nextUserId) {
      userIdRef.current = nextUserId;
      setUserId(nextUserId);
      setSubscription(readSubscription(nextUserId));
      setRemoteReady(false);
    }
    setAuthReady(true);
  }), []);

  useEffect(() => {
    if (!authReady || !userId) return;
    return onSnapshot(
      query(collection(db, 'subscriptions'), where('ownerId', '==', userId)),
      (snapshot) => {
        if (userIdRef.current !== userId) return;
        if (snapshot.empty) {
          setRemoteReady(true);
          return;
        }
        const accountSubscription = snapshot.docs.find((entry) => entry.id === userId) ?? snapshot.docs[0];
        setSubscription(accountSubscription.data() as SubscriptionState);
        setRemoteReady(true);
      },
      (error) => {
        if (userIdRef.current !== userId) return;
        console.error('Firestore subscription sync failed for the signed-in account:', error);
        reportError(error, 'database', 'subscription-listen');
      }
    );
  }, [authReady, userId]);

  useEffect(() => {
    if (!authReady) return;
    try {
      localStorage.setItem(getSubscriptionStorageKey(userId), JSON.stringify(subscription));
    } catch (e) {
      console.error('Failed to persist subscription state:', e);
    }
    if (userId && remoteReady) {
      syncManager.enqueueMutation('subscriptions', userId, 'set', subscription);
    }
  }, [authReady, remoteReady, subscription, userId]);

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
  let maxAnimals = 100; // Basic default
  if (isTrialActive || subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly') {
    maxAnimals = Infinity;
  } else if (subscription.plan === 'basic' || subscription.plan === 'basic_qr') {
    maxAnimals = 100;
  } else if (!isPro) {
    maxAnimals = 10; // Free / expired trial limit
  }

  const canAddAnimal = (currentCount: number): boolean => {
    if (maxAnimals === Infinity) return true;
    return currentCount < maxAnimals;
  };

  const [googlePlayConfig] = useState<{ configured: boolean; packageName: string }>({
    configured: true,
    packageName: 'com.qkfarm.managment',
  });

  const upgradeToPlan = (plan: SubscriptionPlan) => {
    const periodMonths = plan === 'pro_unlimited_yearly' ? 12 : 1;
    const nextPeriodEnd = new Date();
    nextPeriodEnd.setMonth(nextPeriodEnd.getMonth() + periodMonths);

    const simulatedOrderId = `GPA.${Math.floor(Math.random() * 8999999 + 1000000)}-${Date.now().toString().slice(-4)}`;

    setSubscription((prev) => ({
      ...prev,
      plan,
      status: 'active',
      googlePlayOrderId: simulatedOrderId,
      currentPeriodEnd: nextPeriodEnd.toISOString(),
      autoRenew: true,
    }));
  };

  const cancelSubscription = () => {
    setSubscription((prev) => ({
      ...prev,
      autoRenew: false,
      status: 'canceled',
    }));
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
        upgradeToPlan,
        cancelSubscription,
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
