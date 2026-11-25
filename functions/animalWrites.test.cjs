const assert = require('node:assert/strict');
const test = require('node:test');
const { writeAnimals } = require('./animalWrites.cjs');

function fakeDatabase() {
  const values = new Map();
  let tail = Promise.resolve();
  const db = {
    values,
    collection(name) {
      return {
        doc: (id) => ({ key: `${name}/${id}` }),
        where: (_field, _op, owner) => ({
          limit: (limit) => ({ owner, limit }),
        }),
      };
    },
    runTransaction(callback) {
      const task = tail.then(async () => {
        const writes = [];
        const result = await callback({
          get: async (ref) => {
            if ('owner' in ref) {
              const matches = [...values.entries()].filter(([key, data]) =>
                key.startsWith('animals/') && data.ownerId === ref.owner);
              return { size: Math.min(matches.length, ref.limit) };
            }
            return { exists: values.has(ref.key), data: () => values.get(ref.key) };
          },
          set: (ref, data, options) => writes.push([ref, data, options]),
        });
        for (const [ref, data, options] of writes) {
          values.set(ref.key, options?.merge ? { ...values.get(ref.key), ...data } : data);
        }
        return result;
      });
      tail = task.catch(() => {});
      return task;
    },
  };
  return db;
}

const free = { plan: 'free', status: 'canceled', billingVerified: false };
const now = new Date('2026-01-01T00:00:00.000Z');
const animal = (id) => ({ id, tagNumber: id });

test('concurrent free additions cannot exceed 20 per account', async () => {
  const db = fakeDatabase();
  db.values.set('subscriptions/alice', free);
  db.values.set('subscriptions/bob', free);
  for (let i = 0; i < 19; i++) db.values.set(`animals/old-${i}`, { ownerId: 'alice' });
  const results = await Promise.allSettled([
    writeAnimals(db, 'alice', [animal('new-a')], { now }),
    writeAnimals(db, 'alice', [animal('new-b')], { now }),
    writeAnimals(db, 'bob', [animal('bob-animal')], { now }),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 2);
  assert.equal(results.filter((result) => result.status === 'rejected').length, 1);
  assert.equal([...db.values.entries()].filter(([key, data]) =>
    key.startsWith('animals/') && data.ownerId === 'alice').length, 20);
});

test('restores may exceed the cap, but subsequent ordinary additions are blocked', async () => {
  const db = fakeDatabase();
  db.values.set('subscriptions/alice', free);
  await writeAnimals(db, 'alice', Array.from({ length: 25 }, (_, i) => animal(`animal-${i}`)), { restore: true, now });
  await assert.rejects(writeAnimals(db, 'alice', [animal('new')], { now }), /20 animals/);
  assert.equal(db.values.get('animals/animal-24').ownerId, 'alice');
});

test('rejects foreign IDs, preserves existing records and accepts idempotent retries', async () => {
  const db = fakeDatabase();
  db.values.set('subscriptions/alice', free);
  db.values.set('animals/foreign', { ownerId: 'bob', tagNumber: 'original' });
  await assert.rejects(writeAnimals(db, 'alice', [animal('foreign')], { restore: true, now }), /another account/);
  await writeAnimals(db, 'alice', [animal('own')], { now, actorName: 'Farm operator' });
  await writeAnimals(db, 'alice', [{ ...animal('own'), tagNumber: 'changed' }], { now });
  assert.equal(db.values.get('animals/own').tagNumber, 'own');
  assert.equal(db.values.get('animals/foreign').tagNumber, 'original');
  const activities = [...db.values.entries()].filter(([key]) => key.startsWith('activityLog/'));
  assert.equal(activities.length, 1);
  assert.equal(activities[0][1].actorName, 'Farm operator');
});

test('uses verified plan limits and rejects unavailable subscription state', async () => {
  const db = fakeDatabase();
  await assert.rejects(writeAnimals(db, 'alice', [animal('a')], { now }), /unavailable/);
  db.values.set('subscriptions/alice', {
    plan: 'basic', status: 'active', billingVerified: true, currentPeriodEnd: '2027-01-01T00:00:00Z',
  });
  for (let i = 0; i < 99; i++) db.values.set(`animals/a-${i}`, { ownerId: 'alice' });
  await assert.rejects(writeAnimals(db, 'alice', [animal('a'), animal('b')], { now }), /100 animals/);
  await writeAnimals(db, 'alice', [animal('a')], { now });
});

test('preserves active trial limits until the free-tier rollout is enabled', async () => {
  const db = fakeDatabase();
  db.values.set('subscriptions/alice', {
    plan: 'trial', status: 'trialing', trialStartDate: '2026-01-01T00:00:00Z',
    trialEndDate: '2026-01-15T00:00:00Z',
  });
  for (let i = 0; i < 20; i++) db.values.set(`animals/old-${i}`, { ownerId: 'alice' });
  await writeAnimals(db, 'alice', [animal('legacy')], { now, freeTierEnabled: false });
  await assert.rejects(writeAnimals(db, 'alice', [animal('new')], { now, freeTierEnabled: true }), /20 animals/);
});
