import assert from 'node:assert/strict';
import test from 'node:test';
import { showWebPrivacyChoices, startWebAdSense, webAdSenseMode } from './webAdSense';

function setup() {
  const callbacks: Array<(() => void) | { CONSENT_API_READY?: () => void; CONSENT_DATA_READY?: () => void }> = [];
  const listeners = new Map<string, () => void>();
  const script = {
    dataset: {} as Record<string, string>,
    addEventListener: (name: string, callback: () => void) => listeners.set(name, callback),
    removeEventListener: (name: string, callback: () => void) => {
      if (listeners.get(name) === callback) listeners.delete(name);
    },
    async: false,
    crossOrigin: '',
    src: ''
  };
  let inserted = false;
  const ads: object[] = [];
  const fakeWindow = { googlefc: { callbackQueue: callbacks }, adsbygoogle: ads };
  const fakeDocument = {
    querySelector: () => inserted ? script : null,
    createElement: () => script,
    head: { appendChild: () => { inserted = true; } }
  };
  Object.defineProperty(globalThis, 'window', { value: fakeWindow, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: fakeDocument, configurable: true });
  return { callbacks, listeners, script, ads, fakeWindow, slot: { dataset: {} } as HTMLElement };
}

test('web ads require the explicit flag, approved hostname and web platform', () => {
  assert.equal(webAdSenseMode('web', 'live', 'gen-lang-client-0588394786.web.app'), 'live');
  assert.equal(webAdSenseMode('web', 'privacy-test', 'gen-lang-client-0588394786.web.app'), 'privacy-test');
  assert.equal(webAdSenseMode('web', undefined, 'gen-lang-client-0588394786.web.app'), 'off');
  assert.equal(webAdSenseMode('android', 'live', 'gen-lang-client-0588394786.web.app'), 'off');
  assert.equal(webAdSenseMode('web', 'live', 'localhost'), 'off');
});

test('an ad is requested once only after the script and consent data are ready', () => {
  const { callbacks, listeners, ads, slot } = setup();
  let privacyReady = 0;
  const errors: unknown[] = [];
  const stop = startWebAdSense(slot, true, () => privacyReady++, (error) => errors.push(error));
  const api = callbacks[0];
  const consent = callbacks[1];
  assert.equal(typeof api, 'object');
  assert.equal(typeof consent, 'object');
  if (typeof api !== 'object' || typeof consent !== 'object') throw new Error('Missing consent callbacks');
  api.CONSENT_API_READY?.();
  consent.CONSENT_DATA_READY?.();
  assert.equal(privacyReady, 1);
  assert.equal(ads.length, 0);
  listeners.get('load')?.();
  listeners.get('load')?.();
  consent.CONSENT_DATA_READY?.();
  assert.equal(ads.length, 1);
  assert.deepEqual(errors, []);
  stop();
});

test('unmounted slots do not request ads and script failures are reported', () => {
  const { callbacks, listeners, ads, slot } = setup();
  const errors: unknown[] = [];
  const stop = startWebAdSense(slot, true, () => {}, (error) => errors.push(error));
  listeners.get('error')?.();
  assert.equal(errors.length, 1);
  stop();
  const consent = callbacks[1];
  if (typeof consent !== 'object') throw new Error('Missing consent callback');
  consent.CONSENT_DATA_READY?.();
  listeners.get('load')?.();
  assert.equal(ads.length, 0);
});

test('a remounted session does not request a second ad for the same slot', () => {
  const { callbacks, listeners, ads, slot } = setup();
  const stop = startWebAdSense(slot, true, () => {}, () => {});
  listeners.get('load')?.();
  const firstConsent = callbacks[1];
  if (typeof firstConsent !== 'object') throw new Error('Missing consent callback');
  firstConsent.CONSENT_DATA_READY?.();
  stop();
  startWebAdSense(slot, true, () => {}, () => {});
  const secondConsent = callbacks[3];
  if (typeof secondConsent !== 'object') throw new Error('Missing consent callback');
  secondConsent.CONSENT_DATA_READY?.();
  assert.equal(ads.length, 1);
});

test('privacy-test mode initializes messaging without requesting a banner', () => {
  const { callbacks, listeners, ads, slot } = setup();
  let privacyReady = 0;
  startWebAdSense(slot, false, () => privacyReady++, () => {});
  const api = callbacks[0];
  const consent = callbacks[1];
  if (typeof api !== 'object' || typeof consent !== 'object') throw new Error('Missing consent callbacks');
  listeners.get('load')?.();
  api.CONSENT_API_READY?.();
  consent.CONSENT_DATA_READY?.();
  assert.equal(privacyReady, 1);
  assert.equal(ads.length, 0);
});

test('privacy revocation is queued and unavailable privacy controls fail explicitly', () => {
  const { callbacks, fakeWindow } = setup();
  assert.throws(() => showWebPrivacyChoices(), /not available/);
  let shown = 0;
  Object.assign(fakeWindow.googlefc, { showRevocationMessage: () => shown++ });
  showWebPrivacyChoices();
  const callback = callbacks[0];
  assert.equal(typeof callback, 'function');
  if (typeof callback === 'function') callback();
  assert.equal(shown, 1);
});
