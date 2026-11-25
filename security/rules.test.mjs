import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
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

test('Firebase Storage paths are restricted to the matching user', async () => {
  const alice = testEnv.authenticatedContext('alice').storage();
  const bob = testEnv.authenticatedContext('bob').storage();

  await assertSucceeds(uploadString(ref(alice, 'users/alice/backups/farm.json'), '{}'));
  await assertFails(getBytes(ref(bob, 'users/alice/backups/farm.json')));
  await assertFails(uploadString(ref(alice, 'users/bob/backups/farm.json'), '{}'));
  await assertFails(uploadString(ref(alice, 'public/farm.json'), '{}'));
});
