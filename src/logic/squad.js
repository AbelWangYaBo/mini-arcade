export const SQUAD_LANES = [170, 300, 430];
export const SQUAD_BASE_X = 70;
export const SQUAD_MAX_LEVEL = 4;
export const SQUAD_BENCH_SIZE = 5;

export const SQUAD_SLOTS = [
  { id: 0, lane: 0, col: 0, x: 320, y: 170 },
  { id: 1, lane: 0, col: 1, x: 185, y: 170 },
  { id: 2, lane: 1, col: 0, x: 320, y: 300 },
  { id: 3, lane: 1, col: 1, x: 185, y: 300 },
  { id: 4, lane: 2, col: 0, x: 320, y: 430 },
  { id: 5, lane: 2, col: 1, x: 185, y: 430 },
];

export const SQUAD_UNITS = {
  shield: {
    name: '盾卫',
    short: '前线肉盾',
    hp: 95,
    atk: 9,
    range: 80,
    interval: 1.05,
    splash: 0,
    isRanged: false,
  },
  archer: {
    name: '弓手',
    short: '远程单体',
    hp: 38,
    atk: 16,
    range: 335,
    interval: 0.75,
    splash: 0,
    isRanged: true,
  },
  mage: {
    name: '术士',
    short: '范围溅射',
    hp: 32,
    atk: 12,
    range: 260,
    interval: 1.15,
    splash: 48,
    isRanged: true,
  },
};

export const SQUAD_ENEMIES = {
  slime: { name: '苔团', hp: 24, speed: 40, damage: 1, radius: 15 },
  runner: { name: '赤尾', hp: 16, speed: 72, damage: 1, radius: 12 },
  brute: { name: '岩墩', hp: 68, speed: 27, damage: 2, radius: 22 },
  boss: { name: '山丘首领', hp: 380, speed: 20, damage: 4, radius: 34 },
};

export const SQUAD_WAVES = [
  { slime: 6 },
  { slime: 6, runner: 4 },
  { slime: 5, runner: 3, brute: 2 },
  { slime: 6, runner: 4, brute: 3 },
  { boss: 1, slime: 5, runner: 4 },
];

export const SQUAD_TOTAL_WAVES = 999;

export const SQUAD_WAVE_RANGES = {
  1: { slime: [5, 7] },
  2: { slime: [5, 7], runner: [2, 4] },
  3: { slime: [4, 6], runner: [2, 4], brute: [1, 2] },
  4: { slime: [5, 7], runner: [3, 5], brute: [2, 3] },
  5: { boss: [1, 1], slime: [4, 6], runner: [3, 5] },
};

export const SQUAD_SKILLS = [
  {
    id: 'meteor',
    name: '流星火雨',
    icon: 'flame',
    cooldown: 18,
    damage: 22,
    waveDamage: 7,
    desc: '对全场敌人造成伤害',
  },
  {
    id: 'frost',
    name: '寒霜钟',
    icon: 'snowflake',
    cooldown: 16,
    duration: 3.6,
    desc: '让全场敌人减速 3.6 秒',
  },
  {
    id: 'heal',
    name: '营火',
    icon: 'heart',
    cooldown: 26,
    amount: 3,
    desc: '营地回复 3 点生命',
  },
];

export const SQUAD_MODES = {
  easy: {
    name: '轻松',
    baseHp: 14,
    startEnergy: 10,
    recruitCost: 2,
    waveBonus: 4,
    enemyHpMul: 0.8,
    enemyDamageMul: 0.75,
  },
  standard: {
    name: '挑战',
    baseHp: 10,
    startEnergy: 8,
    recruitCost: 3,
    waveBonus: 3,
    enemyHpMul: 1,
    enemyDamageMul: 1,
  },
};

export const SQUAD_UPGRADES = [
  {
    id: 'damage',
    name: '淬火号角',
    icon: 'flame',
    desc: '所有小兵伤害 +25%',
    apply(state) {
      state.buffs.damage *= 1.25;
    },
  },
  {
    id: 'attackSpeed',
    name: '连珠箭袋',
    icon: 'bow',
    desc: '所有小兵攻击速度 +20%',
    apply(state) {
      state.buffs.attackSpeed *= 1.2;
    },
  },
  {
    id: 'range',
    name: '鹰眼徽记',
    icon: 'target',
    desc: '所有小兵攻击距离 +15%',
    apply(state) {
      state.buffs.range *= 1.15;
    },
  },
  {
    id: 'shieldHp',
    name: '磐石护甲',
    icon: 'shield',
    desc: '盾卫生命 +30%，并回复新增的生命',
    apply(state) {
      state.buffs.shieldHp *= 1.3;
    },
  },
  {
    id: 'supply',
    name: '月泉补给',
    icon: 'heart',
    desc: '营地回复 3 点生命；之后每波额外 +2 战鼓',
    apply(state) {
      state.hp = Math.min(state.maxHp, state.hp + 3);
      state.buffs.energyBonus += 2;
    },
  },
  {
    id: 'inspire',
    name: '战鼓余音',
    icon: 'bolt',
    desc: '立刻获得 3 点战鼓',
    apply(state) {
      state.energy += 3;
    },
  },
];

export function getSquadUnitStats(type, level, buffs) {
  const base = SQUAD_UNITS[type];
  const hpMul = 1.72 ** (level - 1);
  const atkMul = 1.68 ** (level - 1);
  const hp = Math.round(
    base.hp * hpMul * (type === 'shield' ? buffs.shieldHp : 1),
  );
  return {
    hp,
    atk: Math.round(base.atk * atkMul * buffs.damage * 10) / 10,
    range: base.range * buffs.range,
    interval: base.interval / buffs.attackSpeed,
    splash: base.splash * (buffs.splash || 1),
    isRanged: base.isRanged,
  };
}

export function makeSquadUnit(type, level, buffs, id) {
  const stats = getSquadUnitStats(type, level, buffs);
  return { id, type, level, hp: stats.hp, maxHp: stats.hp };
}

export function createSquadBuffs() {
  return {
    damage: 1,
    attackSpeed: 1,
    range: 1,
    shieldHp: 1,
    splash: 1,
    energyBonus: 0,
  };
}

export function createSquadState(mode = 'easy', rng = Math.random) {
  const cfg = SQUAD_MODES[mode] || SQUAD_MODES.easy;
  const buffs = createSquadBuffs();
  const bench = Array(SQUAD_BENCH_SIZE).fill(null);
  const startTypes = mode === 'standard' ? ['shield', 'archer'] : ['shield', 'archer', 'mage'];
  let nextId = 1;
  for (let i = 0; i < startTypes.length; i += 1) {
    bench[i] = makeSquadUnit(startTypes[i], 1, buffs, nextId++);
  }
  return {
    mode,
    phase: 'prep',
    wave: 1,
    hp: cfg.baseHp,
    maxHp: cfg.baseHp,
    energy: cfg.startEnergy,
    buffs,
    bench,
    slots: Array(SQUAD_SLOTS.length).fill(null),
    kills: 0,
    nextId,
    nextEnemyId: 1,
    waveTime: 0,
    spawnQueue: [],
    spawnIndex: 0,
    enemies: [],
    projectiles: [],
    particles: [],
    floating: [],
    time: 0,
    selected: null,
    speed: 2,
    result: null,
    upgradeCounts: {},
    wavePlan: generateSquadWavePlan(1, mode, rng),
    skillCooldowns: Object.fromEntries(SQUAD_SKILLS.map((skill) => [skill.id, 0])),
    slowUntil: 0,
  };
}

export function getSquadRecruitCost(mode) {
  return (SQUAD_MODES[mode] || SQUAD_MODES.easy).recruitCost;
}

export function getSquadWaveBonus(state) {
  const cfg = SQUAD_MODES[state.mode] || SQUAD_MODES.easy;
  return cfg.waveBonus + (state.buffs.energyBonus || 0);
}

export function squadEnemyStats(type, mode = 'easy') {
  const base = SQUAD_ENEMIES[type];
  const cfg = SQUAD_MODES[mode] || SQUAD_MODES.easy;
  return {
    hp: Math.max(1, Math.round(base.hp * cfg.enemyHpMul)),
    damage: Math.max(1, Math.round(base.damage * cfg.enemyDamageMul)),
    speed: base.speed,
    radius: base.radius,
  };
}

export function makeSquadEnemy(type, lane, x, id, mode = 'easy') {
  const stats = squadEnemyStats(type, mode);
  return {
    id,
    type,
    lane,
    x,
    y: SQUAD_LANES[lane],
    hp: stats.hp,
    maxHp: stats.hp,
    speed: stats.speed,
    damage: stats.damage,
    radius: stats.radius,
    attackCooldown: 0,
    hitFlash: 0,
    wobble: (id * 1.618) % (Math.PI * 2),
  };
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateSquadWavePlan(waveNumber, mode = 'easy', rng = Math.random) {
  const ranges = SQUAD_WAVE_RANGES[waveNumber];
  const plan = {};
  if (ranges) {
    for (const [type, [min, max]] of Object.entries(ranges)) {
      let count = min + Math.floor(rng() * (max - min + 1));
      if (mode === 'standard' && type !== 'boss') count += 1;
      plan[type] = count;
    }
    return plan;
  }
  // Endless waves: repeat the five readable shapes, adding more regular
  // enemies every cycle and an extra boss every few cycles. Wave 5 stays the
  // first boss wave, so the opening pace is unchanged.
  const cycle = ((waveNumber - 1) % 5) + 1;
  const tier = Math.floor((waveNumber - 1) / 5);
  for (const [type, [min, max]] of Object.entries(SQUAD_WAVE_RANGES[cycle])) {
    let count = min + Math.floor(rng() * (max - min + 1));
    if (type === 'boss') {
      count = 1 + Math.min(2, Math.floor(tier / 4));
    } else {
      count += Math.min(12, tier * 2);
      if (mode === 'standard') count += 1;
    }
    plan[type] = count;
  }
  return plan;
}

export function squadWaveSummaryFromPlan(plan) {
  return Object.entries(plan || {})
    .filter(([, count]) => count > 0)
    .map(([type, count]) => ({
      type,
      count,
      name: SQUAD_ENEMIES[type]?.name || type,
    }));
}

export function buildSquadWave(waveNumber, mode = 'easy', rng = Math.random, plan = null) {
  const definition = plan || SQUAD_WAVES[waveNumber - 1] || generateSquadWavePlan(waveNumber, mode, rng);
  if (!definition) return [];
  const bossCount = definition.boss || 0;
  const regular = [];
  for (const [type, count] of Object.entries(definition)) {
    if (type === 'boss') continue;
    for (let i = 0; i < count; i += 1) regular.push(type);
  }
  const ordered = shuffle(regular, rng);
  for (let i = 0; i < bossCount; i += 1) ordered.push('boss');
  const laneOffset = Math.floor(rng() * 3);
  return ordered.map((type, index) => ({
    type,
    lane: type === 'boss' ? 1 : (index + laneOffset) % 3,
    delay: 0.2 + index * 0.55 + (type === 'boss' ? 0.6 : 0),
  }));
}

export function syncSquadUnit(unit, buffs, healDelta = true) {
  if (!unit) return;
  const nextMax = getSquadUnitStats(unit.type, unit.level, buffs).hp;
  if (healDelta && nextMax > unit.maxHp) {
    unit.hp += nextMax - unit.maxHp;
  }
  unit.maxHp = nextMax;
  unit.hp = Math.min(unit.hp, unit.maxHp);
}

export function syncSquadUnits(state) {
  for (const unit of state.bench) syncSquadUnit(unit, state.buffs, true);
  for (const unit of state.slots) syncSquadUnit(unit, state.buffs, true);
}

export function applySquadUpgrade(state, id) {
  const upgrade = SQUAD_UPGRADES.find((item) => item.id === id);
  if (!upgrade) return false;
  upgrade.apply(state);
  state.upgradeCounts = state.upgradeCounts || {};
  state.upgradeCounts[id] = (state.upgradeCounts[id] || 0) + 1;
  syncSquadUnits(state);
  return true;
}

export function getSquadUpgradeChoices(state, rng = Math.random) {
  return shuffle(SQUAD_UPGRADES, rng).slice(0, 3);
}

export function squadScore(state) {
  const clearedWaves = state.phase === 'win' ? state.wave : Math.max(0, state.wave - 1);
  return Math.max(0, Math.floor(state.kills * 10 + clearedWaves * 100 + state.hp * 5));
}

export function canMergeSquadUnits(a, b) {
  return Boolean(a && b && a.type === b.type && a.level === b.level && a.level < SQUAD_MAX_LEVEL);
}

export function getSquadUnitName(unit) {
  return `${SQUAD_UNITS[unit.type].name} ${'Ⅰ Ⅱ Ⅲ Ⅳ'.split(' ')[Math.min(unit.level - 1, 3)] || unit.level}`;
}

export function squadWaveSummary(waveNumber, plan = null) {
  const definition = plan || SQUAD_WAVES[waveNumber - 1] || generateSquadWavePlan(waveNumber, 'easy');
  return Object.entries(definition).map(([type, count]) => ({
    type,
    count,
    name: SQUAD_ENEMIES[type]?.name || type,
  }));
}

export function getSquadSkill(id) {
  return SQUAD_SKILLS.find((skill) => skill.id === id) || null;
}

export function activateSquadSkill(state, id) {
  const skill = getSquadSkill(id);
  if (!skill) return { ok: false, reason: 'unknown' };
  if (state.phase !== 'battle') return { ok: false, reason: 'phase' };
  if ((state.skillCooldowns?.[id] || 0) > 0) return { ok: false, reason: 'cooldown' };
  state.skillCooldowns = state.skillCooldowns || {};
  state.skillCooldowns[id] = skill.cooldown;
  if (id === 'frost') state.slowUntil = state.time + skill.duration;
  if (id === 'heal') state.hp = Math.min(state.maxHp, state.hp + skill.amount);
  return { ok: true, skill };
}
