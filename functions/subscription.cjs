const TRIAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000;
const PAID_PLANS = new Set(['basic', 'basic_qr', 'pro_unlimited', 'pro_unlimited_yearly']);

function createTrialSubscription(now) {
  const start = new Date(now);
  const end = new Date(start.getTime() + TRIAL_DURATION_MS);
  return {
    plan: 'trial',
    status: 'trialing',
    trialStartDate: start.toISOString(),
    trialEndDate: end.toISOString(),
    currentPeriodEnd: end.toISOString(),
    autoRenew: false,
    billingVerified: false,
  };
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

function createFreeSubscription(existing = {}) {
  const subscription = {
    plan: 'free',
    status: 'canceled',
    trialStartDate: typeof existing.trialStartDate === 'string' ? existing.trialStartDate : '',
    trialEndDate: typeof existing.trialEndDate === 'string' ? existing.trialEndDate : '',
    currentPeriodEnd: '',
    autoRenew: false,
    billingVerified: false,
  };
  if (typeof existing.googlePlayPurchaseTokenHash === 'string') {
    subscription.googlePlayPurchaseTokenHash = existing.googlePlayPurchaseTokenHash;
  }
  return preserveLifetimeAccess(subscription, existing);
}

function normalizeSubscription(existing, now) {
  if (
    existing.plan === 'trial' &&
    existing.status === 'trialing' &&
    typeof existing.trialStartDate === 'string' &&
    typeof existing.trialEndDate === 'string'
  ) {
    const trialEnd = Date.parse(existing.trialEndDate);
    if (!Number.isFinite(trialEnd)) return createFreeSubscription(existing);
    if (trialEnd <= now.getTime()) return createFreeSubscription(existing);

    return preserveLifetimeAccess(
      {
        plan: 'trial',
        status: 'trialing',
        trialStartDate: existing.trialStartDate,
        trialEndDate: existing.trialEndDate,
        currentPeriodEnd: existing.trialEndDate,
        autoRenew: false,
        billingVerified: false,
      },
      existing
    );
  }

  if (
    PAID_PLANS.has(existing.plan) &&
    ['active', 'past_due', 'canceled'].includes(existing.status) &&
    existing.billingVerified === true &&
    typeof existing.currentPeriodEnd === 'string' &&
    Number.isFinite(Date.parse(existing.currentPeriodEnd)) &&
    Date.parse(existing.currentPeriodEnd) > now.getTime()
  ) {
    return preserveLifetimeAccess(
      {
        plan: existing.plan,
        status: existing.status,
        trialStartDate: '',
        trialEndDate: '',
        currentPeriodEnd: existing.currentPeriodEnd,
        ...(typeof existing.googlePlayOrderId === 'string'
          ? { googlePlayOrderId: existing.googlePlayOrderId.slice(0, 128) }
          : {}),
        ...(typeof existing.googlePlayPurchaseTokenHash === 'string'
          ? { googlePlayPurchaseTokenHash: existing.googlePlayPurchaseTokenHash }
          : {}),
        ...(PAID_PLANS.has(existing.pendingPlan) ? { pendingPlan: existing.pendingPlan } : {}),
        autoRenew: existing.autoRenew === true,
        billingVerified: true,
      },
      existing
    );
  }

  return createFreeSubscription(existing);
}

async function ensureSubscription(db, uid, now = new Date()) {
  if (!uid) throw new Error('A Firebase user ID is required');

  const subscriptionRef = db.collection('subscriptions').doc(uid);
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(subscriptionRef);
    if (!snapshot.exists) {
      const trial = createTrialSubscription(now);
      transaction.create(subscriptionRef, trial);
      return trial;
    }

    const current = snapshot.data() || {};
    const normalized = normalizeSubscription(current, now);
    if (JSON.stringify(current) !== JSON.stringify(normalized)) {
      transaction.set(subscriptionRef, normalized);
    }
    return normalized;
  });
}

module.exports = {
  createTrialSubscription,
  createFreeSubscription,
  ensureSubscription,
  normalizeSubscription,
};
