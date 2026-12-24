import {
  createSpotRound,
  isSpotHit,
  spotModeConfig,
  spotRoundScore,
} from '../logic/spot.js';
import { icon } from '../lib/icons.js';
import { formatScore, clamp } from '../lib/utils.js';

const COLORS = {
  leaf: '#79a074',
  vein: '#b85d3c',
  star: '#dfa948',
  flower: '#d86c45',
  flowerCenter: '#e9bf57',
  mushroom: '#b85d3c',
  spot: '#f5ebd5',
  cloud: '#8aa39a',
  moon: '#e8c36c',
  crater: '#d4a64e',
};

function starPoints(count, outer = 25, inner = 11, cx = 32, cy = 33) {
  const points = [];
  for (let i = 0; i < count * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / count;
    points.push(`${(cx + Math.cos(angle) * radius).toFixed(1)},${(cy + Math.sin(angle) * radius).toFixed(1)}`);
  }
  return points.join(' ');
}

function petals(count) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    const cx = 32 + Math.cos(angle) * 15;
    const cy = 32 + Math.sin(angle) * 15;
    out.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="8.4" ry="11.5" fill="${COLORS.flower}" transform="rotate(${((angle * 180) / Math.PI + 90).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`);
  }
  return out.join('');
}

function leafSvg(odd) {
  const pairs = odd ? 4 : 2;
  const veins = [];
  for (let i = 0; i < pairs; i += 1) {
    const y = 24 + i * 8;
    veins.push(`<path d="M32 ${y + 7} 18 ${y}" stroke="${COLORS.vein}" stroke-width="2.2" stroke-linecap="round"/>`);
    veins.push(`<path d="M32 ${y + 7} 46 ${y}" stroke="${COLORS.vein}" stroke-width="2.2" stroke-linecap="round"/>`);
  }
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 8C48 15 51 38 32 56 13 38 16 15 32 8Z" fill="${COLORS.leaf}" />
      <path d="M32 13v39" stroke="${COLORS.vein}" stroke-width="2.4" stroke-linecap="round" />
      ${veins.join('')}
    </svg>
  `;
}

function starSvg(odd) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="${starPoints(odd ? 7 : 5)}" fill="${COLORS.star}" stroke="#b9872f" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

function flowerSvg(odd) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${petals(odd ? 7 : 5)}<circle cx="32" cy="32" r="8.5" fill="${COLORS.flowerCenter}" stroke="#c29a34" stroke-width="2"/></svg>`;
}

function mushroomSvg(odd) {
  const spots = odd
    ? '<circle cx="23" cy="22" r="4.2" fill="#f5ebd5"/><circle cx="37" cy="18" r="3.5" fill="#f5ebd5"/><circle cx="43" cy="28" r="3.7" fill="#f5ebd5"/><circle cx="29" cy="31" r="3.3" fill="#f5ebd5"/><circle cx="17" cy="28" r="3" fill="#f5ebd5"/><circle cx="45" cy="20" r="2.8" fill="#f5ebd5"/>'
    : '<circle cx="24" cy="22" r="4.2" fill="#f5ebd5"/><circle cx="39" cy="20" r="3.8" fill="#f5ebd5"/><circle cx="35" cy="31" r="3.4" fill="#f5ebd5"/>';
  return `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M27 31h10l2 20H25Z" fill="#ead8b7"/>
      <path d="M10 30c1-16 42-16 44 0-12 6-32 6-44 0Z" fill="${COLORS.mushroom}"/>
      ${spots}
    </svg>
  `;
}

function cloudSvg(odd) {
  const bumps = odd ? 5 : 3;
  const out = [];
  for (let i = 0; i < bumps; i += 1) {
    const x = bumps === 5 ? 13 + i * 9.5 : 19 + i * 13;
    const y = i % 2 === 0 ? 33 : 28;
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y}" r="${i % 2 === 0 ? 11 : 9}" fill="${COLORS.cloud}"/>`);
  }
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${out.join('')}<rect x="8" y="33" width="48" height="13" rx="6.5" fill="${COLORS.cloud}"/></svg>`;
}

function moonSvg(odd) {
  const craters = odd
    ? '<circle cx="39" cy="20" r="3" fill="#d4a64e"/><circle cx="29" cy="27" r="2.5" fill="#d4a64e"/><circle cx="42" cy="38" r="3.6" fill="#d4a64e"/><circle cx="35" cy="43" r="2.4" fill="#d4a64e"/>'
    : '<circle cx="39" cy="20" r="3" fill="#d4a64e"/><circle cx="30" cy="38" r="3.6" fill="#d4a64e"/>';
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M42 8c-19 4-23 37 0 47 13-8 18-20 15-30-5 6-15 4-17-4 0-5 1-10 2-13Z" fill="${COLORS.moon}" stroke="#c09b43" stroke-width="2" stroke-linejoin="round"/>${craters}</svg>`;
}

const ICON_BUILDERS = {
  leaf: leafSvg,
  star: starSvg,
  flower: flowerSvg,
  mushroom: mushroomSvg,
  cloud: cloudSvg,
  moon: moonSvg,
};

function spotIconSvg(kind, odd) {
  const builder = ICON_BUILDERS[kind] || leafSvg;
  return builder(Boolean(odd));
}

function template() {
  return `
    <div class="spot-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap spot-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('clock', 15)} 时间 <strong id="spot-time">60</strong>s</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="spot-score">0</strong></span>
                <span class="hud-pill">${icon('flame', 15)} 连击 <strong id="spot-combo">×0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="spot-round" id="spot-round">第 1 轮</span>
            </div>
            <div class="spot-board-wrap">
              <div class="spot-board" id="spot-board" role="group" aria-label="找出不一样的那个图案"></div>
              <div id="spot-overlay"></div>
            </div>
            <p class="spot-hint" id="spot-hint">找出和其余图案不一样的那一个。点它，就得分。</p>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="spot-goal"><strong id="spot-target">800</strong><span>目标分数</span></div>
            <div class="spot-progress" aria-hidden="true"><i id="spot-progress-fill"></i></div>
            <p class="panel__text">在时间结束前找出更多不一样的那一个。找对加时，连对加分；找错会扣一点时间。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="spot-steps">
              <li><span>01</span><p>每一轮都有一个图案和其余的不一样。</p></li>
              <li><span>02</span><p>点一下它。找对得分，找错会扣一点时间。</p></li>
              <li><span>03</span><p>轮数越多，图案越多、越小。越往后越要沉住气。</p></li>
              <li><span>04</span><p>第一次点击会开始计时，先看准再动手。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先看一遍花瓣、星角、叶脉的数量，再找哪一处多了一点或少了一点。不要只盯颜色，颜色是一样的。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountSpot(root, ctx) {
  const config = spotModeConfig(ctx.mode);
  let roundIndex = 0;
  let currentRound = null;
  let remaining = config.seconds;
  let score = 0;
  let combo = 0;
  let bestCombo = 0;
  let correctCount = 0;
  let started = false;
  let paused = false;
  let finished = false;
  let checking = false;
  let lastTick = performance.now();
  let tickId = 0;
  let pendingTimeout = null;
  let destroyed = false;
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    time: root.querySelector('#spot-time'),
    score: root.querySelector('#spot-score'),
    combo: root.querySelector('#spot-combo'),
    round: root.querySelector('#spot-round'),
    target: root.querySelector('#spot-target'),
    progress: root.querySelector('#spot-progress-fill'),
    board: root.querySelector('#spot-board'),
    overlay: root.querySelector('#spot-overlay'),
    hint: root.querySelector('#spot-hint'),
  };
  root.querySelector('.spot-stage').appendChild(els.overlay);
  els.target.textContent = formatScore(config.target);
  els.time.textContent = Math.ceil(remaining);

  function later(fn, ms) {
    if (pendingTimeout) window.clearTimeout(pendingTimeout);
    pendingTimeout = window.setTimeout(() => {
      pendingTimeout = null;
      if (!destroyed) fn();
    }, ms);
  }

  function updateHud() {
    els.time.textContent = Math.max(0, Math.ceil(remaining));
    els.score.textContent = formatScore(score);
    els.combo.textContent = `×${combo}`;
    els.round.textContent = `第 ${roundIndex + 1} 轮`;
    els.progress.style.width = `${clamp((score / config.target) * 100, 0, 100)}%`;
  }

  function renderBoard() {
    els.board.style.setProperty('--spot-cols', currentRound.size);
    const total = currentRound.size * currentRound.size;
    els.board.innerHTML = Array.from({ length: total }, (_, index) => {
      const odd = index === currentRound.oddIndex;
      return `<button class="spot-cell" type="button" data-index="${index}" aria-label="图案 ${index + 1}">${spotIconSvg(currentRound.kind, odd)}</button>`;
    }).join('');
    updateHud();
  }

  function startClock() {
    if (started || finished) return;
    started = true;
    lastTick = performance.now();
    els.hint.textContent = '找出不一样的那一个。点它，就得分；点错会扣时间。';
  }

  function nextRound() {
    checking = false;
    roundIndex += 1;
    currentRound = createSpotRound(ctx.mode, roundIndex, Math.random);
    renderBoard();
    els.hint.textContent = started
      ? '找出不一样的那一个。点它，就得分；点错会扣时间。'
      : '第一次点击会开始计时，先看准再动手。';
  }

  function finish() {
    if (finished) return;
    finished = true;
    checking = false;
    window.clearInterval(tickId);
    if (pendingTimeout) {
      window.clearTimeout(pendingTimeout);
      pendingTimeout = null;
    }
    const won = score >= config.target;
    ctx.onFinish(score, won);
    ctx.playSfx(won ? 'win' : 'fail');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="spot-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'eye', 28)}</span>
          <h2 id="spot-result-title">${won ? '火眼金睛！' : '时间到，再看仔细一点'}</h2>
          <p class="result-card__desc">${won ? '再小的不一样，也逃不过你的眼睛。' : '先数一数花瓣、星角或叶脉，再找哪一处多了一点、少了一点。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${correctCount}</strong><span>找对次数</span></div>
            <div class="result-card__stat"><strong>×${bestCombo}</strong><span>最高连击</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="spot-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="spot-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#spot-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#spot-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#spot-again')?.focus();
  }

  function handleCell(index) {
    if (finished || checking) return;
    startClock();
    if (isSpotHit(currentRound, index)) {
      checking = true;
      const gained = spotRoundScore(combo);
      score += gained;
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      correctCount += 1;
      remaining = Math.min(config.seconds, remaining + config.timeBonus);
      ctx.playSfx('merge');
      els.board.querySelector(`[data-index="${index}"]`)?.classList.add('is-correct');
      els.hint.textContent = `找到了！+${gained} 分，+${config.timeBonus} 秒`;
      updateHud();
      later(() => nextRound(), 220);
      return;
    }
    checking = true;
    combo = 0;
    remaining = Math.max(0, remaining - config.penalty);
    ctx.playSfx('fail');
    const cell = els.board.querySelector(`[data-index="${index}"]`);
    cell?.classList.add('is-wrong');
    els.hint.textContent = '不是它。看看花瓣、星角或叶脉的数量，找那个不一样的。';
    updateHud();
    later(() => {
      checking = false;
      renderBoard();
    }, 240);
  }

  function tick() {
    if (paused || finished) return;
    const now = performance.now();
    if (started) {
      remaining -= (now - lastTick) / 1000;
      if (remaining <= 0) {
        remaining = 0;
        updateHud();
        finish();
        return;
      }
    }
    lastTick = now;
    updateHud();
  }

  els.board.addEventListener('click', (event) => {
    const button = event.target.closest('[data-index]');
    if (button) handleCell(Number(button.dataset.index));
  });
  tickId = window.setInterval(tick, 100);
  currentRound = createSpotRound(ctx.mode, 0, Math.random);
  renderBoard();

  const handle = {
    destroy() {
      destroyed = true;
      window.clearInterval(tickId);
      if (pendingTimeout) window.clearTimeout(pendingTimeout);
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      lastTick = performance.now();
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      roundIndex,
      score,
      combo,
      bestCombo,
      correctCount,
      remaining,
      started,
      paused,
      finished,
      checking,
      kind: currentRound?.kind,
      size: currentRound?.size,
      oddIndex: currentRound?.oddIndex,
    });
  }
  return handle;
}
