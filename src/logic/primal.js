export const PRIMAL_SIZE = 4;
export const PRIMAL_TARGETS = [2, 3, 4, 5, 6];

export const PRIMAL_CREATURES = [
  { level: 1, name: '苔球兽', hint: '软乎乎，刚睡醒' },
  { level: 2, name: '叶耳兽', hint: '耳朵像两片新叶' },
  { level: 3, name: '火尾狐', hint: '尾巴藏着一团暖光' },
  { level: 4, name: '云角鹿', hint: '角上挂着云朵' },
  { level: 5, name: '星纹虎', hint: '走过的地方会亮起星点' },
  { level: 6, name: '天穹兽', hint: '传说中的天空伙伴' },
];

export const PRIMAL_MODES = {
  easy: { name: '轻松', spawnCost: 2, startEnergy: 12, incomeMul: 1.2 },
  standard: { name: '挑战', spawnCost: 3, startEnergy: 8, incomeMul: 1 },
};

export const PRIMAL_TRIALS = [
  { name: '初醒的苔原', goalLevel: 3, goalCount: 1, spawns: 8, desc: '合成 1 只火尾狐' },
  { name: '云上的鹿鸣', goalLevel: 4, goalCount: 1, spawns: 14, desc: '合成 1 只云角鹿' },
  { name: '星纹的踪迹', goalLevel: 5, goalCount: 1, spawns: 22, desc: '合成 1 只星纹虎' },
  { name: '双生的云角', goalLevel: 4, goalCount: 2, spawns: 18, desc: '同时拥有 2 只云角鹿' },
  { name: '天穹之约', goalLevel: 6, goalCount: 1, spawns: 36, desc: '合成 1 只天穹兽' },
];

export const PRIMAL_TRIAL_TOTAL = 999;

export const PRIMAL_UPGRADES = [
  {
    id: 'dew',
    name: '晨露祝福',
    icon: 'sparkles',
    desc: '自动产出露珠 +35%',
    apply(state) {
      state.incomeMul *= 1.35;
    },
  },
  {
    id: 'echo',
    name: '合成回响',
    icon: 'layers',
    desc: '每次合成额外获得 2 露珠',
    apply(state) {
      state.mergeBonus += 2;
    },
  },
  {
    id: 'twin',
    name: '双生孢子',
    icon: 'leaf',
    desc: '发现神兽时 25% 概率额外出现一只',
    apply(state) {
      state.twinChance = Math.min(0.75, state.twinChance + 0.25);
    },
  },
  {
    id: 'nest',
    name: '暖巢',
    icon: 'heart',
    desc: '每关开始多获得 1 只苔球兽',
    apply(state) {
      state.extraStart += 1;
    },
  },
  {
    id: 'spring',
    name: '灵泉',
    icon: 'bolt',
    desc: '每关开始多 4 露珠',
    apply(state) {
      state.startEnergyBonus += 4;
    },
  },
  {
    id: 'omen',
    name: '预兆',
    icon: 'star',
    desc: '发现神兽时 20% 概率直接出现 2 阶',
    apply(state) {
      state.omenChance = Math.min(0.6, state.omenChance + 0.2);
    },
  },
];

// 正交方向：上、左、右、下。邻居顺序与行优先扫描一致，
// 这样自动合体时「先上、再左、再右、最后下」的配对顺序是确定的。
export const PRIMAL_DIRS = [
  [-1, 0],
  [0, -1],
  [0, 1],
  [1, 0],
];

/* ------------------------------------------------------------------ *
 * 棋盘几何：只有上下左右相邻才算相邻（对角线不算）
 * ------------------------------------------------------------------ */

export function primalNeighbors(index, size = PRIMAL_SIZE) {
  const row = Math.floor(index / size);
  const col = index % size;
  const out = [];
  for (const [dr, dc] of PRIMAL_DIRS) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < size && c >= 0 && c < size) out.push(r * size + c);
  }
  return out;
}

export function arePrimalAdjacent(a, b, size = PRIMAL_SIZE) {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b) return false;
  const ar = Math.floor(a / size);
  const ac = a % size;
  const br = Math.floor(b / size);
  const bc = b % size;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}

export function primalBoardFull(cells) {
  return cells.every(Boolean);
}

// 只有上下左右相邻、且还没到最终形态的同阶神兽才算「可合体」。
export function primalHasMerge(cells, size = PRIMAL_SIZE) {
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    if (!cell || cell.level >= PRIMAL_CREATURES.length) continue;
    const row = Math.floor(i / size);
    const col = i % size;
    if (col + 1 < size) {
      const right = cells[i + 1];
      if (right && right.level === cell.level) return true;
    }
    if (row + 1 < size) {
      const down = cells[i + size];
      if (down && down.level === cell.level) return true;
    }
  }
  return false;
}

export function primalIsStable(cells, size = PRIMAL_SIZE) {
  return !primalHasMerge(cells, size);
}

// 棋盘上是否存在「任意两只同阶（未满阶）神兽」——不要求现在相邻。
// 发现次数用完后，只有这种同阶对才能靠滑动凑到一起继续合体。
export function primalHasMergePair(cells) {
  const counts = new Map();
  for (const cell of cells) {
    if (!cell || cell.level >= PRIMAL_CREATURES.length) continue;
    const count = (counts.get(cell.level) || 0) + 1;
    if (count >= 2) return true;
    counts.set(cell.level, count);
  }
  return false;
}

// 是否还有「滑到相邻空格」这种合法操作。
export function primalHasMove(cells, size = PRIMAL_SIZE) {
  for (let i = 0; i < cells.length; i += 1) {
    if (!cells[i]) continue;
    for (const j of primalNeighbors(i, size)) {
      if (!cells[j]) return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ *
 * 自动合体：相邻同阶 -> 下一阶，反复扫描直到稳定
 * ------------------------------------------------------------------ */

/**
 * 把棋盘上所有正交相邻的同阶神兽自动合体，直到没有可合的相邻对。
 *
 * 规则：
 * - 每一轮同时结算互不重叠的相邻同阶对（行优先扫描，先看右边再看下边）。
 * - 默认合并结果落在行优先靠后的那一格；如果 options.priority 里给了
 *   「触发格」（刚发现或刚滑入的那一格），结果优先落在触发格，并且
 *   触发格会在后续轮次里继续吸收相邻的同阶神兽（连锁进化）。
 * - 最高阶（6 阶）不再参与合体。
 *
 * 纯函数：不会修改传入的 cells。
 */
export function resolvePrimalMerges(cells, options = {}) {
  const size = options.size || PRIMAL_SIZE;
  const priority = new Set(Array.isArray(options.priority) ? options.priority : []);
  const maxLevel = PRIMAL_CREATURES.length;
  let next = cells.slice();
  const events = [];
  let gained = 0;
  let waves = 0;

  for (let guard = 0; guard < 64; guard += 1) {
    const used = new Set();
    const pairs = [];
    for (let i = 0; i < next.length; i += 1) {
      if (used.has(i)) continue;
      const cell = next[i];
      if (!cell || cell.level >= maxLevel) continue;
      for (const j of primalNeighbors(i, size)) {
        // 只从行优先靠前的格子发起配对，保证每对只被考虑一次。
        if (j <= i || used.has(j)) continue;
        const other = next[j];
        if (!other || other.level !== cell.level || other.level >= maxLevel) continue;
        pairs.push([i, j]);
        used.add(i);
        used.add(j);
        break;
      }
    }
    if (!pairs.length) break;

    waves += 1;
    for (const [a, b] of pairs) {
      const level = next[a].level + 1;
      const aPriority = priority.has(a);
      const bPriority = priority.has(b);
      // 只有 a 是触发格时结果才留在 a；其余情况都落在 b（行优先靠后）。
      const survivor = aPriority && !bPriority ? a : b;
      const loser = survivor === a ? b : a;
      const id = next[survivor].id;
      next[survivor] = { level, id };
      next[loser] = null;
      const event = {
        from: loser,
        to: survivor,
        level,
        gained: level * level * 10,
        wave: waves,
      };
      events.push(event);
      gained += event.gained;
    }
  }

  const highest = events.reduce((best, event) => Math.max(best, event.level), 1);
  return {
    cells: next,
    events,
    gained,
    merges: events.length,
    waves,
    maxLevel: highest,
  };
}

/* ------------------------------------------------------------------ *
 * 开局摆放
 * ------------------------------------------------------------------ */

function randomPoolIndex(pool, rng) {
  const raw = Math.floor(rng() * pool.length);
  return pool[Math.max(0, Math.min(pool.length - 1, raw))];
}

// 开局尽量把初始神兽摆成互不相邻，保证开局棋盘就是稳定状态。
// 暖巢叠了很多层、非相邻位置不够用时，才退回任意空格（随后会自动结算连锁）。
function pickStartIndexes(count, rng = Math.random) {
  const total = PRIMAL_SIZE * PRIMAL_SIZE;
  const taken = new Set();
  const chosen = [];
  for (let k = 0; k < count; k += 1) {
    const spaced = [];
    for (let i = 0; i < total; i += 1) {
      if (taken.has(i)) continue;
      if (primalNeighbors(i).some((j) => taken.has(j))) continue;
      spaced.push(i);
    }
    let pool = spaced;
    if (!pool.length) {
      pool = [];
      for (let i = 0; i < total; i += 1) if (!taken.has(i)) pool.push(i);
    }
    if (!pool.length) break;
    const index = randomPoolIndex(pool, rng);
    taken.add(index);
    chosen.push(index);
  }
  return chosen;
}

export function createPrimalState(mode = 'easy', rng = Math.random) {
  const cfg = PRIMAL_MODES[mode] || PRIMAL_MODES.easy;
  const cells = Array(PRIMAL_SIZE * PRIMAL_SIZE).fill(null);
  const startIndexes = pickStartIndexes(3, rng);
  let nextId = 1;
  for (const index of startIndexes) {
    cells[index] = { level: 1, id: nextId++ };
  }
  return {
    cells,
    energy: cfg.startEnergy,
    score: 0,
    maxLevel: 1,
    merges: 0,
    spawns: 0,
    nextId,
    selected: null,
    finished: false,
    elapsed: 0,
  };
}

export function getPrimalTrial(index) {
  const safe = Math.max(0, Math.min(PRIMAL_TRIAL_TOTAL - 1, Math.floor(index)));
  if (safe < PRIMAL_TRIALS.length) return PRIMAL_TRIALS[safe];
  // Every tenth trial is a 天穹王座 boss: two max-tier creatures at once,
  // with a bigger discovery quota and an extra clear bonus.
  if ((safe + 1) % 10 === 0) {
    const bossIndex = Math.floor((safe - 9) / 10);
    return {
      name: `天穹王座 · 第 ${bossIndex + 1} 阶`,
      goalLevel: 6,
      goalCount: 2,
      spawns: 64 + bossIndex * 8,
      desc: '同时拥有 2 只天穹兽',
      boss: true,
    };
  }
  // Endless replay: cycle the three harder trial shapes and slowly add more
  // discovery quota. The player's accumulated blessings carry the scaling.
  const loop = safe - PRIMAL_TRIALS.length;
  const templates = PRIMAL_TRIALS.slice(2);
  const base = templates[loop % templates.length];
  const cycle = Math.floor(loop / templates.length);
  return {
    ...base,
    name: `${base.name} · 回响 ${cycle + 1}`,
    spawns: base.spawns + cycle * 4,
  };
}

export function primalTrialMet(cells, trial) {
  if (!trial) return false;
  let count = 0;
  for (const cell of cells) {
    if (!cell) continue;
    if (trial.goalCount > 1 ? cell.level === trial.goalLevel : cell.level >= trial.goalLevel) count += 1;
  }
  return count >= trial.goalCount;
}

export function primalTrialProgress(cells, trial) {
  if (!trial) return 0;
  return cells.reduce((sum, cell) => {
    if (!cell) return sum;
    const matches = trial.goalCount > 1 ? cell.level === trial.goalLevel : cell.level >= trial.goalLevel;
    return sum + (matches ? 1 : 0);
  }, 0);
}

/**
 * 试炼目标进度引导：把「离目标还差多少」算成可直接展示的数字。
 * - 单一目标（合成 1 只 N 阶）：按棋盘最高阶算还差几阶（gapLevels）。
 * - 多只目标（同时拥有 N 只 M 阶）：按还差几只（remaining）算。
 * 目标已达成时 met=true、remaining=0、gapLevels=0。
 */
export function primalGoalGuide(cells, trial) {
  if (!trial) return null;
  const progress = primalTrialProgress(cells, trial);
  const met = primalTrialMet(cells, trial);
  const goalLevel = trial.goalLevel;
  const goalCount = trial.goalCount;
  const remaining = Math.max(0, goalCount - progress);
  const highestLevel = cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 0), 0);
  const gapLevels = met ? 0 : Math.max(0, goalLevel - highestLevel);
  return { progress, met, remaining, highestLevel, goalLevel, goalCount, gapLevels };
}

/**
 * 连锁进化路径：把一轮合体事件按 wave 归并，返回每一波达到的最高阶，
 * 用来展示「火尾狐 → 云角鹿 → 星纹虎」这样的连锁链。
 */
export function primalChainPath(events) {
  const byWave = new Map();
  for (const event of events || []) {
    const wave = Math.max(1, Math.floor(event.wave || 1));
    const level = Math.max(0, Math.floor(event.level || 0));
    if (!level) continue;
    byWave.set(wave, Math.max(byWave.get(wave) || 0, level));
  }
  return [...byWave.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, level]) => level);
}

// 过关奖励：第 n 关基础 100*n 分，Boss 关额外 +300。
export function primalClearBonus(trialIndex, trial = getPrimalTrial(trialIndex)) {
  const safeIndex = Math.max(0, Math.floor(Number(trialIndex) || 0));
  return 100 * (safeIndex + 1) + (trial && trial.boss ? 300 : 0);
}

/* ------------------------------------------------------------------ *
 * 失败判定
 * ------------------------------------------------------------------ */

/**
 * 返回当前棋盘「为什么失败」；还能继续玩则返回 null。
 * - full：棋盘被填满，且没有相邻同阶可以自动合体（稳定状态下就是填满）。
 * - no-moves：发现次数用完，棋盘上也没有可滑动的相邻空格。
 * - no-pairs：发现次数用完，棋盘上已经没有两只同阶（未满阶）神兽可以凑到一起合体，
 *   再怎么滑也不会有进展。
 * 注意：如果棋盘上还有相邻同阶，自动合体会先结算，不算失败。
 */
export function primalFailReason(cells, spawnsLeft) {
  if (primalHasMerge(cells)) return null;
  if (primalBoardFull(cells)) return 'full';
  if (spawnsLeft <= 0) {
    if (!primalHasMove(cells)) return 'no-moves';
    if (!primalHasMergePair(cells)) return 'no-pairs';
  }
  return null;
}

export function primalTrialOutcome(cells, trial, spawnsLeft) {
  if (primalTrialMet(cells, trial)) return 'cleared';
  if (primalFailReason(cells, spawnsLeft)) return 'failed';
  return 'playing';
}

/* ------------------------------------------------------------------ *
 * 祝福
 * ------------------------------------------------------------------ */

export function applyPrimalUpgrade(state, id) {
  const upgrade = PRIMAL_UPGRADES.find((item) => item.id === id);
  if (!upgrade) return false;
  upgrade.apply(state);
  state.upgrades = state.upgrades || {};
  state.upgrades[id] = (state.upgrades[id] || 0) + 1;
  return true;
}

export function getPrimalUpgradeChoices(state, rng = Math.random) {
  const pool = [...PRIMAL_UPGRADES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function createPrimalTrialState(mode = 'easy', trialIndex = 0, upgrades = [], rng = Math.random) {
  const cfg = PRIMAL_MODES[mode] || PRIMAL_MODES.easy;
  const trial = getPrimalTrial(trialIndex);
  const state = {
    mode,
    trialIndex: Math.max(0, Math.min(PRIMAL_TRIAL_TOTAL - 1, trialIndex)),
    trial,
    cells: Array(PRIMAL_SIZE * PRIMAL_SIZE).fill(null),
    energy: 0,
    score: 0,
    maxLevel: 1,
    merges: 0,
    spawns: 0,
    spawnsLeft: trial.spawns,
    spawnsTotal: trial.spawns,
    nextId: 1,
    selected: null,
    finished: false,
    elapsed: 0,
    incomeMul: 1,
    mergeBonus: 0,
    twinChance: 0,
    extraStart: 0,
    startEnergyBonus: 0,
    omenChance: 0,
    upgrades: {},
    phase: 'playing',
  };
  for (const id of upgrades) applyPrimalUpgrade(state, id);
  state.energy = cfg.startEnergy + state.startEnergyBonus;

  const startCount = Math.max(1, 3 + state.extraStart);
  const startIndexes = pickStartIndexes(startCount, rng);
  for (const index of startIndexes) {
    state.cells[index] = { level: 1, id: state.nextId++ };
  }

  // 开局通常互不相邻；只有暖巢叠到非相邻位置不够用时，才会触发开局连锁。
  const setup = resolvePrimalMerges(state.cells);
  if (setup.merges > 0) {
    state.cells = setup.cells;
    state.score += setup.gained;
    state.merges += setup.merges;
    state.maxLevel = Math.max(state.maxLevel, setup.maxLevel);
    if (state.mergeBonus > 0) {
      state.energy = Math.min(99, state.energy + state.mergeBonus * setup.merges);
    }
  }
  return state;
}

export function getPrimalStage(maxLevel) {
  const achieved = PRIMAL_TARGETS.filter((target) => maxLevel >= target).length;
  return {
    achieved,
    target: PRIMAL_TARGETS[achieved] ?? null,
    complete: achieved >= PRIMAL_TARGETS.length,
  };
}

export function getPrimalCreature(level) {
  return PRIMAL_CREATURES[Math.max(0, Math.min(PRIMAL_CREATURES.length - 1, level - 1))];
}

/* ------------------------------------------------------------------ *
 * 滑动：只能滑到上下左右相邻的空格
 * ------------------------------------------------------------------ */

export function movePrimalCreature(cells, from, to, size = PRIMAL_SIZE) {
  if (from === to) return { ok: false, reason: 'same', cells };
  const source = cells[from];
  if (!source) return { ok: false, reason: 'empty', cells };
  if (cells[to]) return { ok: false, reason: 'occupied', cells };
  if (!arePrimalAdjacent(from, to, size)) return { ok: false, reason: 'not-adjacent', cells };
  const next = cells.slice();
  next[to] = source;
  next[from] = null;
  return { ok: true, cells: next, from, to };
}

/**
 * 玩家滑动一步：把 from 的神兽滑到相邻空格 to，随后自动结算所有相邻同阶合体
 * （刚滑入的格子是触发格，会优先吸收相邻同阶并连锁进化）。
 * 纯函数：不修改 state，返回结果增量交给界面应用。
 */
export function slidePrimalCreature(state, from, to) {
  if (!state || (state.phase && state.phase !== 'playing')) return { ok: false, reason: 'phase' };
  const fromIndex = Number(from);
  const toIndex = Number(to);
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return { ok: false, reason: 'invalid' };
  const moved = movePrimalCreature(state.cells, fromIndex, toIndex);
  if (!moved.ok) return { ok: false, reason: moved.reason };

  const source = state.cells[fromIndex];
  const resolved = resolvePrimalMerges(moved.cells, { priority: [toIndex] });
  const merges = resolved.merges;
  const energy = Math.min(99, state.energy + (state.mergeBonus || 0) * merges);
  const maxLevel = resolved.cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 1), 1);
  // 图鉴要把连锁里「出现过又被继续合掉」的中间形态也点亮。
  const codexLevels = [
    ...new Set([
      ...resolved.cells.filter(Boolean).map((cell) => cell.level),
      ...resolved.events.map((event) => event.level),
      source.level,
    ]),
  ];
  return {
    ok: true,
    cells: resolved.cells,
    events: resolved.events,
    gained: resolved.gained,
    merges,
    waves: resolved.waves,
    maxLevel,
    energy,
    codexLevels,
    moved: { from: fromIndex, to: toIndex, level: source.level, id: source.id },
  };
}

/* ------------------------------------------------------------------ *
 * 发现神兽：随机落在任意空位，随后自动结算合体
 * ------------------------------------------------------------------ */

export function spawnPrimalCreature(cells, nextId, rng = Math.random, level = 1) {
  const empty = [];
  for (let i = 0; i < cells.length; i += 1) {
    if (!cells[i]) empty.push(i);
  }
  if (!empty.length) return { ok: false, reason: 'full' };
  const index = randomPoolIndex(empty, rng);
  const next = cells.slice();
  next[index] = { level, id: nextId };
  return { ok: true, cells: next, index, id: nextId, level };
}

/**
 * 一次「发现神兽」行动：消耗 1 次发现配额与露珠，随机落一只（预兆可能 2 阶），
 * 双生孢子可能额外再落一只；每只落点都会立刻自动合体并连锁到稳定。
 * 纯函数：不修改 state。
 */
export function spawnPrimalWithUpgrades(state, rng = Math.random) {
  if (!state || (state.phase && state.phase !== 'playing')) return { ok: false, reason: 'phase' };
  if (state.spawnsLeft <= 0) return { ok: false, reason: 'no-spawns' };
  if (primalBoardFull(state.cells)) return { ok: false, reason: 'full' };
  const cfg = PRIMAL_MODES[state.mode] || PRIMAL_MODES.easy;
  if (state.energy < cfg.spawnCost) return { ok: false, reason: 'energy' };

  let cells = state.cells;
  let nextId = state.nextId;
  const spawned = [];
  const events = [];
  let gained = 0;
  let merges = 0;
  let waves = 0;

  const firstLevel = rng() < (state.omenChance || 0) ? 2 : 1;
  const first = spawnPrimalCreature(cells, nextId, rng, firstLevel);
  if (!first.ok) return { ok: false, reason: first.reason };
  nextId += 1;
  cells = first.cells;
  spawned.push({ index: first.index, level: first.level, id: first.id });

  let resolved = resolvePrimalMerges(cells, { priority: [first.index] });
  cells = resolved.cells;
  events.push(...resolved.events);
  gained += resolved.gained;
  merges += resolved.merges;
  waves = Math.max(waves, resolved.waves);

  let extra = 0;
  if (rng() < (state.twinChance || 0)) {
    const second = spawnPrimalCreature(cells, nextId, rng, 1);
    if (second.ok) {
      nextId += 1;
      extra = 1;
      cells = second.cells;
      spawned.push({ index: second.index, level: second.level, id: second.id });
      resolved = resolvePrimalMerges(cells, { priority: [second.index] });
      cells = resolved.cells;
      events.push(...resolved.events);
      gained += resolved.gained;
      merges += resolved.merges;
      waves = Math.max(waves, resolved.waves);
    }
  }

  const maxLevel = cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 1), 1);
  const codexLevels = [
    ...new Set([
      ...cells.filter(Boolean).map((cell) => cell.level),
      ...events.map((event) => event.level),
      ...spawned.map((item) => item.level),
    ]),
  ];
  return {
    ok: true,
    cells,
    nextId,
    spawned,
    events,
    gained,
    merges,
    waves,
    maxLevel,
    energy: Math.min(99, state.energy - cfg.spawnCost + (state.mergeBonus || 0) * merges),
    spawnsLeft: state.spawnsLeft - 1,
    extra,
    codexLevels,
  };
}

/* ------------------------------------------------------------------ *
 * 提示：找一步「滑完就能自动合体」的走法
 * ------------------------------------------------------------------ */

/**
 * 在所有合法的「滑到相邻空格」里，找一步滑完能触发自动合体的走法。
 * 优先：能直接达成试炼目标 > 目标进度更高 > 合体得分更高；并列时取行优先靠前的。
 * 对「同时拥有 N 只」的试炼，会跳过会把目标神兽合掉、反而降低进度的走法。
 */
export function findPrimalMergeMove(cells, options = {}) {
  const trial = options.trial || null;
  const size = options.size || PRIMAL_SIZE;
  const before = trial ? primalTrialProgress(cells, trial) : 0;
  let best = null;
  for (let from = 0; from < cells.length; from += 1) {
    const cell = cells[from];
    if (!cell) continue;
    for (const to of primalNeighbors(from, size)) {
      if (cells[to]) continue;
      const moved = movePrimalCreature(cells, from, to, size);
      if (!moved.ok) continue;
      const resolved = resolvePrimalMerges(moved.cells, { priority: [to], size });
      if (resolved.merges <= 0) continue;
      let meets = false;
      let progressAfter = 0;
      if (trial) {
        meets = primalTrialMet(resolved.cells, trial);
        progressAfter = primalTrialProgress(resolved.cells, trial);
        if (!meets && progressAfter < before) continue;
      }
      const score = (meets ? 1_000_000 : 0) + progressAfter * 1000 + resolved.gained;
      const candidate = {
        from,
        to,
        level: cell.level,
        gained: resolved.gained,
        merges: resolved.merges,
        waves: resolved.waves,
        meetsGoal: meets,
        score,
      };
      const better =
        !best ||
        candidate.score > best.score ||
        (candidate.score === best.score &&
          (candidate.from < best.from || (candidate.from === best.from && candidate.to < best.to)));
      if (better) best = candidate;
    }
  }
  return best;
}

export function primalIncomeRate(cells, mode = 'easy', bonusMul = 1) {
  const cfg = PRIMAL_MODES[mode] || PRIMAL_MODES.easy;
  const totalLevels = cells.reduce((sum, cell) => sum + (cell ? cell.level : 0), 0);
  return totalLevels * 0.22 * cfg.incomeMul * bonusMul;
}

export function primalBoardCounts(cells) {
  const counts = Array(PRIMAL_CREATURES.length + 1).fill(0);
  for (const cell of cells) {
    if (cell) counts[Math.min(cell.level, PRIMAL_CREATURES.length)] += 1;
  }
  return counts;
}

export function formatPrimalTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
