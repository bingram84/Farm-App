import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combineQueuedMutation, farmCacheKey, legacyQueuedMutationAction, mutationBelongsToFarm, overlayPendingRecords } from './farmScope';

test('shared farm caches are isolated by both viewer and owner while preserving existing owner keys', () => {
  assert.equal(farmCacheKey('animals', 'alice', 'alice'), 'animals__alice');
  assert.notEqual(farmCacheKey('animals', 'alice', 'bob'), farmCacheKey('animals', 'alice', 'carol'));
  assert.notEqual(farmCacheKey('animals', 'alice', 'bob'), farmCacheKey('animals', 'bob', 'bob'));
});

test('queued mutations stay with their original farm and signed-in actor', () => {
  const shared = { ownerId: 'alice', actorId: 'bob' };
  assert.equal(mutationBelongsToFarm(shared, 'alice', 'bob'), true);
  assert.equal(mutationBelongsToFarm(shared, 'alice', 'carol'), false);
  assert.equal(mutationBelongsToFarm(shared, 'bob', 'bob'), false);
  assert.equal(mutationBelongsToFarm({ ownerId: 'alice' }, 'alice', 'alice'), true);
  assert.equal(mutationBelongsToFarm({ ownerId: 'alice' }, 'alice', 'bob'), false);
});

test('migrates only legacy owner settings and obsolete owner subscription writes', () => {
  const oldSubscription = { ownerId: 'alice', collectionName: 'subscriptions', docId: 'alice', type: 'set' as const };
  assert.deepEqual(legacyQueuedMutationAction(oldSubscription), { discard: true, docId: 'alice' });
  assert.deepEqual(legacyQueuedMutationAction({ ...oldSubscription, docId: 'bob' }), { discard: false, docId: 'bob' });
  assert.equal(legacyQueuedMutationAction({ ...oldSubscription, actorId: 'bob' }).discard, false);
  assert.equal(legacyQueuedMutationAction({ ...oldSubscription, type: 'delete' }).discard, false);
  const icon = { ownerId: 'alice', collectionName: 'farmSettings', docId: 'icon', type: 'set' as const };
  assert.deepEqual(legacyQueuedMutationAction(icon), { discard: false, docId: 'alice__icon' });
  assert.equal(legacyQueuedMutationAction({ ...icon, docId: 'general' }).docId, 'alice__general');
  assert.equal(legacyQueuedMutationAction({ ...icon, actorId: 'bob' }).docId, 'icon');
  assert.equal(legacyQueuedMutationAction({ ...icon, docId: 'alice__icon' }).docId, 'alice__icon');
  assert.equal(legacyQueuedMutationAction({ ...icon, type: 'delete' }).docId, 'icon');
});

test('offline edits preserve pending creates and earlier edits', () => {
  type Change = { type: 'set' | 'update' | 'delete'; data?: Record<string, unknown> };
  const create = { type: 'set' as const, data: { name: 'Lamb', note: 'First' } };
  const edit = { type: 'update' as const, data: { note: 'Second' } };
  assert.deepEqual(combineQueuedMutation<Change>(create, edit), {
    type: 'set', data: { name: 'Lamb', note: 'Second' },
  });

  assert.deepEqual(combineQueuedMutation(
    { type: 'update', data: { name: 'Lamb' } },
    { type: 'update', data: { note: 'Second' } },
  ), { type: 'update', data: { name: 'Lamb', note: 'Second' } });
  assert.deepEqual(combineQueuedMutation<Change>(create, { type: 'delete' }), { type: 'delete' });
});

test('cached snapshots do not erase pending creates, edits, or deletes', () => {
  const server = [{ id: 'one', note: 'old' }, { id: 'two', note: 'remove' }];
  const previous = [...server, { id: 'three', note: 'cached' }];
  const pending = [
    { docId: 'one', type: 'update' as const, data: { note: 'new' } },
    { docId: 'two', type: 'delete' as const },
    { docId: 'three', type: 'update' as const, data: { note: 'offline' } },
    { docId: 'four', type: 'set' as const, data: { note: 'created' } },
  ];
  assert.deepEqual(overlayPendingRecords(server, previous, pending), [
    { id: 'one', note: 'new' },
    { id: 'three', note: 'offline' },
    { id: 'four', note: 'created' },
  ]);
});
