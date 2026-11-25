import { afterEach, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { speakText } from './speechRecognition.ts';

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalUtterance = Object.getOwnPropertyDescriptor(globalThis, 'SpeechSynthesisUtterance');

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  else delete globalThis.window;
  if (originalUtterance) Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', originalUtterance);
  else delete globalThis.SpeechSynthesisUtterance;
  mock.restoreAll();
});

test('reports when read aloud is unsupported', () => {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  let message;
  speakText('Briefing', undefined, (error) => { message = error; });
  assert.match(message, /not supported/);
});

test('speaks the requested text and reports completion and interruption', () => {
  let utterance;
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: class { constructor(text) { this.text = text; } },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { speechSynthesis: {
      cancel() {},
      getVoices() { return []; },
      speak(value) { utterance = value; },
    } },
  });
  let finished = 0;
  let error;
  speakText('Farm briefing', () => { finished++; }, (message) => { error = message; });
  assert.equal(utterance.text, 'Farm briefing');
  utterance.onend();
  assert.equal(finished, 1);
  utterance.onerror({ error: 'interrupted' });
  assert.equal(finished, 1);
  assert.match(error, /interrupted/);
});

test('reports speech engine failures', () => {
  mock.method(console, 'error', () => {});
  Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
    configurable: true,
    value: class { constructor(text) { this.text = text; } },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { speechSynthesis: {
      cancel() {},
      getVoices() { return []; },
      speak(utterance) { utterance.onerror({ error: 'audio-busy' }); },
    } },
  });
  let message;
  speakText('Briefing', undefined, (error) => { message = error; });
  assert.match(message, /Unable to read/);
});
