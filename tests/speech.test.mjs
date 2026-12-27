import test from 'node:test';
import assert from 'node:assert/strict';
import { speechSupported, cancelSpeech, toggleSpeech } from '../src/lib/speech.js';

function installSpeech({ speaking = false, pending = false } = {}) {
  const calls = { speak: [], cancel: 0 };
  class FakeUtterance {
    constructor(text) {
      this.text = text;
    }
  }
  const synth = {
    speaking,
    pending,
    getVoices: () => [{ lang: 'en-US' }, { lang: 'zh-CN', name: 'zh' }],
    speak: (utterance) => calls.speak.push(utterance),
    cancel: () => {
      calls.cancel += 1;
    },
  };
  globalThis.window = { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance };
  return { calls, synth };
}

test('speech helper reports support, speaks with zh-CN voice and stops on second call', () => {
  const { calls, synth } = installSpeech();
  assert.equal(speechSupported(), true);
  assert.equal(toggleSpeech('《静夜思》，李白。床前明月光，疑是地上霜。'), 'started');
  assert.equal(calls.speak.length, 1);
  assert.equal(calls.speak[0].lang, 'zh-CN');
  assert.equal(calls.speak[0].rate, 0.86);
  assert.equal(calls.speak[0].voice.name, 'zh');
  assert.equal(calls.cancel, 1);
  synth.speaking = true;
  assert.equal(toggleSpeech('again'), 'stopped');
  assert.equal(calls.speak.length, 1);
  assert.equal(calls.cancel, 2);
});

test('speech helper handles pending, cancel and unsupported environments', () => {
  const { synth } = installSpeech({ pending: true });
  assert.equal(toggleSpeech('x'), 'stopped');
  synth.pending = false;
  cancelSpeech();
  assert.equal(synth.speaking, false);
  globalThis.window = { speechSynthesis: { getVoices: () => [] } };
  assert.equal(speechSupported(), false);
  assert.equal(toggleSpeech('x'), 'unsupported');
  delete globalThis.window;
});
