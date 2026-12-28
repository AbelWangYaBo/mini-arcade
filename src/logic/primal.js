// 原始超进化 · 放置合成 + 自动战斗 + 时代进化（纯逻辑）
// 调研对照：《菜鸡超进化》《最后合成的原始人》《人类战争进化史》等合成进化小游戏：
// 拖拽同阶生物/方块合体、生物产金币（点击可拾取）、金币买新生物/升级、指挥原始人战斗占地、
// 每关三选一增益、离线继续产出、从单细胞/原始人一路进化到未来形态。
//
// 本模块负责：时代 / 兵种定义、存档、合成棋盘与商店、兵种与部落升级、增益、离线收益、计分。
// 自动战斗的实时推演在 ./primal-battle.js。

export const PRIMAL_BOARD_COLS = 5;
export const PRIMAL_BOARD_ROWS = 4;
export const PRIMAL_BOARD_SIZE = PRIMAL_BOARD_COLS * PRIMAL_BOARD_ROWS;
export const PRIMAL_TRAY_SIZE = 3;
export const PRIMAL_BATTLE_TOTAL = 999;
export const PRIMAL_BLOCK_MAX_LEVEL = 5;
export const PRIMAL_UNIT_MAX_LEVEL = 15;
export const PRIMAL_BASE_MAX_LEVEL = 30;
export const PRIMAL_BUFF_MAX_STACKS = 8;
export const PRIMAL_BASE_BONUS_MAX = 4;
export const PRIMAL_MEAT_EXCHANGE = { meat: 60, coins: 20 };
export const PRIMAL_COIN_EXCHANGE = { coins: 1500, crystals: 1 };
export const PRIMAL_OFFLINE_CAP_SECONDS = 8 * 3600;
export const PRIMAL_OFFLINE_MIN_SECONDS = 5 * 60;
export const PRIMAL_OFFLINE_EFFICIENCY = 0.6;
export const PRIMAL_SAVE_KEY = 'arcade-primal-save-v1';
export const PRIMAL_LAST_SEEN_KEY = 'arcade-primal-last-seen';

export const PRIMAL_UNITS = {
  caveman: {
    id: 'caveman',
    name: '原始人',
    role: 'melee',
    era: 1,
    attack: 9,
    hp: 42,
    speed: 0.11,
    range: 0.055,
    cooldown: 0.9,
    spawn: 4.0,
    coinRate: 1.1,
    art: 'assets/primal/units/ally-caveman.webp',
    weapon: 'axe',
    blurb: '握着石斧的部落主力，近身挥砍。',
  },
  slinger: {
    id: 'slinger',
    name: '投石者',
    role: 'ranged',
    era: 1,
    attack: 7,
    hp: 26,
    speed: 0.1,
    range: 0.24,
    cooldown: 1.15,
    spawn: 4.6,
    coinRate: 0.9,
    art: 'assets/primal/units/ally-slinger.webp',
    weapon: 'stone',
    blurb: '站在后排甩石头，专挑远处的敌人。',
  },
  spearman: {
    id: 'spearman',
    name: '青铜矛兵',
    role: 'melee',
    era: 2,
    attack: 17,
    hp: 78,
    speed: 0.105,
    range: 0.07,
    cooldown: 0.95,
    spawn: 4.0,
    coinRate: 2.2,
    art: 'assets/primal/units/ally-spearman.webp',
    weapon: 'spear',
    blurb: '铜盾加长矛，能扛也能戳。',
  },
  archer: {
    id: 'archer',
    name: '弓箭手',
    role: 'ranged',
    era: 2,
    attack: 13,
    hp: 48,
    speed: 0.1,
    range: 0.27,
    cooldown: 1.1,
    spawn: 4.6,
    coinRate: 1.8,
    art: 'assets/primal/units/ally-archer.webp',
    weapon: 'arrow',
    blurb: '拉弓放箭，隔着半个战场输出。',
  },
  axeman: {
    id: 'axeman',
    name: '巨斧兵',
    role: 'melee',
    era: 3,
    attack: 32,
    hp: 150,
    speed: 0.1,
    range: 0.075,
    cooldown: 1.0,
    spawn: 4.0,
    coinRate: 4.2,
    art: 'assets/primal/units/ally-axeman.webp',
    weapon: 'greataxe',
    blurb: '双手巨斧，一斧下去连盾带人一起震退。',
  },
  dragonknight: {
    id: 'dragonknight',
    name: '龙战士',
    role: 'ranged',
    era: 3,
    attack: 30,
    hp: 170,
    speed: 0.095,
    range: 0.21,
    cooldown: 1.3,
    spawn: 4.8,
    coinRate: 3.8,
    art: 'assets/primal/units/ally-dragonknight.webp',
    weapon: 'fire',
    blurb: '披着龙鳞重甲，隔着半场喷吐龙息。',
  },
  rifleman: {
    id: 'rifleman',
    name: '蒸汽步枪手',
    role: 'ranged',
    era: 4,
    attack: 46,
    hp: 130,
    speed: 0.1,
    range: 0.3,
    cooldown: 1.0,
    spawn: 4.4,
    coinRate: 7.5,
    art: 'assets/primal/units/ally-rifleman.webp',
    weapon: 'bullet',
    blurb: '黄铜步枪，蒸汽压力越足打得越远。',
  },
  cannoneer: {
    id: 'cannoneer',
    name: '蒸汽炮手',
    role: 'ranged',
    era: 4,
    attack: 70,
    hp: 160,
    speed: 0.085,
    range: 0.26,
    cooldown: 1.7,
    spawn: 5.2,
    coinRate: 6.5,
    art: 'assets/primal/units/ally-cannoneer.webp',
    weapon: 'shell',
    splash: 0.06,
    blurb: '推着小钢炮，一炮炸一片。',
  },
  cyborg: {
    id: 'cyborg',
    name: '电子人',
    role: 'melee',
    era: 5,
    attack: 92,
    hp: 420,
    speed: 0.105,
    range: 0.075,
    cooldown: 0.85,
    spawn: 4.0,
    coinRate: 13,
    art: 'assets/primal/units/ally-cyborg.webp',
    weapon: 'pulse',
    blurb: '机械臂带脉冲电击，近战爆发很高。',
  },
  spacemarine: {
    id: 'spacemarine',
    name: '太空战士',
    role: 'ranged',
    era: 5,
    attack: 76,
    hp: 280,
    speed: 0.1,
    range: 0.32,
    cooldown: 0.9,
    spawn: 4.4,
    coinRate: 11,
    art: 'assets/primal/units/ally-spacemarine.webp',
    weapon: 'laser',
    blurb: '动力装甲配能量枪，从星港一路打到虫巢。',
  },
};

export const PRIMAL_ERAS = [
  {
    id: 1,
    key: 'stone',
    name: '石器时代',
    en: 'STONE AGE',
    from: 1,
    to: 80,
    units: ['caveman', 'slinger'],
    enemy: 'sabertooth',
    enemyName: '剑齿虎',
    backdrop: 'assets/primal/backdrops/era-1.webp',
    building: 'assets/primal/buildings/building-1.webp',
    bonus: '部落初生：所有兵种攻击 +0%',
    blurb: '山洞、篝火和石斧。先把部落的旗子插稳。',
  },
  {
    id: 2,
    key: 'bronze',
    name: '青铜时代',
    en: 'BRONZE AGE',
    from: 81,
    to: 160,
    units: ['spearman', 'archer'],
    enemy: 'dragon',
    enemyName: '龙战士',
    backdrop: 'assets/primal/backdrops/era-2.webp',
    building: 'assets/primal/buildings/building-2.webp',
    bonus: '青铜冶炼：所有兵种攻击 +10%',
    blurb: '铜炉烧起来了，河对岸的龙战士也闻到了味道。',
  },
  {
    id: 3,
    key: 'feudal',
    name: '封建时代',
    en: 'FEUDAL AGE',
    from: 161,
    to: 240,
    units: ['axeman', 'dragonknight'],
    enemy: 'brute',
    enemyName: '重甲兵',
    backdrop: 'assets/primal/backdrops/era-3.webp',
    building: 'assets/primal/buildings/building-3.webp',
    bonus: '王城号令：所有兵种攻击 +20%',
    blurb: '红柱金瓦的王城立起来了，重甲兵堵在城门口。',
  },
  {
    id: 4,
    key: 'steam',
    name: '蒸汽时代',
    en: 'STEAM AGE',
    from: 241,
    to: 320,
    units: ['rifleman', 'cannoneer'],
    enemy: 'mech',
    enemyName: '蒸汽机甲',
    backdrop: 'assets/primal/backdrops/era-4.webp',
    building: 'assets/primal/buildings/building-4.webp',
    bonus: '齿轮轰鸣：所有兵种攻击 +30%',
    blurb: '齿轮咬合、汽笛长鸣，铁皮机甲在码头另一头醒来。',
  },
  {
    id: 5,
    key: 'space',
    name: '星际时代',
    en: 'STELLAR AGE',
    from: 321,
    to: 999,
    units: ['cyborg', 'spacemarine'],
    enemy: 'alien',
    enemyName: '外星虫族',
    backdrop: 'assets/primal/backdrops/era-5.webp',
    building: 'assets/primal/buildings/building-5.webp',
    bonus: '星海远征：所有兵种攻击 +40%',
    blurb: '星港亮起蓝光，虫巢的紫色水晶在陨石带里闪烁。',
  },
];

export const PRIMAL_ENEMIES = {
  sabertooth: {
    id: 'sabertooth',
    name: '剑齿虎',
    attack: 5,
    hp: 26,
    speed: 0.105,
    range: 0.05,
    cooldown: 1.0,
    art: 'assets/primal/enemies/enemy-sabertooth.webp',
    drop: { meat: 5, coin: 4 },
  },
  dragon: {
    id: 'dragon',
    name: '龙战士',
    attack: 10,
    hp: 62,
    speed: 0.095,
    range: 0.06,
    cooldown: 1.05,
    art: 'assets/primal/enemies/enemy-dragon.webp',
    drop: { meat: 9, coin: 8 },
  },
  brute: {
    id: 'brute',
    name: '重甲兵',
    attack: 19,
    hp: 128,
    speed: 0.082,
    range: 0.06,
    cooldown: 1.15,
    art: 'assets/primal/enemies/enemy-brute.webp',
    drop: { meat: 15, coin: 13 },
  },
  mech: {
    id: 'mech',
    name: '蒸汽机甲',
    attack: 32,
    hp: 260,
    speed: 0.078,
    range: 0.065,
    cooldown: 1.25,
    art: 'assets/primal/enemies/enemy-mech.webp',
    drop: { meat: 24, coin: 21 },
  },
  alien: {
    id: 'alien',
    name: '外星虫族',
    attack: 52,
    hp: 520,
    speed: 0.1,
    range: 0.07,
    cooldown: 1.1,
    art: 'assets/primal/enemies/enemy-alien.webp',
    drop: { meat: 38, coin: 34 },
  },
};

export const PRIMAL_BOSS = {
  id: 'tyrant',
  name: '时空恶霸',
  art: 'assets/primal/enemies/enemy-tyrant.webp',
};

// 棋盘左下角的 4 个锁定格，通关对应战役后解锁。
export const PRIMAL_LOCKED_CELLS = [
  { index: 5, unlockAt: 3 },
  { index: 10, unlockAt: 6 },
  { index: 15, unlockAt: 10 },
  { index: 16, unlockAt: 15 },
];

export const PRIMAL_BUFFS = {
  atk: {
    id: 'atk',
    title: '磨利石刃',
    desc: '所有兵种攻击 +15%（可叠加）',
    icon: 'swords',
    kind: 'stack',
  },
  hp: {
    id: 'hp',
    title: '兽皮护甲',
    desc: '所有兵种生命 +20%（可叠加）',
    icon: 'shield',
    kind: 'stack',
  },
  heal: {
    id: 'heal',
    title: '篝火疗伤',
    desc: '立刻恢复基地 50% 最大生命',
    icon: 'flame',
    kind: 'instant',
  },
  base: {
    id: 'base',
    title: '加固营地',
    desc: '基地生命上限 +25%，并回满',
    icon: 'heart',
    kind: 'instant',
  },
  meat: {
    id: 'meat',
    title: '丰收猎场',
    desc: '肉掉落 +30%（可叠加）',
    icon: 'leaf',
    kind: 'stack',
  },
  coin: {
    id: 'coin',
    title: '部落集市',
    desc: '金币结算 +25%（可叠加）',
    icon: 'star',
    kind: 'stack',
  },
  spawn: {
    id: 'spawn',
    title: '战鼓催征',
    desc: '方块出兵速度 +20%（可叠加）',
    icon: 'bolt',
    kind: 'stack',
  },
  shop: {
    id: 'shop',
    title: '以物易物',
    desc: '购买方块 -15% 肉价（可叠加）',
    icon: 'box',
    kind: 'stack',
  },
  offline: {
    id: 'offline',
    title: '守夜人',
    desc: '离线收益 +25%（可叠加）',
    icon: 'clock',
    kind: 'stack',
  },
  warcry: {
    id: 'warcry',
    title: '战吼回响',
    desc: '战吼冷却 -20%，攻击加成 +15%（可叠加）',
    icon: 'flame',
    kind: 'stack',
  },
  meteor: {
    id: 'meteor',
    title: '陨石方块',
    desc: '立刻获得 1 个陨石方块到托盘（放上场即砸敌方基地）',
    icon: 'sparkles',
    kind: 'instant',
  },
};

export const PRIMAL_BUFF_POOL = Object.keys(PRIMAL_BUFFS);
export const PRIMAL_BUFF_STACKS = ['atk', 'hp', 'meat', 'coin', 'spawn', 'shop', 'offline', 'warcry'];

export const PRIMAL_TECH = {
  attack: { id: 'attack', name: '战意图腾', desc: '所有兵种攻击 +8% / 级', baseCost: 1, max: 15, icon: 'swords' },
  hp: { id: 'hp', name: '坚韧图腾', desc: '所有兵种生命 +8% / 级', baseCost: 1, max: 15, icon: 'shield' },
  coin: { id: 'coin', name: '丰饶图腾', desc: '金币与离线收益 +10% / 级', baseCost: 1, max: 15, icon: 'star' },
};

export const PRIMAL_TECH_KEYS = Object.keys(PRIMAL_TECH);

export function primalEraForBattle(battle) {
  const safe = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(battle) || 1)));
  return PRIMAL_ERAS.find((era) => safe >= era.from && safe <= era.to) || PRIMAL_ERAS[PRIMAL_ERAS.length - 1];
}

export function primalEraById(id) {
  return PRIMAL_ERAS.find((era) => era.id === Number(id)) || PRIMAL_ERAS[0];
}

export function primalEraIndexForBattle(battle) {
  return primalEraForBattle(battle).id;
}

export function primalEraPower(unitEra, currentEra) {
  return 1 + 0.35 * Math.max(0, currentEra - unitEra);
}

export function primalIsEliteBattle(battle) {
  const safe = Math.max(1, Math.floor(Number(battle) || 1));
  return safe % 5 === 0 && !primalIsBossBattle(safe);
}

export function primalIsBossBattle(battle) {
  const safe = Math.max(1, Math.floor(Number(battle) || 1));
  return safe % 80 === 0;
}

export function primalIsEraFinalBattle(battle) {
  const safe = Math.max(1, Math.floor(Number(battle) || 1));
  return PRIMAL_ERAS.some((era) => era.id < PRIMAL_ERAS.length && era.to === safe);
}

export function primalNextEraBattle(eraId) {
  const era = primalEraById(eraId);
  const next = PRIMAL_ERAS.find((item) => item.id === era.id + 1);
  return next ? next.from : null;
}

export function primalBaseMaxHp(baseLevel, buffs = {}) {
  const level = Math.max(1, Math.min(PRIMAL_BASE_MAX_LEVEL, Math.floor(Number(baseLevel) || 1)));
  const base = 100 + 30 * (level - 1);
  return Math.round(base * (1 + 0.25 * (Number(buffs?.baseBonus) || 0)));
}

export function primalUnitStats(unitId, save = {}) {
  const unit = PRIMAL_UNITS[unitId];
  if (!unit) return null;
  const era = primalEraForBattle(save.battle || 1).id;
  const unitLevel = Math.max(1, Math.min(PRIMAL_UNIT_MAX_LEVEL, Math.floor(Number(save.unitLevels?.[unitId]) || 1)));
  const techAttack = Math.max(0, Math.floor(Number(save.tech?.attack) || 0));
  const techHp = Math.max(0, Math.floor(Number(save.tech?.hp) || 0));
  const effects = primalBuffEffects(save.buffs || {});
  const eraPower = primalEraPower(unit.era, era);
  const levelMul = 1 + 0.15 * (unitLevel - 1);
  const techAtkMul = 1 + 0.08 * techAttack;
  const techHpMul = 1 + 0.08 * techHp;
  return {
    ...unit,
    level: unitLevel,
    eraPower,
    attack: Math.round(unit.attack * levelMul * techAtkMul * eraPower * effects.atkMul),
    hp: Math.round(unit.hp * levelMul * techHpMul * eraPower * effects.hpMul),
    speed: unit.speed,
    range: unit.range,
    cooldown: unit.cooldown,
  };
}

export function primalEnemyStats(enemyId, battle = 1, options = {}) {
  const enemy = PRIMAL_ENEMIES[enemyId] || PRIMAL_ENEMIES.sabertooth;
  const era = primalEraForBattle(battle);
  const progress = Math.max(0, Math.min(era.to, Math.floor(Number(battle) || 1)) - era.from);
  const scale = 1 + 0.0065 * progress;
  const elite = options.elite ? 1.35 : 1;
  const boss = options.boss ? 1.5 : 1;
  return {
    ...enemy,
    attack: Math.round(enemy.attack * scale * elite * boss),
    hp: Math.round(enemy.hp * scale * elite * boss),
    maxHp: Math.round(enemy.hp * scale * elite * boss),
    speed: enemy.speed,
    range: enemy.range,
    cooldown: enemy.cooldown,
  };
}

export function primalEnemyBaseHp(battle, options = {}) {
  const safe = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(battle) || 1)));
  const raw = 150 + 55 * (safe - 1) + 0.22 * safe * safe;
  const elite = options.elite ? 1.25 : 1;
  const boss = options.boss ? 1.4 : 1;
  return Math.round(raw * elite * boss);
}

export function primalBattleConfig(battle) {
  const safe = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(battle) || 1)));
  const era = primalEraForBattle(safe);
  const elite = primalIsEliteBattle(safe);
  const boss = primalIsBossBattle(safe);
  const enemyId = era.enemy;
  const progress = Math.max(0, safe - era.from);
  const enemySpawnInterval = Math.max(0.85, 2.0 - safe * 0.0014 - progress * 0.0006);
  const enemyCount = Math.min(4, 1 + Math.floor(safe / 40));
  const enemyBaseHp = primalEnemyBaseHp(safe, { elite, boss });
  const rewardMul = (elite ? 1.6 : 1) * (boss ? 2.5 : 1);
  const rewards = {
    meat: Math.round((10 + safe * 0.4 + era.id * 6) * rewardMul),
    coins: Math.round((20 + safe * 1.2 + era.id * 20) * rewardMul),
    crystals: (elite ? 1 : 0) + (boss ? 5 : 0),
  };
  return {
    battle: safe,
    era,
    elite,
    boss,
    enemyId,
    enemyName: boss ? PRIMAL_BOSS.name : enemyId ? PRIMAL_ENEMIES[enemyId].name : era.enemyName,
    enemyBaseHp,
    enemySpawnInterval,
    enemyCount,
    rewards,
    rewardMul,
    isEraFinal: primalIsEraFinalBattle(safe),
  };
}

// ---------- 增益 ----------

export function primalBuffEffects(buffs = {}) {
  const count = (key) => Math.max(0, Math.floor(Number(buffs?.[key]) || 0));
  return {
    atkMul: 1 + 0.15 * count('atk'),
    hpMul: 1 + 0.2 * count('hp'),
    meatMul: 1 + 0.3 * count('meat'),
    coinMul: 1 + 0.25 * count('coin'),
    spawnMul: 1 + 0.2 * count('spawn'),
    shopMul: Math.pow(0.85, count('shop')),
    offlineMul: 1 + 0.25 * count('offline'),
    warcryCdMul: Math.pow(0.8, count('warcry')),
    warcryPowerMul: 1 + 0.15 * count('warcry'),
  };
}

export function primalRollBuffs(save, rng = Math.random, count = 3) {
  const pool = PRIMAL_BUFF_POOL.filter((id) => {
    const buff = PRIMAL_BUFFS[id];
    if (buff.kind === 'stack') return (Number(save.buffs?.[id]) || 0) < PRIMAL_BUFF_MAX_STACKS;
    if (id === 'heal') return (save.baseHp ?? 0) < primalBaseMaxHp(save.baseLevel, save.buffs);
    if (id === 'base') return (Number(save.buffs?.baseBonus) || 0) < PRIMAL_BASE_BONUS_MAX;
    if (id === 'meteor') return true;
    return true;
  });
  const copy = pool.slice();
  const picked = [];
  while (picked.length < count && copy.length) {
    const index = Math.floor(rng() * copy.length);
    picked.push(copy.splice(index, 1)[0]);
  }
  return picked;
}

export function primalApplyBuff(save, buffId, rng = Math.random) {
  const buff = PRIMAL_BUFFS[buffId];
  if (!buff) return { save, applied: null };
  const next = normalizePrimalSave(save);
  let applied = buffId;
  if (buff.kind === 'stack') {
    const current = Number(next.buffs?.[buffId]) || 0;
    if (current >= PRIMAL_BUFF_MAX_STACKS) return { save: next, applied: null };
    next.buffs = { ...next.buffs, [buffId]: current + 1 };
  } else if (buffId === 'heal') {
    const max = primalBaseMaxHp(next.baseLevel, next.buffs);
    next.baseHp = Math.min(max, next.baseHp + Math.ceil(max * 0.5));
  } else if (buffId === 'base') {
    const current = Number(next.buffs?.baseBonus) || 0;
    if (current >= PRIMAL_BASE_BONUS_MAX) return { save: next, applied: null };
    next.buffs = { ...next.buffs, baseBonus: current + 1 };
    next.baseHp = primalBaseMaxHp(next.baseLevel, next.buffs);
  } else if (buffId === 'meteor') {
    const trayIndex = next.tray.findIndex((item) => !item);
    const meteor = { uid: next.nextUid, kind: 'meteor', unit: 'meteor', level: 1 };
    next.nextUid += 1;
    if (trayIndex >= 0) next.tray[trayIndex] = meteor;
    else next.meteorBank = (Number(next.meteorBank) || 0) + 1;
  } else {
    applied = null;
  }
  return { save: next, applied };
}

// ---------- 存档 ----------

export function primalStarterCells() {
  const cells = Array(PRIMAL_BOARD_SIZE).fill(null);
  cells[0] = { uid: 1, kind: 'unit', unit: 'caveman', level: 1 };
  return cells;
}

export function createPrimalSave(now = Date.now()) {
  const save = {
    version: 1,
    battle: 1,
    cleared: 0,
    era: 1,
    meat: 30,
    coins: 0,
    crystals: 0,
    baseLevel: 1,
    baseHp: 100,
    cells: primalStarterCells(),
    tray: Array(PRIMAL_TRAY_SIZE).fill(null),
    nextUid: 2,
    unitLevels: Object.fromEntries(Object.keys(PRIMAL_UNITS).map((id) => [id, 1])),
    tech: Object.fromEntries(PRIMAL_TECH_KEYS.map((key) => [key, 0])),
    buffs: Object.fromEntries(PRIMAL_BUFF_STACKS.map((key) => [key, 0])),
    meteorBank: 0,
    lastSeen: now,
    totalKills: 0,
    totalMerges: 0,
    totalBattles: 0,
    totalCoins: 0,
    completed: false,
    createdAt: now,
  };
  return save;
}

export function normalizePrimalSave(raw, now = Date.now()) {
  const base = createPrimalSave(now);
  if (!raw || typeof raw !== 'object') return base;
  const save = { ...base, ...raw };
  save.battle = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(raw.battle) || 1)));
  save.cleared = Math.max(0, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(raw.cleared) || 0)));
  save.era = primalEraForBattle(save.battle).id;
  save.meat = Math.max(0, Math.round(Number(raw.meat) || 0));
  save.coins = Math.max(0, Math.round(Number(raw.coins) || 0));
  save.crystals = Math.max(0, Math.round(Number(raw.crystals) || 0));
  save.baseLevel = Math.max(1, Math.min(PRIMAL_BASE_MAX_LEVEL, Math.floor(Number(raw.baseLevel) || 1)));
  save.cells = Array.isArray(raw.cells)
    ? Array.from({ length: PRIMAL_BOARD_SIZE }, (_, index) => normalizeBlock(raw.cells[index], index + 1))
    : primalStarterCells();
  save.tray = Array.isArray(raw.tray)
    ? Array.from({ length: PRIMAL_TRAY_SIZE }, (_, index) => normalizeBlock(raw.tray[index], 100 + index))
    : Array(PRIMAL_TRAY_SIZE).fill(null);
  save.nextUid = Math.max(
    2,
    Math.floor(Number(raw.nextUid) || 2),
    ...save.cells.filter(Boolean).map((block) => Number(block.uid) + 1),
    ...save.tray.filter(Boolean).map((block) => Number(block.uid) + 1),
  );
  save.unitLevels = Object.fromEntries(
    Object.keys(PRIMAL_UNITS).map((id) => [
      id,
      Math.max(1, Math.min(PRIMAL_UNIT_MAX_LEVEL, Math.floor(Number(raw.unitLevels?.[id]) || 1))),
    ]),
  );
  save.tech = Object.fromEntries(
    PRIMAL_TECH_KEYS.map((key) => [
      key,
      Math.max(0, Math.min(PRIMAL_TECH[key].max, Math.floor(Number(raw.tech?.[key]) || 0))),
    ]),
  );
  save.buffs = Object.fromEntries(
    PRIMAL_BUFF_STACKS.map((key) => [key, Math.max(0, Math.floor(Number(raw.buffs?.[key]) || 0))]),
  );
  save.buffs.baseBonus = Math.max(0, Math.floor(Number(raw.buffs?.baseBonus) || 0));
  save.meteorBank = Math.max(0, Math.floor(Number(raw.meteorBank) || 0));
  const maxHp = primalBaseMaxHp(save.baseLevel, save.buffs);
  save.baseHp = Math.max(1, Math.min(maxHp, Math.round(Number(raw.baseHp) || maxHp)));
  save.lastSeen = Number.isFinite(Number(raw.lastSeen)) ? Math.floor(Number(raw.lastSeen)) : now;
  save.completed = Boolean(raw.completed);
  save.totalKills = Math.max(0, Math.floor(Number(raw.totalKills) || 0));
  save.totalMerges = Math.max(0, Math.floor(Number(raw.totalMerges) || 0));
  save.totalBattles = Math.max(0, Math.floor(Number(raw.totalBattles) || 0));
  save.totalCoins = Math.max(0, Math.floor(Number(raw.totalCoins) || 0));
  return save;
}

function normalizeBlock(block, fallbackUid) {
  if (!block || typeof block !== 'object') return null;
  if (block.kind === 'meteor') {
    return { uid: Math.floor(Number(block.uid) || fallbackUid), kind: 'meteor', unit: 'meteor', level: 1 };
  }
  const unit = PRIMAL_UNITS[block.unit];
  if (!unit) return null;
  return {
    uid: Math.floor(Number(block.uid) || fallbackUid),
    kind: 'unit',
    unit: block.unit,
    level: Math.max(1, Math.min(PRIMAL_BLOCK_MAX_LEVEL, Math.floor(Number(block.level) || 1))),
  };
}

export function serializePrimalSave(save) {
  try {
    return JSON.stringify(save);
  } catch {
    return '';
  }
}

export function parsePrimalSave(text, now = Date.now()) {
  if (!text) return null;
  try {
    return normalizePrimalSave(JSON.parse(text), now);
  } catch {
    return null;
  }
}

export function clonePrimalSave(save) {
  return JSON.parse(JSON.stringify(save));
}

// ---------- 棋盘 / 商店 / 合成 ----------

export function primalUnlockedCells(cleared = 0) {
  const done = Math.max(0, Math.floor(Number(cleared) || 0));
  return Array.from({ length: PRIMAL_BOARD_SIZE }, (_, index) => {
    const lock = PRIMAL_LOCKED_CELLS.find((item) => item.index === index);
    return !lock || done >= lock.unlockAt;
  });
}

export function primalCellUnlockBattle(index) {
  const lock = PRIMAL_LOCKED_CELLS.find((item) => item.index === index);
  return lock ? lock.unlockAt : 0;
}

export function primalBlockCount(save) {
  return (save.cells || []).filter((block) => block && block.kind === 'unit').length;
}

export function primalBuyCost(save) {
  const blocks = (save.cells || []).filter((block) => block && block.kind === 'unit');
  const levels = blocks.reduce((sum, block) => sum + (Number(block.level) || 1), 0);
  const battle = Math.max(1, Math.floor(Number(save.battle) || 1));
  const effects = primalBuffEffects(save.buffs || {});
  return Math.max(4, Math.round((8 + 2 * blocks.length + 0.6 * levels + battle * 0.35) * effects.shopMul));
}

export function primalSellValue(save, block) {
  if (!block || block.kind !== 'unit') return 0;
  const battle = Math.max(1, Math.floor(Number(save.battle) || 1));
  const effects = primalBuffEffects(save.buffs || {});
  return Math.max(2, Math.round((5 + 4 * (Number(block.level) || 1) + battle * 0.22) * effects.shopMul));
}

export function primalConsumeTrayMeteor(save, index) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const slot = Math.floor(Number(index));
  if (!Number.isFinite(slot) || slot < 0 || slot >= PRIMAL_TRAY_SIZE) return { ok: false, save: next };
  const block = next.tray[slot];
  if (!block || block.kind !== 'meteor') return { ok: false, save: next };
  next.tray[slot] = null;
  return { ok: true, save: next };
}

export function primalExchangeMeat(save) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const { meat, coins } = PRIMAL_MEAT_EXCHANGE;
  if (next.meat < meat) return { ok: false, reason: 'meat', save: next };
  next.meat -= meat;
  next.coins += coins;
  return { ok: true, coins, save: next };
}

export function primalExchangeCoins(save) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const { coins, crystals } = PRIMAL_COIN_EXCHANGE;
  if (next.coins < coins) return { ok: false, reason: 'coins', save: next };
  next.coins -= coins;
  next.crystals += crystals;
  return { ok: true, crystals, save: next };
}

export function primalSellBlock(save, ref) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const parsed = parseBlockRef(ref);
  if (!parsed || parsed.zone !== 'board') return { ok: false, reason: 'invalid', save: next };
  const block = next.cells[parsed.index];
  if (!block || block.kind !== 'unit') return { ok: false, reason: 'empty', save: next };
  const value = primalSellValue(next, block);
  next.cells[parsed.index] = null;
  next.meat += value;
  return { ok: true, value, save: next };
}

export function primalRefreshCost(save) {
  const battle = Math.max(1, Math.floor(Number(save.battle) || 1));
  return Math.max(2, Math.round(4 + battle * 0.15));
}

export function primalShopUnits(save) {
  const era = primalEraForBattle(save.battle || 1);
  return era.units.slice();
}

export function primalRollShop(save, rng = Math.random, count = PRIMAL_TRAY_SIZE) {
  const units = primalShopUnits(save);
  const blocks = [];
  for (let i = 0; i < count; i += 1) {
    // 每个时代两种兵：近战/远程交替出现，避免三格全是一种。
    const unit = units[i % units.length];
    blocks.push({ uid: 0, kind: 'unit', unit, level: 1 });
  }
  // 轻微打乱，保证两个兵种都在。
  for (let i = blocks.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
  }
  return blocks;
}

export function primalShopSlotCount(save) {
  const cleared = Math.max(0, Math.floor(Number(save.cleared) || 0));
  if (cleared >= 30) return 3;
  if (cleared >= 10) return 2;
  return 2;
}

export function primalBuyBlock(save, rng = Math.random) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const cost = primalBuyCost(next);
  if (next.meat < cost) return { ok: false, reason: 'meat', cost, save: next };
  const slot = next.tray.findIndex((item) => !item);
  if (slot < 0) return { ok: false, reason: 'tray-full', cost, save: next };
  const units = primalShopUnits(next);
  const unit = units[Math.floor(rng() * units.length)] || units[0];
  const block = { uid: next.nextUid, kind: 'unit', unit, level: 1 };
  next.nextUid += 1;
  next.tray[slot] = block;
  next.meat -= cost;
  return { ok: true, block, cost, save: next };
}

export function primalRefreshTray(save, rng = Math.random) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const cost = primalRefreshCost(next);
  if (next.meat < cost) return { ok: false, reason: 'meat', cost, save: next };
  const units = primalShopUnits(next);
  next.tray = next.tray.map((item) => {
    if (!item || item.kind !== 'unit') return item;
    return { ...item, unit: units[Math.floor(rng() * units.length)] || units[0] };
  });
  next.meat -= cost;
  return { ok: true, cost, save: next };
}

export function primalCanMergeBlocks(a, b) {
  if (!a || !b) return false;
  if ((a.kind && a.kind !== 'unit') || (b.kind && b.kind !== 'unit')) return false;
  if (a.unit !== b.unit) return false;
  if (a.level !== b.level) return false;
  return a.level < PRIMAL_BLOCK_MAX_LEVEL;
}

export function primalMergeBlocks(a, b) {
  if (!primalCanMergeBlocks(a, b)) return null;
  return { uid: a.uid, kind: 'unit', unit: a.unit, level: a.level + 1 };
}

/**
 * 把 from（棋盘格或托盘格）的方块放到 to（棋盘格）。
 * 返回 { ok, save, merged, reason, unlocked }；to 为空格时放置/移动，同种同阶时合体。
 * 若 to 是锁定格且尚未解锁则拒绝；若 to 上已有不同种/不同阶方块则拒绝。
 */
export function primalPlaceBlock(save, from, to) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const fromRef = parseBlockRef(from);
  const toRef = parseBlockRef(to);
  if (!fromRef || !toRef) return { ok: false, reason: 'invalid', save: next };
  const source = readBlockRef(next, fromRef);
  if (!source) return { ok: false, reason: 'empty', save: next };
  if (fromRef.zone === 'board' && toRef.zone === 'board' && fromRef.index === toRef.index) {
    return { ok: false, reason: 'same', save: next };
  }
  const unlocked = primalUnlockedCells(next.cleared);
  if (toRef.zone === 'board' && !unlocked[toRef.index]) {
    return { ok: false, reason: 'locked', unlockAt: primalCellUnlockBattle(toRef.index), save: next };
  }
  if (fromRef.zone === 'tray' && source.kind === 'meteor') {
    if (toRef.zone !== 'board') return { ok: false, reason: 'invalid', save: next };
    writeBlockRef(next, fromRef, null);
    return { ok: true, kind: 'meteor', at: toRef.index, save: next };
  }
  if (toRef.zone === 'tray') {
    // 棋盘方块拖回托盘：放到空托盘格；或与同种同阶托盘方块合体。
    const target = readBlockRef(next, toRef);
    if (!target) {
      if (source.kind !== 'unit') return { ok: false, reason: 'invalid', save: next };
      writeBlockRef(next, fromRef, null);
      writeBlockRef(next, toRef, source);
      return { ok: true, kind: 'move', save: next };
    }
    const merged = primalMergeBlocks(target, source);
    if (!merged) return { ok: false, reason: 'mismatch', save: next };
    writeBlockRef(next, fromRef, null);
    writeBlockRef(next, toRef, merged);
    next.totalMerges += 1;
    return { ok: true, kind: 'merge', merged, save: next };
  }
  // to 是棋盘格
  if (fromRef.zone === 'tray' && source.kind !== 'unit') return { ok: false, reason: 'invalid', save: next };
  const target = readBlockRef(next, toRef);
  if (!target) {
    writeBlockRef(next, fromRef, null);
    writeBlockRef(next, toRef, source);
    return { ok: true, kind: 'move', save: next };
  }
  if (fromRef.zone === 'tray') return { ok: false, reason: 'occupied', save: next };
  const merged = primalMergeBlocks(target, source);
  if (!merged) return { ok: false, reason: 'mismatch', save: next };
  writeBlockRef(next, fromRef, null);
  writeBlockRef(next, toRef, merged);
  next.totalMerges += 1;
  return { ok: true, kind: 'merge', merged, save: next };
}

function parseBlockRef(ref) {
  if (!ref || typeof ref !== 'object') return null;
  if (ref.zone === 'board' || ref.zone === 'tray') {
    const index = Math.floor(Number(ref.index));
    const limit = ref.zone === 'board' ? PRIMAL_BOARD_SIZE : PRIMAL_TRAY_SIZE;
    if (!Number.isFinite(index) || index < 0 || index >= limit) return null;
    return { zone: ref.zone, index };
  }
  return null;
}

function readBlockRef(save, ref) {
  return ref.zone === 'board' ? save.cells[ref.index] : save.tray[ref.index];
}

function writeBlockRef(save, ref, block) {
  if (ref.zone === 'board') save.cells[ref.index] = block;
  else save.tray[ref.index] = block;
}

// ---------- 升级 ----------

export function primalUnitUpgradeCost(unitId, level) {
  const unit = PRIMAL_UNITS[unitId];
  if (!unit) return Infinity;
  const current = Math.max(1, Math.min(PRIMAL_UNIT_MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (current >= PRIMAL_UNIT_MAX_LEVEL) return Infinity;
  return Math.round((36 + 20 * unit.era) * Math.pow(1.52, current - 1));
}

export function primalBaseUpgradeCost(level) {
  const current = Math.max(1, Math.min(PRIMAL_BASE_MAX_LEVEL, Math.floor(Number(level) || 1)));
  if (current >= PRIMAL_BASE_MAX_LEVEL) return Infinity;
  return Math.round(80 * Math.pow(1.42, current - 1));
}

export function primalTechCost(key, level) {
  const tech = PRIMAL_TECH[key];
  if (!tech) return Infinity;
  const current = Math.max(0, Math.min(tech.max, Math.floor(Number(level) || 0)));
  if (current >= tech.max) return Infinity;
  return current + 1;
}

export function primalUpgradeUnit(save, unitId) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  if (!PRIMAL_UNITS[unitId]) return { ok: false, reason: 'unit', save: next };
  const level = next.unitLevels[unitId] || 1;
  const cost = primalUnitUpgradeCost(unitId, level);
  if (!Number.isFinite(cost)) return { ok: false, reason: 'max', save: next };
  if (next.coins < cost) return { ok: false, reason: 'coins', cost, save: next };
  next.coins -= cost;
  next.unitLevels[unitId] = level + 1;
  return { ok: true, level: level + 1, cost, save: next };
}

export function primalUpgradeBase(save) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const cost = primalBaseUpgradeCost(next.baseLevel);
  if (!Number.isFinite(cost)) return { ok: false, reason: 'max', save: next };
  if (next.coins < cost) return { ok: false, reason: 'coins', cost, save: next };
  next.coins -= cost;
  next.baseLevel += 1;
  next.baseHp = Math.min(primalBaseMaxHp(next.baseLevel, next.buffs), next.baseHp + 30);
  return { ok: true, level: next.baseLevel, cost, save: next };
}

export function primalUpgradeTech(save, key) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const tech = PRIMAL_TECH[key];
  if (!tech) return { ok: false, reason: 'tech', save: next };
  const level = next.tech[key] || 0;
  const cost = primalTechCost(key, level);
  if (!Number.isFinite(cost)) return { ok: false, reason: 'max', save: next };
  if (next.crystals < cost) return { ok: false, reason: 'crystals', cost, save: next };
  next.crystals -= cost;
  next.tech[key] = level + 1;
  return { ok: true, level: level + 1, cost, save: next };
}

// ---------- 离线 / 收益 / 计分 ----------

export function primalCoinRate(save) {
  const normalized = normalizePrimalSave(save);
  const era = primalEraForBattle(normalized.battle);
  let rate = 0;
  for (const block of normalized.cells) {
    if (!block || block.kind !== 'unit') continue;
    const unit = PRIMAL_UNITS[block.unit];
    if (!unit) continue;
    rate += unit.coinRate * (1 + 0.45 * (block.level - 1)) * primalEraPower(unit.era, era.id);
  }
  const techCoin = Math.max(0, Math.floor(Number(normalized.tech?.coin) || 0));
  return rate * (1 + 0.1 * techCoin);
}

export function primalMeatRate(save) {
  return primalCoinRate(save) * 0.45;
}

export function primalOfflineGain(save, now = Date.now()) {
  const normalized = normalizePrimalSave(save, now);
  const elapsed = Math.max(0, Math.floor((now - normalized.lastSeen) / 1000));
  const seconds = Math.min(PRIMAL_OFFLINE_CAP_SECONDS, elapsed);
  if (seconds < PRIMAL_OFFLINE_MIN_SECONDS) {
    return { seconds, elapsed, coins: 0, meat: 0, capped: false };
  }
  const effects = primalBuffEffects(normalized.buffs);
  const coinMul = effects.coinMul * effects.offlineMul;
  const coins = Math.floor(primalCoinRate(normalized) * seconds * coinMul * PRIMAL_OFFLINE_EFFICIENCY);
  const meat = Math.floor(primalMeatRate(normalized) * seconds * coinMul * PRIMAL_OFFLINE_EFFICIENCY);
  return {
    seconds,
    elapsed,
    coins,
    meat,
    capped: elapsed > PRIMAL_OFFLINE_CAP_SECONDS,
  };
}

export function primalClaimOffline(save, now = Date.now()) {
  const gain = primalOfflineGain(save, now);
  const next = clonePrimalSave(normalizePrimalSave(save, now));
  next.coins += gain.coins;
  next.meat += gain.meat;
  next.totalCoins += gain.coins;
  next.lastSeen = now;
  return { save: next, gain };
}

export function primalClaimRewards(save, battle, config = null) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const cfg = config || primalBattleConfig(battle);
  const effects = primalBuffEffects(next.buffs);
  const coins = Math.round(cfg.rewards.coins * effects.coinMul);
  const meat = Math.round(cfg.rewards.meat * effects.meatMul);
  next.coins += coins;
  next.meat += meat;
  next.crystals += cfg.rewards.crystals || 0;
  next.totalCoins += coins;
  return { save: next, coins, meat, crystals: cfg.rewards.crystals || 0 };
}

/**
 * 战斗胜利后的推进：清除当前战役、进入下一战役；若跨时代则重置增益并回满基地。
 * 返回 { save, eraUp, nextBattle, completed }。
 */
export function primalAdvanceBattle(save, battle, config = null) {
  const next = clonePrimalSave(normalizePrimalSave(save));
  const safe = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(battle) || 1)));
  const cfg = config || primalBattleConfig(safe);
  const eraBefore = primalEraForBattle(safe).id;
  next.cleared = Math.max(next.cleared, safe);
  next.totalBattles += 1;
  next.completed = safe >= PRIMAL_BATTLE_TOTAL;
  if (next.completed) {
    next.battle = PRIMAL_BATTLE_TOTAL;
    next.baseHp = primalBaseMaxHp(next.baseLevel, next.buffs);
    return { save: next, eraUp: false, nextBattle: PRIMAL_BATTLE_TOTAL, completed: true };
  }
  const nextBattle = safe + 1;
  const eraAfter = primalEraForBattle(nextBattle).id;
  const eraUp = eraAfter !== eraBefore;
  next.battle = nextBattle;
  if (eraUp) {
    next.era = eraAfter;
    next.buffs = Object.fromEntries(PRIMAL_BUFF_STACKS.map((key) => [key, 0]));
    next.buffs.baseBonus = 0;
    next.baseHp = primalBaseMaxHp(next.baseLevel, next.buffs);
  } else {
    const max = primalBaseMaxHp(next.baseLevel, next.buffs);
    next.baseHp = Math.min(max, next.baseHp + Math.ceil(max * 0.2));
  }
  return { save: next, eraUp, nextBattle, completed: false };
}

export function primalScore(save) {
  const normalized = normalizePrimalSave(save);
  const era = primalEraForBattle(normalized.battle);
  const unitLevels = Object.values(normalized.unitLevels || {}).reduce((sum, value) => sum + Math.max(0, value - 1), 0);
  const tech = Object.values(normalized.tech || {}).reduce((sum, value) => sum + Math.max(0, value), 0);
  const blocks = primalBlockCount(normalized);
  return Math.round(
    normalized.cleared * 120 +
      (era.id - 1) * 900 +
      unitLevels * 30 +
      (normalized.baseLevel - 1) * 40 +
      tech * 35 +
      blocks * 20 +
      normalized.totalMerges * 2,
  );
}

export function primalPower(save) {
  const normalized = normalizePrimalSave(save);
  const era = primalEraForBattle(normalized.battle);
  const units = era.units.map((id) => primalUnitStats(id, normalized));
  const avgAtk = units.reduce((sum, unit) => sum + unit.attack, 0) / Math.max(1, units.length);
  return Math.round(avgAtk * (1 + 0.1 * (normalized.baseLevel - 1)));
}

export function formatPrimalNumber(value) {
  const number = Math.max(0, Math.round(Number(value) || 0));
  if (number >= 100000000) return `${(number / 100000000).toFixed(2).replace(/\.?0+$/, '')}亿`;
  if (number >= 10000) return `${(number / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(number);
}
