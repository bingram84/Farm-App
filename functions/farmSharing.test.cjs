const assert = require('node:assert/strict');
const test = require('node:test');
const { canShare } = require('./farmSharing.cjs');

const now = new Date('2026-01-01T00:00:00Z');

test('sharing requires verified lifetime or unexpired Pro Unlimited access', () => {
  assert.equal(canShare({ lifetimeAccess: true }, now), false);
  assert.equal(canShare({ lifetimeAccess: true, googlePlayLifetimePurchaseTokenHash: 'verified' }, now), true);
  assert.equal(canShare({
    plan: 'basic', status: 'active', billingVerified: true, currentPeriodEnd: '2027-01-01T00:00:00Z',
  }, now), false);
  assert.equal(canShare({
    plan: 'pro_unlimited', status: 'active', billingVerified: false, currentPeriodEnd: '2027-01-01T00:00:00Z',
  }, now), false);
  assert.equal(canShare({
    plan: 'pro_unlimited', status: 'active', billingVerified: true, currentPeriodEnd: '2025-12-31T23:59:59Z',
  }, now), false);
  assert.equal(canShare({
    plan: 'pro_unlimited_yearly', status: 'canceled', billingVerified: true, currentPeriodEnd: '2027-01-01T00:00:00Z',
  }, now), true);
});
