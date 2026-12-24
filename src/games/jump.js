import {
  JUMP_WORLD,
  advanceJumpCharge,
  appendJumpPlatform,
  awardJump,
  createJumpCourse,
  jumpModeConfig,
  jumpVelocity,
  simulateJumpTrajectory,
} from '../logic/jump.js';
import { icon } from '../lib/icons.js';
import { formatScore, clamp } from '../lib/utils.js';

const W = JUMP_WORLD.width;
const H = JUMP_WORLD.height;

function template() {
  return `
    <div class="jump-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap jump-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="jump-score">0</strong></span>
                <span class="hud-pill">${icon('sparkles', 15)} 完美连击 <strong id="jump-streak">×0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 已跳 <strong id="jump-count">0</strong> 块</span>
              </div>
              <span class="hud-spacer"></span>
              <span class="jump-status" id="jump-status">准备起跳</span>
            </div>
            <div class="jump-canvas-wrap">
              <canvas id="jump-canvas" class="jump-canvas" tabindex="0" role="img" aria-label="跳跳云：按住蓄力，松开起跳的小游戏画面"></canvas>
              <div id="jump-overlay"></div>
            </div>
            <div class="jump-controls">
              <div class="jump-power" aria-hidden="true">
                <span>蓄力</span>
                <i><b id="jump-power-fill"></b></i>
                <small id="jump-power-cycle"></small>
              </div>
              <span class="jump-distance" id="jump-distance">蓄力后显示落点</span>
              <p class="jump-hint" id="jump-hint">按住屏幕或空格蓄力，松开起跳。落在平台中心会触发「完美落点」。</p>
            </div>
          </section>
          <div class="jump-actions">
            <button class="btn btn--ghost" id="jump-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <p>不用记距离，多跳两次，身体会记住蓄力的手感。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一局</p>
            <div class="jump-stat-grid">
              <div><strong id="jump-best">0</strong><span>最佳得分</span></div>
              <div><strong id="jump-perfect">0</strong><span>完美落点</span></div>
            </div>
            <p class="panel__text">一直跳到掉下去为止。连续落在平台中心，会触发越来越高的完美加分。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么跳</p>
            <ul class="jump-steps">
              <li><span>01</span><p>按住屏幕、鼠标或空格，云台会开始蓄力。</p></li>
              <li><span>02</span><p>松开就起跳。按住时会显示虚线轨迹和预计落点；蓄满会自动从 0 重新开始。</p></li>
              <li><span>03</span><p>落在平台中心是「完美落点」，连续完美会继续加分。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text" id="jump-tip">先看平台之间的距离，再用短按试手感。轻松模式的平台更宽、距离更近。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function rr(g, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + width, y, x + width, y + height, r);
  g.arcTo(x + width, y + height, x, y + height, r);
  g.arcTo(x, y + height, x, y, r);
  g.arcTo(x, y, x + width, y, r);
  g.closePath();
}

function cloud(g, x, y, scale, alpha) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fillStyle = `rgba(255, 252, 239, ${alpha})`;
  g.beginPath();
  g.arc(-46, 12, 30, 0, Math.PI * 2);
  g.arc(-12, -2, 40, 0, Math.PI * 2);
  g.arc(34, 8, 32, 0, Math.PI * 2);
  g.arc(66, 20, 22, 0, Math.PI * 2);
  g.rect(-58, 18, 134, 26);
  g.fill();
  g.restore();
}

export function mountJump(root, ctx) {
  const config = jumpModeConfig(ctx.mode);
  let platforms = createJumpCourse(ctx.mode, Math.random, 5);
  let currentIndex = 0;
  let player = {
    x: platforms[0].x + platforms[0].width / 2,
    y: platforms[0].y,
    vx: 0,
    vy: 0,
  };
  let phase = 'ready';
  let charge = 0;
  let chargeLoops = 0;
  let currentPreview = null;
  let score = 0;
  let perfectStreak = 0;
  let bestStreak = 0;
  let platformCount = 0;
  let perfectCount = 0;
  let cameraX = 0;
  let time = 0;
  let lastFrame = performance.now();
  let rafId = 0;
  let paused = false;
  let finished = false;
  let destroyed = false;
  const floats = [];
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#jump-canvas'),
    overlay: root.querySelector('#jump-overlay'),
    score: root.querySelector('#jump-score'),
    streak: root.querySelector('#jump-streak'),
    count: root.querySelector('#jump-count'),
    best: root.querySelector('#jump-best'),
    perfect: root.querySelector('#jump-perfect'),
    status: root.querySelector('#jump-status'),
    powerFill: root.querySelector('#jump-power-fill'),
    powerCycle: root.querySelector('#jump-power-cycle'),
    distance: root.querySelector('#jump-distance'),
    hint: root.querySelector('#jump-hint'),
    restart: root.querySelector('#jump-restart'),
  };
  const g = els.canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.streak.textContent = `×${perfectStreak}`;
    els.count.textContent = platformCount;
    els.best.textContent = formatScore(Math.max(bestBefore, score));
    els.perfect.textContent = perfectCount;
    els.powerFill.style.width = `${Math.round(charge * 100)}%`;
    currentPreview = phase === 'charging'
      ? simulateJumpTrajectory(platforms, currentIndex, charge, ctx.mode)
      : null;
    const predicted = currentPreview?.landing || null;
    els.powerCycle.textContent = phase === 'charging' && chargeLoops > 0 ? `第 ${chargeLoops + 1} 圈` : '';
    if (phase === 'charging') {
      els.status.textContent = `蓄力中… ${Math.round(charge * 100)}%`;
      els.distance.textContent = predicted
        ? `预计 ${((predicted.x - (platforms[currentIndex].x + platforms[currentIndex].width / 2)) / 40).toFixed(1)} m · ${predicted.perfect ? '完美落点' : '落点'}`
        : '落点：会掉下去';
      els.hint.textContent = '蓄满会自动从 0 重新开始；看准虚线和落点再松手。';
    } else if (phase === 'air') {
      els.status.textContent = '飞行中';
      els.distance.textContent = '飞行中…';
      els.hint.textContent = '等它落到下一块云台上。';
    } else if (phase === 'over') {
      els.status.textContent = '本局结束';
      els.distance.textContent = '本局结束';
      els.hint.textContent = '点击「再来一局」，再跳一次。';
    } else {
      els.status.textContent = '准备起跳';
      els.distance.textContent = '蓄力后显示落点';
      els.hint.textContent = '按住屏幕或空格蓄力，松开起跳。虚线会显示这一跳的轨迹和落点。';
    }
  }

  function addFloat(x, y, text, tone = 'perfect') {
    floats.push({ x, y, text, tone, ttl: 1.1, max: 1.1 });
  }

  function landOn(index, platform, landingX) {
    currentIndex = index;
    player.x = landingX;
    player.y = platform.y;
    player.vx = 0;
    player.vy = 0;
    phase = 'ready';
    charge = 0;
    const award = awardJump(platform, landingX, perfectStreak, ctx.mode);
    perfectStreak = award.perfectStreak;
    bestStreak = Math.max(bestStreak, perfectStreak);
    score += award.gain;
    platformCount += 1;
    if (award.perfect) perfectCount += 1;
    ctx.playSfx(award.perfect ? 'chain' : 'merge');
    if (award.perfect) {
      addFloat(player.x, platform.y - 112, `完美 +${award.gain}`, 'perfect');
    } else {
      addFloat(player.x, platform.y - 108, `+${award.gain}`, 'plain');
    }
    while (platforms.length - currentIndex < 4) {
      platforms.push(appendJumpPlatform(platforms, ctx.mode));
    }
    updateHud();
  }

  function finish() {
    if (finished) return;
    finished = true;
    phase = 'over';
    charge = 0;
    ctx.onFinish(score, false);
    ctx.playSfx('fail');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="jump-result-title">
          <span class="result-card__icon is-lose">${icon('star', 28)}</span>
          <h2 id="jump-result-title">${score > 0 ? '这一跳，停在这里' : '差一点点就起飞了'}</h2>
          <p class="result-card__desc">${score > 0 ? '下一次，试着在平台中心落稳。完美落点会一次比一次值钱。' : '先轻轻按一下，再慢慢延长蓄力时间。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${platformCount}</strong><span>跳过的平台</span></div>
            <div class="result-card__stat"><strong>×${bestStreak}</strong><span>最高完美连击</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="jump-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="jump-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#jump-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#jump-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#jump-again')?.focus();
  }

  function updateAir(dt) {
    const previousY = player.y;
    player.x += player.vx * dt;
    player.vy += config.gravity * dt;
    player.y += player.vy * dt;
    if (player.vy > 0) {
      for (let index = currentIndex + 1; index < platforms.length; index += 1) {
        const platform = platforms[index];
        if (
          player.x >= platform.x &&
          player.x <= platform.x + platform.width &&
          previousY <= platform.y &&
          player.y >= platform.y
        ) {
          landOn(index, platform, player.x);
          return;
        }
      }
    }
    if (player.y > H - 20 && player.vy > 0) {
      els.status.textContent = '掉下去了，正在结算…';
    }
    if (player.y > H + 20 || player.x < cameraX - 120) {
      finish();
    }
  }

  function startCharge() {
    if (phase !== 'ready' || paused || finished) return;
    phase = 'charging';
    charge = 0;
    chargeLoops = 0;
    ctx.playSfx('click');
    updateHud();
  }

  function releaseCharge() {
    if (phase !== 'charging' || paused || finished) return;
    const velocity = jumpVelocity(charge, ctx.mode);
    player.vx = velocity.vx;
    player.vy = velocity.vy;
    phase = 'air';
    charge = 0;
    chargeLoops = 0;
    ctx.playSfx('shoot');
    updateHud();
  }

  function cancelCharge() {
    if (phase !== 'charging') return;
    phase = 'ready';
    charge = 0;
    chargeLoops = 0;
    updateHud();
  }

  function drawPlatform(platform, index) {
    const sx = platform.x - cameraX;
    if (sx > W + 160 || sx + platform.width < -160) return;
    g.save();
    g.fillStyle = 'rgba(94, 79, 54, 0.13)';
    g.beginPath();
    g.ellipse(sx + platform.width / 2, platform.y + platform.height + 18, platform.width * 0.42, 11, 0, 0, Math.PI * 2);
    g.fill();
    const body = g.createLinearGradient(0, platform.y, 0, platform.y + platform.height);
    body.addColorStop(0, '#d5a66a');
    body.addColorStop(1, '#aa7447');
    g.fillStyle = body;
    rr(g, sx, platform.y, platform.width, platform.height, 16);
    g.fill();
    g.fillStyle = 'rgba(102, 68, 36, 0.16)';
    rr(g, sx + 12, platform.y + platform.height - 7, platform.width - 24, 4, 2);
    g.fill();
    g.fillStyle = '#8ea773';
    rr(g, sx - 4, platform.y - 8, platform.width + 8, 19, 11);
    g.fill();
    g.fillStyle = '#b4c68e';
    for (let i = 0; i < Math.floor(platform.width / 46); i += 1) {
      const bx = sx + 22 + i * 46;
      g.beginPath();
      g.ellipse(bx, platform.y - 9, 7, 4, -0.4, 0, Math.PI * 2);
      g.fill();
    }
    if (index > 0) {
      const center = sx + platform.width / 2;
      g.fillStyle = 'rgba(255, 249, 226, 0.72)';
      g.beginPath();
      g.ellipse(center, platform.y - 3, 17, 4.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 249, 226, 0.45)';
      g.beginPath();
      g.ellipse(center, platform.y - 3, 30, 7, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawPlayer() {
    const sx = player.x - cameraX;
    const sy = player.y;
    const squash = phase === 'charging' ? charge * 0.22 : 0;
    const bob = phase === 'ready' ? Math.sin(time * 3.2) * 2.2 : 0;
    g.save();
    g.translate(sx, sy + bob);
    g.fillStyle = 'rgba(70, 55, 35, 0.17)';
    g.beginPath();
    g.ellipse(0, 3, 27 - squash * 20, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.scale(1 + squash * 0.6, 1 - squash);
    g.fillStyle = '#d8a165';
    g.beginPath();
    g.ellipse(0, -36, 27, 33, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f0c88c';
    g.beginPath();
    g.ellipse(-6, -45, 15, 18, -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e7b77a';
    g.beginPath();
    g.ellipse(20, -17, 8, 12, -0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#27372e';
    g.beginPath();
    g.arc(9, -43, 3.1, 0, Math.PI * 2);
    g.arc(-10, -45, 3.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(216, 108, 69, 0.55)';
    g.beginPath();
    g.ellipse(16, -32, 5, 3, 0, 0, Math.PI * 2);
    g.ellipse(-15, -33, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#4f6f58';
    g.lineWidth = 3.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-22, -60);
    g.quadraticCurveTo(-42, -66, -48, -53);
    g.stroke();
    g.fillStyle = '#d86c45';
    g.beginPath();
    g.moveTo(16, -62);
    g.quadraticCurveTo(46, -70, 63, -54);
    g.quadraticCurveTo(43, -50, 17, -51);
    g.closePath();
    g.fill();
    g.fillStyle = '#d86c45';
    rr(g, -19, -63, 35, 13, 6);
    g.fill();
    g.restore();
  }

  function drawTrajectoryPreview() {
    if (phase !== 'charging' || !currentPreview) return;
    const { points, landing } = currentPreview;
    g.save();
    g.setLineDash([5, 9]);
    g.lineWidth = 3;
    g.strokeStyle = landing
      ? landing.perfect
        ? 'rgba(185, 126, 34, 0.88)'
        : 'rgba(182, 82, 48, 0.76)'
      : 'rgba(168, 69, 46, 0.62)';
    g.beginPath();
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i].x - cameraX;
      const y = points[i].y;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.setLineDash([]);
    if (landing) {
      const sx = landing.x - cameraX;
      const sy = landing.y - 4;
      g.strokeStyle = landing.perfect ? '#e9bf57' : '#f9f0dd';
      g.lineWidth = 3;
      g.fillStyle = landing.perfect ? 'rgba(233, 191, 87, 0.24)' : 'rgba(255, 255, 255, 0.16)';
      g.beginPath();
      g.ellipse(sx, sy, 26, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();
  }

  function drawBackdrop() {
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f8eed6');
    sky.addColorStop(0.55, '#f3e1ba');
    sky.addColorStop(1, '#ecd3a2');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(232, 188, 87, 0.68)';
    g.beginPath();
    g.arc(790 - cameraX * 0.04, 125, 72, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 248, 224, 0.34)';
    g.beginPath();
    g.arc(790 - cameraX * 0.04, 125, 110, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(195, 208, 177, 0.52)';
    g.beginPath();
    g.moveTo(0, 470);
    g.quadraticCurveTo(140, 360, 300, 455);
    g.quadraticCurveTo(470, 350, 640, 460);
    g.quadraticCurveTo(790, 365, 1000, 450);
    g.lineTo(W, H);
    g.lineTo(0, H);
    g.closePath();
    g.fill();
    cloud(g, 80 - cameraX * 0.12, 255, 0.9, 0.6);
    cloud(g, 480 - cameraX * 0.16, 190, 0.55, 0.55);
    cloud(g, 930 - cameraX * 0.22, 310, 1.1, 0.5);
    cloud(g, 260 - cameraX * 0.28, 530, 1.4, 0.62);
    cloud(g, 760 - cameraX * 0.3, 545, 1.6, 0.58);
    g.fillStyle = 'rgba(247, 232, 199, 0.8)';
    g.fillRect(0, 560, W, 60);
    g.fillStyle = 'rgba(222, 198, 155, 0.35)';
    g.beginPath();
    g.ellipse(230, 600, 330, 46, 0, 0, Math.PI * 2);
    g.ellipse(760, 608, 360, 52, 0, 0, Math.PI * 2);
    g.fill();
  }

  function draw() {
    drawBackdrop();
    for (let i = 0; i < platforms.length; i += 1) drawPlatform(platforms[i], i);
    drawTrajectoryPreview();
    drawPlayer();
    for (const float of floats) {
      const alpha = clamp(float.ttl / float.max, 0, 1);
      g.save();
      g.globalAlpha = alpha;
      g.font = '800 22px "Avenir Next", "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = float.tone === 'perfect' ? '#b65230' : '#3f5e4d';
      g.fillText(float.text, float.x - cameraX, float.y - (float.max - float.ttl) * 28);
      g.restore();
    }
    if (phase === 'charging') {
      const sx = player.x - cameraX;
      g.save();
      g.translate(sx, player.y - 108);
      g.fillStyle = 'rgba(28, 42, 35, 0.7)';
      rr(g, -34, -5, 68, 10, 5);
      g.fill();
      g.fillStyle = '#e9bf57';
      rr(g, -34, -5, Math.max(4, 68 * charge), 10, 5);
      g.fill();
      g.restore();
    }
  }

  function updateCamera(dt) {
    const platform = platforms[currentIndex];
    const focusX = phase === 'air' ? player.x : platform.x + platform.width / 2;
    const target = Math.max(0, focusX - 275);
    cameraX += (target - cameraX) * Math.min(1, dt * 5.5);
  }

  function frame(now) {
    if (destroyed) return;
    const raw = (now - lastFrame) / 1000;
    lastFrame = now;
    const dt = Math.min(0.033, Math.max(0, raw));
    if (!paused) {
      time += dt;
      if (phase === 'charging') {
        const nextCharge = advanceJumpCharge(charge, dt, config.chargeTime);
        charge = nextCharge.charge;
        if (nextCharge.loops > 0) {
          chargeLoops += nextCharge.loops;
          ctx.playSfx('tick');
        }
      }
      if (phase === 'air') updateAir(dt);
      updateCamera(dt);
      for (const float of floats) float.ttl -= dt;
      for (let i = floats.length - 1; i >= 0; i -= 1) if (floats[i].ttl <= 0) floats.splice(i, 1);
      updateHud();
    }
    draw();
    rafId = requestAnimationFrame(frame);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    els.canvas.focus({ preventScroll: true });
    startCharge();
  }

  function onPointerUp() {
    releaseCharge();
  }

  function onPointerCancel() {
    cancelCharge();
  }

  function onKeyDown(event) {
    const target = event.target;
    const tag = target?.tagName?.toLowerCase();
    if (['button', 'a', 'input', 'textarea', 'select'].includes(tag) || target?.isContentEditable) return;
    if (event.code === 'Space' || event.key === ' ' || event.key === 'Enter') {
      if (event.repeat) return;
      event.preventDefault();
      startCharge();
    }
  }

  function onKeyUp(event) {
    if (event.code === 'Space' || event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      releaseCharge();
    }
  }

  function onBlur() {
    cancelCharge();
  }

  els.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  els.restart.addEventListener('click', () => ctx.restart());
  els.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  updateHud();
  rafId = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      els.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
    pause() {
      paused = true;
      cancelCharge();
    },
    resume() {
      paused = false;
      lastFrame = performance.now();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      phase,
      score,
      perfectStreak,
      platformCount,
      charge,
      chargeLoops,
      paused,
      finished,
      currentIndex,
      player: { ...player },
      platforms: platforms.map((platform) => ({ ...platform })),
    });
    handle.debugJump = (power) => {
      if (phase !== 'ready') return false;
      phase = 'charging';
      charge = clamp(power, 0, 1);
      releaseCharge();
      return true;
    };
  }
  return handle;
}
