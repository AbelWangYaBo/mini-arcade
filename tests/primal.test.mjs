import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/lib/qa.js';
import {
  PRIMAL_CREATURES,
  PRIMAL_MODES,
  PRIMAL_OFFLINE_CAP,
  PRIMAL_TRIALS,
  PRIMAL_TRIAL_TOTAL,
  PRIMAL_UPGRADES,
  applyPrimalUpgrade,
  createPrimalState,
  createPrimalTrialState,
  findPrimalMergeMove,
  formatPrimalTime,
  getPrimalCreature,
  getPrimalTrial,
  getPrimalUpgradeChoices,
  primalBoardCounts,
  primalBoardFull,
  primalCanMerge,
  primalClearBonus,
  primalFailReason,
  primalGoalGuide,
  primalHasMerge,
  primalHasMergePair,
  primalIncomeRate,
  primalIsStable,
  primalMergePair,
  primalOfflineBonus,
  primalTrialMet,
  primalTrialOutcome,
  primalTrialProgress,
  spawnPrimalCreature,
  spawnPrimalWithUpgrades,
} from '../src/logic/primal.js';

const cell = (level, id = level * 10 + 1) => ({ level, id });
const emptyBoard = () => Array(16).fill(null);

function seededRng(seed = 20261228) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('primal evolution chain runs from single cell to space colonist in 12 stages', () => {
  assert.equal(PRIMAL_CREATURES.length, 12);
  assert.deepEqual(
    PRIMAL_CREATURES.map((creature) => creature.level),
    Array.from({ length: 12 }, (_, index) => index + 1),
  );
  assert.equal(PRIMAL_CREATURES[0].name, '微尘菌');
  assert.equal(PRIMAL_CREATURES[8].name, '原始人');
  assert.equal(PRIMAL_CREATURES[9].name, '现代人');
  assert.equal(PRIMAL_CREATURES[10].name, '电子人');
  assert.equal(PRIMAL_CREATURES[11].name, '太空殖民者');
  assert.equal(getPrimalCreature(1).name, '微尘菌');
  assert.equal(getPrimalCreature(99).name, '太空殖民者');
  assert.equal(getPrimalCreature(0).name, '微尘菌');
  assert.ok(PRIMAL_CREATURES.every((creature) => creature.hint));
});

test('trial progression raises goals and starting spawn level, then loops with echoes and bosses', () => {
  assert.equal(PRIMAL_TRIALS.length, 11);
  assert.equal(PRIMAL_TRIALS[0].goalLevel, 3);
  assert.equal(PRIMAL_TRIALS[0].spawnLevel, 1);
  assert.equal(PRIMAL_TRIALS[10].goalLevel, 12);
  assert.equal(PRIMAL_TRIALS[10].spawnLevel, 8);
  for (let index = 1; index < PRIMAL_TRIALS.length; index += 1) {
    assert.ok(PRIMAL_TRIALS[index].spawnLevel >= PRIMAL_TRIALS[index - 1].spawnLevel);
  }
  const echo = getPrimalTrial(11);
  assert.match(echo.name, /回响 1/);
  assert.equal(echo.spawnLevel, PRIMAL_TRIALS[4].spawnLevel);
  const boss = getPrimalTrial(19);
  assert.equal(boss.boss, true);
  assert.equal(boss.goalLevel, 12);
  assert.equal(boss.goalCount, 2);
  assert.match(boss.name, /星海王座/);
  assert.equal(Boolean(getPrimalTrial(99999).boss), false, 'the last trial (index 998) is an echo, not a boss');
  assert.match(getPrimalTrial(99999).name, /回响/);
  assert.equal(getPrimalTrial(-5).goalLevel, 3);
});

test('trial state starts with three creatures at the trial spawn level and correct costs', () => {
  const state = createPrimalTrialState('easy', 0, [], seededRng(7));
  assert.equal(state.cells.filter(Boolean).length, 3);
  assert.ok(state.cells.filter(Boolean).every((item) => item.level === 1));
  assert.equal(state.spawnLevel, 1);
  assert.equal(state.spawnCost, PRIMAL_MODES.easy.spawnCost);
  assert.equal(state.energy, PRIMAL_MODES.easy.startEnergy);
  assert.equal(state.spawnsLeft, PRIMAL_TRIALS[0].spawns);

  const late = createPrimalTrialState('standard', 10, [], seededRng(8));
  assert.equal(late.spawnLevel, 8);
  assert.equal(late.spawnCost, PRIMAL_MODES.standard.spawnCost + (8 - 1) * 2);
  assert.ok(late.cells.filter(Boolean).every((item) => item.level === 8));
  assert.equal(late.spawnsLeft, PRIMAL_TRIALS[10].spawns);
});

test('every trial start places three distinct creatures (plus nest bonuses) across seeds', () => {
  const rng = mulberry32(20261228);
  for (let trial = 0; trial < 25; trial += 1) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const state = createPrimalTrialState('easy', trial, [], rng);
      const occupied = state.cells.filter(Boolean);
      assert.equal(occupied.length, 3, `trial ${trial + 1} should start with 3 creatures`);
      assert.equal(new Set(occupied.map((cell) => cell.id)).size, 3);
      assert.ok(occupied.every((cell) => cell.level === state.spawnLevel));
    }
  }
  const nested = createPrimalTrialState('easy', 0, ['nest'], rng);
  assert.equal(nested.cells.filter(Boolean).length, 4);
});

test('primalMergePair merges two same-level creatures into the next stage at the target cell', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[5] = cell(1, 2);
  const state = { cells, energy: 10, phase: 'playing', mergeBonus: 0 };
  const result = primalMergePair(state, 0, 5);
  assert.equal(result.ok, true);
  assert.equal(result.cells[0], null);
  assert.deepEqual(result.cells[5], { level: 2, id: 2 });
  assert.equal(result.mergedLevel, 2);
  assert.equal(result.gained, 40);
  assert.equal(result.energy, 10);
  assert.equal(cells[0].level, 1, 'state cells are not mutated');
  assert.equal(cells[5].level, 1);

  const withBonus = primalMergePair({ ...state, mergeBonus: 3 }, 0, 5);
  assert.equal(withBonus.energy, 13);
  assert.equal(primalCanMerge(cells, 0, 5), true);
  assert.equal(primalCanMerge(cells, 0, 1), false);
});

test('primalMergePair rejects different levels, max level, empty cells and invalid input', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[1] = cell(2, 2);
  cells[2] = cell(12, 3);
  cells[3] = cell(12, 4);
  const state = { cells, energy: 10, phase: 'playing' };
  assert.equal(primalMergePair(state, 0, 1).reason, 'level');
  assert.equal(primalMergePair(state, 2, 3).reason, 'max');
  assert.equal(primalMergePair(state, 0, 4).reason, 'empty');
  assert.equal(primalMergePair(state, 0, 0).reason, 'same');
  assert.equal(primalMergePair({ ...state, phase: 'cleared' }, 0, 1).reason, 'phase');
  assert.equal(primalMergePair(state, 'x', 1).reason, 'invalid');
  assert.equal(primalCanMerge(cells, 2, 3), false);
});

test('board queries count mergeable pairs anywhere, not only adjacent cells', () => {
  const cells = emptyBoard();
  cells[0] = cell(3, 1);
  cells[15] = cell(3, 2);
  assert.equal(primalHasMergePair(cells), true);
  assert.equal(primalHasMerge(cells), true);
  assert.equal(primalIsStable(cells), false);

  const different = emptyBoard();
  different[0] = cell(3, 1);
  different[15] = cell(4, 2);
  assert.equal(primalHasMergePair(different), false);
  assert.equal(primalIsStable(different), true);

  const maxed = emptyBoard();
  maxed[0] = cell(12, 1);
  maxed[15] = cell(12, 2);
  assert.equal(primalHasMergePair(maxed), false, 'max level creatures cannot merge');
  assert.deepEqual(primalBoardCounts(maxed).slice(11, 13), [0, 2]);
});

test('trial goals are met by level (single) or exact count (multi) and progress is tracked', () => {
  const single = { goalLevel: 3, goalCount: 1 };
  const cells = emptyBoard();
  cells[0] = cell(3, 1);
  assert.equal(primalTrialMet(cells, single), true);
  assert.equal(primalTrialProgress(cells, single), 1);
  cells[1] = cell(4, 2);
  assert.equal(primalTrialProgress(cells, single), 2);

  const multi = { goalLevel: 4, goalCount: 2 };
  const board = emptyBoard();
  board[0] = cell(4, 1);
  board[5] = cell(3, 2);
  assert.equal(primalTrialMet(board, multi), false);
  assert.equal(primalTrialProgress(board, multi), 1);
  board[10] = cell(4, 3);
  assert.equal(primalTrialMet(board, multi), true);
  assert.equal(primalTrialProgress(board, multi), 2);
});

test('goal guide reports remaining count and level gap for single and multi goals', () => {
  const single = { goalLevel: 5, goalCount: 1 };
  const empty = primalGoalGuide(emptyBoard(), single);
  assert.deepEqual(empty, {
    progress: 0,
    met: false,
    remaining: 1,
    highestLevel: 0,
    goalLevel: 5,
    goalCount: 1,
    gapLevels: 5,
  });
  const halfway = emptyBoard();
  halfway[0] = cell(3, 1);
  const mid = primalGoalGuide(halfway, single);
  assert.equal(mid.highestLevel, 3);
  assert.equal(mid.gapLevels, 2);
  const done = emptyBoard();
  done[0] = cell(5, 1);
  const met = primalGoalGuide(done, single);
  assert.equal(met.met, true);
  assert.equal(met.gapLevels, 0);
  assert.equal(met.remaining, 0);

  const multi = { goalLevel: 4, goalCount: 2 };
  const one = emptyBoard();
  one[0] = cell(4, 1);
  const partial = primalGoalGuide(one, multi);
  assert.equal(partial.remaining, 1);
  assert.equal(partial.met, false);
  assert.equal(partial.gapLevels, 0);
  assert.equal(primalGoalGuide(emptyBoard(), null), null);
});

test('fail reasons cover a full board and exhausted spawns with no mergeable pair', () => {
  const full = Array.from({ length: 16 }, (_, index) => cell(1 + (index % 3), index + 1));
  assert.equal(primalBoardFull(full), true);
  assert.equal(primalFailReason(full, 5), null, 'a mergeable pair on a full board is not a fail yet');

  const fullLocked = Array.from({ length: 16 }, (_, index) => cell(1 + (index % 4), index + 1));
  // levels 1,2,3,4 repeating four times -> each level appears 4 times -> mergeable.
  assert.equal(primalHasMergePair(fullLocked), true);
  const noPairFull = Array.from({ length: 16 }, (_, index) => cell(index + 1 > 12 ? 12 : 1 + (index % 12), index + 1));
  assert.equal(primalHasMergePair(noPairFull), false);
  assert.equal(primalFailReason(noPairFull, 3), 'full');

  const sparseNoPair = emptyBoard();
  sparseNoPair[0] = cell(1, 1);
  sparseNoPair[1] = cell(2, 2);
  assert.equal(primalFailReason(sparseNoPair, 0), 'no-pairs');
  assert.equal(primalFailReason(sparseNoPair, 2), null);

  const sparsePair = emptyBoard();
  sparsePair[0] = cell(1, 1);
  sparsePair[5] = cell(1, 2);
  assert.equal(primalFailReason(sparsePair, 0), null);

  assert.equal(primalTrialOutcome(sparseNoPair, { goalLevel: 3, goalCount: 1 }, 0), 'failed');
  assert.equal(primalTrialOutcome(sparsePair, { goalLevel: 2, goalCount: 1 }, 0), 'playing');
});

test('spawning places a creature at the trial spawn level, spends energy and quota, and does not auto-merge', () => {
  const state = createPrimalTrialState('easy', 0, [], seededRng(11));
  state.energy = 10;
  const beforeCount = state.cells.filter(Boolean).length;
  const result = spawnPrimalWithUpgrades(state, seededRng(12));
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 1);
  assert.equal(result.spawned[0].level, 1);
  assert.equal(result.cells.filter(Boolean).length, beforeCount + 1);
  assert.equal(result.energy, 10 - state.spawnCost);
  assert.equal(result.spawnsLeft, state.spawnsLeft - 1);
  assert.equal(result.merges, 0);
  assert.equal(state.cells.filter(Boolean).length, beforeCount, 'state is not mutated');

  const late = createPrimalTrialState('easy', 10, [], seededRng(13));
  late.energy = 50;
  const lateSpawn = spawnPrimalWithUpgrades(late, seededRng(14));
  assert.equal(lateSpawn.ok, true);
  assert.equal(lateSpawn.spawned[0].level, 8);

  const poor = { ...state, energy: 0 };
  assert.equal(spawnPrimalWithUpgrades(poor, seededRng(15)).reason, 'energy');
  const exhausted = { ...state, spawnsLeft: 0 };
  assert.equal(spawnPrimalWithUpgrades(exhausted, seededRng(15)).reason, 'no-spawns');
  const full = { ...state, cells: Array.from({ length: 16 }, (_, index) => cell(1, index + 1)) };
  assert.equal(spawnPrimalWithUpgrades(full, seededRng(15)).reason, 'full');
});

test('omen and twin blessings raise the spawned level and add an extra creature', () => {
  const state = createPrimalTrialState('easy', 0, ['omen', 'twin'], seededRng(21));
  state.energy = 20;
  state.omenChance = 1;
  state.twinChance = 1;
  const result = spawnPrimalWithUpgrades(state, seededRng(22));
  assert.equal(result.ok, true);
  assert.equal(result.spawned.length, 2);
  assert.equal(result.spawned[0].level, 2, 'omen raises the first spawn by one level');
  assert.equal(result.spawned[1].level, 1, 'twin spawns the base level');
  assert.equal(result.extra, 1);
});

test('findPrimalMergeMove prefers a merge that meets the goal and avoids lowering multi-goal progress', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  cells[5] = cell(1, 2);
  cells[10] = cell(2, 3);
  cells[15] = cell(2, 4);
  const trial = { goalLevel: 3, goalCount: 1 };
  const move = findPrimalMergeMove(cells, { trial });
  assert.equal(move.meetsGoal, true);
  assert.equal(move.level, 2);
  assert.equal(move.to, 15, 'merging the two level-2 creatures reaches level 3');

  const multi = { goalLevel: 4, goalCount: 2 };
  const board = emptyBoard();
  board[0] = cell(4, 1);
  board[1] = cell(4, 2);
  assert.equal(
    findPrimalMergeMove(board, { trial: multi }),
    null,
    'merging the only two goal creatures would drop progress from 2 to 1',
  );
  const oneGoal = emptyBoard();
  oneGoal[0] = cell(4, 1);
  oneGoal[2] = cell(3, 3);
  oneGoal[3] = cell(3, 4);
  const safe = findPrimalMergeMove(oneGoal, { trial: multi });
  assert.equal(safe.from, 2);
  assert.equal(safe.to, 3);
  assert.equal(safe.level, 3);
  assert.equal(safe.meetsGoal, true);

  const noPair = emptyBoard();
  noPair[0] = cell(1, 1);
  noPair[1] = cell(2, 2);
  assert.equal(findPrimalMergeMove(noPair), null);
});

test('blessings apply their effects, stack and offer three distinct choices', () => {
  const state = createPrimalTrialState('easy', 0, [], seededRng(31));
  const baseIncome = state.incomeMul;
  applyPrimalUpgrade(state, 'dew');
  assert.ok(state.incomeMul > baseIncome);
  applyPrimalUpgrade(state, 'echo');
  assert.equal(state.mergeBonus, 2);
  applyPrimalUpgrade(state, 'nest');
  assert.equal(state.extraStart, 1);
  applyPrimalUpgrade(state, 'spring');
  assert.equal(state.startEnergyBonus, 4);
  applyPrimalUpgrade(state, 'twin');
  assert.equal(state.twinChance, 0.25);
  applyPrimalUpgrade(state, 'omen');
  assert.equal(state.omenChance, 0.2);
  assert.equal(state.upgrades.dew, 1);
  assert.equal(applyPrimalUpgrade(state, 'nope'), false);

  const choices = getPrimalUpgradeChoices(state, seededRng(32));
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((choice) => choice.id)).size, 3);
  assert.equal(PRIMAL_UPGRADES.length, 6);
});

test('offline bonus accrues from 5 minutes away, capped at 40 droplets', () => {
  assert.equal(primalOfflineBonus(0), 0);
  assert.equal(primalOfflineBonus(4 * 60 * 1000), 0);
  assert.equal(primalOfflineBonus(5 * 60 * 1000), 2);
  assert.equal(primalOfflineBonus(30 * 60 * 1000), 12);
  assert.equal(primalOfflineBonus(60 * 60 * 1000), 24);
  assert.equal(primalOfflineBonus(10 * 60 * 60 * 1000), PRIMAL_OFFLINE_CAP);
  assert.equal(primalOfflineBonus(-1000), 0);
  assert.equal(primalOfflineBonus('oops'), 0);
});

test('income, clear bonus and helpers scale with levels and trial index', () => {
  const cells = emptyBoard();
  cells[0] = cell(3, 1);
  cells[1] = cell(5, 2);
  assert.ok(primalIncomeRate(cells, 'easy', 1) > 0);
  assert.ok(primalIncomeRate(cells, 'standard', 1) < primalIncomeRate(cells, 'easy', 1));
  assert.equal(primalClearBonus(0), 100);
  assert.equal(primalClearBonus(9), 1000);
  assert.equal(primalClearBonus(19, getPrimalTrial(19)), 100 * 20 + 300);
  assert.equal(formatPrimalTime(0), '0:00');
  assert.equal(formatPrimalTime(125), '2:05');
});

test('spawnPrimalCreature and createPrimalState keep working as pure helpers', () => {
  const cells = emptyBoard();
  cells[0] = cell(1, 1);
  const spawned = spawnPrimalCreature(cells, 2, seededRng(41), 3);
  assert.equal(spawned.ok, true);
  assert.equal(spawned.level, 3);
  assert.equal(spawned.cells.filter(Boolean).length, 2);
  assert.equal(cells.filter(Boolean).length, 1);
  const full = Array.from({ length: 16 }, (_, index) => cell(1, index + 1));
  assert.equal(spawnPrimalCreature(full, 99, seededRng(42)).reason, 'full');

  const state = createPrimalState('standard', seededRng(43));
  assert.equal(state.mode, 'standard');
  assert.equal(state.cells.filter(Boolean).length, 3);
  assert.equal(state.trialIndex, 0);
});
