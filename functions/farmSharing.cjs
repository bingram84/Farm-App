const { createHash, randomBytes } = require('node:crypto');
const { normalizeSubscription } = require('./subscription.cjs');

const MAX_HELPERS = 10;
const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

class FarmSharingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function memberRef(db, ownerId, userId) {
  return db.collection('farmMembers').doc(ownerId).collection('members').doc(userId);
}

function userFarmRef(db, userId, ownerId) {
  return db.collection('userFarms').doc(userId).collection('farms').doc(ownerId);
}

function membershipExpiry(subscription) {
  const end = typeof subscription.currentPeriodEnd === 'string' ? subscription.currentPeriodEnd : '';
  return {
    periodEnd: end,
    periodEndMillis: Number.isFinite(Date.parse(end)) ? Date.parse(end) : 0,
  };
}

function normalizeEmail(value) {
  if (typeof value !== 'string') throw new FarmSharingError('Enter the helper’s Google account email.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new FarmSharingError('Enter a valid email address.');
  }
  return email;
}

function canShare(subscription, now) {
  const normalized = normalizeSubscription(subscription || {}, now, { freeTierEnabled: false });
  return normalized.lifetimeAccess === true ||
    (normalized.billingVerified === true &&
      (normalized.plan === 'pro_unlimited' || normalized.plan === 'pro_unlimited_yearly'));
}

function lockVersion(snapshot) {
  const version = snapshot.exists ? snapshot.data().version : 0;
  if (!Number.isSafeInteger(version) || version < 0) throw new Error('Invalid sharing lock');
  return version + 1;
}

async function createFarmInvitation(db, ownerId, email, now = new Date()) {
  if (!ownerId) throw new FarmSharingError('Authentication required.', 401);
  const inviteEmail = normalizeEmail(email);
  const token = randomBytes(32).toString('base64url');
  const inviteRef = db.collection('farmInvitations').doc(hash(token));
  const lockRef = db.collection('farmSharingLocks').doc(ownerId);
  const subscriptionRef = db.collection('subscriptions').doc(ownerId);
  const membersQuery = db.collection('farmMembers').doc(ownerId).collection('members');
  const invitesQuery = db.collection('farmInvitations').where('ownerId', '==', ownerId);
  const expiresAt = now.getTime() + INVITATION_LIFETIME_MS;

  await db.runTransaction(async (transaction) => {
    const lock = await transaction.get(lockRef);
    const subscription = await transaction.get(subscriptionRef);
    const members = await transaction.get(membersQuery);
    const invitations = await transaction.get(invitesQuery);
    if (!subscription.exists || !canShare(subscription.data(), now)) {
      throw new FarmSharingError('Farm sharing requires lifetime access or an active Pro Unlimited subscription.', 403);
    }
    const activeInvites = invitations.docs.filter((doc) =>
      doc.data().status === 'pending' && doc.data().expiresAt > now.getTime());
    if (members.docs.some((doc) => doc.data().email === inviteEmail) ||
        activeInvites.some((doc) => doc.data().email === inviteEmail)) {
      throw new FarmSharingError('This email is already a helper or has a pending invitation.', 409);
    }
    if (members.size + activeInvites.length >= MAX_HELPERS) {
      throw new FarmSharingError('This farm already has 10 helpers or pending invitations.', 409);
    }
    transaction.set(lockRef, { version: lockVersion(lock) });
    transaction.create(inviteRef, {
      ownerId, email: inviteEmail, status: 'pending', expiresAt, createdAt: now.getTime(),
    });
  });

  return { token, expiresAt };
}

async function acceptFarmInvitation(db, user, token, now = new Date()) {
  if (!user?.uid || user.email_verified !== true || typeof user.email !== 'string' ||
      user.firebase?.sign_in_provider !== 'google.com') {
    throw new FarmSharingError('Sign in with the invited, verified Google account.', 403);
  }
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new FarmSharingError('This invitation is invalid.', 400);
  }
  const email = normalizeEmail(user.email);
  const inviteRef = db.collection('farmInvitations').doc(hash(token));

  return db.runTransaction(async (transaction) => {
    const invitation = await transaction.get(inviteRef);
    if (!invitation.exists) throw new FarmSharingError('This invitation is invalid or no longer available.', 404);
    const invite = invitation.data();
    if (invite.email !== email || invite.ownerId === user.uid) {
      throw new FarmSharingError('Sign in with the Google account named in the invitation.', 403);
    }
    const lockRef = db.collection('farmSharingLocks').doc(invite.ownerId);
    const subscriptionRef = db.collection('subscriptions').doc(invite.ownerId);
    const membership = memberRef(db, invite.ownerId, user.uid);
    const userFarm = userFarmRef(db, user.uid, invite.ownerId);
    const membersQuery = db.collection('farmMembers').doc(invite.ownerId).collection('members');
    const lock = await transaction.get(lockRef);
    const subscription = await transaction.get(subscriptionRef);
    const member = await transaction.get(membership);
    const members = await transaction.get(membersQuery);
    if (invite.status !== 'pending' || invite.expiresAt <= now.getTime()) {
      throw new FarmSharingError('This invitation has expired or was already used.', 410);
    }
    if (!subscription.exists || !canShare(subscription.data(), now)) {
      throw new FarmSharingError('This farm does not currently have an eligible subscription.', 403);
    }
    if (!member.exists && members.size >= MAX_HELPERS) {
      throw new FarmSharingError('This farm already has 10 helpers.', 409);
    }
    transaction.set(lockRef, { version: lockVersion(lock) });
    transaction.set(membership, {
      ownerId: invite.ownerId, userId: user.uid, email, joinedAt: now.getTime(),
      ...membershipExpiry(subscription.data()),
    });
    transaction.set(userFarm, { ownerId: invite.ownerId, joinedAt: now.getTime() });
    transaction.update(inviteRef, { status: 'accepted', acceptedBy: user.uid, acceptedAt: now.getTime() });
    return { ownerId: invite.ownerId };
  });
}

async function removeFarmMember(db, ownerId, userId) {
  if (!ownerId || typeof userId !== 'string' || !userId || userId === ownerId) {
    throw new FarmSharingError('Invalid farm member.');
  }
  const lockRef = db.collection('farmSharingLocks').doc(ownerId);
  const membership = memberRef(db, ownerId, userId);
  const userFarm = userFarmRef(db, userId, ownerId);
  await db.runTransaction(async (transaction) => {
    const lock = await transaction.get(lockRef);
    const member = await transaction.get(membership);
    if (!member.exists) throw new FarmSharingError('Farm member not found.', 404);
    transaction.set(lockRef, { version: lockVersion(lock) });
    transaction.delete(membership);
    transaction.delete(userFarm);
  });
}

async function revokeFarmInvitation(db, ownerId, invitationId) {
  if (!ownerId || typeof invitationId !== 'string' || !/^[a-f0-9]{64}$/.test(invitationId)) {
    throw new FarmSharingError('Invalid invitation.');
  }
  const lockRef = db.collection('farmSharingLocks').doc(ownerId);
  const invitationRef = db.collection('farmInvitations').doc(invitationId);
  await db.runTransaction(async (transaction) => {
    const lock = await transaction.get(lockRef);
    const invitation = await transaction.get(invitationRef);
    if (!invitation.exists || invitation.data().ownerId !== ownerId || invitation.data().status !== 'pending') {
      throw new FarmSharingError('Pending invitation not found.', 404);
    }
    transaction.set(lockRef, { version: lockVersion(lock) });
    transaction.update(invitationRef, { status: 'revoked' });
  });
}

async function refreshFarmMembership(db, ownerId, userId, now = new Date()) {
  const membership = memberRef(db, ownerId, userId);
  const subscriptionRef = db.collection('subscriptions').doc(ownerId);
  return db.runTransaction(async (transaction) => {
    const member = await transaction.get(membership);
    const subscription = await transaction.get(subscriptionRef);
    if (!member.exists || !subscription.exists || !canShare(subscription.data(), now)) {
      return null;
    }
    const entitlement = normalizeSubscription(subscription.data(), now, { freeTierEnabled: false });
    const expiry = membershipExpiry(subscription.data());
    if (member.data().periodEnd !== expiry.periodEnd || member.data().periodEndMillis !== expiry.periodEndMillis) {
      transaction.update(membership, expiry);
    }
    return {
      ownerId,
      plan: entitlement.billingVerified ? 'pro' : 'lifetime',
      periodEndMillis: membershipExpiry(subscription.data()).periodEndMillis,
    };
  });
}

module.exports = {
  FarmSharingError,
  acceptFarmInvitation,
  canShare,
  createFarmInvitation,
  memberRef,
  membershipExpiry,
  removeFarmMember,
  refreshFarmMembership,
  revokeFarmInvitation,
};
