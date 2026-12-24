import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HERO_OBSTACLES,
  HERO_TOTAL_WAVES,
  HERO_UPGRADES,
  applyHeroUpgrade,
  buildHeroWave,
  createHeroStats,
  getHeroUpgradeChoices,
  heroScore,
  pushOutOfObstacles,
} from '../src/logic/hero.js';

function seededRng(seed = 12345) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

test('hero starts with mode-appropriate health and no upgrades', () => {
  const easy = createHeroStats('easy');
  const standard = createHeroStats('standard');
  assert.ok(easy.maxHp > standard.maxHp);
  assert.equal(easy.upgrades.multishot, 0);
  assert.equal(easy.projectiles, 1);
});

test('upgrades are immutable and apply their advertised effects', () => {
  const base = createHeroStats('easy');
  const multi = applyHeroUpgrade(base, 'multishot');
  assert.equal(multi.projectiles, 2);
  assert.equal(base.projectiles, 1);
  const pierce = applyHeroUpgrade(base, 'pierce');
  assert.equal(pierce.pierce, 1);
  const frost = applyHeroUpgrade(base, 'frost');
  assert.ok(frost.slow > 0);
  assert.ok(frost.slowDuration > 0);
  const blaze = applyHeroUpgrade(base, 'blaze');
  assert.ok(blaze.blastRadius > 0);
  const chain = applyHeroUpgrade(base, 'chain');
  assert.ok(chain.chainTargets > 0);
  const vitality = applyHeroUpgrade(base, 'vitality');
  assert.equal(vitality.maxHp, base.maxHp + 25);
  assert.equal(vitality.hp, base.hp + 25);
});

test('upgrade choices are three distinct available upgrades', () => {
  const stats = createHeroStats('easy');
  const choices = getHeroUpgradeChoices(stats, seededRng(8));
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map((item) => item.id)).size, 3);
  assert.equal(HERO_UPGRADES.length, 10);
  const capped = { ...stats, upgrades: { ...stats.upgrades, multishot: 3 } };
  const cappedChoices = getHeroUpgradeChoices(capped, seededRng(8));
  assert.ok(cappedChoices.every((item) => item.id !== 'multishot'));
});

test('wave five includes a boss after the regular enemies', () => {
  const wave5 = buildHeroWave(5, seededRng(12));
  assert.equal(wave5.length, 10);
  assert.equal(wave5.filter((item) => item.type === 'boss').length, 1);
  assert.equal(wave5[wave5.length - 1].type, 'boss');
  assert.ok(wave5.every((item) => item.delay >= 0));
});

test('obstacle collision pushes a circle back to the boundary', () => {
  const obstacle = HERO_OBSTACLES[0];
  const pushed = pushOutOfObstacles(obstacle.x + 2, obstacle.y + 2, 12, HERO_OBSTACLES);
  const distance = Math.hypot(pushed.x - obstacle.x, pushed.y - obstacle.y);
  assert.ok(distance >= obstacle.r + 12 - 0.001);
});

test('hero score rewards kills, waves and remaining health', () => {
  assert.equal(heroScore(10, 2, 50), 350);
  assert.ok(heroScore(20, 4, 30) > heroScore(10, 2, 50));
});

test('hero keeps producing boss waves and more enemies past wave five', () => {
  assert.equal(HERO_TOTAL_WAVES, 999);
  const waveTen = buildHeroWave(10, seededRng(12));
  const waveFive = buildHeroWave(5, seededRng(12));
  assert.equal(waveTen.filter((item) => item.type === 'boss').length, 1);
  assert.ok(waveTen.length > waveFive.length);
  assert.equal(waveTen[waveTen.length - 1].type, 'boss');
});
