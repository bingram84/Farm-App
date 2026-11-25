import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { getBytes, ref, uploadString } from 'firebase/storage';

const projectId = 'demo-qk-farm-security';
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8'),
    },
    storage: {
      rules: readFileSync(new URL('../storage.rules', import.meta.url), 'utf8'),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
});

after(async () => {
  await testEnv?.cleanup();
});

test('Firestore data is scoped to the signed-in owner and known collections', async () => {
  const alice = testEnv.authenticatedContext('alice').firestore();
  const bob = testEnv.authenticatedContext('bob').firestore();
  const anonymous = testEnv.unauthenticatedContext().firestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'animals', 'owned'), { ownerId: 'alice' });
  });
  await assertFails(setDoc(doc(alice, 'animals', 'new'), { ownerId: 'alice' }));
  await assertSucceeds(setDoc(doc(alice, 'animals', 'owned'), { ownerId: 'alice', tagNumber: 'updated' }));
  await assertFails(getDoc(doc(bob, 'animals', 'owned')));
  await assertFails(setDoc(doc(alice, 'animals', 'foreign'), { ownerId: 'bob' }));
  await assertFails(setDoc(doc(alice, 'privateData', 'hidden'), { ownerId: 'alice' }));
  await assertFails(getDoc(doc(anonymous, 'animals', 'owned')));
});

test('subscription documents remain server-managed and unavailable to clients', async () => {
  const alice = testEnv.authenticatedContext('alice').firestore();
  const bob = testEnv.authenticatedContext('bob').firestore();

  await assertFails(getDoc(doc(alice, 'subscriptions', 'alice')));
  await assertFails(getDoc(doc(bob, 'subscriptions', 'alice')));
  await assertFails(getDoc(doc(alice, 'animalWriteLocks', 'alice')));
  await assertFails(setDoc(doc(alice, 'animalWriteLocks', 'alice'), { version: 0 }));
  await assertFails(setDoc(doc(alice, 'interstitialReservations', 'alice'), { count: 0 }));
  await assertFails(getDoc(doc(alice, 'googlePlayPurchaseTokens', 'purchase-token-hash')));
  await assertFails(setDoc(doc(alice, 'subscriptions', 'alice'), {
    ownerId: 'alice',
    plan: 'pro_unlimited',
    status: 'active',
    billingVerified: true,
  }));
});

test('eligible helpers can read and edit but cannot delete or access another farm', async () => {
  const helper = testEnv.authenticatedContext('helper').firestore();
  const outsider = testEnv.authenticatedContext('outsider').firestore();
  const owner = testEnv.authenticatedContext('owner').firestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'features', 'farmSharing'), { enabled: true });
    await setDoc(doc(db, 'subscriptions', 'owner'), {
      plan: 'pro_unlimited', status: 'active', billingVerified: true,
      currentPeriodEnd: '2099-01-01T00:00:00Z',
    });
    await setDoc(doc(db, 'farmMembers', 'owner', 'members', 'helper'), {
      periodEnd: '2099-01-01T00:00:00Z', periodEndMillis: Date.parse('2099-01-01T00:00:00Z'),
    });
    await setDoc(doc(db, 'animals', 'owned'), { ownerId: 'owner', tagNumber: 'A' });
    await setDoc(doc(db, 'animals', 'other'), { ownerId: 'other', tagNumber: 'B' });
  });
  await assertSucceeds(getDoc(doc(helper, 'animals', 'owned')));
  await assertSucceeds(getDocs(query(collection(helper, 'animals'), where('ownerId', '==', 'owner'))));
  await assertFails(getDoc(doc(outsider, 'animals', 'owned')));
  await assertFails(getDoc(doc(helper, 'animals', 'other')));
  await assertSucceeds(setDoc(doc(helper, 'animals', 'owned'), { ownerId: 'owner', tagNumber: 'edited' }));
  await assertFails(deleteDoc(doc(helper, 'animals', 'owned')));
  await assertSucceeds(setDoc(doc(helper, 'fieldNotes', 'new'), { ownerId: 'owner', text: 'note' }));
  await assertFails(setDoc(doc(helper, 'fieldNotes', 'new'), { ownerId: 'helper', text: 'transferred' }));
  await assertFails(setDoc(doc(helper, 'features', 'farmSharing'), { enabled: true }));
  await assertSucceeds(deleteDoc(doc(owner, 'animals', 'owned')));

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'subscriptions', 'owner'), {
      plan: 'pro_unlimited', status: 'active', billingVerified: true,
      currentPeriodEnd: '2000-01-01T00:00:00Z',
    });
    await setDoc(doc(db, 'farmMembers', 'owner', 'members', 'helper'), {
      periodEnd: '2000-01-01T00:00:00Z', periodEndMillis: Date.parse('2000-01-01T00:00:00Z'),
    });
  });
  await assertFails(getDoc(doc(helper, 'fieldNotes', 'new')));
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'subscriptions', 'owner'), {
      lifetimeAccess: true, googlePlayLifetimePurchaseTokenHash: 'verified',
    });
  });
  await assertSucceeds(getDoc(doc(helper, 'fieldNotes', 'new')));
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await deleteDoc(doc(context.firestore(), 'farmMembers', 'owner', 'members', 'helper'));
  });
  await assertFails(getDoc(doc(helper, 'fieldNotes', 'new')));
});

test('Firebase Storage paths are restricted to the matching user', async () => {
  const alice = testEnv.authenticatedContext('alice').storage();
  const bob = testEnv.authenticatedContext('bob').storage();

  await assertSucceeds(uploadString(ref(alice, 'users/alice/backups/farm.json'), '{}'));
  await assertFails(getBytes(ref(bob, 'users/alice/backups/farm.json')));
  await assertFails(uploadString(ref(alice, 'users/bob/backups/farm.json'), '{}'));
  await assertFails(uploadString(ref(alice, 'public/farm.json'), '{}'));
});
