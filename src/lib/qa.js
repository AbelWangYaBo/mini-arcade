/**
 * QA-only helpers for automated playtests.
 * `?qa=1&speed=10` accelerates non-countdown game progression for QA; it never
 * changes scoring, targets, countdown clocks or the player-facing default experience.
 */
export function parseQaGameSpeed(search = '') {
  const params = new URLSearchParams(search);
  if (params.get('qa') !== '1') return 1;
  const raw = params.get('speed');
  if (raw === null || raw.trim() === '') return 10;
  const value = Number(raw);
  if (!Number.isFinite(value)) return 10;
  return Math.min(100, Math.max(1, Math.round(value)));
}

export function getQaGameSpeed() {
  if (typeof window === 'undefined') return 1;
  return parseQaGameSpeed(window.location.search);
}

export function parseQaSeed(search = '') {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  if (raw === null) return null;
  const seed = raw.trim();
  return seed ? seed : null;
}

export function hashQaSeed(seed) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const nativeRandom = Math.random;
let qaSeed = null;

/** `?seed=anything` makes random game levels reproducible for QA and replay. */
export function installQaSeed() {
  if (typeof window === 'undefined') return null;
  const seed = parseQaSeed(window.location.search);
  if (!seed) return null;
  qaSeed = seed;
  Math.random = mulberry32(hashQaSeed(seed));
  window.__arcadeQA = { ...(window.__arcadeQA || {}), seed };
  return seed;
}

/**
 * Per-route seed. Daily challenges set a deterministic seed for one game
 * without changing the URL query used by QA; normal routes restore the base
 * random (or the `?seed=` QA seed when present).
 */
export function setGameRandomSeed(seed) {
  if (typeof window === 'undefined') return null;
  if (seed) {
    Math.random = mulberry32(hashQaSeed(String(seed)));
    window.__arcadeQA = { ...(window.__arcadeQA || {}), gameSeed: String(seed) };
    return String(seed);
  }
  Math.random = qaSeed ? mulberry32(hashQaSeed(qaSeed)) : nativeRandom;
  if (window.__arcadeQA) {
    const next = { ...window.__arcadeQA };
    delete next.gameSeed;
    window.__arcadeQA = next;
  }
  return null;
}

export function isQaMode(search = '') {
  return new URLSearchParams(search).get('qa') === '1';
}
