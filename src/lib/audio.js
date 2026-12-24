const SOUND_PATTERNS = {
  click: [{ freq: 420, dur: 0.04, type: 'sine', gain: 0.035 }],
  select: [{ freq: 620, dur: 0.05, type: 'sine', gain: 0.03 }],
  merge: [
    { freq: 440, dur: 0.09, type: 'triangle', gain: 0.06 },
    { freq: 660, dur: 0.13, type: 'triangle', gain: 0.05, delay: 0.06 },
  ],
  pop: [{ freq: 520, dur: 0.09, type: 'sine', gain: 0.055, slide: 240 }],
  tick: [{ freq: 900, dur: 0.035, type: 'sine', gain: 0.022 }],
  whoosh: [{ freq: 300, dur: 0.12, type: 'sine', gain: 0.025, slide: 360 }],
  sparkle: [
    { freq: 880, dur: 0.06, type: 'sine', gain: 0.035 },
    { freq: 1320, dur: 0.09, type: 'sine', gain: 0.028, delay: 0.045 },
  ],
  chain: [
    { freq: 660, dur: 0.08, type: 'triangle', gain: 0.055 },
    { freq: 880, dur: 0.12, type: 'triangle', gain: 0.045, delay: 0.05 },
  ],
  shoot: [{ freq: 230, dur: 0.035, type: 'triangle', gain: 0.022 }],
  hit: [{ freq: 150, dur: 0.055, type: 'square', gain: 0.025 }],
  hurt: [{ freq: 120, dur: 0.16, type: 'sawtooth', gain: 0.045, slide: -60 }],
  win: [
    { freq: 523, dur: 0.13, type: 'triangle', gain: 0.06 },
    { freq: 659, dur: 0.13, type: 'triangle', gain: 0.055, delay: 0.1 },
    { freq: 784, dur: 0.22, type: 'triangle', gain: 0.055, delay: 0.2 },
  ],
  fail: [
    { freq: 240, dur: 0.16, type: 'sine', gain: 0.05 },
    { freq: 170, dur: 0.24, type: 'sine', gain: 0.04, delay: 0.13 },
  ],
};

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function play(name) {
    const pattern = SOUND_PATTERNS[name];
    if (!pattern) return;
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    for (const note of pattern) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const start = now + (note.delay || 0);
      osc.type = note.type || 'sine';
      osc.frequency.setValueAtTime(note.freq, start);
      if (note.slide) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(50, note.freq + note.slide), start + note.dur);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.gain || 0.04, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + note.dur + 0.03);
    }
  }

  return {
    play,
    setMuted(value) {
      muted = Boolean(value);
      if (muted && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    },
    isMuted: () => muted,
    dispose() {
      if (ctx) ctx.close().catch(() => {});
      ctx = null;
    },
  };
}
