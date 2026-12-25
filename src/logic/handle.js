// 汉兜（成语 Wordle）：4 字成语，最多 6/8 次机会；字与拼音（声母/韵母/声调整体）都给绿/黄/灰反馈。
import { BASE_PINYIN, GENERATED_IDIOMS } from './idiom-data.js';

export const HANDLE_WORD_LENGTH = 4;
export const HANDLE_GUESS_LIMITS = { easy: 8, standard: 6 };

const WORD_PINYIN = new Map([
  ...GENERATED_IDIOMS.filter((item) => Array.isArray(item.pinyin) && item.pinyin.length === HANDLE_WORD_LENGTH).map((item) => [item.word, item.pinyin]),
  ...Object.entries(BASE_PINYIN),
]);
const WORD_SET = new Set(WORD_PINYIN.keys());

export function handleGuessLimit(mode = 'standard') {
  return mode === 'easy' ? HANDLE_GUESS_LIMITS.easy : HANDLE_GUESS_LIMITS.standard;
}

export function normalizeHandleWord(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

export function isHandleWord(value) {
  return WORD_SET.has(normalizeHandleWord(value));
}

export function getHandlePinyin(word) {
  return WORD_PINYIN.get(normalizeHandleWord(word)) || ['', '', '', ''];
}

export function handleWordPool() {
  return [...WORD_PINYIN.entries()].map(([word, pinyin]) => ({ word, pinyin }));
}

export function pickHandleAnswer(rng = Math.random, usedWords) {
  const used = usedWords instanceof Set ? usedWords : new Set(usedWords || []);
  const all = handleWordPool();
  let pool = all.filter((item) => !used.has(item.word));
  if (!pool.length) pool = all;
  return pool[Math.floor(rng() * pool.length)];
}

function scoreSymbols(answer, guess) {
  const states = Array.from({ length: answer.length }, () => 'gray');
  const remaining = new Map();
  for (let i = 0; i < answer.length; i += 1) {
    if (guess[i] === answer[i]) states[i] = 'green';
    else remaining.set(answer[i], (remaining.get(answer[i]) || 0) + 1);
  }
  for (let i = 0; i < guess.length; i += 1) {
    if (states[i] === 'green') continue;
    const left = remaining.get(guess[i]) || 0;
    if (left > 0) {
      states[i] = 'yellow';
      remaining.set(guess[i], left - 1);
    }
  }
  return states;
}

export function scoreHandleGuess(answer, guess) {
  const guessWord = normalizeHandleWord(typeof guess === 'string' ? guess : guess?.word);
  const guessChars = [...guessWord];
  if (guessChars.length !== HANDLE_WORD_LENGTH) return null;
  const answerWord = typeof answer === 'string' ? answer : answer?.word;
  const answerChars = [...String(answerWord || '')];
  if (answerChars.length !== HANDLE_WORD_LENGTH) return null;
  const answerPinyin = (typeof answer === 'object' && Array.isArray(answer.pinyin) ? answer.pinyin : getHandlePinyin(answerWord)).slice(0, 4);
  const guessPinyin = (typeof guess === 'object' && Array.isArray(guess.pinyin) ? guess.pinyin : getHandlePinyin(guessWord)).slice(0, 4);
  const charStates = scoreSymbols(answerChars, guessChars);
  const pinyinStates = scoreSymbols(answerPinyin, guessPinyin);
  return {
    word: guessWord,
    chars: guessChars.map((char, index) => ({ char, state: charStates[index] })),
    pinyin: guessPinyin.map((text, index) => ({ text, state: pinyinStates[index] })),
    won: charStates.every((state) => state === 'green'),
  };
}

export function handleScore({ guesses, limit, won }) {
  if (!won) return 0;
  const used = Math.max(1, Number(guesses) || 1);
  const max = Math.max(1, Number(limit) || 6);
  return Math.max(100, (max - used + 1) * 100);
}

export function handleShareText({ results, guesses, limit, daily = false }) {
  const toEmoji = (states) => states.map((state) => (state === 'green' ? '🟩' : state === 'yellow' ? '🟨' : '⬜')).join('');
  const rows = (results || [])
    .map((result) => `${toEmoji(result.chars.map((item) => item.state))} ${toEmoji(result.pinyin.map((item) => item.state))}`)
    .join('\n');
  return `四两游乐场 · 汉兜 ${guesses}/${limit}${daily ? ' · 每日' : ''}\n字 拼音\n${rows}\n🟩 位置对 · 🟨 有但位置不对 · ⬜ 没有`;
}
