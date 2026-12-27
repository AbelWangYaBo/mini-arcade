// Shared browser speech-synthesis helper for poem read-aloud.
export function speechSupported() {
  return Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function');
}

export function cancelSpeech() {
  window.speechSynthesis?.cancel?.();
}

// Returns 'unsupported' | 'stopped' | 'started'.
export function toggleSpeech(text, { lang = 'zh-CN', rate = 0.86 } = {}) {
  const synth = window.speechSynthesis;
  const Utterance = window.SpeechSynthesisUtterance;
  if (!synth || typeof Utterance !== 'function') return 'unsupported';
  if (synth.speaking || synth.pending) {
    synth.cancel();
    return 'stopped';
  }
  const utterance = new Utterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  const voices = synth.getVoices?.() || [];
  const zhVoice = voices.find((voice) => /^zh(-|_)?(CN|Hans)/i.test(voice.lang)) || voices.find((voice) => /^zh/i.test(voice.lang));
  if (zhVoice) utterance.voice = zhVoice;
  synth.cancel();
  synth.speak(utterance);
  return 'started';
}
