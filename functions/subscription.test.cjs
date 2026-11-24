const assert = require('node:assert/strict');
const test = require('node:test');
const { ensureSubscription } = require('./subscription.cjs');

function createFakeDatabase(initialValue = null) {
  let value = initialValue;
  return {
    collection(name) {
      assert.equal(name, 'subscriptions');
      return { doc: (uid) => ({ uid }) };
    },
    async runTransaction(callback) {
      const transaction = {
        get: async () => ({
          exists: value !== null,
          data: () => value,
        }),
        create: (_reference, nextValue) => {
          assert.equal(value, null);
          value = nextValue;
        },
        set: (_reference, nextValue) => {
          value = nextValue;
        },
      };
      return callback(transaction);
    },
    get value() {
      return value;
    },
  };
}

test('creates a single 14-day trial for a signed-in account', async () => {
  const db = createFakeDatabase();
  const start = new Date('2026-01-01T12:00:00.000Z');

  const first = await ensureSubscription(db, 'alice', start);
  const second = await ensureSubscription(db, 'alice', new Date('2026-01-03T12:00:00.000Z'));

  assert.equal(first.plan, 'trial');
  assert.equal(first.trialStartDate, start.toISOString());
  assert.equal(first.trialEndDate, '2026-01-15T12:00:00.000Z');
  assert.deepEqual(second, first);
});

test('expires the existing trial without starting another one', async () => {
  const db = createFakeDatabase({
    plan: 'trial',
    status: 'trialing',
    trialStartDate: '2026-01-01T12:00:00.000Z',
    trialEndDate: '2026-01-15T12:00:00.000Z',
    currentPeriodEnd: '2026-01-15T12:00:00.000Z',
    autoRenew: false,
    billingVerified: false,
  });

  const subscription = await ensureSubscription(db, 'alice', new Date('2026-01-16T12:00:00.000Z'));

  assert.equal(subscription.plan, 'free');
  assert.equal(subscription.status, 'canceled');
  assert.equal(subscription.trialStartDate, '2026-01-01T12:00:00.000Z');
  assert.equal(db.value.trialEndDate, '2026-01-15T12:00:00.000Z');
});

test('does not grant a paid plan unless billing was verified by the server', async () => {
  const db = createFakeDatabase({
    plan: 'pro_unlimited',
    status: 'active',
    currentPeriodEnd: '2027-01-01T00:00:00.000Z',
    billingVerified: false,
  });

  const subscription = await ensureSubscription(db, 'alice', new Date('2026-01-01T00:00:00.000Z'));

  assert.equal(subscription.plan, 'free');
  assert.equal(subscription.billingVerified, false);
});

test('preserves verified lifetime access after a trial expires', async () => {
  const db = createFakeDatabase({
    plan: 'trial',
    status: 'trialing',
    trialStartDate: '2026-01-01T12:00:00.000Z',
    trialEndDate: '2026-01-15T12:00:00.000Z',
    currentPeriodEnd: '2026-01-15T12:00:00.000Z',
    autoRenew: false,
    billingVerified: false,
    lifetimeAccess: true,
    googlePlayLifetimePurchaseTokenHash: 'server-only-token-hash',
  });

  const subscription = await ensureSubscription(db, 'alice', new Date('2026-01-16T12:00:00.000Z'));

  assert.equal(subscription.plan, 'free');
  assert.equal(subscription.lifetimeAccess, true);
  assert.equal(subscription.googlePlayLifetimePurchaseTokenHash, 'server-only-token-hash');
});

test('preserves a scheduled plan change while the current plan is active', async () => {
  const db = createFakeDatabase({
    plan: 'pro_unlimited',
    status: 'active',
    currentPeriodEnd: '2026-02-01T00:00:00.000Z',
    autoRenew: false,
    billingVerified: true,
    pendingPlan: 'basic',
  });
  const subscription = await ensureSubscription(db, 'alice', new Date('2026-01-01T00:00:00.000Z'));
  assert.equal(subscription.plan, 'pro_unlimited');
  assert.equal(subscription.pendingPlan, 'basic');
});
