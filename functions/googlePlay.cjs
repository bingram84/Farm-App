const { createHash } = require('node:crypto');
const { createFreeSubscription } = require('./subscription.cjs');

const GOOGLE_PLAY_PACKAGE_NAME = 'com.qkfarm.managment';
const GOOGLE_PLAY_LIFETIME_PRODUCT_ID = 'qk_farm_lifetime_access';
const PRODUCT_CATALOG = Object.freeze({
  qk_basic_monthly: { plan: 'basic', basePlanId: 'monthly', planId: 'basic-monthly' },
  qk_basic_qr_monthly: { plan: 'basic_qr', basePlanId: 'monthly', planId: 'basic-qr-monthly' },
  qk_pro_unlimited_monthly: { plan: 'pro_unlimited', basePlanId: 'monthly', planId: 'pro-unlimited-monthly' },
  qk_pro_unlimited_yearly: {
    plan: 'pro_unlimited_yearly',
    basePlanId: 'pro-unlimited-yearly',
    planId: 'pro-unlimited-yearly',
  },
});
const GOOGLE_PLAY_PRODUCT_IDS = Object.freeze(Object.keys(PRODUCT_CATALOG));
const ENTITLED_STATES = new Set([
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
  'SUBSCRIPTION_STATE_CANCELED',
]);

class GooglePlayVerificationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'GooglePlayVerificationError';
    this.status = status;
  }
}

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

function publicSubscription(subscription) {
  const {
    googlePlayPurchaseTokenHash,
    googlePlayLifetimePurchaseTokenHash,
    ...safeSubscription
  } = subscription;
  return safeSubscription;
}

function preserveLifetimeAccess(subscription, existing = {}) {
  if (
    existing.lifetimeAccess === true &&
    typeof existing.googlePlayLifetimePurchaseTokenHash === 'string'
  ) {
    subscription.lifetimeAccess = true;
    subscription.googlePlayLifetimePurchaseTokenHash = existing.googlePlayLifetimePurchaseTokenHash;
    if (typeof existing.googlePlayLifetimeOrderId === 'string') {
      subscription.googlePlayLifetimeOrderId = existing.googlePlayLifetimeOrderId.slice(0, 128);
    }
  }
  return subscription;
}

function mapPurchaseToSubscription(purchase, productId, uid, now = new Date()) {
  if (!PRODUCT_CATALOG[productId]) {
    throw new GooglePlayVerificationError('This subscription product is not supported');
  }
  if (purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId !== hashValue(uid)) {
    throw new GooglePlayVerificationError('This purchase belongs to a different app account', 403);
  }

  if (!purchase.lineItems?.some((item) => item.productId === productId)) {
    throw new GooglePlayVerificationError('The purchase does not contain the selected product');
  }
  const lineItem = purchase.lineItems.find((item) =>
    PRODUCT_CATALOG[item.productId] && Date.parse(item.expiryTime || '') > now.getTime()
  );
  if (!ENTITLED_STATES.has(purchase.subscriptionState) || !lineItem) {
    throw new GooglePlayVerificationError('This subscription is not currently active', 402);
  }
  const product = PRODUCT_CATALOG[lineItem.productId];
  if (lineItem.offerDetails?.basePlanId !== product.basePlanId) {
    throw new GooglePlayVerificationError('The purchase is not associated with a supported subscription plan');
  }

  const expiryTime = Date.parse(lineItem.expiryTime || '');
  if (
    !ENTITLED_STATES.has(purchase.subscriptionState) ||
    !Number.isFinite(expiryTime) ||
    expiryTime <= now.getTime()
  ) {
    throw new GooglePlayVerificationError('This subscription is not currently active', 402);
  }

  return {
    plan: product.plan,
    status: purchase.subscriptionState === 'SUBSCRIPTION_STATE_CANCELED' ? 'canceled' : 'active',
    trialStartDate: '',
    trialEndDate: '',
    currentPeriodEnd: new Date(expiryTime).toISOString(),
    ...(typeof purchase.latestOrderId === 'string'
      ? { googlePlayOrderId: purchase.latestOrderId.slice(0, 128) }
      : {}),
    ...(PRODUCT_CATALOG[lineItem.deferredItemReplacement?.productId]
      ? { pendingPlan: PRODUCT_CATALOG[lineItem.deferredItemReplacement.productId].plan }
      : {}),
    autoRenew: lineItem.autoRenewingPlan?.autoRenewEnabled === true,
    billingVerified: true,
  };
}

function mapLifetimePurchase(purchase, productId, uid) {
  if (
    productId !== GOOGLE_PLAY_LIFETIME_PRODUCT_ID ||
    (purchase.productId !== undefined && purchase.productId !== productId)
  ) {
    throw new GooglePlayVerificationError('This lifetime product is not supported');
  }
  if (
    purchase.obfuscatedExternalAccountId &&
    purchase.obfuscatedExternalAccountId !== hashValue(uid)
  ) {
    throw new GooglePlayVerificationError('This purchase belongs to a different app account', 403);
  }
  if (purchase.purchaseState !== 0) {
    throw new GooglePlayVerificationError('This lifetime purchase is not active', 402);
  }
  return {
    lifetimeAccess: true,
    ...(typeof purchase.orderId === 'string'
      ? { googlePlayLifetimeOrderId: purchase.orderId.slice(0, 128) }
      : {}),
  };
}

async function getPlayPurchase(publisher, purchaseToken, packageName = GOOGLE_PLAY_PACKAGE_NAME) {
  const response = await publisher.purchases.subscriptionsv2.get({
    packageName,
    token: purchaseToken,
  });
  return response.data;
}

async function getLifetimePurchase(
  publisher,
  purchaseToken,
  packageName = GOOGLE_PLAY_PACKAGE_NAME
) {
  const response = await publisher.purchases.products.get({
    packageName,
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    token: purchaseToken,
  });
  return response.data;
}

async function acknowledgePurchase(publisher, productId, purchaseToken, packageName = GOOGLE_PLAY_PACKAGE_NAME) {
  await publisher.purchases.subscriptions.acknowledge({
    packageName,
    subscriptionId: productId,
    token: purchaseToken,
  });
}

function acknowledgementProductId(purchase, fallbackProductId) {
  const replacementId = purchase.lineItems?.find((item) =>
    PRODUCT_CATALOG[item.deferredItemReplacement?.productId]
  )?.deferredItemReplacement.productId;
  return replacementId || fallbackProductId;
}

async function acknowledgeLifetimePurchase(
  publisher,
  purchaseToken,
  packageName = GOOGLE_PLAY_PACKAGE_NAME
) {
  await publisher.purchases.products.acknowledge({
    packageName,
    productId: GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
    token: purchaseToken,
    requestBody: {},
  });
}

async function verifyAndStorePurchase({
  db,
  publisher,
  uid,
  productId,
  purchaseToken,
  now = new Date(),
  packageName = GOOGLE_PLAY_PACKAGE_NAME,
}) {
  if (!uid) throw new GooglePlayVerificationError('Authentication required', 401);
  if (typeof purchaseToken !== 'string' || purchaseToken.length < 20 || purchaseToken.length > 2048) {
    throw new GooglePlayVerificationError('A valid purchase token is required');
  }

  const subscriptionData = await getPlayPurchase(publisher, purchaseToken, packageName);
  const subscription = mapPurchaseToSubscription(subscriptionData, productId, uid, now);
  const basePlanId = subscriptionData.lineItems.find((item) => item.productId === productId)
    .offerDetails.basePlanId;
  const purchaseTokenHash = hashValue(purchaseToken);
  const tokenRef = db.collection('googlePlayPurchaseTokens').doc(purchaseTokenHash);
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  const linkedToken = subscriptionData.linkedPurchaseToken;
  const linkedTokenHash = typeof linkedToken === 'string' && linkedToken
    ? hashValue(linkedToken)
    : null;
  if (linkedTokenHash === purchaseTokenHash) {
    throw new GooglePlayVerificationError('Invalid linked subscription purchase');
  }
  const linkedTokenRef = linkedTokenHash
    ? db.collection('googlePlayPurchaseTokens').doc(linkedTokenHash)
    : null;
  if (linkedTokenRef && !(await linkedTokenRef.get()).exists) {
    const previousPurchase = await getPlayPurchase(publisher, linkedToken, packageName);
    if (previousPurchase.externalAccountIdentifiers?.obfuscatedExternalAccountId !== hashValue(uid)) {
      throw new GooglePlayVerificationError('The previous subscription belongs to a different app account', 403);
    }
  }
  let updatedSubscription;

  await db.runTransaction(async (transaction) => {
    const existingToken = await transaction.get(tokenRef);
    if (existingToken.exists && existingToken.data().uid !== uid) {
      throw new GooglePlayVerificationError('This purchase is already linked to another app account', 409);
    }
    if (existingToken.exists && existingToken.data().supersededBy) {
      throw new GooglePlayVerificationError('This subscription has been replaced', 409);
    }
    const linkedSnapshot = linkedTokenRef ? await transaction.get(linkedTokenRef) : null;
    if (linkedSnapshot?.exists && linkedSnapshot.data().uid !== uid) {
      throw new GooglePlayVerificationError('The previous subscription belongs to a different app account', 409);
    }
    if (linkedSnapshot?.exists && linkedSnapshot.data().supersededBy &&
        linkedSnapshot.data().supersededBy !== purchaseTokenHash) {
      throw new GooglePlayVerificationError('The previous subscription has already been replaced', 409);
    }
    const existingSubscription = await transaction.get(subscriptionRef);

    if (linkedTokenRef) {
      transaction.set(linkedTokenRef, { uid, supersededBy: purchaseTokenHash }, { merge: true });
    }
    transaction.set(tokenRef, {
      uid,
      purchaseToken,
      productId,
      basePlanId,
      updatedAt: now.toISOString(),
    });
    updatedSubscription = preserveLifetimeAccess(
      { ...subscription, googlePlayPurchaseTokenHash: purchaseTokenHash },
      existingSubscription.exists ? existingSubscription.data() : {}
    );
    transaction.set(subscriptionRef, updatedSubscription);
  });

  if (subscriptionData.acknowledgementState !== 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED') {
    await acknowledgePurchase(
      publisher, acknowledgementProductId(subscriptionData, productId), purchaseToken, packageName
    );
  }

  return publicSubscription(updatedSubscription);
}

async function verifyAndStoreLifetimePurchase({
  db,
  publisher,
  uid,
  productId,
  purchaseToken,
  now = new Date(),
  packageName = GOOGLE_PLAY_PACKAGE_NAME,
}) {
  if (!uid) throw new GooglePlayVerificationError('Authentication required', 401);
  if (productId !== GOOGLE_PLAY_LIFETIME_PRODUCT_ID) {
    throw new GooglePlayVerificationError('This lifetime product is not supported');
  }
  if (typeof purchaseToken !== 'string' || purchaseToken.length < 20 || purchaseToken.length > 2048) {
    throw new GooglePlayVerificationError('A valid purchase token is required');
  }

  const purchase = await getLifetimePurchase(publisher, purchaseToken, packageName);
  const lifetime = mapLifetimePurchase(purchase, productId, uid);
  const purchaseTokenHash = hashValue(purchaseToken);
  const tokenRef = db.collection('googlePlayPurchaseTokens').doc(purchaseTokenHash);
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  let updatedSubscription;

  await db.runTransaction(async (transaction) => {
    const existingToken = await transaction.get(tokenRef);
    if (
      existingToken.exists &&
      (existingToken.data().uid !== uid || existingToken.data().productId !== productId)
    ) {
      throw new GooglePlayVerificationError('This purchase is already linked to another app account', 409);
    }
    const existingSubscription = await transaction.get(subscriptionRef);
    const currentSubscription = existingSubscription.exists ? existingSubscription.data() : {};
    updatedSubscription = {
      ...currentSubscription,
      ...lifetime,
      googlePlayLifetimePurchaseTokenHash: purchaseTokenHash,
    };

    transaction.set(tokenRef, {
      uid,
      purchaseToken,
      productId,
      productType: 'inapp',
      updatedAt: now.toISOString(),
    });
    transaction.set(subscriptionRef, updatedSubscription);
  });

  if (purchase.acknowledgementState !== 1) {
    await acknowledgeLifetimePurchase(publisher, purchaseToken, packageName);
  }

  return publicSubscription(updatedSubscription);
}

async function refreshStoredSubscription({ db, publisher, uid, now = new Date(), packageName = GOOGLE_PLAY_PACKAGE_NAME }) {
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  const subscriptionSnapshot = await subscriptionRef.get();
  const tokenHash = subscriptionSnapshot.data()?.googlePlayPurchaseTokenHash;
  if (!subscriptionSnapshot.exists || typeof tokenHash !== 'string') return;

  const tokenSnapshot = await db.collection('googlePlayPurchaseTokens').doc(tokenHash).get();
  if (!tokenSnapshot.exists || tokenSnapshot.data().uid !== uid) return;

  const { purchaseToken, productId } = tokenSnapshot.data();
  const purchase = await getPlayPurchase(publisher, purchaseToken, packageName);
  let updatedSubscription;
  try {
    const activeProductId = purchase.lineItems?.find((item) =>
      PRODUCT_CATALOG[item.productId] && Date.parse(item.expiryTime || '') > now.getTime()
    )?.productId;
    updatedSubscription = mapPurchaseToSubscription(purchase, activeProductId || productId, uid, now);
  } catch (error) {
    if (!(error instanceof GooglePlayVerificationError) || error.status !== 402) throw error;
    updatedSubscription = createFreeSubscription(subscriptionSnapshot.data());
  }

  await db.runTransaction(async (transaction) => {
    const currentSnapshot = await transaction.get(subscriptionRef);
    if (!currentSnapshot.exists || currentSnapshot.data().googlePlayPurchaseTokenHash !== tokenHash) return;
    transaction.set(subscriptionRef, preserveLifetimeAccess(
      { ...updatedSubscription, googlePlayPurchaseTokenHash: tokenHash },
      currentSnapshot.data()
    ));
  });

  if (
    updatedSubscription.billingVerified &&
    purchase.acknowledgementState !== 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
  ) {
    await acknowledgePurchase(publisher, acknowledgementProductId(purchase, productId), purchaseToken, packageName);
  }
}

async function refreshStoredLifetimeAccess({
  db,
  publisher,
  uid,
  packageName = GOOGLE_PLAY_PACKAGE_NAME,
}) {
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  const subscriptionSnapshot = await subscriptionRef.get();
  const tokenHash = subscriptionSnapshot.data()?.googlePlayLifetimePurchaseTokenHash;
  if (!subscriptionSnapshot.exists || typeof tokenHash !== 'string' || !tokenHash) return;

  const tokenSnapshot = await db.collection('googlePlayPurchaseTokens').doc(tokenHash).get();
  const tokenData = tokenSnapshot.data();
  if (
    !tokenSnapshot.exists ||
    tokenData.uid !== uid ||
    tokenData.productId !== GOOGLE_PLAY_LIFETIME_PRODUCT_ID
  ) {
    await subscriptionRef.set({
      lifetimeAccess: false,
      googlePlayLifetimePurchaseTokenHash: '',
    }, { merge: true });
    return;
  }

  const purchase = await getLifetimePurchase(publisher, tokenData.purchaseToken, packageName);
  try {
    mapLifetimePurchase(purchase, GOOGLE_PLAY_LIFETIME_PRODUCT_ID, uid);
  } catch (error) {
    if (!(error instanceof GooglePlayVerificationError) || error.status !== 402) throw error;
    await subscriptionRef.set({
      lifetimeAccess: false,
      googlePlayLifetimePurchaseTokenHash: '',
    }, { merge: true });
    return;
  }

  if (purchase.acknowledgementState !== 1) {
    await acknowledgeLifetimePurchase(publisher, tokenData.purchaseToken, packageName);
  }
}

module.exports = {
  GOOGLE_PLAY_PACKAGE_NAME,
  GOOGLE_PLAY_LIFETIME_PRODUCT_ID,
  GOOGLE_PLAY_PRODUCT_IDS,
  PRODUCT_CATALOG,
  GooglePlayVerificationError,
  mapLifetimePurchase,
  hashValue,
  mapPurchaseToSubscription,
  publicSubscription,
  refreshStoredLifetimeAccess,
  refreshStoredSubscription,
  verifyAndStoreLifetimePurchase,
  verifyAndStorePurchase,
};
