import {
  TETRIS_HEIGHT,
  TETRIS_WIDTH,
  advanceTetrisTime,
  createTetrisState,
  getTetrisGhostY,
  hardDropTetris,
  moveTetris,
  stepTetrisDown,
  tryRotateTetris,
} from '../logic/tetris.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const CELL = 30;
const W = TETRIS_WIDTH * CELL;
const H = TETRIS_HEIGHT * CELL;
const NEXT_W = 112;
const NEXT_H = 226;

const COLORS = {
  I: ['#85dce2', '#3797a3'],
  O: ['#f4d26f', '#bd8f32'],
  T: ['#b798e8', '#7955ad'],
  S: ['#97cf88', '#4d8a53'],
  Z: ['#ec8371', '#b55245'],
  J: ['#7f9fe0', '#4869a6'],
  L: ['#efa85e', '#b97239'],
};

function template() {
  return `
    <div class="tetris-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap tetris-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="tetris-score">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 消行 <strong id="tetris-lines">0</strong></span>
                <span class="hud-pill">${icon('bolt', 15)} 等级 <strong id="tetris-level">1</strong></span>
                <span class="hud-pill">${icon('flame', 15)} 连消 <strong id="tetris-combo">×0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="tetris-status" id="tetris-status">方块正在下落</span>
            </div>
            <div class="tetris-board-wrap">
              <canvas id="tetris-canvas" class="tetris-canvas" role="img" aria-label="俄罗斯方块棋盘：用方向键移动和旋转方块"></canvas>
              <div id="tetris-overlay"></div>
            </div>
            <div class="tetris-controls" role="group" aria-label="方块操作">
              <button class="tetris-key" type="button" data-action="left" aria-label="左移">${icon('arrow-left', 22)}</button>
              <button class="tetris-key tetris-key--wide" type="button" data-action="rotate" aria-label="旋转方块">${icon('restart', 20)}<span>旋转</span></button>
              <button class="tetris-key" type="button" data-action="right" aria-label="右移">${icon('arrow-right', 22)}</button>
              <button class="tetris-key" type="button" data-action="down" aria-label="向下软降">${icon('arrow-down', 22)}</button>
              <button class="tetris-key tetris-key--drop" type="button" data-action="drop" aria-label="落到底部">落底</button>
            </div>
            <p class="tetris-hint" id="tetris-hint">方向键移动，↑ 或 X 旋转，空格落底。手机上直接点下方按钮。</p>
          </section>
          <div class="tetris-actions">
            <button class="btn btn--ghost" id="tetris-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <p>方块落下后不会等太久：越往下，越要先看清落点。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel tetris-next-panel">
            <p class="panel__eyebrow">${icon('eye', 15)} 接下来</p>
            <canvas id="tetris-next" class="tetris-next" role="img" aria-label="接下来三个方块"></canvas>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一局</p>
            <p class="panel__text">一次消掉越多行，分数越高；连续消行还有连击加成。每消 8 行升一级，方块会越落越快。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="tetris-steps">
              <li><span>01</span><p>左右移动方块，让它们拼成完整的一行。</p></li>
              <li><span>02</span><p>旋转方块，找到最合适的落点；虚线是落底预览。</p></li>
              <li><span>03</span><p>拼满一行就会消除并得分；一次消多行更划算。</p></li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function roundRect(g, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + width, y, x + width, y + height, r);
  g.arcTo(x + width, y + height, x, y + height, r);
  g.arcTo(x, y + height, x, y, r);
  g.arcTo(x, y, x + width, y, r);
  g.closePath();
}

function drawBlock(g, px, py, type, size = CELL, alpha = 1, ghost = false) {
  const colors = COLORS[type] || COLORS.T;
  g.save();
  g.globalAlpha = alpha;
  const inset = 2;
  const x = px + inset;
  const y = py + inset;
  const width = size - inset * 2;
  const height = size - inset * 2;
  if (ghost) {
    g.strokeStyle = 'rgba(236, 247, 237, 0.38)';
    g.lineWidth = 2;
    roundRect(g, x, y, width, height, 7);
    g.stroke();
    g.restore();
    return;
  }
  const gradient = g.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  g.fillStyle = gradient;
  roundRect(g, x, y, width, height, 7);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.28)';
  roundRect(g, x + 4, y + 4, width - 8, Math.max(4, height * 0.2), 4);
  g.fill();
  g.fillStyle = 'rgba(20, 32, 34, 0.18)';
  roundRect(g, x + 5, y + height - 8, width - 10, 4, 2);
  g.fill();
  g.restore();
}

function drawNextPreview(g, state) {
  g.clearRect(0, 0, NEXT_W, NEXT_H);
  const gradient = g.createLinearGradient(0, 0, 0, NEXT_H);
  gradient.addColorStop(0, 'rgba(31, 53, 58, 0.92)');
  gradient.addColorStop(1, 'rgba(22, 37, 43, 0.96)');
  g.fillStyle = gradient;
  roundRect(g, 0, 0, NEXT_W, NEXT_H, 20);
  g.fill();
  const types = state.queue.slice(0, 3);
  types.forEach((type, index) => {
    const piece = state.queue.length ? type : null;
    if (!piece) return;
    const matrix = createPreviewMatrix(type);
    const cells = [];
    matrix.forEach((row, r) => row.forEach((value, c) => {
      if (value) cells.push({ r, c });
    }));
    const minR = Math.min(...cells.map((cell) => cell.r));
    const maxR = Math.max(...cells.map((cell) => cell.r));
    const minC = Math.min(...cells.map((cell) => cell.c));
    const maxC = Math.max(...cells.map((cell) => cell.c));
    const size = 14;
    const width = (maxC - minC + 1) * size;
    const height = (maxR - minR + 1) * size;
    const left = (NEXT_W - width) / 2;
    const top = 14 + index * 70 + (56 - height) / 2;
    for (const cell of cells) {
      drawBlock(g, left + (cell.c - minC) * size, top + (cell.r - minR) * size, type, size, 1);
    }
  });
}

function createPreviewMatrix(type) {
  // Kept local so the preview canvas does not need to know rotation state.
  const shapes = {
    I: [[1, 1, 1, 1]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1]],
    S: [[0, 1, 1], [1, 1, 0]],
    Z: [[1, 1, 0], [0, 1, 1]],
    J: [[1, 0, 0], [1, 1, 1]],
    L: [[0, 0, 1], [1, 1, 1]],
  };
  return shapes[type] || shapes.T;
}

export function mountTetris(root, ctx) {
  let state = createTetrisState(ctx.mode);
  let paused = false;
  let finished = false;
  let destroyed = false;
  let lastFrame = performance.now();
  let raf = 0;
  let flashRows = [];
  let particles = [];
  let flashTimer = 0;
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#tetris-canvas'),
    next: root.querySelector('#tetris-next'),
    overlay: root.querySelector('#tetris-overlay'),
    score: root.querySelector('#tetris-score'),
    lines: root.querySelector('#tetris-lines'),
    level: root.querySelector('#tetris-level'),
    combo: root.querySelector('#tetris-combo'),
    status: root.querySelector('#tetris-status'),
    hint: root.querySelector('#tetris-hint'),
    restart: root.querySelector('#tetris-restart'),
  };
  const g = els.canvas.getContext('2d');
  const nextG = els.next.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  els.next.width = NEXT_W * dpr;
  els.next.height = NEXT_H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  nextG.setTransform(dpr, 0, 0, dpr, 0, 0);

  function updateHud() {
    els.score.textContent = formatScore(state.score);
    els.lines.textContent = state.lines;
    els.level.textContent = state.level;
    els.combo.textContent = `×${state.combo}`;
    els.status.textContent = paused ? '已暂停' : state.status === 'over' ? '本局结束' : '方块正在下落';
  }

  function addParticles(rows) {
    for (const row of rows) {
      for (let i = 0; i < 8; i += 1) {
        particles.push({
          x: Math.random() * W,
          y: row * CELL + CELL / 2,
          vx: (Math.random() - 0.5) * 120,
          vy: -40 - Math.random() * 110,
          size: 2 + Math.random() * 3.5,
          color: ['#f1cf72', '#9ed8c0', '#ef9b7c', '#bca5e6'][Math.floor(Math.random() * 4)],
          ttl: 0.45 + Math.random() * 0.3,
          max: 0.75,
        });
      }
    }
  }

  function updateEffects(dt) {
    flashRows = flashRows.map((row) => ({ ...row, ttl: row.ttl - dt })).filter((row) => row.ttl > 0);
    particles = particles.map((particle) => ({
      ...particle,
      x: particle.x + particle.vx * dt,
      y: particle.y + particle.vy * dt,
      vy: particle.vy + 260 * dt,
      ttl: particle.ttl - dt,
    })).filter((particle) => particle.ttl > 0);
  }

  function handleDropResult(result) {
    if (!result) return;
    if (result.cleared > 0) {
      flashRows = result.clearedRows.map((row) => ({ row, ttl: 0.34, max: 0.34 }));
      addParticles(result.clearedRows);
      flashTimer = 0.34;
      ctx.playSfx(result.cleared >= 3 ? 'sparkle' : 'chain');
      els.hint.textContent = result.cleared >= 4
        ? '四行齐消！这一手很漂亮。'
        : result.cleared >= 2
          ? `一次消掉 ${result.cleared} 行，连消 ×${state.combo}。`
          : `消掉一行，连消 ×${state.combo}。`;
      if (result.levelUp) ctx.toast('升级！现在落得更快了');
    } else if (result.locked) {
      ctx.playSfx('click');
    }
    if (result.gameOver || state.status === 'over') {
      window.setTimeout(finishGame, 160);
    }
    updateHud();
  }

  function finishGame() {
    if (finished) return;
    finished = true;
    ctx.onFinish(state.score, false);
    ctx.playSfx('fail');
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="tetris-result-title">
          <span class="result-card__icon is-lose">${icon('grid', 28)}</span>
          <h2 id="tetris-result-title">方块堆到顶了</h2>
          <p class="result-card__desc">先留出空间给长条和方块，别让中间出现太高的小坑。下一次，试着一次消两行。</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(state.score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${state.lines}</strong><span>消除行数</span></div>
            <div class="result-card__stat"><strong>${state.level}</strong><span>到达等级</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, state.score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="tetris-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="tetris-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#tetris-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#tetris-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#tetris-again')?.focus();
  }

  function doAction(action) {
    if (finished || paused || state.status !== 'playing') return;
    if (action === 'left' || action === 'right') {
      if (moveTetris(state, action === 'left' ? -1 : 1)) ctx.playSfx('click');
      return;
    }
    if (action === 'rotate') {
      if (tryRotateTetris(state, 1)) ctx.playSfx('select');
      return;
    }
    if (action === 'down') {
      handleDropResult(stepTetrisDown(state, { soft: true }));
      return;
    }
    if (action === 'drop') {
      ctx.playSfx('whoosh');
      handleDropResult(hardDropTetris(state));
    }
  }

  function drawBoard() {
    const background = g.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#1e3035');
    background.addColorStop(1, '#132127');
    g.fillStyle = background;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let row = 0; row < TETRIS_HEIGHT; row += 1) {
      for (let col = 0; col < TETRIS_WIDTH; col += 1) {
        if ((row + col) % 2 === 0) g.fillRect(col * CELL, row * CELL, CELL, CELL);
      }
    }
    g.strokeStyle = 'rgba(197, 224, 204, 0.09)';
    g.lineWidth = 1;
    for (let col = 1; col < TETRIS_WIDTH; col += 1) {
      g.beginPath();
      g.moveTo(col * CELL, 0);
      g.lineTo(col * CELL, H);
      g.stroke();
    }
    for (let row = 1; row < TETRIS_HEIGHT; row += 1) {
      g.beginPath();
      g.moveTo(0, row * CELL);
      g.lineTo(W, row * CELL);
      g.stroke();
    }
    for (let row = 0; row < TETRIS_HEIGHT; row += 1) {
      for (let col = 0; col < TETRIS_WIDTH; col += 1) {
        const type = state.board[row][col];
        if (type) drawBlock(g, col * CELL, row * CELL, type);
      }
    }
    if (state.active) {
      const ghostY = getTetrisGhostY(state);
      if (ghostY !== null && ghostY !== state.active.y) {
        for (let row = 0; row < state.active.matrix.length; row += 1) {
          for (let col = 0; col < state.active.matrix[row].length; col += 1) {
            if (state.active.matrix[row][col]) {
              drawBlock(g, (state.active.x + col) * CELL, (ghostY + row) * CELL, state.active.type, CELL, 0.72, true);
            }
          }
        }
      }
      for (let row = 0; row < state.active.matrix.length; row += 1) {
        for (let col = 0; col < state.active.matrix[row].length; col += 1) {
          if (state.active.matrix[row][col]) {
            drawBlock(g, (state.active.x + col) * CELL, (state.active.y + row) * CELL, state.active.type);
          }
        }
      }
    }
    for (const flash of flashRows) {
      const alpha = Math.max(0, flash.ttl / flash.max);
      g.fillStyle = `rgba(255, 249, 214, ${alpha * 0.42})`;
      g.fillRect(0, flash.row * CELL, W, CELL);
    }
    for (const particle of particles) {
      g.globalAlpha = Math.max(0, particle.ttl / particle.max);
      g.fillStyle = particle.color;
      g.beginPath();
      g.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255, 255, 255, 0.14)';
    g.fillRect(0, 0, W, 3);
  }

  function drawNext() {
    drawNextPreview(nextG, state);
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!paused && !finished) {
      if (state.status === 'playing' && advanceTetrisTime(state, dt)) {
        handleDropResult(stepTetrisDown(state));
      }
      updateEffects(dt);
    }
    drawBoard();
    drawNext();
  }

  function onKeyDown(event) {
    if (finished || paused || document.body.classList.contains('modal-open')) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(event.key)) event.preventDefault();
    if (event.key === 'ArrowLeft') doAction('left');
    else if (event.key === 'ArrowRight') doAction('right');
    else if (event.key === 'ArrowDown') doAction('down');
    else if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'x') doAction('rotate');
    else if (event.key === ' ') doAction('drop');
    else if (event.key.toLowerCase() === 'z') {
      if (!finished && !paused && state.status === 'playing' && tryRotateTetris(state, -1)) ctx.playSfx('select');
    }
  }

  function onControlClick(event) {
    const button = event.target.closest('[data-action]');
    if (button) doAction(button.dataset.action);
  }

  root.querySelector('.tetris-controls').addEventListener('click', onControlClick);
  window.addEventListener('keydown', onKeyDown);
  els.restart.addEventListener('click', () => ctx.restart());

  updateHud();
  drawBoard();
  drawNext();
  raf = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      root.querySelector('.tetris-controls')?.removeEventListener('click', onControlClick);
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
      score: state.score,
      lines: state.lines,
      level: state.level,
      combo: state.combo,
      status: state.status,
      active: state.active ? { ...state.active, matrix: state.active.matrix.map((row) => [...row]) } : null,
      queue: [...state.queue],
      paused,
      finished,
    });
    handle.debugAction = (action) => {
      doAction(action);
      return state.status;
    };
    handle.debugSetState = (patch) => {
      Object.assign(state, patch);
      return state;
    };
  }
  return handle;
}
