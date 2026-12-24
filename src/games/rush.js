import {
  RUSH_SIZE,
  createRushLevel,
  moveRushCar,
  rushCarCells,
  rushHint,
  rushIsSolved,
  rushMoveOptions,
  solveRushLevel,
} from '../logic/rush.js';
import { icon } from '../lib/icons.js';
import { clamp, formatScore } from '../lib/utils.js';

const W = 600;
const H = 600;
const PAD = 36;
const CELL = (W - PAD * 2) / RUSH_SIZE;
const LEVEL_TOTAL = 999;

const CAR_PALETTE = [
  ['#7dc8c1', '#3d888a'],
  ['#8fb1e8', '#4a6ca9'],
  ['#e4bf6e', '#b08436'],
  ['#b598dd', '#7656a7'],
  ['#8ac783', '#4e8b54'],
  ['#e8a06b', '#b36a39'],
  ['#d89bc0', '#9b5f86'],
  ['#a9c7cf', '#5e8890'],
  ['#c7b477', '#8e7b45'],
  ['#92b2d8', '#4f76a3'],
];

function template() {
  return `
    <div class="rush-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap rush-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="rush-score">0</strong></span>
                <span class="hud-pill">${icon('swords', 15)} 步数 <strong id="rush-moves">0</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="rush-level">1</strong> / ${LEVEL_TOTAL}</span>
              </div>
              <span class="hud-spacer"></span>
              <span class="rush-status" id="rush-status">让红色小车从右边开出去</span>
            </div>
            <div class="rush-board-wrap">
              <canvas id="rush-canvas" class="rush-canvas" role="img" aria-label="挪车逃生：拖动车辆，给红色小车让出出口"></canvas>
              <div id="rush-overlay"></div>
            </div>
            <p class="rush-hint" id="rush-hint">按住一辆车，沿着它的车身方向拖动。红色小车开到右边出口就过关。</p>
          </section>
          <div class="rush-actions">
            <button class="btn btn--ghost" id="rush-hint-btn" type="button">${icon('eye', 16)} 提示 <span class="rush-hint-count" id="rush-hint-count">3</span></button>
            <button class="btn btn--ghost" id="rush-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <p>车只能顺着自己的车身方向移动；999 关的车辆阵型都会重新随机生成。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关</p>
            <div class="arrow-goal">
              <div><strong id="rush-cars">0</strong><span>车辆</span></div>
              <div><strong id="rush-hints">3</strong><span>剩余提示</span></div>
            </div>
            <p class="panel__text">红色小车要从右边的出口开出去。其他车只能顺着自己的方向移动，别把自己堵死。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="rush-steps">
              <li><span>01</span><p>找到红色小车，它要开到右边的出口。</p></li>
              <li><span>02</span><p>按住一辆车，沿着车身方向拖动；前方被挡住就动不了。</p></li>
              <li><span>03</span><p>横车只能左右走，竖车只能上下走。</p></li>
              <li><span>04</span><p>点「提示」会标出下一步可以把哪辆车拖到哪里。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先看红色小车这一行，谁挡在它前面；再找那辆车的退路。挪车不是越远越好，留出下一辆车的转身空间更重要。</p>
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

export function mountRush(root, ctx) {
  let levelIndex = 0;
  let state = createRushLevel(ctx.mode, 0, Math.random);
  let score = 0;
  let moves = 0;
  let hintsLeft = 3;
  let hintMove = null;
  let phase = 'playing';
  let paused = false;
  let finished = false;
  let destroyed = false;
  let drag = null;
  let raf = 0;
  let lastFrame = performance.now();
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    canvas: root.querySelector('#rush-canvas'),
    overlay: root.querySelector('#rush-overlay'),
    score: root.querySelector('#rush-score'),
    moves: root.querySelector('#rush-moves'),
    level: root.querySelector('#rush-level'),
    status: root.querySelector('#rush-status'),
    hint: root.querySelector('#rush-hint'),
    hintBtn: root.querySelector('#rush-hint-btn'),
    hintCount: root.querySelector('#rush-hint-count'),
    hints: root.querySelector('#rush-hints'),
    cars: root.querySelector('#rush-cars'),
    restart: root.querySelector('#rush-restart'),
  };
  const g = els.canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  els.canvas.width = W * dpr;
  els.canvas.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  function carColor(car) {
    if (car.isRed) return ['#ed6b55', '#a8342e'];
    return CAR_PALETTE[(car.id - 2) % CAR_PALETTE.length] || CAR_PALETTE[0];
  }

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.moves.textContent = moves;
    els.level.textContent = levelIndex + 1;
    els.hintCount.textContent = hintsLeft;
    els.hints.textContent = hintsLeft;
    els.cars.textContent = state.cars.length;
    els.hintBtn.disabled = hintsLeft <= 0 || phase !== 'playing';
    els.status.textContent = paused
      ? '已暂停'
      : phase === 'level-clear'
        ? '出口畅通'
        : phase === 'complete'
          ? '全部通关'
          : '让红色小车从右边开出去';
  }

  function clearHint() {
    hintMove = null;
  }

  function showLevelClear() {
    if (phase !== 'playing' && phase !== 'clearing') return;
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
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="rush-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <h2 id="rush-result-title">${finalLevel ? '整条街都通了！' : '红色小车开出去了'}</h2>
          <p class="result-card__desc">${finalLevel ? '999 条随机街道都被你疏通了。下一轮会重新生成车辆阵型。' : '下一关的车辆阵型会重新随机生成。先找红色小车这一行最前面的那辆车。'}</p>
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
    els.overlay.querySelector('#rush-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#rush-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#rush-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    (els.overlay.querySelector('#rush-next') || els.overlay.querySelector('#rush-again'))?.focus();
  }

  function loadLevel(index) {
    levelIndex = clamp(index, 0, LEVEL_TOTAL - 1);
    state = createRushLevel(ctx.mode, levelIndex, Math.random);
    moves = 0;
    hintsLeft = 3;
    clearHint();
    phase = 'playing';
    drag = null;
    els.overlay.innerHTML = '';
    els.hint.textContent = '按住一辆车，沿着它的车身方向拖动。红色小车开到右边出口就过关。';
    updateHud();
  }

  function tryMoveCar(carId, row, col) {
    if (phase !== 'playing') return false;
    const next = moveRushCar(state, carId, row, col);
    if (!next) return false;
    state = next;
    moves += 1;
    clearHint();
    ctx.playSfx('click');
    updateHud();
    return true;
  }

  function showHint() {
    if (phase !== 'playing' || hintsLeft <= 0) return;
    const move = rushHint(state);
    if (!move) {
      ctx.toast('这一步好像没有可走的车了，试试重新开始');
      return;
    }
    hintMove = move;
    hintsLeft -= 1;
    ctx.playSfx('select');
    els.hint.textContent = '高亮的车可以拖到绿色虚线框的位置。';
    updateHud();
  }

  function pointerToBoard(event) {
    const rect = els.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  function carAt(point) {
    const col = Math.floor((point.x - PAD) / CELL);
    const row = Math.floor((point.y - PAD) / CELL);
    if (row < 0 || row >= RUSH_SIZE || col < 0 || col >= RUSH_SIZE) return null;
    return state.cars.find((car) => rushCarCells(car).some((cell) => cell.row === row && cell.col === col)) || null;
  }

  function onPointerDown(event) {
    if (phase !== 'playing' || paused) return;
    event.preventDefault();
    const car = carAt(pointerToBoard(event));
    if (!car) return;
    drag = {
      carId: car.id,
      startX: event.clientX,
      startY: event.clientY,
      startLevel: state,
      moved: false,
    };
    els.canvas.setPointerCapture?.(event.pointerId);
    ctx.playSfx('select');
  }

  function onPointerMove(event) {
    if (!drag || phase !== 'playing') return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const car = drag.startLevel.cars.find((item) => item.id === drag.carId);
    if (!car) return;
    if (Math.hypot(dx, dy) < 5 && !drag.moved) return;
    const options = rushMoveOptions(drag.startLevel, car.id);
    const start = { row: car.row, col: car.col };
    const candidates = [start, ...options];
    let target = null;
    if (car.orientation === 'h') {
      const desired = car.col + Math.round(dx / CELL);
      target = candidates.reduce((best, option) =>
        Math.abs(option.col - desired) < Math.abs(best.col - desired) ? option : best,
      );
    } else {
      const desired = car.row + Math.round(dy / CELL);
      target = candidates.reduce((best, option) =>
        Math.abs(option.row - desired) < Math.abs(best.row - desired) ? option : best,
      );
    }
    if (target.row === start.row && target.col === start.col) {
      if (drag.moved) {
        state = drag.startLevel;
        drag.moved = false;
        updateHud();
      }
      return;
    }
    const next = moveRushCar(drag.startLevel, car.id, target.row, target.col);
    if (!next) return;
    state = next;
    drag.moved = true;
    clearHint();
    updateHud();
  }

  function onPointerUp() {
    if (!drag) return;
    const wasMoved = drag.moved;
    drag = null;
    if (!wasMoved) {
      els.hint.textContent = '按住这辆车，沿着车身方向拖一下试试。横车左右，竖车上下。';
      return;
    }
    moves += 1;
    updateHud();
    ctx.playSfx('pop');
    if (rushIsSolved(state)) {
      phase = 'clearing';
      window.setTimeout(showLevelClear, 380);
    }
  }

  function drawBackground() {
    const gradient = g.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, '#263840');
    gradient.addColorStop(1, '#17252c');
    g.fillStyle = gradient;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255, 255, 255, 0.02)';
    for (let row = 0; row < 30; row += 1) {
      for (let col = 0; col < 30; col += 1) {
        if ((row + col) % 2 === 0) g.fillRect(col * 20, row * 20, 20, 20);
      }
    }
    g.fillStyle = '#1b2a31';
    g.fillRect(PAD, PAD, RUSH_SIZE * CELL, RUSH_SIZE * CELL);
    g.strokeStyle = 'rgba(232, 241, 222, 0.1)';
    g.lineWidth = 1;
    for (let i = 0; i <= RUSH_SIZE; i += 1) {
      g.beginPath();
      g.moveTo(PAD + i * CELL, PAD);
      g.lineTo(PAD + i * CELL, PAD + RUSH_SIZE * CELL);
      g.stroke();
      g.beginPath();
      g.moveTo(PAD, PAD + i * CELL);
      g.lineTo(PAD + RUSH_SIZE * CELL, PAD + i * CELL);
      g.stroke();
    }
    const red = state.cars.find((car) => car.isRed);
    if (red) {
      const y = PAD + red.row * CELL;
      g.fillStyle = '#21323a';
      g.fillRect(PAD + RUSH_SIZE * CELL, y + 5, PAD + 12, CELL - 10);
      g.strokeStyle = 'rgba(181, 226, 151, 0.62)';
      g.lineWidth = 2;
      g.setLineDash([7, 7]);
      g.beginPath();
      g.moveTo(PAD + RUSH_SIZE * CELL, y + CELL / 2);
      g.lineTo(W - 8, y + CELL / 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#c8e7a2';
      g.font = '800 16px "Avenir Next", "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText('出口', W - 20, y + CELL / 2 - 12);
    }
  }

  function drawCar(car) {
    const colors = carColor(car);
    const x = PAD + car.col * CELL + 5;
    const y = PAD + car.row * CELL + 5;
    const width = (car.orientation === 'h' ? car.length : 1) * CELL - 10;
    const height = (car.orientation === 'v' ? car.length : 1) * CELL - 10;
    g.save();
    if (car.isRed) {
      g.shadowColor = 'rgba(237, 107, 85, 0.5)';
      g.shadowBlur = 18;
    }
    const gradient = g.createLinearGradient(x, y, x, y + height);
    gradient.addColorStop(0, colors[0]);
    gradient.addColorStop(1, colors[1]);
    g.fillStyle = gradient;
    roundRect(g, x, y, width, height, 17);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255, 255, 255, 0.18)';
    roundRect(g, x + 8, y + 7, width - 16, Math.min(12, height * 0.2), 6);
    g.fill();
    g.fillStyle = 'rgba(15, 29, 35, 0.72)';
    if (car.orientation === 'h') {
      roundRect(g, x + width * 0.28, y + 12, width * 0.38, height * 0.42, 9);
      g.fill();
      g.fillStyle = 'rgba(190, 227, 219, 0.25)';
      roundRect(g, x + width * 0.32, y + 16, width * 0.17, height * 0.2, 5);
      g.fill();
    } else {
      roundRect(g, x + 12, y + height * 0.27, width * 0.42, height * 0.4, 9);
      g.fill();
      g.fillStyle = 'rgba(190, 227, 219, 0.25)';
      roundRect(g, x + 16, y + height * 0.31, width * 0.2, height * 0.16, 5);
      g.fill();
    }
    g.fillStyle = '#1c2a30';
    if (car.orientation === 'h') {
      roundRect(g, x + width * 0.2, y - 4, width * 0.16, 7, 4);
      g.fill();
      roundRect(g, x + width * 0.64, y - 4, width * 0.16, 7, 4);
      g.fill();
      roundRect(g, x + width * 0.2, y + height - 3, width * 0.16, 7, 4);
      g.fill();
      roundRect(g, x + width * 0.64, y + height - 3, width * 0.16, 7, 4);
      g.fill();
    } else {
      roundRect(g, x - 4, y + height * 0.2, 7, height * 0.16, 4);
      g.fill();
      roundRect(g, x - 4, y + height * 0.64, 7, height * 0.16, 4);
      g.fill();
      roundRect(g, x + width - 3, y + height * 0.2, 7, height * 0.16, 4);
      g.fill();
      roundRect(g, x + width - 3, y + height * 0.64, 7, height * 0.16, 4);
      g.fill();
    }
    g.fillStyle = 'rgba(255, 246, 196, 0.9)';
    if (car.orientation === 'h') {
      g.beginPath();
      g.arc(x + width - 10, y + height * 0.34, 4, 0, Math.PI * 2);
      g.arc(x + width - 10, y + height * 0.66, 4, 0, Math.PI * 2);
      g.fill();
    } else {
      g.beginPath();
      g.arc(x + width * 0.34, y + height - 10, 4, 0, Math.PI * 2);
      g.arc(x + width * 0.66, y + height - 10, 4, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    g.lineWidth = 1.5;
    roundRect(g, x + 1, y + 1, width - 2, height - 2, 16);
    g.stroke();
    g.restore();
  }

  function drawHint() {
    if (!hintMove) return;
    const car = state.cars.find((item) => item.id === hintMove.carId);
    if (!car) return;
    const tx = PAD + hintMove.col * CELL + 5;
    const ty = PAD + hintMove.row * CELL + 5;
    const width = (car.orientation === 'h' ? car.length : 1) * CELL - 10;
    const height = (car.orientation === 'v' ? car.length : 1) * CELL - 10;
    g.save();
    g.strokeStyle = 'rgba(197, 234, 160, 0.9)';
    g.lineWidth = 3;
    g.setLineDash([8, 6]);
    roundRect(g, tx, ty, width, height, 16);
    g.stroke();
    g.setLineDash([]);
    const cx = tx + width / 2;
    const cy = ty + height / 2;
    g.fillStyle = 'rgba(197, 234, 160, 0.9)';
    g.beginPath();
    g.arc(cx, cy, 5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function draw() {
    drawBackground();
    drawHint();
    for (const car of state.cars) drawCar(car);
    g.fillStyle = 'rgba(255, 255, 255, 0.04)';
    g.fillRect(0, 0, W, 2);
  }

  function frame(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    lastFrame = now;
    draw();
  }

  function onKeyDown(event) {
    if (document.body.classList.contains('modal-open')) return;
    if (event.key.toLowerCase() === 'h') showHint();
  }

  els.canvas.addEventListener('pointerdown', onPointerDown);
  els.canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  els.hintBtn.addEventListener('click', showHint);
  els.restart.addEventListener('click', () => ctx.restart());

  updateHud();
  draw();
  raf = requestAnimationFrame(frame);

  const handle = {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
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
      solved: rushIsSolved(state),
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
      updateHud();
      if (rushIsSolved(state)) {
        phase = 'clearing';
        showLevelClear();
      }
      return true;
    };
  }

  return handle;
}
