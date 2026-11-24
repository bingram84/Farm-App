import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { SubscriptionPlan } from '../types/subscription';

export const GOOGLE_PLAY_LIFETIME_PRODUCT_ID = 'qk_farm_lifetime_access';

const subscriptionProducts: Partial<Record<SubscriptionPlan, { productId: string; tier: number }>> = {
  basic: { productId: 'qk_basic_monthly', tier: 1 },
  basic_qr: { productId: 'qk_basic_qr_monthly', tier: 2 },
  pro_unlimited: { productId: 'qk_pro_unlimited_monthly', tier: 3 },
  pro_unlimited_yearly: { productId: 'qk_pro_unlimited_yearly', tier: 3 },
};

export function getSubscriptionProduct(plan: SubscriptionPlan) {
  return subscriptionProducts[plan];
}

export function getReplacementMode(current: SubscriptionPlan, target: SubscriptionPlan): 'immediate' | 'deferred' {
  const currentProduct = getSubscriptionProduct(current);
  const targetProduct = getSubscriptionProduct(target);
  if (!currentProduct || !targetProduct || current === target) {
    throw new Error('A different valid subscription plan is required.');
  }
  return targetProduct.tier > currentProduct.tier ? 'immediate' : 'deferred';
}

export function getPlanForProduct(productId: string): SubscriptionPlan | undefined {
  return (Object.keys(subscriptionProducts) as SubscriptionPlan[])
    .find((plan) => subscriptionProducts[plan]?.productId === productId);
}

export interface GooglePlayProduct {
  productId: string;
  basePlanId: string;
  title: string;
  description: string;
  formattedPrice: string;
  offerToken: string;
}

export interface GooglePlayPurchase {
  productId: string;
  purchaseToken: string;
  state: 'purchased' | 'pending';
}

interface GooglePlayBillingPlugin {
  getProducts(): Promise<{ products: GooglePlayProduct[] }>;
  purchase(options: {
    productId: string;
    basePlanId: string;
    offerToken: string;
    firebaseUid: string;
    replacement?: {
      oldProductId: string;
      oldPurchaseToken: string;
      mode: 'immediate' | 'deferred';
    };
  }): Promise<{ purchases: GooglePlayPurchase[] }>;
  restorePurchases(): Promise<{ purchases: GooglePlayPurchase[] }>;
  addListener(
    eventName: 'purchaseUpdated',
    listener: (event: { purchases: GooglePlayPurchase[] }) => void
  ): Promise<PluginListenerHandle>;
}

export const GooglePlayBilling = registerPlugin<GooglePlayBillingPlugin>('GooglePlayBilling');
