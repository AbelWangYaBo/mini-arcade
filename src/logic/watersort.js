// 水排序（Water Sort）纯逻辑：关卡生成、倒水、判定、提示与计分。
// 约定：tubes[i] 是第 i 根试管，数组顺序为「底 -> 顶」，最后一个元素是顶部颜色。
// 颜色用 0..colors-1 的整数表示；容量固定为 4。

export const WATER_SORT_MODES = {
  easy: {
    name: '轻松',
    colors: 5,
    emptyTubes: 2,
    capacity: 4,
    scrambleMoves: 16,
    maxExtraScramble: 12,
    minMixed: 3,
    base: 800,
    winBonus: 1200,
    timePenalty: 1,
    movePenalty: 5,
  },
  standard: {
    name: '挑战',
    colors: 7,
    emptyTubes: 2,
    capacity: 4,
    scrambleMoves: 26,
    maxExtraScramble: 12,
    minMixed: 5,
    base: 1100,
    winBonus: 1600,
    timePenalty: 2,
    movePenalty: 8,
  },
};

const DEFAULT_CAPACITY = 4;
const HINT_MAX_NODES = 50000;
const GENERATION_MAX_NODES = 120000;
const MAX_GENERATION_ATTEMPTS = 120;

export function waterSortModeConfig(mode) {
  return WATER_SORT_MODES[mode] || WATER_SORT_MODES.easy;
}

export function waterSortLevelConfig(mode = 'easy', levelIndex = 0) {
  const base = waterSortModeConfig(mode);
  const safeIndex = Math.max(0, Math.floor(Number(levelIndex) || 0));
  const extraColors = Math.min(2, Math.floor(safeIndex / 100));
  return { ...base, colors: base.colors + extraColors };
}

/**
 * 特殊试管配置（对齐《水排序挑战》的冰封管 / 雾遮颜色）：
 * - 第 1–4 关保持纯基础盘；
 * - 第 5 关起每 5 关一个「检查站」，保证 1 根冰封管；
 * - 第 10 关起出现迷雾管；第 25 关起每 25 关一个「冰雾挑战」（1 冰封 + 1 迷雾）。
 */
export function waterSortSpecialConfig(levelIndex = 0) {
  const index = Math.max(0, Math.floor(Number(levelIndex) || 0));
  const level = index + 1;
  return {
    frozenChance: index < 4 ? 0 : Math.min(0.55, 0.22 + (index - 4) * 0.004),
    fogChance: index < 9 ? 0 : Math.min(0.42, 0.18 + (index - 9) * 0.003),
    checkpoint: level % 5 === 0,
    boss: level % 25 === 0,
  };
}

/**
 * 本盘星级：步数不超过参考步数 = 3 星；不超过参考步数 1.5 倍 = 2 星；否则 1 星。
 */
export function waterSortStars(moves, par) {
  const used = Math.max(0, Math.floor(Number(moves) || 0));
  const target = Math.max(1, Math.floor(Number(par) || 1));
  if (used <= target) return 3;
  if (used <= Math.ceil(target * 1.5)) return 2;
  return 1;
}

function normalizeMode(mode) {
  return mode === 'standard' ? 'standard' : 'easy';
}

// 用调用方 rng 的一个采样值 + mode/levelIndex 派生内部随机流：
// 同一个 rng 序列 + 同 mode + 同 levelIndex 结果完全一致，不同 levelIndex 不会撞关。
function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mixSeed(seed, levelIndex, salt) {
  let hash = (seed ^ 0x9e3779b9) >>> 0;
  hash = Math.imul(hash ^ ((levelIndex + 0x85ebca6b) >>> 0), 0xc2b2ae35) >>> 0;
  hash = Math.imul(hash ^ ((salt + 0x27d4eb2f) >>> 0), 0x165667b1) >>> 0;
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d) >>> 0;
  hash ^= hash >>> 12;
  return hash >>> 0;
}

function getCapacity(state) {
  return state && Number.isInteger(state.capacity) && state.capacity > 0
    ? state.capacity
    : DEFAULT_CAPACITY;
}

export function getWaterSortTopColor(tube) {
  return Array.isArray(tube) && tube.length ? tube[tube.length - 1] : null;
}

export function getWaterSortTopRun(tube) {
  if (!Array.isArray(tube) || !tube.length) return 0;
  const color = tube[tube.length - 1];
  let run = 1;
  for (let i = tube.length - 2; i >= 0 && tube[i] === color; i -= 1) run += 1;
  return run;
}

export function cloneWaterSortState(state) {
  if (!state || !Array.isArray(state.tubes)) return state;
  const clone = {
    ...state,
    tubes: state.tubes.map((tube) => tube.slice()),
    frozen: Array.isArray(state.frozen) ? state.frozen.slice() : [],
    fog: Array.isArray(state.fog) ? state.fog.slice() : [],
  };
  if (Array.isArray(state.solution)) {
    clone.solution = state.solution.map((move) => ({ from: move.from, to: move.to }));
  }
  return clone;
}

export function isWaterSortSolved(state) {
  if (!state || !Array.isArray(state.tubes)) return false;
  const capacity = getCapacity(state);
  return state.tubes.every((tube) => {
    if (!tube.length) return true;
    if (tube.length !== capacity) return false;
    return tube.every((color) => color === tube[0]);
  });
}

// 所有合法倒法（包含「把一整根单色管挪到空管」这种等价搬移）。
// skipRelocations=true 时跳过这种不改变局面的搬移，供提示与求解使用。
function collectLegalMoves(tubes, capacity, skipRelocations = false) {
  const moves = [];
  for (let from = 0; from < tubes.length; from += 1) {
    const source = tubes[from];
    if (!source.length) continue;
    const color = source[source.length - 1];
    const run = getWaterSortTopRun(source);
    for (let to = 0; to < tubes.length; to += 1) {
      if (to === from) continue;
      const target = tubes[to];
      if (target.length >= capacity) continue;
      if (target.length && target[target.length - 1] !== color) continue;
      const moved = Math.min(run, capacity - target.length);
      if (moved <= 0) continue;
      if (skipRelocations && target.length === 0 && moved === source.length) continue;
      moves.push({ from, to, moved });
    }
  }
  return moves;
}

export function waterSortLegalMoves(state) {
  if (!state || !Array.isArray(state.tubes)) return [];
  return collectLegalMoves(state.tubes, getCapacity(state));
}

export function pourWaterSort(state, fromIndex, toIndex) {
  if (!state || !Array.isArray(state.tubes)) {
    return { changed: false, moved: 0, state, reason: 'invalid-state' };
  }
  const tubes = state.tubes;
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= tubes.length ||
    toIndex >= tubes.length
  ) {
    return { changed: false, moved: 0, state, reason: 'invalid-index' };
  }
  if (fromIndex === toIndex) {
    return { changed: false, moved: 0, state, reason: 'same-tube' };
  }
  const source = tubes[fromIndex];
  const target = tubes[toIndex];
  if (!source.length) {
    return { changed: false, moved: 0, state, reason: 'empty-source' };
  }
  const capacity = getCapacity(state);
  if (target.length >= capacity) {
    return { changed: false, moved: 0, state, reason: 'full-target' };
  }
  const color = source[source.length - 1];
  if (target.length && target[target.length - 1] !== color) {
    return { changed: false, moved: 0, state, reason: 'color-mismatch' };
  }
  const run = getWaterSortTopRun(source);
  const moved = Math.min(run, capacity - target.length);
  if (moved <= 0) {
    return { changed: false, moved: 0, state, reason: 'no-space' };
  }
  const nextTubes = tubes.map((tube) => tube.slice());
  nextTubes[fromIndex].length -= moved;
  for (let i = 0; i < moved; i += 1) nextTubes[toIndex].push(color);

  const nextState = { ...state, tubes: nextTubes };
  if (Array.isArray(state.solution)) {
    const nextMove = state.solution[0];
    if (nextMove && nextMove.from === fromIndex && nextMove.to === toIndex) {
      nextState.solution = state.solution
        .slice(1)
        .map((move) => ({ from: move.from, to: move.to }));
    } else {
      // 玩家走了参考解以外的路线，参考解不再保证适用，后续由求解器重新给提示。
      nextState.solution = null;
    }
  }
  return { changed: true, moved, state: nextState };
}

// ---------- 求解器（BFS，按试管内容排序做状态归一化） ----------

function canonicalTubesKey(tubes) {
  return tubes
    .map((tube) => tube.join(','))
    .sort()
    .join('|');
}

function goalCanonicalKey(tubes, capacity) {
  const counts = new Map();
  for (const tube of tubes) {
    for (const color of tube) counts.set(color, (counts.get(color) || 0) + 1);
  }
  const parts = [];
  for (const [color, count] of counts) {
    if (count % capacity !== 0) return null;
    for (let i = 0; i < count / capacity; i += 1) {
      parts.push(Array(capacity).fill(color).join(','));
    }
  }
  const emptyCount = tubes.length - parts.length;
  if (emptyCount < 0) return null;
  for (let i = 0; i < emptyCount; i += 1) parts.push('');
  return parts.sort().join('|');
}

function applyMoveToTubes(tubes, move, capacity) {
  const next = tubes.map((tube) => tube.slice());
  const source = next[move.from];
  const target = next[move.to];
  const color = source[source.length - 1];
  const run = getWaterSortTopRun(source);
  const moved = Math.min(run, capacity - target.length);
  source.length -= moved;
  for (let i = 0; i < moved; i += 1) target.push(color);
  return next;
}

// 启发式优先级：先完成一根管，再同色合并，再露出新颜色 / 腾空试管。
function movePriority(tubes, move, capacity) {
  const source = tubes[move.from];
  const target = tubes[move.to];
  const color = source[source.length - 1];
  const run = getWaterSortTopRun(source);
  const moved = move.moved ?? Math.min(run, capacity - target.length);
  const targetEmpty = target.length === 0;
  let score = 0;
  if (
    !targetEmpty &&
    target.length + moved === capacity &&
    target.every((item) => item === color)
  ) {
    score += 10000;
  }
  if (!targetEmpty) score += 1000;
  if (moved === run) score += 100;
  if (moved === source.length) score += 50;
  if (targetEmpty) score += 10;
  return score;
}

// 返回 { status: 'solved' | 'unsolvable' | 'limit', moves, nodes }。
// moves 是当前状态到通关的一条最短（或至少合法）路径；生成关卡时用它作参考解。
export function solveWaterSort(state, { maxNodes = GENERATION_MAX_NODES } = {}) {
  if (!state || !Array.isArray(state.tubes) || !state.tubes.length) {
    return { status: 'unsolvable', moves: [], nodes: 0 };
  }
  const capacity = getCapacity(state);
  if (isWaterSortSolved(state)) return { status: 'solved', moves: [], nodes: 0 };
  const goalKey = goalCanonicalKey(state.tubes, capacity);
  if (!goalKey) return { status: 'unsolvable', moves: [], nodes: 0 };

  const startTubes = state.tubes.map((tube) => tube.slice());
  const startKey = canonicalTubesKey(startTubes);
  if (startKey === goalKey) return { status: 'solved', moves: [], nodes: 0 };

  const queue = [{ tubes: startTubes, parent: -1, move: null }];
  const visited = new Set([startKey]);
  let head = 0;
  let nodes = 0;
  while (head < queue.length) {
    if (nodes >= maxNodes) return { status: 'limit', moves: [], nodes };
    const node = queue[head];
    nodes += 1;
    const moves = collectLegalMoves(node.tubes, capacity, true);
    moves.sort((a, b) => movePriority(node.tubes, b, capacity) - movePriority(node.tubes, a, capacity));
    for (const move of moves) {
      const nextTubes = applyMoveToTubes(node.tubes, move, capacity);
      const nextKey = canonicalTubesKey(nextTubes);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      const nextIndex = queue.length;
      queue.push({ tubes: nextTubes, parent: head, move: { from: move.from, to: move.to } });
      if (nextKey === goalKey) {
        const path = [];
        let cursor = nextIndex;
        while (queue[cursor].parent !== -1) {
          path.push(queue[cursor].move);
          cursor = queue[cursor].parent;
        }
        path.reverse();
        return { status: 'solved', moves: path, nodes };
      }
    }
    head += 1;
  }
  return { status: 'unsolvable', moves: [], nodes };
}

// ---------- 关卡生成：从通关态出发做「反向倒水」，每一步都记录可逆的正向解 ----------

// 反向走一步：从当前状态 S' 还原出前驱状态 S，使得 S 中某一步合法正向倒水会回到 S'。
// 记录的正向解为 { from: a, to: b }（即把反向拿走的色块倒回去）。
function randomReverseMove(tubes, capacity, rng) {
  const candidates = [];
  for (let b = 0; b < tubes.length; b += 1) {
    const source = tubes[b];
    if (!source.length) continue;
    const color = source[source.length - 1];
    const run = getWaterSortTopRun(source);
    const full = source.length === capacity;
    for (let m = 1; m <= run; m += 1) {
      // 反向拿走 m 个后，b 要么还露出同色（m < run），要么被拿空（m === source.length）；
      // 否则正向倒水时 b 的顶部颜色会变成别的颜色，倒不回去。
      if (!(m < run || m === source.length)) continue;
      for (let a = 0; a < tubes.length; a += 1) {
        if (a === b) continue;
        const target = tubes[a];
        if (capacity - target.length < m) continue;
        const top = target.length ? target[target.length - 1] : null;
        const optionEmptyOrOther = target.length === 0 || top !== color;
        const optionFillFullSource = full && top === color;
        if (optionEmptyOrOther || optionFillFullSource) {
          candidates.push({ b, a, m });
        }
      }
    }
  }
  if (!candidates.length) return null;
  const pick = candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
  const color = tubes[pick.b][tubes[pick.b].length - 1];
  tubes[pick.b].length -= pick.m;
  for (let i = 0; i < pick.m; i += 1) tubes[pick.a].push(color);
  return { from: pick.a, to: pick.b };
}

function solvedTubes(config) {
  const tubes = [];
  for (let color = 0; color < config.colors; color += 1) {
    tubes.push(Array(config.capacity).fill(color));
  }
  for (let i = 0; i < config.emptyTubes; i += 1) tubes.push([]);
  return tubes;
}

function countEmptyTubes(tubes) {
  return tubes.reduce((count, tube) => count + (tube.length === 0 ? 1 : 0), 0);
}

function countMixedTubes(tubes) {
  return tubes.reduce((count, tube) => count + (new Set(tube).size > 1 ? 1 : 0), 0);
}

function scrambleFromSolved(config, moves, rng) {
  const tubes = solvedTubes(config);
  const reversedForward = [];
  for (let step = 0; step < moves; step += 1) {
    const move = randomReverseMove(tubes, config.capacity, rng);
    if (!move) break;
    reversedForward.push(move);
  }
  // 最后一步反向走出的状态，第一步正向解就是最后一次记录的反向动作。
  return { tubes, solution: reversedForward.slice().reverse() };
}

function buildFallbackScramble(config) {
  const tubes = solvedTubes(config);
  const moves = [];
  const capacity = config.capacity;
  const half = Math.floor(capacity / 2);
  const emptyA = config.colors;
  // 1) 从 0 号满管拿一半到空管。
  for (let i = 0; i < half; i += 1) tubes[emptyA].push(tubes[0].pop());
  moves.push({ from: emptyA, to: 0 });
  // 2) 从 1 号满管拿一半压到 0 号管上，制造混色。
  for (let i = 0; i < half; i += 1) tubes[0].push(tubes[1].pop());
  moves.push({ from: 0, to: 1 });
  // 3) 从 2 号满管拿一半压到 1 号管上，制造第二根混色管。
  if (config.colors > 2) {
    for (let i = 0; i < half; i += 1) tubes[1].push(tubes[2].pop());
    moves.push({ from: 1, to: 2 });
  }
  // moves 记录的是每个反向步骤对应的正向倒水，最终解按相反顺序执行。
  return { tubes, solution: moves.slice().reverse() };
}

function finalizeLevel(mode, levelIndex, config, scramble) {
  const state = {
    mode,
    levelIndex,
    tubes: scramble.tubes,
    colors: config.colors,
    capacity: config.capacity,
    emptyTubes: config.emptyTubes,
  };
  const solved = solveWaterSort(state, { maxNodes: GENERATION_MAX_NODES });
  const solution = solved.status === 'solved' ? solved.moves : scramble.solution;
  return { ...state, solution, par: solution.length };
}

function applyWaterSortSpecials(level, rng) {
  const cfg = waterSortSpecialConfig(level.levelIndex);
  const candidates = level.tubes
    .map((tube, index) => (tube.length ? index : -1))
    .filter((index) => index >= 0);
  const frozen = [];
  const fog = [];
  if (!candidates.length) {
    return { ...level, frozen, fog, special: { checkpoint: cfg.checkpoint, boss: cfg.boss } };
  }
  const pick = (pool) => pool[Math.max(0, Math.min(pool.length - 1, Math.floor(rng() * pool.length)))];
  const remaining = candidates.slice();
  const wantFrozen = cfg.boss || cfg.checkpoint || rng() < cfg.frozenChance;
  if (wantFrozen && remaining.length) {
    const index = pick(remaining);
    frozen.push(index);
    remaining.splice(remaining.indexOf(index), 1);
  }
  const wantFog = cfg.boss || rng() < cfg.fogChance;
  if (wantFog && remaining.length) {
    fog.push(pick(remaining));
  }
  return { ...level, frozen, fog, special: { checkpoint: cfg.checkpoint, boss: cfg.boss } };
}

/** 点一下冰封管：破冰（不移动液体）。返回新状态；不是冰封管则返回 null。 */
export function waterSortBreakIce(state, index) {
  if (!state || !Array.isArray(state.frozen) || !state.frozen.includes(index)) return null;
  return { ...state, frozen: state.frozen.filter((item) => item !== index) };
}

/** 点一下迷雾管：揭晓颜色（不移动液体）。返回新状态；不是迷雾管则返回 null。 */
export function waterSortRevealFog(state, index) {
  if (!state || !Array.isArray(state.fog) || !state.fog.includes(index)) return null;
  return { ...state, fog: state.fog.filter((item) => item !== index) };
}

export function createWaterSortLevel(mode = 'easy', levelIndex = 0, rng = Math.random) {
  const normalizedMode = normalizeMode(mode);
  const safeIndex = Math.max(0, Math.floor(Number(levelIndex) || 0));
  const config = waterSortLevelConfig(normalizedMode, safeIndex);
  const random = typeof rng === 'function' ? rng : Math.random;
  const baseSeed = Math.floor(Math.min(0.999999999999, Math.max(0, Number(random()) || 0)) * 0x100000000);
  const localRng = mulberry32(mixSeed(baseSeed, safeIndex, config.colors * 100 + config.scrambleMoves));
  const extra = Math.min(config.maxExtraScramble, safeIndex * 2);
  const scrambleMoves = config.scrambleMoves + extra;

  let relaxed = null;
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt += 1) {
    const scramble = scrambleFromSolved(config, scrambleMoves, localRng);
    if (isWaterSortSolved({ tubes: scramble.tubes, capacity: config.capacity })) continue;
    const empties = countEmptyTubes(scramble.tubes);
    const mixed = countMixedTubes(scramble.tubes);
    if (empties === config.emptyTubes && mixed >= config.minMixed) {
      return applyWaterSortSpecials(finalizeLevel(normalizedMode, safeIndex, config, scramble), localRng);
    }
    if (!relaxed && empties >= 1 && mixed >= 1) relaxed = scramble;
  }
  return applyWaterSortSpecials(
    finalizeLevel(normalizedMode, safeIndex, config, relaxed || buildFallbackScramble(config)),
    localRng,
  );
}

// ---------- 提示 ----------

function isCompletingMove(tubes, move, capacity) {
  const target = tubes[move.to];
  if (!target.length) return false;
  const color = tubes[move.from][tubes[move.from].length - 1];
  return (
    target.length + move.moved === capacity && target.every((item) => item === color)
  );
}

export function findWaterSortHint(state) {
  if (!state || !Array.isArray(state.tubes)) return null;
  if (isWaterSortSolved(state)) return null;
  const capacity = getCapacity(state);
  const legal = collectLegalMoves(state.tubes, capacity, true);
  if (!legal.length) return null;

  // 1) 能直接完成一根管的走法永远不亏，优先提示。
  const completing = legal.find((move) => isCompletingMove(state.tubes, move, capacity));
  if (completing) return { from: completing.from, to: completing.to };

  // 2) 关卡自带参考解且玩家正沿着参考解走：直接用下一步（O(1)）。
  if (Array.isArray(state.solution) && state.solution.length) {
    const next = state.solution[0];
    const match = legal.find((move) => move.from === next.from && move.to === next.to);
    if (match) return { from: match.from, to: match.to };
  }

  // 3) 用 BFS 找一条真正能通关的最短路径；走偏后也能重新规划。
  const solved = solveWaterSort(state, { maxNodes: HINT_MAX_NODES });
  if (solved.status === 'solved' && solved.moves.length) {
    const first = solved.moves[0];
    return { from: first.from, to: first.to };
  }

  // 4) 兜底：在合法走法里挑一个启发式最优的（完成 > 同色合并 > 露新色）。
  let best = legal[0];
  let bestScore = -Infinity;
  for (const move of legal) {
    const score = movePriority(state.tubes, move, capacity);
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return { from: best.from, to: best.to };
}

// ---------- 计分 ----------

export function waterSortScore({ seconds = 0, moves = 0, mode = 'easy', won = false } = {}) {
  const config = waterSortModeConfig(mode);
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const safeMoves = Number.isFinite(moves) ? Math.max(0, Math.round(moves)) : 0;
  const raw =
    config.base +
    (won ? config.winBonus : 0) -
    safeSeconds * config.timePenalty -
    safeMoves * config.movePenalty;
  return Math.max(100, Math.round(raw));
}
