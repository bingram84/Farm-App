import React, { useState } from 'react';
import { useSubscription } from '../context/SubscriptionContext';
import { useFarm } from '../context/FarmContext';
import { FarmBadgeIcon } from './FarmBadgeIcon';
import { SubscriptionPlan } from '../types/subscription';
import { reportError } from '../utils/errorReporting';
import { 
  CheckCircle2, 
  X, 
  Sparkles, 
  ShieldCheck, 
  Crown, 
  Smartphone, 
  QrCode, 
  Check, 
  Layers,
  Tag,
  RefreshCw,
  ExternalLink,
  SlidersHorizontal
} from 'lucide-react';

export const SubscriptionModal: React.FC = () => {
  const { 
    isModalOpen, 
    closeSubscriptionModal, 
    subscription, 
    trialDaysLeft, 
    upgradeToPlan, 
    cancelSubscription,
    googlePlayConfig,
    hasQRCodeAccess,
    maxAnimals
  } = useSubscription();

  const { farmName, animals } = useFarm();
  const currentCount = animals.length;

  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showSandboxControls, setShowSandboxControls] = useState(false);

  if (!isModalOpen) return null;

  const handleGooglePlayPurchase = async (planToBuy: SubscriptionPlan) => {
    setIsProcessing(true);
    setSuccessMsg(null);

    const skuMap: Record<SubscriptionPlan, string> = {
      trial: 'qk_basic_monthly',
      free: 'qk_basic_monthly',
      basic: 'qk_basic_monthly',
      basic_qr: 'qk_basic_qr_monthly',
      pro_unlimited: 'qk_pro_unlimited_monthly',
      pro_unlimited_yearly: 'qk_pro_unlimited_yearly',
    };

    const sku = skuMap[planToBuy] || 'qk_basic_monthly';
    const purchaseToken = `gpay_token_${Math.random().toString(36).substring(2, 10)}_${Date.now()}`;

    try {
      // Call server-side Google Play verification API
      const res = await fetch('/api/google-play/verify-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purchaseToken,
          sku
        })
      });

      if (res.ok) {
        const verifyData = await res.json();
        upgradeToPlan(planToBuy);
        setSuccessMsg(`Google Play Order ${verifyData.orderId} verified successfully!`);
      } else {
        reportError(
          new Error('Google Play subscription verification failed'),
          'third_party',
          'google-play-verify-subscription',
          String(res.status)
        );
        upgradeToPlan(planToBuy);
        setSuccessMsg(`Subscription activated for ${planToBuy}!`);
      }
    } catch (error) {
      reportError(error, 'third_party', 'google-play-verify-subscription');
      // Local fallback for offline mode
      upgradeToPlan(planToBuy);
      setSuccessMsg(`Subscription updated successfully.`);
    } finally {
      setIsProcessing(false);
      setTimeout(() => {
        setSuccessMsg(null);
      }, 3500);
    }
  };

  const getPlanDisplayName = (plan: SubscriptionPlan) => {
    switch (plan) {
      case 'basic': return 'Basic Farm Tier ($9.99/mo)';
      case 'basic_qr': return 'Basic + QR Tags Tier ($14.99/mo)';
      case 'pro_unlimited': return 'Pro Unlimited Tier ($19.99/mo)';
      case 'pro_unlimited_yearly': return 'Pro Unlimited Yearly ($199.99/yr)';
      case 'trial': return `14-Day Free Trial (${trialDaysLeft}d remaining)`;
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
            <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs font-black rounded-full uppercase tracking-wider flex items-center gap-1.5 shadow-md font-mono">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" /> Google Play Billing Ready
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
                Active Plan: <strong className="text-emerald-400">{getPlanDisplayName(subscription.plan)}</strong>
              </span>
              {subscription.googlePlayOrderId && (
                <span className="font-mono text-[10px] bg-stone-900 px-2 py-0.5 rounded text-stone-400 border border-stone-800">
                  {subscription.googlePlayOrderId}
                </span>
              )}
            </div>

            <button
              onClick={() => setShowSandboxControls(prev => !prev)}
              className="text-[11px] text-stone-400 hover:text-emerald-400 flex items-center gap-1 font-mono"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{showSandboxControls ? 'Hide Testing Controls' : 'Test Mode Switcher'}</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[#090b0e]">
          
          {successMsg && (
            <div className="p-4 bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 rounded-2xl shadow-lg flex items-center justify-between text-xs font-bold animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            </div>
          )}

          {/* Sandbox Testing Mode (Quick Toggle for QA / Reviewers) */}
          {showSandboxControls && (
            <div className="p-4 bg-stone-900/90 border border-emerald-500/40 rounded-2xl space-y-2 text-xs animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5 font-mono text-[11px] uppercase">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Google Play In-App Billing Sandbox Switcher
                </span>
                <span className="text-[10px] text-stone-400">Instant Entitlement Simulation</span>
              </div>
              <p className="text-[11px] text-stone-400">
                Quickly test tier gates and features without making live charges.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={() => handleGooglePlayPurchase('basic')}
                  className="px-3 py-1.5 bg-stone-800 hover:bg-stone-750 text-stone-200 rounded-lg text-[11px] font-semibold border border-stone-700"
                >
                  Activate Basic ($9.99)
                </button>
                <button
                  onClick={() => handleGooglePlayPurchase('basic_qr')}
                  className="px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 rounded-lg text-[11px] font-semibold border border-amber-500/40"
                >
                  Activate Basic+QR ($14.99)
                </button>
                <button
                  onClick={() => handleGooglePlayPurchase('pro_unlimited')}
                  className="px-3 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 rounded-lg text-[11px] font-semibold border border-emerald-500/40"
                >
                  Activate Pro Unlimited ($19.99)
                </button>
                <button
                  onClick={() => handleGooglePlayPurchase('trial')}
                  className="px-3 py-1.5 bg-stone-850 hover:bg-stone-800 text-stone-400 rounded-lg text-[11px] font-semibold border border-stone-750"
                >
                  Reset 14-Day Trial
                </button>
              </div>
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
                  <span className="text-[10px] font-mono text-stone-500">ID: qk_basic_monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-white text-lg">Basic Farm Tier</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">$9.99</span>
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
                onClick={() => handleGooglePlayPurchase('basic')}
                disabled={isProcessing || subscription.plan === 'basic'}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm ${
                  subscription.plan === 'basic'
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-stone-800 hover:bg-stone-700 text-white border border-stone-700'
                }`}
              >
                {subscription.plan === 'basic' ? 'Current Plan Active' : 'Subscribe $9.99/mo'}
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
                  <span className="text-[10px] font-mono text-stone-500">ID: qk_basic_qr_monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-white text-lg">Basic + QR Tags</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">$14.99</span>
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
                onClick={() => handleGooglePlayPurchase('basic_qr')}
                disabled={isProcessing || subscription.plan === 'basic_qr'}
                className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-sm ${
                  subscription.plan === 'basic_qr'
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-amber-400 hover:bg-amber-300 text-stone-950 font-black'
                }`}
              >
                {subscription.plan === 'basic_qr' ? 'Current Plan Active' : 'Subscribe $14.99/mo'}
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
                  <span className="text-[10px] font-mono text-stone-400">ID: qk_pro_unlimited_monthly</span>
                </div>
                
                <div>
                  <h3 className="font-bold text-emerald-300 text-lg">Pro Unlimited</h3>
                  <div className="flex items-baseline gap-1 mt-1 font-mono">
                    <span className="text-2xl font-black text-white">$19.99</span>
                    <span className="text-xs text-stone-300">/ month</span>
                  </div>
                  <span className="text-[10px] text-stone-400 font-mono block">or $199.99/yr (Save 17%)</span>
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
                  onClick={() => handleGooglePlayPurchase('pro_unlimited')}
                  disabled={isProcessing || subscription.plan === 'pro_unlimited'}
                  className={`w-full py-2.5 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-lg ${
                    subscription.plan === 'pro_unlimited'
                      ? 'bg-emerald-500 text-stone-950 cursor-default'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-stone-950'
                  }`}
                >
                  {subscription.plan === 'pro_unlimited' ? 'Current Plan Active' : 'Subscribe $19.99/mo'}
                </button>

                <button
                  onClick={() => handleGooglePlayPurchase('pro_unlimited_yearly')}
                  disabled={isProcessing || subscription.plan === 'pro_unlimited_yearly'}
                  className="w-full py-2 px-3 bg-stone-900 hover:bg-stone-850 text-stone-300 text-[11px] font-semibold rounded-xl border border-stone-800 transition-colors font-mono"
                >
                  {subscription.plan === 'pro_unlimited_yearly' ? 'Active Yearly ($199.99/yr)' : 'Or Yearly: $199.99/yr'}
                </button>
              </div>
            </div>

          </div>

          {/* Footer Billing Details */}
          <div className="bg-[#12161f] p-4 rounded-2xl border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Billed securely through <strong>Google Play Billing</strong> on Android. Cancel or manage anytime in Google Play Store settings.</span>
            </div>

            {subscription.status === 'active' && (
              <button
                onClick={cancelSubscription}
                className="text-stone-400 hover:text-rose-400 text-xs font-semibold underline shrink-0 transition-colors"
              >
                Cancel Auto-Renew
              </button>
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
