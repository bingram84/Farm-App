const assert = require('node:assert/strict');
const test = require('node:test');
const { randomUUID } = require('node:crypto');
const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { writeAnimals } = require('./animalWrites.cjs');
const { reserveInterstitial } = require('./adReservations.cjs');

test('Firestore transactions enforce the animal and ad caps across concurrent clients', {
  skip: !process.env.FIRESTORE_EMULATOR_HOST,
}, async () => {
  const app = initializeApp({ projectId: 'demo-qk-farm-security' }, `limits-${randomUUID()}`);
  const db = getFirestore(app);
  const uid = `test-${randomUUID()}`;
  const free = { plan: 'free', status: 'canceled', billingVerified: false };
  const now = new Date('2026-01-01T12:00:00Z');
  try {
    const batch = db.batch();
    batch.set(db.collection('subscriptions').doc(uid), free);
    for (let i = 0; i < 19; i++) {
      batch.set(db.collection('animals').doc(`${uid}-${i}`), { ownerId: uid });
    }
    await batch.commit();
    const writes = await Promise.allSettled([
      writeAnimals(db, uid, [{ id: `${uid}-new-a`, tagNumber: 'A' }], { now }),
      writeAnimals(db, uid, [{ id: `${uid}-new-b`, tagNumber: 'B' }], { now }),
    ]);
    assert.equal(writes.filter((result) => result.status === 'fulfilled').length, 1);
    const animals = await db.collection('animals').where('ownerId', '==', uid).get();
    assert.equal(animals.size, 20);
    await writeAnimals(db, uid, [{ id: `${uid}-restored`, tagNumber: 'restored' }], { restore: true, now });
    await assert.rejects(writeAnimals(db, uid, [{ id: `${uid}-over`, tagNumber: 'over' }], { now }), /20 animals/);
    const restored = await db.collection('animals').doc(`${uid}-restored`).get();
    assert.equal(restored.data().ownerId, uid);
    const activity = await db.collection('activityLog').where('ownerId', '==', uid).get();
    assert.equal(activity.size, 1);

    const reservations = await Promise.all(Array.from({ length: 4 }, () => reserveInterstitial(db, uid, now)));
    assert.equal(reservations.filter((result) => result.allowed).length, 4);
    assert.equal((await reserveInterstitial(db, uid, now)).allowed, false);
  } finally {
    await deleteApp(app);
  }
});
