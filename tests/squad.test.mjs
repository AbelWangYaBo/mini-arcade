import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SQUAD_MODES,
  SQUAD_SKILLS,
  SQUAD_TOTAL_WAVES,
  SQUAD_UPGRADES,
  activateSquadSkill,
  applySquadUpgrade,
  buildSquadWave,
  canMergeSquadUnits,
  createSquadState,
  getSquadUnitName,
  getSquadUnitStats,
  getSquadUpgradeChoices,
  generateSquadWavePlan,
  makeSquadUnit,
  squadScore,
  squadWaveSummaryFromPlan,
} from '../src/logic/squad.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('squad starts with units on the bench and the correct mode resources', () => {
  const easy = createSquadState('easy');
  assert.equal(easy.energy, SQUAD_MODES.easy.startEnergy);
  assert.equal(easy.bench.filter(Boolean).length, 3);
  assert.equal(easy.slots.filter(Boolean).length, 0);
  assert.equal(easy.hp, SQUAD_MODES.easy.baseHp);
  assert.equal(easy.speed, 2);
  const standard = createSquadState('standard');
  assert.equal(standard.bench.filter(Boolean).length, 2);
  assert.ok(easy.energy > standard.energy);
});

test('unit stats grow with level and damage upgrade', () => {
  const state = createSquadState('easy');
  const base = getSquadUnitStats('archer', 1, state.buffs);
  const level2 = getSquadUnitStats('archer', 2, state.buffs);
  assert.ok(level2.atk > base.atk);
  assert.ok(level2.hp > base.hp);
  applySquadUpgrade(state, 'damage');
  const buffed = getSquadUnitStats('archer', 1, state.buffs);
  assert.ok(buffed.atk > base.atk);
  assert.equal(state.buffs.damage, 1.25);
});

test('merging requires same type and same level, and level is capped', () => {
  const state = createSquadState('easy');
  const shield = makeSquadUnit('shield', 1, state.buffs, 100);
  const archer = makeSquadUnit('archer', 1, state.buffs, 101);
  const shield2 = makeSquadUnit('shield', 1, state.buffs, 102);
  const shieldTop = makeSquadUnit('shield', 4, state.buffs, 103);
  assert.equal(canMergeSquadUnits(shield, shield2), true);
  assert.equal(canMergeSquadUnits(shield, archer), false);
  assert.equal(canMergeSquadUnits(shield, shieldTop), false);
});

test('upgrades apply, shield hp heals the new capacity, and choices are distinct', () => {
  const state = createSquadState('easy');
  const shield = state.bench[0];
  const oldHp = shield.maxHp;
  applySquadUpgrade(state, 'shieldHp');
  assert.ok(shield.maxHp > oldHp);
  assert.equal(shield.hp, shield.maxHp);
  const choices = getSquadUpgradeChoices(state, seededRng(5));
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((item) => item.id)).size, 3);
  assert.equal(SQUAD_UPGRADES.length >= 6, true);
});

test('wave builder includes the right number of enemies and a boss in wave five', () => {
  const wave1 = buildSquadWave(1, 'easy', seededRng(10));
  assert.equal(wave1.length, 6);
  assert.ok(wave1.every((item) => item.type === 'slime'));
  const wave5 = buildSquadWave(5, 'easy', seededRng(10));
  assert.equal(wave5.length, 10);
  assert.equal(wave5.filter((item) => item.type === 'boss').length, 1);
  assert.ok(wave5.every((item) => item.lane >= 0 && item.lane <= 2));
  assert.ok(wave5[wave5.length - 1].delay > wave5[0].delay);
});

test('unit names and score are readable', () => {
  const state = createSquadState('easy');
  assert.match(getSquadUnitName(state.bench[0]), /盾卫/);
  assert.ok(squadScore(state) > 0);
});

test('each run gets a varied but valid wave plan, with a boss only in wave five', () => {
  const easyOne = generateSquadWavePlan(1, 'easy', seededRng(1));
  assert.ok(easyOne.slime >= 5 && easyOne.slime <= 7);
  const easyTwo = generateSquadWavePlan(1, 'easy', seededRng(1000));
  assert.notDeepEqual(easyOne, easyTwo);
  const standardOne = generateSquadWavePlan(1, 'standard', seededRng(1));
  assert.ok(standardOne.slime >= 6 && standardOne.slime <= 8);
  const five = generateSquadWavePlan(5, 'easy', seededRng(8));
  assert.equal(five.boss, 1);
  assert.ok(five.slime >= 4);
  assert.ok(squadWaveSummaryFromPlan(five).some((item) => item.type === 'boss'));
  const state = createSquadState('easy', seededRng(4));
  assert.ok(state.wavePlan.slime >= 5);
  const spawned = buildSquadWave(1, 'easy', seededRng(4), state.wavePlan);
  assert.equal(spawned.length, state.wavePlan.slime);
});

test('active skills spend a cooldown, only work in battle, and frost slows for a duration', () => {
  const state = createSquadState('easy', seededRng(3));
  assert.equal(activateSquadSkill(state, 'frost').reason, 'phase');
  state.phase = 'battle';
  state.time = 10;
  state.hp = state.maxHp - 5;
  const frost = activateSquadSkill(state, 'frost');
  assert.equal(frost.ok, true);
  assert.equal(state.skillCooldowns.frost, 16);
  assert.ok(state.slowUntil > state.time);
  assert.equal(activateSquadSkill(state, 'frost').reason, 'cooldown');
  assert.equal(activateSquadSkill(state, 'heal').ok, true);
  assert.equal(state.hp, state.maxHp - 2);
  assert.equal(activateSquadSkill(state, 'meteor').ok, true);
  assert.ok(SQUAD_SKILLS.length >= 3);
});

test('squad keeps producing boss waves and more enemies past wave five', () => {
  assert.equal(SQUAD_TOTAL_WAVES, 999);
  const ten = generateSquadWavePlan(10, 'easy', seededRng(8));
  assert.equal(ten.boss, 1);
  assert.ok(ten.slime > 5);
  const waveTen = buildSquadWave(10, 'easy', seededRng(8), ten);
  const waveFive = buildSquadWave(5, 'easy', seededRng(8));
  assert.equal(waveTen.filter((item) => item.type === 'boss').length, 1);
  assert.ok(waveTen.length > waveFive.length);
});
