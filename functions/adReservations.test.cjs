const assert = require('node:assert/strict');
const test = require('node:test');
const { reserveInterstitial } = require('./adReservations.cjs');

function createDatabase(subscriptions) {
  const values = new Map(Object.entries(subscriptions).map(([uid, value]) => [`subscriptions/${uid}`, value]));
  let pending = Promise.resolve();
  return {
    collection: (name) => ({ doc: (uid) => `${name}/${uid}` }),
    runTransaction(callback) {
      const run = pending.then(() => callback({
        get: async (ref) => ({ exists: values.has(ref), data: () => values.get(ref) }),
        set: (ref, value) => values.set(ref, value),
      }));
      pending = run.catch(() => {});
      return run;
    },
  };
}

const free = { plan: 'free', status: 'canceled', billingVerified: false };
const paid = {
  plan: 'basic', status: 'active', billingVerified: true,
  currentPeriodEnd: '2027-01-01T00:00:00.000Z',
};

test('limits concurrent reservations per account and resets on the next UTC day', async () => {
  const db = createDatabase({ alice: free, bob: free });
  const now = new Date('2026-01-01T23:58:00.000Z');
  const results = await Promise.all(Array.from({ length: 12 }, () => reserveInterstitial(db, 'alice', now)));
  assert.equal(results.filter((result) => result.allowed).length, 10);
  assert.equal(results.filter((result) => result.reason === 'daily_limit').length, 2);
  assert.equal((await reserveInterstitial(db, 'bob', now)).allowed, true);
  assert.equal((await reserveInterstitial(db, 'alice', new Date('2026-01-02T00:00:00.000Z'))).allowed, true);
});

test('does not reserve near UTC midnight', async () => {
  const db = createDatabase({ alice: free });
  const result = await reserveInterstitial(db, 'alice', new Date('2026-01-01T23:59:30.000Z'));
  assert.equal(result.allowed, false);
  assert.equal(result.reason, 'day_boundary');
  assert.equal((await reserveInterstitial(db, 'alice', new Date('2026-01-02T00:00:00.000Z'))).allowed, true);
});

test('does not reserve for verified paid, lifetime or unknown accounts', async () => {
  const db = createDatabase({
    alice: paid,
    bob: { ...free, lifetimeAccess: true, googlePlayLifetimePurchaseTokenHash: 'verified' },
  });
  const now = new Date('2026-01-01T12:00:00.000Z');
  assert.equal((await reserveInterstitial(db, 'alice', now)).reason, 'paid_access');
  assert.equal((await reserveInterstitial(db, 'bob', now)).reason, 'paid_access');
  assert.equal((await reserveInterstitial(db, 'unknown', now)).reason, 'subscription_unavailable');
});

test('does not trust an unverified lifetime flag', async () => {
  const db = createDatabase({ alice: { ...free, lifetimeAccess: true } });
  const result = await reserveInterstitial(db, 'alice', new Date('2026-01-01T12:00:00.000Z'));
  assert.equal(result.allowed, true);
});

test('does not reserve ads for an active legacy trial before rollout', async () => {
  const db = createDatabase({
    alice: {
      plan: 'trial', status: 'trialing', trialStartDate: '2026-01-01T00:00:00Z',
      trialEndDate: '2026-01-15T00:00:00Z',
    },
  });
  const result = await reserveInterstitial(db, 'alice', new Date('2026-01-03T00:00:00Z'), { freeTierEnabled: false });
  assert.equal(result.allowed, false);
});
