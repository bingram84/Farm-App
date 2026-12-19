import assert from 'node:assert/strict';
import test from 'node:test';
import { interstitialDue, reserveWithinDeadline } from './interstitialTransition';

test('requires a ready ad, three transitions, a three-minute gap and a fresh load', () => {
  const state = { ready: true, actions: 3, loadedAt: 1_000, lastShown: 0, now: 2_000 };
  assert.equal(interstitialDue(state), true);
  assert.equal(interstitialDue({ ...state, ready: false }), false);
  assert.equal(interstitialDue({ ...state, actions: 2 }), false);
  assert.equal(interstitialDue({ ...state, lastShown: 1_000, now: 180_999 }), false);
  assert.equal(interstitialDue({ ...state, lastShown: 1_000, now: 181_000 }), true);
  assert.equal(interstitialDue({ ...state, now: 1_000 + 55 * 60_000 }), false);
});

test('returns a timely reservation and reports service errors', async () => {
  const errors: unknown[] = [];
  assert.equal(await reserveWithinDeadline(async () => true, new AbortController(), (error) => errors.push(error)), true);
  assert.equal(await reserveWithinDeadline(async () => { throw new Error('offline'); }, new AbortController(), (error) => errors.push(error)), false);
  assert.equal(errors.length, 1);
});

test('aborts a slow reservation and does not accept a later result', async () => {
  let finish: (value: boolean) => void = () => {};
  const controller = new AbortController();
  const request = reserveWithinDeadline(
    () => new Promise<boolean>((resolve) => { finish = resolve; }),
    controller,
    () => assert.fail('timeout should not be reported as a service failure'),
    10
  );
  assert.equal(await request, false);
  assert.equal(controller.signal.aborted, true);
  finish(true);
});
