import {
  JUMP_STEP,
  JUMP_WORLD,
  advanceJumpCharge,
  appendJumpPlatform,
  awardJump,
  createJumpCourse,
  createJumpFlight,
  describeJumpLanding,
  findJumpTarget,
  jumpLandingBand,
  jumpModeConfig,
  jumpVelocity,
  simulateJumpTrajectory,
  stepJumpFlight,
} from '../logic/jump.js';
import { icon } from '../lib/icons.js';
import { formatScore, clamp } from '../lib/utils.js';
import { getItem, setItem } from '../lib/storage.js';

const W = JUMP_WORLD.width;
const H = JUMP_WORLD.height;

// First-run tutorial. The demo is deliberately slow: every step waits for the
// player to read it and press "下一步", and no step auto-advances.
const TUTORIAL_KEY = 'arcade-jump-tutorial-v2';
const TUTORIAL_STEPS = 4;
const COACH_JUMPS = 3;
const LOW_SCORE_COACH_THRESHOLD = 10;
const TUTORIAL_HOLD_DURATION = 3.0; // seconds for the ghost meter to reach the golden zone
const TUTORIAL_CYCLE_DURATION = 2.6; // seconds for one full 0 → 100% → 0 cycle in the demo
const TUTORIAL_RELEASE_PAUSE = 0.7; // beat between "松手" and take-off
const TUTORIAL_FLIGHT_SLOW = 0.32; // flight is shown at ~1/3 speed, along the exact same path
const TUTORIAL_LANDING_HOLD = 1.5; // seconds to read the landing marker after touchdown

const TUTORIAL_COPY = [
  {
    title: '按住蓄力，别松手',
    text: '按住屏幕、鼠标或空格。金色区间就是落在「下一块完美区」需要的力度——蓄力条进入金色区间再松手，不用背数字。',
  },
  {
    title: '蓄满 100% 不会自动跳，而是回到 0',
    text: '一直按住，蓄力条走满后会回到 0 重新计一圈。这是正常的循环，不是卡住；等它再次进入金色区间再松手就好。',
  },
  {
    title: '松开就起跳，虚线就是真实轨迹',
    text: '松手的一瞬间，这一跳的轨迹和落点就确定了。虚线和金色落点标记与实际飞行完全一致，慢放只是让你看清楚。',
  },
  {
    title: '轮到你了：进金色区间再松手',
    text: '现在按住蓄力，等蓄力条进入金色区间再松手。前 3 跳会一直显示金色力度区间和「松手」提示；掉了也没关系，可以再看一遍。',
  },
];

// Set when the player asks for the tutorial from the result screen: the next
// mount opens it automatically after the course is regenerated.
let pendingTutorial = false;

function readTutorialSeen() {
  try {
    return getItem(TUTORIAL_KEY) === 'seen';
  } catch {
    return false;
  }
}

function markTutorialSeen() {
  try {
    setItem(TUTORIAL_KEY, 'seen');
  } catch {
    // Private modes can refuse storage; the tutorial still works this session.
  }
}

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
            <div class="jump-tutorial" id="jump-tutorial" role="region" aria-label="跳跳云新手教学" hidden>
              <div class="jump-tutorial__head">
                <span class="jump-tutorial__eyebrow">${icon('sparkles', 14)} 新手教学 · 慢放演示</span>
                <span class="jump-tutorial__progress" id="jump-tutorial-progress">第 1 / ${TUTORIAL_STEPS} 步</span>
                <button class="jump-tutorial__skip" id="jump-tutorial-skip" type="button">跳过教学</button>
              </div>
              <div class="jump-tutorial__dots" id="jump-tutorial-dots" aria-hidden="true"></div>
              <h3 class="jump-tutorial__title" id="jump-tutorial-title"></h3>
              <p class="jump-tutorial__text" id="jump-tutorial-text"></p>
              <div class="jump-tutorial__meter" aria-hidden="true">
                <span class="jump-tutorial__meter-label">蓄力</span>
                <div class="jump-tutorial__track">
                  <i class="jump-tutorial__zone" id="jump-tutorial-zone"></i>
                  <b class="jump-tutorial__fill" id="jump-tutorial-fill"></b>
                  <span class="jump-tutorial__marker" id="jump-tutorial-marker"></span>
                </div>
                <span class="jump-tutorial__value" id="jump-tutorial-value">0%</span>
              </div>
              <div class="jump-tutorial__foot">
                <button class="jump-tutorial__btn" id="jump-tutorial-prev" type="button">上一步</button>
                <button class="jump-tutorial__btn" id="jump-tutorial-replay" type="button">重播这一步</button>
                <span class="jump-tutorial__spacer"></span>
                <button class="jump-tutorial__btn jump-tutorial__btn--primary" id="jump-tutorial-next" type="button">下一步 →</button>
              </div>
            </div>
            <div class="jump-coach" id="jump-coach" hidden>
              <span class="jump-coach__tag">${icon('info', 14)} 新手提示</span>
              <ol class="jump-coach__steps">
                <li data-coach="hold"><b>1</b> 按住蓄力</li>
                <li data-coach="aim"><b>2</b> 看金色区间</li>
                <li data-coach="release"><b>3</b> 松手起跳</li>
              </ol>
              <span class="jump-coach__left" id="jump-coach-left">还剩 ${COACH_JUMPS} 跳</span>
            </div>
            <div class="jump-controls">
              <div class="jump-power" aria-hidden="true">
                <span>蓄力</span>
                <i class="jump-power__track">
                  <span class="jump-power__zone" id="jump-power-zone"></span>
                  <b id="jump-power-fill"></b>
                </i>
                <small id="jump-power-cycle"></small>
              </div>
              <span class="jump-distance" id="jump-distance">蓄力时显示真实落点</span>
              <span class="jump-power-cue" id="jump-power-cue" aria-live="polite"></span>
              <p class="jump-hint" id="jump-hint">按住屏幕或空格蓄力，松开起跳。按住时虚线和落点标记就是这一跳的真实轨迹与落点。</p>
            </div>
          </section>
          <div class="jump-actions">
            <button class="btn btn--ghost" id="jump-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <button class="btn btn--ghost" id="jump-tutorial-open" type="button">${icon('eye', 16)} 再看一次教学</button>
            <p>前 3 跳会显示金色力度区间；教学可以跳过，也可以随时重看。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一局</p>
            <div class="jump-stat-grid">
              <div><strong id="jump-best">0</strong><span>最佳得分</span></div>
              <div><strong id="jump-perfect">0</strong><span>完美落点</span></div>
            </div>
            <p class="panel__text">一直跳到掉下去为止。连续落在平台中心的金色「完美区」，会触发越来越高的完美加分。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么跳</p>
            <ul class="jump-steps">
              <li><span>01</span><p>按住屏幕、鼠标或空格蓄力；按住时，虚线和落点标记会实时显示这一跳的真实轨迹与落点。</p></li>
              <li><span>02</span><p>松开就起跳。蓄满 100% 不会自动跳，而是回到 0 重新计一圈；看准金色力度区间再松手。</p></li>
              <li><span>03</span><p>落点标记落在平台中心的金色「完美区」＝完美落点；连续完美会叠加更高的加分。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text" id="jump-tip">第一次玩会自动打开慢放教学：按住 → 看金色区间 → 松手。前 3 跳也会保留金色力度区间；想重看就点「再看一次教学」。</p>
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
  let cycleFlash = 0;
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
  let flight = null;
  let airAccumulator = 0;
  let lastRelease = null;
  const floats = [];
  const bestBefore = ctx.getBest()?.score || 0;
  const qaMode = typeof window !== 'undefined' && Boolean(window.__arcadeQaDebug);
  let coachLeft = bestBefore < LOW_SCORE_COACH_THRESHOLD ? COACH_JUMPS : 0;
  let targetCache = null;
  let lastCue = '';
  const tutorial = {
    active: false,
    step: 0,
    time: 0,
    target: null,
    trajectory: null,
  };

  root.innerHTML = template();
  const gameEl = root.querySelector('.jump-game');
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
    powerZone: root.querySelector('#jump-power-zone'),
    powerCycle: root.querySelector('#jump-power-cycle'),
    powerCue: root.querySelector('#jump-power-cue'),
    distance: root.querySelector('#jump-distance'),
    hint: root.querySelector('#jump-hint'),
    restart: root.querySelector('#jump-restart'),
    tutorialBtn: root.querySelector('#jump-tutorial-open'),
    coach: root.querySelector('#jump-coach'),
    coachLeft: root.querySelector('#jump-coach-left'),
    tutorial: root.querySelector('#jump-tutorial'),
    tutorialProgress: root.querySelector('#jump-tutorial-progress'),
    tutorialDots: root.querySelector('#jump-tutorial-dots'),
    tutorialTitle: root.querySelector('#jump-tutorial-title'),
    tutorialText: root.querySelector('#jump-tutorial-text'),
    tutorialSkip: root.querySelector('#jump-tutorial-skip'),
    tutorialZone: root.querySelector('#jump-tutorial-zone'),
    tutorialFill: root.querySelector('#jump-tutorial-fill'),
    tutorialMarker: root.querySelector('#jump-tutorial-marker'),
    tutorialValue: root.querySelector('#jump-tutorial-value'),
    tutorialPrev: root.querySelector('#jump-tutorial-prev'),
    tutorialReplay: root.querySelector('#jump-tutorial-replay'),
    tutorialNext: root.querySelector('#jump-tutorial-next'),
  };
  const g = els.canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  // The tutorial target (golden power range) is computed from the hopper's real
  // standing position, so "golden zone" == "real landing is perfect" even after
  // an off-centre landing. Cached per platform / standing spot.
  function getTarget() {
    // player.x only moves while airborne; the cache is cleared in landOn, so the
    // next target is recomputed from the real standing position.
    const key = `${currentIndex}:${platforms.length}`;
    if (targetCache && targetCache.key === key) return targetCache.value;
    const value = findJumpTarget(platforms, currentIndex, ctx.mode, player.x);
    targetCache = { key, value };
    return value;
  }

  // ---- tutorial timeline -------------------------------------------------

  function tutorialFrame() {
    const target = tutorial.target;
    if (!target) return null;
    const t = tutorial.time;
    if (tutorial.step === 2) {
      const flightTime = Math.max(0.001, target.landing.time);
      const elapsed = Math.max(0, t - TUTORIAL_RELEASE_PAUSE);
      const progress = clamp((elapsed * TUTORIAL_FLIGHT_SLOW) / flightTime, 0, 1);
      const points = tutorial.trajectory?.points || [];
      const pointIndex = points.length
        ? Math.min(points.length - 1, Math.round(progress * (points.length - 1)))
        : 0;
      return {
        charge: target.power,
        loops: 0,
        rawLoops: 0,
        progress,
        released: t >= TUTORIAL_RELEASE_PAUSE,
        flying: t >= TUTORIAL_RELEASE_PAUSE && progress < 1,
        point: points[pointIndex] || null,
        pointIndex,
      };
    }
    if (tutorial.step === 1) {
      const raw = t / TUTORIAL_CYCLE_DURATION;
      const atTarget = 1 + target.power;
      const clamped = Math.min(raw, atTarget);
      const loops = Math.floor(clamped);
      return {
        charge: clamped >= atTarget ? target.power : clamped - loops,
        loops,
        rawLoops: Math.floor(raw),
        progress: 1,
        released: false,
        flying: false,
        point: null,
        pointIndex: 0,
      };
    }
    if (tutorial.step === 0) {
      const progress = clamp(t / TUTORIAL_HOLD_DURATION, 0, 1);
      return {
        charge: target.power * progress,
        loops: 0,
        rawLoops: 0,
        progress,
        released: false,
        flying: false,
        point: null,
        pointIndex: 0,
      };
    }
    return {
      charge: target.power,
      loops: 0,
      rawLoops: 0,
      progress: 1,
      released: true,
      flying: false,
      point: null,
      pointIndex: 0,
    };
  }

  function updateTutorialUi(target) {
    if (!tutorial.active || !target) return;
    const frame = tutorialFrame();
    if (!frame) return;
    els.tutorialFill.style.width = `${Math.round(frame.charge * 100)}%`;
    els.tutorialMarker.style.left = `${Math.round(target.power * 100)}%`;
    let value = `${Math.round(frame.charge * 100)}%`;
    if (tutorial.step === 1) {
      if (frame.rawLoops >= 1 && frame.charge < target.power - 1e-9) {
        value = `${Math.round(frame.charge * 100)}% · 第 2 圈`;
      } else if (frame.loops >= 1) {
        value = `${Math.round(frame.charge * 100)}% · 金色区间`;
      } else {
        value = `${Math.round(frame.charge * 100)}% · 第 1 圈`;
      }
    } else if (tutorial.step === 2) {
      value = frame.released ? `目标 ${Math.round(target.power * 100)}% · 已松手` : `目标 ${Math.round(target.power * 100)}% · 准备松手`;
    } else if (tutorial.step === 3) {
      value = `金色区间 ${Math.round(target.minPower * 100)}–${Math.round(target.maxPower * 100)}%`;
    }
    els.tutorialValue.textContent = value;
  }

  function renderTutorialStep() {
    const target = tutorial.target;
    const copy = TUTORIAL_COPY[tutorial.step] || TUTORIAL_COPY[0];
    els.tutorialProgress.textContent = `第 ${tutorial.step + 1} / ${TUTORIAL_STEPS} 步`;
    els.tutorialTitle.textContent = copy.title;
    els.tutorialText.textContent = copy.text;
    els.tutorialDots.innerHTML = TUTORIAL_COPY.map(
      (_, index) => `<i class="${index === tutorial.step ? 'is-active' : index < tutorial.step ? 'is-done' : ''}"></i>`,
    ).join('');
    els.tutorialPrev.disabled = tutorial.step === 0;
    els.tutorialReplay.textContent = tutorial.step === TUTORIAL_STEPS - 1 ? '从头再看' : '重播这一步';
    els.tutorialNext.textContent = tutorial.step === TUTORIAL_STEPS - 1 ? '开始试跳 →' : '下一步 →';
    if (target) {
      els.tutorialZone.style.display = 'block';
      els.tutorialZone.style.left = `${target.minPower * 100}%`;
      els.tutorialZone.style.width = `${Math.max(2, (target.maxPower - target.minPower) * 100)}%`;
      els.tutorialMarker.style.display = 'block';
      els.tutorialMarker.style.left = `${Math.round(target.power * 100)}%`;
    } else {
      els.tutorialZone.style.display = 'none';
      els.tutorialMarker.style.display = 'none';
    }
    updateTutorialUi(target);
  }

  function setTutorialStep(step) {
    tutorial.step = clamp(Math.round(step), 0, TUTORIAL_STEPS - 1);
    tutorial.time = 0;
    if (tutorial.step >= 2 && tutorial.target) {
      tutorial.trajectory = simulateJumpTrajectory(
        platforms,
        currentIndex,
        tutorial.target.power,
        ctx.mode,
        player.x,
      );
    }
    renderTutorialStep();
  }

  function openTutorial() {
    if (finished || phase === 'air' || phase === 'charging') return false;
    tutorial.active = true;
    tutorial.step = 0;
    tutorial.time = 0;
    tutorial.target = getTarget();
    tutorial.trajectory = tutorial.target
      ? simulateJumpTrajectory(platforms, currentIndex, tutorial.target.power, ctx.mode, player.x)
      : null;
    gameEl.classList.add('is-tutorial');
    els.tutorial.hidden = false;
    renderTutorialStep();
    updateHud();
    els.tutorial.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    els.tutorialNext.focus({ preventScroll: true });
    return true;
  }

  function hideTutorial() {
    if (!tutorial.active) return;
    tutorial.active = false;
    tutorial.step = 0;
    tutorial.time = 0;
    gameEl.classList.remove('is-tutorial');
    els.tutorial.hidden = true;
    updateHud();
  }

  function closeTutorial() {
    if (!tutorial.active) return;
    hideTutorial();
    markTutorialSeen();
    coachLeft = COACH_JUMPS;
    updateHud();
    els.canvas.focus({ preventScroll: true });
  }

  // ---- HUD ---------------------------------------------------------------

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.streak.textContent = `×${perfectStreak}`;
    els.count.textContent = platformCount;
    els.best.textContent = formatScore(Math.max(bestBefore, score));
    els.perfect.textContent = perfectCount;
    els.powerFill.style.width = `${Math.round(charge * 100)}%`;
    currentPreview = phase === 'charging'
      ? simulateJumpTrajectory(platforms, currentIndex, charge, ctx.mode, player.x)
      : null;
    const predicted = currentPreview?.landing || null;
    const target = getTarget();

    const showZone = !tutorial.active && coachLeft > 0 && !finished && Boolean(target);
    els.powerZone.style.display = showZone ? 'block' : 'none';
    if (showZone) {
      els.powerZone.style.left = `${target.minPower * 100}%`;
      els.powerZone.style.width = `${Math.max(2, (target.maxPower - target.minPower) * 100)}%`;
    }

    if (phase === 'charging') {
      if (cycleFlash > 0) {
        els.powerCycle.textContent = '蓄满了 → 从 0 重新计圈';
      } else {
        els.powerCycle.textContent = chargeLoops > 0 ? `蓄满回到 0 · 第 ${chargeLoops + 1} 圈` : '第 1 圈';
      }
    } else {
      els.powerCycle.textContent = '';
    }

    let cue = '';
    if (phase === 'charging' && coachLeft > 0 && target) {
      if (predicted && predicted.perfect) {
        cue = '松手！落进完美区';
      } else if (predicted && predicted.index === currentIndex + 1) {
        cue = charge < target.power ? '再蓄一点，等金色区间' : '蓄过头了，等下一圈金色区间';
      } else if (predicted) {
        cue = '会跳过下一块，等金色区间';
      } else {
        cue = charge > target.maxPower ? '蓄过头了，等下一圈金色区间' : '再蓄一点，等金色区间';
      }
    }
    if (cue !== lastCue) {
      els.powerCue.textContent = cue;
      lastCue = cue;
    }
    els.powerCue.classList.toggle('is-hot', cue.startsWith('松手'));

    if (phase === 'charging') {
      els.status.textContent = `蓄力中 ${Math.round(charge * 100)}%${chargeLoops > 0 ? ` · 第 ${chargeLoops + 1} 圈` : ''}`;
      els.distance.textContent = describeJumpLanding(platforms, currentIndex, predicted).text;
      els.hint.textContent = coachLeft > 0
        ? '金色区间＝落在下一块完美区的力度。蓄满会回到 0 重新计圈；看准金色区间再松手，不用急。'
        : '蓄满会从 0 重新计圈；落点标记落在平台中心金色区域就是完美落点。';
    } else if (phase === 'air') {
      els.status.textContent = '飞行中';
      els.distance.textContent = '飞行中…';
      els.hint.textContent = '等它落稳；平台上的金色区域是完美区。';
    } else if (phase === 'over') {
      els.status.textContent = '本局结束';
      els.distance.textContent = '本局结束';
      els.hint.textContent = '点「再来一局」再试一次；也可以先点「再看一次教学」。';
    } else {
      els.status.textContent = '准备起跳';
      els.distance.textContent = '蓄力时显示真实落点';
      els.hint.textContent = coachLeft > 0
        ? '① 按住蓄力 → ② 等蓄力条进入金色区间 → ③ 松手。虚线是真实轨迹，落点标记就是实际落点。'
        : '按住屏幕或空格蓄力，松开起跳；按住时虚线和落点标记就是这一跳的真实轨迹与落点。';
    }

    const coachOn = !tutorial.active && coachLeft > 0 && !finished;
    els.coach.hidden = !coachOn;
    if (coachOn) {
      els.coachLeft.textContent = `还剩 ${coachLeft} 跳`;
      const activeStep = phase === 'charging' ? 'aim' : phase === 'air' ? 'release' : 'hold';
      for (const item of els.coach.querySelectorAll('li[data-coach]')) {
        const key = item.dataset.coach;
        item.classList.toggle('is-active', key === activeStep);
        item.classList.toggle(
          'is-done',
          (activeStep === 'aim' && key === 'hold') || (activeStep === 'release' && key !== 'release'),
        );
      }
    }

    els.tutorialBtn.disabled = phase === 'charging' || phase === 'air';
    updateTutorialUi(target);
  }

  function addFloat(x, y, text, tone = 'perfect') {
    floats.push({ x, y, text, tone, ttl: 1.1, max: 1.1 });
  }

  // ---- game flow ---------------------------------------------------------

  function landOn(index, platform, landingX) {
    currentIndex = index;
    player.x = landingX;
    player.y = platform.y;
    player.vx = 0;
    player.vy = 0;
    flight = null;
    airAccumulator = 0;
    phase = 'ready';
    charge = 0;
    chargeLoops = 0;
    cycleFlash = 0;
    const award = awardJump(platform, landingX, perfectStreak, ctx.mode);
    if (lastRelease) {
      lastRelease.landing = { index, x: landingX, y: platform.y, perfect: award.perfect };
    }
    perfectStreak = award.perfectStreak;
    bestStreak = Math.max(bestStreak, perfectStreak);
    score += award.gain;
    platformCount += 1;
    if (award.perfect) perfectCount += 1;
    if (coachLeft > 0) coachLeft -= 1;
    targetCache = null;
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
    chargeLoops = 0;
    cycleFlash = 0;
    flight = null;
    airAccumulator = 0;
    if (lastRelease && !lastRelease.landing) lastRelease.missed = true;
    if (tutorial.active) hideTutorial();
    ctx.onFinish(score, false);
    ctx.playSfx('fail');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="jump-result-title">
          <span class="result-card__icon is-lose">${icon('star', 28)}</span>
          <h2 id="jump-result-title">${score > 0 ? '这一跳，停在这里' : '差一点点就起飞了'}</h2>
          <p class="result-card__desc">${score > 0 ? '下一次，等蓄力条进入金色区间、落点标记落在金色完美区再松手。' : '先按住蓄力，看到落点标记落进金色完美区再松手；不用急，蓄满会从 0 重新计圈。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${platformCount}</strong><span>跳过的平台</span></div>
            <div class="result-card__stat"><strong>×${bestStreak}</strong><span>最高完美连击</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="jump-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="jump-result-tutorial">${icon('eye', 16)} 再看一次教学</button>
            <button class="btn btn--ghost" type="button" id="jump-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#jump-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#jump-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#jump-result-tutorial')?.addEventListener('click', () => {
      pendingTutorial = true;
      ctx.restart();
    });
    els.overlay.querySelector('#jump-again')?.focus();
  }

  // Advance the real flight with the exact same fixed step the preview uses.
  function updateAir(dt) {
    if (!flight) {
      phase = 'ready';
      return;
    }
    airAccumulator += dt;
    let guard = 0;
    while (airAccumulator >= JUMP_STEP && guard < 16) {
      airAccumulator -= JUMP_STEP;
      guard += 1;
      const result = stepJumpFlight(flight, platforms, ctx.mode);
      if (result) {
        if (result.missed) {
          player.x = flight.x;
          player.y = flight.y;
          if (lastRelease) lastRelease.missed = true;
          finish();
          return;
        }
        player.x = result.x;
        player.y = result.y;
        player.vx = flight.vx;
        player.vy = flight.vy;
        landOn(result.index, platforms[result.index], result.x);
        return;
      }
    }
    player.x = flight.x;
    player.y = flight.y;
    player.vx = flight.vx;
    player.vy = flight.vy;
    if (player.y > H - 20 && player.vy > 0) {
      els.status.textContent = '掉下去了，正在结算…';
    }
    if (player.y > H + 20 || player.x < cameraX - 120) finish();
  }

  function startCharge() {
    if (phase !== 'ready' || paused || finished || tutorial.active) return;
    phase = 'charging';
    charge = 0;
    chargeLoops = 0;
    cycleFlash = 0;
    ctx.playSfx('click');
    updateHud();
  }

  function releaseCharge() {
    if (phase !== 'charging' || paused || finished) return;
    const power = charge;
    const startX = player.x;
    flight = createJumpFlight(platforms, currentIndex, power, ctx.mode, startX);
    const predicted = simulateJumpTrajectory(platforms, currentIndex, power, ctx.mode, startX).landing;
    lastRelease = {
      power,
      startX,
      preview: predicted
        ? { index: predicted.index, x: predicted.x, y: predicted.y, perfect: predicted.perfect }
        : null,
      landing: null,
      missed: false,
    };
    const velocity = jumpVelocity(power, ctx.mode);
    player.vx = velocity.vx;
    player.vy = velocity.vy;
    airAccumulator = 0;
    phase = 'air';
    charge = 0;
    chargeLoops = 0;
    cycleFlash = 0;
    ctx.playSfx('shoot');
    updateHud();
  }

  function cancelCharge() {
    if (phase !== 'charging') return;
    phase = 'ready';
    charge = 0;
    chargeLoops = 0;
    cycleFlash = 0;
    updateHud();
  }

  // ---- drawing -----------------------------------------------------------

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

  // The exact perfect band used by awardJump / jumpLandingBand, drawn on the
  // platform so the "golden target zone" is never decorative guesswork.
  function drawPerfectZone(platform, strong) {
    const sx = platform.x - cameraX;
    if (sx > W + 80 || sx + platform.width < -80) return;
    const band = jumpLandingBand(platform, platform.x + platform.width / 2, ctx.mode);
    const left = sx + platform.width / 2 - band.band;
    const width = band.band * 2;
    g.save();
    g.fillStyle = strong ? 'rgba(233, 191, 87, 0.5)' : 'rgba(233, 191, 87, 0.24)';
    rr(g, left, platform.y - 8, width, 19, 8);
    g.fill();
    g.strokeStyle = strong ? 'rgba(146, 94, 20, 0.92)' : 'rgba(176, 128, 40, 0.55)';
    g.lineWidth = strong ? 2 : 1.5;
    rr(g, left, platform.y - 8, width, 19, 8);
    g.stroke();
    g.strokeStyle = strong ? '#8a5a14' : 'rgba(138, 90, 20, 0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(sx + platform.width / 2, platform.y - 15);
    g.lineTo(sx + platform.width / 2, platform.y + 10);
    g.stroke();
    if (strong) {
      g.font = '800 12px "Avenir Next", "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#7a4f12';
      g.fillText('完美区', sx + platform.width / 2, platform.y - 23);
    }
    g.restore();
  }

  function drawHopper(sx, sy, { squash = 0, bob = 0, alpha = 1, ghost = false } = {}) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(sx, sy + bob);
    g.fillStyle = 'rgba(70, 55, 35, 0.17)';
    g.beginPath();
    g.ellipse(0, 3, 27 - squash * 20, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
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
    if (ghost) {
      g.strokeStyle = 'rgba(255, 252, 240, 0.9)';
      g.setLineDash([5, 6]);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, -36, 43, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  function drawPlayer() {
    const squash = phase === 'charging' ? charge * 0.22 : 0;
    const bob = phase === 'ready' ? Math.sin(time * 3.2) * 2.2 : 0;
    drawHopper(player.x - cameraX, player.y, { squash, bob });
  }

  function drawTrajectoryPath(points, landing, { ghost = false, upTo = points?.length || 0 } = {}) {
    if (!points || points.length < 2) return;
    const end = Math.min(points.length, Math.max(2, upTo));
    g.save();
    g.setLineDash(ghost ? [4, 8] : [5, 9]);
    g.lineWidth = ghost ? 3.5 : 3;
    if (ghost) {
      g.strokeStyle = 'rgba(255, 250, 232, 0.94)';
      g.shadowColor = 'rgba(120, 82, 20, 0.55)';
      g.shadowBlur = 6;
    } else {
      g.strokeStyle = landing
        ? landing.perfect
          ? 'rgba(185, 126, 34, 0.9)'
          : 'rgba(182, 82, 48, 0.78)'
        : 'rgba(168, 69, 46, 0.64)';
    }
    g.beginPath();
    for (let i = 0; i < end; i += 2) {
      const x = points[i].x - cameraX;
      const y = points[i].y;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    const tail = points[end - 1];
    g.lineTo(tail.x - cameraX, tail.y);
    g.stroke();
    g.restore();
  }

  function drawLandingMarker(landing, { ghost = false } = {}) {
    if (!landing) return;
    const sx = landing.x - cameraX;
    const sy = landing.y - 4;
    g.save();
    g.strokeStyle = landing.perfect ? '#e9bf57' : '#f9f0dd';
    g.lineWidth = ghost ? 3.5 : 3;
    g.fillStyle = landing.perfect ? 'rgba(233, 191, 87, 0.3)' : 'rgba(255, 255, 255, 0.18)';
    g.beginPath();
    g.ellipse(sx, sy, 26, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = landing.perfect ? '#b97e22' : '#fff8e6';
    g.beginPath();
    g.arc(sx, sy, 3.5, 0, Math.PI * 2);
    g.fill();
    if (landing.perfect) {
      g.strokeStyle = 'rgba(233, 191, 87, 0.9)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, 14, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  function drawPowerBar(sx, sy, value, { target = null, ghost = false } = {}) {
    const barW = 98;
    const barH = 12;
    g.save();
    g.translate(sx, sy);
    g.fillStyle = ghost ? 'rgba(28, 42, 35, 0.62)' : 'rgba(28, 42, 35, 0.72)';
    rr(g, -barW / 2, -barH / 2, barW, barH, barH / 2);
    g.fill();
    g.fillStyle = ghost ? 'rgba(255, 244, 214, 0.94)' : '#e2a45b';
    rr(g, -barW / 2, -barH / 2, Math.max(4, barW * value), barH, barH / 2);
    g.fill();
    if (target) {
      const zoneX = -barW / 2 + barW * target.minPower;
      const zoneW = Math.max(5, barW * (target.maxPower - target.minPower));
      g.fillStyle = 'rgba(233, 191, 87, 0.34)';
      rr(g, zoneX, -barH / 2, zoneW, barH, 4);
      g.fill();
      g.strokeStyle = 'rgba(255, 226, 138, 0.96)';
      g.lineWidth = 1.8;
      rr(g, zoneX, -barH / 2, zoneW, barH, 4);
      g.stroke();
    }
    g.restore();
  }

  function drawCallout(sx, sy, text, color) {
    g.save();
    g.font = '800 15px "Avenir Next", "PingFang SC", sans-serif';
    const width = g.measureText(text).width + 22;
    g.fillStyle = 'rgba(255, 250, 236, 0.95)';
    rr(g, sx - width / 2, sy - 15, width, 28, 14);
    g.fill();
    g.strokeStyle = 'rgba(182, 82, 48, 0.42)';
    g.lineWidth = 1.5;
    rr(g, sx - width / 2, sy - 15, width, 28, 14);
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, sx, sy);
    g.restore();
  }

  function drawTrajectoryPreview() {
    if (phase !== 'charging' || !currentPreview) return;
    drawTrajectoryPath(currentPreview.points, currentPreview.landing);
    drawLandingMarker(currentPreview.landing);
  }

  function drawTutorialScene() {
    const target = tutorial.target;
    if (!target) return;
    const frame = tutorialFrame();
    if (!frame) return;
    let ghostX = player.x - cameraX;
    let ghostY = player.y;
    let ghostSquash = frame.charge * 0.22;

    if (tutorial.step === 2 && tutorial.trajectory) {
      const preview = tutorial.trajectory;
      if (frame.point) {
        ghostX = frame.point.x - cameraX;
        ghostY = frame.point.y;
        ghostSquash = frame.released ? 0 : frame.charge * 0.22;
      }
      drawTrajectoryPath(preview.points, preview.landing, {
        ghost: true,
        upTo: Math.max(2, frame.pointIndex + 1),
      });
      drawLandingMarker(preview.landing, { ghost: true });
    } else {
      const preview = simulateJumpTrajectory(platforms, currentIndex, frame.charge, ctx.mode, player.x);
      drawTrajectoryPath(preview.points, preview.landing, { ghost: true });
      drawLandingMarker(preview.landing, { ghost: true });
    }

    const bob = tutorial.step === 0 || tutorial.step === 3 ? Math.sin(time * 2.4) * 1.6 : 0;
    drawHopper(ghostX, ghostY, { squash: ghostSquash, bob, alpha: 0.62, ghost: true });

    const showBar = tutorial.step !== 2 || !frame.released;
    if (showBar) {
      drawPowerBar(ghostX, ghostY - 108, frame.charge, { target, ghost: true });
      const inWindow =
        frame.charge >= target.minPower - 1e-9 && frame.charge <= target.maxPower + 1e-9;
      if (tutorial.step === 2 && !frame.released) {
        drawCallout(ghostX, ghostY - 132, '松手！', '#b65230');
      } else if (tutorial.step === 0 && inWindow) {
        drawCallout(ghostX, ghostY - 132, '金色区间 → 松手', '#b65230');
      } else if (tutorial.step === 1) {
        if (frame.rawLoops === 0 && frame.charge >= target.power - 1e-9) {
          drawCallout(ghostX, ghostY - 132, '继续按住，看它蓄满', '#7a4f12');
        } else if (frame.rawLoops >= 1 && inWindow) {
          drawCallout(ghostX, ghostY - 132, '金色区间 → 松手', '#b65230');
        }
      }
    }

    g.save();
    g.font = '800 12px "Avenir Next", "PingFang SC", sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const badge = tutorial.step === 2 ? '慢放演示 · 真实轨迹' : '慢放演示';
    const badgeWidth = g.measureText(badge).width + 22;
    g.fillStyle = 'rgba(28, 42, 35, 0.62)';
    rr(g, 18, 18, badgeWidth, 28, 14);
    g.fill();
    g.fillStyle = '#fff8e6';
    g.fillText(badge, 29, 33);
    g.restore();
  }

  function drawPowerOverlay() {
    if (tutorial.active) return;
    if (phase !== 'charging') return;
    const target = coachLeft > 0 ? getTarget() : null;
    drawPowerBar(player.x - cameraX, player.y - 108, charge, { target });
    if (coachLeft > 0 && currentPreview?.landing?.perfect) {
      drawCallout(player.x - cameraX, player.y - 132, '松手！', '#b65230');
    }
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
    const nextPlatform = platforms[currentIndex + 1];
    if (nextPlatform) drawPerfectZone(nextPlatform, tutorial.active || coachLeft > 0);
    drawTrajectoryPreview();
    if (tutorial.active) drawTutorialScene();
    else drawPlayer();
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
    drawPowerOverlay();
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
      if (tutorial.active) {
        tutorial.time += dt;
      } else {
        if (phase === 'charging') {
          const nextCharge = advanceJumpCharge(charge, dt, config.chargeTime);
          charge = nextCharge.charge;
          if (nextCharge.loops > 0) {
            chargeLoops += nextCharge.loops;
            cycleFlash = 0.9;
            ctx.playSfx('tick');
          }
          if (cycleFlash > 0) cycleFlash = Math.max(0, cycleFlash - dt);
        }
        if (phase === 'air') updateAir(dt);
      }
      updateCamera(dt);
      for (const float of floats) float.ttl -= dt;
      for (let i = floats.length - 1; i >= 0; i -= 1) if (floats[i].ttl <= 0) floats.splice(i, 1);
      updateHud();
    }
    draw();
    rafId = requestAnimationFrame(frame);
  }

  // ---- input -------------------------------------------------------------

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (tutorial.active) return;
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
    if (tutorial.active) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeTutorial();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (tutorial.step >= TUTORIAL_STEPS - 1) closeTutorial();
        else setTutorialStep(tutorial.step + 1);
      } else if (event.key === 'ArrowLeft' && tutorial.step > 0) {
        event.preventDefault();
        setTutorialStep(tutorial.step - 1);
      }
      return;
    }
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
    if (tutorial.active) return;
    if (event.code === 'Space' || event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      releaseCharge();
    }
  }

  function onBlur() {
    cancelCharge();
  }

  function onTutorialButton() {
    if (finished) {
      pendingTutorial = true;
      ctx.restart();
      return;
    }
    openTutorial();
  }

  els.canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  els.restart.addEventListener('click', () => ctx.restart());
  els.tutorialBtn.addEventListener('click', onTutorialButton);
  els.tutorialSkip.addEventListener('click', closeTutorial);
  els.tutorialPrev.addEventListener('click', () => setTutorialStep(tutorial.step - 1));
  els.tutorialReplay.addEventListener('click', () => {
    if (tutorial.step >= TUTORIAL_STEPS - 1) setTutorialStep(0);
    else {
      tutorial.time = 0;
      updateTutorialUi(tutorial.target);
    }
  });
  els.tutorialNext.addEventListener('click', () => {
    if (tutorial.step >= TUTORIAL_STEPS - 1) closeTutorial();
    else setTutorialStep(tutorial.step + 1);
  });
  els.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  updateHud();
  rafId = requestAnimationFrame(frame);

  // First run (or an explicit replay requested from the result screen) opens the
  // slow tutorial. QA runs never get the overlay forced on them, so existing
  // debugJump scripts keep working; the replay button is still available.
  if (pendingTutorial) {
    pendingTutorial = false;
    openTutorial();
  } else if (!qaMode && bestBefore < LOW_SCORE_COACH_THRESHOLD && !readTutorialSeen()) {
    openTutorial();
  }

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
      coachLeft,
      tutorial: { active: tutorial.active, step: tutorial.step, time: tutorial.time },
      target: getTarget(),
      preview: currentPreview?.landing ? { ...currentPreview.landing } : null,
      flight: flight ? { x: flight.x, y: flight.y, elapsed: flight.elapsed } : null,
      lastRelease: lastRelease
        ? {
            ...lastRelease,
            preview: lastRelease.preview ? { ...lastRelease.preview } : null,
            landing: lastRelease.landing ? { ...lastRelease.landing } : null,
          }
        : null,
    });
    handle.debugJump = (power) => {
      if (tutorial.active) hideTutorial();
      if (phase !== 'ready') return false;
      phase = 'charging';
      charge = clamp(power, 0, 1);
      releaseCharge();
      return true;
    };
    handle.debugTutorial = (step = 0) => {
      if (phase === 'air' || phase === 'charging' || finished) return false;
      if (!tutorial.active) openTutorial();
      setTutorialStep(clamp(Number(step) || 0, 0, TUTORIAL_STEPS - 1));
      return true;
    };
    handle.debugTutorialStep = (step) => {
      if (!tutorial.active) return false;
      setTutorialStep(clamp(Number(step) || 0, 0, TUTORIAL_STEPS - 1));
      return true;
    };
    handle.debugCloseTutorial = (seen = true) => {
      if (!tutorial.active) return false;
      if (seen) closeTutorial();
      else hideTutorial();
      return true;
    };
  }
  return handle;
}
