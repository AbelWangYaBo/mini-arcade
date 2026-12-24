import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIMAL_MODES,
  PRIMAL_TRIALS,
  PRIMAL_TRIAL_TOTAL,
  PRIMAL_UPGRADES,
  applyPrimalUpgrade,
  createPrimalState,
  createPrimalTrialState,
  getPrimalTrial,
  getPrimalStage,
  getPrimalUpgradeChoices,
  mergePrimalCells,
  movePrimalCreature,
  primalBoardCounts,
  primalIncomeRate,
  primalTrialMet,
  primalTrialProgress,
  spawnPrimalCreature,
  spawnPrimalWithUpgrades,
} from '../src/logic/primal.js';

test('primal starts with three level-one creatures and a little energy', () => {
  const state = createPrimalState('easy', () => 0.37);
  assert.equal(state.cells.filter(Boolean).length, 3);
  assert.deepEqual(primalBoardCounts(state.cells).slice(0, 2), [0, 3]);
  assert.equal(state.energy, PRIMAL_MODES.easy.startEnergy);
  assert.equal(getPrimalStage(1).target, 2);
});

test('two same-level creatures merge into the next level and score', () => {
  const cells = Array(16).fill(null);
  cells[0] = { level: 1, id: 1 };
  cells[1] = { level: 1, id: 2 };
  const result = mergePrimalCells(cells, 0, 1);
  assert.equal(result.ok, true);
  assert.equal(result.level, 2);
  assert.equal(result.gained, 40);
  assert.equal(result.cells[0], null);
  assert.equal(result.cells[1].level, 2);
  assert.equal(cells[1].level, 1, 'source cells are not mutated');
});

test('different levels cannot merge and creatures can slide into empty cells', () => {
  const cells = Array(16).fill(null);
  cells[0] = { level: 1, id: 1 };
  cells[1] = { level: 2, id: 2 };
  assert.equal(mergePrimalCells(cells, 0, 1).reason, 'different');
  const moved = movePrimalCreature(cells, 0, 5);
  assert.equal(moved.ok, true);
  assert.equal(moved.cells[5].level, 1);
  assert.equal(moved.cells[0], null);
});

test('stage advances through all six forms and completes at level six', () => {
  assert.equal(getPrimalStage(2).achieved, 1);
  assert.equal(getPrimalStage(4).target, 5);
  assert.equal(getPrimalStage(6).complete, true);
  assert.equal(getPrimalStage(6).target, null);
});

test('spawning uses empty cells and income scales with total evolution level', () => {
  const state = createPrimalState('standard', () => 0.25);
  const spawned = spawnPrimalCreature(state.cells, state.nextId, () => 0);
  assert.equal(spawned.ok, true);
  assert.equal(spawned.cells.filter(Boolean).length, 4);
  assert.ok(primalIncomeRate(spawned.cells, 'standard') > primalIncomeRate(state.cells, 'standard'));
  const full = Array(16).fill({ level: 1, id: 99 });
  assert.equal(spawnPrimalCreature(full, 100).reason, 'full');
});

test('trials ask for evolving creatures within a spawn budget', () => {
  assert.ok(PRIMAL_TRIALS.length >= 5);
  assert.equal(PRIMAL_TRIALS[0].goalLevel, 3);
  assert.ok(PRIMAL_TRIALS[4].spawns > PRIMAL_TRIALS[0].spawns);
  const trial = getPrimalTrial(0);
  const cells = Array(16).fill(null);
  cells[0] = { level: 2, id: 1 };
  assert.equal(primalTrialMet(cells, trial), false);
  cells[1] = { level: 3, id: 2 };
  assert.equal(primalTrialMet(cells, trial), true);
  assert.equal(primalTrialProgress(cells, trial), 1);
});

test('primal keeps generating trials past the five hand-tuned ones', () => {
  assert.equal(PRIMAL_TRIAL_TOTAL, 999);
  const sixth = getPrimalTrial(5);
  assert.ok(sixth.goalLevel >= 4);
  assert.ok(sixth.spawns > 0);
  assert.match(sixth.name, /回响/);
  const late = getPrimalTrial(100);
  assert.ok(late.spawns >= sixth.spawns);
  const state = createPrimalTrialState('easy', 7, [], () => 0.37);
  assert.equal(state.trialIndex, 7);
  assert.equal(state.trial.goalLevel, getPrimalTrial(7).goalLevel);
});

test('every tenth primal trial is a two-天穹兽 boss trial with extra quota', () => {
  const boss = getPrimalTrial(9);
  assert.equal(boss.boss, true);
  assert.equal(boss.goalLevel, 6);
  assert.equal(boss.goalCount, 2);
  assert.equal(boss.spawns, 64);
  assert.match(boss.name, /天穹王座/);
  const nextBoss = getPrimalTrial(19);
  assert.equal(nextBoss.boss, true);
  assert.ok(nextBoss.spawns > boss.spawns);
  assert.equal(Boolean(getPrimalTrial(8).boss), false);
  const state = createPrimalTrialState('easy', 9, [], () => 0.37);
  assert.equal(state.trial.boss, true);
  assert.equal(state.spawnsLeft, boss.spawns);
});

test('the two-cloud-deer trial needs two level-four deer at the same time', () => {
  const trial = getPrimalTrial(3);
  const cells = Array(16).fill(null);
  cells[0] = { level: 4, id: 1 };
  cells[1] = { level: 5, id: 2 };
  assert.equal(primalTrialMet(cells, trial), false);
  cells[1] = { level: 4, id: 2 };
  assert.equal(primalTrialMet(cells, trial), true);
  assert.equal(primalTrialProgress(cells, trial), 2);
});

test('a trial state starts with the trial budget, energy and upgrade-adjusted board', () => {
  const state = createPrimalTrialState('easy', 1, [], () => 0.2);
  assert.equal(state.trialIndex, 1);
  assert.equal(state.spawnsLeft, PRIMAL_TRIALS[1].spawns);
  assert.equal(state.energy, PRIMAL_MODES.easy.startEnergy);
  assert.equal(state.cells.filter(Boolean).length, 3);
  const nested = createPrimalTrialState('easy', 0, ['nest', 'spring'], () => 0.2);
  assert.equal(nested.cells.filter(Boolean).length, 4);
  assert.equal(nested.energy, PRIMAL_MODES.easy.startEnergy + 4);
});

test('upgrades change the state and choices are always three distinct options', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.4);
  const beforeIncome = state.incomeMul;
  assert.equal(applyPrimalUpgrade(state, 'dew'), true);
  assert.ok(state.incomeMul > beforeIncome);
  assert.equal(applyPrimalUpgrade(state, 'echo'), true);
  assert.equal(state.mergeBonus, 2);
  assert.equal(applyPrimalUpgrade(state, 'unknown'), false);
  const choices = getPrimalUpgradeChoices(state, () => 0.1);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((choice) => choice.id)).size, 3);
  assert.ok(PRIMAL_UPGRADES.length >= 6);
});

test('spawning through the trial system spends energy and spawn budget and can create a 2nd level', () => {
  const state = createPrimalTrialState('easy', 0, ['omen'], () => 0.99);
  state.omenChance = 1;
  const result = spawnPrimalWithUpgrades(state, () => 0.99);
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 1);
  assert.equal(result.spawned[0].level, 2);
  assert.equal(result.energy, state.energy - PRIMAL_MODES.easy.spawnCost);
  assert.equal(result.spawnsLeft, state.spawnsLeft - 1);
  const blocked = spawnPrimalWithUpgrades({ ...state, spawnsLeft: 0 }, () => 0.1);
  assert.equal(blocked.reason, 'no-spawns');
});

test('twin spores can add a second creature in the same spawn', () => {
  const state = createPrimalTrialState('easy', 0, ['twin'], () => 0.2);
  state.twinChance = 1;
  const result = spawnPrimalWithUpgrades(state, () => 0.1);
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 2);
  assert.equal(result.extra, 1);
  assert.equal(result.cells.filter(Boolean).length, 5);
});
