const assert = require('node:assert/strict');
const test = require('node:test');
const { createHash, randomUUID } = require('node:crypto');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { writeAnimals } = require('./animalWrites.cjs');
const {
  acceptFarmInvitation, createFarmInvitation, memberRef, refreshFarmMembership, removeFarmMember, revokeFarmInvitation,
} = require('./farmSharing.cjs');

test('sharing invitations bind helpers to an eligible farm and enforce the seat limit', {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const app = initializeApp({ projectId: 'demo-qk-farm-security' }, `sharing-${randomUUID()}`);
  const db = getFirestore(app);
  const ownerId = `owner-${randomUUID()}`;
  const user = {
    uid: `helper-${randomUUID()}`, email: 'helper@example.com', email_verified: true,
    firebase: { sign_in_provider: 'google.com' },
  };
  const now = new Date('2026-01-01T12:00:00Z');
  try {
    await assert.rejects(createFarmInvitation(db, ownerId, user.email, now), /requires lifetime/);
    await db.collection('subscriptions').doc(ownerId).set({
      plan: 'pro_unlimited', status: 'active', billingVerified: true, currentPeriodEnd: '2027-01-01T00:00:00Z',
    });
    const invitation = await createFarmInvitation(db, ownerId, user.email, now);
    await assert.rejects(acceptFarmInvitation(db, { ...user, email: 'other@example.com' }, invitation.token, now), /named in/);
    await assert.rejects(acceptFarmInvitation(db, { ...user, email_verified: false }, invitation.token, now), /verified/);
    await assert.rejects(acceptFarmInvitation(db, { ...user, firebase: { sign_in_provider: 'password' } }, invitation.token, now), /Google/);
    assert.deepEqual(await acceptFarmInvitation(db, user, invitation.token, now), { ownerId });
    await assert.rejects(acceptFarmInvitation(db, user, invitation.token, now), /already used/);
    const membership = memberRef(db, ownerId, user.uid);
    assert.equal((await membership.get()).data().ownerId, ownerId);
    await db.collection('subscriptions').doc(ownerId).update({
      lifetimeAccess: true, googlePlayLifetimePurchaseTokenHash: 'verified-token-hash',
    });
    assert.equal((await refreshFarmMembership(db, ownerId, user.uid, now)).plan, 'pro');
    assert.equal((await refreshFarmMembership(db, ownerId, user.uid, new Date('2028-01-01'))).plan, 'lifetime');
    await db.collection('subscriptions').doc(ownerId).update({ plan: 'basic' });
    assert.equal((await refreshFarmMembership(db, ownerId, user.uid, now)).plan, 'pro');
    await db.collection('subscriptions').doc(ownerId).update({ plan: 'pro_unlimited' });
    await assert.rejects(writeAnimals(db, ownerId, [{ id: `${ownerId}-animal` }], { now, actorId: user.uid }), /access/);
    await db.collection('features').doc('farmSharing').set({ enabled: true });
    await writeAnimals(db, ownerId, [{ id: `${ownerId}-animal` }], { now, actorId: user.uid });
    assert.equal((await db.collection('animals').doc(`${ownerId}-animal`).get()).data().ownerId, ownerId);
    await removeFarmMember(db, ownerId, user.uid);
    assert.equal((await membership.get()).exists, false);
    await assert.rejects(writeAnimals(db, ownerId, [{ id: `${ownerId}-second` }], { now, actorId: user.uid }), /access/);

    const revoked = await createFarmInvitation(db, ownerId, user.email, now);
    const revokedId = createHash('sha256').update(revoked.token).digest('hex');
    await assert.rejects(revokeFarmInvitation(db, 'another-owner', revokedId), /not found/);
    await revokeFarmInvitation(db, ownerId, revokedId);
    await assert.rejects(acceptFarmInvitation(db, user, revoked.token, now), /already used/);

    const suspended = await createFarmInvitation(db, ownerId, user.email, now);
    await db.collection('subscriptions').doc(ownerId).set({ plan: 'free', status: 'canceled' });
    await assert.rejects(acceptFarmInvitation(db, user, suspended.token, now), /eligible subscription/);
    await db.collection('subscriptions').doc(ownerId).set({
      plan: 'pro_unlimited', status: 'active', billingVerified: true, currentPeriodEnd: '2027-01-01T00:00:00Z',
    });
    await revokeFarmInvitation(db, ownerId, createHash('sha256').update(suspended.token).digest('hex'));

    for (let i = 0; i < 9; i++) {
      await createFarmInvitation(db, ownerId, `person${i}@example.com`, now);
    }
    const concurrent = await Promise.allSettled([
      createFarmInvitation(db, ownerId, 'person9@example.com', now),
      createFarmInvitation(db, ownerId, 'person10@example.com', now),
    ]);
    assert.equal(concurrent.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(concurrent.filter((result) => result.status === 'rejected').length, 1);
    const winner = concurrent.findIndex((result) => result.status === 'fulfilled');
    const last = concurrent[winner].value;
    await assert.rejects(
      acceptFarmInvitation(db, { ...user, uid: 'late', email: `person${9 + winner}@example.com` },
        last.token, new Date(now.getTime() + 8 * 86400000)),
      /expired/,
    );
  } finally {
    await deleteApp(app);
  }
});
