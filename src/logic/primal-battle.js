// 原始超进化 · 自动战斗推演（纯逻辑，无 DOM）
// 1D 战场：我方营地 x=0.05，敌方营地 x=0.95；双方方块定时出兵，单位向前推进、
// 遇敌交战、打到对方营地；敌方营地血量归零即胜利。UI 只负责按 state 渲染与播放事件。

import {
  PRIMAL_BOSS,
  PRIMAL_ENEMIES,
  PRIMAL_UNITS,
  primalBaseMaxHp,
  primalBattleConfig,
  primalBuffEffects,
  primalEnemyStats,
  primalEraForBattle,
  primalUnitStats,
} from './primal.js';

export const PRIMAL_ALLY_BASE_X = 0.05;
export const PRIMAL_ENEMY_BASE_X = 0.95;
export const PRIMAL_MAX_ALLY_UNITS = 26;
export const PRIMAL_MAX_ENEMY_UNITS = 26;
export const PRIMAL_WARCRY_COOLDOWN = 14;
export const PRIMAL_WARCRY_DURATION = 5;
export const PRIMAL_METEOR_BASE_RATIO = 0.18;
export const PRIMAL_PICKUP_TTL = 2.2;
export const PRIMAL_PICKUP_BONUS = 1.25;
export const PRIMAL_BATTLE_TIME_LIMIT = 90;
export const PRIMAL_BOSS_SLAM_FIRST = 8;
export const PRIMAL_BOSS_SLAM_INTERVAL = 10;
export const PRIMAL_BOSS_SLAM_WINDUP = 1.1;
export const PRIMAL_BOSS_SLAM_ALLY_RATIO = 0.08;
export const PRIMAL_BOSS_SLAM_BASE_RATIO = 0.02;
export const PRIMAL_BOSS_ENRAGE_RATIO = 0.4;

function round2(value) {
  return Math.round(value * 100) / 100;
}

function makeUnit(state, side, unitId, stats, x, lane, level = 1) {
  const id = `u${state.nextUnitId}`;
  state.nextUnitId += 1;
  return {
    id,
    side,
    unitId,
    name: stats.name,
    art: stats.art,
    role: stats.role,
    weapon: stats.weapon || 'club',
    x: round2(x),
    lane,
    hp: stats.hp,
    maxHp: stats.hp,
    attack: stats.attack,
    speed: stats.speed,
    range: stats.range,
    cooldown: stats.cooldown,
    cooldownLeft: 0.25 + state.rng() * 0.35,
    level,
    splash: stats.splash || 0,
    dead: false,
    hitAt: 0,
  };
}

export function createPrimalBattle(save, options = {}) {
  const battle = options.battle || save.battle || 1;
  const config = primalBattleConfig(battle);
  const era = primalEraForBattle(battle);
  const baseMax = primalBaseMaxHp(save.baseLevel, save.buffs);
  const baseHp = Math.max(1, Math.min(baseMax, Number(save.baseHp) || baseMax));
  return {
    battle,
    rng: typeof options.rng === 'function' ? options.rng : Math.random,
    config,
    eraId: era.id,
    elite: config.elite,
    boss: config.boss,
    baseMax,
    baseHp,
    enemyBaseMax: config.enemyBaseHp,
    enemyBaseHp: config.enemyBaseHp,
    units: [],
    projectiles: [],
    pickups: [],
    spawnTimers: new Map(),
    enemySpawnTimer: 1.2,
    nextUnitId: 1,
    nextProjectileId: 1,
    nextPickupId: 1,
    time: 0,
    phase: 'playing',
    kills: 0,
    meatCollected: 0,
    coinsCollected: 0,
    crystalsCollected: 0,
    warcryUntil: 0,
    warcryReadyAt: 0,
    warcryPower: 1.4,
    warcryActive: false,
    meteorUsed: 0,
    bossSlamAt: config.boss ? PRIMAL_BOSS_SLAM_FIRST : 0,
    bossSlamWindup: false,
    bossEnraged: false,
    bossSlamCount: 0,
    damageDealt: 0,
    damageTaken: 0,
  };
}

export function primalBattleSummary(state) {
  return {
    battle: state.battle,
    eraId: state.eraId,
    elite: state.elite,
    boss: state.boss,
    baseHp: state.baseHp,
    baseMax: state.baseMax,
    enemyBaseHp: state.enemyBaseHp,
    enemyBaseMax: state.enemyBaseMax,
    phase: state.phase,
    time: Math.round(state.time * 10) / 10,
    allies: state.units.filter((unit) => unit.side === 'ally' && !unit.dead).length,
    enemies: state.units.filter((unit) => unit.side === 'enemy' && !unit.dead).length,
    kills: state.kills,
    pickups: state.pickups.length,
    meatCollected: state.meatCollected,
    coinsCollected: state.coinsCollected,
    warcryReady: state.time >= state.warcryReadyAt,
    warcryActive: state.time < state.warcryUntil,
    bossEnraged: Boolean(state.bossEnraged),
    bossSlamAt: state.bossSlamAt || 0,
    bossSlamCount: state.bossSlamCount || 0,
  };
}

export function primalSpawnInterval(block, save) {
  const unit = PRIMAL_UNITS[block.unit];
  if (!unit) return 4;
  const effects = primalBuffEffects(save.buffs || {});
  return unit.spawn / (1 + 0.12 * (block.level - 1)) / effects.spawnMul;
}

export function primalWarcryCooldown(save) {
  const effects = primalBuffEffects(save.buffs || {});
  return PRIMAL_WARCRY_COOLDOWN * effects.warcryCdMul;
}

export function primalActivateWarcry(state, save) {
  if (state.phase !== 'playing') return null;
  if (state.time < state.warcryReadyAt) return null;
  const effects = primalBuffEffects(save.buffs || {});
  state.warcryUntil = state.time + PRIMAL_WARCRY_DURATION;
  state.warcryReadyAt = state.time + primalWarcryCooldown(save);
  state.warcryPower = 1.4 * effects.warcryPowerMul;
  state.warcryActive = true;
  return { type: 'warcry', until: state.warcryUntil, power: state.warcryPower };
}

export function primalMeteorStrike(state, save) {
  if (state.phase !== 'playing') return null;
  const config = state.config;
  const baseDamage = Math.max(1, Math.round(state.enemyBaseMax * PRIMAL_METEOR_BASE_RATIO));
  state.enemyBaseHp = Math.max(0, state.enemyBaseHp - baseDamage);
  state.meteorUsed += 1;
  state.damageDealt += baseDamage;
  const events = [{ type: 'meteor', damage: baseDamage, x: PRIMAL_ENEMY_BASE_X }];
  for (const unit of state.units) {
    if (unit.side !== 'enemy' || unit.dead) continue;
    const damage = Math.max(1, Math.round(unit.maxHp * 0.45));
    unit.hp -= damage;
    if (unit.hp <= 0) {
      unit.dead = true;
      state.kills += 1;
      events.push({ type: 'death', id: unit.id, side: 'enemy', x: unit.x, lane: unit.lane, drops: rollDrop(state, config, unit) });
    }
  }
  if (state.enemyBaseHp <= 0) {
    state.phase = 'victory';
    events.push({ type: 'victory' });
  }
  return events;
}

function rollDrop(state, config, unit) {
  const enemy = PRIMAL_ENEMIES[config.enemyId] || PRIMAL_ENEMIES.sabertooth;
  const isElite = config.elite || config.boss;
  const meat = Math.round((enemy.drop.meat + config.battle * 0.06) * (isElite ? 1.6 : 1));
  const coin = Math.round((enemy.drop.coin + config.battle * 0.1) * (isElite ? 1.6 : 1));
  const isCoin = state.rng() < 0.38;
  return {
    resource: isCoin ? 'coin' : 'meat',
    amount: isCoin ? coin : meat,
  };
}

function spawnPickup(state, drop, x, lane) {
  const pickup = {
    id: `p${state.nextPickupId}`,
    resource: drop.resource,
    amount: drop.amount,
    x: round2(Math.max(0.12, Math.min(0.88, x))),
    lane,
    age: 0,
    ttl: PRIMAL_PICKUP_TTL,
    collected: false,
  };
  state.nextPickupId += 1;
  state.pickups.push(pickup);
  return pickup;
}

function pickLane(state) {
  return Math.floor(state.rng() * 3);
}

function syncSpawnTimers(state, save) {
  const next = new Map();
  for (const block of save.cells || []) {
    if (!block || block.kind !== 'unit') continue;
    const existing = state.spawnTimers.get(block.uid);
    next.set(block.uid, existing == null ? 0.6 : existing);
  }
  state.spawnTimers = next;
}

function spawnAlly(state, save, block) {
  const allies = state.units.filter((unit) => unit.side === 'ally' && !unit.dead);
  if (allies.length >= PRIMAL_MAX_ALLY_UNITS) return [];
  const stats = primalUnitStats(block.unit, save);
  if (!stats) return [];
  const events = [];
  for (let i = 0; i < block.level; i += 1) {
    const alive = state.units.filter((unit) => unit.side === 'ally' && !unit.dead).length;
    if (alive >= PRIMAL_MAX_ALLY_UNITS) break;
    const unit = makeUnit(state, 'ally', block.unit, stats, PRIMAL_ALLY_BASE_X + 0.02 + i * 0.012, (pickLane(state) + i) % 3, block.level);
    state.units.push(unit);
    events.push({ type: 'spawn', id: unit.id, side: 'ally', unitId: unit.unitId, x: unit.x, lane: unit.lane });
  }
  return events;
}

function spawnEnemies(state, save) {
  const config = state.config;
  const enemies = state.units.filter((unit) => unit.side === 'enemy' && !unit.dead);
  if (enemies.length >= PRIMAL_MAX_ENEMY_UNITS) return [];
  const stats = primalEnemyStats(config.enemyId, config.battle, { elite: config.elite, boss: config.boss });
  const events = [];
  for (let i = 0; i < config.enemyCount; i += 1) {
    const alive = state.units.filter((unit) => unit.side === 'enemy' && !unit.dead).length;
    if (alive >= PRIMAL_MAX_ENEMY_UNITS) break;
    const unit = makeUnit(state, 'enemy', config.enemyId, stats, PRIMAL_ENEMY_BASE_X - 0.02 - i * 0.014, (pickLane(state) + i) % 3, 1);
    state.units.push(unit);
    events.push({ type: 'spawn', id: unit.id, side: 'enemy', unitId: unit.unitId, x: unit.x, lane: unit.lane });
  }
  return events;
}

function nearestTarget(unit, state) {
  const enemies = state.units.filter((item) => item.side !== unit.side && !item.dead);
  if (unit.side === 'ally') {
    const ahead = enemies.filter((item) => item.x >= unit.x - 0.03);
    if (ahead.length) {
      ahead.sort((a, b) => Math.abs(a.x - unit.x) - Math.abs(b.x - unit.x));
      return ahead[0];
    }
    // 有敌人已经摸到营地：回防最近的敌人。
    const home = enemies.filter((item) => item.x <= 0.18);
    if (home.length) {
      home.sort((a, b) => a.x - b.x);
      return home[0];
    }
    return null;
  }
  const ahead = enemies.filter((item) => item.x <= unit.x + 0.03);
  if (ahead.length) {
    ahead.sort((a, b) => Math.abs(a.x - unit.x) - Math.abs(b.x - unit.x));
    return ahead[0];
  }
  const home = enemies.filter((item) => item.x >= 0.82);
  if (home.length) {
    home.sort((a, b) => b.x - a.x);
    return home[0];
  }
  return null;
}

function dealDamage(state, attacker, target, damage, events) {
  if (target.dead) return;
  target.hp -= damage;
  target.hitAt = state.time;
  if (target.side === 'enemy') state.damageDealt += damage;
  else state.damageTaken += damage;
  events.push({
    type: 'hit',
    targetId: target.id,
    targetSide: target.side,
    attackerId: attacker?.id || null,
    attackerSide: attacker?.side || null,
    x: target.x,
    lane: target.lane,
    damage,
    hp: Math.max(0, target.hp),
  });
  if (target.hp <= 0) {
    target.dead = true;
    if (target.side === 'enemy') {
      state.kills += 1;
      const drop = rollDrop(state, state.config, target);
      const pickup = spawnPickup(state, drop, target.x, target.lane);
      events.push({ type: 'death', id: target.id, side: 'enemy', x: target.x, lane: target.lane, drops: drop, pickupId: pickup.id });
    } else {
      events.push({ type: 'death', id: target.id, side: 'ally', x: target.x, lane: target.lane });
    }
  }
}

function fireProjectile(state, unit, target, targetIsBase, events) {
  const projectile = {
    id: `pr${state.nextProjectileId}`,
    side: unit.side,
    kind: unit.weapon,
    x: unit.x + (unit.side === 'ally' ? 0.02 : -0.02),
    lane: unit.lane,
    targetId: targetIsBase ? null : target.id,
    targetBase: targetIsBase,
    targetX: targetIsBase
      ? unit.side === 'ally'
        ? PRIMAL_ENEMY_BASE_X
        : PRIMAL_ALLY_BASE_X
      : target.x,
    speed: unit.weapon === 'laser' ? 0.95 : unit.weapon === 'bullet' ? 0.85 : 0.7,
    damage: Math.round(unit.attack * (state.time < state.warcryUntil && unit.side === 'ally' ? state.warcryPower : 1)),
    splash: unit.splash || 0,
    hitAt: 0,
  };
  state.nextProjectileId += 1;
  state.projectiles.push(projectile);
  events.push({ type: 'shoot', id: projectile.id, side: unit.side, kind: unit.weapon, x: projectile.x, lane: unit.lane });
}

function applyBaseDamage(state, side, damage, events) {
  if (side === 'ally') {
    state.enemyBaseHp = Math.max(0, state.enemyBaseHp - damage);
    state.damageDealt += damage;
    events.push({ type: 'base-hit', side: 'enemy', damage, hp: state.enemyBaseHp });
    if (state.enemyBaseHp <= 0 && state.phase === 'playing') {
      state.phase = 'victory';
      events.push({ type: 'victory' });
    }
  } else {
    state.baseHp = Math.max(0, state.baseHp - damage);
    state.damageTaken += damage;
    events.push({ type: 'base-hit', side: 'ally', damage, hp: state.baseHp });
    if (state.baseHp <= 0 && state.phase === 'playing') {
      state.phase = 'defeat';
      events.push({ type: 'defeat' });
    }
  }
}

/**
 * 推进一步（dt 秒）。返回给 UI 播放的事件列表；state 原地更新。
 */
export function stepPrimalBattle(state, dt, save) {
  const events = [];
  if (state.phase !== 'playing') return events;
  const step = Math.max(0, Math.min(0.35, Number(dt) || 0));
  if (step <= 0) return events;
  state.time += step;
  // Overtime: a stalemate (usually from an under-levelled board) ends as a retreat.
  if (state.time >= PRIMAL_BATTLE_TIME_LIMIT && state.phase === 'playing') {
    state.phase = 'defeat';
    state.timeout = true;
    events.push({ type: 'defeat', reason: 'timeout' });
    return events;
  }
  const effects = primalBuffEffects(save.buffs || {});
  const config = state.config;

  // 0) Boss 狂暴：半血后出兵更快、震击更痛。
  if (config.boss && state.phase === 'playing' && !state.bossEnraged && state.enemyBaseHp <= state.enemyBaseMax * PRIMAL_BOSS_ENRAGE_RATIO) {
    state.bossEnraged = true;
    events.push({ type: 'boss-enrage' });
  }

  // 1) 出兵
  syncSpawnTimers(state, save);
  for (const block of save.cells || []) {
    if (!block || block.kind !== 'unit') continue;
    let timer = state.spawnTimers.get(block.uid) ?? 0.6;
    timer -= step;
    if (timer <= 0) {
      events.push(...spawnAlly(state, save, block));
      timer = primalSpawnInterval(block, save);
    }
    state.spawnTimers.set(block.uid, timer);
  }
  state.enemySpawnTimer -= step;
  if (state.enemySpawnTimer <= 0) {
    events.push(...spawnEnemies(state, save));
    state.enemySpawnTimer = config.enemySpawnInterval * (state.bossEnraged ? 0.88 : 1) * (0.9 + state.rng() * 0.2);
  }

  // 1.5) 时空恶霸：蓄力 → 时空震击（每 8.5 秒；半血狂暴后更痛）
  if (config.boss && state.phase === 'playing') {
    if (!state.bossSlamWindup && state.time >= state.bossSlamAt - PRIMAL_BOSS_SLAM_WINDUP) {
      state.bossSlamWindup = true;
      events.push({ type: 'boss-windup', in: PRIMAL_BOSS_SLAM_WINDUP, count: state.bossSlamCount + 1, enraged: state.bossEnraged });
    }
    if (state.time >= state.bossSlamAt) {
      state.bossSlamWindup = false;
      state.bossSlamCount += 1;
      state.bossSlamAt += PRIMAL_BOSS_SLAM_INTERVAL;
      const enraged = state.bossEnraged;
      const baseDamage = Math.max(1, Math.round(state.baseMax * PRIMAL_BOSS_SLAM_BASE_RATIO * (enraged ? 1.15 : 1)));
      events.push({ type: 'boss-slam', damage: baseDamage, count: state.bossSlamCount, enraged });
      for (const unit of [...state.units]) {
        if (unit.side !== 'ally' || unit.dead) continue;
        const damage = Math.max(1, Math.round(unit.maxHp * PRIMAL_BOSS_SLAM_ALLY_RATIO * (enraged ? 1.15 : 1)));
        dealDamage(state, null, unit, damage, events);
      }
      if (state.phase === 'playing') applyBaseDamage(state, 'enemy', baseDamage, events);
      if (state.phase !== 'playing') return events;
    }
  }

  // 2) 单位行动
  for (const unit of state.units) {
    if (unit.dead) continue;
    unit.cooldownLeft -= step;
    const target = nearestTarget(unit, state);
    const warcry = unit.side === 'ally' && state.time < state.warcryUntil;
    const speedMul = warcry ? 1.25 : 1;
    if (target) {
      const dist = Math.abs(target.x - unit.x);
      if (dist <= unit.range + 0.008) {
        if (unit.cooldownLeft <= 0) {
          unit.cooldownLeft = unit.cooldown;
          if (unit.role === 'ranged') {
            fireProjectile(state, unit, target, false, events);
          } else {
            const damage = Math.round(unit.attack * (warcry ? state.warcryPower : 1));
            dealDamage(state, unit, target, damage, events);
            events.push({ type: 'attack', id: unit.id, side: unit.side, x: unit.x, lane: unit.lane, targetId: target.id });
          }
        }
      } else {
        const dir = target.x > unit.x ? 1 : -1;
        const nextX = unit.x + dir * unit.speed * speedMul * step;
        const stopX = target.x - dir * Math.max(0.012, unit.range * 0.85);
        unit.x = round2(dir > 0 ? Math.min(nextX, stopX) : Math.max(nextX, stopX));
      }
    } else {
      // 没有可打的单位：推进到对方营地并攻击营地。
      if (unit.side === 'ally') {
        const baseRange = PRIMAL_ENEMY_BASE_X - unit.x;
        if (baseRange <= unit.range + 0.012) {
          if (unit.cooldownLeft <= 0) {
            unit.cooldownLeft = unit.cooldown;
            if (unit.role === 'ranged') {
              fireProjectile(state, unit, null, true, events);
            } else {
              const damage = Math.round(unit.attack * (warcry ? state.warcryPower : 1));
              applyBaseDamage(state, 'ally', damage, events);
              events.push({ type: 'attack', id: unit.id, side: 'ally', x: unit.x, lane: unit.lane, targetId: 'enemy-base' });
            }
          }
        } else {
          unit.x = round2(Math.min(PRIMAL_ENEMY_BASE_X - unit.range * 0.9, unit.x + unit.speed * speedMul * step));
        }
      } else {
        const baseRange = unit.x - PRIMAL_ALLY_BASE_X;
        if (baseRange <= unit.range + 0.012) {
          if (unit.cooldownLeft <= 0) {
            unit.cooldownLeft = unit.cooldown;
            const damage = Math.round(unit.attack);
            applyBaseDamage(state, 'enemy', damage, events);
            events.push({ type: 'attack', id: unit.id, side: 'enemy', x: unit.x, lane: unit.lane, targetId: 'ally-base' });
          }
        } else {
          unit.x = round2(Math.max(PRIMAL_ALLY_BASE_X + unit.range * 0.9, unit.x - unit.speed * step));
        }
      }
    }
    if (state.phase !== 'playing') break;
  }

  // 3) 投射物
  if (state.phase === 'playing' || state.projectiles.length) {
    const survivors = [];
    for (const projectile of state.projectiles) {
      const dir = projectile.side === 'ally' ? 1 : -1;
      projectile.x = round2(projectile.x + dir * projectile.speed * step);
      let arrived = false;
      if (projectile.targetBase) {
        arrived = dir > 0 ? projectile.x >= projectile.targetX - 0.01 : projectile.x <= projectile.targetX + 0.01;
      } else {
        const target = state.units.find((unit) => unit.id === projectile.targetId);
        if (!target || target.dead) {
          // 目标已倒下：箭矢继续飞到原位置后消失。
          arrived = dir > 0 ? projectile.x >= projectile.targetX : projectile.x <= projectile.targetX;
        } else {
          projectile.targetX = target.x;
          arrived = dir > 0 ? projectile.x >= target.x - 0.02 : projectile.x <= target.x + 0.02;
        }
      }
      if (!arrived) {
        survivors.push(projectile);
        continue;
      }
      if (projectile.targetBase) {
        applyBaseDamage(state, projectile.side, projectile.damage, events);
      } else {
        const target = state.units.find((unit) => unit.id === projectile.targetId);
        if (target && !target.dead) {
          dealDamage(state, null, target, projectile.damage, events);
        }
        if (projectile.splash > 0) {
          for (const other of state.units) {
            if (other.side === projectile.side || other.dead) continue;
            if (Math.abs(other.x - projectile.x) <= projectile.splash) {
              const splashDamage = Math.max(1, Math.round(projectile.damage * 0.5));
              dealDamage(state, null, other, splashDamage, events);
            }
          }
        }
      }
      if (state.phase !== 'playing') break;
    }
    state.projectiles = survivors;
  }

  // 4) 掉落物（自动拾取）
  if (state.pickups.length) {
    const remaining = [];
    for (const pickup of state.pickups) {
      if (pickup.collected) continue;
      pickup.age += step;
      if (pickup.age >= pickup.ttl) {
        pickup.collected = true;
        const amount = pickup.resource === 'coin' ? Math.round(pickup.amount * effects.coinMul) : Math.round(pickup.amount * effects.meatMul);
        if (pickup.resource === 'coin') state.coinsCollected += amount;
        else state.meatCollected += amount;
        events.push({ type: 'collect', id: pickup.id, resource: pickup.resource, amount, x: pickup.x, lane: pickup.lane, auto: true });
      } else {
        remaining.push(pickup);
      }
    }
    state.pickups = remaining;
  }

  // 5) 战斗结束：把还在地上的掉落物自动收进结算。
  if (state.phase !== 'playing' && state.pickups.length) {
    for (const pickup of state.pickups) {
      if (pickup.collected) continue;
      pickup.collected = true;
      const amount = pickup.resource === 'coin' ? Math.round(pickup.amount * effects.coinMul) : Math.round(pickup.amount * effects.meatMul);
      if (pickup.resource === 'coin') state.coinsCollected += amount;
      else state.meatCollected += amount;
      events.push({ type: 'collect', id: pickup.id, resource: pickup.resource, amount, x: pickup.x, lane: pickup.lane, auto: true });
    }
    state.pickups = [];
  }

  // 6) 清理尸体（保留一帧给 UI 播死亡动画）
  if (state.units.length > 120) {
    state.units = state.units.filter((unit) => !unit.dead);
  }
  return events;
}

/** 点击拾取掉落物：立刻收取并 +25% 奖励。 */
export function primalCollectPickup(state, pickupId, save) {
  if (state.phase !== 'playing') return null;
  const pickup = state.pickups.find((item) => item.id === pickupId && !item.collected);
  if (!pickup) return null;
  const effects = primalBuffEffects(save.buffs || {});
  const amount = Math.round(pickup.amount * (pickup.resource === 'coin' ? effects.coinMul : effects.meatMul) * PRIMAL_PICKUP_BONUS);
  pickup.collected = true;
  state.pickups = state.pickups.filter((item) => item !== pickup);
  if (pickup.resource === 'coin') state.coinsCollected += amount;
  else state.meatCollected += amount;
  return { type: 'collect', id: pickup.id, resource: pickup.resource, amount, x: pickup.x, lane: pickup.lane, auto: false, bonus: true };
}

/** 点击己方单位：摸一下部落战士，掉一点金币（调研：点击生物得金币）。 */
export function primalTapAlly(state, save, unitId) {
  if (state.phase !== 'playing') return null;
  const unit = state.units.find((item) => item.id === unitId && item.side === 'ally' && !item.dead);
  if (!unit) return null;
  const era = primalEraForBattle(state.battle);
  const amount = Math.max(1, Math.round((1 + 0.8 * (era.id - 1)) * (1 + 0.1 * (Number(save.tech?.coin) || 0))));
  state.coinsCollected += amount;
  return { type: 'tap', id: unit.id, amount, x: unit.x, lane: unit.lane };
}

/** 把战斗中打到的肉/金币结算进存档。 */
export function primalBankBattleLoot(save, state) {
  const next = { ...save };
  next.meat = (Number(save.meat) || 0) + state.meatCollected;
  next.coins = (Number(save.coins) || 0) + state.coinsCollected;
  next.crystals = (Number(save.crystals) || 0) + state.crystalsCollected;
  next.totalCoins = (Number(save.totalCoins) || 0) + state.coinsCollected;
  next.totalKills = (Number(save.totalKills) || 0) + state.kills;
  return next;
}
