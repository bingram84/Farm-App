const { createHash } = require('node:crypto');
const { createFreeSubscription } = require('./subscription.cjs');

const GOOGLE_PLAY_PACKAGE_NAME = 'com.qkfarm.managment';
const GOOGLE_PLAY_SUBSCRIPTION_ID = 'qk_farm_subscription';
const PRODUCT_CATALOG = Object.freeze({
  'basic-monthly': { plan: 'basic', subscriptionId: GOOGLE_PLAY_SUBSCRIPTION_ID },
  'basic-qr-monthly': { plan: 'basic_qr', subscriptionId: GOOGLE_PLAY_SUBSCRIPTION_ID },
  'pro-unlimited-monthly': { plan: 'pro_unlimited', subscriptionId: GOOGLE_PLAY_SUBSCRIPTION_ID },
  'pro-unlimited-yearly': { plan: 'pro_unlimited_yearly', subscriptionId: GOOGLE_PLAY_SUBSCRIPTION_ID },
});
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
  const { googlePlayPurchaseTokenHash, ...safeSubscription } = subscription;
  return safeSubscription;
}

function mapPurchaseToSubscription(purchase, productId, uid, now = new Date()) {
  if (productId !== GOOGLE_PLAY_SUBSCRIPTION_ID) {
    throw new GooglePlayVerificationError('This subscription product is not supported');
  }
  if (purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId !== hashValue(uid)) {
    throw new GooglePlayVerificationError('This purchase belongs to a different app account', 403);
  }

  const lineItem = purchase.lineItems?.find((item) => item.productId === productId);
  if (!lineItem) throw new GooglePlayVerificationError('The purchase does not contain the selected product');
  const product = PRODUCT_CATALOG[lineItem.offerDetails?.basePlanId];
  if (!product || product.subscriptionId !== productId) {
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
    googlePlayOrderId: typeof purchase.latestOrderId === 'string'
      ? purchase.latestOrderId.slice(0, 128)
      : undefined,
    autoRenew: lineItem.autoRenewingPlan?.autoRenewEnabled === true,
    billingVerified: true,
  };
}

async function getPlayPurchase(publisher, purchaseToken, packageName = GOOGLE_PLAY_PACKAGE_NAME) {
  const response = await publisher.purchases.subscriptionsv2.get({
    packageName,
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

  await db.runTransaction(async (transaction) => {
    const existingToken = await transaction.get(tokenRef);
    if (existingToken.exists && existingToken.data().uid !== uid) {
      throw new GooglePlayVerificationError('This purchase is already linked to another app account', 409);
    }

    transaction.set(tokenRef, {
      uid,
      purchaseToken,
      productId,
      basePlanId,
      updatedAt: now.toISOString(),
    });
    transaction.set(subscriptionRef, {
      ...subscription,
      googlePlayPurchaseTokenHash: purchaseTokenHash,
    });
  });

  if (subscriptionData.acknowledgementState !== 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED') {
    await acknowledgePurchase(publisher, productId, purchaseToken, packageName);
  }

  return subscription;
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
    updatedSubscription = mapPurchaseToSubscription(purchase, productId, uid, now);
  } catch (error) {
    if (!(error instanceof GooglePlayVerificationError) || error.status !== 402) throw error;
    updatedSubscription = createFreeSubscription(subscriptionSnapshot.data());
  }

  await subscriptionRef.set({
    ...updatedSubscription,
    googlePlayPurchaseTokenHash: tokenHash,
  });

  if (
    updatedSubscription.billingVerified &&
    purchase.acknowledgementState !== 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
  ) {
    await acknowledgePurchase(publisher, productId, purchaseToken, packageName);
  }
}

module.exports = {
  GOOGLE_PLAY_PACKAGE_NAME,
  GOOGLE_PLAY_SUBSCRIPTION_ID,
  PRODUCT_CATALOG,
  GooglePlayVerificationError,
  hashValue,
  mapPurchaseToSubscription,
  publicSubscription,
  refreshStoredSubscription,
  verifyAndStorePurchase,
};
