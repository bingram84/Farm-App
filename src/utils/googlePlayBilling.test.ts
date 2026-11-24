import assert from 'node:assert/strict';
import test from 'node:test';
import { getReplacementMode } from './googlePlayBilling';

test('upgrades immediately and defers downgrades and same-tier billing changes', () => {
  assert.equal(getReplacementMode('basic', 'basic_qr'), 'immediate');
  assert.equal(getReplacementMode('basic_qr', 'pro_unlimited_yearly'), 'immediate');
  assert.equal(getReplacementMode('pro_unlimited', 'basic_qr'), 'deferred');
  assert.equal(getReplacementMode('pro_unlimited', 'pro_unlimited_yearly'), 'deferred');
  assert.equal(getReplacementMode('pro_unlimited_yearly', 'pro_unlimited'), 'deferred');
  assert.throws(() => getReplacementMode('basic', 'basic'));
});
