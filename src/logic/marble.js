export const MARBLE_WORLD = { width: 800, height: 760 };
export const MARBLE_LAUNCHER = { x: 400, y: 700 };

export const MARBLE_MODES = {
  easy: { name: '轻松', balls: 7, gravity: 610, speed: 610, rows: 5, orangeRatio: 0.42, green: 2 },
  standard: { name: '挑战', balls: 5, gravity: 700, speed: 670, rows: 6, orangeRatio: 0.5, green: 2 },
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
  const rows = Math.min(7, config.rows + Math.floor(levelIndex / 3));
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
  const order = shuffleMarble(pegs, rng);
  for (let i = 0; i < Math.min(config.green, order.length); i += 1) order[i].kind = 'green';
  const orangeCount = Math.max(1, Math.round(pegs.length * config.orangeRatio));
  for (let i = config.green; i < Math.min(order.length, config.green + orangeCount); i += 1) {
    order[i].kind = 'orange';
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
    r: 12,
  };
}

export function stepMarbleBall(ball, pegs, dt, config = MARBLE_MODES.easy) {
  const hits = [];
  ball.vy += config.gravity * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < ball.r) {
    ball.x = ball.r;
    ball.vx = Math.abs(ball.vx) * 0.96;
  } else if (ball.x > MARBLE_WORLD.width - ball.r) {
    ball.x = MARBLE_WORLD.width - ball.r;
    ball.vx = -Math.abs(ball.vx) * 0.96;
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
    const minDistance = ball.r + peg.r;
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
    peg.hit = true;
    hits.push(peg);
  }
  return {
    hits,
    drained: ball.y - ball.r > MARBLE_WORLD.height + 24,
  };
}

export function marbleHitScore(kind) {
  if (kind === 'orange') return 100;
  if (kind === 'green') return 50;
  return 10;
}
