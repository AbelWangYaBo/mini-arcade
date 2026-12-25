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
  // Never fall back to the current word or an already-used word: self-loop idioms
  // (为所欲为 / 日复一日 / 忍无可忍 …) would otherwise repeat forever.
  const pool = candidates.filter((candidate) => candidate !== word && !used.has(candidate));
  if (!pool.length) return null;
  const answer = pool[Math.floor(rng() * pool.length)];
  const decoys = WORDS.filter(
    (candidate) =>
      candidate !== answer &&
      candidate !== word &&
      [...candidate][0] !== tail &&
      !used.has(candidate),
  );
  const picked = pickN(decoys, JIELONG_OPTIONS - 1, rng);
  if (picked.length < JIELONG_OPTIONS - 1) return null;
  return {
    word,
    tail,
    answer,
    options: shuffle([answer, ...picked], rng),
  };
}

export function buildJielongGame(rng = Math.random, rounds = JIELONG_ROUNDS) {
  function extend(word, used, steps) {
    if (steps.length === rounds) return steps;
    const candidates = jielongCandidates(word).filter((candidate) => candidate !== word && !used.has(candidate));
    for (const candidate of shuffle(candidates, rng)) {
      const step = buildJielongStepWithAnswer(word, candidate, rng, used);
      if (!step) continue;
      used.add(candidate);
      steps.push(step);
      const found = extend(candidate, used, steps);
      if (found) return found;
      steps.pop();
      used.delete(candidate);
    }
    return null;
  }
  function buildJielongStepWithAnswer(word, answer, random, used) {
    const tail = tailOf(word);
    const decoys = WORDS.filter(
      (candidate) =>
        candidate !== answer &&
        candidate !== word &&
        [...candidate][0] !== tail &&
        !used.has(candidate),
    );
    const picked = pickN(decoys, JIELONG_OPTIONS - 1, random);
    if (picked.length < JIELONG_OPTIONS - 1) return null;
    return { word, tail, answer, options: shuffle([answer, ...picked], random) };
  }

  const starts = shuffle(
    WORDS.filter((word) => jielongCandidates(word).some((candidate) => candidate !== word)),
    rng,
  );
  for (const start of starts) {
    const used = new Set([start]);
    const found = extend(start, used, []);
    if (found) return { steps: found };
  }
  throw new Error('Unable to build a jielong chain from the current word bank');
}

export function jielongGain(combo) {
  return 100 + Math.max(0, (Number(combo) || 1) - 1) * 20;
}

export function jielongScore({ gains = [] } = {}) {
  return (Array.isArray(gains) ? gains : []).reduce((sum, gain) => sum + Math.max(0, Number(gain) || 0), 0);
}

export function jielongShareText({ trail = [], correct = 0, wrong = 0, score = 0, daily = false } = {}) {
  const chain = trail.length ? `已接：${trail.join(' → ')}` : '还没接上第一棒';
  return `四两游乐场 · 成语接龙 ${correct}/${JIELONG_ROUNDS} · ${score} 分${daily ? ' · 每日' : ''}\n${chain}${wrong ? `\n接错 ${wrong} 次` : ''}`;
}
