import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MARBLE_WORLD,
  countMarbleTargets,
  createMarbleBall,
  createMarbleLevel,
  marbleComboBonus,
  marbleHitScore,
  marbleLastHitBonus,
  marbleTargetsBeforeHit,
  marbleModeConfig,
  stepMarbleBall,
} from '../src/logic/marble.js';
import { MARBLE_FLOWERS } from '../src/games/marble.js';

function seededRng(seed = 98765) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('marble levels have orange targets, green bonuses, and pegs inside the world', () => {
  const level = createMarbleLevel('easy', 0, seededRng(7));
  assert.equal(level.rows, marbleModeConfig('easy').rows);
  assert.ok(level.pegs.length >= 40);
  assert.equal(level.pegs.filter((peg) => peg.kind === 'green').length, 3);
  assert.ok(countMarbleTargets(level.pegs) >= 8);
  for (const peg of level.pegs) {
    assert.ok(peg.x - peg.r >= 0 && peg.x + peg.r <= MARBLE_WORLD.width);
    assert.ok(peg.y - peg.r >= 0 && peg.y + peg.r < MARBLE_WORLD.height);
  }
});

test('later marble levels keep the same rows and standard mode gets fewer balls', () => {
  const level = createMarbleLevel('standard', 3, seededRng(8));
  assert.equal(level.rows, marbleModeConfig('standard').rows);
  assert.equal(level.balls, marbleModeConfig('standard').balls);
  assert.ok(level.balls < marbleModeConfig('easy').balls);
  assert.equal(level.pegs.length, createMarbleLevel('standard', 0, seededRng(8)).pegs.length);
});

test('every fifth marble level has three two-hit boss buds', () => {
  const normal = createMarbleLevel('standard', 0, seededRng(11));
  assert.equal(normal.pegs.filter((peg) => peg.boss).length, 0);
  const bossLevel = createMarbleLevel('standard', 4, seededRng(11));
  const bosses = bossLevel.pegs.filter((peg) => peg.boss);
  assert.equal(bosses.length, 3);
  for (const boss of bosses) {
    assert.equal(boss.kind, 'orange');
    assert.equal(boss.hp, 2);
    assert.equal(boss.maxHp, 2);
    assert.ok(boss.r >= 20);
    assert.equal(boss.hit, false);
  }
});

test('a boss bud needs two collisions before it is cleared', () => {
  const config = marbleModeConfig('standard');
  const boss = { id: 1, x: 400, y: 320, r: 20, kind: 'orange', hit: false, boss: true, hp: 2, maxHp: 2 };
  const firstBall = { x: 400, y: 270, vx: 0, vy: 180, r: 12 };
  let firstHit = null;
  for (let i = 0; i < 180; i += 1) {
    const result = stepMarbleBall(firstBall, [boss], 1 / 120, config);
    if (result.bossHits.length) {
      firstHit = result;
      break;
    }
  }
  assert.ok(firstHit);
  assert.equal(firstHit.hits.length, 0);
  assert.equal(boss.hit, false);
  assert.equal(boss.hp, 1);
  const secondBall = { x: 400, y: 270, vx: 0, vy: 180, r: 12 };
  let secondHit = null;
  for (let i = 0; i < 180; i += 1) {
    const result = stepMarbleBall(secondBall, [boss], 1 / 120, config);
    if (result.hits.length) {
      secondHit = result;
      break;
    }
  }
  assert.ok(secondHit);
  assert.equal(boss.hit, true);
  assert.equal(boss.hp, 0);
});

test('a boss hunter config can remove both boss hit points in one collision', () => {
  const config = { ...marbleModeConfig('standard'), bossDamage: 2 };
  const boss = { id: 1, x: 400, y: 320, r: 20, kind: 'orange', hit: false, boss: true, hp: 2, maxHp: 2 };
  const ball = { x: 400, y: 270, vx: 0, vy: 180, r: 12 };
  let result = null;
  for (let i = 0; i < 180; i += 1) {
    const step = stepMarbleBall(ball, [boss], 1 / 120, config);
    if (step.hits.length) {
      result = step;
      break;
    }
  }
  assert.ok(result);
  assert.equal(result.hits.length, 1);
  assert.equal(boss.hp, 0);
  assert.equal(boss.hit, true);
});

test('the Marble flower codex has 60 unique flowers across five themes', () => {
  assert.equal(MARBLE_FLOWERS.length, 60);
  assert.equal(new Set(MARBLE_FLOWERS.map((flower) => flower.id)).size, 60);
  assert.deepEqual([0, 1, 2, 3, 4].map((theme) => MARBLE_FLOWERS.filter((flower) => flower.theme === theme).length), [12, 12, 12, 12, 12]);
});

test('standard marble levels keep the orange target count beatable with the starting balls', () => {
  const level = createMarbleLevel('standard', 0, seededRng(21));
  const targets = countMarbleTargets(level.pegs);
  assert.ok(targets >= 8 && targets <= 10, `unexpected standard target count: ${targets}`);
  assert.equal(level.balls, 10);
  assert.equal(level.pegs.filter((peg) => peg.kind === 'green').length, 3);
  const bottomTwoRows = [...level.pegs].sort((a, b) => b.y - a.y).slice(0, 18);
  const bottomIds = new Set(bottomTwoRows.map((peg) => peg.id));
  for (const peg of level.pegs.filter((item) => item.kind === 'orange')) {
    assert.ok(bottomIds.has(peg.id), `orange peg ${peg.id} should be in the bottom two rows`);
  }
});

test('a marble bounces off a peg, marks it hit, and reports the collision', () => {
  const config = marbleModeConfig('easy');
  const peg = { id: 1, x: 400, y: 320, r: 14, kind: 'orange', hit: false };
  const ball = { x: 400, y: 270, vx: 0, vy: 180, r: 12 };
  let hit = false;
  for (let i = 0; i < 180; i += 1) {
    const result = stepMarbleBall(ball, [peg], 1 / 120, config);
    if (result.hits.length) {
      hit = true;
      break;
    }
  }
  assert.equal(hit, true);
  assert.equal(peg.hit, true);
  assert.ok(ball.vy < 0, 'the ball should bounce upward');
});

test('walls bounce the marble back into the field and a low ball drains', () => {
  const config = marbleModeConfig('easy');
  const ball = { x: 8, y: 300, vx: -180, vy: 0, r: 12 };
  stepMarbleBall(ball, [], 1 / 60, config);
  assert.ok(ball.vx > 0);
  assert.ok(ball.x >= ball.r);
  const drain = stepMarbleBall({ x: 400, y: 800, vx: 0, vy: 100, r: 12 }, [], 1 / 60, config);
  assert.equal(drain.drained, true);
});

test('launching uses the mode speed and orange hits are worth more', () => {
  const config = marbleModeConfig('easy');
  const ball = createMarbleBall(-Math.PI / 2, config);
  assert.ok(ball.vy < 0);
  assert.ok(Math.abs(Math.hypot(ball.vx, ball.vy) - config.speed) < 0.001);
  assert.ok(marbleHitScore('orange') > marbleHitScore('blue'));
  assert.ok(marbleHitScore('green') > marbleHitScore('blue'));
});

test('the endgame magnet activates at six remaining orange buds and strengthens at three', () => {
  const config = marbleModeConfig('standard');
  const orange = (id, x, y) => ({ id, x, y, r: 14, kind: 'orange', hit: false });
  const six = [orange(1, 600, 300), orange(2, 160, 280), orange(3, 420, 180), orange(4, 520, 520), orange(5, 260, 500), orange(6, 700, 160)];
  const seven = [...six, orange(7, 100, 150)];
  const pulledSix = { x: 400, y: 300, vx: 0, vy: 0, r: 12 };
  stepMarbleBall(pulledSix, six, 1 / 60, config);
  assert.ok(pulledSix.vx > 0, 'six remaining orange buds should start a gentle pull');
  const pulledThree = { x: 400, y: 300, vx: 0, vy: 0, r: 12 };
  stepMarbleBall(pulledThree, six.slice(0, 3), 1 / 60, config);
  assert.ok(pulledThree.vx > pulledSix.vx, 'three remaining orange buds should pull harder');
  const calm = { x: 400, y: 300, vx: 0, vy: 0, r: 12 };
  stepMarbleBall(calm, seven, 1 / 60, config);
  assert.equal(calm.vx, 0, 'seven remaining orange buds should not activate the magnet');
});

test('later marble levels keep the same orange target count as level one', () => {
  for (const mode of ['easy', 'standard']) {
    const first = countMarbleTargets(createMarbleLevel(mode, 0, seededRng(31)).pegs);
    for (const level of [1, 9, 99, 500, 998]) {
      const targets = countMarbleTargets(createMarbleLevel(mode, level, seededRng(31 + level)).pegs);
      assert.equal(targets, first, `${mode} level ${level + 1} should match level one`);
      assert.equal(createMarbleLevel(mode, level, seededRng(31 + level)).rows, marbleModeConfig(mode).rows);
    }
  }
});

test('a miss-streak assist ball homes in even when many orange buds remain', () => {
  const config = marbleModeConfig('standard');
  const orange = (id, x, y) => ({ id, x, y, r: 14, kind: 'orange', hit: false });
  const many = [orange(1, 600, 300), orange(2, 160, 280), orange(3, 420, 180), orange(4, 520, 520), orange(5, 260, 500), orange(6, 700, 160), orange(7, 100, 150)];
  const calm = { x: 400, y: 300, vx: 0, vy: 0, r: 12 };
  stepMarbleBall(calm, many, 1 / 60, config);
  assert.equal(calm.vx, 0, 'without assist the early board should not pull');
  const assisted = { x: 400, y: 300, vx: 0, vy: 0, r: 12, assist: true };
  stepMarbleBall(assisted, many, 1 / 60, config);
  assert.ok(assisted.vx > 0, 'an assist ball should home toward the nearest orange bud');
});

test('green bonus buds sit at fixed, reachable bottom-row spots', () => {
  for (const mode of ['easy', 'standard']) {
    for (let level = 0; level < 5; level += 1) {
      const levelState = createMarbleLevel(mode, level, seededRng(100 + level));
      const bottom = [...levelState.pegs].sort((a, b) => b.y - a.y).slice(0, 9);
      const greens = levelState.pegs.filter((peg) => peg.kind === 'green');
      assert.equal(greens.length, 3);
      for (const green of greens) assert.ok(bottom.includes(green));
    }
  }
});

test('one shot can earn a combo bonus for chaining multiple orange buds', () => {
  assert.equal(marbleComboBonus(0), 0);
  assert.equal(marbleComboBonus(1), 0);
  assert.equal(marbleComboBonus(2), 40);
  assert.equal(marbleComboBonus(3), 80);
  assert.ok(marbleComboBonus(4) > marbleComboBonus(3));
  assert.equal(marbleComboBonus(-2), 0);
});

test('clearing the last orange bud earns a last-hit bonus exactly once', () => {
  assert.equal(marbleLastHitBonus(2, 1), 0);
  assert.equal(marbleLastHitBonus(1, 0), 150);
  assert.equal(marbleLastHitBonus(3, 0), 150);
  assert.equal(marbleLastHitBonus(0, 0), 0);
  assert.equal(marbleLastHitBonus(0, -1), 0);
});

test('left-before-hit is reconstructed after the engine marks hit pegs', () => {
  // stepMarbleBall marks hits before applyHits runs: after 1 orange remains,
  // the final hit marks it, so targetsAfterHit=0 + orangeHitCount=1 => before=1.
  assert.equal(marbleTargetsBeforeHit(0, 1), 1);
  assert.equal(marbleTargetsBeforeHit(1, 1), 2);
  assert.equal(marbleTargetsBeforeHit(0, 3), 3);
  assert.equal(marbleTargetsBeforeHit(0, 0), 0);
});
