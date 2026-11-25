import type { SubscriptionState } from '../types/subscription';

export function canShowAndroidBanner(options: {
  authReady: boolean;
  isSignedIn: boolean;
  subscriptionLoading: boolean;
  subscriptionError: string | null;
  billingInitializationFailed: boolean;
  subscription: SubscriptionState;
  nowMs: number;
}): boolean {
  if (!options.authReady) return false;
  if (!options.isSignedIn) return true;
  if (options.subscriptionLoading || options.subscriptionError || options.billingInitializationFailed) return false;

  const { subscription } = options;
  const end = Date.parse(subscription.currentPeriodEnd);
  const paid = subscription.billingVerified === true &&
    subscription.plan !== 'free' && subscription.plan !== 'trial' &&
    Number.isFinite(end) && end > options.nowMs;
  return !paid;
}
