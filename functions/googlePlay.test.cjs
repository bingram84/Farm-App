const assert = require('node:assert/strict');
const test = require('node:test');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const {
  GooglePlayVerificationError,
  GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
  GOOGLE_PLAY_PRODUCT_IDS,
  hashValue,
  mapLifetimePurchase,
  mapPurchaseToSubscription,
  publicSubscription,
  refreshStoredLifetimeAccess,
  refreshStoredSubscription,
  verifyAndStoreLifetimePurchase,
  verifyAndStorePurchase,
} = require('./googlePlay.cjs');

const now = new Date('2026-01-01T00:00:00.000Z');
const purchaseToken = 'purchase-token-for-google-play-subscription';
const BASIC_SUBSCRIPTION_ID = 'qk_basic_monthly';

test('exposes the four configured Play subscription product IDs', () => {
  assert.deepEqual(GOOGLE_PLAY_PRODUCT_IDS, [
    'qk_basic_monthly',
    'qk_basic_qr_monthly',
    'qk_pro_unlimited_monthly',
    'qk_pro_unlimited_yearly',
  ]);
});

function activePurchase(overrides = {}) {
  return {
    subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
    acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
    latestOrderId: 'GPA.1234-5678-9012-34567',
    externalAccountIdentifiers: {
      obfuscatedExternalAccountId: hashValue('alice'),
    },
    lineItems: [{
      productId: BASIC_SUBSCRIPTION_ID,
      expiryTime: '2026-02-01T00:00:00.000Z',
      offerDetails: { basePlanId: 'monthly' },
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
            set: async (value, options = {}) => documents.set(
              id,
              options.merge ? { ...documents.get(id), ...value } : value
            ),
          };
        },
      };
    },
    async runTransaction(callback) {
      const transaction = {
        get: async (reference) => {
          const documents = reference.collection === 'subscriptions' ? subscriptions : tokens;
          return {
            exists: documents.has(reference.id),
            data: () => documents.get(reference.id),
          };
        },
        set: (reference, value, options = {}) => {
          const documents = reference.collection === 'subscriptions' ? subscriptions : tokens;
          documents.set(reference.id, options.merge ? { ...documents.get(reference.id), ...value } : value);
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
      products: {
        get: async (request) => {
          calls.push({ method: 'product-get', request });
          return { data: purchase };
        },
        acknowledge: async (request) => calls.push({ method: 'product-acknowledge', request }),
      },
    },
  };
}

test('maps an active Play purchase to the matching plan and expiry', () => {
  const subscription = mapPurchaseToSubscription(activePurchase(), BASIC_SUBSCRIPTION_ID, 'alice', now);

  assert.equal(subscription.plan, 'basic');
  assert.equal(subscription.status, 'active');
  assert.equal(subscription.billingVerified, true);
  assert.equal(subscription.currentPeriodEnd, '2026-02-01T00:00:00.000Z');
});

test('maps each configured base plan to its app entitlement', () => {
  const plans = [
    ['qk_basic_qr_monthly', 'monthly', 'basic_qr'],
    ['qk_pro_unlimited_monthly', 'monthly', 'pro_unlimited'],
    ['qk_pro_unlimited_yearly', 'pro-unlimited-yearly', 'pro_unlimited_yearly'],
  ];

  for (const [productId, basePlanId, plan] of plans) {
    const subscription = mapPurchaseToSubscription(
      activePurchase({
        lineItems: [{
          productId,
          expiryTime: '2026-02-01T00:00:00.000Z',
          offerDetails: { basePlanId },
          autoRenewingPlan: { autoRenewEnabled: true },
        }],
      }),
      productId,
      'alice',
      now
    );
    assert.equal(subscription.plan, plan);
  }
});

test('keeps canceled subscriptions entitled until their Play expiry', () => {
  const purchase = activePurchase({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' });
  const subscription = mapPurchaseToSubscription(purchase, BASIC_SUBSCRIPTION_ID, 'alice', now);

  assert.equal(subscription.status, 'canceled');
  assert.equal(subscription.billingVerified, true);
});

test('does not expose the server-only purchase-token index to clients', () => {
  const safeSubscription = publicSubscription({
    ...mapPurchaseToSubscription(activePurchase(), BASIC_SUBSCRIPTION_ID, 'alice', now),
    googlePlayPurchaseTokenHash: hashValue(purchaseToken),
  });

  assert.equal('googlePlayPurchaseTokenHash' in safeSubscription, false);
  assert.equal(safeSubscription.plan, 'basic');
});

test('rejects purchases that are not tied to the signed-in Firebase account', () => {
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase(), BASIC_SUBSCRIPTION_ID, 'bob', now),
    (error) => error instanceof GooglePlayVerificationError && error.status === 403
  );
});

test('rejects expired, pending, and unsupported subscription purchases', () => {
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase({
      subscriptionState: 'SUBSCRIPTION_STATE_PENDING',
    }), BASIC_SUBSCRIPTION_ID, 'alice', now),
    (error) => error.status === 402
  );
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase({
      lineItems: [{
        productId: BASIC_SUBSCRIPTION_ID,
        expiryTime: '2025-12-31T23:59:59.000Z',
        offerDetails: { basePlanId: 'monthly' },
      }],
    }), BASIC_SUBSCRIPTION_ID, 'alice', now),
    (error) => error.status === 402
  );
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase(), 'unknown_product', 'alice', now),
    (error) => error.status === 400
  );
  assert.throws(
    () => mapPurchaseToSubscription(activePurchase({
      lineItems: [{
        productId: BASIC_SUBSCRIPTION_ID,
        expiryTime: '2026-02-01T00:00:00.000Z',
        offerDetails: { basePlanId: 'basic-monthly' },
      }],
    }), BASIC_SUBSCRIPTION_ID, 'alice', now),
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
    productId: BASIC_SUBSCRIPTION_ID,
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
      productId: BASIC_SUBSCRIPTION_ID,
      purchaseToken,
      now,
    }),
    (error) => error instanceof GooglePlayVerificationError && error.status === 409
  );
  assert.deepEqual(publisher.calls.map((call) => call.method), ['get']);
});

test('a deferred replacement retains current access, then switches on server refresh', async () => {
  const oldToken = 'previous-subscription-purchase-token';
  const newToken = 'replacement-subscription-purchase-token';
  const oldHash = hashValue(oldToken);
  const db = createFakeDatabase({
    [oldHash]: { uid: 'alice', purchaseToken: oldToken, productId: 'qk_pro_unlimited_monthly' },
  });
  const pending = activePurchase({
    linkedPurchaseToken: oldToken,
    acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
    lineItems: [
      { productId: BASIC_SUBSCRIPTION_ID, offerDetails: { basePlanId: 'monthly' } },
      {
        productId: 'qk_pro_unlimited_monthly',
        expiryTime: '2026-02-01T00:00:00.000Z',
        offerDetails: { basePlanId: 'monthly' },
        deferredItemReplacement: { productId: BASIC_SUBSCRIPTION_ID },
      },
    ],
  });
  const publisher = createPublisher(pending);
  const subscription = await verifyAndStorePurchase({
    db, publisher, uid: 'alice', productId: 'qk_pro_unlimited_monthly', purchaseToken: newToken, now,
  });
  assert.equal(subscription.plan, 'pro_unlimited');
  assert.equal(subscription.pendingPlan, 'basic');
  assert.equal(db.tokens.get(oldHash).supersededBy, hashValue(newToken));
  assert.equal(publisher.calls[1].request.subscriptionId, BASIC_SUBSCRIPTION_ID);

  const renewed = activePurchase({
    linkedPurchaseToken: oldToken,
    lineItems: [{
      productId: BASIC_SUBSCRIPTION_ID,
      expiryTime: '2026-03-01T00:00:00.000Z',
      offerDetails: { basePlanId: 'monthly' },
      autoRenewingPlan: { autoRenewEnabled: true },
    }],
  });
  await refreshStoredSubscription({
    db, publisher: createPublisher(renewed), uid: 'alice', now: new Date('2026-02-02T00:00:00.000Z'),
  });
  assert.equal(db.subscriptions.get('alice').plan, 'basic');
  assert.equal(db.subscriptions.get('alice').pendingPlan, undefined);
  assert.equal(db.subscriptions.get('alice').googlePlayPurchaseTokenHash, hashValue(newToken));
});

test('replacement rejects another account’s linked token and cannot restore a superseded token', async () => {
  const oldToken = 'previous-subscription-purchase-token';
  const newToken = 'replacement-subscription-purchase-token';
  const oldHash = hashValue(oldToken);
  const db = createFakeDatabase({ [oldHash]: { uid: 'bob', purchaseToken: oldToken } });
  const replacement = activePurchase({ linkedPurchaseToken: oldToken });
  await assert.rejects(verifyAndStorePurchase({
    db, publisher: createPublisher(replacement), uid: 'alice',
    productId: BASIC_SUBSCRIPTION_ID, purchaseToken: newToken, now,
  }), (error) => error.status === 409);

  db.tokens.set(oldHash, { uid: 'alice', purchaseToken: oldToken });
  await verifyAndStorePurchase({
    db, publisher: createPublisher(replacement), uid: 'alice',
    productId: BASIC_SUBSCRIPTION_ID, purchaseToken: newToken, now,
  });
  await assert.rejects(verifyAndStorePurchase({
    db, publisher: createPublisher(activePurchase()), uid: 'alice',
    productId: BASIC_SUBSCRIPTION_ID, purchaseToken: oldToken, now,
  }), (error) => error.status === 409);
  assert.equal(db.subscriptions.get('alice').googlePlayPurchaseTokenHash, hashValue(newToken));
});

test('checks Play account ownership when the linked token is not in the local index', async () => {
  const oldToken = 'previous-subscription-purchase-token';
  const newToken = 'replacement-subscription-purchase-token';
  const db = createFakeDatabase();
  const publisher = createPublisher(activePurchase({ linkedPurchaseToken: oldToken }));
  publisher.purchases.subscriptionsv2.get = async ({ token }) => ({
    data: token === oldToken
      ? activePurchase({ externalAccountIdentifiers: { obfuscatedExternalAccountId: hashValue('bob') } })
      : activePurchase({ linkedPurchaseToken: oldToken }),
  });
  await assert.rejects(verifyAndStorePurchase({
    db, publisher, uid: 'alice', productId: BASIC_SUBSCRIPTION_ID, purchaseToken: newToken, now,
  }), (error) => error.status === 403);
  assert.equal(db.tokens.size, 0);
});

test('a stale refresh cannot overwrite a newer replacement', async () => {
  const oldHash = hashValue(purchaseToken);
  const db = createFakeDatabase({
    [oldHash]: { uid: 'alice', purchaseToken, productId: BASIC_SUBSCRIPTION_ID },
  });
  db.subscriptions.set('alice', { googlePlayPurchaseTokenHash: oldHash });
  const publisher = createPublisher(activePurchase());
  publisher.purchases.subscriptionsv2.get = async () => {
    db.subscriptions.set('alice', { plan: 'pro_unlimited', googlePlayPurchaseTokenHash: 'new-token-hash' });
    return { data: activePurchase() };
  };
  await refreshStoredSubscription({ db, publisher, uid: 'alice', now });
  assert.equal(db.subscriptions.get('alice').plan, 'pro_unlimited');
  assert.equal(db.subscriptions.get('alice').googlePlayPurchaseTokenHash, 'new-token-hash');
});

test('refreshing a subscription preserves a separately verified lifetime entitlement', async () => {
  const subscriptionToken = 'purchase-token-for-google-play-subscription';
  const lifetimeTokenHash = hashValue('purchase-token-for-lifetime-product');
  const db = createFakeDatabase({
    [hashValue(subscriptionToken)]: {
      uid: 'alice',
      purchaseToken: subscriptionToken,
      productId: BASIC_SUBSCRIPTION_ID,
    },
  });
  db.subscriptions.set('alice', {
    plan: 'basic',
    status: 'active',
    currentPeriodEnd: '2026-02-01T00:00:00.000Z',
    autoRenew: true,
    billingVerified: true,
    googlePlayPurchaseTokenHash: hashValue(subscriptionToken),
    lifetimeAccess: true,
    googlePlayLifetimePurchaseTokenHash: lifetimeTokenHash,
  });

  await refreshStoredSubscription({
    db,
    publisher: createPublisher(activePurchase()),
    uid: 'alice',
    now,
  });

  const refreshed = db.subscriptions.get('alice');
  assert.equal(refreshed.plan, 'basic');
  assert.equal(refreshed.lifetimeAccess, true);
  assert.equal(refreshed.googlePlayLifetimePurchaseTokenHash, lifetimeTokenHash);
});

test('maps an unconsumed one-time purchase to permanent lifetime access', () => {
  const lifetime = mapLifetimePurchase({
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseState: 0,
    orderId: 'GPA.1234-5678-9012-34567',
    obfuscatedExternalAccountId: hashValue('alice'),
  }, GOOGLE_PLAY_LIFETIME_PRODUCT_ID, 'alice');

  assert.equal(lifetime.lifetimeAccess, true);
  assert.equal(lifetime.googlePlayLifetimeOrderId, 'GPA.1234-5678-9012-34567');
});

test('accepts Play Store code redemptions without an app account identifier', () => {
  const lifetime = mapLifetimePurchase({
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseState: 0,
  }, GOOGLE_PLAY_LIFETIME_PRODUCT_ID, 'alice');

  assert.equal(lifetime.lifetimeAccess, true);
});

test('rejects inactive lifetime purchases and account mismatches', () => {
  assert.throws(
    () => mapLifetimePurchase({
      productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
      purchaseState: 1,
    }, GOOGLE_PLAY_LIFETIME_PRODUCT_ID, 'alice'),
    (error) => error instanceof GooglePlayVerificationError && error.status === 402
  );
  assert.throws(
    () => mapLifetimePurchase({
      productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
      purchaseState: 0,
      obfuscatedExternalAccountId: hashValue('bob'),
    }, GOOGLE_PLAY_LIFETIME_PRODUCT_ID, 'alice'),
    (error) => error instanceof GooglePlayVerificationError && error.status === 403
  );
});

test('stores and acknowledges a lifetime purchase while binding the token to one account', async () => {
  const db = createFakeDatabase();
  const publisher = createPublisher({
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseState: 0,
    acknowledgementState: 0,
    obfuscatedExternalAccountId: hashValue('alice'),
  });
  const lifetime = await verifyAndStoreLifetimePurchase({
    db,
    publisher,
    uid: 'alice',
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseToken,
    now,
  });

  assert.equal(lifetime.lifetimeAccess, true);
  assert.equal(db.subscriptions.get('alice').googlePlayLifetimePurchaseTokenHash, hashValue(purchaseToken));
  assert.equal(db.tokens.get(hashValue(purchaseToken)).uid, 'alice');
  assert.equal('googlePlayLifetimePurchaseTokenHash' in lifetime, false);
  assert.deepEqual(
    publisher.calls.map((call) => call.method),
    ['product-get', 'product-acknowledge']
  );
});

test('stores a lifetime purchase without an order ID as valid Firestore data', async () => {
  const db = createFakeDatabase();
  const publisher = createPublisher({
    purchaseState: 0,
    acknowledgementState: 1,
  });
  await verifyAndStoreLifetimePurchase({
    db,
    publisher,
    uid: 'alice',
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseToken,
    now,
  });

  const subscription = db.subscriptions.get('alice');
  assert.equal(subscription.lifetimeAccess, true);
  assert.equal('googlePlayLifetimeOrderId' in subscription, false);
  const app = initializeApp({ projectId: 'validation-only' }, 'billing-validation');
  const firestore = getFirestore(app);
  assert.doesNotThrow(() => firestore.batch().set(firestore.doc('subscriptions/alice'), subscription));
  await deleteApp(app);
});

test('does not allow a lifetime promo token to be claimed by a different account', async () => {
  const tokenHash = hashValue(purchaseToken);
  const db = createFakeDatabase({
    [tokenHash]: {
      uid: 'bob',
      purchaseToken,
      productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    },
  });
  const publisher = createPublisher({
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseState: 0,
  });

  await assert.rejects(
    verifyAndStoreLifetimePurchase({
      db,
      publisher,
      uid: 'alice',
      productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
      purchaseToken,
      now,
    }),
    (error) => error instanceof GooglePlayVerificationError && error.status === 409
  );
  assert.deepEqual(publisher.calls.map((call) => call.method), ['product-get']);
});

test('revoking a lifetime purchase does not remove a separate active subscription', async () => {
  const lifetimeToken = 'purchase-token-for-google-play-lifetime';
  const tokenHash = hashValue(lifetimeToken);
  const db = createFakeDatabase({
    [tokenHash]: {
      uid: 'alice',
      purchaseToken: lifetimeToken,
      productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    },
  });
  db.subscriptions.set('alice', {
    plan: 'basic',
    status: 'active',
    currentPeriodEnd: '2026-02-01T00:00:00.000Z',
    autoRenew: true,
    billingVerified: true,
    lifetimeAccess: true,
    googlePlayLifetimePurchaseTokenHash: tokenHash,
  });
  const publisher = createPublisher({
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    purchaseState: 1,
  });

  await refreshStoredLifetimeAccess({ db, publisher, uid: 'alice' });

  const subscription = db.subscriptions.get('alice');
  assert.equal(subscription.plan, 'basic');
  assert.equal(subscription.lifetimeAccess, false);
  assert.equal(subscription.googlePlayLifetimePurchaseTokenHash, '');
});

test('removes private lifetime token hashes from subscription responses', () => {
  const safeSubscription = publicSubscription({
    plan: 'free',
    status: 'canceled',
    lifetimeAccess: true,
    googlePlayLifetimePurchaseTokenHash: hashValue(purchaseToken),
  });

  assert.equal(safeSubscription.lifetimeAccess, true);
  assert.equal('googlePlayLifetimePurchaseTokenHash' in safeSubscription, false);
});
