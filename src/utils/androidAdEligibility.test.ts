import assert from 'node:assert/strict';
import test from 'node:test';
import type { SubscriptionState } from '../types/subscription';
import { canShowAndroidBanner } from './androidAdEligibility';

const free: SubscriptionState = {
  plan: 'free', status: 'canceled', trialStartDate: '', trialEndDate: '',
  currentPeriodEnd: '', autoRenew: false, billingVerified: false,
};
const defaults = {
  authReady: true, isSignedIn: true, subscriptionLoading: false, subscriptionError: null,
  billingInitializationFailed: false, subscription: free, nowMs: Date.parse('2026-01-01T00:00:00Z'),
};

test('suppresses banners while account or billing status is uncertain', () => {
  assert.equal(canShowAndroidBanner({ ...defaults, authReady: false, isSignedIn: false }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, subscriptionLoading: true }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, subscriptionError: 'unavailable' }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, billingInitializationFailed: true }), false);
});

test('allows free and lifetime banners but not an unexpired paid subscription', () => {
  assert.equal(canShowAndroidBanner(defaults), true);
  assert.equal(canShowAndroidBanner({ ...defaults, isSignedIn: false }), true);
  assert.equal(canShowAndroidBanner({ ...defaults, subscription: { ...free, lifetimeAccess: true } }), true);
  const paid: SubscriptionState = {
    ...free, plan: 'basic', status: 'active', billingVerified: true,
    currentPeriodEnd: '2027-01-01T00:00:00Z',
  };
  assert.equal(canShowAndroidBanner({ ...defaults, subscription: paid }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, subscription: { ...paid, lifetimeAccess: true } }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, subscription: { ...paid, status: 'past_due' } }), false);
  assert.equal(canShowAndroidBanner({ ...defaults, subscription: { ...paid, currentPeriodEnd: '2025-01-01T00:00:00Z' } }), true);
});
