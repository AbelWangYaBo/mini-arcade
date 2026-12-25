// 四色车位（Match Park）纯逻辑：反向放置生成、箭头驶出、等位区三消、提示与求解。
//
// 规则速览
// - 6×6 箭头停车场：每格最多一辆小车，车头朝向 up / right / down / left。
// - 点一辆「前方到边界都空」的小车 → 它驶出停车场，进入顶部等位区。
// - 等位区最多 7 个位置；凑齐 3 辆同色立刻消除并得分。
// - 放进来之后等位区超过 7 辆（只可能是 8 辆且四种颜色各 2 辆）→ 失败。
// - 清空全部车辆 → 过关（通关最后一关即整局胜利）。
//
// 关键不变量
// - 每种颜色的总车辆数是 3 的倍数，且 4 种颜色都至少出现 3 次。
// - 等位区里某颜色的数量 == 该颜色已驶出数量 mod 3，因此等位区状态只取决于
//   「已经驶出了哪些车」，与驶出顺序无关。求解器只需在剩余车辆集合上做记忆化 DFS。
// - 关卡用「反向放置」生成：每次把一辆车放在前方畅通的空格，倒序即是一条合法清场顺序；
//   再沿这条顺序做带约束的随机染色，保证存在一条不会溢出等位区的清场顺序。

export const MATCHPARK_SIZE = 6;
export const MATCHPARK_COLORS = 4;
export const MATCHPARK_SLOT_CAPACITY = 7;
export const MATCHPARK_LEVEL_TOTAL = 999;
export const MATCHPARK_MAX_HINTS = 3;

export const MATCHPARK_DIRS = ['up', 'right', 'down', 'left'];
export const MATCHPARK_DELTAS = {
  up: [-1, 0],
  right: [0, 1],
  down: [1, 0],
  left: [0, -1],
};

// 轻松：车少、等位区压力小（生成解最多同时占 5 个位），并开启「这一下会溢出」预警。
// 挑战：车更多、生成解会用到 6~7 个位，没有预警，需要自己盯紧等位区。
export const MATCHPARK_MODES = {
  easy: {
    name: '轻松',
    startCars: 12,
    maxCars: 24,
    carsStep: 3,
    carsEvery: 16,
    maxSlotUse: 5,
    hints: MATCHPARK_MAX_HINTS,
    assist: true,
  },
  standard: {
    name: '挑战',
    startCars: 15,
    maxCars: 30,
    carsStep: 3,
    carsEvery: 12,
    maxSlotUse: 7,
    hints: MATCHPARK_MAX_HINTS,
    assist: false,
  },
};

export const MATCHPARK_SCORE = {
  exit: 10,
  triple: 100,
  comboStep: 50,
  hint: 20,
  clearBase: 80,
  clearStep: 4,
  clearStepCap: 50,
  cleanBonus: 40,
  finalBonus: 1000,
};

export function matchParkModeConfig(mode) {
  return mode === 'standard' ? MATCHPARK_MODES.standard : MATCHPARK_MODES.easy;
}

export function matchParkLevelTotal() {
  return MATCHPARK_LEVEL_TOTAL;
}

/** 0-based level index → 本关配置（固定 6×6，车辆数随关卡缓慢增加，最多 24 / 30 辆）。 */
export function matchParkLevelConfig(mode, levelIndex) {
  const config = matchParkModeConfig(mode);
  const index = Math.max(
    0,
    Math.min(MATCHPARK_LEVEL_TOTAL - 1, Math.floor(Number(levelIndex) || 0)),
  );
  const count = Math.min(
    config.maxCars,
    config.startCars + config.carsStep * Math.floor(index / config.carsEvery),
  );
  return {
    mode: config === MATCHPARK_MODES.standard ? 'standard' : 'easy',
    levelIndex: index,
    size: MATCHPARK_SIZE,
    colors: MATCHPARK_COLORS,
    count,
    maxSlotUse: config.maxSlotUse,
    hints: config.hints,
    assist: config.assist,
  };
}

/** 某条前进方向上，从 (r, c) 的下一格到边界是否全空。 */
export function matchParkPathClear(grid, r, c, dir) {
  const delta = MATCHPARK_DELTAS[dir];
  if (!delta || !Array.isArray(grid)) return false;
  const size = grid.length;
  let nr = r + delta[0];
  let nc = c + delta[1];
  while (nr >= 0 && nr < size && nc >= 0 && nc < grid[nr].length) {
    if (grid[nr][nc] !== -1 && grid[nr][nc] !== null && grid[nr][nc] !== undefined) {
      return false;
    }
    nr += delta[0];
    nc += delta[1];
  }
  return true;
}

function cellId(grid, r, c) {
  const row = grid?.[r];
  const value = row ? row[c] : -1;
  return value === undefined || value === null ? -1 : value;
}

/** 当前棋盘上所有可以驶出的车辆 id（按 id 升序）。 */
export function matchParkRemovableIds(state) {
  if (!state || state.phase !== 'playing') return [];
  const ids = [];
  for (const car of state.cars) {
    if (cellId(state.grid, car.r, car.c) !== car.id) continue;
    if (matchParkPathClear(state.grid, car.r, car.c, car.dir)) ids.push(car.id);
  }
  return ids.sort((a, b) => a - b);
}

/** 车辆 id → 6×6 棋盘格子序号（r * size + c）。 */
export function matchParkCellIndex(state, carId) {
  const car = state?.cars?.find((item) => item.id === carId);
  if (!car) return -1;
  return car.r * (state.size || MATCHPARK_SIZE) + car.c;
}

/** 棋盘上剩余的车辆数。 */
export function matchParkCountRemaining(state) {
  let count = 0;
  for (const row of state?.grid || []) {
    for (const id of row) if (id !== -1 && id !== null && id !== undefined) count += 1;
  }
  return count;
}

/** 一组车辆（或关卡）里每种颜色的数量，返回长度为 4 的数组。 */
export function matchParkColorCounts(cars) {
  const counts = [0, 0, 0, 0];
  for (const car of cars || []) {
    if (Number.isInteger(car?.color) && car.color >= 0 && car.color < MATCHPARK_COLORS) {
      counts[car.color] += 1;
    }
  }
  return counts;
}

/** 当前棋盘上每种颜色还剩多少辆。 */
export function matchParkRemainingColorCounts(state) {
  const counts = [0, 0, 0, 0];
  for (const car of state?.cars || []) {
    if (cellId(state.grid, car.r, car.c) === car.id) counts[car.color] += 1;
  }
  return counts;
}

/** 等位区里每种颜色各有几辆（正常局面下每色只会是 0、1 或 2）。 */
export function matchParkSlotColorCounts(state) {
  const counts = [0, 0, 0, 0];
  for (const slot of state?.slots || []) {
    if (slot.color >= 0 && slot.color < MATCHPARK_COLORS) counts[slot.color] += 1;
  }
  return counts;
}

export function matchParkHintsLeft(state) {
  if (!state) return 0;
  const max = Number.isFinite(state.maxHints) ? state.maxHints : MATCHPARK_MAX_HINTS;
  return Math.max(0, max - (state.hintsUsed || 0));
}

/** 连消倍率：第 1 次三连 100 分，之后每连续一次 +50。 */
export function matchParkTripleScore(combo) {
  const value = Math.max(1, Math.floor(Number(combo) || 1));
  return MATCHPARK_SCORE.triple + MATCHPARK_SCORE.comboStep * (value - 1);
}

/** 过关奖励：基础 + 关卡成长 + 无提示奖励 + 最后一关的通关奖励。 */
export function matchParkLevelBonus(
  levelIndex,
  hintsUsed = 0,
  levelTotal = MATCHPARK_LEVEL_TOTAL,
) {
  const index = Math.max(0, Math.floor(Number(levelIndex) || 0));
  const base =
    MATCHPARK_SCORE.clearBase +
    Math.min(index, MATCHPARK_SCORE.clearStepCap) * MATCHPARK_SCORE.clearStep;
  const clean = hintsUsed > 0 ? 0 : MATCHPARK_SCORE.cleanBonus;
  const final = index >= levelTotal - 1 ? MATCHPARK_SCORE.finalBonus : 0;
  return base + clean + final;
}

/** 这辆（当前可驶出的）车开出去，会不会把等位区挤爆。 */
export function matchParkWouldFail(state, carId) {
  if (!state || state.phase !== 'playing') return false;
  const car = state.cars.find((item) => item.id === carId);
  if (!car || cellId(state.grid, car.r, car.c) !== car.id) return false;
  if (!matchParkPathClear(state.grid, car.r, car.c, car.dir)) return false;
  const counts = matchParkSlotColorCounts(state);
  const total = counts[0] + counts[1] + counts[2] + counts[3];
  return counts[car.color] < 2 && total >= MATCHPARK_SLOT_CAPACITY;
}

export function cloneMatchParkState(state) {
  if (!state) return state;
  return {
    ...state,
    cars: state.cars.map((car) => ({ ...car })),
    grid: state.grid.map((row) => [...row]),
    slots: state.slots.map((slot) => ({ ...slot })),
    removed: [...state.removed],
    clearedIds: [...state.clearedIds],
  };
}

/** 由关卡定义创建一份可玩的初始状态。`options.score` 用于跨关累计总分。 */
export function createMatchParkState(level, options = {}) {
  const mode = level.mode === 'standard' ? 'standard' : 'easy';
  const config = matchParkModeConfig(mode);
  const startScore = Number.isFinite(options.score) ? Math.max(0, Math.round(options.score)) : 0;
  return {
    mode,
    levelIndex: Number.isFinite(level.levelIndex) ? level.levelIndex : 0,
    levelTotal: Number.isFinite(level.levelTotal) ? level.levelTotal : MATCHPARK_LEVEL_TOTAL,
    size: level.size || MATCHPARK_SIZE,
    cars: (level.cars || []).map((car) => ({ ...car })),
    grid: (level.grid || []).map((row) => [...row]),
    slots: [],
    removed: [],
    clearedIds: [],
    clearedTriples: 0,
    combo: 0,
    bestCombo: 0,
    hintsUsed: 0,
    maxHints: Number.isFinite(level.hints) ? level.hints : config.hints,
    baseScore: startScore,
    score: startScore,
    phase: 'playing',
  };
}

function rejectExit(state, reason) {
  return {
    state,
    changed: false,
    reason,
    car: null,
    cleared: null,
    clearedCount: 0,
    gain: 0,
    winBonus: 0,
    won: false,
    failed: false,
    combo: state?.combo || 0,
  };
}

/**
 * 尝试让 carId 这辆车驶出。
 * 不会修改传入的 state；被挡住 / 已结束 / 非法 id 时返回 changed:false 和原 state。
 */
export function applyMatchParkExit(state, carId) {
  if (!state || state.phase !== 'playing') return rejectExit(state, 'over');
  const car = state.cars.find((item) => item.id === carId);
  if (!car) return rejectExit(state, 'invalid');
  if (cellId(state.grid, car.r, car.c) !== car.id) return rejectExit(state, 'invalid');
  if (!matchParkPathClear(state.grid, car.r, car.c, car.dir)) return rejectExit(state, 'blocked');

  const next = cloneMatchParkState(state);
  next.grid[car.r][car.c] = -1;
  next.removed.push(car.id);
  next.slots.push({ id: car.id, color: car.color });

  let gain = MATCHPARK_SCORE.exit;
  next.score += gain;

  // 凑齐三辆同色就消除。正常局面一次只会消一组；循环写法可兼容手工构造的异常状态。
  let cleared = null;
  let clearedCount = 0;
  let tripleGain = 0;
  while (true) {
    const counts = [0, 0, 0, 0];
    for (const slot of next.slots) counts[slot.color] += 1;
    const color = counts.findIndex((value) => value >= 3);
    if (color < 0) break;
    const removedIds = [];
    next.slots = next.slots.filter((slot) => {
      if (slot.color === color && removedIds.length < 3) {
        removedIds.push(slot.id);
        return false;
      }
      return true;
    });
    next.clearedIds.push(...removedIds);
    next.clearedTriples += 1;
    next.combo += 1;
    next.bestCombo = Math.max(next.bestCombo, next.combo);
    const score = matchParkTripleScore(next.combo);
    next.score += score;
    gain += score;
    tripleGain += score;
    clearedCount += 1;
    if (!cleared) cleared = { color, ids: [], score: 0 };
    cleared.ids.push(...removedIds);
    cleared.score += score;
  }
  if (!cleared) next.combo = 0;

  let winBonus = 0;
  if (matchParkCountRemaining(next) === 0) {
    next.phase = 'won';
    winBonus = matchParkLevelBonus(next.levelIndex, next.hintsUsed, next.levelTotal);
    next.score += winBonus;
    gain += winBonus;
  } else if (next.slots.length > MATCHPARK_SLOT_CAPACITY) {
    next.phase = 'failed';
  }

  return {
    state: next,
    changed: true,
    reason: null,
    car: { ...car },
    cleared,
    clearedCount,
    gain,
    winBonus,
    won: next.phase === 'won',
    failed: next.phase === 'failed',
    combo: next.combo,
  };
}

/** 使用一次提示：总分扣 20（不会低于 0）并消耗 1 次提示机会。 */
export function spendMatchParkHint(state) {
  if (!state || state.phase !== 'playing') return { state, spent: false };
  if (matchParkHintsLeft(state) <= 0) return { state, spent: false };
  const next = cloneMatchParkState(state);
  next.hintsUsed += 1;
  next.score = Math.max(0, next.score - MATCHPARK_SCORE.hint);
  return { state: next, spent: true };
}

/* ------------------------------------------------------------------ *
 * 生成：反向放置 + 带约束随机染色
 * ------------------------------------------------------------------ */

function pickWeighted(candidates, rng) {
  const weights = candidates.map((item) => 1 + 4 * item.blockCount);
  let total = 0;
  for (const weight of weights) total += weight;
  let roll = rng() * total;
  let index = 0;
  while (index < candidates.length - 1 && roll > weights[index]) {
    roll -= weights[index];
    index += 1;
  }
  return candidates[index];
}

function countBlockedByCell(order, r, c) {
  let blocked = 0;
  for (const car of order) {
    const delta = MATCHPARK_DELTAS[car.dir];
    let nr = car.r + delta[0];
    let nc = car.c + delta[1];
    while (nr >= 0 && nr < MATCHPARK_SIZE && nc >= 0 && nc < MATCHPARK_SIZE) {
      if (nr === r && nc === c) {
        blocked += 1;
        break;
      }
      if (order.some((other) => other.r === nr && other.c === nc)) break;
      nr += delta[0];
      nc += delta[1];
    }
  }
  return blocked;
}

function generatePlacement(count, rng) {
  const grid = Array.from({ length: MATCHPARK_SIZE }, () => Array(MATCHPARK_SIZE).fill(-1));
  const order = [];
  for (let placed = 0; placed < count; placed += 1) {
    const candidates = [];
    for (let r = 0; r < MATCHPARK_SIZE; r += 1) {
      for (let c = 0; c < MATCHPARK_SIZE; c += 1) {
        if (grid[r][c] !== -1) continue;
        const blockCount = countBlockedByCell(order, r, c);
        for (const dir of MATCHPARK_DIRS) {
          if (matchParkPathClear(grid, r, c, dir)) {
            candidates.push({ r, c, dir, blockCount });
          }
        }
      }
    }
    if (!candidates.length) break;
    const pick = pickWeighted(candidates, rng);
    grid[pick.r][pick.c] = order.length;
    order.push({ id: order.length, r: pick.r, c: pick.c, dir: pick.dir });
  }
  return { grid, order };
}

function encodeSlotState(counts) {
  return counts[0] + counts[1] * 3 + counts[2] * 9 + counts[3] * 27;
}

function sequentialTripleColors(n) {
  const seq = new Array(n).fill(0);
  for (let i = 0; i < n; i += 1) seq[i] = Math.floor(i / 3) % MATCHPARK_COLORS;
  return seq;
}

/**
 * 沿清场顺序 R（即反向放置顺序）随机染色：
 * - 每种颜色总数为 3 的倍数，且 4 种颜色都至少出现一次；
 * - 任意前缀的等位区占用不超过 maxSlotUse（所以 R 是一条不会溢出的清场顺序）。
 * 用带记忆化的随机 DFS 搜索；总能找到（顺序三连即可），找不到时退回确定性染色。
 */
function assignColorsAlongOrder(n, rng, maxSlotUse) {
  const cap = Math.max(2, Math.min(MATCHPARK_SLOT_CAPACITY, maxSlotUse));
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const failed = new Set();
    const seq = new Array(n).fill(-1);

    const dfs = (pos, stateCode, usedMask) => {
      if (pos === n) return stateCode === 0 && usedMask === 0b1111;
      const key = (pos * 81 + stateCode) * 16 + usedMask;
      if (failed.has(key)) return false;
      const counts = [
        stateCode % 3,
        Math.floor(stateCode / 3) % 3,
        Math.floor(stateCode / 9) % 3,
        Math.floor(stateCode / 27) % 3,
      ];
      const colors = [0, 1, 2, 3];
      for (let i = colors.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [colors[i], colors[j]] = [colors[j], colors[i]];
      }
      for (const color of colors) {
        const next = counts.slice();
        if (next[color] === 2) next[color] = 0;
        else next[color] += 1;
        const total = next[0] + next[1] + next[2] + next[3];
        if (total > cap) continue;
        if (dfs(pos + 1, encodeSlotState(next), usedMask | (1 << color))) {
          seq[pos] = color;
          return true;
        }
      }
      failed.add(key);
      return false;
    };

    if (dfs(0, 0, 0)) return seq;
  }
  return sequentialTripleColors(n);
}

function tryPlacement(count, rng) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const candidate = generatePlacement(count, rng);
    if (candidate.order.length === count) return candidate;
  }
  return null;
}

/**
 * 生成一关。rng 由调用方传入（默认 Math.random；每日挑战由宿主注入固定种子）。
 * 同一 rng 序列 + 同一 mode/levelIndex → 完全相同的关卡。
 */
export function buildMatchParkLevel(mode, levelIndex, rng = Math.random) {
  const config = matchParkLevelConfig(mode, levelIndex);
  const random = typeof rng === 'function' ? rng : Math.random;

  let placement = null;
  let count = config.count;
  while (count >= 12 && !(placement = tryPlacement(count, random))) count -= 3;
  if (!placement) {
    // 理论上不会走到这里；保底给一个 3×3 的可解盘（每种颜色 3 辆）。
    const fallbackOrder = [];
    for (let i = 0; i < 12; i += 1) {
      const r = Math.floor(i / 6) * 5;
      const c = i % 6;
      fallbackOrder.push({ id: i, r, c, dir: r === 0 ? 'up' : 'down' });
    }
    placement = {
      order: fallbackOrder,
      grid: Array.from({ length: MATCHPARK_SIZE }, () => Array(MATCHPARK_SIZE).fill(-1)),
    };
    for (const car of fallbackOrder) placement.grid[car.r][car.c] = car.id;
    count = 12;
  }

  const removalIds = placement.order.map((car) => car.id).reverse();
  const colorSeq = assignColorsAlongOrder(removalIds.length, random, config.maxSlotUse);
  const colorById = new Array(removalIds.length).fill(0);
  removalIds.forEach((id, position) => {
    colorById[id] = colorSeq[position];
  });

  const cars = placement.order.map((car) => ({
    id: car.id,
    r: car.r,
    c: car.c,
    dir: car.dir,
    color: colorById[car.id],
  }));
  const colorCounts = matchParkColorCounts(cars);
  const total = cars.length;

  return {
    mode: config.mode,
    levelIndex: config.levelIndex,
    levelTotal: MATCHPARK_LEVEL_TOTAL,
    size: MATCHPARK_SIZE,
    colors: MATCHPARK_COLORS,
    count: total,
    total,
    cars,
    grid: placement.grid,
    solution: removalIds,
    colorCounts,
    hints: config.hints,
    maxSlotUse: config.maxSlotUse,
    assist: config.assist,
  };
}

/* ------------------------------------------------------------------ *
 * 求解 / 提示
 * ------------------------------------------------------------------ */

/**
 * 从当前局面出发寻找一条能清场的驶出顺序。
 * 状态只由「剩余车辆集合」决定（等位区颜色数 = 已驶出数 mod 3），因此可以按 bitmask 记忆化。
 * 返回 { solved, order, nodes, aborted }，order 是车辆 id 的数组。
 */
export function solveMatchPark(state, options = {}) {
  const empty = { solved: false, order: [], nodes: 0, aborted: false };
  if (!state) return empty;
  if (state.phase === 'won') return { solved: true, order: [], nodes: 0, aborted: false };
  if (state.phase !== 'playing') return empty;

  const n = state.cars.length;
  if (n === 0) return { solved: true, order: [], nodes: 0, aborted: false };
  if (n > 30) return { ...empty, aborted: true };

  const budget = Math.max(1000, Math.floor(Number(options.budget) || 200000));
  const idToBit = new Map();
  state.cars.forEach((car, index) => idToBit.set(car.id, index));

  const cellToBit = new Map();
  state.cars.forEach((car, index) => cellToBit.set(car.r * state.size + car.c, index));
  const color = state.cars.map((car) => car.color);
  const total = matchParkColorCounts(state.cars);

  const blockers = new Array(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    const car = state.cars[i];
    const delta = MATCHPARK_DELTAS[car.dir];
    let nr = car.r + delta[0];
    let nc = car.c + delta[1];
    while (nr >= 0 && nr < state.size && nc >= 0 && nc < state.size) {
      const other = cellToBit.get(nr * state.size + nc);
      if (other !== undefined && other !== i) blockers[i] |= 1 << other;
      nr += delta[0];
      nc += delta[1];
    }
  }

  let mask = 0;
  const remaining = [0, 0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    const car = state.cars[i];
    if (cellId(state.grid, car.r, car.c) === car.id) {
      mask |= 1 << i;
      remaining[color[i]] += 1;
    }
  }

  const memo = new Map();
  const order = [];
  let nodes = 0;
  let aborted = false;

  const dfs = (currentMask, currentRemaining) => {
    if (currentMask === 0) return true;
    if (memo.has(currentMask)) return memo.get(currentMask);
    nodes += 1;
    if (nodes > budget) {
      aborted = true;
      return false;
    }

    const slot = [
      (total[0] - currentRemaining[0] + 3) % 3,
      (total[1] - currentRemaining[1] + 3) % 3,
      (total[2] - currentRemaining[2] + 3) % 3,
      (total[3] - currentRemaining[3] + 3) % 3,
    ];
    const totalSlots = slot[0] + slot[1] + slot[2] + slot[3];

    const candidates = [];
    for (let i = 0; i < n; i += 1) {
      if (!(currentMask & (1 << i))) continue;
      if ((currentMask & blockers[i]) !== 0) continue;
      const colorIndex = color[i];
      const clears = slot[colorIndex] === 2;
      if (!clears && totalSlots >= MATCHPARK_SLOT_CAPACITY) continue; // 这一步会溢出
      let unlocked = 0;
      for (let j = 0; j < n; j += 1) {
        if ((currentMask & (1 << j)) && (blockers[j] & (1 << i))) unlocked += 1;
      }
      candidates.push({ index: i, color: colorIndex, clears, unlocked });
    }
    candidates.sort(
      (a, b) =>
        Number(b.clears) - Number(a.clears) ||
        b.unlocked - a.unlocked ||
        a.color - b.color ||
        a.index - b.index,
    );

    for (const candidate of candidates) {
      const nextMask = currentMask & ~(1 << candidate.index);
      currentRemaining[candidate.color] -= 1;
      const solved = dfs(nextMask, currentRemaining);
      currentRemaining[candidate.color] += 1;
      if (solved) {
        order.push(state.cars[candidate.index].id);
        memo.set(currentMask, true);
        return true;
      }
      if (aborted) return false;
    }
    if (!aborted) memo.set(currentMask, false);
    return false;
  };

  const solved = dfs(mask, remaining);
  return {
    solved: solved && !aborted,
    order: order.reverse(),
    nodes,
    aborted,
  };
}

/** 提示：返回当前局面下应该点击的车辆 id；无解（或预算耗尽）时返回 null。 */
export function findMatchParkHint(state, options = {}) {
  if (!state || state.phase !== 'playing') return null;
  const result = solveMatchPark(state, options);
  if (!result.solved || !result.order.length) return null;
  return result.order[0];
}
