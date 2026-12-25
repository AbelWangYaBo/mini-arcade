export const MARBLE_WORLD = { width: 800, height: 760 };
export const MARBLE_LAUNCHER = { x: 400, y: 700 };

export const MARBLE_MODES = {
  easy: {
    name: '轻松', balls: 11, gravity: 400, speed: 560, rows: 5, orangeRatio: 0.18, targetCount: 8, green: 3, targetRows: 2,
    magnetTargets: 6, magnetFullTargets: 3, magnetRange: 300, magnetStrength: 2600, magnetHalfStrength: 0.75, magnetBonusRadius: 4, magnetHalfBonusRadius: 3,
    ballRadius: 12, orangeRadiusBonus: 0, greenBonus: 0, assistMisses: 2, wallBounce: 0.96, splashRadius: 0, bossDamage: 1,
  },
  standard: {
    name: '挑战', balls: 10, gravity: 450, speed: 610, rows: 6, orangeRatio: 0.17, targetCount: 9, green: 3, targetRows: 2,
    magnetTargets: 6, magnetFullTargets: 3, magnetRange: 300, magnetStrength: 2600, magnetHalfStrength: 0.75, magnetBonusRadius: 4, magnetHalfBonusRadius: 3,
    ballRadius: 12, orangeRadiusBonus: 0, greenBonus: 0, assistMisses: 2, wallBounce: 0.96, splashRadius: 0, bossDamage: 1,
  },
};

export function marbleModeConfig(mode) {
  return MARBLE_MODES[mode] || MARBLE_MODES.easy;
}

function shuffleMarble(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createMarbleLevel(mode = 'easy', levelIndex = 0, rng = Math.random) {
  const config = marbleModeConfig(mode);
  // Every level is a fresh random garden with the same readable layout. The
  // long-term difficulty comes from the player's score chase, not from an
  // arbitrary five-level cap or from silently adding rows.
  const rows = config.rows;
  const cols = 9;
  const pegs = [];
  let id = 1;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 === 0 ? 0 : 40;
    for (let col = 0; col < cols; col += 1) {
      const x = 40 + offset + col * 80 + (rng() - 0.5) * 8;
      const y = 140 + row * 64 + (rng() - 0.5) * 8;
      if (x < 26 || x > MARBLE_WORLD.width - 26) continue;
      pegs.push({ id: id++, x, y, r: 14, kind: 'blue', hit: false });
    }
  }
  // Orange targets live in the lower two rows so aiming is practical. The
  // green bonus buds stay at fixed spots on the bottom row: that keeps the
  // "extra ball" resource reliable instead of making a run depend on a lucky
  // random green placement.
  const targetPool = [...pegs].sort((a, b) => b.y - a.y).slice(0, config.targetRows * 9);
  const bottomRow = targetPool.slice(0, 9);
  const greenSpots = [1, 4, 7];
  for (const spot of greenSpots.slice(0, config.green)) {
    if (bottomRow[spot]) bottomRow[spot].kind = 'green';
  }
  const orangeCount = Math.max(1, config.targetCount ?? Math.round(pegs.length * config.orangeRatio));
  const orangePool = shuffleMarble(targetPool.filter((peg) => peg.kind !== 'green'), rng);
  for (let i = 0; i < Math.min(orangePool.length, orangeCount); i += 1) {
    orangePool[i].kind = 'orange';
  }
  // Every fifth garden is a 花王 boss layer: three orange buds get a crown and
  // need two hits each. They stay in the same lower rows as normal targets so
  // the aim/feel of the board does not change.
  if ((levelIndex + 1) % 5 === 0) {
    const bossPegs = pegs
      .filter((peg) => peg.kind === 'orange')
      .sort((a, b) => b.y - a.y)
      .slice(0, 3);
    for (const peg of bossPegs) {
      peg.boss = true;
      peg.hp = 2;
      peg.maxHp = 2;
      peg.r = 20;
    }
  }
  return { levelIndex, rows, pegs, balls: config.balls };
}

export function countMarbleTargets(pegs) {
  return pegs.reduce((sum, peg) => sum + (peg.kind === 'orange' && !peg.hit ? 1 : 0), 0);
}

export function createMarbleBall(angle, config = MARBLE_MODES.easy) {
  return {
    x: MARBLE_LAUNCHER.x,
    y: MARBLE_LAUNCHER.y - 22,
    vx: Math.cos(angle) * config.speed,
    vy: Math.sin(angle) * config.speed,
    r: config.ballRadius ?? 12,
  };
}

export function stepMarbleBall(ball, pegs, dt, config = MARBLE_MODES.easy) {
  const hits = [];
  const bossHits = [];
  let orangeLeft = 0;
  for (const peg of pegs) {
    if (peg.kind === 'orange' && !peg.hit) orangeLeft += 1;
  }
  const assist = Boolean(ball.assist);
  const magnetActive = assist || (orangeLeft > 0 && orangeLeft <= (config.magnetTargets ?? 0));
  const magnetFull = assist || orangeLeft <= (config.magnetFullTargets ?? config.magnetTargets ?? 0);
  if (magnetActive) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const peg of pegs) {
      if (peg.kind !== 'orange' || peg.hit) continue;
      const dx = peg.x - ball.x;
      const dy = peg.y - ball.y;
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = peg;
      }
    }
    const range = assist ? config.magnetRange * 2.5 : config.magnetRange;
    if (nearest && nearestDistance > 0.001 && nearestDistance < range) {
      const baseStrength = assist ? config.magnetStrength * 2.5 : config.magnetStrength;
      const strength = magnetFull ? baseStrength : baseStrength * (config.magnetHalfStrength ?? 0.55);
      const pull = strength * (1 - nearestDistance / range);
      ball.vx += ((nearest.x - ball.x) / nearestDistance) * pull * dt;
      ball.vy += ((nearest.y - ball.y) / nearestDistance) * pull * dt;
    }
  }
  ball.vy += config.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < ball.r) {
    ball.x = ball.r;
    ball.vx = Math.abs(ball.vx) * (config.wallBounce ?? 0.96);
  } else if (ball.x > MARBLE_WORLD.width - ball.r) {
    ball.x = MARBLE_WORLD.width - ball.r;
    ball.vx = -Math.abs(ball.vx) * (config.wallBounce ?? 0.96);
  }
  if (ball.y < ball.r) {
    ball.y = ball.r;
    ball.vy = Math.abs(ball.vy) * 0.94;
  }
  for (const peg of pegs) {
    if (peg.hit) continue;
    const dx = ball.x - peg.x;
    const dy = ball.y - peg.y;
    const distance = Math.hypot(dx, dy);
    const minDistance =
      ball.r +
      peg.r +
      (peg.kind === 'orange' ? (config.orangeRadiusBonus ?? 0) : 0) +
      (magnetActive && peg.kind === 'orange'
        ? assist
          ? config.magnetBonusRadius * 3
          : magnetFull
            ? config.magnetBonusRadius
            : (config.magnetHalfBonusRadius ?? config.magnetBonusRadius * 0.5)
        : 0);
    if (distance >= minDistance) continue;
    const nx = distance > 0.001 ? dx / distance : 0;
    const ny = distance > 0.001 ? dy / distance : -1;
    ball.x = peg.x + nx * minDistance;
    ball.y = peg.y + ny * minDistance;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
    }
    ball.vx *= 0.985;
    ball.vy *= 0.985;
    if (peg.boss && (peg.hp ?? 1) > 0) {
      const damage = Math.max(1, Math.floor(config.bossDamage ?? 1));
      peg.hp = Math.max(0, (peg.hp ?? 1) - damage);
      peg.hitFlash = 1;
      if (peg.hp > 0) bossHits.push(peg);
      else {
        peg.hit = true;
        hits.push(peg);
      }
    } else {
      peg.hit = true;
      hits.push(peg);
    }
  }
  return {
    hits,
    bossHits,
    drained: ball.y - ball.r > MARBLE_WORLD.height + 24,
  };
}

export function marbleHitScore(kind) {
  if (kind === 'orange') return 100;
  if (kind === 'green') return 50;
  return 10;
}

export function marbleComboBonus(orangeHits) {
  const count = Math.max(0, Math.floor(Number(orangeHits) || 0));
  return count >= 2 ? 40 * (count - 1) : 0;
}

export function marbleLastHitBonus(beforeLeft, afterLeft) {
  return beforeLeft > 0 && afterLeft === 0 ? 150 : 0;
}

export function marbleTargetsBeforeHit(targetsAfterHit, orangeHitCount) {
  return Math.max(0, Number(targetsAfterHit) || 0) + Math.max(0, Math.floor(Number(orangeHitCount) || 0));
}
