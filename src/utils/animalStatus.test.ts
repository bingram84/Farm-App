import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentStatusRecord, recordStatus } from './animalStatus';

test('records status changes without inventing legacy dates and preserves previous sale amounts', () => {
  const sold = recordStatus({ status: 'Active' }, 'Sold', { date: '2026-03-20', saleAmount: 0, soldTo: 'Buyer' });
  assert.deepEqual(sold, [
    { status: 'Active', date: '' },
    { status: 'Sold', date: '2026-03-20', saleAmount: 0, soldTo: 'Buyer' },
  ]);
  const history = recordStatus({ status: 'Sold', statusHistory: sold }, 'Active', { date: '2026-04-01' });
  assert.deepEqual(history?.[1], { status: 'Sold', date: '2026-03-20', saleAmount: 0, soldTo: 'Buyer' });
  assert.deepEqual(history?.[2], { status: 'Active', date: '2026-04-01' });
});

test('corrects the current status without duplicating history and leaves unrelated edits alone', () => {
  const animal = { status: 'Sold' as const, statusHistory: [{ status: 'Sold' as const, date: '', saleAmount: 100 }] };
  assert.equal(recordStatus(animal, 'Sold'), animal.statusHistory);
  assert.deepEqual(recordStatus(animal, 'Sold', { date: '2026-05-01', saleAmount: 125 }), [
    { status: 'Sold', date: '2026-05-01', saleAmount: 125 },
  ]);
  assert.equal(currentStatusRecord({ status: 'Active', statusHistory: animal.statusHistory }), undefined);
  assert.equal(recordStatus({ status: 'Active' }, 'Active', { date: '' }), undefined);
});

test('preserves older history when the current legacy status has no matching entry', () => {
  const previous = [{ status: 'Sold' as const, date: '2026-01-01', saleAmount: 0, soldTo: 'Buyer' }];
  const animal = { status: 'Active' as const, statusHistory: previous };
  assert.equal(recordStatus(animal, 'Active', { date: '' }), previous);
  assert.deepEqual(recordStatus(animal, 'Active', { date: '2026-02-01' }), [
    ...previous, { status: 'Active', date: '2026-02-01' },
  ]);
  assert.deepEqual(recordStatus(animal, 'Quarantined', { date: '2026-03-01' }), [
    ...previous, { status: 'Active', date: '' }, { status: 'Quarantined', date: '2026-03-01' },
  ]);
});
