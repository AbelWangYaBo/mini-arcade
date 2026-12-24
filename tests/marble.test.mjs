import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MARBLE_WORLD,
  countMarbleTargets,
  createMarbleBall,
  createMarbleLevel,
  marbleHitScore,
  marbleModeConfig,
  stepMarbleBall,
} from '../src/logic/marble.js';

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
  assert.equal(level.pegs.filter((peg) => peg.kind === 'green').length, 2);
  assert.ok(countMarbleTargets(level.pegs) >= 10);
  for (const peg of level.pegs) {
    assert.ok(peg.x - peg.r >= 0 && peg.x + peg.r <= MARBLE_WORLD.width);
    assert.ok(peg.y - peg.r >= 0 && peg.y + peg.r < MARBLE_WORLD.height);
  }
});

test('higher marble levels get more rows and standard mode gets fewer balls', () => {
  const level = createMarbleLevel('standard', 3, seededRng(8));
  assert.equal(level.rows, marbleModeConfig('standard').rows + 1);
  assert.equal(level.balls, 5);
  assert.ok(level.pegs.length > createMarbleLevel('easy', 0, seededRng(8)).pegs.length);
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
