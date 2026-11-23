const assert = require('node:assert/strict');
const test = require('node:test');
const {
  GooglePlayVerificationError,
  GOOGLE_PLAY_SUBSCRIPTION_ID,
  hashValue,
  mapPurchaseToSubscription,
  publicSubscription,
  verifyAndStorePurchase,
} = require('./googlePlay.cjs');

const now = new Date('2026-01-01T00:00:00.000Z');
const purchaseToken = 'purchase-token-for-google-play-subscription';

function activePurchase(overrides = {}) {
  return {
    subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
    acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
    latestOrderId: 'GPA.1234-5678-9012-34567',
    externalAccountIdentifiers: {
      obfuscatedExternalAccountId: hashValue('alice'),
    },
    lineItems: [{
      productId: GOOGLE_PLAY_SUBSCRIPTION_ID,
      expiryTime: '2026-02-01T00:00:00.000Z',
      offerDetails: { basePlanId: 'basic-monthly' },
      autoRenewingPlan: { autoRenewEnabled: true },
    }],
    ...overrides,
  };
}

function createFakeDatabase(initialTokens = {}) {
  const subscriptions = new Map();
  const tokens = new Map(Object.entries(initialTokens));
  const database = {
    collection(name) {
      const documents = name === 'subscriptions' ? subscriptions : tokens;
      return {
        doc(id) {
          return {
            get: async () => ({
              exists: documents.has(id),
              data: () => documents.get(id),
            }),
            set: async (value) => documents.set(id, value),
          };
        },
      };
    },
    async runTransaction(callback) {
      const transaction = {
        get: async (reference) => ({
          exists: tokens.has(reference.id),
          data: () => tokens.get(reference.id),
        }),
        set: (reference, value) => {
          if (reference.collection === 'subscriptions') subscriptions.set(reference.id, value);
          else tokens.set(reference.id, value);
        },
      };
      return callback(transaction);
    },
    subscriptions,
    tokens,
  };
  const originalCollection = database.collection;
  database.collection = (name) => {
    const collection = originalCollection(name);
    const originalDoc = collection.doc;
    collection.doc = (id) => ({ ...originalDoc(id), id, collection: name });
    return collection;
  };
  return database;
}

function createPublisher(purchase) {
  const calls = [];
  return {
    calls,
    purchases: {
      subscriptionsv2: {
        get: async (request) => {
          calls.push({ method: 'get', request });
          return { data: purchase };
        },
      },
      subscriptions: {
        acknowledge: async (request) => calls.push({ method: 'acknowledge', request }),
      },
    },
  };
}

test('maps an active Play purchase to the matching plan and expiry', () => {
  const subscription = mapPurchaseToSubscription(activePurchase(), GOOGLE_PLAY_SUBSCRIPTION_ID, 'alice', now);

  assert.equal(subscription.plan, 'basic');
  assert.equal(subscription.status, 'active');
  assert.equal(subscription.billingVerified, true);
  assert.equal(subscription.currentPeriodEnd, '2026-02-01T00:00:00.000Z');
});

test('maps each configured base plan to its app entitlement', () => {
  const plans = [
    ['basic-qr-monthly', 'basic_qr'],
    ['pro-unlimited-monthly', 'pro_unlimited'],
    ['pro-unlimited-yearly', 'pro_unlimited_yearly'],
  ];

  for (const [basePlanId, plan] of plans) {
    const subscription = mapPurchaseToSubscription(
      activePurchase({
        lineItems: [{
          productId: GOOGLE_PLAY_SUBSCRIPTION_ID,
          expiryTime: '2026-02-01T00:00:00.000Z',
          offerDetails: { basePlanId },
          autoRenewingPlan: { autoRenewEnabled: true },
        }],
      }),
      GOOGLE_PLAY_SUBSCRIPTION_ID,
      'alice',
      now
    );
    assert.equal(subscription.plan, plan);
  }
});

test('keeps canceled subscriptions entitled until their Play expiry', () => {
  const purchase = activePurchase({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' });
  const subscription = mapPurchaseToSubscription(purchase, GOOGLE_PLAY_SUBSCRIPTION_ID, 'alice', now);

  assert.equal(subscription.status, 'canceled');
  assert.equal(subscription.billingVerified, true);
});

test('does not expose the server-only purchase-token index to clients', () => {
  const safeSubscription = publicSubscription({
    ...mapPurchaseToSubscription(activePurchase(), GOOGLE_PLAY_SUBSCRIPTION_ID, 'alice', now),
    googlePlayPurchaseTokenHash: hashValue(purchaseToken),
  });

  assert.equal('googlePlayPurchaseTokenHash' in safeSubscription, false);
  assert.equal(safeSubscription.plan, 'basic');
});

test('rejects purchases that are not tied to the signed-in Firebase account', () => {
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase(), GOOGLE_PLAY_SUBSCRIPTION_ID, 'bob', now),
    (error) => error instanceof GooglePlayVerificationError && error.status === 403
  );
});

test('rejects expired, pending, and unsupported subscription purchases', () => {
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase({
      subscriptionState: 'SUBSCRIPTION_STATE_PENDING',
    }), GOOGLE_PLAY_SUBSCRIPTION_ID, 'alice', now),
    (error) => error.status === 402
  );
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase({
      lineItems: [{
        productId: GOOGLE_PLAY_SUBSCRIPTION_ID,
        expiryTime: '2025-12-31T23:59:59.000Z',
        offerDetails: { basePlanId: 'basic-monthly' },
      }],
    }), GOOGLE_PLAY_SUBSCRIPTION_ID, 'alice', now),
    (error) => error.status === 402
  );
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase(), 'unknown_product', 'alice', now),
    (error) => error.status === 400
  );
});

test('stores verified purchases by account and acknowledges them once', async () => {
  const db = createFakeDatabase();
  const publisher = createPublisher(activePurchase({
    acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
  }));
  const subscription = await verifyAndStorePurchase({
    db,
    publisher,
    uid: 'alice',
    productId: GOOGLE_PLAY_SUBSCRIPTION_ID,
    purchaseToken,
    now,
  });

  assert.equal(subscription.billingVerified, true);
  assert.equal(db.subscriptions.get('alice').googlePlayPurchaseTokenHash, hashValue(purchaseToken));
  assert.equal(db.tokens.get(hashValue(purchaseToken)).uid, 'alice');
  assert.deepEqual(publisher.calls.map((call) => call.method), ['get', 'acknowledge']);
});

test('does not allow a purchase token linked to one user to be claimed by another', async () => {
  const tokenHash = hashValue(purchaseToken);
  const db = createFakeDatabase({
    [tokenHash]: { uid: 'bob', purchaseToken },
  });
  const publisher = createPublisher(activePurchase());

  await assert.rejects(
    verifyAndStorePurchase({
      db,
      publisher,
      uid: 'alice',
      productId: GOOGLE_PLAY_SUBSCRIPTION_ID,
      purchaseToken,
      now,
    }),
    (error) => error instanceof GooglePlayVerificationError && error.status === 409
  );
  assert.deepEqual(publisher.calls.map((call) => call.method), ['get']);
});
