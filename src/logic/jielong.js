// 成语接龙：每棒给出一个当前成语，4 选 1 选出以末字开头的下一个成语；6 棒 / 60 秒。
import { BASE_PINYIN, GENERATED_IDIOMS } from './idiom-data.js';

export const JIELONG_ROUNDS = 6;
export const JIELONG_SECONDS = 60;
export const JIELONG_OPTIONS = 4;

const WORDS = [...new Set([...Object.keys(BASE_PINYIN), ...GENERATED_IDIOMS.map((item) => item.word)])].filter(
  (word) => [...word].length === 4,
);
const HEAD_INDEX = new Map();
for (const word of WORDS) {
  const head = [...word][0];
  if (!HEAD_INDEX.has(head)) HEAD_INDEX.set(head, []);
  HEAD_INDEX.get(head).push(word);
}

function tailOf(word) {
  return [...word].at(-1);
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickN(list, count, rng) {
  const pool = [...list];
  const picked = [];
  while (picked.length < count && pool.length) {
    const index = Math.floor(rng() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

export function jielongCandidates(word) {
  return [...(HEAD_INDEX.get(tailOf(word)) || [])];
}

export function buildJielongStep(word, rng = Math.random, usedWords) {
  const tail = tailOf(word);
  const used = usedWords instanceof Set ? usedWords : new Set(usedWords || []);
  const candidates = jielongCandidates(word);
  if (!candidates.length) return null;
  let pool = candidates.filter((candidate) => !used.has(candidate));
  if (!pool.length) pool = candidates;
  const answer = pool[Math.floor(rng() * pool.length)];
  const decoys = WORDS.filter(
    (candidate) => candidate !== answer && candidate !== word && [...candidate][0] !== tail && !used.has(candidate),
  );
  const picked = pickN(decoys, JIELONG_OPTIONS - 1, rng);
  return {
    word,
    tail,
    answer,
    options: shuffle([answer, ...picked], rng),
  };
}

export function buildJielongGame(rng = Math.random, rounds = JIELONG_ROUNDS) {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let word = WORDS[Math.floor(rng() * WORDS.length)];
    const used = new Set([word]);
    const steps = [];
    for (let i = 0; i < rounds; i += 1) {
      const step = buildJielongStep(word, rng, used);
      if (!step) break;
      steps.push(step);
      used.add(step.answer);
      word = step.answer;
    }
    if (steps.length === rounds) return { steps };
  }
  // Should be unreachable with the 1,315-word bank; keep a deterministic fallback shape.
  return { steps: [] };
}

export function jielongScore({ correct, combo = 0 }) {
  const right = Math.max(0, Number(correct) || 0);
  const streak = Math.max(0, Number(combo) || 0);
  return right * 100 + Math.max(0, streak - 1) * 20;
}
