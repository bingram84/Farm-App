import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speciesLabel } from './speciesLabel';

test('displays familiar names without changing stored species values', () => {
  assert.equal(speciesLabel('Equine'), 'Horses');
  assert.equal(speciesLabel('Swine'), 'Pigs');
  assert.equal(speciesLabel('Cattle'), 'Cattle');
  assert.equal(speciesLabel('All'), 'All');
});
