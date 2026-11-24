export type SubscriptionPlan = 
  | 'trial' 
  | 'free' 
  | 'basic' 
  | 'basic_qr' 
  | 'pro_unlimited' 
  | 'pro_unlimited_yearly';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled';

export interface SubscriptionState {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  trialStartDate: string;
  trialEndDate: string;
  currentPeriodEnd: string;
  googlePlayOrderId?: string;
  pendingPlan?: SubscriptionPlan;
  lifetimeAccess?: boolean;
  autoRenew: boolean;
  billingVerified?: boolean;
}

export interface PricingPlanOption {
  id: SubscriptionPlan;
  name: string;
  price: string;
  period: string;
  googlePlaySku: string;
  animalLimitDisplay: string;
  maxAnimals: number;
  hasQRCodeAccess: boolean;
  badge?: string;
  features: string[];
}
