/**
 * 原始超进化 · 逻辑层
 *
 * 对齐调研（docs/research.md / docs/research-2026-12-25.md）的合成进化玩法：
 * - 拖拽（或点选）两只同阶神兽合体，进化到下一阶；
 * - 每只神兽自动产出露珠，用露珠「发现神兽」在空格召唤当前试炼的初始神兽；
 * - 一条从单细胞一路到太空殖民者的 12 阶进化链；
 * - 试炼目标 + 三选一进化祝福；棋盘填满且没有可合体的同阶对即失败。
 *
 * 纯逻辑，不依赖 DOM；随机源可注入，方便每日种子与测试。
 */

export const PRIMAL_SIZE = 4;
export const PRIMAL_TRIAL_TOTAL = 999;

/** 12 阶进化链：单细胞 → 原始人 → 现代人 → 电子人 → 太空殖民者。 */
export const PRIMAL_CREATURES = [
  { level: 1, name: '微尘菌', hint: '一小团刚醒来的原始生命' },
  { level: 2, name: '单细胞', hint: '会自己游动的小生命' },
  { level: 3, name: '绿藻球', hint: '晒晒太阳就鼓起来' },
  { level: 4, name: '小水母', hint: '透明伞盖，慢悠悠地飘' },
  { level: 5, name: '小鱼苗', hint: '第一次学会摆尾' },
  { level: 6, name: '小青蛙', hint: '从水里跳上陆地' },
  { level: 7, name: '小蜥蜴', hint: '晒着太阳长出鳞片' },
  { level: 8, name: '小猿猴', hint: '会使用树枝的小机灵' },
  { level: 9, name: '原始人', hint: '第一次点起篝火' },
  { level: 10, name: '现代人', hint: '开始造工具、盖房子' },
  { level: 11, name: '电子人', hint: '半身电路，半身心跳' },
  { level: 12, name: '太空殖民者', hint: '把进化的下一站放到星海' },
];

export const PRIMAL_MODES = {
  easy: { name: '轻松', spawnCost: 2, startEnergy: 12, incomeMul: 1.2 },
  standard: { name: '挑战', spawnCost: 3, startEnergy: 8, incomeMul: 1 },
};

/**
 * 11 个手写试炼 + 之后循环回响；每 10 个试炼出现一次「星海王座」Boss。
 * spawnLevel 是当前试炼「发现神兽」的初始阶数：越往后开局神兽越高阶，
 * 否则从 1 阶合成到 12 阶需要的发现次数会指数爆炸。
 */
export const PRIMAL_TRIALS = [
  { name: '微尘初醒', goalLevel: 3, goalCount: 1, spawns: 8, spawnLevel: 1, desc: '合成 1 只绿藻球' },
  { name: '水母漂游', goalLevel: 4, goalCount: 1, spawns: 12, spawnLevel: 1, desc: '合成 1 只小水母' },
  { name: '鱼苗摆尾', goalLevel: 5, goalCount: 1, spawns: 12, spawnLevel: 2, desc: '合成 1 只小鱼苗' },
  { name: '双生水母', goalLevel: 4, goalCount: 2, spawns: 10, spawnLevel: 2, desc: '同时拥有 2 只小水母' },
  { name: '青蛙上岸', goalLevel: 6, goalCount: 1, spawns: 12, spawnLevel: 3, desc: '合成 1 只小青蛙' },
  { name: '蜥蜴晒背', goalLevel: 7, goalCount: 1, spawns: 18, spawnLevel: 3, desc: '合成 1 只小蜥蜴' },
  { name: '猿猴拾枝', goalLevel: 8, goalCount: 1, spawns: 16, spawnLevel: 4, desc: '合成 1 只小猿猴' },
  { name: '篝火初燃', goalLevel: 9, goalCount: 1, spawns: 18, spawnLevel: 5, desc: '合成 1 只原始人' },
  { name: '工具时代', goalLevel: 10, goalCount: 1, spawns: 20, spawnLevel: 6, desc: '合成 1 只现代人' },
  { name: '电子心跳', goalLevel: 11, goalCount: 1, spawns: 22, spawnLevel: 7, desc: '合成 1 只电子人' },
  { name: '星海启程', goalLevel: 12, goalCount: 1, spawns: 24, spawnLevel: 8, desc: '合成 1 只太空殖民者' },
];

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
    desc: '每次合体额外获得 2 露珠',
    apply(state) {
      state.mergeBonus += 2;
    },
  },
  {
    id: 'twin',
    name: '双生孢子',
    icon: 'leaf',
    desc: '发现神兽时 25% 概率额外出现一只同阶',
    apply(state) {
      state.twinChance = Math.min(0.75, state.twinChance + 0.25);
    },
  },
  {
    id: 'nest',
    name: '暖巢',
    icon: 'heart',
    desc: '每关开始多获得 1 只初始神兽',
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
    desc: '发现神兽时 20% 概率直接高 1 阶',
    apply(state) {
      state.omenChance = Math.min(0.6, state.omenChance + 0.2);
    },
  },
];

/** 离线收益：离开 5 分钟起，每 5 分钟攒 2 露珠，封顶 40。 */
export const PRIMAL_OFFLINE_MIN_MS = 5 * 60 * 1000;
export const PRIMAL_OFFLINE_CAP = 40;

export function primalOfflineBonus(elapsedMs) {
  const ms = Math.max(0, Number(elapsedMs) || 0);
  if (ms < PRIMAL_OFFLINE_MIN_MS) return 0;
  const minutes = Math.floor(ms / 60000);
  return Math.min(PRIMAL_OFFLINE_CAP, Math.floor(minutes / 5) * 2);
}

/* ------------------------------------------------------------------ *
 * 基础查询
 * ------------------------------------------------------------------ */

export function getPrimalCreature(level) {
  return PRIMAL_CREATURES[Math.max(0, Math.min(PRIMAL_CREATURES.length - 1, Math.floor(Number(level) || 1) - 1))];
}

export function primalBoardFull(cells) {
  return cells.every(Boolean);
}

/** 棋盘上是否存在两只同阶（且未满阶）神兽可以合体。 */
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

/** 兼容旧命名：现在「可合体」= 任意两只同阶。 */
export function primalHasMerge(cells) {
  return primalHasMergePair(cells);
}

export function primalIsStable(cells) {
  return !primalHasMergePair(cells);
}

export function primalBoardCounts(cells) {
  const counts = Array(PRIMAL_CREATURES.length + 1).fill(0);
  for (const cell of cells) {
    if (cell) counts[Math.min(cell.level, PRIMAL_CREATURES.length)] += 1;
  }
  return counts;
}

/** 某一关的试炼：前 11 个手写，之后回响循环，每 10 个出现一次 Boss。 */
export function getPrimalTrial(index) {
  const safe = Math.max(0, Math.min(PRIMAL_TRIAL_TOTAL - 1, Math.floor(Number(index) || 0)));
  if (safe < PRIMAL_TRIALS.length) return PRIMAL_TRIALS[safe];
  if ((safe + 1) % 10 === 0) {
    const bossIndex = Math.floor((safe - 19) / 10);
    return {
      name: `星海王座 · 第 ${bossIndex + 1} 阶`,
      goalLevel: 12,
      goalCount: 2,
      spawns: 34 + bossIndex * 6,
      spawnLevel: 8,
      desc: '同时拥有 2 只太空殖民者',
      boss: true,
    };
  }
  const loop = safe - PRIMAL_TRIALS.length;
  const templates = PRIMAL_TRIALS.slice(4);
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

/* ------------------------------------------------------------------ *
 * 开局
 * ------------------------------------------------------------------ */

function randomPoolIndex(pool, rng) {
  const raw = Math.floor(rng() * pool.length);
  return pool[Math.max(0, Math.min(pool.length - 1, raw))];
}

function pickStartIndexes(count, rng = Math.random) {
  const pool = Array.from({ length: PRIMAL_SIZE * PRIMAL_SIZE }, (_, index) => index);
  const chosen = [];
  for (let k = 0; k < count && pool.length; k += 1) {
    const raw = Math.floor(rng() * pool.length);
    const at = Math.max(0, Math.min(pool.length - 1, raw));
    chosen.push(pool[at]);
    pool.splice(at, 1);
  }
  return chosen;
}

export function createPrimalTrialState(mode = 'easy', trialIndex = 0, upgrades = [], rng = Math.random) {
  const canonicalMode = mode === 'standard' ? 'standard' : 'easy';
  const cfg = PRIMAL_MODES[canonicalMode];
  const trial = getPrimalTrial(trialIndex);
  const spawnLevel = Math.max(1, Math.min(PRIMAL_CREATURES.length - 1, trial.spawnLevel || 1));
  const state = {
    mode: canonicalMode,
    trialIndex: Math.max(0, Math.min(PRIMAL_TRIAL_TOTAL - 1, Math.floor(Number(trialIndex) || 0))),
    trial,
    cells: Array(PRIMAL_SIZE * PRIMAL_SIZE).fill(null),
    energy: 0,
    score: 0,
    maxLevel: spawnLevel,
    merges: 0,
    spawns: 0,
    spawnsLeft: trial.spawns,
    spawnsTotal: trial.spawns,
    spawnLevel,
    spawnCost: cfg.spawnCost + (spawnLevel - 1) * 2,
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
  state.spawnCost = cfg.spawnCost + (state.spawnLevel - 1) * 2;
  state.energy = cfg.startEnergy + state.startEnergyBonus;
  const startCount = Math.max(1, 3 + state.extraStart);
  for (const index of pickStartIndexes(startCount, rng)) {
    state.cells[index] = { level: state.spawnLevel, id: state.nextId++ };
  }
  return state;
}

export function createPrimalState(mode = 'easy', rng = Math.random) {
  return createPrimalTrialState(mode, 0, [], rng);
}

/* ------------------------------------------------------------------ *
 * 合体：拖拽 / 点选两只同阶神兽 -> 下一阶
 * ------------------------------------------------------------------ */

export function primalCanMerge(cells, from, to) {
  if (!Array.isArray(cells)) return false;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from === to) return false;
  const a = cells[from];
  const b = cells[to];
  return Boolean(a && b && a.level === b.level && a.level < PRIMAL_CREATURES.length);
}

/**
 * 把 from 的神兽拖到 to 的同阶神兽上完成合体：两格合并为 to 格上的下一阶神兽，
 * from 变成空格。纯函数：不修改 state，返回增量交给界面应用。
 */
export function primalMergePair(state, from, to) {
  if (!state || (state.phase && state.phase !== 'playing')) return { ok: false, reason: 'phase' };
  const a = Number(from);
  const b = Number(to);
  if (!Number.isInteger(a) || !Number.isInteger(b)) return { ok: false, reason: 'invalid' };
  if (a === b) return { ok: false, reason: 'same' };
  const cells = state.cells;
  if (!cells[a] || !cells[b]) return { ok: false, reason: 'empty' };
  if (cells[a].level !== cells[b].level) return { ok: false, reason: 'level' };
  if (cells[a].level >= PRIMAL_CREATURES.length) return { ok: false, reason: 'max' };
  const level = cells[a].level + 1;
  const next = cells.slice();
  const target = next[b];
  next[b] = { level, id: target.id };
  next[a] = null;
  const gained = level * level * 10;
  const energy = Math.min(99, state.energy + (state.mergeBonus || 0));
  return {
    ok: true,
    cells: next,
    from: a,
    to: b,
    mergedLevel: level,
    gained,
    merges: 1,
    maxLevel: level,
    energy,
    codexLevels: [...new Set([cells[a].level, level])],
  };
}

/* ------------------------------------------------------------------ *
 * 发现神兽：消耗露珠与发现配额，在任意空格召唤当前试炼的初始阶神兽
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

export function spawnPrimalWithUpgrades(state, rng = Math.random) {
  if (!state || (state.phase && state.phase !== 'playing')) return { ok: false, reason: 'phase' };
  if (state.spawnsLeft <= 0) return { ok: false, reason: 'no-spawns' };
  if (primalBoardFull(state.cells)) return { ok: false, reason: 'full' };
  const cost = state.spawnCost ?? (PRIMAL_MODES[state.mode] || PRIMAL_MODES.easy).spawnCost;
  if (state.energy < cost) return { ok: false, reason: 'energy' };

  let cells = state.cells;
  let nextId = state.nextId;
  const spawned = [];
  const baseLevel = Math.max(1, Math.min(PRIMAL_CREATURES.length - 1, state.spawnLevel || 1));
  const firstLevel =
    rng() < (state.omenChance || 0) ? Math.min(PRIMAL_CREATURES.length, baseLevel + 1) : baseLevel;
  const first = spawnPrimalCreature(cells, nextId, rng, firstLevel);
  if (!first.ok) return { ok: false, reason: first.reason };
  nextId += 1;
  cells = first.cells;
  spawned.push({ index: first.index, level: first.level, id: first.id });

  let extra = 0;
  if (rng() < (state.twinChance || 0)) {
    const second = spawnPrimalCreature(cells, nextId, rng, baseLevel);
    if (second.ok) {
      nextId += 1;
      extra = 1;
      cells = second.cells;
      spawned.push({ index: second.index, level: second.level, id: second.id });
    }
  }

  const maxLevel = cells.reduce((best, cell) => Math.max(best, cell ? cell.level : 1), 1);
  return {
    ok: true,
    cells,
    nextId,
    spawned,
    gained: 0,
    merges: 0,
    maxLevel,
    energy: Math.min(99, state.energy - cost),
    spawnsLeft: state.spawnsLeft - 1,
    extra,
    codexLevels: [...new Set([...cells.filter(Boolean).map((cell) => cell.level), ...spawned.map((item) => item.level)])],
  };
}

/* ------------------------------------------------------------------ *
 * 提示 / 失败 / 产出
 * ------------------------------------------------------------------ */

/**
 * 找一步合体：优先直接达成试炼目标 > 目标进度更高 > 合体得分更高；
 * 并列时取行优先靠前的一对。对「同时拥有 N 只」的试炼，跳过会把目标神兽合掉、
 * 反而降低进度的走法。
 */
export function findPrimalMergeMove(cells, options = {}) {
  const trial = options.trial || null;
  const before = trial ? primalTrialProgress(cells, trial) : 0;
  let best = null;
  for (let i = 0; i < cells.length; i += 1) {
    const a = cells[i];
    if (!a || a.level >= PRIMAL_CREATURES.length) continue;
    for (let j = i + 1; j < cells.length; j += 1) {
      const b = cells[j];
      if (!b || b.level !== a.level) continue;
      const next = cells.slice();
      next[j] = { level: a.level + 1, id: b.id };
      next[i] = null;
      const meets = trial ? primalTrialMet(next, trial) : false;
      const progressAfter = trial ? primalTrialProgress(next, trial) : 0;
      if (trial && !meets && progressAfter < before) continue;
      const gained = (a.level + 1) * (a.level + 1) * 10;
      const score = (meets ? 1_000_000 : 0) + progressAfter * 1000 + gained;
      const candidate = { from: i, to: j, level: a.level, gained, meetsGoal: meets, score };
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

/**
 * 返回当前棋盘「为什么失败」；还能继续玩则返回 null。
 * - full：棋盘被填满，且没有两只同阶可以合体。
 * - no-pairs：发现次数用完，棋盘上也没有两只同阶可以合体。
 */
export function primalFailReason(cells, spawnsLeft) {
  if (primalHasMergePair(cells)) return null;
  if (primalBoardFull(cells)) return 'full';
  if (spawnsLeft <= 0) return 'no-pairs';
  return null;
}

export function primalTrialOutcome(cells, trial, spawnsLeft) {
  if (primalTrialMet(cells, trial)) return 'cleared';
  if (primalFailReason(cells, spawnsLeft)) return 'failed';
  return 'playing';
}

export function primalClearBonus(trialIndex, trial = getPrimalTrial(trialIndex)) {
  const safeIndex = Math.max(0, Math.floor(Number(trialIndex) || 0));
  return 100 * (safeIndex + 1) + (trial && trial.boss ? 300 : 0);
}

export function primalIncomeRate(cells, mode = 'easy', bonusMul = 1) {
  const cfg = PRIMAL_MODES[mode] || PRIMAL_MODES.easy;
  const totalLevels = cells.reduce((sum, cell) => sum + (cell ? cell.level : 0), 0);
  return totalLevels * 0.22 * cfg.incomeMul * bonusMul;
}

export function formatPrimalTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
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
