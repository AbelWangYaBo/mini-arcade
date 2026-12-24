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

function randomIndexes(count, total, rng) {
  const pool = Array.from({ length: total }, (_, i) => i);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export function createPrimalState(mode = 'easy', rng = Math.random) {
  const cfg = PRIMAL_MODES[mode] || PRIMAL_MODES.easy;
  const cells = Array(PRIMAL_SIZE * PRIMAL_SIZE).fill(null);
  const startIndexes = randomIndexes(3, cells.length, rng);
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
      spawns: 60 + bossIndex * 8,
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

export function primalHasMerge(cells) {
  const counts = new Map();
  for (const cell of cells) {
    if (!cell || cell.level >= PRIMAL_CREATURES.length) continue;
    counts.set(cell.level, (counts.get(cell.level) || 0) + 1);
  }
  for (const count of counts.values()) if (count >= 2) return true;
  return false;
}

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
  const startCount = 3 + state.extraStart;
  const startIndexes = randomIndexes(startCount, state.cells.length, rng);
  for (const index of startIndexes) {
    state.cells[index] = { level: 1, id: state.nextId++ };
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

export function mergePrimalCells(cells, from, to) {
  if (from === to) return { ok: false, reason: 'same' };
  const source = cells[from];
  const target = cells[to];
  if (!source || !target) return { ok: false, reason: 'empty' };
  if (source.level !== target.level) return { ok: false, reason: 'different' };
  if (source.level >= PRIMAL_CREATURES.length) return { ok: false, reason: 'max' };
  const level = source.level + 1;
  const next = cells.slice();
  next[to] = { level, id: target.id };
  next[from] = null;
  return { ok: true, cells: next, level, gained: level * level * 10 };
}

export function movePrimalCreature(cells, from, to) {
  if (from === to || !cells[from] || cells[to]) return { ok: false, cells };
  const next = cells.slice();
  next[to] = next[from];
  next[from] = null;
  return { ok: true, cells: next };
}

export function spawnPrimalCreature(cells, nextId, rng = Math.random, level = 1) {
  const empty = [];
  for (let i = 0; i < cells.length; i += 1) {
    if (!cells[i]) empty.push(i);
  }
  if (!empty.length) return { ok: false, reason: 'full' };
  const index = empty[Math.floor(rng() * empty.length)];
  const next = cells.slice();
  next[index] = { level, id: nextId };
  return { ok: true, cells: next, index, id: nextId, level };
}

export function spawnPrimalWithUpgrades(state, rng = Math.random) {
  if (state.spawnsLeft <= 0) return { ok: false, reason: 'no-spawns' };
  const cfg = PRIMAL_MODES[state.mode] || PRIMAL_MODES.easy;
  if (state.energy < cfg.spawnCost) return { ok: false, reason: 'energy' };
  const firstLevel = rng() < state.omenChance ? 2 : 1;
  const first = spawnPrimalCreature(state.cells, state.nextId, rng, firstLevel);
  if (!first.ok) return { ok: false, reason: first.reason };
  let cells = first.cells;
  let nextId = state.nextId + 1;
  const spawned = [{ index: first.index, level: first.level }];
  if (rng() < state.twinChance) {
    const second = spawnPrimalCreature(cells, nextId, rng, 1);
    if (second.ok) {
      cells = second.cells;
      nextId += 1;
      spawned.push({ index: second.index, level: 1 });
    }
  }
  return {
    ok: true,
    cells,
    nextId,
    spawned,
    energy: state.energy - cfg.spawnCost,
    spawnsLeft: state.spawnsLeft - 1,
    extra: spawned.length - 1,
  };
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
