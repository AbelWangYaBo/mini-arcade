import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/lib/qa.js';
import {
  PRIMAL_MODES,
  PRIMAL_TRIALS,
  PRIMAL_TRIAL_TOTAL,
  PRIMAL_UPGRADES,
  applyPrimalUpgrade,
  arePrimalAdjacent,
  createPrimalState,
  createPrimalTrialState,
  findPrimalMergeMove,
  getPrimalStage,
  getPrimalTrial,
  getPrimalUpgradeChoices,
  movePrimalCreature,
  primalBoardCounts,
  primalBoardFull,
  primalClearBonus,
  primalFailReason,
  primalChainPath,
  primalGoalGuide,
  primalHasMerge,
  primalHasMergePair,
  primalHasMove,
  primalIncomeRate,
  primalIsStable,
  primalNeighbors,
  primalTrialMet,
  primalTrialOutcome,
  primalTrialProgress,
  resolvePrimalMerges,
  slidePrimalCreature,
  spawnPrimalCreature,
  spawnPrimalWithUpgrades,
} from '../src/logic/primal.js';

const cell = (level, id = level * 10 + 1) => ({ level, id });
const emptyBoard = () => Array(16).fill(null);

function sequenceRng(values) {
  const queue = [...values];
  return () => (queue.length ? queue.shift() : 0);
}

test('primal starts with three non-adjacent level-one creatures and a little energy', () => {
  const state = createPrimalState('easy', () => 0.37);
  assert.equal(state.cells.filter(Boolean).length, 3);
  assert.deepEqual(primalBoardCounts(state.cells).slice(0, 2), [0, 3]);
  assert.equal(state.energy, PRIMAL_MODES.easy.startEnergy);
  assert.equal(getPrimalStage(1).target, 2);
  assert.equal(primalIsStable(state.cells), true, 'starters are never orthogonally adjacent');
  assert.equal(primalHasMerge(state.cells), false);
});

test('trial starts are always stable: no orthogonally adjacent same-level pair', () => {
  const rng = mulberry32(20261225);
  for (let i = 0; i < 60; i += 1) {
    const state = createPrimalTrialState('easy', 0, [], rng);
    assert.equal(state.cells.filter(Boolean).length, 3);
    assert.equal(primalIsStable(state.cells), true);
    assert.equal(primalHasMove(state.cells), true);
  }
});

test('only orthogonal neighbours count as adjacent', () => {
  assert.equal(arePrimalAdjacent(0, 1), true);
  assert.equal(arePrimalAdjacent(0, 4), true);
  assert.equal(arePrimalAdjacent(0, 5), false, 'diagonal is not adjacent');
  assert.equal(arePrimalAdjacent(0, 2), false, 'two cells apart is not adjacent');
  assert.equal(arePrimalAdjacent(3, 4), false, 'no wrapping across rows');
  assert.equal(arePrimalAdjacent(5, 5), false);
  assert.deepEqual(primalNeighbors(0).sort((a, b) => a - b), [1, 4]);
  assert.deepEqual(primalNeighbors(5).sort((a, b) => a - b), [1, 4, 6, 9]);
});

test('same-level creatures merge only when orthogonally adjacent, never across the board or diagonally', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[5] = cell(1, 2);
  let result = resolvePrimalMerges(cells);
  assert.equal(result.merges, 0, 'diagonal same-level creatures do not merge');
  assert.equal(result.cells[0].level, 1);
  assert.equal(result.cells[5].level, 1);
  assert.equal(primalHasMerge(cells), false);

  cells[5] = null;
  cells[2] = cell(1, 2);
  result = resolvePrimalMerges(cells);
  assert.equal(result.merges, 0, 'two cells apart cannot merge');
  assert.equal(primalHasMerge(cells), false);

  cells[2] = null;
  cells[1] = cell(1, 2);
  assert.equal(primalHasMerge(cells), true);
  result = resolvePrimalMerges(cells);
  assert.equal(result.merges, 1);
  assert.equal(result.cells[0], null);
  assert.equal(result.cells[1].level, 2);
  assert.equal(result.gained, 40);
  assert.equal(result.waves, 1);
  assert.equal(cells[1].level, 1, 'input board is not mutated');
});

test('vertical adjacency merges; different levels and max-tier creatures do not', () => {
  const cells = emptyBoard();
  cells[4] = cell(2, 1);
  cells[8] = cell(2, 2);
  const result = resolvePrimalMerges(cells);
  assert.equal(result.merges, 1);
  assert.equal(result.cells[8].level, 3);
  assert.equal(result.cells[4], null);
  assert.equal(primalIsStable(result.cells), true);

  const mixed = emptyBoard();
  mixed[0] = cell(1, 1);
  mixed[1] = cell(2, 2);
  assert.equal(primalHasMerge(mixed), false);
  assert.equal(resolvePrimalMerges(mixed).merges, 0);

  const maxed = emptyBoard();
  maxed[0] = cell(6, 1);
  maxed[1] = cell(6, 2);
  assert.equal(primalHasMerge(maxed), false, 'two max-tier creatures never merge');
  assert.equal(resolvePrimalMerges(maxed).merges, 0);
});

test('auto-merge cascades through adjacent upgrades until the board is stable', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[1] = cell(1, 2);
  cells[2] = cell(2, 3);
  const result = resolvePrimalMerges(cells, { priority: [1] });
  assert.deepEqual(
    result.events.map((event) => [event.wave, event.level, event.from, event.to]),
    [
      [1, 2, 0, 1],
      [2, 3, 2, 1],
    ],
  );
  assert.equal(result.cells[1].level, 3);
  assert.equal(result.cells[0], null);
  assert.equal(result.cells[2], null);
  assert.equal(result.waves, 2);
  assert.equal(result.merges, 2);
  assert.equal(result.gained, 130);
  assert.equal(primalIsStable(result.cells), true);
  assert.equal(primalHasMerge(result.cells), false);
});

test('a four-wave chain evolves the trigger cell from level 1 to level 5', () => {
  const cells = emptyBoard();
  cells[5] = cell(1, 1); // trigger
  cells[4] = cell(1, 2);
  cells[9] = cell(2, 3);
  cells[6] = cell(3, 4);
  cells[1] = cell(4, 5);
  const result = resolvePrimalMerges(cells, { priority: [5] });
  assert.equal(result.cells[5].level, 5);
  assert.deepEqual(result.events.map((event) => event.level), [2, 3, 4, 5]);
  assert.deepEqual(result.events.map((event) => event.wave), [1, 2, 3, 4]);
  assert.equal(result.cells.filter(Boolean).length, 1);
  assert.equal(result.waves, 4);
  assert.equal(result.gained, 540);
  assert.equal(primalIsStable(result.cells), true);
});

test('a creature can slide only to an orthogonally adjacent empty cell', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  assert.equal(movePrimalCreature(cells, 0, 1).ok, true);
  assert.equal(movePrimalCreature(cells, 0, 4).ok, true);
  assert.equal(movePrimalCreature(cells, 0, 5).reason, 'not-adjacent', 'diagonal slides are rejected');
  assert.equal(movePrimalCreature(cells, 0, 2).reason, 'not-adjacent', 'cannot jump two cells');
  assert.equal(movePrimalCreature(cells, 0, 0).reason, 'same');
  assert.equal(movePrimalCreature(cells, 3, 2).reason, 'empty');
  cells[1] = cell(2, 2);
  assert.equal(movePrimalCreature(cells, 0, 1).reason, 'occupied');
  const moved = movePrimalCreature(cells, 0, 4);
  assert.equal(moved.ok, true);
  assert.equal(moved.cells[4].level, 1);
  assert.equal(moved.cells[0], null);
  assert.equal(cells[4], null, 'input board is not mutated');
});

test('sliding next to a same-level creature auto-merges, and the chain cascades', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.2);
  state.cells = emptyBoard();
  state.cells[0] = cell(1, 1);
  state.cells[2] = cell(1, 2);
  state.cells[5] = cell(2, 3);
  state.energy = 12;
  assert.equal(slidePrimalCreature(state, 0, 10).reason, 'not-adjacent', 'cannot jump to a far empty cell');
  assert.equal(slidePrimalCreature(state, 0, 5).reason, 'occupied', 'cannot slide onto another creature');
  assert.equal(slidePrimalCreature(state, 0, 2).reason, 'occupied');

  const result = slidePrimalCreature(state, 0, 1);
  assert.equal(result.ok, true);
  assert.equal(result.moved.to, 1);
  assert.equal(result.cells[1].level, 3);
  assert.deepEqual(result.events.map((event) => event.level), [2, 3]);
  assert.equal(result.waves, 2);
  assert.equal(result.gained, 130);
  assert.equal(result.merges, 2);
  assert.equal(result.maxLevel, 3);
  assert.equal(result.energy, 12);
  assert.equal(primalIsStable(result.cells), true);
  assert.deepEqual([...result.codexLevels].sort((a, b) => a - b), [1, 2, 3], 'intermediate cascade forms are unlocked too');
  assert.equal(state.cells[1], null, 'the pure slide helper does not mutate state');
});

test('a slide that creates no adjacency just moves the creature and spends nothing', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.2);
  state.cells = emptyBoard();
  state.cells[0] = cell(1, 1);
  state.cells[10] = cell(3, 2);
  state.energy = 7;
  const result = slidePrimalCreature(state, 0, 4);
  assert.equal(result.ok, true);
  assert.equal(result.merges, 0);
  assert.equal(result.gained, 0);
  assert.equal(result.waves, 0);
  assert.equal(result.cells[4].level, 1);
  assert.equal(result.cells[0], null);
  assert.equal(result.energy, 7);
});

test('discovery drops a creature on a random empty cell, then auto-merges its neighbours', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.2);
  state.cells = emptyBoard();
  state.cells[0] = cell(1, 1);
  state.cells[2] = cell(1, 2);
  state.nextId = 10;
  state.spawnsLeft = 8;
  state.energy = 12;
  const result = spawnPrimalWithUpgrades(state, sequenceRng([0.99, 0, 0.99]));
  assert.equal(result.ok, true);
  assert.deepEqual(result.spawned, [{ index: 1, level: 1, id: 10 }]);
  assert.equal(result.cells[1].level, 2);
  assert.equal(result.cells[2].level, 1);
  assert.equal(result.merges, 1);
  assert.equal(result.gained, 40);
  assert.equal(result.waves, 1);
  assert.equal(result.energy, 10);
  assert.equal(result.spawnsLeft, 7);
  assert.equal(result.nextId, 11);
  assert.equal(primalIsStable(result.cells), true);
  assert.deepEqual([...result.codexLevels].sort((a, b) => a - b), [1, 2]);
  assert.equal(state.cells[1], null, 'spawn result is pure; the caller applies it');
  assert.equal(state.energy, 12);
  assert.equal(state.spawnsLeft, 8);
});

test('discovery is limited by quota, energy, and empty cells', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.2);
  assert.equal(spawnPrimalWithUpgrades({ ...state, spawnsLeft: 0 }, () => 0.1).reason, 'no-spawns');
  assert.equal(spawnPrimalWithUpgrades({ ...state, energy: 0 }, () => 0.1).reason, 'energy');
  const full = emptyBoard().map((_, i) => cell(((Math.floor(i / 4) + i) % 2) + 1, i + 1));
  assert.equal(spawnPrimalWithUpgrades({ ...state, cells: full, energy: 12, spawnsLeft: 8 }, () => 0.1).reason, 'full');
  assert.equal(spawnPrimalCreature(full, 99, () => 0).reason, 'full');
});

test('filling the last empty cell without a merge fails the trial with a full board', () => {
  const state = createPrimalTrialState('easy', 0, [], () => 0.2);
  const cells = emptyBoard();
  for (let i = 0; i < 16; i += 1) {
    if (i === 15) continue;
    cells[i] = cell(((Math.floor(i / 4) + i) % 2) + 1, i + 1);
  }
  state.cells = cells;
  state.nextId = 50;
  state.spawnsLeft = 8;
  state.energy = 12;
  assert.equal(primalFailReason(state.cells, state.spawnsLeft), null, '15 cells with moves is not a failure');
  assert.equal(primalTrialOutcome(state.cells, state.trial, state.spawnsLeft), 'playing');
  const result = spawnPrimalWithUpgrades(state, sequenceRng([0.99, 0, 0.99]));
  assert.equal(result.ok, true);
  assert.equal(primalBoardFull(result.cells), true);
  assert.equal(primalHasMove(result.cells), false);
  assert.equal(primalHasMerge(result.cells), false);
  assert.equal(primalFailReason(result.cells, result.spawnsLeft), 'full');
  assert.equal(primalTrialOutcome(result.cells, state.trial, result.spawnsLeft), 'failed');
});

test('a full stable board fails; exhausted quota with no moves fails; a goal still wins', () => {
  const full = emptyBoard().map((_, i) => cell(((Math.floor(i / 4) + i) % 2) + 1, i + 1));
  assert.equal(primalBoardFull(full), true);
  assert.equal(primalHasMove(full), false);
  assert.equal(primalHasMerge(full), false);
  assert.equal(primalFailReason(full, 5), 'full', 'full board fails even with discovery quota left');
  assert.equal(primalFailReason(full, 0), 'full');
  assert.equal(primalTrialOutcome(full, getPrimalTrial(0), 5), 'failed');

  const almost = emptyBoard();
  almost[0] = cell(1, 1);
  almost[1] = cell(1, 2); // adjacent pair -> auto-merge still possible
  assert.equal(primalHasMerge(almost), true);
  assert.equal(primalFailReason(almost, 0), null);
  assert.equal(primalTrialOutcome(almost, getPrimalTrial(0), 0), 'playing');
  const freed = resolvePrimalMerges(almost);
  assert.equal(freed.cells[1].level, 2);
  assert.equal(primalFailReason(freed.cells, 0), 'no-pairs', 'merging the only pair into a lone L2 with no quota is a dead end');
  assert.equal(primalTrialOutcome(freed.cells, getPrimalTrial(0), 0), 'failed');

  const lone = emptyBoard();
  lone[0] = cell(1, 1);
  assert.equal(primalHasMove(lone), true);
  assert.equal(primalHasMergePair(lone), false);
  assert.equal(primalFailReason(lone, 0), 'no-pairs', 'a lone creature with no quota is a dead end');
  assert.equal(primalTrialOutcome(lone, getPrimalTrial(0), 0), 'failed');
  assert.equal(primalFailReason(lone, 1), null, 'quota left means a new partner can still be discovered');
  const loneTiger = emptyBoard();
  loneTiger[0] = cell(3, 1);
  assert.equal(primalTrialOutcome(loneTiger, getPrimalTrial(1), 0), 'failed', 'one L3 with no quota can never become an L4');

  const pairMovable = emptyBoard();
  pairMovable[0] = cell(1, 1);
  pairMovable[2] = cell(1, 2);
  assert.equal(primalHasMergePair(pairMovable), true);
  assert.equal(primalHasMerge(pairMovable), false);
  assert.equal(primalFailReason(pairMovable, 0), null, 'a same-level pair + empty cells can still be merged by sliding');
  assert.equal(primalTrialOutcome(pairMovable, getPrimalTrial(0), 0), 'playing');

  const maxOnly = emptyBoard();
  maxOnly[0] = cell(6, 1);
  maxOnly[15] = cell(6, 2);
  assert.equal(primalHasMergePair(maxOnly), false, 'max-tier pairs cannot merge any further');
  assert.equal(primalFailReason(maxOnly, 0), 'no-pairs');

  const bare = emptyBoard();
  assert.equal(primalHasMove(bare), false);
  assert.equal(primalFailReason(bare, 0), 'no-moves');
  assert.equal(primalTrialOutcome(bare, getPrimalTrial(0), 0), 'failed');

  const goalBoard = emptyBoard();
  goalBoard[0] = cell(3, 1);
  assert.equal(primalTrialOutcome(goalBoard, getPrimalTrial(0), 0), 'cleared', 'goal is checked before failure');
  const fullGoal = full.slice();
  fullGoal[0] = cell(3, 1);
  fullGoal[1] = cell(4, 2);
  fullGoal[4] = cell(4, 3);
  fullGoal[5] = cell(3, 4);
  assert.equal(primalTrialMet(fullGoal, getPrimalTrial(0)), true);
  assert.equal(primalTrialOutcome(fullGoal, getPrimalTrial(0), 0), 'cleared');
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
  const cells = emptyBoard();
  cells[0] = cell(2, 1);
  assert.equal(primalTrialMet(cells, trial), false);
  cells[1] = cell(3, 2);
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
  assert.equal(primalIsStable(state.cells), true);
});

test('every tenth primal trial is a two-天穹兽 boss trial with extra quota and +300 clear bonus', () => {
  const boss = getPrimalTrial(9);
  assert.equal(boss.boss, true);
  assert.equal(boss.goalLevel, 6);
  assert.equal(boss.goalCount, 2);
  assert.equal(boss.spawns, 64);
  assert.match(boss.name, /天穹王座/);
  const nextBoss = getPrimalTrial(19);
  assert.equal(nextBoss.boss, true);
  assert.equal(nextBoss.spawns, 72);
  assert.ok(nextBoss.spawns > boss.spawns);
  assert.equal(Boolean(getPrimalTrial(8).boss), false);
  const state = createPrimalTrialState('easy', 9, [], () => 0.37);
  assert.equal(state.trial.boss, true);
  assert.equal(state.spawnsLeft, boss.spawns);
  assert.equal(primalClearBonus(9, boss), 1300);
  assert.equal(primalClearBonus(9, boss) - primalClearBonus(8), 400, 'boss adds +300 on top of the next trial tier');
  assert.equal(primalClearBonus(19, nextBoss), 2300);

  const throne = emptyBoard();
  throne[0] = cell(6, 1);
  assert.equal(primalTrialMet(throne, boss), false);
  throne[15] = cell(6, 2);
  assert.equal(primalTrialMet(throne, boss), true);
  assert.equal(primalTrialOutcome(throne, boss, 0), 'cleared');
  throne[1] = cell(6, 3);
  throne[0] = null;
  assert.equal(primalHasMerge(throne), false, 'max-tier bosses never merge, even when adjacent');
  assert.equal(primalTrialMet(throne, boss), true);
});

test('the two-cloud-deer trial needs two level-four deer at once — adjacent ones auto-merge away', () => {
  const trial = getPrimalTrial(3);
  const cells = emptyBoard();
  cells[0] = cell(4, 1);
  cells[1] = cell(5, 2);
  assert.equal(primalTrialMet(cells, trial), false);
  cells[1] = cell(4, 2);
  assert.equal(primalTrialMet(cells, trial), true);
  assert.equal(primalTrialProgress(cells, trial), 2);

  const adjacent = emptyBoard();
  adjacent[0] = cell(4, 1);
  adjacent[1] = cell(4, 2);
  const merged = resolvePrimalMerges(adjacent);
  assert.equal(merged.cells[1].level, 5);
  assert.equal(primalTrialMet(merged.cells, trial), false, 'two adjacent deer become a tiger and no longer count');
});

test('a trial state starts with the trial budget, energy and upgrade-adjusted board', () => {
  const state = createPrimalTrialState('easy', 1, [], () => 0.2);
  assert.equal(state.trialIndex, 1);
  assert.equal(state.spawnsLeft, PRIMAL_TRIALS[1].spawns);
  assert.equal(state.energy, PRIMAL_MODES.easy.startEnergy);
  assert.equal(state.cells.filter(Boolean).length, 3);
  assert.equal(primalIsStable(state.cells), true);
  const nested = createPrimalTrialState('easy', 0, ['nest', 'spring'], () => 0.2);
  assert.equal(nested.cells.filter(Boolean).length, 4);
  assert.equal(nested.energy, PRIMAL_MODES.easy.startEnergy + 4);
  assert.equal(primalIsStable(nested.cells), true);
});

test('stacked nest blessings stay stable even when extra starters cannot all be spaced apart', () => {
  const upgrades = Array(8).fill('nest');
  const rng = mulberry32(7);
  for (let i = 0; i < 20; i += 1) {
    const state = createPrimalTrialState('easy', 0, upgrades, rng);
    assert.equal(primalIsStable(state.cells), true, 'setup auto-merges any forced adjacency');
    assert.ok(state.cells.filter(Boolean).length >= 1);
  }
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

test('合成回响 pays energy for every automatic merge in a chain', () => {
  const state = createPrimalTrialState('easy', 0, ['echo'], () => 0.2);
  state.cells = emptyBoard();
  state.cells[0] = cell(1, 1);
  state.cells[2] = cell(1, 2);
  state.cells[5] = cell(2, 3);
  state.energy = 10;
  const slid = slidePrimalCreature(state, 0, 1);
  assert.equal(slid.merges, 2);
  assert.equal(slid.energy, 14, '+2 energy for each of the two merges');

  const spawnedState = createPrimalTrialState('easy', 0, ['echo'], () => 0.2);
  spawnedState.cells = emptyBoard();
  spawnedState.cells[0] = cell(1, 1);
  spawnedState.cells[2] = cell(1, 2);
  spawnedState.nextId = 10;
  spawnedState.spawnsLeft = 8;
  spawnedState.energy = 12;
  const spawned = spawnPrimalWithUpgrades(spawnedState, sequenceRng([0.99, 0, 0.99]));
  assert.equal(spawned.merges, 1);
  assert.equal(spawned.energy, 12, 'spawn cost 2 is offset by +2 echo energy');
});

test('spawning through the trial system can create a 2nd level via 预兆', () => {
  const state = createPrimalTrialState('easy', 0, ['omen'], () => 0.99);
  state.omenChance = 1;
  const result = spawnPrimalWithUpgrades(state, sequenceRng([0, 0, 0.99]));
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 1);
  assert.equal(result.spawned[0].level, 2);
  assert.equal(result.energy, state.energy - PRIMAL_MODES.easy.spawnCost);
  assert.equal(result.spawnsLeft, state.spawnsLeft - 1);
  assert.ok(result.cells.some((item) => item && item.level === 2));
  assert.equal(result.codexLevels.includes(2), true);
  const blocked = spawnPrimalWithUpgrades({ ...state, spawnsLeft: 0 }, () => 0.1);
  assert.equal(blocked.reason, 'no-spawns');
});

test('双生孢子 can add a second creature in the same spawn', () => {
  const state = createPrimalTrialState('easy', 0, ['twin'], () => 0.2);
  state.cells = emptyBoard();
  state.cells[0] = cell(1, 1);
  state.nextId = 2;
  state.spawnsLeft = 8;
  state.energy = 12;
  state.twinChance = 1;
  const result = spawnPrimalWithUpgrades(state, sequenceRng([0.99, 0.9, 0.0, 0.8]));
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 2);
  assert.equal(result.extra, 1);
  assert.equal(result.merges, 0);
  assert.equal(result.cells.filter(Boolean).length, 3);
  assert.equal(result.energy, 10);
  assert.equal(result.spawnsLeft, 7);
  assert.deepEqual(result.spawned.map((item) => item.index), [14, 12]);
});

test('hint helper finds a legal slide that triggers an auto-merge', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[2] = cell(1, 2);
  const hint = findPrimalMergeMove(cells);
  assert.equal(hint.from, 0);
  assert.equal(hint.to, 1);
  assert.equal(hint.merges, 1);
  assert.equal(hint.gained, 40);

  const noMerge = emptyBoard();
  noMerge[0] = cell(1, 1);
  noMerge[2] = cell(2, 2);
  assert.equal(findPrimalMergeMove(noMerge), null);

  const trial = getPrimalTrial(3);
  const deer = emptyBoard();
  deer[0] = cell(4, 1);
  deer[2] = cell(3, 2);
  deer[5] = cell(3, 3);
  assert.equal(primalTrialProgress(deer, trial), 1);
  const greedy = findPrimalMergeMove(deer);
  assert.equal(greedy.from, 2);
  assert.equal(greedy.to, 1);
  assert.equal(greedy.waves, 2, 'without trial context this slide would cascade into a level-5 tiger');
  const smart = findPrimalMergeMove(deer, { trial });
  assert.equal(smart.meetsGoal, true);
  assert.equal(smart.from, 2);
  assert.equal(smart.to, 6);
  assert.equal(smart.merges, 1);
});

test('primal goal guide reports the remaining count and level gap', () => {
  const single = getPrimalTrial(0);
  const empty = emptyBoard();
  const start = primalGoalGuide(empty, single);
  assert.deepEqual(start, {
    progress: 0,
    met: false,
    remaining: 1,
    highestLevel: 0,
    goalLevel: 3,
    goalCount: 1,
    gapLevels: 3,
  });

  const halfway = emptyBoard();
  halfway[0] = cell(2, 1);
  const mid = primalGoalGuide(halfway, single);
  assert.equal(mid.progress, 0);
  assert.equal(mid.highestLevel, 2);
  assert.equal(mid.gapLevels, 1);
  assert.equal(mid.remaining, 1);
  assert.equal(mid.met, false);

  const done = emptyBoard();
  done[0] = cell(3, 1);
  const met = primalGoalGuide(done, single);
  assert.equal(met.met, true);
  assert.equal(met.progress, 1);
  assert.equal(met.remaining, 0);
  assert.equal(met.gapLevels, 0);

  const twin = getPrimalTrial(3);
  const oneDeer = emptyBoard();
  oneDeer[0] = cell(4, 1);
  oneDeer[2] = cell(2, 2);
  const partial = primalGoalGuide(oneDeer, twin);
  assert.equal(partial.progress, 1);
  assert.equal(partial.remaining, 1);
  assert.equal(partial.met, false);
  assert.equal(partial.gapLevels, 0, 'a level-4 deer is already on the board');

  const twoDeer = emptyBoard();
  twoDeer[0] = cell(4, 1);
  twoDeer[10] = cell(4, 2);
  const complete = primalGoalGuide(twoDeer, twin);
  assert.equal(complete.met, true);
  assert.equal(complete.progress, 2);
  assert.equal(complete.remaining, 0);
  assert.equal(primalGoalGuide(empty, null), null);
});

test('primal chain path lists the highest level reached in each merge wave', () => {
  assert.deepEqual(primalChainPath([]), []);
  assert.deepEqual(
    primalChainPath([
      { wave: 1, level: 2 },
      { wave: 2, level: 3 },
      { wave: 3, level: 4 },
    ]),
    [2, 3, 4],
  );
  assert.deepEqual(
    primalChainPath([
      { wave: 2, level: 3 },
      { wave: 1, level: 2 },
      { wave: 1, level: 2 },
    ]),
    [2, 3],
  );
  assert.deepEqual(primalChainPath(null), []);
});

test('primal merge chain exposes a two-step evolution path from the trigger cell', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[1] = cell(1, 2);
  cells[4] = cell(2, 3);
  const resolved = resolvePrimalMerges(cells, { priority: [0] });
  assert.equal(resolved.waves, 2);
  assert.equal(resolved.events.length, 2);
  assert.deepEqual(
    primalChainPath(resolved.events),
    [2, 3],
    'two level-1 苔球兽 -> level-2 叶耳兽, then it absorbs the adjacent level-2 叶耳兽 -> level-3 火尾狐',
  );
  const fox = resolved.cells[0];
  assert.equal(fox.level, 3);
  assert.equal(primalGoalGuide(resolved.cells, getPrimalTrial(0)).met, true);
});
