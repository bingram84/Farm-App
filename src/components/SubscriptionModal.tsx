import React from 'react';
import { Capacitor } from '@capacitor/core';
import { useSubscription } from '../context/SubscriptionContext';
import { useFarm } from '../context/FarmContext';
import { FarmBadgeIcon } from './FarmBadgeIcon';
import { SubscriptionPlan } from '../types/subscription';
import { getReplacementMode } from '../utils/googlePlayBilling';
import { 
  CheckCircle2, 
  X, 
  Sparkles, 
  ShieldCheck, 
  Crown, 
  Smartphone, 
  QrCode, 
  Check
} from 'lucide-react';

export const SubscriptionModal: React.FC = () => {
  const { 
    isModalOpen, 
    closeSubscriptionModal, 
    subscription, 
    trialDaysLeft, 
    googlePlayConfig,
    hasQRCodeAccess,
    maxAnimals,
    isSignedIn,
    isLifetimeAccess,
    subscriptionLoading,
    subscriptionError,
    googlePlayProducts,
    purchaseLoading,
    purchaseError,
    purchasePlan
  } = useSubscription();

  const { farmName, animals } = useFarm();
  const currentCount = animals.length;
  const hasCurrentPlaySubscription =
    subscription.billingVerified === true &&
    ['active', 'canceled'].includes(subscription.status) &&
    Date.parse(subscription.currentPeriodEnd) > Date.now();
  const trialActive =
    subscription.plan === 'trial' &&
    subscription.status === 'trialing' &&
    trialDaysLeft > 0;
  const purchasesLocked = isLifetimeAccess || trialActive ||
    (hasCurrentPlaySubscription && Boolean(subscription.pendingPlan));

  const handlePurchase = async (basePlanId: string) => {
    try {
      await purchasePlan(basePlanId);
    } catch {
      // Purchase errors are surfaced through the subscription context.
    }
  };

  const formatPrice = (basePlanId: string, fallback: string) => {
    const formattedPrice = googlePlayProducts[basePlanId]?.formattedPrice;
    if (formattedPrice) return formattedPrice;
    if (googlePlayConfig.configured && Capacitor.getPlatform() === 'android') return 'Price unavailable';
    return fallback;
  };

  const purchaseButtonLabel = (basePlanId: string, plan: SubscriptionPlan) => {
    if (isLifetimeAccess) return 'Lifetime access active';
    if (hasCurrentPlaySubscription && subscription.plan === plan) {
      return subscription.status === 'canceled' ? 'Canceled · access until expiry' : 'Current Plan Active';
    }
    if (purchaseLoading === basePlanId) return 'Processing purchase...';
    if (!googlePlayConfig.configured) return 'Google Play setup pending';
    if (!googlePlayProducts[basePlanId]) return 'Available in Android app';
    if (hasCurrentPlaySubscription && subscription.pendingPlan === plan) return 'Change scheduled';
    if (hasCurrentPlaySubscription && subscription.pendingPlan) return 'Plan change already scheduled';
    if (hasCurrentPlaySubscription) {
      return getReplacementMode(subscription.plan, plan) === 'immediate'
        ? 'Upgrade now with Google Play'
        : 'Change at renewal with Google Play';
    }
    if (trialActive) return 'Available after trial';
    return 'Subscribe with Google Play';
  };

  if (!isModalOpen) return null;

  const getPlanDisplayName = (plan: SubscriptionPlan) => {
    switch (plan) {
      case 'basic': return 'Basic Farm Tier ($9.99/mo)';
      case 'basic_qr': return 'Basic + QR Tags Tier ($14.99/mo)';
      case 'pro_unlimited': return 'Pro Unlimited Tier ($19.99/mo)';
      case 'pro_unlimited_yearly': return 'Pro Unlimited Yearly ($199.99/yr)';
      case 'trial': return trialDaysLeft > 0
        ? `14-Day Free Trial (${trialDaysLeft}d remaining)`
        : 'Free Trial Ended';
      default: return 'Free / Basic';
    }
  };

  return (
    <div className="fixed inset-0 z-[110] overflow-y-auto bg-stone-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="relative my-auto bg-[#0d0f12] text-white rounded-3xl shadow-2xl border border-stone-800 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Header Banner */}
        <div className="bg-gradient-to-br from-[#090b0e] via-[#0f141d] to-[#151c27] p-6 text-white relative flex-shrink-0 border-b border-stone-800">
          <button
            onClick={closeSubscriptionModal}
            className="absolute top-5 right-5 text-stone-400 hover:text-white bg-stone-900/80 hover:bg-stone-800 rounded-full p-2 transition-colors border border-stone-800"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <FarmBadgeIcon size="md" />
            <span className={`px-3 py-1 text-xs font-black rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-md font-mono border ${
              googlePlayConfig.configured
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}>
              <Smartphone className="w-3.5 h-3.5" />
              {googlePlayConfig.configured ? 'Google Play Billing Ready' : 'Google Play Billing Unavailable'}
            </span>
            <span className="text-[11px] font-mono text-stone-400">
              Package: <strong className="text-stone-300">{googlePlayConfig.packageName}</strong>
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
            {farmName} Subscriptions
          </h2>
          <p className="text-stone-300 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
            Manage your Google Play subscription tier. Built specifically for family farms, commercial livestock operations, and multi-herd ranches.
          </p>

          {/* Active Status Ribbon */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 bg-[#0a0d12] border border-stone-800 rounded-xl p-3 text-xs">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-semibold text-stone-200">
                Active Plan: <strong className="text-emerald-400">
                  {subscriptionLoading
                    ? 'Checking subscription...'
                    : isLifetimeAccess
                      ? 'Lifetime Access'
                      : getPlanDisplayName(subscription.plan)}
                </strong>
              </span>
              {subscription.googlePlayOrderId && (
                <span className="font-mono text-[10px] bg-stone-900 px-2 py-0.5 rounded text-stone-400 border border-stone-800">
                  {subscription.googlePlayOrderId}
                </span>
              )}
            </div>

          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[#090b0e]">
          
          {!isSignedIn && (
            <div role="status" className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-4 text-xs text-sky-200">
              Sign in with Google to start your account-based 14-day trial. The trial follows your account across devices.
            </div>
          )}

          {subscriptionError && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-xs text-rose-200">
              {subscriptionError}
            </div>
          )}

          {purchaseError && (
            <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-xs text-rose-200">
              {purchaseError}
            </div>
          )}

          {!googlePlayConfig.configured && (
            <div role="status" className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 text-xs text-amber-200">
              Google Play purchase verification is not configured, so subscriptions and lifetime promo codes cannot be processed yet. Google Play purchases can only be started or redeemed in the Android app; after server verification, access follows the signed-in account across devices.
            </div>
          )}

          {hasCurrentPlaySubscription && (
            <div role="status" className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-4 text-xs text-sky-200">
              Upgrades take effect immediately with a Google Play credit for remaining time. Downgrades and monthly/yearly changes take effect at renewal. Manage your subscription in{' '}
              <a
                className="font-bold underline"
                href="https://play.google.com/store/account/subscriptions?package=com.qkfarm.managment"
                target="_blank"
                rel="noreferrer"
              >
                Google Play subscriptions
              </a>
              . Access continues through the current billing period if canceled.
            </div>
          )}

          {hasCurrentPlaySubscription && subscription.pendingPlan && (
            <div role="status" className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-4 text-xs text-sky-200">
              Change to {getPlanDisplayName(subscription.pendingPlan)} scheduled for the end of the current billing period. Your current access continues until then.
            </div>
          )}

          {isLifetimeAccess && (
            <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-xs text-emerald-200">
              Lifetime access is active for this signed-in account and follows it across devices.
            </div>
          )}

          {!isLifetimeAccess &&
            googlePlayConfig.configured &&
            Capacitor.getPlatform() === 'android' &&
            isSignedIn && (
              <div role="status" className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-4 text-xs text-sky-200">
                Have a lifetime access code? Redeem it in the{' '}
                <a
                  className="font-bold underline"
                  href="https://play.google.com/redeem"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Play Store
                </a>
                , then reopen the app while signed in to the account that should receive access.
              </div>
            )}

          {/* Current Usage Metrics */}
          <div className="bg-[#12161f] p-4 rounded-2xl border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-stone-400 uppercase font-bold text-[10px] block">Current Livestock Head Count</span>
              <span className="text-base font-black text-white font-mono">
                {currentCount} Animals {maxAnimals !== Infinity ? ` / ${maxAnimals} max limit` : ' (Unlimited)'}
              </span>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-stone-400 uppercase font-bold text-[10px] block">QR Code Ear Tag Features</span>
              <span className={`font-bold flex items-center gap-1 sm:justify-end ${hasQRCodeAccess ? 'text-emerald-400' : 'text-stone-500'}`}>
                {hasQRCodeAccess ? <Check className="w-4 h-4 text-emerald-400" /> : <X className="w-4 h-4 text-stone-500" />}
                {hasQRCodeAccess ? 'Active on Current Plan' : 'Requires Basic+QR or Pro'}
              </span>
            </div>
          </div>

          {/* 3 Tier Pricing Cards */}
          <div className="grid md:grid-cols-3 gap-4">
            
            {/* TIER 1: Basic Plan ($9.99/mo) */}
            <div className={`bg-[#12161f] border-2 rounded-2xl p-5 space-y-4 flex flex-col justify-between shadow-sm relative transition-all ${
              subscription.plan === 'basic' ? 'border-emerald-500 bg-emerald-950/20' : 'border-stone-800 hover:border-stone-700'
            }`}>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold bg-stone-900 border border-stone-800 text-stone-300 px-2.5 py-0.5 rounded-full uppercase font-mono">
                    Up to 100 Animals
                  </span>
                  <span className="text-[10px] font-mono text-stone-500">Plan: basic-monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-white text-lg">Basic Farm Tier</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">{formatPrice('basic-monthly', '$9.99')}</span>
                    <span className="text-xs text-stone-400">/ month</span>
                  </div>
                </div>

                <ul className="text-xs space-y-2 text-stone-300 pt-2 border-t border-stone-800">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Up to <strong>100 animals</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Breeding, medical & withdrawal hold logs</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Pasture rotation & harvest yields</span>
                  </li>
                  <li className="flex items-start gap-2 text-stone-500 line-through">
                    <X className="w-4 h-4 text-stone-600 shrink-0 mt-0.5" />
                    <span>QR ear tag generation & scanning</span>
                  </li>
                </ul>
              </div>

              <button
                disabled={
                  !googlePlayConfig.configured ||
                  !googlePlayProducts['basic-monthly'] ||
                  (hasCurrentPlaySubscription && subscription.plan === 'basic') ||
                  purchasesLocked ||
                  purchaseLoading !== null
                }
                onClick={() => void handlePurchase('basic-monthly')}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm ${
                  subscription.plan === 'basic'
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-stone-700 text-white border border-stone-600 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                {purchaseButtonLabel('basic-monthly', 'basic')}
              </button>
            </div>

            {/* TIER 2: Basic + QR Code ($14.99/mo) */}
            <div className={`bg-[#12161f] border-2 rounded-2xl p-5 space-y-4 flex flex-col justify-between shadow-md relative transition-all ${
              subscription.plan === 'basic_qr' ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-amber-500/50 hover:border-amber-500'
            }`}>
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-stone-950 font-black text-[10px] uppercase px-3 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                <QrCode className="w-3 h-3" /> Most Popular
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-2.5 py-0.5 rounded-full uppercase font-mono">
                    100 Animals + QR
                  </span>
                  <span className="text-[10px] font-mono text-stone-500">Plan: basic-qr-monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-white text-lg">Basic + QR Tags</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">{formatPrice('basic-qr-monthly', '$14.99')}</span>
                    <span className="text-xs text-stone-400">/ month</span>
                  </div>
                </div>

                <ul className="text-xs space-y-2 text-stone-300 pt-2 border-t border-stone-800">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Up to <strong>100 animals</strong></span>
                  </li>
                  <li className="flex items-start gap-2 font-bold text-amber-300">
                    <QrCode className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>Printable & Scannable QR Ear Tags</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Batch print QR sheets for entire herd</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Camera scanner for instant field lookup</span>
                  </li>
                </ul>
              </div>

              <button
                disabled={
                  !googlePlayConfig.configured ||
                  !googlePlayProducts['basic-qr-monthly'] ||
                  (hasCurrentPlaySubscription && subscription.plan === 'basic_qr') ||
                  purchasesLocked ||
                  purchaseLoading !== null
                }
                onClick={() => void handlePurchase('basic-qr-monthly')}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-sm ${
                  subscription.plan === 'basic_qr'
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-amber-400 text-stone-950 disabled:opacity-40 disabled:cursor-not-allowed'
                }`}
              >
                {purchaseButtonLabel('basic-qr-monthly', 'basic_qr')}
              </button>
            </div>

            {/* TIER 3: Pro Unlimited Plan ($19.99/mo) */}
            <div className={`bg-gradient-to-b from-[#161f2e] via-[#121722] to-[#0d0f12] text-white border-2 rounded-2xl p-5 space-y-4 flex flex-col justify-between shadow-xl relative transition-all ${
              subscription.plan === 'pro_unlimited' || subscription.plan === 'pro_unlimited_yearly' ? 'border-emerald-400 ring-2 ring-emerald-400/40' : 'border-emerald-600/60 hover:border-emerald-500'
            }`}>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black bg-emerald-400 text-stone-950 px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1 w-fit font-mono">
                    <Crown className="w-3 h-3 text-stone-950" /> Over 100 Animals
                  </span>
                  <span className="text-[10px] font-mono text-stone-400">Plan: pro-unlimited-monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-emerald-300 text-lg">Pro Unlimited</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">{formatPrice('pro-unlimited-monthly', '$19.99')}</span>
                    <span className="text-xs text-stone-300">/ month</span>
                  </div>
                  <span className="text-[10px] text-stone-400 font-mono block">
                    or {formatPrice('pro-unlimited-yearly', '$199.99')}/yr (Save 17%)
                  </span>
                </div>

                <ul className="text-xs space-y-2 text-stone-200 pt-2 border-t border-stone-750">
                  <li className="flex items-start gap-2 font-bold text-emerald-300">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span><strong>UNLIMITED animals</strong> (&gt;100 head)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <QrCode className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Included QR Code Ear Tags & scanner</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Automated Google Docs & PDF export</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Gemini AI voice briefing & audio readback</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <button
                  disabled={
                    !googlePlayConfig.configured ||
                    !googlePlayProducts['pro-unlimited-monthly'] ||
                    (hasCurrentPlaySubscription && subscription.plan === 'pro_unlimited') ||
                    purchasesLocked ||
                    purchaseLoading !== null
                  }
                  onClick={() => void handlePurchase('pro-unlimited-monthly')}
                  className={`w-full py-2.5 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-lg ${
                    subscription.plan === 'pro_unlimited'
                      ? 'bg-emerald-500 text-stone-950 cursor-default'
                      : 'bg-emerald-400 text-stone-950 disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {purchaseButtonLabel('pro-unlimited-monthly', 'pro_unlimited')}
                </button>

                <button
                  disabled={
                    !googlePlayConfig.configured ||
                    !googlePlayProducts['pro-unlimited-yearly'] ||
                    (hasCurrentPlaySubscription && subscription.plan === 'pro_unlimited_yearly') ||
                    purchasesLocked ||
                    purchaseLoading !== null
                  }
                  onClick={() => void handlePurchase('pro-unlimited-yearly')}
                  className="w-full py-2 px-3 bg-stone-900 text-white text-[11px] font-semibold rounded-xl border border-stone-800 font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {purchaseButtonLabel('pro-unlimited-yearly', 'pro_unlimited_yearly')}
                </button>
              </div>
            </div>

          </div>

          {/* Footer Billing Details */}
          <div className="bg-[#12161f] p-4 rounded-2xl border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Purchases and lifetime promo codes use <strong>Google Play</strong> on Android. Sign in with the same app account to share verified access with Windows.</span>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
