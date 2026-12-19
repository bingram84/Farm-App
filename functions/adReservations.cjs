const { normalizeSubscription } = require('./subscription.cjs');

const DAILY_LIMIT = 10;

async function reserveInterstitial(db, uid, now = new Date(), options = {}) {
  if (!uid) throw new Error('A Firebase user ID is required');
  const day = now.toISOString().slice(0, 10);
  const nextDay = Date.parse(`${day}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
  if (nextDay - now.getTime() <= 60_000) return { allowed: false, reason: 'day_boundary', day };
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  const reservationRef = db.collection('interstitialReservations').doc(uid);

  return db.runTransaction(async (transaction) => {
    const subscriptionSnapshot = await transaction.get(subscriptionRef);
    if (!subscriptionSnapshot.exists) return { allowed: false, reason: 'subscription_unavailable', day };
    const subscription = normalizeSubscription(subscriptionSnapshot.data() || {}, now, options);
    if (subscription.lifetimeAccess || subscription.billingVerified || subscription.plan === 'trial') {
      return { allowed: false, reason: 'paid_access', day };
    }

    const snapshot = await transaction.get(reservationRef);
    const existing = snapshot.exists ? snapshot.data() : null;
    const count = existing && existing.day === day ? existing.count : 0;
    if (!Number.isInteger(count) || count < 0) throw new Error('Invalid interstitial reservation count');
    if (count >= DAILY_LIMIT) return { allowed: false, reason: 'daily_limit', day };

    transaction.set(reservationRef, { day, count: count + 1 });
    return { allowed: true, day };
  });
}

module.exports = { reserveInterstitial };
