import { icon } from '../lib/icons.js';
import { formatScore, prefersReducedMotion } from '../lib/utils.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { getItem, setItem } from '../lib/storage.js';
import {
  cloneWaterSortState,
  createWaterSortLevel,
  findWaterSortHint,
  isWaterSortSolved,
  pourWaterSort,
  waterSortBreakIce,
  waterSortRevealFog,
  waterSortScore,
  waterSortStars,
} from '../logic/watersort.js';

const LEVEL_TOTAL = 999;
const HINTS_PER_LEVEL = 3;
const STARS_KEY = 'arcade-watersort-stars';

function loadStars() {
  try {
    const parsed = JSON.parse(getItem(STARS_KEY) || '{}');
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  } catch {
    // Ignore a damaged value and start a fresh star book.
  }
  return {};
}

function saveStars(map) {
  try {
    setItem(STARS_KEY, JSON.stringify(map));
  } catch {
    // Storage is optional.
  }
}

// 8 组液体色：base 是主色，light / deep 用来在圆柱形玻璃管里做出两侧暗、中间亮的体积感。
const LIQUID_COLORS = [
  { name: '珊瑚红', base: '#ee7a5c', light: '#ffb9a1', deep: '#c04a2f', glow: 'rgba(238, 122, 92, 0.6)' },
  { name: '蜜糖黄', base: '#f2c14a', light: '#ffe39a', deep: '#c48a16', glow: 'rgba(242, 193, 74, 0.6)' },
  { name: '青提绿', base: '#76c08d', light: '#b6e8c2', deep: '#3f8b5b', glow: 'rgba(118, 192, 141, 0.6)' },
  { name: '海盐蓝', base: '#5ea6e6', light: '#a8d8ff', deep: '#2f6fb7', glow: 'rgba(94, 166, 230, 0.6)' },
  { name: '葡萄紫', base: '#a687e4', light: '#d6c0ff', deep: '#6d4fb9', glow: 'rgba(166, 135, 228, 0.6)' },
  { name: '湖水青', base: '#42bbb2', light: '#93e8e0', deep: '#1f817b', glow: 'rgba(66, 187, 178, 0.6)' },
  { name: '樱花粉', base: '#ee93bb', light: '#ffc7de', deep: '#c05a88', glow: 'rgba(238, 147, 187, 0.6)' },
  { name: '焦糖棕', base: '#d5ad70', light: '#f3d7a7', deep: '#9f743c', glow: 'rgba(213, 173, 112, 0.6)' },
];

// 液体区域在玻璃管里的位置（百分比）——必须与 src/styles/watersort-v2.css 里的
// .ws-tube__liquid 的 bottom / height 保持一致。
const LIQUID_BOTTOM = 5;
const LIQUID_HEIGHT = 84;
const POUR_BASE_MS = 680;
const HINT_TEXT = '点一根试管选中，再点另一根倒水。只能倒进空管或顶部同色的试管；每次倒出顶部连续的同色液体，液面会一起升起。';
const DROPLET_SVG = `<svg class="ws-drop" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 2.6c3.2 4.2 6.4 7.8 6.4 11.6a6.4 6.4 0 0 1-12.8 0C5.6 10.4 8.8 6.8 12 2.6Z" fill="currentColor"/><path d="M9.2 13.7c.3 1.8 1.5 3 3.2 3.3" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.5" stroke-linecap="round"/></svg>`;

function specialHintText(level) {
  const frozen = Array.isArray(level.frozen) ? level.frozen.length : 0;
  const fog = Array.isArray(level.fog) ? level.fog.length : 0;
  if (!frozen && !fog) return HINT_TEXT;
  const parts = [];
  if (frozen) parts.push(`${frozen} 根冰封管`);
  if (fog) parts.push(`${fog} 根迷雾管`);
  return `本盘有 ${parts.join('、')}：先点一下对应试管破冰 / 揭晓颜色，再正常倒水。${HINT_TEXT}`;
}

function starTotal(map) {
  return Object.values(map || {}).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

function template() {
  return `
    <div class="watersort-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap watersort-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="watersort-score">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="watersort-level">1</strong> / ${LEVEL_TOTAL}</span>
                <span class="hud-pill">${icon('undo', 15)} 步数 <strong id="watersort-moves">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} 用时 <strong id="watersort-time">00:00</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="watersort-status" id="watersort-status" role="status">点一根试管，再点要倒进的试管</span>
            </div>
            <div class="watersort-board-wrap">
              <div class="ws-scene-head">
                <span class="ws-scene-brand">${DROPLET_SVG}<span>水排序实验台</span><small>WATER LAB</small></span>
                <span class="ws-scene-mode" id="watersort-mode-chip">轻松 · 5 色 · 7 管</span>
              </div>
              <svg class="ws-leaf" viewBox="0 0 170 170" aria-hidden="true">
                <g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".55">
                  <path d="M163 8C126 28 102 58 90 100"/>
                  <path d="M120 40C104 26 88 25 74 34"/>
                </g>
                <g fill="currentColor" opacity=".5">
                  <path d="M128 30c-16-13-33-12-45 2 15 12 32 12 45-2Z"/>
                  <path d="M110 53c-18-6-33 0-41 17 17 6 33 0 41-17Z"/>
                  <path d="M95 82c-16 0-28 8-33 25 17 0 29-9 33-25Z"/>
                  <path d="M120 40c10-16 27-21 44-13-10 17-27 21-44 13Z"/>
                  <path d="M106 67c14-12 31-13 43-2-12 12-29 14-43 2Z"/>
                  <path d="M94 96c14-8 29-4 39 8-14 8-29 6-39-8Z"/>
                </g>
              </svg>
              <div class="watersort-board" id="watersort-board" role="group" aria-label="水排序花园玻璃试管区"></div>
            </div>
            <div id="watersort-overlay"></div>
            <div class="watersort-actions">
              <button class="btn btn--ghost btn--small" id="watersort-hint" type="button">${icon('sparkles', 15)} 提示 <span id="watersort-hints-left"></span></button>
              <button class="btn btn--ghost btn--small" id="watersort-undo" type="button">${icon('undo', 15)} 撤销</button>
              <button class="btn btn--ghost btn--small" id="watersort-restart" type="button">${icon('restart', 15)} 重开本盘</button>
              <p id="watersort-hint-text">${HINT_TEXT}</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="watersort-goal">
              <div><strong id="watersort-colors">5</strong><span>颜色</span></div>
              <div><strong id="watersort-tubes">7</strong><span>试管</span></div>
              <div><strong id="watersort-par">0</strong><span>参考步数</span></div>
              <div><strong id="watersort-stars-total">0</strong><span>星星</span></div>
            </div>
            <div class="ws-palette" id="watersort-palette" role="img" aria-label="本盘液体颜色"></div>
            <p class="panel__text">每根试管装满 4 格同色液体就完成。把所有颜色各自归位，整盘就清空了。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="watersort-steps">
              <li><span>01</span><p>点一根有液体的试管，它会轻轻浮起；再点另一根试管，把顶部的液体倒过去。</p></li>
              <li><span>02</span><p>只能倒进空管，或顶部颜色相同的试管；一次会倒出顶部连续的同色液体，直到源管空、目标管满或颜色不同。</p></li>
              <li><span>03</span><p>每根试管装满 4 格同色液体就完成；所有颜色归位即过关。</p></li>
              <li><span>04</span><p>提示会指出一步可行走法；每关 3 次，提示会扣分。撤销会回退上一步。</p></li>
              <li><span>05</span><p>第 5 关起出现冰封管 / 迷雾管：先点一下破冰或揭晓颜色，再正常倒水；步数不超过参考步数得 3 星，1.5 倍内 2 星。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先想办法把顶部同色的液体凑到一起，再把空管留给需要腾挪的颜色。不要急着把每根管都填满。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

// ---------- 液体 / 试管 DOM ----------

function liquidColor(colorIndex) {
  const numeric = Number(colorIndex);
  const index = Number.isFinite(numeric) ? Math.abs(Math.trunc(numeric)) : 0;
  return LIQUID_COLORS[index % LIQUID_COLORS.length];
}

function liquidStyle(colorIndex) {
  const color = liquidColor(colorIndex);
  return `--liquid:${color.base};--liquid-light:${color.light};--liquid-deep:${color.deep};--liquid-glow:${color.glow};`;
}

// 把「底 -> 顶」的颜色数组按连续同色切段；每段是一条连续液层，而不是一格一格的方块。
function tubeBands(tube) {
  const bands = [];
  let cursor = 0;
  while (cursor < tube.length) {
    let end = cursor + 1;
    while (end < tube.length && tube[end] === tube[cursor]) end += 1;
    bands.push({ color: tube[cursor], start: cursor, count: end - cursor });
    cursor = end;
  }
  return bands;
}

// 液体里的小气泡：位置按试管序号做确定性分布，重绘时不会乱跳。
function bubblesMarkup(index, ratio) {
  if (ratio <= 0.02) return '';
  const span = Math.max(6, ratio * 100 - 16);
  const spots = [
    { left: 24 + ((index * 17) % 22), bottom: 6 + (((index * 13) % 22) / 100) * span, size: 3.4 },
    { left: 56 + ((index * 11) % 18), bottom: 6 + (((index * 29 + 30) % 60) / 100) * span, size: 2.6 },
    { left: 40 + ((index * 7) % 16), bottom: 6 + (((index * 41 + 55) % 50) / 100) * span, size: 2.2 },
  ];
  return `<span class="ws-bubbles">${spots
    .map(
      (spot, i) =>
        `<i style="left:${spot.left.toFixed(1)}%;bottom:${spot.bottom.toFixed(1)}%;width:${spot.size}px;height:${spot.size}px;animation-delay:${(i * 1.3 + index * 0.4).toFixed(1)}s"></i>`,
    )
    .join('')}</span>`;
}

// 液面上方玻璃内壁的冷凝小水珠。
function dewMarkup(index, ratio) {
  if (ratio <= 0.02 || ratio >= 0.98) return '';
  const topStart = 12;
  const topEnd = Math.max(18, 10 + (1 - ratio) * 70);
  const drops = [
    { left: 20 + ((index * 13) % 12), top: topStart + (topEnd - topStart) * 0.2, size: 3.2 },
    { left: 64 + ((index * 17) % 14), top: topStart + (topEnd - topStart) * 0.55, size: 2.4 },
    { left: 34 + ((index * 23) % 16), top: topStart + (topEnd - topStart) * 0.82, size: 2.8 },
  ];
  return `<span class="ws-dew">${drops
    .map(
      (drop) =>
        `<i style="left:${drop.left.toFixed(1)}%;top:${drop.top.toFixed(1)}%;width:${drop.size}px;height:${drop.size}px"></i>`,
    )
    .join('')}</span>`;
}

// 试管内部的玻璃 + 连续液柱。fillRatio 可覆盖显示液面（倒水动画里用来把目标管
// 先裁在旧液面，再升到新液面）。
function tubeArtMarkup(tube, capacity, options = {}) {
  const cap = Math.max(1, Number(capacity) || 4);
  const filled = tube.length;
  const ratio =
    options.fillRatio != null ? Math.max(0, Math.min(1, Number(options.fillRatio) || 0)) : filled / cap;
  const index = options.index ?? 0;
  const bands = tubeBands(tube);
  const bandHtml = bands
    .map(
      (band, i) =>
        `<span class="ws-band${i === bands.length - 1 ? ' is-top' : ''}" style="--start:${band.start};--count:${band.count};--cap:${cap};${liquidStyle(band.color)}"></span>`,
    )
    .join('');
  const surfaceBottom = LIQUID_BOTTOM + ratio * LIQUID_HEIGHT;
  const clipTop = (1 - ratio) * 100;
  const hasSurface = filled > 0 || options.fillRatio != null;
  return `
    <span class="ws-tube" aria-hidden="true">
      <span class="ws-tube__glass">
        <span class="ws-tube__liquid" style="--clip-top:${clipTop.toFixed(2)}%">${bandHtml}${filled > 0 ? bubblesMarkup(index, ratio) : ''}</span>
        ${hasSurface ? `<span class="ws-tube__surface" style="bottom:${surfaceBottom.toFixed(2)}%;opacity:${ratio > 0.001 ? 1 : 0}"></span>` : ''}
        ${filled > 0 ? dewMarkup(index, ratio) : ''}
        <span class="ws-tube__glare"></span>
      </span>
      <span class="ws-tube__rim"></span>
    </span>
  `;
}

function tubeLabel(tube, index) {
  if (!tube.length) return `第 ${index + 1} 根试管，空管`;
  return `第 ${index + 1} 根试管，${tube.length} 格液体，顶部是${liquidColor(tube[tube.length - 1]).name}`;
}

function tubeMarkup(tube, index, capacity, options = {}) {
  const isSelected = index === options.selected;
  const isHint = index === options.hintTarget;
  const isFrozen = Boolean(options.frozen);
  const isFoggy = Boolean(options.fog);
  const topColor = tube.length ? tube[tube.length - 1] : null;
  const color = topColor != null ? liquidColor(topColor) : null;
  const style = color ? `--top-glow:${color.glow};--top-color:${color.base};` : '';
  const tag = isFoggy ? '迷雾' : isFrozen ? '冰封' : isSelected ? '已选' : isHint ? '倒这里' : '';
  const specialNote = isFoggy ? '，被迷雾遮住，点一下先揭晓' : isFrozen ? '，被冰封住，点一下先破冰' : '';
  const baseLabel = isFoggy ? `第 ${index + 1} 根试管` : tubeLabel(tube, index);
  const label = `${baseLabel}${specialNote}${isSelected ? '，已选中' : ''}${isHint ? '，提示目标' : ''}`;
  return `
    <div class="watersort-tube-wrap" data-tube-wrap="${index}">
      <button
        class="watersort-tube${isSelected ? ' is-selected' : ''}${isHint ? ' is-hint-target' : ''}${tube.length === 0 ? ' is-empty' : ''}${isFrozen ? ' is-frozen' : ''}${isFoggy ? ' is-foggy' : ''}"
        type="button"
        data-tube="${index}"
        data-fill="${tube.length}"
        data-top="${topColor ?? ''}"
        aria-label="${label}"
        aria-pressed="${isSelected}"
        ${tag ? `data-tag="${tag}"` : ''}
        style="${style}"
      >
        ${tubeArtMarkup(tube, capacity, { index })}
        ${isFrozen ? `<span class="ws-tube__ice" aria-hidden="true">${icon('snowflake', 16)}<b>冰封</b></span>` : ''}
        ${isFoggy ? `<span class="ws-tube__fog" aria-hidden="true"><b>?</b><i>迷雾</i></span>` : ''}
      </button>
      <span class="watersort-tube-index" aria-hidden="true">${index + 1}</span>
    </div>
  `;
}

export function mountWaterSort(root, ctx) {
  let levelIndex = 0;
  let level = createWaterSortLevel(ctx.mode, levelIndex, Math.random);
  let initialLevel = level;
  let state = cloneWaterSortState(level);
  let selected = -1;
  let hintTarget = -1;
  let hintsLeft = HINTS_PER_LEVEL;
  let levelMoves = 0;
  let elapsed = 0;
  let score = 0;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let timerId = 0;
  let busy = false;
  let pourRun = 0;
  let activeAnimations = [];
  let settleTimer = 0;
  let sfxTimer = 0;
  let starBook = loadStars();
  const history = [];

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#watersort-board'),
    overlay: root.querySelector('#watersort-overlay'),
    score: root.querySelector('#watersort-score'),
    level: root.querySelector('#watersort-level'),
    moves: root.querySelector('#watersort-moves'),
    time: root.querySelector('#watersort-time'),
    status: root.querySelector('#watersort-status'),
    hint: root.querySelector('#watersort-hint'),
    hintsLeft: root.querySelector('#watersort-hints-left'),
    undo: root.querySelector('#watersort-undo'),
    restart: root.querySelector('#watersort-restart'),
    hintText: root.querySelector('#watersort-hint-text'),
    colors: root.querySelector('#watersort-colors'),
    tubes: root.querySelector('#watersort-tubes'),
    par: root.querySelector('#watersort-par'),
    starsTotal: root.querySelector('#watersort-stars-total'),
    modeChip: root.querySelector('#watersort-mode-chip'),
    palette: root.querySelector('#watersort-palette'),
  };

  function renderPalette() {
    if (!els.palette) return;
    const key = String(state.colors);
    if (els.palette.dataset.colors === key) return;
    els.palette.dataset.colors = key;
    const swatches = [];
    for (let i = 0; i < state.colors; i += 1) {
      const color = liquidColor(i);
      swatches.push(
        `<i style="--liquid:${color.base};--liquid-light:${color.light};--liquid-deep:${color.deep}" title="${color.name}"></i>`,
      );
    }
    els.palette.innerHTML = swatches.join('');
    els.palette.setAttribute(
      'aria-label',
      `本盘液体颜色：${Array.from({ length: state.colors }, (_, i) => liquidColor(i).name).join('、')}`,
    );
  }

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.level.textContent = levelIndex + 1;
    els.moves.textContent = String(levelMoves);
    els.time.textContent = formatTime(elapsed);
    els.hintsLeft.textContent = String(hintsLeft);
    els.hint.disabled = hintsLeft <= 0 || phase !== 'playing' || busy;
    els.undo.disabled = history.length === 0 || phase !== 'playing' || busy;
    els.restart.disabled = busy || paused || destroyed;
    els.colors.textContent = String(state.colors);
    els.tubes.textContent = String(state.tubes.length);
    els.par.textContent = String(level.par ?? 0);
    if (els.starsTotal) els.starsTotal.textContent = String(starTotal(starBook));
    if (els.modeChip) {
      els.modeChip.textContent = `${ctx.mode === 'standard' ? '挑战' : '轻松'} · ${state.colors} 色 · ${state.tubes.length} 管`;
    }
    els.status.textContent = paused
      ? '已暂停'
      : busy
        ? '正在倒水…'
        : phase === 'level-clear'
          ? '这一盘归位了'
          : selected >= 0
            ? `已选第 ${selected + 1} 管 · 再点目标试管`
            : '点一根试管，再点要倒进的试管';
    els.board.setAttribute('aria-busy', busy ? 'true' : 'false');
    renderPalette();
  }

  function renderBoard() {
    const total = state.tubes.length;
    // 7 管排 4+3，9 管排 5+4：两排木架，像一张实验室试管架。
    const cols = Math.max(1, Math.ceil(total / 2));
    const rows = [];
    for (let start = 0; start < total; start += cols) {
      const indices = [];
      for (let i = start; i < Math.min(total, start + cols); i += 1) indices.push(i);
      rows.push(indices);
    }
    const active = document.activeElement;
    const focusedIndex = active && els.board.contains(active) ? Number(active.dataset?.tube) : -1;
    els.board.style.setProperty('--cols', String(cols));
    els.board.innerHTML = rows
      .map(
        (indices) =>
          `<div class="ws-row" style="--row-count:${indices.length}">${indices
            .map((i) =>
              tubeMarkup(state.tubes[i], i, state.capacity || 4, {
                selected,
                hintTarget,
                frozen: Array.isArray(state.frozen) && state.frozen.includes(i),
                fog: Array.isArray(state.fog) && state.fog.includes(i),
              }),
            )
            .join('')}</div>`,
      )
      .join('');
    if (Number.isInteger(focusedIndex) && focusedIndex >= 0) {
      els.board.querySelector(`[data-tube="${focusedIndex}"]`)?.focus({ preventScroll: true });
    }
  }

  // ---------- 倒水动画（Web Animations API） ----------
  // 状态在点击时就已经落定（debug() / QA 立刻看到新盘面），这里只负责把这次倒水
  // 「演」出来：源管浮起 → 移到目标上方并倾斜 → 液柱落下、目标液面升起 → 归位。
  // 动画期间 busy=true，点击被忽略；动画结束后重绘整个盘面收口。

  function stopPour() {
    pourRun += 1;
    for (const animation of activeAnimations) {
      try {
        animation.cancel();
      } catch {
        // Animation already finished or the node was removed.
      }
    }
    activeAnimations = [];
    if (settleTimer) {
      window.clearTimeout(settleTimer);
      settleTimer = 0;
    }
    if (sfxTimer) {
      window.clearTimeout(sfxTimer);
      sfxTimer = 0;
    }
    els.board.querySelectorAll('.ws-stream, .ws-splash').forEach((node) => node.remove());
    els.board.querySelectorAll('.is-animating').forEach((node) => node.classList.remove('is-animating'));
    busy = false;
  }

  // 调试 / 暂停等场景：立刻结束当前动画并按已落定的 state 重绘。
  function settlePourNow() {
    if (!busy) return;
    stopPour();
    renderBoard();
    updateHud();
    if (phase === 'playing' && isWaterSortSolved(state)) finishLevel();
  }

  function runPourAnimation({ from, to, color, previousState, solvedNow }) {
    const board = els.board;
    const srcBtn = board.querySelector(`[data-tube="${from}"]`);
    const tgtBtn = board.querySelector(`[data-tube="${to}"]`);
    const canAnimate =
      srcBtn &&
      tgtBtn &&
      typeof srcBtn.animate === 'function' &&
      typeof board.getBoundingClientRect === 'function';
    if (!canAnimate) {
      busy = false;
      renderBoard();
      updateHud();
      if (solvedNow) finishLevel();
      return;
    }

    const run = ++pourRun;
    const speed = Math.max(1, getQaGameSpeed());
    const T = Math.max(70, Math.round(POUR_BASE_MS / speed));
    const tTilt = T * 0.46;
    const tPourEnd = T * 0.8;
    const pourDur = tPourEnd - tTilt;
    const cap = state.capacity || 4;
    const oldSrcFill = previousState.tubes[from].length / cap;
    const newSrcFill = state.tubes[from].length / cap;
    const oldTgtFill = previousState.tubes[to].length / cap;
    const newTgtFill = state.tubes[to].length / cap;

    // 源管被选中时是浮起的：先去掉选中态和过渡，按「落位」后的盒子测量几何。
    const wasSelected = srcBtn.classList.contains('is-selected');
    srcBtn.classList.remove('is-selected', 'is-hint-target');
    srcBtn.classList.add('is-animating');
    srcBtn.removeAttribute('data-tag');
    srcBtn.setAttribute('aria-pressed', 'false');

    // 目标管：先换上倒完后的液层，但把液面裁在倒之前的高度，动画里再升上去。
    tgtBtn.classList.remove('is-selected', 'is-hint-target');
    tgtBtn.classList.add('is-animating');
    tgtBtn.removeAttribute('data-tag');
    tgtBtn.setAttribute('aria-pressed', 'false');
    tgtBtn.classList.toggle('is-empty', state.tubes[to].length === 0);
    tgtBtn.innerHTML = tubeArtMarkup(state.tubes[to], cap, { index: to, fillRatio: oldTgtFill });
    tgtBtn.dataset.fill = String(state.tubes[to].length);
    tgtBtn.dataset.top = String(state.tubes[to][state.tubes[to].length - 1] ?? '');
    tgtBtn.setAttribute('aria-label', tubeLabel(state.tubes[to], to));

    srcBtn.dataset.fill = String(state.tubes[from].length);
    srcBtn.dataset.top = String(state.tubes[from][state.tubes[from].length - 1] ?? '');
    srcBtn.classList.toggle('is-empty', state.tubes[from].length === 0);
    srcBtn.setAttribute('aria-label', tubeLabel(state.tubes[from], from));

    // 让样式先落定，再量尺寸（选中态的 translateY 已经被移除）。
    void srcBtn.offsetWidth;

    const boardRect = board.getBoundingClientRect();
    const srcRect = srcBtn.getBoundingClientRect();
    const tgtRect = tgtBtn.getBoundingClientRect();
    const w = srcRect.width;
    const h = srcRect.height;
    const srcCx = srcRect.left - boardRect.left + w / 2;
    const srcCy = srcRect.top - boardRect.top + h / 2;
    const tgtCx = tgtRect.left - boardRect.left + w / 2;
    const dir = tgtCx >= srcCx ? 1 : -1;
    const angle = dir * 62;
    const rad = (62 * Math.PI) / 180;
    const mouthX = tgtCx - dir * Math.min(4, w * 0.06);
    const mouthY = tgtRect.top - boardRect.top - Math.max(18, h * 0.1);
    const tx = mouthX - srcCx - dir * (h / 2) * Math.sin(rad);
    const ty = mouthY - srcCy + (h / 2) * Math.cos(rad);
    const hoverLift = Math.max(8, h * 0.05);
    const startY = wasSelected ? -14 : 0;

    const srcLiquid = srcBtn.querySelector('.ws-tube__liquid');
    const srcSurface = srcBtn.querySelector('.ws-tube__surface');
    const tgtLiquid = tgtBtn.querySelector('.ws-tube__liquid');
    const tgtSurface = tgtBtn.querySelector('.ws-tube__surface');
    const bottomFor = (ratio) => `${(LIQUID_BOTTOM + ratio * LIQUID_HEIGHT).toFixed(2)}%`;
    const clipFor = (ratio) => `inset(${((1 - ratio) * 100).toFixed(2)}% 0 0 0)`;
    const surfaceTopFor = (ratio) =>
      tgtRect.top - boardRect.top + (1 - (LIQUID_BOTTOM + ratio * LIQUID_HEIGHT) / 100) * h;

    const animations = [];

    animations.push(
      srcBtn.animate(
        [
          { transform: `translate(0px, ${startY}px) rotate(0deg)`, offset: 0, easing: 'cubic-bezier(.3,.6,.3,1)' },
          {
            transform: `translate(${tx}px, ${ty - hoverLift}px) rotate(0deg)`,
            offset: 0.3,
            easing: 'cubic-bezier(.45,0,.25,1)',
          },
          { transform: `translate(${tx}px, ${ty}px) rotate(${angle}deg)`, offset: 0.46, easing: 'linear' },
          {
            transform: `translate(${tx}px, ${ty}px) rotate(${angle}deg)`,
            offset: 0.8,
            easing: 'cubic-bezier(.35,0,.25,1)',
          },
          { transform: 'translate(0px, 0px) rotate(0deg)', offset: 1 },
        ],
        { duration: T, fill: 'both' },
      ),
    );

    const flowTiming = { duration: pourDur, delay: tTilt, fill: 'both', easing: 'cubic-bezier(.35,.1,.3,1)' };
    if (srcLiquid) {
      animations.push(
        srcLiquid.animate([{ clipPath: clipFor(oldSrcFill) }, { clipPath: clipFor(newSrcFill) }], flowTiming),
      );
    }
    if (tgtLiquid) {
      animations.push(
        tgtLiquid.animate([{ clipPath: clipFor(oldTgtFill) }, { clipPath: clipFor(newTgtFill) }], flowTiming),
      );
    }
    if (srcSurface) {
      animations.push(
        srcSurface.animate(
          [
            { bottom: bottomFor(oldSrcFill), opacity: 1, offset: 0 },
            { bottom: bottomFor(oldSrcFill - (oldSrcFill - newSrcFill) * 0.75), opacity: 1, offset: 0.75 },
            { bottom: bottomFor(newSrcFill), opacity: newSrcFill <= 0.001 ? 0 : 1, offset: 1 },
          ],
          flowTiming,
        ),
      );
    }
    if (tgtSurface) {
      animations.push(
        tgtSurface.animate(
          [
            { bottom: bottomFor(oldTgtFill), opacity: oldTgtFill <= 0.001 ? 0 : 1, offset: 0 },
            { bottom: bottomFor(oldTgtFill + (newTgtFill - oldTgtFill) * 0.25), opacity: 1, offset: 0.25 },
            { bottom: bottomFor(newTgtFill), opacity: 1, offset: 1 },
          ],
          flowTiming,
        ),
      );
    }

    // 液柱：从倾斜后的管口落到目标液面；目标液面升起时液柱同步缩短。
    const streamWidth = Math.max(5, Math.min(10, w * 0.16));
    const streamHeightStart = Math.max(10, surfaceTopFor(oldTgtFill) - mouthY);
    const streamHeightEnd = Math.max(10, surfaceTopFor(newTgtFill) - mouthY);
    const streamColor = liquidColor(color);
    const stream = document.createElement('span');
    stream.className = 'ws-stream';
    stream.setAttribute('aria-hidden', 'true');
    stream.style.cssText = `left:${(mouthX - streamWidth / 2).toFixed(1)}px;top:${mouthY.toFixed(1)}px;width:${streamWidth.toFixed(1)}px;height:${streamHeightStart.toFixed(1)}px;--liquid:${streamColor.base};--liquid-light:${streamColor.light};--liquid-deep:${streamColor.deep};--liquid-glow:${streamColor.glow};`;
    board.appendChild(stream);
    animations.push(
      stream.animate(
        [
          {
            transform: 'scaleY(.06)',
            opacity: 0,
            height: `${streamHeightStart.toFixed(1)}px`,
            offset: 0,
            easing: 'cubic-bezier(.3,.7,.3,1)',
          },
          { transform: 'scaleY(1)', opacity: 1, height: `${streamHeightStart.toFixed(1)}px`, offset: 0.14 },
          { transform: 'scaleY(1)', opacity: 1, height: `${streamHeightEnd.toFixed(1)}px`, offset: 0.9 },
          { transform: 'scaleY(.4)', opacity: 0, height: `${streamHeightEnd.toFixed(1)}px`, offset: 1 },
        ],
        { duration: pourDur + 40, delay: tTilt, fill: 'both' },
      ),
    );

    // 落点涟漪：跟着液面一起上升。
    const splash = document.createElement('span');
    splash.className = 'ws-splash';
    splash.setAttribute('aria-hidden', 'true');
    splash.style.cssText = `left:${(tgtCx - 14).toFixed(1)}px;top:${(surfaceTopFor(oldTgtFill) - 7).toFixed(1)}px;`;
    splash.innerHTML = '<i></i><i></i>';
    board.appendChild(splash);
    animations.push(
      splash.animate(
        [
          { top: `${(surfaceTopFor(oldTgtFill) - 7).toFixed(1)}px` },
          { top: `${(surfaceTopFor(newTgtFill) - 7).toFixed(1)}px` },
        ],
        { duration: pourDur, delay: tTilt, fill: 'both', easing: 'cubic-bezier(.35,.1,.3,1)' },
      ),
    );
    [...splash.children].forEach((ring, ringIndex) => {
      animations.push(
        ring.animate(
          [
            { transform: 'scale(.35)', opacity: 0.8 },
            { transform: 'scale(1.45)', opacity: 0 },
          ],
          {
            duration: Math.max(110, pourDur * 0.45),
            delay: tTilt + ringIndex * 55,
            iterations: 2,
            easing: 'ease-out',
          },
        ),
      );
    });

    activeAnimations = animations;
    ctx.playSfx?.('whoosh');
    sfxTimer = window.setTimeout(() => {
      sfxTimer = 0;
      if (!destroyed && run === pourRun) ctx.playSfx?.('pop');
    }, Math.max(30, tTilt));

    let settled = false;
    const finish = () => {
      if (settled || destroyed || run !== pourRun) return;
      settled = true;
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
      for (const animation of activeAnimations) {
        try {
          animation.cancel();
        } catch {
          // Already finished.
        }
      }
      activeAnimations = [];
      busy = false;
      stream.remove();
      splash.remove();
      renderBoard();
      updateHud();
      if (solvedNow && phase === 'playing') finishLevel();
    };
    settleTimer = window.setTimeout(finish, T + 90);
    Promise.all(activeAnimations.map((animation) => animation.finished.catch(() => null))).then(() => {
      if (!destroyed && run === pourRun) finish();
    });
  }

  function selectTube(index, options = {}) {
    if (paused || phase !== 'playing' || busy) return;
    if (state.fog?.includes(index)) {
      const next = waterSortRevealFog(state, index);
      if (next) {
        state = next;
        selected = -1;
        hintTarget = -1;
        ctx.playSfx?.('sparkle');
        const top = state.tubes[index][state.tubes[index].length - 1];
        els.hintText.textContent = `第 ${index + 1} 管的迷雾散开了：顶部是${liquidColor(top).name}。再点一下选中，或点别的管倒水。`;
        renderBoard();
        updateHud();
        return;
      }
    }
    if (state.frozen?.includes(index)) {
      const next = waterSortBreakIce(state, index);
      if (next) {
        state = next;
        selected = -1;
        hintTarget = -1;
        ctx.playSfx?.('hit');
        els.hintText.textContent = `第 ${index + 1} 管的冰层碎了，现在可以倒水了。`;
        renderBoard();
        updateHud();
        return;
      }
    }
    if (selected < 0) {
      if (!state.tubes[index].length) return;
      selected = index;
      hintTarget = -1;
      ctx.playSfx?.('select');
      renderBoard();
      updateHud();
      return;
    }
    if (selected === index) {
      selected = -1;
      hintTarget = -1;
      ctx.playSfx?.('click');
      renderBoard();
      updateHud();
      return;
    }
    const from = selected;
    const to = index;
    const result = pourWaterSort(state, from, to);
    if (!result.changed) {
      ctx.playSfx?.('click');
      // If the target is a non-empty tube, switch selection to it; this makes
      // correcting an aim feel natural rather than requiring two clicks.
      if (state.tubes[index].length) {
        selected = index;
        hintTarget = -1;
        renderBoard();
        updateHud();
      }
      return;
    }
    const previousState = state;
    history.push({
      state: cloneWaterSortState(previousState),
      selected,
      levelMoves,
      hintsLeft,
    });
    state = result.state;
    levelMoves += 1;
    selected = -1;
    hintTarget = -1;
    const solvedNow = isWaterSortSolved(state);
    const instant = Boolean(options.instant) || prefersReducedMotion();
    if (instant) {
      ctx.playSfx?.('pop');
      renderBoard();
      updateHud();
      if (solvedNow) finishLevel();
      return;
    }
    busy = true;
    updateHud();
    runPourAnimation({
      from,
      to,
      color: previousState.tubes[from][previousState.tubes[from].length - 1],
      previousState,
      solvedNow,
    });
  }

  function undo() {
    if (paused || phase !== 'playing' || !history.length || busy) return;
    const previous = history.pop();
    state = previous.state;
    selected = previous.selected;
    hintTarget = -1;
    levelMoves = previous.levelMoves;
    hintsLeft = previous.hintsLeft;
    ctx.playSfx?.('click');
    renderBoard();
    updateHud();
  }

  function hint() {
    if (paused || phase !== 'playing' || hintsLeft <= 0 || busy) return;
    const move = findWaterSortHint(state);
    if (!move) {
      els.hintText.textContent = '这盘可能走进死局了：撤销几步，或点「重开本盘」。';
      return;
    }
    hintsLeft -= 1;
    selected = move.from;
    hintTarget = move.to;
    ctx.playSfx('sparkle');
    if (state.frozen?.includes(move.from)) {
      els.hintText.textContent = `提示：先点一下第 ${move.from + 1} 管破冰，再倒进发光的第 ${move.to + 1} 管。`;
    } else if (state.fog?.includes(move.from)) {
      els.hintText.textContent = `提示：先点一下第 ${move.from + 1} 管揭晓迷雾，再倒进发光的第 ${move.to + 1} 管。`;
    } else {
      els.hintText.textContent = `提示：把第 ${move.from + 1} 管倒进发光的第 ${move.to + 1} 管。`;
    }
    renderBoard();
    updateHud();
  }

  function finishLevel() {
    if (phase !== 'playing') return;
    const finalLevel = levelIndex >= LEVEL_TOTAL - 1;
    const stars = waterSortStars(levelMoves, level.par);
    const starKey = `${ctx.mode}:${levelIndex}`;
    const previousStars = Number(starBook[starKey]) || 0;
    const bestStars = Math.max(previousStars, stars);
    if (bestStars !== previousStars) {
      starBook = { ...starBook, [starKey]: bestStars };
      saveStars(starBook);
    }
    const hintPenalty = (HINTS_PER_LEVEL - hintsLeft) * 60;
    const levelScore = Math.max(
      100,
      waterSortScore({ seconds: elapsed, moves: levelMoves, mode: ctx.mode, won: true }) - hintPenalty,
    );
    score += levelScore;
    phase = 'level-clear';
    ctx.playSfx(finalLevel ? 'win' : 'chain');
    if (finalLevel) ctx.onFinish(score, true);
    else ctx.onProgress?.(score, false);
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card watersort-result" role="dialog" aria-modal="true" aria-labelledby="watersort-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <h2 id="watersort-result-title">${finalLevel ? '999 盘水都归位了！' : '这一盘水都归位了'}</h2>
          <p class="result-card__desc">${finalLevel ? '999 盘水排序全部完成。下一轮会重新开始。' : '最后一滴也落定了。下一盘会重新生成新的颜色排列，先看看哪根管能倒进空管。'}</p>
          <p class="watersort-stars-result" aria-label="本盘 ${stars} 星，历史最佳 ${bestStars} 星"><span class="is-on">${'★'.repeat(stars)}</span><span class="is-off">${'★'.repeat(3 - stars)}</span><small>参考步数 ${level.par} · 历史最佳 ${bestStars} 星</small></p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${levelMoves}</strong><span>本盘步数</span></div>
            <div class="result-card__stat"><strong>+${formatScore(levelScore)}</strong><span>本盘得分</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>关卡</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="watersort-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="watersort-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="watersort-next">下一盘 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="watersort-exit">回到游乐场</button>`
            }
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#watersort-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#watersort-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#watersort-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    (els.overlay.querySelector('#watersort-next') || els.overlay.querySelector('#watersort-again'))?.focus();
  }

  function loadLevel(index) {
    stopPour();
    levelIndex = Math.max(0, Math.min(LEVEL_TOTAL - 1, index));
    level = createWaterSortLevel(ctx.mode, levelIndex, Math.random);
    initialLevel = level;
    state = cloneWaterSortState(level);
    selected = -1;
    hintTarget = -1;
    hintsLeft = HINTS_PER_LEVEL;
    levelMoves = 0;
    elapsed = 0;
    history.length = 0;
    phase = 'playing';
    els.overlay.innerHTML = '';
    els.hintText.textContent = specialHintText(level);
    renderBoard();
    updateHud();
  }

  function restartLevel() {
    if (paused || destroyed || busy) return;
    stopPour();
    state = cloneWaterSortState(initialLevel);
    selected = -1;
    hintTarget = -1;
    hintsLeft = HINTS_PER_LEVEL;
    levelMoves = 0;
    elapsed = 0;
    history.length = 0;
    phase = 'playing';
    els.overlay.innerHTML = '';
    els.hintText.textContent = specialHintText(level);
    ctx.playSfx?.('click');
    renderBoard();
    updateHud();
  }

  function onBoardClick(event) {
    const button = event.target.closest('[data-tube]');
    if (!button) return;
    selectTube(Number(button.dataset.tube));
  }

  function onKeyDown(event) {
    if (paused || destroyed || phase !== 'playing' || busy) return;
    if (event.key === 'z' || event.key === 'Z') undo();
    if (event.key === 'h' || event.key === 'H') hint();
  }

  els.board.addEventListener('click', onBoardClick);
  window.addEventListener('keydown', onKeyDown);
  els.hint.addEventListener('click', hint);
  els.undo.addEventListener('click', undo);
  els.restart.addEventListener('click', restartLevel);

  timerId = window.setInterval(() => {
    if (destroyed || paused || phase !== 'playing') return;
    elapsed += 1;
    updateHud();
  }, 1000);

  renderBoard();
  updateHud();

  const handle = {
    destroy() {
      destroyed = true;
      window.clearInterval(timerId);
      stopPour();
      els.board.removeEventListener('click', onBoardClick);
      window.removeEventListener('keydown', onKeyDown);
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
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      mode: state.mode,
      levelIndex,
      level: levelIndex + 1,
      score,
      levelMoves,
      elapsed,
      selected,
      hintTarget,
      hintsLeft,
      phase,
      paused,
      busy,
      solved: isWaterSortSolved(state),
      tubes: state.tubes.map((tube) => tube.slice()),
      colors: state.colors,
      capacity: state.capacity,
      par: level.par,
      frozen: Array.isArray(state.frozen) ? state.frozen.slice() : [],
      fog: Array.isArray(state.fog) ? state.fog.slice() : [],
      special: level.special || null,
      starsTotal: starTotal(starBook),
      historyLength: history.length,
    });
    handle.debugPour = (from, to) => {
      if (phase !== 'playing') return;
      settlePourNow();
      if (phase !== 'playing') return;
      selected = Number(from);
      selectTube(Number(to), { instant: true });
    };
    handle.debugHint = () => {
      settlePourNow();
      hint();
      return { selected, hintTarget };
    };
    handle.debugGo = (index) => {
      settlePourNow();
      loadLevel(Number(index) || 0);
      return levelIndex;
    };
    handle.debugSolve = () => {
      settlePourNow();
      if (phase !== 'playing') return false;
      let guard = 0;
      while (!isWaterSortSolved(state) && guard < 300) {
        const move = findWaterSortHint(state);
        if (!move) break;
        const result = pourWaterSort(state, move.from, move.to);
        if (!result.changed) break;
        state = result.state;
        levelMoves += 1;
        guard += 1;
      }
      selected = -1;
      hintTarget = -1;
      renderBoard();
      updateHud();
      const solved = isWaterSortSolved(state);
      if (solved) finishLevel();
      return solved;
    };
  }
  return handle;
}
