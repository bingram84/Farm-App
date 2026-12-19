import assert from 'node:assert/strict';
import test from 'node:test';
import { authDomainFor } from './authDomain';

test('branded sign-in is opt-in and limited to the branded website and Android', () => {
  const original = 'project.firebaseapp.com';
  assert.equal(authDomainFor('web', 'qklabs.us', false, original), original);
  assert.equal(authDomainFor('android', 'localhost', false, original), original);
  assert.equal(authDomainFor('web', 'qklabs.us', true, original), 'qklabs.us');
  assert.equal(authDomainFor('android', 'localhost', true, original), 'qklabs.us');
  assert.equal(authDomainFor('web', 'localhost', true, original), original);
  assert.equal(authDomainFor('web', 'project.web.app', true, original), original);
  assert.equal(authDomainFor('ios', 'localhost', true, original), original);
});
