const { normalizeSubscription } = require('./subscription.cjs');
const { createHash } = require('node:crypto');
const { canShare, memberRef } = require('./farmSharing.cjs');

class AnimalWriteError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function validateAnimal(animal) {
  if (!animal || typeof animal !== 'object' || Array.isArray(animal) ||
      typeof animal.id !== 'string' || !animal.id || animal.id.includes('/') ||
      animal.id === '.' || animal.id === '..' || /^__.*__$/.test(animal.id) ||
      Buffer.byteLength(animal.id, 'utf8') > 1500) {
    throw new AnimalWriteError('Invalid animal record');
  }
}

function animalLimit(subscription) {
  if (subscription.lifetimeAccess || subscription.plan === 'trial') return Infinity;
  if (subscription.billingVerified) {
    return subscription.plan === 'basic' || subscription.plan === 'basic_qr' ? 100 : Infinity;
  }
  return 20;
}

async function writeAnimals(db, uid, animals, {
  restore = false, merge = false, now = new Date(), freeTierEnabled = true, actorName = 'Farm user', actorId = uid,
} = {}) {
  if (!uid) throw new AnimalWriteError('Authentication required', 401);
  if (!Array.isArray(animals) || animals.length === 0 || animals.length > 100) {
    throw new AnimalWriteError('Provide between 1 and 100 animal records');
  }
  animals.forEach(validateAnimal);
  if (new Set(animals.map((animal) => animal.id)).size !== animals.length) {
    throw new AnimalWriteError('Animal IDs must be unique');
  }

  const lockRef = db.collection('animalWriteLocks').doc(uid);
  const subscriptionRef = db.collection('subscriptions').doc(uid);
  const refs = animals.map((animal) => db.collection('animals').doc(animal.id));
  const activityActor = typeof actorName === 'string' && actorName.trim()
    ? actorName.trim().slice(0, 128)
    : 'Farm user';
  return db.runTransaction(async (transaction) => {
    const lock = await transaction.get(lockRef);
    const subscriptionSnapshot = await transaction.get(subscriptionRef);
    const membership = actorId !== uid ? await transaction.get(memberRef(db, uid, actorId)) : null;
    const sharingFeature = actorId !== uid ? await transaction.get(db.collection('features').doc('farmSharing')) : null;
    const snapshots = await Promise.all(refs.map((ref) => transaction.get(ref)));
    if (actorId !== uid &&
        (!sharingFeature.exists || sharingFeature.data().enabled !== true ||
         !membership.exists || !subscriptionSnapshot.exists || !canShare(subscriptionSnapshot.data(), now))) {
      throw new AnimalWriteError('You do not have access to this farm.', 403);
    }
    if (!restore && !subscriptionSnapshot.exists) {
      throw new AnimalWriteError('Subscription status is unavailable. Reconnect and try again.', 503);
    }

    for (const snapshot of snapshots) {
      if (snapshot.exists && snapshot.data().ownerId !== uid) {
        throw new AnimalWriteError('An animal ID belongs to another account', 409);
      }
    }
    const newCount = snapshots.filter((snapshot) => !snapshot.exists).length;
    if (!restore && newCount) {
      const subscription = normalizeSubscription(subscriptionSnapshot.data() || {}, now, { freeTierEnabled });
      const limit = animalLimit(subscription);
      if (Number.isFinite(limit)) {
        const existing = await transaction.get(db.collection('animals').where('ownerId', '==', uid).limit(limit));
        if (existing.size + newCount > limit) {
          throw new AnimalWriteError(`Your plan allows up to ${limit} animals. Upgrade or remove animals before adding more.`, 409);
        }
      }
    }

    const version = lock.exists ? lock.data().version : 0;
    if (!Number.isSafeInteger(version) || version < 0) throw new Error('Invalid animal write lock');
    transaction.set(lockRef, { version: version + 1 });
    animals.forEach((animal, index) => {
      if (!restore && snapshots[index].exists) return;
      const data = { ...animal, ownerId: uid, syncedAt: now.toISOString() };
      transaction.set(refs[index], data, { merge: restore && merge });
      if (!restore) {
        const activityId = createHash('sha256').update(`${uid}\0${animal.id}`).digest('hex');
        transaction.set(db.collection('activityLog').doc(`animal-create-${activityId}`), {
          action: 'set',
          collectionName: 'animals',
          docId: animal.id,
          actorName: activityActor,
          timestamp: now.toISOString(),
          ownerId: uid,
          actorId,
        });
      }
    });
    return { added: newCount };
  });
}

module.exports = { AnimalWriteError, writeAnimals };
