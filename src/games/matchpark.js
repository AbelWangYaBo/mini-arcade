import {
  MATCHPARK_COLORS,
  MATCHPARK_DELTAS,
  MATCHPARK_LEVEL_TOTAL,
  MATCHPARK_SLOT_CAPACITY,
  MATCHPARK_SCORE,
  applyMatchParkExit,
  buildMatchParkLevel,
  createMatchParkState,
  findMatchParkHint,
  matchParkCellIndex,
  matchParkCountRemaining,
  matchParkHintsLeft,
  matchParkLevelBonus,
  matchParkLevelConfig,
  matchParkRemainingColorCounts,
  matchParkRemovableIds,
  matchParkSlotColorCounts,
  matchParkWouldFail,
  solveMatchPark,
  spendMatchParkHint,
} from '../logic/matchpark.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const COLOR_META = [
  { name: '陶土红', short: '陶土', icon: 'flame' },
  { name: '蜜糖黄', short: '蜜糖', icon: 'star' },
  { name: '薄荷绿', short: '薄荷', icon: 'leaf' },
  { name: '雾霭蓝', short: '雾蓝', icon: 'snowflake' },
];

const ROTATION = { up: 0, right: 90, down: 180, left: 270 };
const DIR_LABEL = { up: '向上', right: '向右', down: '向下', left: '向左' };

const DEFAULT_TIP = '点一辆前方畅通的小车，它会开进等位区；凑齐 3 辆同色就自动清空。';

function iconInner(name) {
  return icon(name, 16)
    .replace(/^<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '');
}

// 车顶徽记直接画进车子的 SVG 里，跟着车头一起旋转；等位区 / 图例里则保持正向。
const EMBLEM_INNER = COLOR_META.map((meta) => iconInner(meta.icon));

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** 俯视黏土小车（车头朝上，100×100 视框），颜色由 --mp-car-* 变量提供。 */
function carArtMarkup(color) {
  return `
    <svg class="mp-car__art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect class="mp-car__wheel" x="11" y="23" width="12" height="19" rx="5.5" />
      <rect class="mp-car__wheel" x="77" y="23" width="12" height="19" rx="5.5" />
      <rect class="mp-car__wheel" x="11" y="58" width="12" height="19" rx="5.5" />
      <rect class="mp-car__wheel" x="77" y="58" width="12" height="19" rx="5.5" />
      <rect class="mp-car__body" x="19" y="5" width="62" height="90" rx="25" />
      <path class="mp-car__shine" d="M30 11 Q50 5 70 11 L68 22 Q50 15 32 22 Z" />
      <path class="mp-car__shade" d="M19 68 h62 v6 q0 21 -25 21 h-12 q-25 0 -25 -21 z" />
      <rect class="mp-car__headlight" x="26" y="8" width="13" height="6" rx="3" />
      <rect class="mp-car__headlight" x="61" y="8" width="13" height="6" rx="3" />
      <path class="mp-car__arrow" d="M50 13 L41 22.5 H46.2 V29 H53.8 V22.5 H59 Z" />
      <path class="mp-car__glass" d="M31 37 Q50 31 69 37 L67 48 Q50 43 33 48 Z" />
      <path class="mp-car__glass-shine" d="M35 38.5 Q50 34 65 38.5" />
      <rect class="mp-car__roof" x="30" y="51" width="40" height="25" rx="12" />
      <g class="mp-car__emblem" transform="translate(39 51.5) scale(0.917)">${EMBLEM_INNER[color]}</g>
      <rect class="mp-car__glass mp-car__glass--rear" x="36" y="79" width="28" height="7" rx="3.5" />
      <rect class="mp-car__tail" x="27" y="88" width="13" height="4" rx="2" />
      <rect class="mp-car__tail" x="60" y="88" width="13" height="4" rx="2" />
    </svg>`;
}

function template() {
  return `
    <div class="matchpark-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap matchpark-stage">
            <div class="stage-bar mp-stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('layers', 15)} 第 <strong id="matchpark-level">1</strong> / <span id="matchpark-level-total">${MATCHPARK_LEVEL_TOTAL}</span> 关</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="matchpark-score">0</strong></span>
                <span class="hud-pill">${icon('grid', 15)} 剩余 <strong id="matchpark-left">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <button class="mp-hint-btn" id="matchpark-hint" type="button" aria-label="提示：标出一辆能通向清场的小车，每次扣 20 分">
                ${icon('sparkles', 15)} 提示 <span class="mp-hint-count" id="matchpark-hint-count">3</span>
              </button>
            </div>

            <div class="mp-lot">
              <div class="mp-waiting" id="matchpark-waiting">
                <div class="mp-waiting-head">
                  <span class="mp-waiting-title">${icon('layers', 13)} 等位区 <em>WAITING BAY</em></span>
                  <span class="mp-waiting-rule" id="matchpark-slot-rule">凑齐 3 辆同色 → 自动清空</span>
                  <span class="mp-waiting-count"><strong id="matchpark-slot-count">0</strong><span>/ ${MATCHPARK_SLOT_CAPACITY}</span></span>
                </div>
                <div class="mp-slots" id="matchpark-slots" role="list" aria-label="等位区，最多 ${MATCHPARK_SLOT_CAPACITY} 辆小车"></div>
                <div class="mp-gauge" aria-hidden="true"><i id="matchpark-gauge-fill"></i></div>
                <div class="mp-waiting-fx" id="matchpark-waiting-fx" aria-hidden="true"></div>
              </div>

              <div class="mp-board-shell">
                <span class="mp-exit mp-exit--up" aria-hidden="true">${icon('arrow-up', 11)}<span>出口</span></span>
                <span class="mp-exit mp-exit--right" aria-hidden="true">${icon('arrow-right', 11)}<span>出口</span></span>
                <span class="mp-exit mp-exit--down" aria-hidden="true">${icon('arrow-down', 11)}<span>出口</span></span>
                <span class="mp-exit mp-exit--left" aria-hidden="true">${icon('arrow-left', 11)}<span>出口</span></span>
                <div class="mp-board" id="matchpark-board" role="group" aria-label="6×6 箭头停车场"></div>
                <div class="mp-fx" id="matchpark-fx" aria-hidden="true"></div>
              </div>

              <div class="mp-legend" id="matchpark-legend" aria-label="四种颜色的小车"></div>
              <p class="mp-tip" id="matchpark-tip" aria-live="polite">${DEFAULT_TIP}</p>
            </div>

            <div id="matchpark-overlay"></div>
          </section>

          <div class="mp-actions">
            <button class="btn btn--ghost btn--small" id="matchpark-restart-level" type="button">${icon('restart', 15)} 重来本关</button>
            <p>清空全部车辆过关。等位区 7 个位置停满后，只有能凑成三连的同色车才放得进来；否则会溢出失败。</p>
          </div>
        </div>

        <aside class="play-side">
          <section class="panel mp-panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="mp-goal">
              <div><strong id="matchpark-side-left">0</strong><span>剩余车辆</span></div>
              <div><strong id="matchpark-side-triples">0</strong><span>已三连</span></div>
              <div><strong id="matchpark-side-combo">×0</strong><span>最高连消</span></div>
            </div>
            <div class="mp-progress" aria-hidden="true"><i id="matchpark-progress-fill"></i></div>
            <div class="mp-best-row"><span>最佳得分</span><strong id="matchpark-best">0</strong></div>
            <p class="panel__text">车辆会随关卡慢慢变多。等位区最多停 7 辆；凑齐 3 辆同色就清空得分，连续三连还有额外奖励。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="mp-steps">
              <li><span>01</span><p>每辆车都有一个朝向箭头。点它时，箭头前方到停车场边缘必须没有别的车，它才会驶出。</p></li>
              <li><span>02</span><p>驶出的车会停进顶部等位区（最多 7 辆）；凑齐 3 辆同色立刻消除并得分。</p></li>
              <li><span>03</span><p>等位区停满 7 辆后，再放进一辆凑不成三连的车（第 8 辆）就失败；清空全部车辆过关。</p></li>
              <li><span>04</span><p>「提示」会标出一辆能通向清场的小车，每次扣 20 分，每关 3 次。轻松模式会预警会溢出的车。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先看等位区里已有的颜色：有两辆同色时，优先找第三辆；只剩一个空位时，只放能凑成三连的车。车头方向与车顶徽记（火苗、星星、叶子、雪花）就是它的颜色。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountMatchPark(root, ctx) {
  const mode = ctx.mode === 'standard' ? 'standard' : 'easy';
  const levelTotal = MATCHPARK_LEVEL_TOTAL;
  const bestBefore = Number(ctx.getBest?.()?.score) || 0;

  root.innerHTML = template();
  const els = {
    stage: root.querySelector('.matchpark-stage'),
    board: root.querySelector('#matchpark-board'),
    fx: root.querySelector('#matchpark-fx'),
    overlay: root.querySelector('#matchpark-overlay'),
    waiting: root.querySelector('#matchpark-waiting'),
    waitingFx: root.querySelector('#matchpark-waiting-fx'),
    slots: root.querySelector('#matchpark-slots'),
    slotCount: root.querySelector('#matchpark-slot-count'),
    slotRule: root.querySelector('#matchpark-slot-rule'),
    gaugeFill: root.querySelector('#matchpark-gauge-fill'),
    legend: root.querySelector('#matchpark-legend'),
    tip: root.querySelector('#matchpark-tip'),
    level: root.querySelector('#matchpark-level'),
    levelTotal: root.querySelector('#matchpark-level-total'),
    score: root.querySelector('#matchpark-score'),
    left: root.querySelector('#matchpark-left'),
    hint: root.querySelector('#matchpark-hint'),
    hintCount: root.querySelector('#matchpark-hint-count'),
    restartLevel: root.querySelector('#matchpark-restart-level'),
    sideLeft: root.querySelector('#matchpark-side-left'),
    sideTriples: root.querySelector('#matchpark-side-triples'),
    sideCombo: root.querySelector('#matchpark-side-combo'),
    progressFill: root.querySelector('#matchpark-progress-fill'),
    best: root.querySelector('#matchpark-best'),
  };
  els.levelTotal.textContent = String(levelTotal);

  let levelIndex = 0;
  let level = null;
  let carById = new Map();
  let state = null;
  let paused = false;
  let destroyed = false;
  let busy = false;
  let overlayKind = null;
  let hintCarId = -1;
  let hintTimer = 0;
  let animTimer = 0;
  let laneTimer = 0;
  let tipOverride = '';
  let lastFocusedCarId = -1;

  function clearTimers() {
    if (hintTimer) {
      window.clearTimeout(hintTimer);
      hintTimer = 0;
    }
    if (animTimer) {
      window.clearTimeout(animTimer);
      animTimer = 0;
    }
    if (laneTimer) {
      window.clearTimeout(laneTimer);
      laneTimer = 0;
    }
  }

  /* ----------------------------- 渲染 ----------------------------- */

  function slotsMarkup(slots, { clearingIds = null, arrivingId = -1 } = {}) {
    const total = Math.max(MATCHPARK_SLOT_CAPACITY, slots.length);
    const cells = [];
    for (let index = 0; index < total; index += 1) {
      const slot = slots[index];
      if (!slot) {
        cells.push(
          `<span class="mp-slot mp-slot--empty" role="listitem" aria-label="空车位"><i aria-hidden="true"></i></span>`,
        );
        continue;
      }
      const meta = COLOR_META[slot.color] || COLOR_META[0];
      const clearing = Boolean(clearingIds && clearingIds.has(slot.id));
      const arriving = slot.id === arrivingId && !clearing;
      const overflow = index >= MATCHPARK_SLOT_CAPACITY;
      const classes = [
        'mp-slot',
        'is-filled',
        clearing ? 'is-clearing' : '',
        arriving ? 'is-arriving' : '',
        overflow ? 'is-overflow' : '',
      ]
        .filter(Boolean)
        .join(' ');
      cells.push(`
        <span class="${classes}" role="listitem" data-color="${slot.color}" data-slot="${index}" aria-label="等位区第 ${index + 1} 位：${meta.name}小车${overflow ? '，超出 7 个车位' : ''}">
          <span class="mp-token">
            <i class="mp-token__glass" aria-hidden="true"></i>
            <span class="mp-token__emblem" aria-hidden="true">${icon(meta.icon, 16)}</span>
          </span>
        </span>`);
    }
    return cells.join('');
  }

  function paintSlots(slots, options = {}) {
    const overflow = slots.length > MATCHPARK_SLOT_CAPACITY;
    const tight = slots.length >= MATCHPARK_SLOT_CAPACITY;
    els.slots.classList.toggle('is-overflow', overflow);
    els.slots.classList.toggle('is-tight', tight && !overflow);
    els.waiting.classList.toggle('is-tight', tight && !overflow);
    els.waiting.classList.toggle('is-overflow', overflow);
    els.slots.innerHTML = slotsMarkup(slots, options);
    els.slotCount.textContent = String(slots.length);
    els.slotCount.classList.toggle('is-over', overflow);
    els.slotRule.textContent = overflow
      ? '超载！8 辆车挤不进 7 个车位'
      : tight
        ? '车位已满 · 下一辆必须凑成三连'
        : '凑齐 3 辆同色 → 自动清空';
    const percent = Math.min(100, Math.round((slots.length / MATCHPARK_SLOT_CAPACITY) * 100));
    els.gaugeFill.style.width = `${percent}%`;
    els.gaugeFill.classList.toggle('is-tight', tight);
    els.gaugeFill.classList.toggle('is-over', overflow);
  }

  function renderLegend() {
    const remaining = matchParkRemainingColorCounts(state);
    const slotCounts = matchParkSlotColorCounts(state);
    els.legend.innerHTML = COLOR_META.map((meta, color) => {
      const waiting = slotCounts[color];
      const ready = waiting === 2;
      const classes = ['mp-legend__item', waiting > 0 ? 'is-waiting' : '', ready ? 'is-ready' : '']
        .filter(Boolean)
        .join(' ');
      return `
        <span class="${classes}" data-color="${color}" title="${meta.name}：场上 ${remaining[color]} 辆${waiting ? `，等位区 ${waiting} 辆` : ''}">
          <span class="mp-legend__chip" aria-hidden="true">${icon(meta.icon, 14)}</span>
          <span class="mp-legend__name">${meta.name}</span>
          <span class="mp-legend__count"><b>${remaining[color]}</b> 辆</span>
          ${waiting > 0 ? `<span class="mp-legend__wait">${ready ? '差 1 辆' : `等位 ${waiting}`}</span>` : ''}
        </span>`;
    }).join('');
  }

  function renderBoard() {
    const removable = new Set(matchParkRemovableIds(state));
    const assist = Boolean(level.assist);
    const size = state.size;
    let html = '';
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const index = r * size + c;
        const id = state.grid[r][c];
        if (id === -1 || id === undefined) {
          html += `<span class="mp-cell mp-cell--empty" data-index="${index}" aria-hidden="true"></span>`;
          continue;
        }
        const car = carById.get(id);
        if (!car) {
          html += `<span class="mp-cell mp-cell--empty" data-index="${index}" aria-hidden="true"></span>`;
          continue;
        }
        const isOpen = removable.has(car.id);
        const isHint = hintCarId === car.id;
        const isDanger = assist && isOpen && matchParkWouldFail(state, car.id);
        const classes = [
          'mp-cell',
          'mp-car',
          `mp-car--c${car.color}`,
          isOpen ? 'is-open' : 'is-blocked',
          isHint ? 'is-hint' : '',
          isDanger ? 'is-danger' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const label = `第 ${r + 1} 行第 ${c + 1} 列，${COLOR_META[car.color].name}小车，车头${DIR_LABEL[car.dir]}，${
          isOpen ? '前方畅通，可以驶出' : '前方有车挡住'
        }${isDanger ? '，现在驶出会让等位区溢出' : ''}${isHint ? '，这是提示车辆' : ''}`;
        html += `
          <button class="${classes}" type="button" data-index="${index}" data-car="${car.id}" data-color="${car.color}" data-dir="${car.dir}" style="--mp-rot:${ROTATION[car.dir]}deg" aria-label="${label}">
            ${carArtMarkup(car.color)}
            ${isDanger ? '<span class="mp-car__warn" aria-hidden="true">!</span>' : ''}
            ${isHint ? '<span class="mp-car__hint-ring" aria-hidden="true"></span>' : ''}
          </button>`;
      }
    }
    els.board.innerHTML = html;
  }

  function defaultTip() {
    if (state.phase === 'won') return '停车场清空！';
    if (state.phase === 'failed') return '等位区挤进了第 8 辆车，没能凑成三连。';
    const counts = matchParkSlotColorCounts(state);
    const total = counts[0] + counts[1] + counts[2] + counts[3];
    if (total >= MATCHPARK_SLOT_CAPACITY) {
      return '等位区只剩最后 1 个空位：只能送进能凑成三连的同色车，否则会溢出。';
    }
    const readyColor = counts.findIndex((value) => value === 2);
    if (readyColor >= 0) {
      return `等位区已有 2 辆${COLOR_META[readyColor].name}，再送 1 辆同色就能三连清空！`;
    }
    return DEFAULT_TIP;
  }

  function refreshTip() {
    els.tip.textContent = tipOverride || defaultTip();
  }

  function updateHud() {
    const remaining = matchParkCountRemaining(state);
    const hintsLeft = matchParkHintsLeft(state);
    els.level.textContent = String(levelIndex + 1);
    els.score.textContent = formatScore(state.score);
    els.left.textContent = String(remaining);
    els.hintCount.textContent = String(hintsLeft);
    els.hint.disabled = hintsLeft <= 0 || state.phase !== 'playing' || paused || busy;
    els.hint.setAttribute('aria-disabled', String(els.hint.disabled));
    els.sideLeft.textContent = String(remaining);
    els.sideTriples.textContent = String(state.clearedTriples);
    els.sideCombo.textContent = `×${state.bestCombo}`;
    els.best.textContent = formatScore(Math.max(bestBefore, state.score));
    const total = level.total || 1;
    els.progressFill.style.width = `${Math.round(((total - remaining) / total) * 100)}%`;
  }

  function renderAll() {
    renderBoard();
    paintSlots(state.slots);
    renderLegend();
    updateHud();
    refreshTip();
  }

  /* --------------------------- 车道高亮 --------------------------- */

  function clearLaneClasses() {
    els.board.querySelectorAll('.is-lane, .is-blocker').forEach((node) => {
      node.classList.remove('is-lane', 'is-blocker');
    });
  }

  function clearLane() {
    if (laneTimer) {
      window.clearTimeout(laneTimer);
      laneTimer = 0;
    }
    clearLaneClasses();
  }

  function showLane(carId) {
    if (laneTimer) {
      window.clearTimeout(laneTimer);
      laneTimer = 0;
    }
    clearLaneClasses();
    const car = carById.get(carId);
    if (!car || state.grid[car.r][car.c] !== car.id) return;
    const delta = MATCHPARK_DELTAS[car.dir];
    let r = car.r + delta[0];
    let c = car.c + delta[1];
    while (r >= 0 && r < state.size && c >= 0 && c < state.size) {
      const cell = els.board.querySelector(`[data-index="${r * state.size + c}"]`);
      if (cell) cell.classList.add('is-lane');
      const id = state.grid[r][c];
      if (id !== -1 && id !== undefined) {
        const blocker = els.board.querySelector(`[data-car="${id}"]`);
        if (blocker) blocker.classList.add('is-blocker');
        break;
      }
      r += delta[0];
      c += delta[1];
    }
  }

  /* --------------------------- 动效工具 --------------------------- */

  function spawnGhost(car, cellIndex) {
    if (!els.fx || prefersReducedMotion()) return;
    const cellEl = els.board.querySelector(`[data-index="${cellIndex}"]`);
    if (!cellEl) return;
    const fxRect = els.fx.getBoundingClientRect();
    const cellRect = cellEl.getBoundingClientRect();
    if (!cellRect.width || !cellRect.height) return;
    const node = document.createElement('span');
    node.className = `mp-ghost mp-car--c${car.color}`;
    node.dataset.color = String(car.color);
    node.innerHTML = carArtMarkup(car.color);
    node.style.left = `${cellRect.left - fxRect.left}px`;
    node.style.top = `${cellRect.top - fxRect.top}px`;
    node.style.width = `${cellRect.width}px`;
    node.style.height = `${cellRect.height}px`;
    node.style.setProperty('--mp-rot', `${ROTATION[car.dir]}deg`);
    els.fx.appendChild(node);

    const delta = MATCHPARK_DELTAS[car.dir];
    const dx = delta[1] * (fxRect.width + cellRect.width);
    const dy = delta[0] * (fxRect.height + cellRect.height);
    const animation = node.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.74)`, opacity: 0.15 },
      ],
      { duration: 300, easing: 'cubic-bezier(0.3, 0.68, 0.32, 1)', fill: 'forwards' },
    );
    if (animation && animation.finished) {
      animation.finished.then(() => node.remove()).catch(() => node.remove());
    }
    window.setTimeout(() => node.remove(), 520);
  }

  function spawnPuff(cellIndex) {
    if (!els.fx || prefersReducedMotion()) return;
    const cellEl = els.board.querySelector(`[data-index="${cellIndex}"]`);
    if (!cellEl) return;
    const fxRect = els.fx.getBoundingClientRect();
    const rect = cellEl.getBoundingClientRect();
    const node = document.createElement('span');
    node.className = 'mp-puff';
    node.style.left = `${rect.left - fxRect.left + rect.width / 2}px`;
    node.style.top = `${rect.top - fxRect.top + rect.height / 2}px`;
    node.style.setProperty('--mp-puff-size', `${Math.round(rect.width * 0.86)}px`);
    els.fx.appendChild(node);
    window.setTimeout(() => node.remove(), 460);
  }

  function spawnCellFloat(cellIndex, text) {
    if (!els.fx || prefersReducedMotion()) return;
    const cellEl = els.board.querySelector(`[data-index="${cellIndex}"]`);
    if (!cellEl) return;
    const fxRect = els.fx.getBoundingClientRect();
    const rect = cellEl.getBoundingClientRect();
    const node = document.createElement('span');
    node.className = 'mp-float mp-float--cell';
    node.textContent = text;
    node.style.left = `${rect.left - fxRect.left + rect.width / 2}px`;
    node.style.top = `${rect.top - fxRect.top + rect.height * 0.28}px`;
    els.fx.appendChild(node);
    window.setTimeout(() => node.remove(), 900);
  }

  function spawnWaitingFloat(text) {
    if (!els.waitingFx || prefersReducedMotion()) return;
    const node = document.createElement('span');
    node.className = 'mp-float mp-float--triple';
    node.textContent = text;
    els.waitingFx.appendChild(node);
    window.setTimeout(() => node.remove(), 1000);
  }

  /* ----------------------------- 流程 ----------------------------- */

  function clearHintState() {
    if (hintTimer) {
      window.clearTimeout(hintTimer);
      hintTimer = 0;
    }
    hintCarId = -1;
  }

  function shakeCell(index) {
    const cell = els.board.querySelector(`[data-index="${index}"]`);
    if (!cell) return;
    cell.classList.remove('is-shaking');
    // 强制回流，让连续点击也能重新播放抖动。
    void cell.offsetWidth;
    cell.classList.add('is-shaking');
    window.setTimeout(() => cell.classList.remove('is-shaking'), 360);
  }

  function loadLevel(index, options = {}) {
    clearTimers();
    busy = false;
    overlayKind = null;
    hintCarId = -1;
    tipOverride = '';
    const nextIndex = Math.max(0, Math.min(levelTotal - 1, Math.floor(Number(index) || 0)));
    const fresh = options.fresh !== false || !level || levelIndex !== nextIndex;
    if (fresh) {
      level = buildMatchParkLevel(mode, nextIndex, Math.random);
    }
    levelIndex = nextIndex;
    carById = new Map(level.cars.map((car) => [car.id, car]));
    const startScore = Number.isFinite(options.score)
      ? Math.max(0, Math.round(options.score))
      : state
        ? state.score
        : 0;
    state = createMatchParkState(level, { score: startScore });
    els.overlay.innerHTML = '';
    clearLaneClasses();
    renderAll();
  }

  function retryLevel() {
    if (destroyed) return;
    ctx.playSfx?.('click');
    loadLevel(levelIndex, { fresh: false, score: state.baseScore });
  }

  function exitToPlayground() {
    if (typeof ctx.exit === 'function') ctx.exit();
    else if (typeof window !== 'undefined') window.location.hash = '#/';
  }

  function resultStats(items) {
    return `<div class="result-card__stats">${items
      .map(
        ([value, label]) =>
          `<div class="result-card__stat"><strong>${value}</strong><span>${label}</span></div>`,
      )
      .join('')}</div>`;
  }

  function finalizeWin({ instant = false } = {}) {
    if (overlayKind) return;
    overlayKind = 'win';
    const finalLevel = levelIndex >= levelTotal - 1;
    const bonus = matchParkLevelBonus(levelIndex, state.hintsUsed, levelTotal);
    ctx.playSfx?.(finalLevel ? 'win' : 'chain');
    if (finalLevel) ctx.onFinish?.(state.score, true);
    else ctx.onProgress?.(state.score, false);
    updateHud();

    const title = finalLevel ? '999 关，全部清空！' : '这一关清场！';
    const desc = finalLevel
      ? '四色小车都找到了自己的出口，整座停车场为你亮起了灯。'
      : levelIndex === levelTotal - 2
        ? '最后一关就在眼前：再清空一次，999 关全部达成。'
        : '等位区又空了出来。下一关的车辆会更多一点，先看看哪些车畅通，再决定先送哪种颜色。';
    els.overlay.innerHTML = `
      <div class="result-overlay mp-result-overlay">
        <div class="result-card mp-result-card" role="dialog" aria-modal="true" aria-labelledby="matchpark-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <p class="mp-result-kicker">${finalLevel ? 'ALL CLEAR · 999 / 999' : `第 ${levelIndex + 1} 关 · 清场`}</p>
          <h2 id="matchpark-result-title">${title}</h2>
          <p class="result-card__desc">${desc}</p>
          ${resultStats([
            [formatScore(state.score), '本局得分'],
            [`+${formatScore(bonus)}`, '过关奖励'],
            [String(state.clearedTriples), '本关三连'],
            [`${levelIndex + 1} / ${levelTotal}`, '关卡'],
          ])}
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="matchpark-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="matchpark-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="matchpark-next">下一关 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="matchpark-exit">回到游乐场</button>`
            }
          </div>
        </div>
      </div>`;
    els.overlay.querySelector('#matchpark-again')?.addEventListener('click', () => ctx.restart?.());
    els.overlay.querySelector('#matchpark-exit')?.addEventListener('click', exitToPlayground);
    els.overlay
      .querySelector('#matchpark-next')
      ?.addEventListener('click', () => loadLevel(levelIndex + 1, { fresh: true, score: state.score }));
    const primary = els.overlay.querySelector('#matchpark-next, #matchpark-again');
    if (!instant) primary?.focus({ preventScroll: true });
    else primary?.focus({ preventScroll: true });
  }

  function finalizeFail({ instant = false } = {}) {
    if (overlayKind) return;
    overlayKind = 'fail';
    ctx.playSfx?.('fail');
    ctx.onFinish?.(state.score, false);
    updateHud();

    els.overlay.innerHTML = `
      <div class="result-overlay mp-result-overlay">
        <div class="result-card mp-result-card mp-result-card--fail" role="dialog" aria-modal="true" aria-labelledby="matchpark-result-title">
          <span class="result-card__icon is-lose">${icon('box', 28)}</span>
          <p class="mp-result-kicker">WAITING BAY OVERFLOW</p>
          <h2 id="matchpark-result-title">等位区塞满了！</h2>
          <p class="result-card__desc">7 个车位都停满了，第 8 辆又没凑成三连。先清掉同色车，再让新车进来——下次留意等位区里每种颜色各有几辆。</p>
          ${resultStats([
            [formatScore(state.score), '本局得分'],
            [`${levelIndex + 1} / ${levelTotal}`, '到达关卡'],
            [String(state.clearedTriples), '本关三连'],
            [String(state.slots.length), '等位车辆'],
          ])}
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="matchpark-retry">重试本关 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="matchpark-restart-run">重新开始整局</button>
            <button class="btn btn--ghost" type="button" id="matchpark-exit">回到游乐场</button>
          </div>
        </div>
      </div>`;
    els.overlay.querySelector('#matchpark-retry')?.addEventListener('click', retryLevel);
    els.overlay.querySelector('#matchpark-restart-run')?.addEventListener('click', () => ctx.restart?.());
    els.overlay.querySelector('#matchpark-exit')?.addEventListener('click', exitToPlayground);
    els.overlay.querySelector('#matchpark-retry')?.focus({ preventScroll: true });
  }

  function handleExit(carId, { instant = false } = {}) {
    if (destroyed || !state || state.phase !== 'playing') return false;
    if (!instant && (paused || busy)) return false;
    const before = state;
    const result = applyMatchParkExit(before, carId);
    if (!result.changed) {
      if (!instant && result.reason === 'blocked') {
        const index = matchParkCellIndex(before, carId);
        shakeCell(index);
        showLane(carId);
        laneTimer = window.setTimeout(() => {
          laneTimer = 0;
          clearLaneClasses();
        }, 1200);
        tipOverride = '这辆车前面被挡住了——先把挡在它前面的车开走。';
        refreshTip();
        ctx.playSfx?.('click');
        ctx.toast?.('前面有车挡着，先把挡路的车开走');
      }
      return false;
    }

    state = result.state;
    clearHintState();
    clearLaneClasses();
    tipOverride = '';
    const car = result.car;
    const cellIndex = matchParkCellIndex(before, carId);
    const nextPhase = state.phase;

    if (instant) {
      renderAll();
      if (nextPhase === 'won') finalizeWin({ instant: true });
      else if (nextPhase === 'failed') finalizeFail({ instant: true });
      return true;
    }

    // 1) 棋盘立刻移除这辆车，旧位置留下一个空位；用幽灵车做驶出动画。
    renderBoard();
    spawnGhost(car, cellIndex);
    spawnPuff(cellIndex);
    spawnCellFloat(cellIndex, `+${MATCHPARK_SCORE.exit}`);
    ctx.playSfx?.('whoosh');

    if (result.cleared) {
      // 2) 先把「三辆同色 + 新到的一辆」画进等位区并做消除动画，稍后再落到最终状态。
      const intermediate = before.slots.concat([{ id: car.id, color: car.color }]);
      paintSlots(intermediate, {
        clearingIds: new Set(result.cleared.ids),
        arrivingId: car.id,
      });
      renderLegend();
      busy = true;
      updateHud();
      refreshTip();
      ctx.playSfx?.(result.combo > 1 ? 'sparkle' : 'chain');
      spawnWaitingFloat(
        result.combo > 1
          ? `连消 ×${result.combo}  +${result.cleared.score}`
          : `三连  +${result.cleared.score}`,
      );
      animTimer = window.setTimeout(() => {
        animTimer = 0;
        busy = false;
        if (destroyed) return;
        renderAll();
        if (state.phase === 'won') finalizeWin();
        else if (state.phase === 'failed') finalizeFail();
      }, 360);
      return true;
    }

    // 3) 没有三连：直接把新到的小车放进等位区。
    paintSlots(state.slots, { arrivingId: car.id });
    renderLegend();
    updateHud();
    refreshTip();

    if (nextPhase === 'failed') {
      busy = true;
      updateHud();
      animTimer = window.setTimeout(() => {
        animTimer = 0;
        busy = false;
        if (!destroyed) finalizeFail();
      }, 640);
    } else if (nextPhase === 'won') {
      busy = true;
      updateHud();
      animTimer = window.setTimeout(() => {
        animTimer = 0;
        busy = false;
        if (!destroyed) finalizeWin();
      }, 400);
    }
    return true;
  }

  function showHint() {
    if (destroyed || state.phase !== 'playing' || paused || busy) return;
    if (matchParkHintsLeft(state) <= 0) {
      ctx.toast?.('本关提示已经用完了');
      return;
    }
    const carId = findMatchParkHint(state);
    if (carId === null) {
      tipOverride = '这个局面已经凑不出清场顺序了——点「重来本关」再试一次吧。';
      refreshTip();
      ctx.playSfx?.('click');
      ctx.toast?.('这个局面走不通了，试试重来本关');
      return;
    }
    const spent = spendMatchParkHint(state);
    if (!spent.spent) return;
    state = spent.state;
    clearHintState();
    hintCarId = carId;
    tipOverride = '发光的小车现在就能走，而且顺着它能清空全场。';
    ctx.playSfx?.('sparkle');
    renderAll();
    hintTimer = window.setTimeout(() => {
      hintTimer = 0;
      if (destroyed || state.phase !== 'playing') return;
      hintCarId = -1;
      tipOverride = '';
      renderBoard();
      refreshTip();
    }, 4200);
  }

  /* --------------------------- 事件绑定 --------------------------- */

  function onBoardClick(event) {
    const button = event.target.closest?.('.mp-car');
    if (!button || !els.board.contains(button)) return;
    if (paused || busy) return;
    const carId = Number(button.dataset.car);
    handleExit(carId);
  }

  function onBoardPointerOver(event) {
    if (event.pointerType === 'touch') return;
    const button = event.target.closest?.('.mp-car');
    if (!button || !els.board.contains(button)) return;
    showLane(Number(button.dataset.car));
  }

  function onBoardPointerOut(event) {
    if (event.pointerType === 'touch') return;
    const button = event.target.closest?.('.mp-car');
    const nextCar = event.relatedTarget?.closest?.('.mp-car') || null;
    if (button && nextCar === button) return;
    if (nextCar && els.board.contains(nextCar)) {
      showLane(Number(nextCar.dataset.car));
      return;
    }
    clearLane();
  }

  function onBoardFocusIn(event) {
    const button = event.target.closest?.('.mp-car');
    if (button && els.board.contains(button)) showLane(Number(button.dataset.car));
  }

  function onBoardFocusOut() {
    clearLane();
  }

  function onBoardKeyDown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const button = event.target.closest?.('.mp-car');
    if (!button) return;
    // 键盘触发时避免空格滚动页面；点击由浏览器合成 click 事件。
    if (event.key === ' ') event.preventDefault();
  }

  function onWindowKeyDown(event) {
    if (destroyed || paused || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;
    const key = String(event.key || '').toLowerCase();
    if (key === 'h') {
      event.preventDefault();
      showHint();
    } else if (key === 'r') {
      event.preventDefault();
      retryLevel();
    }
  }

  els.board.addEventListener('click', onBoardClick);
  els.board.addEventListener('pointerover', onBoardPointerOver);
  els.board.addEventListener('pointerout', onBoardPointerOut);
  els.board.addEventListener('pointerleave', clearLane);
  els.board.addEventListener('focusin', onBoardFocusIn);
  els.board.addEventListener('focusout', onBoardFocusOut);
  els.board.addEventListener('keydown', onBoardKeyDown);
  els.hint.addEventListener('click', showHint);
  els.restartLevel.addEventListener('click', retryLevel);
  window.addEventListener('keydown', onWindowKeyDown);

  loadLevel(0, { fresh: true, score: 0 });

  /* ----------------------------- Handle ----------------------------- */

  function removableCellIndices() {
    return matchParkRemovableIds(state).map((id) => matchParkCellIndex(state, id));
  }

  function debugSnapshot() {
    const removableIds = matchParkRemovableIds(state);
    return {
      game: 'matchpark',
      mode,
      levelIndex,
      level: levelIndex + 1,
      levelTotal,
      score: state.score,
      baseScore: state.baseScore,
      levelScore: state.score - state.baseScore,
      phase: state.phase,
      paused,
      busy,
      overlay: overlayKind,
      hintsLeft: matchParkHintsLeft(state),
      hintsUsed: state.hintsUsed,
      remaining: matchParkCountRemaining(state),
      removed: state.removed.length,
      clearedTriples: state.clearedTriples,
      combo: state.combo,
      bestCombo: state.bestCombo,
      slots: state.slots.map((slot) => ({ ...slot })),
      slotCount: state.slots.length,
      slotCounts: matchParkSlotColorCounts(state),
      colorCounts: [...level.colorCounts],
      remainingByColor: matchParkRemainingColorCounts(state),
      grid: state.grid.map((row) => [...row]),
      cars: state.cars.map((car) => ({ ...car })),
      removable: removableIds.map((id) => matchParkCellIndex(state, id)),
      removableIds,
      hintCarId,
      hintCellIndex: hintCarId >= 0 ? matchParkCellIndex(state, hintCarId) : -1,
      solution: [...level.solution],
      assist: Boolean(level.assist),
      busyLocked: busy,
    };
  }

  function resolveDebugTarget(target) {
    if (target && typeof target === 'object') {
      if (Number.isFinite(target.id)) {
        const car = state.cars.find((item) => item.id === target.id);
        return car && state.grid[car.r][car.c] === car.id ? car : null;
      }
      if (Number.isFinite(target.r) && Number.isFinite(target.c)) {
        const id = state.grid[target.r]?.[target.c];
        return id === undefined || id === -1 ? null : state.cars.find((car) => car.id === id) || null;
      }
      return null;
    }
    const index = Number(target);
    if (!Number.isFinite(index)) return null;
    const r = Math.floor(index / state.size);
    const c = index % state.size;
    if (r >= 0 && r < state.size && c >= 0 && c < state.size) {
      const id = state.grid[r][c];
      if (id !== -1 && id !== undefined) {
        const car = state.cars.find((item) => item.id === id);
        if (car) return car;
      }
    }
    // 也允许直接传车辆 id（当它恰好不是格子序号、或该格为空时）。
    const byId = state.cars.find((car) => car.id === index && state.grid[car.r][car.c] === car.id);
    return byId || null;
  }

  const handle = {
    destroy() {
      destroyed = true;
      clearTimers();
      els.board.removeEventListener('click', onBoardClick);
      els.board.removeEventListener('pointerover', onBoardPointerOver);
      els.board.removeEventListener('pointerout', onBoardPointerOut);
      els.board.removeEventListener('pointerleave', clearLane);
      els.board.removeEventListener('focusin', onBoardFocusIn);
      els.board.removeEventListener('focusout', onBoardFocusOut);
      els.board.removeEventListener('keydown', onBoardKeyDown);
      els.hint.removeEventListener('click', showHint);
      els.restartLevel.removeEventListener('click', retryLevel);
      window.removeEventListener('keydown', onWindowKeyDown);
    },
    pause() {
      paused = true;
      updateHud();
    },
    resume() {
      paused = false;
      updateHud();
    },
  };

  if (import.meta.env?.DEV || window.__arcadeQaDebug) {
    handle.debug = () => debugSnapshot();

    // 传格子序号（r * 6 + c，与 data-index 一致）；也接受 { r, c } / { id } / 车辆 id。
    handle.debugExit = (index) => {
      const car = resolveDebugTarget(index);
      if (!car) return false;
      return handleExit(car.id, { instant: true });
    };

    // 从当前局面直接解到清场；若当前局面已无解（或已失败），重开本关再解。
    handle.debugSolve = () => {
      if (destroyed) return false;
      if (state.phase === 'won') return true;
      if (state.phase === 'failed') {
        loadLevel(levelIndex, { fresh: false, score: state.baseScore });
      }
      let solved = solveMatchPark(state);
      if (!solved.solved || !solved.order.length) {
        loadLevel(levelIndex, { fresh: false, score: state.baseScore });
        solved = solveMatchPark(state);
      }
      if (!solved.solved || !solved.order.length) return false;
      clearHintState();
      for (const id of solved.order) {
        if (state.phase !== 'playing') break;
        const ok = handleExit(id, { instant: true });
        if (!ok) return false;
      }
      return state.phase === 'won';
    };

    handle.debugClearAll = () => handle.debugSolve();

    handle.debugHint = () => {
      showHint();
      return {
        hintCarId,
        hintCellIndex: hintCarId >= 0 ? matchParkCellIndex(state, hintCarId) : -1,
        hintsLeft: matchParkHintsLeft(state),
      };
    };

    handle.debugNext = () => {
      if (state.phase !== 'won') return false;
      loadLevel(levelIndex + 1, { fresh: true, score: state.score });
      return true;
    };
  }

  return handle;
}
