export const HERO_MODES = {
  easy: {
    name: '轻松',
    hp: 120,
    speed: 230,
    intervalMul: 0.9,
    enemyHpMul: 0.72,
    enemyDamageMul: 0.65,
  },
  standard: {
    name: '挑战',
    hp: 100,
    speed: 225,
    intervalMul: 1,
    enemyHpMul: 1,
    enemyDamageMul: 1,
  },
};

export const HERO_PLAYER_START = { x: 500, y: 455 };

export const HERO_OBSTACLES = [
  { x: 280, y: 210, r: 38 },
  { x: 730, y: 205, r: 32 },
  { x: 510, y: 165, r: 26 },
  { x: 680, y: 470, r: 30 },
];

export const HERO_ENEMIES = {
  slime: {
    name: '苔团',
    hp: 24,
    speed: 62,
    radius: 14,
    damage: 8,
    color: '#79b892',
    dark: '#376b56',
  },
  runner: {
    name: '赤尾',
    hp: 17,
    speed: 105,
    radius: 11,
    damage: 7,
    color: '#e27b5c',
    dark: '#8f3e29',
  },
  brute: {
    name: '岩墩',
    hp: 86,
    speed: 44,
    radius: 22,
    damage: 16,
    color: '#c6a264',
    dark: '#6f5327',
  },
  shaman: {
    name: '火灯',
    hp: 34,
    speed: 46,
    radius: 14,
    damage: 8,
    color: '#d9a651',
    dark: '#7d5623',
    ranged: true,
    shootInterval: 2.2,
    bulletDamage: 6,
  },
  boss: {
    name: '遗迹守卫',
    hp: 480,
    speed: 30,
    radius: 32,
    damage: 18,
    color: '#4f7b68',
    dark: '#203c31',
    boss: true,
    shootInterval: 2.4,
    bulletDamage: 8,
  },
};

export const HERO_WAVES = [
  { slime: 8 },
  { slime: 7, runner: 5 },
  { slime: 7, runner: 4, brute: 2 },
  { slime: 6, runner: 6, brute: 2, shaman: 2 },
  { boss: 1, slime: 5, runner: 4 },
];

export const HERO_TOTAL_WAVES = 999;

function cloneUpgrades(upgrades) {
  return { ...upgrades };
}

export const HERO_UPGRADES = [
  {
    id: 'multishot',
    name: '多重射击',
    icon: 'bow',
    max: 3,
    desc: '每次多射 1 支箭，扇形散开',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.multishot += 1;
      next.projectiles = 1 + next.upgrades.multishot;
      return next;
    },
  },
  {
    id: 'pierce',
    name: '穿云箭',
    icon: 'arrow-up-right',
    max: 3,
    desc: '箭矢可以多穿透 1 个敌人',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.pierce += 1;
      next.pierce += 1;
      return next;
    },
  },
  {
    id: 'fireRate',
    name: '连珠',
    icon: 'bolt',
    max: 8,
    desc: '射击间隔缩短 18%',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.fireRate += 1;
      next.interval = Math.max(0.18, next.interval * 0.82);
      return next;
    },
  },
  {
    id: 'damage',
    name: '重箭',
    icon: 'swords',
    max: 10,
    desc: '所有箭矢伤害 +25%',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.damage += 1;
      next.damage = Math.round(next.damage * 1.25 * 10) / 10;
      return next;
    },
  },
  {
    id: 'frost',
    name: '霜华',
    icon: 'sparkles',
    max: 3,
    desc: '命中让敌人减速，持续 1.8 秒',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.frost += 1;
      next.frost += 1;
      next.slow = Math.min(0.55, 0.2 + (next.frost - 1) * 0.12);
      next.slowDuration = 1.8;
      return next;
    },
  },
  {
    id: 'blaze',
    name: '爆裂',
    icon: 'flame',
    max: 3,
    desc: '箭矢命中后爆炸，伤害周围敌人',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.blaze += 1;
      next.blaze += 1;
      next.blastRadius = 55 + (next.blaze - 1) * 12;
      next.blastRatio = 0.3 + (next.blaze - 1) * 0.12;
      return next;
    },
  },
  {
    id: 'chain',
    name: '雷引',
    icon: 'bolt',
    max: 3,
    desc: '箭矢命中后，闪电会跳到附近敌人',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.chain += 1;
      next.chain += 1;
      next.chainTargets = next.chain;
      next.chainRatio = 0.45;
      return next;
    },
  },
  {
    id: 'speed',
    name: '疾风步',
    icon: 'arrow-up-right',
    max: 3,
    desc: '移动速度 +12%',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.speed += 1;
      next.speed = Math.round(next.speed * 1.12);
      return next;
    },
  },
  {
    id: 'vitality',
    name: '强心',
    icon: 'heart',
    max: 5,
    desc: '生命上限 +25，并回复 25 点生命',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.vitality += 1;
      next.maxHp += 25;
      next.hp = Math.min(next.maxHp, next.hp + 25);
      return next;
    },
  },
  {
    id: 'leech',
    name: '月露',
    icon: 'leaf',
    max: 3,
    desc: '每次击杀回复 1 点生命',
    apply(stats) {
      const next = { ...stats, upgrades: cloneUpgrades(stats.upgrades) };
      next.upgrades.leech += 1;
      next.leech += 1;
      return next;
    },
  },
];

export function createHeroStats(mode = 'easy') {
  const cfg = HERO_MODES[mode] || HERO_MODES.easy;
  const upgrades = Object.fromEntries(HERO_UPGRADES.map((item) => [item.id, 0]));
  return {
    mode,
    hp: cfg.hp,
    maxHp: cfg.hp,
    speed: cfg.speed,
    damage: 20,
    interval: Math.round(0.55 * cfg.intervalMul * 100) / 100,
    projectiles: 1,
    pierce: 0,
    frost: 0,
    slow: 0,
    slowDuration: 0,
    blaze: 0,
    blastRadius: 0,
    blastRatio: 0,
    chain: 0,
    chainTargets: 0,
    chainRatio: 0,
    leech: 0,
    upgrades,
  };
}

export function applyHeroUpgrade(stats, id) {
  const upgrade = HERO_UPGRADES.find((item) => item.id === id);
  if (!upgrade) return stats;
  if ((stats.upgrades[id] || 0) >= upgrade.max) return stats;
  return upgrade.apply(stats);
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getHeroUpgradeChoices(stats, rng = Math.random) {
  const available = HERO_UPGRADES.filter(
    (upgrade) => (stats.upgrades[upgrade.id] || 0) < upgrade.max,
  );
  return shuffle(available, rng).slice(0, 3);
}

export function buildHeroWave(waveNumber, rng = Math.random) {
  const cycle = ((waveNumber - 1) % 5) + 1;
  const tier = Math.floor((waveNumber - 1) / 5);
  const base = HERO_WAVES[cycle - 1];
  if (!base) return [];
  const definition = {};
  for (const [type, count] of Object.entries(base)) {
    if (type === 'boss') {
      definition[type] = 1 + Math.min(2, Math.floor(tier / 4));
    } else {
      definition[type] = count + Math.min(12, tier * 2);
    }
  }
  const regular = [];
  let bossCount = 0;
  for (const [type, count] of Object.entries(definition)) {
    if (type === 'boss') {
      bossCount = count;
      continue;
    }
    for (let i = 0; i < count; i += 1) regular.push(type);
  }
  const ordered = shuffle(regular, rng);
  for (let i = 0; i < bossCount; i += 1) ordered.push('boss');
  return ordered.map((type, index) => ({
    type,
    delay: 0.2 + index * 0.42 + (type === 'boss' ? 0.8 : 0),
  }));
}

export function makeHeroEnemy(type, x, y, id, mode = 'easy', rng = Math.random) {
  const base = HERO_ENEMIES[type];
  const cfg = HERO_MODES[mode] || HERO_MODES.easy;
  const hp = Math.max(1, Math.round(base.hp * cfg.enemyHpMul));
  return {
    id,
    type,
    x,
    y,
    radius: base.radius,
    hp,
    maxHp: hp,
    speed: base.speed,
    damage: Math.max(1, Math.round(base.damage * cfg.enemyDamageMul)),
    color: base.color,
    dark: base.dark,
    boss: Boolean(base.boss),
    ranged: Boolean(base.ranged),
    shootInterval: base.shootInterval || 0,
    bulletDamage: Math.round((base.bulletDamage || 0) * cfg.enemyDamageMul),
    shootCooldown: (base.shootInterval || 0) * (0.45 + rng() * 0.4),
    slowUntil: 0,
    hitFlash: 0,
    wobble: rng() * Math.PI * 2,
  };
}

export function heroScore(kills, wave, hp) {
  return Math.max(0, Math.round(kills * 10 + wave * 100 + Math.max(0, hp)));
}

export function pushOutOfObstacles(x, y, radius, obstacles = HERO_OBSTACLES) {
  let px = x;
  let py = y;
  for (const obstacle of obstacles) {
    const dx = px - obstacle.x;
    const dy = py - obstacle.y;
    const distance = Math.hypot(dx, dy);
    const minDistance = radius + obstacle.r;
    if (distance < minDistance) {
      const nx = distance > 0.001 ? dx / distance : 1;
      const ny = distance > 0.001 ? dy / distance : 0;
      px = obstacle.x + nx * minDistance;
      py = obstacle.y + ny * minDistance;
    }
  }
  return { x: px, y: py };
}

export function heroUpgradeLabel(upgrade, level) {
  if (!upgrade) return '';
  if (level <= 0) return '新强化';
  return `已强化 ${level} / ${upgrade.max}`;
}
