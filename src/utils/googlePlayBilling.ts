import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export const GOOGLE_PLAY_LIFETIME_PRODUCT_ID = 'qk_farm_lifetime_access';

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
  }): Promise<{ purchases: GooglePlayPurchase[] }>;
  restorePurchases(): Promise<{ purchases: GooglePlayPurchase[] }>;
  addListener(
    eventName: 'purchaseUpdated',
    listener: (event: { purchases: GooglePlayPurchase[] }) => void
  ): Promise<PluginListenerHandle>;
}

export const GooglePlayBilling = registerPlugin<GooglePlayBillingPlugin>('GooglePlayBilling');
