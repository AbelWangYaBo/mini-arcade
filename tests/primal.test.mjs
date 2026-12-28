import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIMAL_BATTLE_TOTAL,
  PRIMAL_BLOCK_MAX_LEVEL,
  PRIMAL_BOARD_SIZE,
  PRIMAL_BUFF_MAX_STACKS,
  PRIMAL_ERAS,
  PRIMAL_LOCKED_CELLS,
  PRIMAL_OFFLINE_CAP_SECONDS,
  PRIMAL_UNITS,
  createPrimalSave,
  normalizePrimalSave,
  parsePrimalSave,
  serializePrimalSave,
  primalAdvanceBattle,
  primalApplyBuff,
  primalBaseMaxHp,
  primalBaseUpgradeCost,
  primalBattleConfig,
  primalBlockCount,
  primalBuffEffects,
  primalBuyBlock,
  primalBuyCost,
  primalCanMergeBlocks,
  primalClaimOffline,
  primalClaimRewards,
  primalCoinRate,
  primalConsumeTrayMeteor,
  primalEraForBattle,
  primalEraPower,
  primalExchangeMeat,
  primalIsBossBattle,
  primalIsEraFinalBattle,
  primalIsEliteBattle,
  primalMergeBlocks,
  primalOfflineGain,
  primalPlaceBlock,
  primalRefreshCost,
  primalRefreshTray,
  primalRollBuffs,
  primalScore,
  primalSellBlock,
  primalSellValue,
  primalShopUnits,
  primalTechCost,
  primalUnitStats,
  primalUnitUpgradeCost,
  primalUnlockedCells,
  primalUpgradeBase,
  primalUpgradeTech,
  primalUpgradeUnit,
} from '../src/logic/primal.js';
import {
  createPrimalBattle,
  PRIMAL_BATTLE_TIME_LIMIT,
  PRIMAL_BOSS_ENRAGE_RATIO,
  PRIMAL_BOSS_SLAM_BASE_RATIO,
  PRIMAL_BOSS_SLAM_FIRST,
  primalActivateWarcry,
  primalBankBattleLoot,
  primalCollectPickup,
  primalMeteorStrike,
  primalSpawnInterval,
  primalTapAlly,
  primalWarcryCooldown,
  stepPrimalBattle,
} from '../src/logic/primal-battle.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('primal eras cover 999 battles across five ages with two units each', () => {
  assert.equal(PRIMAL_ERAS.length, 5);
  assert.equal(PRIMAL_ERAS[0].from, 1);
  assert.equal(PRIMAL_ERAS[0].to, 80);
  assert.equal(PRIMAL_ERAS[4].to, PRIMAL_BATTLE_TOTAL);
  for (const era of PRIMAL_ERAS) {
    assert.equal(era.units.length, 2);
    assert.ok(era.units.every((id) => PRIMAL_UNITS[id]));
    assert.ok(era.units.some((id) => PRIMAL_UNITS[id].role === 'ranged'), 'each era fields a ranged unit');
    assert.ok(era.units.every((id) => ['melee', 'ranged'].includes(PRIMAL_UNITS[id].role)));
  }
  assert.equal(primalEraForBattle(1).id, 1);
  assert.equal(primalEraForBattle(80).id, 1);
  assert.equal(primalEraForBattle(81).id, 2);
  assert.equal(primalEraForBattle(161).id, 3);
  assert.equal(primalEraForBattle(241).id, 4);
  assert.equal(primalEraForBattle(321).id, 5);
  assert.equal(primalEraForBattle(999).id, 5);
  assert.equal(primalIsEraFinalBattle(80), true);
  assert.equal(primalIsEraFinalBattle(81), false);
  assert.equal(primalIsEraFinalBattle(320), true);
  assert.equal(primalIsEraFinalBattle(400), false);
});

test('battle config marks elites every 5 battles and bosses every 80', () => {
  const first = primalBattleConfig(1);
  assert.equal(first.elite, false);
  assert.equal(first.boss, false);
  assert.equal(first.enemyId, 'sabertooth');
  assert.equal(first.rewards.crystals, 0);

  const elite = primalBattleConfig(10);
  assert.equal(elite.elite, true);
  assert.equal(elite.boss, false);
  assert.equal(elite.rewards.crystals, 1);
  assert.ok(elite.enemyBaseHp > first.enemyBaseHp);

  const boss = primalBattleConfig(80);
  assert.equal(boss.boss, true);
  assert.equal(boss.elite, false, 'boss battles are not counted as elites');
  assert.equal(boss.enemyName, '时空恶霸');
  assert.equal(boss.rewards.crystals, 5);
  assert.equal(boss.isEraFinal, true);

  assert.equal(primalIsEliteBattle(15), true);
  assert.equal(primalIsEliteBattle(80), false);
  assert.equal(primalIsBossBattle(160), true);
  assert.equal(primalBattleConfig(81).enemyId, 'dragon');
  assert.equal(primalBattleConfig(400).enemyId, 'alien');
  assert.ok(primalBattleConfig(999).enemyBaseHp > primalBattleConfig(500).enemyBaseHp);
});

test('starter save has one caveman block and full resources', () => {
  const save = createPrimalSave(1000);
  assert.equal(save.battle, 1);
  assert.equal(save.era, 1);
  assert.equal(save.meat, 30);
  assert.equal(save.baseHp, 100);
  assert.equal(primalBlockCount(save), 1);
  assert.deepEqual(save.cells[0], { uid: 1, kind: 'unit', unit: 'caveman', level: 1 });
  assert.equal(save.cells.filter(Boolean).length, 1);
  assert.equal(save.tray.length, 3);
  assert.equal(primalUnlockedCells(0).filter(Boolean).length, PRIMAL_BOARD_SIZE - PRIMAL_LOCKED_CELLS.length);
});

test('locked cells unlock at their battle milestones', () => {
  assert.equal(primalUnlockedCells(2)[5], false);
  assert.equal(primalUnlockedCells(3)[5], true);
  assert.equal(primalUnlockedCells(5)[10], false);
  assert.equal(primalUnlockedCells(6)[10], true);
  assert.equal(primalUnlockedCells(9)[15], false);
  assert.equal(primalUnlockedCells(10)[15], true);
  assert.equal(primalUnlockedCells(14)[16], false);
  assert.equal(primalUnlockedCells(15)[16], true);
  const save = createPrimalSave();
  save.tray[0] = { uid: 8, kind: 'unit', unit: 'caveman', level: 1 };
  const blocked = primalPlaceBlock(save, { zone: 'tray', index: 0 }, { zone: 'board', index: 5 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'locked');
  assert.equal(blocked.unlockAt, 3);
});

test('placing, moving and merging blocks works on the board and tray', () => {
  const save = createPrimalSave();
  save.meat = 100;
  const bought = primalBuyBlock(save, seededRng(1));
  assert.equal(bought.ok, true);
  assert.ok(bought.save.tray.filter(Boolean).length >= 1);
  let next = bought.save;
  // move tray block to an empty unlocked cell
  const trayIndex = next.tray.findIndex(Boolean);
  const moved = primalPlaceBlock(next, { zone: 'tray', index: trayIndex }, { zone: 'board', index: 1 });
  assert.equal(moved.ok, true);
  next = moved.save;
  assert.equal(next.cells[1].unit, bought.block.unit);
  assert.equal(next.tray[trayIndex], null);

  // merge two same unit + same level blocks
  const unit = next.cells[1].unit;
  next.cells[2] = { uid: 50, kind: 'unit', unit, level: 1 };
  next.nextUid = 51;
  const merged = primalPlaceBlock(next, { zone: 'board', index: 2 }, { zone: 'board', index: 1 });
  assert.equal(merged.ok, true);
  assert.equal(merged.kind, 'merge');
  assert.equal(merged.save.cells[1].level, 2);
  assert.equal(merged.save.cells[2], null);
  assert.equal(merged.save.totalMerges, 1);

  // different units or levels cannot merge
  assert.equal(primalMergeBlocks({ unit: 'caveman', level: 1 }, { unit: 'slinger', level: 1 }), null);
  assert.equal(primalMergeBlocks({ unit: 'caveman', level: 1 }, { unit: 'caveman', level: 2 }), null);
  assert.equal(primalMergeBlocks({ unit: 'caveman', level: PRIMAL_BLOCK_MAX_LEVEL }, { unit: 'caveman', level: PRIMAL_BLOCK_MAX_LEVEL }), null);
  assert.equal(primalCanMergeBlocks({ unit: 'caveman', level: 2 }, { unit: 'caveman', level: 2 }), true);
  const mismatch = primalPlaceBlock(merged.save, { zone: 'board', index: 1 }, { zone: 'board', index: 0 });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.reason, 'mismatch');
});

test('buying blocks spends meat and respects a full tray', () => {
  const save = createPrimalSave();
  save.meat = 11;
  const cost = primalBuyCost(save);
  assert.equal(cost, 11);
  const first = primalBuyBlock(save, seededRng(2));
  assert.equal(first.ok, true);
  assert.equal(first.save.meat, 0);
  assert.equal(primalBuyBlock(first.save, seededRng(3)).reason, 'meat');

  save.meat = 500;
  save.tray = [
    { uid: 10, kind: 'unit', unit: 'caveman', level: 1 },
    { uid: 11, kind: 'unit', unit: 'slinger', level: 1 },
    { uid: 12, kind: 'unit', unit: 'caveman', level: 1 },
  ];
  const full = primalBuyBlock(save, seededRng(4));
  assert.equal(full.ok, false);
  assert.equal(full.reason, 'tray-full');
});

test('refresh tray rerolls units for the current era and charges meat', () => {
  const save = createPrimalSave();
  save.battle = 90;
  save.meat = 50;
  save.tray = [
    { uid: 10, kind: 'unit', unit: 'caveman', level: 1 },
    { uid: 11, kind: 'unit', unit: 'caveman', level: 1 },
    { uid: 12, kind: 'meteor', unit: 'meteor', level: 1 },
  ];
  const cost = primalRefreshCost(save);
  const res = primalRefreshTray(save, seededRng(9));
  assert.equal(res.ok, true);
  assert.equal(res.save.meat, 50 - cost);
  assert.ok(primalShopUnits(res.save).includes(res.save.tray[0].unit));
  assert.ok(primalShopUnits(res.save).includes(res.save.tray[1].unit));
  assert.equal(res.save.tray[2].kind, 'meteor');
});

test('selling blocks refunds meat and frees the cell', () => {
  const save = createPrimalSave();
  save.cells[1] = { uid: 9, kind: 'unit', unit: 'slinger', level: 3 };
  save.meat = 5;
  const value = primalSellValue(save, save.cells[1]);
  assert.ok(value > 0);
  const res = primalSellBlock(save, { zone: 'board', index: 1 });
  assert.equal(res.ok, true);
  assert.equal(res.save.meat, 5 + value);
  assert.equal(res.save.cells[1], null);
  assert.equal(primalSellBlock(save, { zone: 'board', index: 2 }).ok, false);
});

test('meteor blocks can be placed on the board or consumed from the tray', () => {
  const save = createPrimalSave();
  save.tray[0] = { uid: 30, kind: 'meteor', unit: 'meteor', level: 1 };
  const placed = primalPlaceBlock(save, { zone: 'tray', index: 0 }, { zone: 'board', index: 3 });
  assert.equal(placed.ok, true);
  assert.equal(placed.kind, 'meteor');
  assert.equal(placed.at, 3);
  assert.equal(placed.save.tray[0], null);
  assert.equal(placed.save.cells[3], null, 'meteor is consumed on placement');

  const consumed = primalConsumeTrayMeteor(save, 0);
  assert.equal(consumed.ok, true);
  assert.equal(consumed.save.tray[0], null);
  assert.equal(primalConsumeTrayMeteor(save, 1).ok, false);
});

test('unit upgrades raise attack and hp; costs rise and respect max level', () => {
  const save = createPrimalSave();
  const base = primalUnitStats('caveman', save);
  assert.equal(base.attack, 9);
  assert.equal(base.hp, 42);
  const cost = primalUnitUpgradeCost('caveman', 1);
  assert.equal(save.coins, 0);
  assert.equal(primalUpgradeUnit(save, 'caveman').reason, 'coins');
  save.coins = cost;
  const res = primalUpgradeUnit(save, 'caveman');
  assert.equal(res.ok, true);
  assert.equal(res.save.coins, 0);
  assert.equal(res.save.unitLevels.caveman, 2);
  const upgraded = primalUnitStats('caveman', res.save);
  assert.ok(upgraded.attack > base.attack);
  assert.ok(upgraded.hp > base.hp);
  assert.ok(primalUnitUpgradeCost('caveman', 2) > cost);
  assert.equal(primalUnitUpgradeCost('caveman', 15), Infinity);
});

test('base upgrades raise max hp and heal a little; tech upgrades cost crystals', () => {
  const save = createPrimalSave();
  assert.equal(primalBaseMaxHp(1), 100);
  assert.equal(primalBaseMaxHp(5), 220);
  save.coins = 1000;
  const cost = primalBaseUpgradeCost(1);
  const res = primalUpgradeBase(save);
  assert.equal(res.ok, true);
  assert.equal(res.save.baseLevel, 2);
  assert.equal(res.save.coins, 1000 - cost);
  assert.equal(primalBaseMaxHp(2), 130);

  assert.equal(primalUpgradeTech(save, 'attack').reason, 'crystals');
  save.crystals = 3;
  const tech = primalUpgradeTech(save, 'attack');
  assert.equal(tech.ok, true);
  assert.equal(tech.cost, 1);
  assert.equal(tech.save.tech.attack, 1);
  const stats = primalUnitStats('caveman', tech.save);
  assert.ok(stats.attack > primalUnitStats('caveman', save).attack);
  assert.equal(primalTechCost('attack', 15), Infinity);
});

test('buffs stack up to a cap, apply instant effects and reset on era change', () => {
  const save = createPrimalSave();
  let next = save;
  for (let i = 0; i < PRIMAL_BUFF_MAX_STACKS + 3; i += 1) {
    next = primalApplyBuff(next, 'atk').save;
  }
  assert.equal(next.buffs.atk, PRIMAL_BUFF_MAX_STACKS);
  assert.ok(primalBuffEffects(next.buffs).atkMul > 1.5);
  assert.equal(primalRollBuffs(next, seededRng(1), 3).includes('atk'), false);

  const hurt = createPrimalSave();
  hurt.baseHp = 20;
  const healed = primalApplyBuff(hurt, 'heal').save;
  assert.equal(healed.baseHp, 70);
  const grown = primalApplyBuff(hurt, 'base').save;
  assert.equal(grown.buffs.baseBonus, 1);
  assert.equal(grown.baseHp, primalBaseMaxHp(grown.baseLevel, grown.buffs));
  assert.equal(primalBaseMaxHp(1, { baseBonus: 1 }), 125);
  const meteor = primalApplyBuff(createPrimalSave(), 'meteor').save;
  assert.equal(meteor.tray[0].kind, 'meteor');

  const buffed = createPrimalSave();
  buffed.buffs.atk = 3;
  buffed.buffs.baseBonus = 2;
  buffed.battle = 80;
  const adv = primalAdvanceBattle(buffed, 80);
  assert.equal(adv.eraUp, true);
  assert.equal(adv.nextBattle, 81);
  assert.equal(adv.save.era, 2);
  assert.equal(adv.save.buffs.atk, 0);
  assert.equal(adv.save.buffs.baseBonus, 0);
  assert.equal(adv.save.baseHp, primalBaseMaxHp(adv.save.baseLevel, adv.save.buffs));
});

test('battle rewards scale with battle and buffs; era final advances to the next era', () => {
  const save = createPrimalSave();
  save.battle = 10;
  const cfg = primalBattleConfig(10);
  const claimed = primalClaimRewards(save, 10, cfg);
  assert.equal(claimed.coins, cfg.rewards.coins);
  assert.equal(claimed.crystals, 1);
  assert.ok(claimed.meat > 0);

  const rich = createPrimalSave();
  rich.battle = 10;
  rich.buffs.coin = 2;
  const richClaim = primalClaimRewards(rich, 10, cfg);
  assert.ok(richClaim.coins > claimed.coins);

  const adv = primalAdvanceBattle(createPrimalSave(), 10);
  assert.equal(adv.eraUp, false);
  assert.equal(adv.nextBattle, 11);
  assert.equal(adv.save.cleared, 10);
  assert.equal(adv.save.completed, false);

  const final = primalAdvanceBattle({ ...createPrimalSave(), cleared: 998, battle: 999 }, 999);
  assert.equal(final.completed, true);
  assert.equal(final.save.completed, true);
});

test('offline income respects the 5 minute threshold and 8 hour cap', () => {
  const save = createPrimalSave(0);
  save.lastSeen = 0;
  assert.equal(primalOfflineGain(save, 60 * 1000).coins, 0);
  const twoHours = 2 * 3600 * 1000;
  const gain = primalOfflineGain(save, twoHours);
  assert.equal(gain.seconds, 7200);
  assert.ok(gain.coins > 0);
  assert.ok(gain.meat > 0);
  assert.equal(gain.capped, false);
  const capped = primalOfflineGain(save, 20 * 3600 * 1000);
  assert.equal(capped.seconds, PRIMAL_OFFLINE_CAP_SECONDS);
  assert.equal(capped.capped, true);
  const claimed = primalClaimOffline(save, twoHours);
  assert.equal(claimed.save.coins, gain.coins);
  assert.equal(claimed.save.meat, save.meat + gain.meat);
  assert.equal(claimed.save.lastSeen, twoHours);
  assert.ok(primalCoinRate(save) > 0);
});

test('meat exchange and save round-trip normalise damaged data', () => {
  const save = createPrimalSave();
  save.meat = 100;
  const ex = primalExchangeMeat(save);
  assert.equal(ex.ok, true);
  assert.equal(ex.save.meat, 40);
  assert.equal(ex.save.coins, 20);
  assert.equal(primalExchangeMeat(ex.save).ok, false);

  const raw = { battle: 9999, meat: -5, coins: 'x', cells: [{ unit: 'caveman', level: 99 }, null], tray: 'bad', baseLevel: 99 };
  const normalized = normalizePrimalSave(raw, 123);
  assert.equal(normalized.battle, PRIMAL_BATTLE_TOTAL);
  assert.equal(normalized.meat, 0);
  assert.equal(normalized.cells[0].level, PRIMAL_BLOCK_MAX_LEVEL);
  assert.equal(normalized.baseLevel, 30);
  assert.equal(normalized.tray.length, 3);
  const round = parsePrimalSave(serializePrimalSave(normalized), 123);
  assert.equal(round.battle, normalized.battle);
  assert.deepEqual(round.cells, normalized.cells);
  assert.equal(parsePrimalSave('{bad json', 1), null);
});

test('score and era power reward progress', () => {
  const early = createPrimalSave();
  const late = createPrimalSave();
  late.battle = 200;
  late.cleared = 199;
  late.unitLevels.caveman = 5;
  late.tech.attack = 4;
  late.totalMerges = 20;
  assert.ok(primalScore(late) > primalScore(early));
  assert.equal(primalEraPower(1, 1), 1);
  assert.equal(primalEraPower(1, 3), 1.7);
});

test('auto battle can be won by idling through battle 1', () => {
  const save = createPrimalSave();
  const state = createPrimalBattle(save, { rng: seededRng(5) });
  let guard = 0;
  const events = [];
  while (state.phase === 'playing' && guard < 1200) {
    events.push(...stepPrimalBattle(state, 0.1, save));
    guard += 1;
  }
  assert.equal(state.phase, 'victory');
  assert.ok(state.time > 5 && state.time < 60);
  assert.ok(events.some((event) => event.type === 'spawn'));
  assert.ok(events.some((event) => event.type === 'hit'));
  assert.ok(events.some((event) => event.type === 'death'));
  assert.ok(events.some((event) => event.type === 'victory'));
  assert.ok(state.kills > 0);
  assert.ok(state.meatCollected > 0 || state.coinsCollected > 0);
  assert.equal(state.enemyBaseHp, 0);
});

test('battle spawns from blocks, respects spawn buffs and warcry cooldown', () => {
  const save = createPrimalSave();
  save.cells[1] = { uid: 2, kind: 'unit', unit: 'slinger', level: 2 };
  const fast = createPrimalSave();
  fast.cells[1] = { uid: 2, kind: 'unit', unit: 'slinger', level: 2 };
  fast.buffs.spawn = 3;
  assert.ok(primalSpawnInterval(fast.cells[1], fast) < primalSpawnInterval(save.cells[1], save));

  const state = createPrimalBattle(save, { rng: seededRng(7) });
  for (let i = 0; i < 30; i += 1) stepPrimalBattle(state, 0.1, save);
  assert.ok(state.units.some((unit) => unit.side === 'ally' && unit.unitId === 'slinger'));
  assert.equal(primalActivateWarcry(state, save) !== null, true);
  assert.equal(primalActivateWarcry(state, save), null, 'warcry is on cooldown');
  assert.ok(state.warcryUntil > state.time);
  const cooldown = primalWarcryCooldown(save);
  assert.equal(cooldown, 14);
  assert.ok(primalWarcryCooldown({ ...save, buffs: { ...save.buffs, warcry: 2 } }) < cooldown);
});

test('a stalemate times out as a retreat at 90 seconds', () => {
  const save = createPrimalSave();
  const state = createPrimalBattle(save, { rng: seededRng(21) });
  state.time = PRIMAL_BATTLE_TIME_LIMIT - 0.05;
  const events = stepPrimalBattle(state, 0.1, save);
  assert.equal(state.phase, 'defeat');
  assert.equal(state.timeout, true);
  assert.ok(events.some((event) => event.type === 'defeat' && event.reason === 'timeout'));
});

test('boss battles telegraph and land a time slam; normal battles do not', () => {
  const save = createPrimalSave();
  save.battle = 80;
  save.cleared = 79;
  save.cells[1] = { uid: 2, kind: 'unit', unit: 'caveman', level: 1 };
  save.cells[2] = { uid: 3, kind: 'unit', unit: 'slinger', level: 1 };
  const state = createPrimalBattle(save, { rng: seededRng(31) });
  const events = [];
  let guard = 0;
  while (state.time < PRIMAL_BOSS_SLAM_FIRST + 0.4 && state.phase === 'playing' && guard < 400) {
    events.push(...stepPrimalBattle(state, 0.1, save));
    guard += 1;
  }
  const windup = events.find((event) => event.type === 'boss-windup');
  const slam = events.find((event) => event.type === 'boss-slam');
  assert.ok(windup, 'boss telegraphs before slamming');
  assert.ok(slam, 'boss slam lands');
  assert.ok(slam.damage >= 1);
  assert.ok(state.baseHp < state.baseMax, 'slam chips our base');
  assert.ok(state.bossSlamCount >= 1);
  assert.ok(events.some((event) => event.type === 'hit' && event.attackerId === null), 'slam hits allies');

  const normal = createPrimalSave();
  normal.battle = 3;
  normal.cleared = 2;
  const normalState = createPrimalBattle(normal, { rng: seededRng(32) });
  const normalEvents = [];
  let g2 = 0;
  while (normalState.time < 9 && normalState.phase === 'playing' && g2 < 200) {
    normalEvents.push(...stepPrimalBattle(normalState, 0.1, normal));
    g2 += 1;
  }
  assert.equal(normalEvents.some((event) => event.type === 'boss-slam' || event.type === 'boss-windup'), false);
});

test('boss enrages at low HP and slams harder', () => {
  const save = createPrimalSave();
  save.battle = 80;
  save.cleared = 79;
  save.cells[1] = { uid: 2, kind: 'unit', unit: 'caveman', level: 1 };
  const state = createPrimalBattle(save, { rng: seededRng(33) });
  state.enemyBaseHp = Math.floor(state.enemyBaseMax * (PRIMAL_BOSS_ENRAGE_RATIO - 0.01));
  const events = stepPrimalBattle(state, 0.1, save);
  assert.ok(events.some((event) => event.type === 'boss-enrage'));
  assert.equal(state.bossEnraged, true);
  state.bossSlamAt = state.time + 0.05;
  state.bossSlamWindup = true;
  const before = state.baseHp;
  const slamEvents = stepPrimalBattle(state, 0.1, save);
  const slam = slamEvents.find((event) => event.type === 'boss-slam');
  assert.ok(slam);
  assert.equal(slam.enraged, true);
  assert.ok(slam.damage >= Math.round(state.baseMax * PRIMAL_BOSS_SLAM_BASE_RATIO * 1.2));
  assert.equal(state.baseHp, Math.max(0, before - slam.damage));
});

test('meteor, pickups, ally taps and loot banking feed the save', () => {
  const save = createPrimalSave();
  const state = createPrimalBattle(save, { rng: seededRng(11) });
  for (let i = 0; i < 60; i += 1) stepPrimalBattle(state, 0.1, save);
  const before = state.enemyBaseHp;
  const events = primalMeteorStrike(state, save);
  assert.ok(events.some((event) => event.type === 'meteor'));
  assert.ok(state.enemyBaseHp < before);
  assert.equal(state.meteorUsed, 1);

  const pickup = { id: 'pX', resource: 'meat', amount: 10, x: 0.5, lane: 1, age: 0, ttl: 2.2, collected: false };
  state.pickups.push(pickup);
  const collected = primalCollectPickup(state, 'pX', save);
  assert.equal(collected.resource, 'meat');
  assert.equal(collected.amount, 13, 'tap collect adds a 25% bonus');
  assert.equal(primalCollectPickup(state, 'pX', save), null);

  const ally = state.units.find((unit) => unit.side === 'ally' && !unit.dead);
  assert.ok(ally, 'an ally should have spawned');
  const tap = primalTapAlly(state, save, ally.id);
  assert.ok(tap.amount >= 1);
  assert.equal(primalTapAlly(state, save, 'nope'), null);

  state.meatCollected += 7;
  state.coinsCollected += 9;
  state.kills += 2;
  const banked = primalBankBattleLoot(save, state);
  assert.equal(banked.meat, save.meat + state.meatCollected);
  assert.equal(banked.coins, save.coins + state.coinsCollected);
  assert.equal(banked.totalKills, save.totalKills + state.kills);
});
