import {
  HERO_OBSTACLES,
  HERO_PLAYER_START,
  HERO_TOTAL_WAVES,
  HERO_UPGRADES,
  applyHeroUpgrade,
  buildHeroWave,
  createHeroStats,
  getHeroUpgradeChoices,
  heroScore,
  makeHeroEnemy,
  pushOutOfObstacles,
} from '../logic/hero.js';
import { icon } from '../lib/icons.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { clamp, formatScore } from '../lib/utils.js';

const CANVAS_W = 1000;
const CANVAS_H = 625;
const MAX_WAVE = HERO_TOTAL_WAVES;
const MOVE_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

function seededRng(seed = 7123) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function buildHeroBackground() {
  const bg = document.createElement('canvas');
  bg.width = CANVAS_W;
  bg.height = CANVAS_H;
  const g = bg.getContext('2d');
  const rng = seededRng(51821);

  const outside = g.createLinearGradient(0, 0, 0, CANVAS_H);
  outside.addColorStop(0, '#1f4134');
  outside.addColorStop(1, '#11291f');
  g.fillStyle = outside;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The sunlit stone courtyard.
  const stone = g.createLinearGradient(0, 20, CANVAS_W, CANVAS_H);
  stone.addColorStop(0, '#ebe6cc');
  stone.addColorStop(0.55, '#ddd9bb');
  stone.addColorStop(1, '#c6c6a5');
  roundRect(g, 18, 18, 964, 589, 38);
  g.fillStyle = stone;
  g.fill();
  g.strokeStyle = 'rgba(19, 45, 35, 0.72)';
  g.lineWidth = 3;
  g.stroke();

  g.save();
  roundRect(g, 18, 18, 964, 589, 38);
  g.clip();

  // Paving stones.
  g.strokeStyle = 'rgba(71, 87, 64, 0.13)';
  g.lineWidth = 1.5;
  for (let x = 38; x < CANVAS_W; x += 58) {
    g.beginPath();
    g.moveTo(x, 18);
    g.lineTo(x - 26, CANVAS_H - 18);
    g.stroke();
  }
  for (let y = 48; y < CANVAS_H; y += 58) {
    g.beginPath();
    g.moveTo(18, y);
    g.lineTo(CANVAS_W - 18, y);
    g.stroke();
  }

  // Cracks and little moss patches.
  for (let i = 0; i < 64; i += 1) {
    const x = 30 + rng() * 940;
    const y = 30 + rng() * 565;
    const rx = 10 + rng() * 30;
    const ry = 4 + rng() * 12;
    g.fillStyle = rng() > 0.45 ? 'rgba(96, 128, 84, 0.12)' : 'rgba(62, 87, 62, 0.07)';
    g.beginPath();
    g.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 20; i += 1) {
    const x = 60 + rng() * 880;
    const y = 50 + rng() * 525;
    g.strokeStyle = 'rgba(71, 76, 55, 0.22)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 10 + rng() * 12, y + (rng() - 0.5) * 12);
    g.lineTo(x + 18 + rng() * 14, y + (rng() - 0.5) * 20);
    g.stroke();
  }

  // Soft light and leafy corners.
  const light = g.createRadialGradient(360, 240, 60, 360, 240, 610);
  light.addColorStop(0, 'rgba(255, 250, 223, 0.22)');
  light.addColorStop(1, 'rgba(255, 250, 223, 0)');
  g.fillStyle = light;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (let i = 0; i < 30; i += 1) {
    const corner = i % 4;
    const x = corner === 0 || corner === 3 ? 34 + rng() * 130 : CANVAS_W - 34 - rng() * 130;
    const y = corner < 2 ? 34 + rng() * 95 : CANVAS_H - 34 - rng() * 95;
    g.save();
    g.translate(x, y);
    g.rotate(rng() * Math.PI);
    g.fillStyle = 'rgba(85, 128, 88, 0.22)';
    g.beginPath();
    g.ellipse(0, 0, 10 + rng() * 14, 4 + rng() * 5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.restore();

  // Four mossy stone pillars, used as cover.
  for (const obstacle of HERO_OBSTACLES) {
    g.save();
    g.fillStyle = 'rgba(23, 44, 30, 0.24)';
    g.beginPath();
    g.ellipse(obstacle.x + 7, obstacle.y + 10, obstacle.r + 8, obstacle.r + 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#979b7c';
    g.beginPath();
    g.arc(obstacle.x, obstacle.y, obstacle.r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#63715e';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#76866c';
    g.beginPath();
    g.arc(obstacle.x - 2, obstacle.y - 2, obstacle.r * 0.75, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(158, 190, 142, 0.5)';
    g.beginPath();
    g.arc(obstacle.x - obstacle.r * 0.3, obstacle.y - obstacle.r * 0.32, obstacle.r * 0.28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(84, 124, 81, 0.55)';
    g.beginPath();
    g.ellipse(obstacle.x + obstacle.r * 0.2, obstacle.y + obstacle.r * 0.68, obstacle.r * 0.6, obstacle.r * 0.18, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // A warm vignette to keep the play area in focus.
  const vignette = g.createRadialGradient(500, 312, 300, 500, 312, 700);
  vignette.addColorStop(0, 'rgba(20, 40, 28, 0)');
  vignette.addColorStop(1, 'rgba(20, 40, 28, 0.23)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, CANVAS_W, CANVAS_H);

  return bg;
}

function template() {
  return `
    <div class="hero-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap hero-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hero-hp-pill">
                  ${icon('heart', 15)}
                  <span class="hero-hp-pill__label">生命</span>
                  <span class="hero-hp-pill__bar"><i id="hero-hp-fill"></i></span>
                  <strong id="hero-hp-text">120</strong>
                </span>
                <span class="hud-pill">${icon('flag', 15)} 第 <strong id="hero-wave">1</strong>/${MAX_WAVE} 波</span>
                <span class="hud-pill">${icon('swords', 15)} 击杀 <strong id="hero-kills">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} <strong id="hero-time">0:00</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="hero-auto-tag">${icon('target', 15)} 自动瞄准</span>
            </div>
            <div class="hero-arena-wrap" id="hero-arena-wrap">
              <canvas class="hero-canvas" id="hero-canvas" aria-label="小人大作战战场"></canvas>
              <div class="hero-banner" id="hero-banner" aria-live="polite"></div>
              <div id="hero-overlay"></div>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 试炼目标</p>
            <p class="panel__title">守住一波又一波，击败遗迹守卫</p>
            <p class="panel__text">每守住一波，三选一强化。石柱会挡住敌人和敌方弹幕。</p>
            <div class="hero-mission-stats">
              <span>${icon('swords', 15)} 击杀 <strong id="hero-kills-side">0</strong></span>
              <span>${icon('clock', 15)} <strong id="hero-time-side">0:00</strong></span>
            </div>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 操作</p>
            <ul class="hero-controls">
              <li><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / 方向键</span>移动</li>
              <li><span>按住画面拖动</span>触屏 / 鼠标移动</li>
              <li><span>自动射击</span>瞄准最近的敌人</li>
            </ul>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 当前构筑</p>
            <div class="hero-build" id="hero-build"></div>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function addParticles(list, x, y, color, count = 8, power = 1) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (35 + Math.random() * 150) * power;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 1.8 + Math.random() * 3.6,
      color,
      ttl: 0.24 + Math.random() * 0.36,
      maxTtl: 0.6,
    });
  }
}

export function mountHero(root, ctx) {
  const qaGameSpeed = getQaGameSpeed();
  let stats = createHeroStats(ctx.mode);
  const player = {
    x: HERO_PLAYER_START.x,
    y: HERO_PLAYER_START.y,
    r: 15,
    aim: -Math.PI / 2,
    iframes: 0,
    fireCd: 0,
    moving: false,
  };
  const state = {
    phase: 'ready',
    wave: 1,
    waveTime: 0,
    spawnQueue: [],
    spawnIndex: 0,
    enemies: [],
    arrows: [],
    enemyShots: [],
    particles: [],
    floaters: [],
    effects: [],
    kills: 0,
    time: 0,
    nextEnemyId: 1,
    shake: 0,
  };
  const keys = new Set();
  const joystick = { active: false, pointerId: null, startX: 0, startY: 0, x: 0, y: 0, dx: 0, dy: 0 };
  let paused = false;
  let finished = false;
  let destroyed = false;
  let raf = null;
  let lastFrame = performance.now();
  let upgradeChoices = [];
  let bannerTimer = null;
  let lastSoundAt = {};
  let lastHudSignature = '';

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#hero-canvas'),
    arenaWrap: root.querySelector('#hero-arena-wrap'),
    overlay: root.querySelector('#hero-overlay'),
    banner: root.querySelector('#hero-banner'),
    hpFill: root.querySelector('#hero-hp-fill'),
    hpText: root.querySelector('#hero-hp-text'),
    wave: root.querySelector('#hero-wave'),
    kills: root.querySelector('#hero-kills'),
    killsSide: root.querySelector('#hero-kills-side'),
    time: root.querySelector('#hero-time'),
    timeSide: root.querySelector('#hero-time-side'),
    build: root.querySelector('#hero-build'),
  };
  const drawCtx = els.canvas.getContext('2d');
  const bgCanvas = buildHeroBackground();

  function playThrottled(name, gap = 80) {
    const now = performance.now();
    if ((lastSoundAt[name] || 0) + gap > now) return;
    lastSoundAt[name] = now;
    ctx.playSfx(name);
  }

  function updateBuild() {
    const entries = Object.entries(stats.upgrades || {}).filter(([, level]) => level > 0);
    if (!entries.length) {
      els.build.innerHTML = '<p class="panel__text">还没有强化。守住第一波后，从三张牌里选一张。</p>';
      return;
    }
    els.build.innerHTML = entries
      .map(([id, level]) => {
        const upgrade = HERO_UPGRADES.find((item) => item.id === id);
        if (!upgrade) return '';
        return `<span class="hero-build__chip">${icon(upgrade.icon, 14)} ${upgrade.name}${level > 1 ? ` ×${level}` : ''}</span>`;
      })
      .join('');
  }

  function updateHud(force = false) {
    const signature = [
      Math.ceil(stats.hp),
      state.wave,
      state.kills,
      state.phase,
      Math.floor(state.time),
      stats.maxHp,
    ].join('|');
    if (!force && signature === lastHudSignature) return;
    lastHudSignature = signature;
    const hp = Math.max(0, Math.ceil(stats.hp));
    els.hpText.textContent = `${hp} / ${stats.maxHp}`;
    els.hpFill.style.width = `${clamp((stats.hp / stats.maxHp) * 100, 0, 100)}%`;
    els.wave.textContent = state.wave;
    els.kills.textContent = state.kills;
    els.killsSide.textContent = state.kills;
    els.time.textContent = formatTime(state.time);
    els.timeSide.textContent = formatTime(state.time);
  }

  function showBanner(text, tone = '') {
    if (bannerTimer) window.clearTimeout(bannerTimer);
    els.banner.textContent = text;
    els.banner.className = `hero-banner is-visible${tone ? ` hero-banner--${tone}` : ''}`;
    bannerTimer = window.setTimeout(() => {
      els.banner.className = 'hero-banner';
    }, 1700);
  }

  function addFloater(x, y, text, color = '#5a3520') {
    state.floaters.push({ x, y, text: String(text), color, ttl: 0.6, maxTtl: 0.6, vy: -30 });
  }

  function addRing(x, y, r0, r1, color, ttl = 0.28) {
    state.effects.push({ type: 'ring', x, y, r0, r1, color, ttl, maxTtl: ttl });
  }

  function addLightning(points, ttl = 0.16) {
    state.effects.push({ type: 'lightning', points, ttl, maxTtl: ttl });
  }

  function showReadyOverlay() {
    state.phase = 'ready';
    els.overlay.innerHTML = `
      <div class="hero-ready-overlay">
        <div class="hero-ready-card" role="dialog" aria-modal="true" aria-labelledby="hero-ready-title">
          <p class="eyebrow">TINY HERO · READY</p>
          <h2 id="hero-ready-title">遗迹庭院，第 1 波</h2>
          <p>WASD / 方向键移动，或者按住画面拖动。<br />小人会自动瞄准并射击最近的敌人。</p>
          <div class="hero-ready-keys">
            <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>
            <span>或方向键</span>
          </div>
          <button class="btn btn--coral btn--large" type="button" id="hero-start">${icon('swords', 18)} 开始战斗</button>
        </div>
      </div>
    `;
    els.overlay.querySelector('#hero-start')?.addEventListener('click', () => startWave(1));
    els.overlay.querySelector('#hero-start')?.focus();
  }

  function showUpgradeOverlay() {
    upgradeChoices = getHeroUpgradeChoices(stats, Math.random);
    els.overlay.innerHTML = `
      <div class="upgrade-overlay">
        <div class="upgrade-panel" role="dialog" aria-modal="true" aria-labelledby="hero-upgrade-title">
          <p class="eyebrow">WAVE ${state.wave} CLEARED</p>
          <h2 id="hero-upgrade-title">守住了！三选一强化</h2>
          <p class="upgrade-panel__lead">选一张牌，带着它进入下一波。相同的强化可以继续叠加。</p>
          <div class="upgrade-cards">
            ${upgradeChoices
              .map((upgrade, index) => {
                const level = stats.upgrades[upgrade.id] || 0;
                return `
                  <button class="upgrade-card" type="button" data-upgrade="${upgrade.id}">
                    <span class="upgrade-card__key">${index + 1}</span>
                    <span class="upgrade-card__icon">${icon(upgrade.icon, 24)}</span>
                    <strong>${upgrade.name}</strong>
                    <span>${upgrade.desc}</span>
                    <em class="upgrade-card__level">${level === 0 ? '新强化' : `已强化 ${level} / ${upgrade.max}`}</em>
                  </button>
                `;
              })
              .join('')}
          </div>
          <p class="upgrade-panel__hint">点击卡片，或按数字键 1 / 2 / 3 选择</p>
        </div>
      </div>
    `;
    els.overlay.querySelector('.upgrade-card')?.focus();
  }

  function showResult(won, score) {
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="hero-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'heart', 28)}</span>
          <h2 id="hero-result-title">${won ? '试炼通过！' : '小人倒下了…'}</h2>
          <p class="result-card__desc">${won ? `${MAX_WAVE} 波敌人和遗迹守卫都被你留在了庭院里。` : '绕圈走位，别贴脸。每守住一波，记得先选强化再继续。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>得分</span></div>
            <div class="result-card__stat"><strong>${state.kills}</strong><span>击杀</span></div>
            <div class="result-card__stat"><strong>${state.wave} / ${MAX_WAVE}</strong><span>抵达波次</span></div>
            <div class="result-card__stat"><strong>${formatTime(state.time)}</strong><span>用时</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" data-result-action="again">再战一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" data-result-action="exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('[data-result-action="again"]')?.focus();
  }

  function startWave(wave) {
    if (finished) return;
    state.wave = wave;
    state.waveTime = 0;
    state.spawnQueue = buildHeroWave(wave, Math.random);
    state.spawnIndex = 0;
    state.enemies = [];
    state.arrows = [];
    state.enemyShots = [];
    state.effects = [];
    state.phase = 'playing';
    els.overlay.innerHTML = '';
    const bossWave = wave % 5 === 0;
    showBanner(bossWave ? `第 ${wave} 波 · 遗迹守卫出现了！` : `第 ${wave} 波 · 苔团来袭`, bossWave ? 'danger' : '');
    updateHud(true);
  }

  function chooseUpgrade(id) {
    if (state.phase !== 'upgrade' || !upgradeChoices.some((item) => item.id === id)) return;
    stats = applyHeroUpgrade(stats, id);
    upgradeChoices = [];
    els.overlay.innerHTML = '';
    updateBuild();
    updateHud(true);
    ctx.playSfx('select');
    startWave(state.wave + 1);
  }

  function finishRun(won) {
    if (finished) return;
    finished = true;
    clearInputs();
    state.phase = won ? 'win' : 'lose';
    const score = heroScore(state.kills, won ? MAX_WAVE : state.wave, won ? stats.hp : 0);
    ctx.onFinish(score, won);
    updateHud(true);
    showResult(won, score);
  }

  function findNearestEnemy(x, y) {
    let nearest = null;
    let best = Infinity;
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      const d = (enemy.x - x) ** 2 + (enemy.y - y) ** 2;
      if (d < best) {
        best = d;
        nearest = enemy;
      }
    }
    return nearest;
  }

  function findSpawnPoint(radius) {
    for (let tries = 0; tries < 50; tries += 1) {
      const side = Math.floor(Math.random() * 4);
      let x;
      let y;
      if (side === 0) {
        x = 50 + Math.random() * 900;
        y = 36;
      } else if (side === 1) {
        x = 50 + Math.random() * 900;
        y = CANVAS_H - 36;
      } else if (side === 2) {
        x = 36;
        y = 50 + Math.random() * 525;
      } else {
        x = CANVAS_W - 36;
        y = 50 + Math.random() * 525;
      }
      if (Math.hypot(x - player.x, y - player.y) < 230) continue;
      let blocked = false;
      for (const obstacle of HERO_OBSTACLES) {
        if (Math.hypot(x - obstacle.x, y - obstacle.y) < obstacle.r + radius + 8) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, y };
    }
    return { x: 500, y: 42 };
  }

  function damageEnemy(enemy, amount) {
    if (!enemy || enemy.dead) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hitFlash = 0.12;
    if (state.floaters.length < 70) {
      addFloater(enemy.x + (Math.random() - 0.5) * 18, enemy.y - enemy.radius - 8, Math.round(amount), '#4f331f');
    }
    if (enemy.hp <= 0) {
      enemy.dead = true;
      state.kills += 1;
      if (stats.leech > 0) {
        stats.hp = Math.min(stats.maxHp, stats.hp + stats.leech);
      }
      addParticles(state.particles, enemy.x, enemy.y, enemy.color, enemy.boss ? 26 : 9, enemy.boss ? 1.6 : 1);
      addFloater(enemy.x, enemy.y - enemy.radius - 20, '击破', '#b65230');
      playThrottled('hit', 65);
    }
  }

  function applyArrowHit(arrow, enemy) {
    const hitX = enemy.x;
    const hitY = enemy.y;
    damageEnemy(enemy, arrow.damage);

    if (stats.frost > 0 && !enemy.dead) {
      enemy.slowUntil = Math.max(enemy.slowUntil, state.time + stats.slowDuration);
      addParticles(state.particles, hitX, hitY, 'rgba(175, 222, 230, 0.85)', 3, 0.5);
    }

    if (stats.blaze > 0) {
      addRing(hitX, hitY, 8, stats.blastRadius, 'rgba(236, 135, 71, 0.72)', 0.32);
      addParticles(state.particles, hitX, hitY, '#ef9a58', 10, 0.8);
      for (const other of state.enemies) {
        if (other === enemy || other.dead) continue;
        if (Math.hypot(other.x - hitX, other.y - hitY) <= stats.blastRadius + other.radius * 0.3) {
          damageEnemy(other, arrow.damage * stats.blastRatio);
        }
      }
    }

    if (stats.chain > 0) {
      const candidates = state.enemies
        .filter((other) => other !== enemy && !other.dead)
        .map((other) => ({ other, distance: Math.hypot(other.x - hitX, other.y - hitY) }))
        .filter((item) => item.distance <= 210)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, stats.chainTargets);
      for (const { other } of candidates) {
        addLightning([{ x: hitX, y: hitY }, { x: other.x, y: other.y }]);
        damageEnemy(other, arrow.damage * stats.chainRatio);
      }
    }
  }

  function fireVolley() {
    const count = stats.projectiles;
    const spread = 0.14;
    const originX = player.x + Math.cos(player.aim) * 18;
    const originY = player.y + Math.sin(player.aim) * 18;
    for (let i = 0; i < count; i += 1) {
      const angle = player.aim + (i - (count - 1) / 2) * spread;
      state.arrows.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * 640,
        vy: Math.sin(angle) * 640,
        damage: stats.damage,
        pierce: stats.pierce,
        hit: new Set(),
        ttl: 1.15,
      });
    }
    addParticles(state.particles, originX, originY, '#f6d681', 2, 0.35);
    playThrottled('shoot', 110);
  }

  function damagePlayer(amount) {
    if (player.iframes > 0 || state.phase !== 'playing' || finished) return;
    stats.hp = Math.max(0, stats.hp - amount);
    player.iframes = 0.78;
    addFloater(player.x, player.y - 28, `-${amount}`, '#b65230');
    addParticles(state.particles, player.x, player.y, '#d86c45', 8, 0.9);
    playThrottled('hurt', 160);
    updateHud(true);
    if (stats.hp <= 0) {
      finishRun(false);
    }
  }

  function shootFromEnemy(enemy) {
    if (enemy.boss) {
      const count = 8;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + state.time * 0.35;
        state.enemyShots.push({
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(angle) * 180,
          vy: Math.sin(angle) * 180,
          radius: 6,
          damage: enemy.bulletDamage,
          ttl: 4.2,
          color: '#e9bf57',
        });
      }
    } else {
      const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      state.enemyShots.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angle) * 230,
        vy: Math.sin(angle) * 230,
        radius: 5.5,
        damage: enemy.bulletDamage,
        ttl: 3.5,
        color: '#e79058',
      });
    }
    enemy.shootCooldown = enemy.shootInterval;
    playThrottled('shoot', 170);
  }

  function updateEffects(dt) {
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.985;
      particle.vy *= 0.985;
      particle.ttl -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.ttl > 0);
    for (const floater of state.floaters) {
      floater.y += floater.vy * dt;
      floater.ttl -= dt;
    }
    state.floaters = state.floaters.filter((floater) => floater.ttl > 0);
    for (const effect of state.effects) effect.ttl -= dt;
    state.effects = state.effects.filter((effect) => effect.ttl > 0);
  }

  function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (joystick.active) {
      dx += joystick.dx;
      dy += joystick.dy;
    }
    const length = Math.hypot(dx, dy);
    player.moving = length > 0.05;
    if (player.moving) {
      player.x += (dx / length) * stats.speed * dt;
      player.y += (dy / length) * stats.speed * dt;
    }
    player.x = clamp(player.x, 28, CANVAS_W - 28);
    player.y = clamp(player.y, 28, CANVAS_H - 28);
    const pushed = pushOutOfObstacles(player.x, player.y, player.r, HERO_OBSTACLES);
    player.x = pushed.x;
    player.y = pushed.y;
    player.iframes = Math.max(0, player.iframes - dt);
    player.fireCd = Math.max(0, player.fireCd - dt);

    const target = findNearestEnemy(player.x, player.y);
    if (target) {
      player.aim = Math.atan2(target.y - player.y, target.x - player.x);
      if (player.fireCd <= 0) {
        fireVolley();
        player.fireCd = stats.interval;
      }
    }
  }

  function updateArrows(dt) {
    for (const arrow of state.arrows) {
      arrow.x += arrow.vx * dt;
      arrow.y += arrow.vy * dt;
      arrow.ttl -= dt;
      if (
        arrow.ttl <= 0 ||
        arrow.x < 0 ||
        arrow.x > CANVAS_W ||
        arrow.y < 0 ||
        arrow.y > CANVAS_H
      ) {
        arrow.done = true;
        continue;
      }
      for (const enemy of state.enemies) {
        if (enemy.dead || arrow.hit.has(enemy.id)) continue;
        if (Math.hypot(enemy.x - arrow.x, enemy.y - arrow.y) < enemy.radius + 6) {
          arrow.hit.add(enemy.id);
          applyArrowHit(arrow, enemy);
          if (arrow.pierce > 0) arrow.pierce -= 1;
          else {
            arrow.done = true;
            break;
          }
        }
      }
    }
    state.arrows = state.arrows.filter((arrow) => !arrow.done);
  }

  function updateEnemyShots(dt) {
    for (const shot of state.enemyShots) {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.ttl -= dt;
      if (
        shot.ttl <= 0 ||
        shot.x < -20 ||
        shot.x > CANVAS_W + 20 ||
        shot.y < -20 ||
        shot.y > CANVAS_H + 20
      ) {
        shot.done = true;
        continue;
      }
      let blocked = false;
      for (const obstacle of HERO_OBSTACLES) {
        if (Math.hypot(shot.x - obstacle.x, shot.y - obstacle.y) < obstacle.r + shot.radius) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        shot.done = true;
        addParticles(state.particles, shot.x, shot.y, shot.color, 4, 0.6);
        continue;
      }
      if (Math.hypot(shot.x - player.x, shot.y - player.y) < player.r + shot.radius) {
        shot.done = true;
        damagePlayer(shot.damage);
      }
    }
    state.enemyShots = state.enemyShots.filter((shot) => !shot.done);
  }

  function updateEnemies(dt) {
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      let slowFactor = enemy.slowUntil > state.time ? 1 - stats.slow : 1;
      if (enemy.boss) slowFactor = 1 - (1 - slowFactor) * 0.45;
      const speed = enemy.speed * slowFactor;
      enemy.x += (dx / distance) * speed * dt;
      enemy.y += (dy / distance) * speed * dt;
      const pushed = pushOutOfObstacles(enemy.x, enemy.y, enemy.radius, HERO_OBSTACLES);
      enemy.x = pushed.x;
      enemy.y = pushed.y;

      if (enemy.ranged || enemy.boss) {
        enemy.shootCooldown -= dt;
        if (enemy.shootCooldown <= 0 && distance < 640) {
          shootFromEnemy(enemy);
        }
      }

      const minDistance = enemy.radius + player.r;
      if (distance < minDistance) {
        const nx = dx / distance;
        const ny = dy / distance;
        enemy.x = player.x - nx * minDistance;
        enemy.y = player.y - ny * minDistance;
        damagePlayer(enemy.damage);
      }
    }
    state.enemies = state.enemies.filter((enemy) => !enemy.dead);
  }

  function checkWaveClear() {
    if (state.phase !== 'playing') return;
    if (state.spawnIndex >= state.spawnQueue.length && state.enemies.length === 0) {
      state.arrows = [];
      state.enemyShots = [];
      if (state.wave >= MAX_WAVE) {
        finishRun(true);
        return;
      }
      ctx.onProgress?.(heroScore(state.kills, state.wave, 0), false);
      state.phase = 'upgrade';
      ctx.playSfx('chain');
      showUpgradeOverlay();
    }
  }

  function updateGame(dt) {
    state.waveTime += dt;
    while (
      state.spawnIndex < state.spawnQueue.length &&
      state.spawnQueue[state.spawnIndex].delay <= state.waveTime
    ) {
      const item = state.spawnQueue[state.spawnIndex];
      state.spawnIndex += 1;
      const point = findSpawnPoint(30);
      state.enemies.push(makeHeroEnemy(item.type, point.x, point.y, state.nextEnemyId++, ctx.mode));
    }

    updatePlayer(dt);
    updateArrows(dt);
    updateEnemyShots(dt);
    updateEnemies(dt);
    if (state.phase !== 'playing') return;
    updateEffects(dt);
    updateHud();
    checkWaveClear();
  }

  function drawPlayer(g) {
    const blink = player.iframes > 0 && Math.floor(state.time * 22) % 2 === 0;
    g.save();
    g.globalAlpha = blink ? 0.45 : 1;
    g.translate(player.x, player.y);
    g.fillStyle = 'rgba(18, 39, 27, 0.25)';
    g.beginPath();
    g.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#b95839';
    g.beginPath();
    g.arc(0, 1, 15, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6f3222';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = '#f4e6c8';
    g.beginPath();
    g.arc(-1, -4, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e6d3ae';
    g.beginPath();
    g.arc(-1, -8, 10.5, Math.PI, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2d2a1f';
    g.beginPath();
    g.arc(2, -3, 1.5, 0, Math.PI * 2);
    g.arc(7, -3, 1.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(216, 108, 69, 0.5)';
    g.beginPath();
    g.arc(4, 2, 2, 0, Math.PI * 2);
    g.fill();

    g.rotate(player.aim);
    g.strokeStyle = '#7c5a30';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(15, 0, 16, -1.05, 1.05);
    g.stroke();
    g.strokeStyle = 'rgba(252, 242, 208, 0.6)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(15 + Math.cos(-1.05) * 16, Math.sin(-1.05) * 16);
    g.lineTo(15 + Math.cos(1.05) * 16, Math.sin(1.05) * 16);
    g.stroke();
    g.strokeStyle = '#efd37d';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(2, 0);
    g.lineTo(31, 0);
    g.stroke();
    g.fillStyle = '#efd37d';
    g.beginPath();
    g.moveTo(33, 0);
    g.lineTo(27, -4);
    g.lineTo(27, 4);
    g.closePath();
    g.fill();
    g.restore();
    g.globalAlpha = 1;
  }

  function drawEnemy(g, enemy) {
    const r = enemy.radius;
    const bob = Math.sin(state.time * 4.2 + enemy.wobble) * (enemy.type === 'slime' ? 1.8 : 0.8);
    g.save();
    g.translate(enemy.x, enemy.y + bob);
    g.fillStyle = 'rgba(19, 40, 28, 0.22)';
    g.beginPath();
    g.ellipse(0, r * 0.88, r * 0.85, r * 0.28, 0, 0, Math.PI * 2);
    g.fill();

    if (enemy.type === 'runner') {
      g.strokeStyle = 'rgba(154, 70, 45, 0.24)';
      g.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        g.beginPath();
        g.moveTo(r + 5 + i * 4, -r * 0.35 + i * 4);
        g.lineTo(r + 18 + i * 4, -r * 0.35 + i * 4);
        g.stroke();
      }
      g.fillStyle = enemy.color;
      g.beginPath();
      g.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = enemy.dark;
      g.lineWidth = 1.8;
      g.stroke();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.moveTo(r * 0.8, -r * 0.5);
      g.lineTo(r * 1.45, -r * 0.95);
      g.lineTo(r * 1.05, -r * 0.05);
      g.closePath();
      g.fill();
      g.fillStyle = '#fff8e9';
      g.beginPath();
      g.arc(r * 0.4, -r * 0.15, 2.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d2a1f';
      g.beginPath();
      g.arc(r * 0.45, -r * 0.15, 1.2, 0, Math.PI * 2);
      g.fill();
    } else if (enemy.type === 'brute') {
      g.fillStyle = enemy.color;
      g.beginPath();
      g.ellipse(0, 0, r * 1.08, r * 1.08, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.moveTo(-r * 0.85, -r * 0.55);
      g.lineTo(-r * 1.25, -r * 1.1);
      g.lineTo(-r * 0.42, -r * 0.82);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(r * 0.85, -r * 0.55);
      g.lineTo(r * 1.25, -r * 1.1);
      g.lineTo(r * 0.42, -r * 0.82);
      g.closePath();
      g.fill();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.arc(-r * 0.95, r * 0.25, r * 0.38, 0, Math.PI * 2);
      g.arc(r * 0.95, r * 0.25, r * 0.38, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = enemy.color;
      g.beginPath();
      g.arc(-r * 0.95, r * 0.25, r * 0.3, 0, Math.PI * 2);
      g.arc(r * 0.95, r * 0.25, r * 0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff6df';
      g.beginPath();
      g.arc(-r * 0.35, -r * 0.12, 3, 0, Math.PI * 2);
      g.arc(r * 0.35, -r * 0.12, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#352b17';
      g.beginPath();
      g.arc(-r * 0.33, -r * 0.1, 1.5, 0, Math.PI * 2);
      g.arc(r * 0.37, -r * 0.1, 1.5, 0, Math.PI * 2);
      g.fill();
    } else if (enemy.type === 'shaman') {
      g.fillStyle = enemy.color;
      g.beginPath();
      g.moveTo(-r * 0.85, r * 0.95);
      g.quadraticCurveTo(-r * 0.9, -r * 0.2, 0, -r * 0.8);
      g.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.85, r * 0.95);
      g.closePath();
      g.fill();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.arc(0, -r * 0.55, r * 0.62, Math.PI, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f1dfbc';
      g.beginPath();
      g.arc(0, -r * 0.35, r * 0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#332d1f';
      g.beginPath();
      g.arc(-r * 0.14, -r * 0.36, 1.4, 0, Math.PI * 2);
      g.arc(r * 0.14, -r * 0.36, 1.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8d6a3c';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(r * 0.82, r * 0.8);
      g.lineTo(r * 0.95, -r * 0.8);
      g.stroke();
      g.fillStyle = '#efb64e';
      g.beginPath();
      g.arc(r * 0.95, -r * 0.95, r * 0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff0b4';
      g.beginPath();
      g.arc(r * 0.95, -r * 0.95, r * 0.12, 0, Math.PI * 2);
      g.fill();
    } else if (enemy.type === 'boss') {
      g.fillStyle = 'rgba(233, 191, 87, 0.22)';
      g.beginPath();
      g.arc(0, 0, r * 1.46, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = enemy.color;
      g.beginPath();
      g.ellipse(0, 0, r * 1.08, r * 1.12, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.moveTo(-r * 0.82, -r * 0.62);
      g.lineTo(-r * 1.35, -r * 1.25);
      g.lineTo(-r * 0.42, -r * 0.88);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(r * 0.82, -r * 0.62);
      g.lineTo(r * 1.35, -r * 1.25);
      g.lineTo(r * 0.42, -r * 0.88);
      g.closePath();
      g.fill();
      g.fillStyle = '#e9bf57';
      g.beginPath();
      g.moveTo(-r * 0.48, -r * 0.8);
      g.lineTo(-r * 0.36, -r * 1.18);
      g.lineTo(-r * 0.1, -r * 0.88);
      g.lineTo(r * 0.08, -r * 1.22);
      g.lineTo(r * 0.3, -r * 0.86);
      g.lineTo(r * 0.52, -r * 1.14);
      g.lineTo(r * 0.58, -r * 0.74);
      g.closePath();
      g.fill();
      g.fillStyle = enemy.belly || '#a8c9b0';
      g.beginPath();
      g.ellipse(0, r * 0.28, r * 0.62, r * 0.48, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f6d77f';
      g.beginPath();
      g.arc(-r * 0.38, -r * 0.1, 3.8, 0, Math.PI * 2);
      g.arc(r * 0.38, -r * 0.1, 3.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = enemy.dark;
      g.beginPath();
      g.arc(-r * 0.38, -r * 0.1, 1.8, 0, Math.PI * 2);
      g.arc(r * 0.38, -r * 0.1, 1.8, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = enemy.color;
      g.beginPath();
      g.ellipse(0, 0, r * 1.08, r * 0.95, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = enemy.dark;
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = 'rgba(255, 250, 228, 0.28)';
      g.beginPath();
      g.ellipse(-r * 0.3, -r * 0.32, r * 0.36, r * 0.24, -0.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff8e9';
      g.beginPath();
      g.arc(-r * 0.35, -r * 0.08, 2.8, 0, Math.PI * 2);
      g.arc(r * 0.35, -r * 0.08, 2.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d2a1f';
      g.beginPath();
      g.arc(-r * 0.33, -r * 0.06, 1.4, 0, Math.PI * 2);
      g.arc(r * 0.37, -r * 0.06, 1.4, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = enemy.dark;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, r * 0.2, r * 0.25, 0.1, Math.PI - 0.1);
      g.stroke();
    }

    if (enemy.slowUntil > state.time) {
      g.strokeStyle = 'rgba(170, 225, 233, 0.75)';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      g.stroke();
    }
    if (enemy.hitFlash > 0) {
      g.globalAlpha = Math.min(0.8, enemy.hitFlash * 6);
      g.fillStyle = '#fff8e7';
      g.beginPath();
      g.arc(0, 0, r * 1.1, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }

    if (enemy.hp < enemy.maxHp && !enemy.boss) {
      const width = Math.max(28, r * 2.1);
      const y = -r - 14;
      g.fillStyle = 'rgba(24, 44, 30, 0.32)';
      roundRect(g, -width / 2, y, width, 5, 2.5);
      g.fill();
      g.fillStyle = enemy.ranged ? '#e9bf57' : '#d86c45';
      roundRect(g, -width / 2, y, width * (enemy.hp / enemy.maxHp), 5, 2.5);
      g.fill();
    }
    g.restore();
  }

  function drawEffect(g, effect) {
    const alpha = Math.max(0, effect.ttl / effect.maxTtl);
    if (effect.type === 'ring') {
      const progress = 1 - alpha;
      const ease = 1 - (1 - progress) ** 3;
      const radius = effect.r0 + (effect.r1 - effect.r0) * ease;
      g.globalAlpha = alpha * 0.9;
      g.strokeStyle = effect.color;
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    } else if (effect.type === 'lightning') {
      g.globalAlpha = alpha;
      g.strokeStyle = '#fff1b0';
      g.lineWidth = 3;
      g.shadowColor = '#efd071';
      g.shadowBlur = 10;
      g.beginPath();
      effect.points.forEach((point, index) => {
        if (index === 0) g.moveTo(point.x, point.y);
        else g.lineTo(point.x, point.y);
      });
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
  }

  function drawBossBar(g) {
    const boss = state.enemies.find((enemy) => enemy.boss && !enemy.dead);
    if (!boss) return;
    const width = 360;
    const x = (CANVAS_W - width) / 2;
    g.fillStyle = 'rgba(18, 37, 28, 0.76)';
    roundRect(g, x, 22, width, 14, 7);
    g.fill();
    g.fillStyle = '#e9bf57';
    roundRect(g, x, 22, width * clamp(boss.hp / boss.maxHp, 0, 1), 14, 7);
    g.fill();
    g.fillStyle = 'rgba(250, 244, 226, 0.92)';
    g.font = '800 14px "Avenir Next", "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText('遗迹守卫', CANVAS_W / 2, 19);
  }

  function drawJoystick(g) {
    if (!joystick.active) return;
    g.save();
    g.globalAlpha = 0.55;
    g.strokeStyle = '#fff8e6';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(joystick.startX, joystick.startY, 48, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255, 248, 230, 0.2)';
    g.fill();
    g.globalAlpha = 0.9;
    g.fillStyle = '#f6e6b6';
    g.beginPath();
    g.arc(joystick.x, joystick.y, 17, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function draw() {
    if (!drawCtx) return;
    const sx = els.canvas.width / CANVAS_W;
    const sy = els.canvas.height / CANVAS_H;
    if (!sx || !sy) return;
    drawCtx.setTransform(sx, 0, 0, sy, 0, 0);
    drawCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    drawCtx.drawImage(bgCanvas, 0, 0, CANVAS_W, CANVAS_H);

    for (const shot of state.enemyShots) {
      drawCtx.fillStyle = shot.color;
      drawCtx.strokeStyle = 'rgba(70, 40, 20, 0.45)';
      drawCtx.lineWidth = 1.5;
      drawCtx.beginPath();
      drawCtx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
      drawCtx.fill();
      drawCtx.stroke();
      drawCtx.fillStyle = 'rgba(255, 248, 219, 0.7)';
      drawCtx.beginPath();
      drawCtx.arc(shot.x - 1.5, shot.y - 1.5, shot.radius * 0.35, 0, Math.PI * 2);
      drawCtx.fill();
    }

    for (const enemy of state.enemies) drawEnemy(drawCtx, enemy);

    for (const arrow of state.arrows) {
      const angle = Math.atan2(arrow.vy, arrow.vx);
      drawCtx.save();
      drawCtx.translate(arrow.x, arrow.y);
      drawCtx.rotate(angle);
      drawCtx.strokeStyle = '#7e5b2e';
      drawCtx.lineWidth = 2.2;
      drawCtx.beginPath();
      drawCtx.moveTo(-16, 0);
      drawCtx.lineTo(12, 0);
      drawCtx.stroke();
      drawCtx.fillStyle = '#f7d87b';
      drawCtx.beginPath();
      drawCtx.moveTo(15, 0);
      drawCtx.lineTo(7, -4.5);
      drawCtx.lineTo(7, 4.5);
      drawCtx.closePath();
      drawCtx.fill();
      drawCtx.strokeStyle = '#d86c45';
      drawCtx.lineWidth = 2;
      drawCtx.beginPath();
      drawCtx.moveTo(-16, 0);
      drawCtx.lineTo(-22, -4);
      drawCtx.moveTo(-16, 0);
      drawCtx.lineTo(-22, 4);
      drawCtx.stroke();
      drawCtx.restore();
    }

    drawPlayer(drawCtx);

    for (const effect of state.effects) drawEffect(drawCtx, effect);

    for (const particle of state.particles) {
      const alpha = Math.max(0, particle.ttl / particle.maxTtl);
      drawCtx.globalAlpha = alpha;
      drawCtx.fillStyle = particle.color;
      drawCtx.beginPath();
      drawCtx.arc(particle.x, particle.y, particle.radius * (0.6 + alpha * 0.5), 0, Math.PI * 2);
      drawCtx.fill();
    }
    drawCtx.globalAlpha = 1;

    for (const floater of state.floaters) {
      const alpha = Math.max(0, floater.ttl / floater.maxTtl);
      drawCtx.globalAlpha = Math.min(1, alpha * 1.5);
      drawCtx.fillStyle = floater.color;
      drawCtx.font = '800 15px "Avenir Next", "PingFang SC", sans-serif';
      drawCtx.textAlign = 'center';
      drawCtx.textBaseline = 'middle';
      drawCtx.fillText(floater.text, floater.x, floater.y);
    }
    drawCtx.globalAlpha = 1;

    drawBossBar(drawCtx);
    drawJoystick(drawCtx);
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const raw = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!paused) {
      if (state.phase === 'playing') {
        state.time += raw;
        const total = raw * qaGameSpeed;
        const steps = qaGameSpeed > 1 ? Math.max(1, Math.ceil(total / 0.05)) : 1;
        for (let step = 0; step < steps && state.phase === 'playing'; step += 1) {
          updateGame(total / steps);
        }
      } else {
        updateEffects(raw);
        updateHud();
      }
    }
    draw();
  }

  function resizeCanvas() {
    const rect = els.arenaWrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (els.canvas.width !== width || els.canvas.height !== height) {
      els.canvas.width = width;
      els.canvas.height = height;
    }
  }

  function onOverlayClick(event) {
    if (event.target.closest('#hero-start')) {
      startWave(1);
      return;
    }
    const upgradeBtn = event.target.closest('[data-upgrade]');
    if (upgradeBtn) {
      chooseUpgrade(upgradeBtn.dataset.upgrade);
      return;
    }
    const action = event.target.closest('[data-result-action]')?.dataset.resultAction;
    if (action === 'again') ctx.restart();
    if (action === 'exit') ctx.exit();
  }

  function onKeyDown(event) {
    if (document.body.classList.contains('modal-open')) return;
    if (state.phase === 'upgrade' && ['1', '2', '3'].includes(event.key)) {
      const index = Number(event.key) - 1;
      if (upgradeChoices[index]) chooseUpgrade(upgradeChoices[index].id);
      return;
    }
    if (state.phase === 'ready' && (event.code === 'Enter' || event.code === 'Space')) {
      event.preventDefault();
      startWave(1);
      return;
    }
    if (state.phase !== 'playing') return;
    if (MOVE_CODES.has(event.code)) {
      keys.add(event.code);
      if (event.code.startsWith('Arrow')) event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function clearInputs() {
    keys.clear();
    joystick.active = false;
    joystick.dx = 0;
    joystick.dy = 0;
  }

  function onWindowBlur() {
    clearInputs();
  }

  function onPointerDown(event) {
    if (state.phase !== 'playing' || finished) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rect = els.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
    joystick.active = true;
    joystick.pointerId = event.pointerId;
    joystick.startX = x;
    joystick.startY = y;
    joystick.x = x;
    joystick.y = y;
    joystick.dx = 0;
    joystick.dy = 0;
    els.canvas.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!joystick.active || joystick.pointerId !== event.pointerId) return;
    const rect = els.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
    let dx = x - joystick.startX;
    let dy = y - joystick.startY;
    const length = Math.hypot(dx, dy);
    const maxLength = 58;
    if (length > maxLength) {
      dx = (dx / length) * maxLength;
      dy = (dy / length) * maxLength;
    }
    joystick.x = joystick.startX + dx;
    joystick.y = joystick.startY + dy;
    joystick.dx = dx / maxLength;
    joystick.dy = dy / maxLength;
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (!joystick.active || joystick.pointerId !== event.pointerId) return;
    joystick.active = false;
    joystick.dx = 0;
    joystick.dy = 0;
    joystick.pointerId = null;
  }

  els.overlay.addEventListener('click', onOverlayClick);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  els.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  const resizeObserver = new ResizeObserver(resizeCanvas);
  resizeObserver.observe(els.arenaWrap);

  updateBuild();
  updateHud(true);
  showReadyOverlay();
  resizeCanvas();
  raf = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(bannerTimer);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      clearInputs();
    },
    pause() {
      paused = true;
      clearInputs();
    },
    resume() {
      paused = false;
      lastFrame = performance.now();
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({ state, stats, player, paused, finished, destroyed });
  }
  return handle;
}
