import {
  RUSH_SIZE,
  createRushLevel,
  moveRushCar,
  rushCarCells,
  rushExitBlockers,
  rushExitClear,
  rushHint,
  rushIsSolved,
  rushMoveOptions,
  solveRushLevel,
} from '../logic/rush.js';
import { icon } from '../lib/icons.js';
import { clamp, formatScore, prefersReducedMotion } from '../lib/utils.js';
import { getQaGameSpeed } from '../lib/qa.js';

/* ------------------------------------------------------------------ *
 * 挪车逃生 v2 — a warm miniature parking lot, drawn entirely in canvas.
 * ------------------------------------------------------------------ */

const W = 760;
const H = 720;
const BOARD_X = 44;
const BOARD_Y = 88;
const CELL = 96;
const BOARD_SIZE = CELL * RUSH_SIZE;
const BOARD_R = BOARD_X + BOARD_SIZE;
const BOARD_B = BOARD_Y + BOARD_SIZE;
const SLAB_X = 14;
const SLAB_Y = 14;
const SLAB_W = 732;
const SLAB_H = 692;
const LEVEL_TOTAL = 999;
const DEFAULT_HINT = '按住一辆车沿车身方向拖动；也可以先点车，再点同一排或同一列的空位。';
const EXIT_BASE_DURATION = 1.02;
const EXIT_ANTICIPATION = 0.1;
const REDUCED_MOTION = prefersReducedMotion();

const RED_CAR = {
  light: '#ff9f80',
  base: '#f25c3f',
  dark: '#cb3529',
  deep: '#8e211d',
};

const CAR_PALETTE = [
  { light: '#d3e8c8', base: '#a2c99c', dark: '#739c77', deep: '#4f7256' }, // sage
  { light: '#cbdcf5', base: '#93b5e0', dark: '#5e81b4', deep: '#3d5b86' }, // denim
  { light: '#f7e3aa', base: '#e8c064', dark: '#b98d37', deep: '#866222' }, // mustard
  { light: '#e3d5f5', base: '#bba4de', dark: '#8b72b5', deep: '#604c85' }, // lilac
  { light: '#c3e9e3', base: '#80c2bc', dark: '#4f8c8e', deep: '#336467' }, // teal
  { light: '#d9e2e8', base: '#a6bac6', dark: '#738b98', deep: '#4b616e' }, // slate
  { light: '#e7e7b8', base: '#b9bd74', dark: '#898c44', deep: '#5e612b' }, // olive
  { light: '#f4d6e4', base: '#dda6bf', dark: '#ad6f8e', deep: '#7d4965' }, // rose
  { light: '#f2ebd8', base: '#dac9a4', dark: '#a9936c', deep: '#7a6747' }, // cream
  { light: '#d1d6f5', base: '#9aa2df', dark: '#6a74b1', deep: '#485181' }, // indigo
  { light: '#d8eaf5', base: '#9ec5df', dark: '#6892b4', deep: '#466c89' }, // sky
  { light: '#eed9c4', base: '#d1ab88', dark: '#9c7a5a', deep: '#6e553d' }, // tan
];

/* ----------------------------- helpers ----------------------------- */

function roundRect(c, x, y, width, height, radius) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + width, y, x + width, y + height, r);
  c.arcTo(x + width, y + height, x, y + height, r);
  c.arcTo(x, y + height, x, y, r);
  c.arcTo(x, y, x + width, y, r);
  c.closePath();
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function rgba(hex, alpha) {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((ch) => ch + ch).join('') : raw;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function carColor(car) {
  if (car.isRed) return RED_CAR;
  return CAR_PALETTE[(car.id - 2) % CAR_PALETTE.length] || CAR_PALETTE[0];
}

function exitGeom(exitRow) {
  const rowY = BOARD_Y + exitRow * CELL;
  return {
    rowY,
    laneX: BOARD_R - 2,
    laneY: rowY + 11,
    laneW: 124,
    laneH: CELL - 22,
    centerY: rowY + CELL / 2,
    pillX: BOARD_R + 34,
    pillY: rowY - 17,
    pillW: 62,
    pillH: 25,
  };
}

function carScreenBox(car, row, col) {
  if (car.orientation === 'h') {
    return {
      x: BOARD_X + col * CELL + 7,
      y: BOARD_Y + row * CELL + 9,
      w: car.length * CELL - 14,
      h: CELL - 18,
    };
  }
  return {
    x: BOARD_X + col * CELL + 9,
    y: BOARD_Y + row * CELL + 7,
    w: CELL - 18,
    h: car.length * CELL - 14,
  };
}

function starPath(c, cx, cy, outer, inner, points = 5) {
  c.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

function makeSpeckles() {
  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const dots = [];
  for (let i = 0; i < 900; i += 1) {
    dots.push({
      x: SLAB_X + 8 + rand() * (SLAB_W - 16),
      y: SLAB_Y + 8 + rand() * (SLAB_H - 16),
      r: 0.6 + rand() * 1.8,
      a: 0.025 + rand() * 0.06,
      light: rand() > 0.42,
    });
  }
  return dots;
}

const SPECKLES = makeSpeckles();

/* --------------------------- car glyph (SVG) --------------------------- */

let glyphSeq = 0;

function rushCarGlyph(size = 72) {
  glyphSeq += 1;
  const id = `rush-glyph-${glyphSeq}`;
  const height = Math.round(size * 0.56);
  return `<svg class="rush-car-glyph" width="${size}" height="${height}" viewBox="0 0 72 40" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ff9a7c"/>
        <stop offset=".55" stop-color="#f05a3d"/>
        <stop offset="1" stop-color="#b22c24"/>
      </linearGradient>
    </defs>
    <ellipse cx="36" cy="35.5" rx="28" ry="3.6" fill="rgba(40,20,10,.18)"/>
    <rect x="16" y="3" width="8" height="6" rx="2.5" fill="#17181a"/>
    <rect x="48" y="3" width="8" height="6" rx="2.5" fill="#17181a"/>
    <rect x="16" y="31" width="8" height="6" rx="2.5" fill="#17181a"/>
    <rect x="48" y="31" width="8" height="6" rx="2.5" fill="#17181a"/>
    <rect x="6" y="7" width="60" height="26" rx="11" fill="url(#${id})"/>
    <rect x="8.5" y="9" width="55" height="8.5" rx="5.5" fill="rgba(255,255,255,.24)"/>
    <rect x="23" y="10" width="25" height="20" rx="6" fill="#26343c"/>
    <rect x="27" y="11" width="15" height="18" rx="5" fill="#e2533a"/>
    <path d="M45 11h5l-6 9h-3z" fill="rgba(255,255,255,.26)"/>
    <circle cx="34" cy="20" r="3.6" fill="#fff0d2"/>
    <rect x="50" y="19" width="13" height="3.6" rx="1.8" fill="rgba(255,240,214,.9)"/>
    <rect x="61" y="12" width="4" height="5" rx="2" fill="#fff6d6"/>
    <rect x="61" y="23" width="4" height="5" rx="2" fill="#fff6d6"/>
    <rect x="7" y="12" width="3.5" height="4.5" rx="1.7" fill="#ffd2bd"/>
    <rect x="7" y="23.5" width="3.5" height="4.5" rx="1.7" fill="#ffd2bd"/>
  </svg>`;
}

/* ------------------------------ template ------------------------------ */

function template() {
  return `
    <div class="rush-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap rush-stage">
            <div class="stage-bar rush-topbar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="rush-score">0</strong></span>
                <span class="hud-pill">${icon('swords', 15)} 步数 <strong id="rush-moves">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="rush-level">1</strong> / ${LEVEL_TOTAL}</span>
              </div>
              <span class="hud-spacer"></span>
              <span class="rush-status" id="rush-status">
                <span class="rush-status__dot" aria-hidden="true"></span>
                <span id="rush-status-text">让红车从右边开出去</span>
              </span>
            </div>
            <div class="rush-board-wrap">
              <canvas id="rush-canvas" class="rush-canvas" role="img" aria-label="挪车逃生：拖动车辆，给红色小车让出出口">挪车逃生棋盘：拖动车辆，给红色小车让出出口。</canvas>
              <div id="rush-overlay"></div>
            </div>
            <div class="rush-caption">
              <p class="rush-hint" id="rush-hint">${DEFAULT_HINT}</p>
              <div class="rush-legend" aria-hidden="true">
                <span class="rush-legend__item"><i class="rush-legend__swatch rush-legend__swatch--red"></i>红车 · 要开出去</span>
                <span class="rush-legend__item"><i class="rush-legend__swatch rush-legend__swatch--exit"></i>出口 · 畅通即自动驶离</span>
              </div>
            </div>
          </section>
          <div class="rush-actions">
            <button class="btn btn--ghost" id="rush-hint-btn" type="button">${icon('eye', 16)} 提示 <span class="rush-hint-count" id="rush-hint-count">3</span></button>
            <button class="btn btn--ghost" id="rush-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <p>车只能顺着自己的车身方向移动；出口一路畅通时，红车会自动驶离，不用拖到最右边。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel rush-panel rush-panel--goal">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="rush-goal-strip" aria-hidden="true">
              ${rushCarGlyph(70)}
              <span class="rush-goal-strip__trail"><i></i><i></i><i></i></span>
              <span class="rush-goal-strip__exit">出口</span>
            </div>
            <div class="rush-stats">
              <div><strong id="rush-cars">0</strong><span>车辆</span></div>
              <div><strong id="rush-hints">3</strong><span>剩余提示</span></div>
              <div><strong id="rush-best">0</strong><span>最佳得分</span></div>
            </div>
            <p class="rush-goal-note"><span class="rush-goal-note__dot" aria-hidden="true"></span>红车前面到出口没有车时，它会自动开出去，不另计步数。</p>
          </section>
          <section class="panel rush-panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="rush-steps">
              <li><span>01</span><p>找到红色小车：它要顺着自己的车道开到右边出口。</p></li>
              <li><span>02</span><p>按住一辆车沿车身方向拖动；也可以先点车，再点同一排或同一列的空位。</p></li>
              <li><span>03</span><p>横车只能左右走，竖车只能上下走。把挡在红车前面的车挪开。</p></li>
              <li><span>04</span><p>红车到出口之间一路畅通，它就会自己开出去，自动过关。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat rush-panel rush-panel--tip">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先看红色小车这一行，谁挡在它前面；再找那辆车的退路。竖车往上或往下挪一格，往往就能让出整条车道。点「提示」可以标出下一步。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function resultMarkup(finalLevel, bonus, levelIndex, score, moves) {
  return `
    <div class="result-overlay rush-result-overlay">
      <div class="result-card rush-result-card" role="dialog" aria-modal="true" aria-labelledby="rush-result-title">
        <div class="rush-result-badge ${finalLevel ? 'is-win' : ''}" aria-hidden="true">
          ${rushCarGlyph(76)}
          <span class="rush-result-badge__spark">${icon(finalLevel ? 'trophy' : 'sparkles', 17)}</span>
        </div>
        <p class="rush-result-kicker">${finalLevel ? `ALL CLEAR · ${LEVEL_TOTAL} / ${LEVEL_TOTAL}` : `EXIT CLEAR · 第 ${levelIndex + 1} 关`}</p>
        <h2 id="rush-result-title">${finalLevel ? '整条街都通了！' : '红色小车开出去了'}</h2>
        <p class="result-card__desc">${finalLevel ? '999 条随机街道都被你疏通了。下一轮会重新生成车辆阵型。' : '出口畅通后红车自动驶离，不另计步数。下一关的车辆阵型会重新随机生成。'}</p>
        <div class="result-card__stats">
          <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
          <div class="result-card__stat"><strong>${moves}</strong><span>本关步数</span></div>
          <div class="result-card__stat"><strong>+${bonus}</strong><span>过关奖励</span></div>
          <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>关卡</span></div>
        </div>
        <div class="result-card__actions">
          ${
            finalLevel
              ? `<button class="btn btn--coral" type="button" id="rush-again">再来一局 ${icon('restart', 16)}</button>
                 <button class="btn btn--ghost" type="button" id="rush-exit">回到游乐场</button>`
              : `<button class="btn btn--coral" type="button" id="rush-next">下一关 ${icon('arrow-right', 16)}</button>
                 <button class="btn btn--ghost" type="button" id="rush-exit">回到游乐场</button>`
          }
        </div>
      </div>
    </div>
  `;
}

/* ---------------------------- floor painting ---------------------------- */

function paintBackdrop(c) {
  const base = c.createLinearGradient(0, 0, W, H);
  base.addColorStop(0, '#f8f0e0');
  base.addColorStop(0.5, '#efe2cc');
  base.addColorStop(1, '#e3d1b6');
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);

  const warm = c.createRadialGradient(W * 0.2, H * 0.12, 20, W * 0.2, H * 0.12, 620);
  warm.addColorStop(0, 'rgba(255, 251, 240, 0.85)');
  warm.addColorStop(1, 'rgba(255, 251, 240, 0)');
  c.fillStyle = warm;
  c.fillRect(0, 0, W, H);

  // dotted paper grain on the warm tabletop
  c.fillStyle = 'rgba(140, 105, 70, 0.07)';
  for (let y = 18; y < H; y += 26) {
    for (let x = 18 + (((y - 18) / 26) % 2) * 13; x < W; x += 26) {
      c.beginPath();
      c.arc(x, y, 1.4, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function paintSlab(c) {
  c.save();
  c.shadowColor = 'rgba(74, 48, 22, 0.42)';
  c.shadowBlur = 32;
  c.shadowOffsetY = 14;
  roundRect(c, SLAB_X, SLAB_Y, SLAB_W, SLAB_H, 46);
  c.fillStyle = '#2e2a26';
  c.fill();
  c.restore();

  c.save();
  roundRect(c, SLAB_X, SLAB_Y, SLAB_W, SLAB_H, 46);
  c.clip();

  const asphalt = c.createLinearGradient(SLAB_X, SLAB_Y, SLAB_X + SLAB_W, SLAB_Y + SLAB_H);
  asphalt.addColorStop(0, '#46413b');
  asphalt.addColorStop(0.45, '#39342f');
  asphalt.addColorStop(1, '#26221e');
  c.fillStyle = asphalt;
  c.fillRect(SLAB_X, SLAB_Y, SLAB_W, SLAB_H);

  const bloom = c.createRadialGradient(SLAB_X + 140, SLAB_Y + 10, 10, SLAB_X + 140, SLAB_Y + 10, 560);
  bloom.addColorStop(0, 'rgba(255, 214, 150, 0.20)');
  bloom.addColorStop(0.55, 'rgba(255, 214, 150, 0.05)');
  bloom.addColorStop(1, 'rgba(255, 214, 150, 0)');
  c.fillStyle = bloom;
  c.fillRect(SLAB_X, SLAB_Y, SLAB_W, SLAB_H);

  for (const dot of SPECKLES) {
    c.fillStyle = dot.light
      ? `rgba(255, 240, 214, ${dot.a})`
      : `rgba(8, 7, 6, ${dot.a + 0.03})`;
    c.beginPath();
    c.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    c.fill();
  }

  // faint diagonal scuffs across the asphalt
  c.strokeStyle = 'rgba(255, 238, 210, 0.032)';
  c.lineWidth = 1;
  for (let i = 0; i < 7; i += 1) {
    const x = SLAB_X + 40 + i * 96;
    c.beginPath();
    c.moveTo(x, SLAB_Y + 20);
    c.quadraticCurveTo(x + 26, SLAB_Y + SLAB_H * 0.5, x - 14, SLAB_Y + SLAB_H - 20);
    c.stroke();
  }

  const vig = c.createLinearGradient(0, SLAB_Y + SLAB_H - 170, 0, SLAB_Y + SLAB_H);
  vig.addColorStop(0, 'rgba(10, 8, 6, 0)');
  vig.addColorStop(1, 'rgba(10, 8, 6, 0.36)');
  c.fillStyle = vig;
  c.fillRect(SLAB_X, SLAB_Y + SLAB_H - 170, SLAB_W, 170);
  c.restore();

  c.save();
  roundRect(c, SLAB_X + 1.5, SLAB_Y + 1.5, SLAB_W - 3, SLAB_H - 3, 45);
  c.strokeStyle = 'rgba(255, 238, 208, 0.16)';
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}

function paintBoard(c) {
  // recessed frame
  roundRect(c, BOARD_X - 9, BOARD_Y - 9, BOARD_SIZE + 18, BOARD_SIZE + 18, 28);
  c.fillStyle = 'rgba(14, 12, 10, 0.42)';
  c.fill();

  // board surface
  const board = c.createLinearGradient(BOARD_X, BOARD_Y, BOARD_X + BOARD_SIZE, BOARD_Y + BOARD_SIZE);
  board.addColorStop(0, '#423d37');
  board.addColorStop(0.5, '#37332e');
  board.addColorStop(1, '#2b2723');
  roundRect(c, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 20);
  c.fillStyle = board;
  c.fill();

  c.save();
  roundRect(c, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 20);
  c.clip();

  // subtle bay grid
  for (let i = 0; i <= RUSH_SIZE; i += 1) {
    const x = BOARD_X + i * CELL;
    const y = BOARD_Y + i * CELL;
    const edge = i === 0 || i === RUSH_SIZE;
    c.strokeStyle = edge ? 'rgba(255, 240, 212, 0.13)' : 'rgba(255, 240, 212, 0.065)';
    c.lineWidth = edge ? 2 : 1.2;
    c.beginPath();
    c.moveTo(x, BOARD_Y);
    c.lineTo(x, BOARD_Y + BOARD_SIZE);
    c.stroke();
    c.beginPath();
    c.moveTo(BOARD_X, y);
    c.lineTo(BOARD_X + BOARD_SIZE, y);
    c.stroke();
  }

  // little parking-bay corner brackets in every cell
  c.strokeStyle = 'rgba(255, 240, 212, 0.14)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  for (let row = 0; row < RUSH_SIZE; row += 1) {
    for (let col = 0; col < RUSH_SIZE; col += 1) {
      const x = BOARD_X + col * CELL;
      const y = BOARD_Y + row * CELL;
      const inset = 10;
      const len = 9;
      const corners = [
        [x + inset, y + inset, 1, 1],
        [x + CELL - inset, y + inset, -1, 1],
        [x + inset, y + CELL - inset, 1, -1],
        [x + CELL - inset, y + CELL - inset, -1, -1],
      ];
      for (const [cx, cy, sx, sy] of corners) {
        c.beginPath();
        c.moveTo(cx + sx * len, cy);
        c.lineTo(cx, cy);
        c.lineTo(cx, cy + sy * len);
        c.stroke();
      }
    }
  }

  // inner shadow along the top edge
  const inner = c.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + 44);
  inner.addColorStop(0, 'rgba(0, 0, 0, 0.26)');
  inner.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = inner;
  c.fillRect(BOARD_X, BOARD_Y, BOARD_SIZE, 44);
  c.restore();

  c.strokeStyle = 'rgba(255, 240, 212, 0.16)';
  c.lineWidth = 1.5;
  roundRect(c, BOARD_X, BOARD_Y, BOARD_SIZE, BOARD_SIZE, 20);
  c.stroke();
}

function paintSigns(c, exitRow) {
  // P badge
  const badge = c.createLinearGradient(44, 26, 82, 64);
  badge.addColorStop(0, '#f8d27a');
  badge.addColorStop(1, '#e2a93a');
  roundRect(c, 44, 26, 38, 38, 11);
  c.fillStyle = badge;
  c.fill();
  c.strokeStyle = 'rgba(255, 246, 220, 0.5)';
  c.lineWidth = 1.5;
  c.stroke();

  c.fillStyle = '#2a2116';
  c.font = '900 25px "Avenir Next", "PingFang SC", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('P', 63, 46);

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(246, 234, 214, 0.72)';
  c.font = '800 12px "Avenir Next", "PingFang SC", sans-serif';
  c.fillText('PARKING LOT · 6 × 6', 94, 43);
  c.fillStyle = 'rgba(255, 244, 226, 0.94)';
  c.font = '700 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  c.fillText('把红车从右边开出去', 94, 64);

  // bottom caption
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(246, 234, 214, 0.46)';
  c.font = '600 12px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  c.fillText('拖动挪车 · 清空出口 · 红车自动驶离', W / 2, 686);

  paintExitBase(c, exitRow);
}

function paintExitBase(c, exitRow) {
  const e = exitGeom(exitRow);

  // gap cut into the board edge
  roundRect(c, e.laneX - 6, e.laneY - 6, e.laneW + 10, e.laneH + 12, 22);
  c.fillStyle = 'rgba(16, 14, 12, 0.5)';
  c.fill();

  // glowing exit lane
  const lane = c.createLinearGradient(e.laneX, 0, e.laneX + e.laneW, 0);
  lane.addColorStop(0, 'rgba(200, 232, 156, 0.16)');
  lane.addColorStop(0.55, 'rgba(200, 232, 156, 0.36)');
  lane.addColorStop(1, 'rgba(224, 246, 190, 0.78)');
  roundRect(c, e.laneX, e.laneY, e.laneW, e.laneH, 18);
  c.fillStyle = lane;
  c.fill();

  roundRect(c, e.laneX + 1, e.laneY + 1, e.laneW - 2, e.laneH - 2, 17);
  c.strokeStyle = 'rgba(226, 248, 196, 0.72)';
  c.lineWidth = 2;
  c.stroke();

  // little striped gate posts
  for (const sign of [-1, 1]) {
    const py = sign < 0 ? e.laneY - 11 : e.laneY + e.laneH - 2;
    roundRect(c, e.laneX + 4, py, 10, 13, 4);
    c.fillStyle = '#f2c860';
    c.fill();
    c.fillStyle = 'rgba(30, 24, 16, 0.55)';
    c.fillRect(e.laneX + 4, py + 5, 10, 4);
  }

  // "出口" pill above the lane
  roundRect(c, e.pillX, e.pillY, e.pillW, e.pillH, 12.5);
  c.fillStyle = '#e9f6cf';
  c.fill();
  c.fillStyle = '#22301c';
  c.font = '800 15px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('出口', e.pillX + e.pillW / 2, e.pillY + e.pillH / 2 + 0.5);
}

function paintExitFx(c, exitRow, time, glow) {
  const e = exitGeom(exitRow);
  const cx = e.laneX + e.laneW * 0.55;
  const cy = e.centerY;

  const radial = c.createRadialGradient(cx, cy, 4, cx, cy, 112 + glow * 42);
  radial.addColorStop(0, `rgba(210, 244, 168, ${0.20 + glow * 0.30})`);
  radial.addColorStop(0.55, `rgba(190, 232, 150, ${0.08 + glow * 0.14})`);
  radial.addColorStop(1, 'rgba(190, 232, 150, 0)');
  c.fillStyle = radial;
  c.fillRect(e.laneX - 90, e.laneY - 70, e.laneW + 130, e.laneH + 140);

  // marching chevrons pointing at the exit
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = 6;
  for (let i = 0; i < 3; i += 1) {
    const wave = REDUCED_MOTION ? 0.7 : 0.42 + 0.55 * Math.max(0, Math.sin(time * 2.6 - i * 0.72));
    const alpha = Math.min(1, wave + glow * 0.25);
    const x = e.laneX + 34 + i * 27;
    c.strokeStyle = `rgba(242, 253, 218, ${0.32 + alpha * 0.62})`;
    c.beginPath();
    c.moveTo(x, cy - 13);
    c.lineTo(x + 13, cy);
    c.lineTo(x, cy + 13);
    c.stroke();
  }
  c.restore();
}

/* ------------------------------ car painting ------------------------------ */

function paintCarBody(c, w, h, colors, car, opts = {}) {
  const isHero = Boolean(car.isRed);
  const halfW = w / 2;
  const halfH = h / 2;
  const radius = 26;

  // wheels peeking out from under the body
  const wheelW = 26;
  const wheelH = 13;
  for (const wx of [w * 0.16, w * 0.72]) {
    for (const wy of [-halfH - 5, halfH - 8]) {
      roundRect(c, -halfW + wx, wy, wheelW, wheelH, 5.5);
      c.fillStyle = '#111213';
      c.fill();
      roundRect(c, -halfW + wx + 4, wy + 1.5, wheelW - 8, 3, 1.5);
      c.fillStyle = 'rgba(255, 255, 255, 0.10)';
      c.fill();
    }
  }

  // body
  const bodyGrad = c.createLinearGradient(0, -halfH, 0, halfH);
  bodyGrad.addColorStop(0, colors.light);
  bodyGrad.addColorStop(0.26, colors.base);
  bodyGrad.addColorStop(0.62, colors.dark);
  bodyGrad.addColorStop(1, colors.deep);
  roundRect(c, -halfW, -halfH, w, h, radius);
  c.fillStyle = bodyGrad;
  c.fill();

  c.save();
  roundRect(c, -halfW, -halfH, w, h, radius);
  c.clip();

  // glossy sheen: top light, bottom shade, diagonal sweep, nose light
  const topGloss = c.createLinearGradient(0, -halfH, 0, -halfH + h * 0.55);
  topGloss.addColorStop(0, 'rgba(255, 250, 240, 0.44)');
  topGloss.addColorStop(0.35, 'rgba(255, 250, 240, 0.14)');
  topGloss.addColorStop(1, 'rgba(255, 250, 240, 0)');
  c.fillStyle = topGloss;
  c.fillRect(-halfW, -halfH, w, h * 0.55);

  const bottomShade = c.createLinearGradient(0, halfH * 0.25, 0, halfH);
  bottomShade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomShade.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  c.fillStyle = bottomShade;
  c.fillRect(-halfW, halfH * 0.25, w, halfH * 0.75);

  const sweep = c.createLinearGradient(-halfW, -halfH, halfW * 0.2, halfH);
  sweep.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  sweep.addColorStop(0.3, 'rgba(255, 255, 255, 0)');
  sweep.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = sweep;
  c.fillRect(-halfW, -halfH, w, h);

  const nose = c.createLinearGradient(halfW * 0.3, 0, halfW, 0);
  nose.addColorStop(0, 'rgba(255, 246, 226, 0)');
  nose.addColorStop(1, 'rgba(255, 246, 226, 0.16)');
  c.fillStyle = nose;
  c.fillRect(halfW * 0.3, -halfH, halfW * 0.7, h);

  // greenhouse geometry
  const cabinLen = Math.min(104, w * 0.58);
  const cabinCenter = w * 0.025;
  const glassX0 = cabinCenter - cabinLen / 2;
  const glassX1 = cabinCenter + cabinLen / 2;
  const glassH = h - 12;

  // glass base
  roundRect(c, glassX0, -glassH / 2, cabinLen, glassH, 17);
  const glassGrad = c.createLinearGradient(glassX0, -glassH / 2, glassX1, glassH / 2);
  glassGrad.addColorStop(0, '#7b96a3');
  glassGrad.addColorStop(0.38, '#3a505b');
  glassGrad.addColorStop(0.78, '#1e2d35');
  glassGrad.addColorStop(1, '#111b20');
  c.fillStyle = glassGrad;
  c.fill();

  // glass reflections
  c.save();
  roundRect(c, glassX0, -glassH / 2, cabinLen, glassH, 17);
  c.clip();
  c.fillStyle = 'rgba(255, 255, 255, 0.18)';
  c.beginPath();
  c.moveTo(glassX1 - 18, -glassH / 2);
  c.lineTo(glassX1 - 2, -glassH / 2);
  c.lineTo(glassX1 - 34, glassH / 2);
  c.lineTo(glassX1 - 50, glassH / 2);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.09)';
  c.beginPath();
  c.moveTo(glassX1 - 46, -glassH / 2);
  c.lineTo(glassX1 - 38, -glassH / 2);
  c.lineTo(glassX1 - 70, glassH / 2);
  c.lineTo(glassX1 - 78, glassH / 2);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.07)';
  c.beginPath();
  c.ellipse(glassX0 + 16, -glassH * 0.24, 14, 6, -0.5, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // roof panel
  const roofLen = cabinLen * 0.62;
  const roofX1 = glassX1 - Math.min(26, cabinLen * 0.26);
  const roofX0 = roofX1 - roofLen;
  roundRect(c, roofX0, -halfH + 12, roofLen, h - 24, 13);
  const roofGrad = c.createLinearGradient(0, -halfH + 12, 0, halfH - 12);
  roofGrad.addColorStop(0, colors.light);
  roofGrad.addColorStop(0.3, colors.base);
  roofGrad.addColorStop(0.72, colors.dark);
  roofGrad.addColorStop(1, colors.deep);
  c.fillStyle = roofGrad;
  c.fill();
  c.strokeStyle = 'rgba(18, 14, 11, 0.22)';
  c.lineWidth = 1.2;
  roundRect(c, roofX0, -halfH + 12, roofLen, h - 24, 13);
  c.stroke();

  const roofGloss = c.createLinearGradient(0, -halfH + 12, 0, 0);
  roofGloss.addColorStop(0, 'rgba(255, 250, 240, 0.42)');
  roofGloss.addColorStop(1, 'rgba(255, 250, 240, 0)');
  c.fillStyle = roofGloss;
  roundRect(c, roofX0 + 2, -halfH + 13, roofLen - 4, (h - 24) * 0.48, 11);
  c.fill();

  const roofCx = (roofX0 + roofX1) / 2;
  if (isHero) {
    // a tiny cream star marks the hero car
    c.save();
    c.shadowColor = 'rgba(40, 12, 8, 0.45)';
    c.shadowBlur = 4;
    c.shadowOffsetY = 1;
    starPath(c, roofCx, 0, 10, 4.6);
    c.fillStyle = '#fff0d2';
    c.fill();
    c.restore();
    starPath(c, roofCx, 0, 10, 4.6);
    c.strokeStyle = 'rgba(160, 52, 30, 0.35)';
    c.lineWidth = 1;
    c.stroke();
  } else {
    roundRect(c, roofCx - 17, -9, 34, 18, 7);
    c.fillStyle = 'rgba(16, 24, 29, 0.88)';
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.16)';
    roundRect(c, roofCx - 13, -6, 21, 4, 2);
    c.fill();
    c.strokeStyle = 'rgba(255, 244, 228, 0.14)';
    c.lineWidth = 1;
    roundRect(c, roofCx - 17, -9, 34, 18, 7);
    c.stroke();
  }

  // door handles
  c.fillStyle = 'rgba(20, 15, 12, 0.34)';
  for (const sign of [-1, 1]) {
    for (const hx of [roofX1 - 15, roofX0 + 6]) {
      roundRect(c, hx, sign * (halfH - 8) - 1.5, 9, 3, 1.5);
      c.fill();
    }
  }

  // hood creases
  c.strokeStyle = 'rgba(255, 250, 240, 0.20)';
  c.lineWidth = 1.4;
  c.lineCap = 'round';
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(glassX1 + 6, sign * 13);
    c.quadraticCurveTo(w * 0.36, sign * 15, halfW - 17, sign * 19);
    c.stroke();
  }

  // hero racing stripes on the hood and trunk
  if (isHero) {
    c.fillStyle = 'rgba(255, 240, 214, 0.9)';
    for (const off of [-8.5, 4]) {
      roundRect(c, glassX1 + 5, off, Math.max(4, halfW - glassX1 - 13), 4.6, 2.3);
      c.fill();
      roundRect(c, -halfW + 5, off, Math.max(4, glassX0 + halfW - 10), 4.6, 2.3);
      c.fill();
    }
  }

  // headlights
  for (const sign of [-1, 1]) {
    const ly = sign * (halfH - 18) - 6;
    c.save();
    c.shadowColor = 'rgba(255, 238, 184, 0.85)';
    c.shadowBlur = 10;
    const lampGrad = c.createLinearGradient(0, ly, 0, ly + 12);
    lampGrad.addColorStop(0, '#fffdf2');
    lampGrad.addColorStop(1, '#f0cd74');
    roundRect(c, halfW - 14, ly, 10, 12, 4.5);
    c.fillStyle = lampGrad;
    c.fill();
    c.restore();
  }

  // taillights
  for (const sign of [-1, 1]) {
    const ly = sign * (halfH - 18) - 5;
    const tailGrad = c.createLinearGradient(0, ly, 0, ly + 10);
    tailGrad.addColorStop(0, isHero ? '#ffe0cc' : '#ff9c82');
    tailGrad.addColorStop(1, isHero ? '#ff6a4c' : '#d8392a');
    c.save();
    c.shadowColor = isHero ? 'rgba(255, 130, 90, 0.85)' : 'rgba(230, 80, 50, 0.55)';
    c.shadowBlur = 8;
    roundRect(c, -halfW + 4, ly, 9, 10, 3.5);
    c.fillStyle = tailGrad;
    c.fill();
    c.restore();
  }

  // front grille strip
  roundRect(c, halfW - 7, -13, 5, 26, 2.5);
  c.fillStyle = 'rgba(14, 13, 12, 0.6)';
  c.fill();

  // side mirrors
  for (const sign of [-1, 1]) {
    roundRect(c, glassX1 - 8, sign * (halfH + 3) - 4, 11, 8, 3.5);
    c.fillStyle = colors.dark;
    c.fill();
    c.strokeStyle = 'rgba(18, 14, 11, 0.4)';
    c.lineWidth = 1;
    c.stroke();
  }

  c.restore(); // end body clip

  // crisp outline
  c.strokeStyle = 'rgba(18, 13, 10, 0.5)';
  c.lineWidth = 1.6;
  roundRect(c, -halfW + 0.8, -halfH + 0.8, w - 1.6, h - 1.6, radius - 0.8);
  c.stroke();

  // top rim highlight
  const rim = c.createLinearGradient(0, -halfH, 0, halfH);
  rim.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
  rim.addColorStop(0.3, 'rgba(255, 255, 255, 0.14)');
  rim.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
  c.strokeStyle = rim;
  c.lineWidth = 1.5;
  roundRect(c, -halfW + 2.6, -halfH + 2.6, w - 5.2, h - 5.2, radius - 2.6);
  c.stroke();
}

function paintCar(c, car, cx, cy, opts = {}) {
  const colors = carColor(car);
  const isHero = Boolean(car.isRed);
  const dragging = Boolean(opts.dragging);
  const localW = car.length * CELL - 14;
  const localH = CELL - 18;
  const screenW = car.orientation === 'h' ? localW : localH;
  const screenH = car.orientation === 'h' ? localH : localW;

  c.save();
  c.translate(cx, cy);

  if (isHero) {
    const auraR = Math.max(screenW, screenH) * 0.68;
    const aura = c.createRadialGradient(0, 2, 8, 0, 2, auraR);
    aura.addColorStop(0, `rgba(255, 122, 86, ${opts.glow ? 0.42 : 0.30})`);
    aura.addColorStop(0.55, 'rgba(255, 122, 86, 0.10)');
    aura.addColorStop(1, 'rgba(255, 122, 86, 0)');
    c.fillStyle = aura;
    c.beginPath();
    c.ellipse(0, 3, auraR, auraR * 0.82, 0, 0, Math.PI * 2);
    c.fill();
  }

  // soft ground shadow
  c.save();
  c.shadowColor = 'rgba(6, 5, 4, 0.55)';
  c.shadowBlur = dragging ? 26 : isHero ? 20 : 14;
  c.shadowOffsetX = 1.5;
  c.shadowOffsetY = dragging ? 14 : 8;
  roundRect(c, -screenW / 2, -screenH / 2 + (dragging ? 3 : 0), screenW, screenH, 26);
  c.fillStyle = '#0b0a09';
  c.fill();
  c.restore();

  c.save();
  if (car.orientation === 'v') c.rotate(Math.PI / 2);
  paintCarBody(c, localW, localH, colors, car, opts);
  c.restore();
  c.restore();
}

/* -------------------------- rings, slots, hints -------------------------- */

function paintCarRing(c, box, { color, dash = null, lineWidth = 3, glow = 14, offset = 4, time = 0, alpha = 1 } = {}) {
  c.save();
  c.globalAlpha = alpha;
  c.shadowColor = color;
  c.shadowBlur = glow;
  c.strokeStyle = color;
  c.lineWidth = lineWidth;
  if (dash) {
    c.setLineDash(dash);
    c.lineDashOffset = -time * 26;
  }
  roundRect(c, box.x - offset, box.y - offset, box.w + offset * 2, box.h + offset * 2, 28);
  c.stroke();
  c.restore();
}

function paintSlot(c, box, { color = '255, 226, 156', time = 0, strong = false } = {}) {
  c.save();
  c.fillStyle = `rgba(${color}, ${strong ? 0.13 : 0.07})`;
  roundRect(c, box.x, box.y, box.w, box.h, 24);
  c.fill();
  c.strokeStyle = `rgba(${color}, ${strong ? 0.86 : 0.6})`;
  c.lineWidth = strong ? 2.6 : 2;
  c.setLineDash([8, 7]);
  c.lineDashOffset = -time * 22;
  roundRect(c, box.x, box.y, box.w, box.h, 24);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = `rgba(${color}, 0.9)`;
  c.beginPath();
  c.arc(box.x + box.w / 2, box.y + box.h / 2, strong ? 5 : 4, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function paintReachable(c, car, options, time) {
  if (!options.length) return;
  const cells = new Set();
  for (const option of options) {
    for (const cell of rushCarCells({ ...car, row: option.row, col: option.col })) {
      cells.add(`${cell.row},${cell.col}`);
    }
  }
  for (const key of cells) {
    const [row, col] = key.split(',').map(Number);
    const x = BOARD_X + col * CELL + 9;
    const y = BOARD_Y + row * CELL + 9;
    c.save();
    c.fillStyle = 'rgba(255, 228, 158, 0.07)';
    roundRect(c, x, y, CELL - 18, CELL - 18, 18);
    c.fill();
    c.strokeStyle = 'rgba(255, 228, 158, 0.34)';
    c.lineWidth = 1.6;
    c.setLineDash([6, 7]);
    c.lineDashOffset = -time * 18;
    roundRect(c, x, y, CELL - 18, CELL - 18, 18);
    c.stroke();
    c.restore();
  }
}

function paintArrow(c, x1, y1, x2, y2, color, time) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  c.save();
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.setLineDash([9, 8]);
  c.lineDashOffset = -time * 30;
  c.beginPath();
  c.moveTo(x1 + ux * 30, y1 + uy * 30);
  c.lineTo(x2 - ux * 30, y2 - uy * 30);
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(x2 - ux * 18, y2 - uy * 18);
  c.lineTo(x2 - ux * 42 - uy * 9, y2 - uy * 42 + ux * 9);
  c.lineTo(x2 - ux * 42 + uy * 9, y2 - uy * 42 - ux * 9);
  c.closePath();
  c.fill();
  c.restore();
}

/* ------------------------------- mounting ------------------------------- */

export function mountRush(root, ctx) {
  let levelIndex = 0;
  let state = createRushLevel(ctx.mode, 0, Math.random);
  let score = 0;
  let moves = 0;
  let hintsLeft = 3;
  let hintMove = null;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let levelAwarded = false;
  let press = null;
  let selectedCarId = null;
  let blockedIds = new Set();
  let blockedUntil = 0;
  let pendingAutoExitAt = null;
  let exitAnim = null;
  let particles = [];
  let raf = 0;
  let lastFrame = performance.now();
  let animClock = 0;
  const qaSpeed = getQaGameSpeed();

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#rush-canvas'),
    overlay: root.querySelector('#rush-overlay'),
    score: root.querySelector('#rush-score'),
    moves: root.querySelector('#rush-moves'),
    level: root.querySelector('#rush-level'),
    status: root.querySelector('#rush-status'),
    statusText: root.querySelector('#rush-status-text'),
    hint: root.querySelector('#rush-hint'),
    hintBtn: root.querySelector('#rush-hint-btn'),
    hintCount: root.querySelector('#rush-hint-count'),
    hints: root.querySelector('#rush-hints'),
    cars: root.querySelector('#rush-cars'),
    best: root.querySelector('#rush-best'),
    restart: root.querySelector('#rush-restart'),
  };

  const g = els.canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = W * dpr;
  floorCanvas.height = H * dpr;
  const fg = floorCanvas.getContext('2d');
  fg.setTransform(dpr, 0, 0, dpr, 0, 0);

  const visual = new Map();

  /* ----------------------------- floor cache ----------------------------- */

  function buildFloor(exitRow) {
    fg.clearRect(0, 0, W, H);
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBackdrop(fg);
    paintSlab(fg);
    paintBoard(fg);
    paintSigns(fg, exitRow);
  }

  /* ------------------------------ visual state ------------------------------ */

  function syncVisual(immediate = false) {
    const ids = new Set();
    for (const car of state.cars) {
      ids.add(car.id);
      if (immediate || !visual.has(car.id)) visual.set(car.id, { row: car.row, col: car.col });
    }
    for (const id of [...visual.keys()]) if (!ids.has(id)) visual.delete(id);
  }

  function stepVisual(dt) {
    for (const car of state.cars) {
      const v = visual.get(car.id) || { row: car.row, col: car.col };
      const speed = press && press.moved && press.carId === car.id ? 30 : 18;
      const k = 1 - Math.exp(-dt * speed);
      v.row += (car.row - v.row) * k;
      v.col += (car.col - v.col) * k;
      if (Math.abs(car.row - v.row) < 0.002) v.row = car.row;
      if (Math.abs(car.col - v.col) < 0.002) v.col = car.col;
      visual.set(car.id, v);
    }
  }

  /* -------------------------------- particles -------------------------------- */

  function spawnDust(x, y, count = 10) {
    for (let i = 0; i < count; i += 1) {
      particles.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 34,
        vx: -30 - Math.random() * 70,
        vy: (Math.random() - 0.5) * 28,
        r: 5 + Math.random() * 8,
        age: 0,
        life: 0.5 + Math.random() * 0.35,
      });
    }
  }

  function spawnSparks(x, y, count = 18) {
    const palette = ['#f6e6a8', '#ffd27a', '#cdeca8', '#fff6dd'];
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.random() - 0.5) * Math.PI * 0.9;
      const speed = 80 + Math.random() * 190;
      particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed + 60,
        vy: Math.sin(angle) * speed,
        r: 2 + Math.random() * 3,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vy += 240 * dt;
      } else {
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 2.2 * dt;
        p.r += 16 * dt;
      }
    }
  }

  function paintParticles(c) {
    for (const p of particles) {
      const t = p.age / p.life;
      if (p.kind === 'dust') {
        c.fillStyle = `rgba(236, 222, 198, ${0.22 * (1 - t)})`;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      } else {
        c.save();
        c.globalAlpha = Math.max(0, 1 - t * t);
        c.fillStyle = p.color;
        c.shadowColor = p.color;
        c.shadowBlur = 8;
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 - t * 0.5), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
  }

  /* --------------------------------- HUD --------------------------------- */

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.moves.textContent = moves;
    els.level.textContent = levelIndex + 1;
    els.hintCount.textContent = hintsLeft;
    els.hints.textContent = hintsLeft;
    els.cars.textContent = state.cars.length;
    els.best.textContent = formatScore(Math.max(ctx.getBest()?.score || 0, score));
    els.hintBtn.disabled = hintsLeft <= 0 || phase !== 'playing' || paused;
    els.status.classList.toggle('is-exiting', phase === 'exiting');
    els.status.classList.toggle('is-clear', phase === 'level-clear' || phase === 'complete');
    els.status.classList.toggle('is-paused', paused);
    els.statusText.textContent = paused
      ? '已暂停'
      : phase === 'exiting'
        ? '出口畅通 · 红车驶离中'
        : phase === 'level-clear'
          ? '出口畅通 · 已通关'
          : phase === 'complete'
            ? '全部通关'
            : '让红车从右边开出去';
  }

  function clearHint() {
    hintMove = null;
  }

  /* ------------------------------- auto exit ------------------------------- */

  function checkInitialExit() {
    if (phase === 'playing' && rushExitClear(state)) {
      pendingAutoExitAt = animClock + (qaSpeed > 1 ? 0.05 : 0.55);
    } else {
      pendingAutoExitAt = null;
    }
  }

  function beginAutoExit() {
    if (phase !== 'playing') return;
    const red = state.cars.find((car) => car.isRed);
    if (!red || !rushExitClear(state)) return;

    phase = 'exiting';
    press = null;
    selectedCarId = null;
    blockedIds = new Set();
    clearHint();
    pendingAutoExitAt = null;

    const v = visual.get(red.id) || { row: red.row, col: red.col };
    const fromCx = BOARD_X + (v.col + red.length / 2) * CELL;
    const cy = BOARD_Y + (v.row + 0.5) * CELL;
    const redW = red.length * CELL - 14;
    const endCx = W + redW / 2 + 46;
    const gateX = BOARD_R + 62;
    const duration = (REDUCED_MOTION ? 0.34 : EXIT_BASE_DURATION) / Math.max(1, qaSpeed);

    // time at which the front bumper crosses the gate, for the flash + sparks
    const need = gateX - redW / 2;
    const span = endCx - fromCx;
    let crossQ = 0;
    if (need > fromCx && span > 0) {
      const ratio = clamp01((need - fromCx) / span);
      // inverse of eased = q * (0.55 + 0.45 * q)
      crossQ = clamp01((-0.55 + Math.sqrt(0.55 * 0.55 + 4 * 0.45 * ratio)) / (2 * 0.45));
    }

    exitAnim = {
      startClock: animClock,
      duration,
      fromCx,
      endCx,
      cy,
      redW,
      redH: CELL - 18,
      gateX,
      crossT: EXIT_ANTICIPATION + crossQ * (1 - EXIT_ANTICIPATION),
      flashed: false,
      streaks: [
        { dy: -22, off: 26, len: 46, width: 3 },
        { dy: -4, off: 8, len: 70, width: 3.5 },
        { dy: 13, off: 34, len: 52, width: 3 },
        { dy: 28, off: 14, len: 40, width: 2.5 },
      ],
    };
    visual.set(red.id, { row: red.row, col: red.col });
    spawnDust(fromCx - redW / 2 + 8, cy, 10);

    els.hint.textContent = '出口畅通，红车自动驶出——不用再拖它了。';
    ctx.playSfx('whoosh');
    updateHud();
  }

  function exitCarX() {
    if (!exitAnim) return 0;
    const t = clamp01((animClock - exitAnim.startClock) / exitAnim.duration);
    if (t < EXIT_ANTICIPATION) {
      return exitAnim.fromCx - 8 * Math.sin((t / EXIT_ANTICIPATION) * Math.PI);
    }
    const q = clamp01((t - EXIT_ANTICIPATION) / (1 - EXIT_ANTICIPATION));
    const eased = q * (0.55 + 0.45 * q);
    return exitAnim.fromCx + (exitAnim.endCx - exitAnim.fromCx) * eased;
  }

  function stepExit() {
    if (!exitAnim) return;
    const t = (animClock - exitAnim.startClock) / exitAnim.duration;
    if (!exitAnim.flashed && t >= exitAnim.crossT) {
      exitAnim.flashed = true;
      spawnSparks(exitAnim.gateX, exitAnim.cy, 18);
      ctx.playSfx('sparkle');
    }
    if (t >= 1) finishExit();
  }

  function finishExit() {
    if (phase !== 'exiting' || !exitAnim) return;
    exitAnim = null;
    phase = 'level-clear';
    showLevelClear();
  }

  function showLevelClear() {
    if (levelAwarded) return;
    if (phase !== 'exiting' && phase !== 'level-clear') return;
    levelAwarded = true;
    phase = 'level-clear';

    const finalLevel = levelIndex >= LEVEL_TOTAL - 1;
    const bonus = 260 + Math.max(0, 32 - moves) * 10 + hintsLeft * 20;
    score += bonus;

    if (finalLevel) {
      phase = 'complete';
      ctx.onFinish(score, true);
    } else {
      ctx.onProgress?.(score, false);
    }
    ctx.playSfx(finalLevel ? 'win' : 'chain');
    els.hint.textContent = finalLevel ? '999 关全部通关！' : '出口畅通，红车自动驶离。';
    updateHud();

    els.overlay.innerHTML = resultMarkup(finalLevel, bonus, levelIndex, score, moves);
    els.overlay.querySelector('#rush-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#rush-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#rush-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    (els.overlay.querySelector('#rush-next') || els.overlay.querySelector('#rush-again'))?.focus();
  }

  /* ------------------------------- level load ------------------------------- */

  function loadLevel(index) {
    levelIndex = clamp(index, 0, LEVEL_TOTAL - 1);
    state = createRushLevel(ctx.mode, levelIndex, Math.random);
    moves = 0;
    hintsLeft = 3;
    clearHint();
    phase = 'playing';
    levelAwarded = false;
    press = null;
    selectedCarId = null;
    blockedIds = new Set();
    blockedUntil = 0;
    pendingAutoExitAt = null;
    exitAnim = null;
    particles = [];
    els.overlay.innerHTML = '';
    els.hint.textContent = DEFAULT_HINT;
    els.status.classList.remove('is-exiting', 'is-clear', 'is-paused');
    syncVisual(true);
    buildFloor(state.exitRow);
    updateHud();
    checkInitialExit();
  }

  /* ------------------------------- interaction ------------------------------- */

  function pointerToBoard(event) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function cellFromPoint(point) {
    if (!point) return null;
    const col = Math.floor((point.x - BOARD_X) / CELL);
    const row = Math.floor((point.y - BOARD_Y) / CELL);
    if (row < 0 || row >= RUSH_SIZE || col < 0 || col >= RUSH_SIZE) return null;
    return { row, col };
  }

  function carAt(point) {
    const cell = cellFromPoint(point);
    if (!cell) return null;
    return (
      state.cars.find((car) =>
        rushCarCells(car).some((item) => item.row === cell.row && item.col === cell.col),
      ) || null
    );
  }

  function optionForClick(car, cell) {
    const options = rushMoveOptions(state, car.id);
    if (!options.length) return null;
    if (car.orientation === 'h') {
      if (cell.row !== car.row) return null;
      if (cell.col >= car.col + car.length) {
        const right = options.filter((option) => option.col > car.col);
        if (!right.length) return null;
        const desired = cell.col - car.length + 1;
        return right.reduce((best, option) =>
          Math.abs(option.col - desired) < Math.abs(best.col - desired) ? option : best,
        );
      }
      if (cell.col < car.col) {
        const left = options.filter((option) => option.col < car.col);
        if (!left.length) return null;
        return left.reduce((best, option) =>
          Math.abs(option.col - cell.col) < Math.abs(best.col - cell.col) ? option : best,
        );
      }
      return null;
    }
    if (cell.col !== car.col) return null;
    if (cell.row >= car.row + car.length) {
      const down = options.filter((option) => option.row > car.row);
      if (!down.length) return null;
      const desired = cell.row - car.length + 1;
      return down.reduce((best, option) =>
        Math.abs(option.row - desired) < Math.abs(best.row - desired) ? option : best,
      );
    }
    if (cell.row < car.row) {
      const up = options.filter((option) => option.row < car.row);
      if (!up.length) return null;
      return up.reduce((best, option) =>
        Math.abs(option.row - cell.row) < Math.abs(best.row - cell.row) ? option : best,
      );
    }
    return null;
  }

  function commitMove(carId, row, col) {
    if (phase !== 'playing') return false;
    const next = moveRushCar(state, carId, row, col);
    if (!next) return false;
    state = next;
    moves += 1;
    clearHint();
    selectedCarId = null;
    blockedIds = new Set();
    ctx.playSfx('pop');
    updateHud();
    if (rushExitClear(state)) {
      beginAutoExit();
    } else {
      els.hint.textContent = DEFAULT_HINT;
    }
    return true;
  }

  function showHint() {
    if (phase !== 'playing' || paused || hintsLeft <= 0) return;
    const move = rushHint(state);
    if (!move) {
      ctx.toast('这一步好像没有可走的车了，试试重新开始');
      return;
    }
    hintMove = move;
    selectedCarId = null;
    hintsLeft -= 1;
    ctx.playSfx('select');
    const car = state.cars.find((item) => item.id === move.carId);
    if (car) {
      const horizontal = car.orientation === 'h';
      const delta = horizontal ? move.col - car.col : move.row - car.row;
      const dir = horizontal ? (delta > 0 ? '右' : '左') : delta > 0 ? '下' : '上';
      els.hint.textContent = `把高亮的车向${dir}移动 ${Math.abs(delta)} 格到绿色虚线框；拖过去或点一下都行。`;
    } else {
      els.hint.textContent = '高亮的车可以拖到绿色虚线框的位置。';
    }
    updateHud();
  }

  function handleClick(p) {
    const cell = p.cell;
    const car = p.carId != null ? state.cars.find((item) => item.id === p.carId) : null;

    if (car) {
      if (selectedCarId === car.id) {
        selectedCarId = null;
        els.hint.textContent = DEFAULT_HINT;
        ctx.playSfx('tick');
        return;
      }
      if (car.isRed) {
        selectedCarId = null;
        const blockers = rushExitBlockers(state);
        if (blockers.length) {
          blockedIds = new Set(blockers.map((item) => item.id));
          blockedUntil = animClock + 2.2;
          els.hint.textContent = `红车被挡住了：先把高亮的 ${blockers.length} 辆车挪开，红车就能自动驶出。`;
          ctx.playSfx('tick');
        } else if (rushExitClear(state)) {
          beginAutoExit();
        }
        return;
      }
      selectedCarId = car.id;
      const options = rushMoveOptions(state, car.id);
      els.hint.textContent = options.length
        ? `已选中这辆车：点同一${car.orientation === 'h' ? '排' : '列'}的空位移动，或直接拖动。`
        : '这辆车暂时动不了，先把挡着它的车挪开。';
      ctx.playSfx('select');
      return;
    }

    // clicked an empty cell: a click inside the hinted slot executes the hint
    if (cell && hintMove) {
      const hintedCar = state.cars.find((item) => item.id === hintMove.carId);
      if (
        hintedCar &&
        rushCarCells({ ...hintedCar, row: hintMove.row, col: hintMove.col }).some(
          (item) => item.row === cell.row && item.col === cell.col,
        )
      ) {
        commitMove(hintMove.carId, hintMove.row, hintMove.col);
        return;
      }
    }

    // otherwise slide the selected car toward the clicked cell in its lane
    if (selectedCarId == null || !cell) {
      selectedCarId = null;
      return;
    }
    const selected = state.cars.find((item) => item.id === selectedCarId);
    if (!selected) {
      selectedCarId = null;
      return;
    }
    const option = optionForClick(selected, cell);
    if (!option) {
      selectedCarId = null;
      els.hint.textContent = DEFAULT_HINT;
      ctx.playSfx('tick');
      return;
    }
    commitMove(selected.id, option.row, option.col);
  }

  function onPointerDown(event) {
    if (phase !== 'playing' || paused) return;
    if (event.button && event.button !== 0) return;
    event.preventDefault();
    const point = pointerToBoard(event);
    const car = carAt(point);
    press = {
      pointerId: event.pointerId,
      carId: car ? car.id : null,
      cell: cellFromPoint(point),
      startX: event.clientX,
      startY: event.clientY,
      startLevel: state,
      moved: false,
    };
    els.canvas.setPointerCapture?.(event.pointerId);
    if (car) ctx.playSfx('select');
  }

  function onPointerMove(event) {
    if (!press || phase !== 'playing' || paused) return;
    if (event.pointerId !== press.pointerId) return;
    if (!press.carId) return;
    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    if (!press.moved && Math.hypot(dx, dy) < 6) return;
    const car = press.startLevel.cars.find((item) => item.id === press.carId);
    if (!car) return;
    const options = rushMoveOptions(press.startLevel, car.id);
    const start = { row: car.row, col: car.col };
    const candidates = [start, ...options];
    const rect = els.canvas.getBoundingClientRect();
    const cellPx = CELL * (rect.width / W);
    let target;
    if (car.orientation === 'h') {
      const desired = car.col + Math.round(dx / cellPx);
      target = candidates.reduce((best, option) =>
        Math.abs(option.col - desired) < Math.abs(best.col - desired) ? option : best,
      );
    } else {
      const desired = car.row + Math.round(dy / cellPx);
      target = candidates.reduce((best, option) =>
        Math.abs(option.row - desired) < Math.abs(best.row - desired) ? option : best,
      );
    }
    if (target.row === start.row && target.col === start.col) {
      if (press.moved) {
        state = press.startLevel;
        press.moved = false;
        updateHud();
      }
      return;
    }
    const next = moveRushCar(press.startLevel, car.id, target.row, target.col);
    if (!next) return;
    state = next;
    if (!press.moved) {
      press.moved = true;
      selectedCarId = null;
      blockedIds = new Set();
      clearHint();
    }
    updateHud();
  }

  function onPointerUp(event) {
    if (!press) return;
    if (event.pointerId !== undefined && event.pointerId !== press.pointerId) return;
    const p = press;
    press = null;
    if (phase !== 'playing') return;
    if (p.moved) {
      moves += 1;
      clearHint();
      selectedCarId = null;
      blockedIds = new Set();
      updateHud();
      if (rushExitClear(state)) {
        beginAutoExit();
      } else {
        ctx.playSfx('pop');
        els.hint.textContent = DEFAULT_HINT;
      }
      return;
    }
    handleClick(p);
  }

  function onPointerCancel(event) {
    if (!press) return;
    if (event.pointerId !== undefined && event.pointerId !== press.pointerId) return;
    const p = press;
    press = null;
    if (p.moved) {
      state = p.startLevel;
      updateHud();
    }
  }

  function onKeyDown(event) {
    if (document.body.classList.contains('modal-open')) return;
    const target = event.target;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    const key = event.key.toLowerCase();
    if (key === 'h') {
      showHint();
    } else if (key === 'escape') {
      selectedCarId = null;
      blockedIds = new Set();
      els.hint.textContent = DEFAULT_HINT;
    }
  }

  /* --------------------------------- draw --------------------------------- */

  function paintExitMotion(c) {
    if (!exitAnim || phase !== 'exiting') return;
    const t = clamp01((animClock - exitAnim.startClock) / exitAnim.duration);
    const q = clamp01((t - EXIT_ANTICIPATION) / (1 - EXIT_ANTICIPATION));
    if (q <= 0.02) return;
    const cx = exitCarX();
    const { cy, redW, redH, crossT } = exitAnim;

    // warm trail behind the hero car
    const trail = c.createLinearGradient(cx - redW * 1.9, 0, cx - redW * 0.45, 0);
    trail.addColorStop(0, 'rgba(255, 128, 86, 0)');
    trail.addColorStop(1, `rgba(255, 150, 100, ${0.22 * q})`);
    c.fillStyle = trail;
    roundRect(c, cx - redW * 1.9, cy - redH / 2 - 6, redW * 1.45, redH + 12, 26);
    c.fill();

    // speed lines
    c.save();
    c.lineCap = 'round';
    for (const s of exitAnim.streaks) {
      const sx = cx - redW * 0.58 - s.off;
      const len = s.len * (0.5 + q * 0.9);
      c.strokeStyle = `rgba(255, 242, 222, ${0.26 * q})`;
      c.lineWidth = s.width;
      c.beginPath();
      c.moveTo(sx, cy + s.dy);
      c.lineTo(sx - len, cy + s.dy);
      c.stroke();
    }
    c.restore();

    // gate flash when the nose crosses the exit
    if (t >= crossT) {
      const flash = Math.max(0, 1 - (t - crossT) / 0.2);
      if (flash > 0) {
        const fx = exitAnim.gateX;
        const fy = exitAnim.cy;
        const burst = c.createRadialGradient(fx, fy, 4, fx, fy, 130);
        burst.addColorStop(0, `rgba(244, 255, 214, ${0.62 * flash})`);
        burst.addColorStop(0.5, `rgba(210, 244, 168, ${0.28 * flash})`);
        burst.addColorStop(1, 'rgba(210, 244, 168, 0)');
        c.fillStyle = burst;
        c.fillRect(fx - 140, fy - 130, 280, 260);
      }
    }
  }

  function draw() {
    g.clearRect(0, 0, W, H);
    g.drawImage(floorCanvas, 0, 0, W, H);

    const red = state.cars.find((car) => car.isRed);
    const exitGlow =
      phase === 'exiting' ? 1 : phase === 'playing' && rushExitClear(state) ? 0.65 : 0;
    paintExitFx(g, state.exitRow, animClock, exitGlow);
    paintExitMotion(g);

    const selected =
      selectedCarId != null ? state.cars.find((car) => car.id === selectedCarId) : null;
    if (selected && phase === 'playing') {
      const options = rushMoveOptions(state, selected.id);
      paintReachable(g, selected, options, animClock);
    }

    const hintCar = hintMove ? state.cars.find((car) => car.id === hintMove.carId) : null;
    if (hintCar && phase === 'playing') {
      const targetBox = carScreenBox(hintCar, hintMove.row, hintMove.col);
      paintSlot(g, targetBox, { color: '201, 240, 168', time: animClock, strong: true });
      const src = visual.get(hintCar.id) || hintCar;
      const sx = BOARD_X + (src.col + (hintCar.orientation === 'h' ? hintCar.length / 2 : 0.5)) * CELL;
      const sy = BOARD_Y + (src.row + (hintCar.orientation === 'v' ? hintCar.length / 2 : 0.5)) * CELL;
      paintArrow(
        g,
        sx,
        sy,
        targetBox.x + targetBox.w / 2,
        targetBox.y + targetBox.h / 2,
        'rgba(201, 240, 168, 0.9)',
        animClock,
      );
    }

    // cars: everything else first, the red hero on top
    for (const car of state.cars) {
      if (car.isRed) continue;
      const v = visual.get(car.id) || { row: car.row, col: car.col };
      const cx = BOARD_X + (v.col + (car.orientation === 'h' ? car.length / 2 : 0.5)) * CELL;
      const cy = BOARD_Y + (v.row + (car.orientation === 'v' ? car.length / 2 : 0.5)) * CELL;
      paintCar(g, car, cx, cy, {
        dragging: Boolean(press && press.moved && press.carId === car.id),
        glow: blockedIds.has(car.id),
      });
    }

    if (red && phase !== 'level-clear' && phase !== 'complete') {
      if (phase === 'exiting' && exitAnim) {
        paintCar(g, red, exitCarX(), exitAnim.cy, { glow: true });
      } else {
        const v = visual.get(red.id) || { row: red.row, col: red.col };
        const cx = BOARD_X + (v.col + red.length / 2) * CELL;
        const cy = BOARD_Y + (v.row + 0.5) * CELL;
        paintCar(g, red, cx, cy, { glow: rushExitClear(state) });
      }
    }

    // selection / drag / hint / blocked rings
    if (selected && phase === 'playing') {
      const v = visual.get(selected.id) || selected;
      paintCarRing(g, carScreenBox(selected, v.row, v.col), {
        color: '#ffe39a',
        dash: [10, 7],
        lineWidth: 3,
        glow: 16,
        time: animClock,
        alpha: 0.95,
      });
    }
    if (press && press.moved && press.carId != null) {
      const car = state.cars.find((item) => item.id === press.carId);
      if (car) {
        const v = visual.get(car.id) || car;
        paintCarRing(g, carScreenBox(car, v.row, v.col), {
          color: '#ffe9b4',
          lineWidth: 3,
          glow: 18,
          alpha: 0.85,
        });
      }
    }
    if (hintCar && phase === 'playing') {
      const v = visual.get(hintCar.id) || hintCar;
      paintCarRing(g, carScreenBox(hintCar, v.row, v.col), {
        color: '#c9f0a8',
        dash: [12, 8],
        lineWidth: 3.2,
        glow: 18,
        time: animClock,
      });
    }
    if (blockedIds.size && phase === 'playing') {
      for (const id of blockedIds) {
        const car = state.cars.find((item) => item.id === id);
        if (!car) continue;
        const v = visual.get(car.id) || car;
        const pulse = 0.55 + 0.35 * Math.sin(animClock * 6);
        paintCarRing(g, carScreenBox(car, v.row, v.col), {
          color: `rgba(255, 128, 96, ${pulse})`,
          lineWidth: 3,
          glow: 16,
        });
      }
    }

    paintParticles(g);
  }

  /* -------------------------------- loop -------------------------------- */

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (paused) {
      draw();
      return;
    }
    animClock += dt;
    stepVisual(dt);
    stepParticles(dt);
    if (phase === 'playing' && pendingAutoExitAt !== null && !press && animClock >= pendingAutoExitAt) {
      pendingAutoExitAt = null;
      beginAutoExit();
    }
    if (phase === 'exiting') stepExit();
    if (blockedIds.size && animClock >= blockedUntil) blockedIds = new Set();
    draw();
  }

  /* ------------------------------ listeners ------------------------------ */

  els.canvas.addEventListener('pointerdown', onPointerDown);
  els.canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKeyDown);
  els.hintBtn.addEventListener('click', showHint);
  els.restart.addEventListener('click', () => ctx.restart());

  /* ------------------------------- boot ------------------------------- */

  syncVisual(true);
  buildFloor(state.exitRow);
  updateHud();
  checkInitialExit();
  draw();
  raf = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    },
    pause() {
      paused = true;
      updateHud();
    },
    resume() {
      paused = false;
      lastFrame = performance.now();
      updateHud();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      levelIndex,
      score,
      moves,
      hintsLeft,
      phase,
      paused,
      solved: rushExitClear(state),
      exitClear: rushExitClear(state),
      redAtEdge: rushIsSolved(state),
      redCol: state.cars.find((car) => car.isRed)?.col ?? null,
      selectedCarId,
      exitAnimating: phase === 'exiting',
      blockers: rushExitBlockers(state).map((car) => car.id),
      cars: state.cars.map((car) => ({ ...car })),
    });
    handle.debugSolve = () => {
      if (phase !== 'playing') return false;
      const result = solveRushLevel(state, 100000);
      if (!result.solved) return false;
      for (const step of result.path) {
        const next = moveRushCar(state, step.carId, step.row, step.col);
        if (!next) return false;
        state = next;
        moves += 1;
      }
      clearHint();
      selectedCarId = null;
      press = null;
      blockedIds = new Set();
      syncVisual(qaSpeed > 1);
      updateHud();
      if (rushExitClear(state)) beginAutoExit();
      return true;
    };
  }

  return handle;
}
