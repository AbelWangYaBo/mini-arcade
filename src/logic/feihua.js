// 飞花令 · 连字成诗：给定关键字，在 5×5 字阵中按 8 方向相邻格连出一句五言诗。
import { GENERATED_POEMS } from './idiom-data.js';
import { SONGCI_POEMS } from './songci-data.js';

export const FEIHUA_SIZE = 5;
export const FEIHUA_ROUNDS = 5;
export const FEIHUA_KEYWORDS = [
  '月', '花', '风', '山', '水', '云', '春', '秋', '夜', '雨', '雪', '江', '天', '人', '日', '酒',
  '白', '青', '红', '绿', '心', '草', '鸟', '树', '海', '沙', '星', '光', '客', '乡', '楼', '舟',
];

const LINE_POOL = [...GENERATED_POEMS, ...SONGCI_POEMS].flatMap((poem) =>
  poem.lines.map((line, lineIndex) => ({ line, title: poem.title, author: poem.author, lineIndex, lines: poem.lines })),
).filter((item) => [...item.line].length === FEIHUA_SIZE);

const CHAR_POOL = [...new Set(LINE_POOL.flatMap((item) => [...item.line]))];

export function feihuaNeighbors(index, size = FEIHUA_SIZE) {
  const row = Math.floor(index / size);
  const col = index % size;
  const result = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < size && c >= 0 && c < size) result.push(r * size + c);
    }
  }
  return result;
}

function buildPath(rng, size) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const path = [Math.floor(rng() * size * size)];
    while (path.length < size) {
      const current = path[path.length - 1];
      const options = feihuaNeighbors(current, size).filter((next) => !path.includes(next));
      if (!options.length) break;
      path.push(options[Math.floor(rng() * options.length)]);
    }
    if (path.length === size) return path;
  }
  // deterministic fallback: top row
  return Array.from({ length: size }, (_, index) => index);
}

export function feihuaLinePool(keyword) {
  return LINE_POOL.filter((item) => item.line.includes(keyword));
}

export function buildFeihuaPuzzle(rng = Math.random, usedLines) {
  const used = usedLines instanceof Set ? usedLines : new Set(usedLines || []);
  const keywords = FEIHUA_KEYWORDS.filter((keyword) => feihuaLinePool(keyword).length >= 2);
  const keyword = keywords[Math.floor(rng() * keywords.length)];
  let pool = feihuaLinePool(keyword).filter((item) => !used.has(`${item.title}::${item.author}::${item.lineIndex}`));
  if (!pool.length) pool = feihuaLinePool(keyword);
  const chosen = pool[Math.floor(rng() * pool.length)];
  const path = buildPath(rng, FEIHUA_SIZE);
  const grid = Array.from({ length: FEIHUA_SIZE * FEIHUA_SIZE }, () => CHAR_POOL[Math.floor(rng() * CHAR_POOL.length)]);
  const lineChars = [...chosen.line];
  path.forEach((cell, index) => {
    grid[cell] = lineChars[index];
  });
  return {
    keyword,
    line: chosen.line,
    title: chosen.title,
    author: chosen.author,
    lineIndex: chosen.lineIndex,
    lines: chosen.lines,
    grid,
    path,
    size: FEIHUA_SIZE,
  };
}

export function feihuaPathMatches(puzzle, path) {
  if (!Array.isArray(path) || path.length !== FEIHUA_SIZE) return false;
  const unique = new Set(path);
  if (unique.size !== FEIHUA_SIZE) return false;
  for (let i = 0; i < path.length; i += 1) {
    const cell = path[i];
    if (!Number.isInteger(cell) || cell < 0 || cell >= puzzle.grid.length) return false;
    if (i > 0 && !feihuaNeighbors(path[i - 1], puzzle.size).includes(cell)) return false;
  }
  return path.map((cell) => puzzle.grid[cell]).join('') === puzzle.line;
}

export function feihuaScore({ rounds, hints = 0 }) {
  const solved = Math.max(0, Math.min(FEIHUA_ROUNDS, Number(rounds) || 0));
  const usedHints = Math.max(0, Number(hints) || 0);
  return Math.max(0, solved * 100 - usedHints * 15);
}

export function feihuaShareText({ lines = [], solved = 0, score = 0, hints = 0, daily = false } = {}) {
  const body = lines.length ? `已连：${lines.join(' / ')}` : '还没连出第一句';
  return `四两游乐场 · 飞花令 ${solved}/${FEIHUA_ROUNDS} · ${score} 分${daily ? ' · 每日' : ''}\n${body}${hints ? `\n用了 ${hints} 次提示` : ''}`;
}
