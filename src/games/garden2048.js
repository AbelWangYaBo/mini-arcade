import {
  GARDEN_MODES,
  GARDEN_TARGET,
  addGardenTile,
  canGardenMove,
  createGardenBoard,
  hasGardenWon,
  maxGardenTile,
  moveGardenBoard,
} from '../logic/garden2048.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const KEY_DIRS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  d: 'right',
  w: 'up',
  s: 'down',
  A: 'left',
  D: 'right',
  W: 'up',
  S: 'down',
};

function template() {
  return `
    <div class="garden-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap garden-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="garden-score">0</strong></span>
                <span class="hud-pill">${icon('grid', 15)} 最大方块 <strong id="garden-max">2</strong></span>
                <span class="hud-pill">${icon('layers', 15)} 步数 <strong id="garden-moves">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="garden-target-chip">${icon('target', 14)} 里程碑 ${GARDEN_TARGET}</span>
            </div>
            <div class="garden-board-wrap">
              <div class="garden-board" id="garden-board" tabindex="0" role="application" aria-label="2048 花圃棋盘，用方向键或滑动移动方块"></div>
              <div id="garden-overlay"></div>
            </div>
            <div class="garden-controls">
              <div class="garden-dpad" role="group" aria-label="移动方向">
                <button type="button" data-dir="up" aria-label="向上">${icon('arrow-up', 20)}</button>
                <button type="button" data-dir="left" aria-label="向左">${icon('arrow-left', 20)}</button>
                <button type="button" data-dir="down" aria-label="向下">${icon('arrow-down', 20)}</button>
                <button type="button" data-dir="right" aria-label="向右">${icon('arrow-right', 20)}</button>
              </div>
              <div class="garden-actions">
                <button class="btn btn--ghost" id="garden-undo" type="button">${icon('undo', 16)} 撤销 <span id="garden-undo-count">3</span></button>
                <button class="btn btn--ghost" id="garden-restart" type="button">${icon('restart', 16)} 重新开始</button>
              </div>
              <p class="garden-hint" id="garden-hint">方向键 / WASD / 滑动棋盘，让相同的数字碰在一起。</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局里程碑</p>
            <div class="garden-goal"><strong>${GARDEN_TARGET}</strong><span>达成后继续冲高分</span></div>
            <div class="garden-progress" aria-hidden="true"><i id="garden-progress-fill"></i></div>
            <p class="panel__text">所有方块会朝同一个方向滑。两个相同的数字碰到一起，就会合成两倍大的数字。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="garden-steps">
              <li><span>01</span><p>按方向键、WASD 或在棋盘上滑动。</p></li>
              <li><span>02</span><p>相同数字合并；每走一步，棋盘上会出现一个新的 2 或 4。</p></li>
              <li><span>03</span><p>把 2048 合出来是里程碑，不会结束；继续冲 4096、8192……直到没有可移动的方向。</p></li>
              <li><span>04</span><p>轻松模式有 3 次撤销；挑战模式没有撤销。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text" id="garden-tip">把最大的数字固定在一个角落，尽量少让它来回移动。把最大的数字旁边留成「递增的一列」，会更稳。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountGarden2048(root, ctx) {
  const config = GARDEN_MODES[ctx.mode] || GARDEN_MODES.easy;
  let board = createGardenBoard();
  let score = 0;
  let undosLeft = config.undos;
  let moves = 0;
  let reachedTarget = false;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let newTileIndex = null;
  let history = [];
  let swipeStart = null;
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#garden-board'),
    overlay: root.querySelector('#garden-overlay'),
    score: root.querySelector('#garden-score'),
    max: root.querySelector('#garden-max'),
    moves: root.querySelector('#garden-moves'),
    undo: root.querySelector('#garden-undo'),
    undoCount: root.querySelector('#garden-undo-count'),
    restart: root.querySelector('#garden-restart'),
    progress: root.querySelector('#garden-progress-fill'),
    hint: root.querySelector('#garden-hint'),
  };
  root.querySelector('.garden-stage').appendChild(els.overlay);

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.max.textContent = maxGardenTile(board);
    els.moves.textContent = moves;
    els.undoCount.textContent = undosLeft;
    els.undo.disabled = undosLeft <= 0 || history.length === 0 || phase !== 'playing';
    els.undo.setAttribute('aria-disabled', String(els.undo.disabled));
    const progress = Math.min(1, Math.log2(Math.max(2, maxGardenTile(board))) / Math.log2(GARDEN_TARGET));
    els.progress.style.width = `${Math.round(progress * 100)}%`;
    if (phase === 'over') els.hint.textContent = '没有可以移动的方向了。';
    else if (reachedTarget) els.hint.textContent = '2048 达成！继续冲 4096、8192 或更高分。';
    else if (!canGardenMove(board)) els.hint.textContent = '看起来动不了了……';
    else els.hint.textContent = '方向键 / WASD / 滑动棋盘，让相同的数字碰在一起。';
  }

  function tileClass(value) {
    if (value <= 2048) return `garden-tile garden-tile--${value}`;
    return 'garden-tile garden-tile--big';
  }

  function renderBoard() {
    els.board.innerHTML = board
      .map((row, r) =>
        row
          .map((value, c) => {
            const index = r * board.length + c;
            if (!value) return `<div class="garden-cell" aria-hidden="true"></div>`;
            return `<div class="garden-cell is-filled" aria-label="第 ${r + 1} 行第 ${c + 1} 列，${value}"><span class="${tileClass(value)}${index === newTileIndex ? ' is-new' : ''}">${value}</span></div>`;
          })
          .join(''),
      )
      .join('');
    els.board.setAttribute('aria-label', `2048 花圃棋盘：${board.map((row) => row.join('、')).join('；')}`);
    updateHud();
  }

  function finish(won) {
    if (phase !== 'playing') return;
    phase = won ? 'won' : 'over';
    ctx.onFinish(score, won);
    ctx.playSfx(won ? 'win' : 'fail');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="garden-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'sparkles' : 'grid', 28)}</span>
          <h2 id="garden-result-title">${won ? '2048 开花啦！' : '花圃满了'}</h2>
          <p class="result-card__desc">${won ? '你把这格小小的花圃，合到了 2048。再来一局，试试更高的数字。' : '把大数字留在角落，给新方块留一条可以滑动的路。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${maxGardenTile(board)}</strong><span>最大方块</span></div>
            <div class="result-card__stat"><strong>${moves}</strong><span>移动步数</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="garden-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="garden-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#garden-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#garden-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#garden-again')?.focus();
  }

  function shakeBoard() {
    els.board.classList.remove('is-shaking');
    void els.board.offsetWidth;
    els.board.classList.add('is-shaking');
    window.setTimeout(() => els.board.classList.remove('is-shaking'), 250);
  }

  function move(direction) {
    if (phase !== 'playing' || paused) return;
    const result = moveGardenBoard(board, direction);
    if (!result.moved) {
      ctx.playSfx('click');
      shakeBoard();
      return;
    }
    history.push({ board, score, moves });
    board = result.board;
    score += result.gained;
    moves += 1;
    newTileIndex = null;
    if (hasGardenWon(board) && !reachedTarget) {
      reachedTarget = true;
      ctx.playSfx('win');
      ctx.toast('2048 达成！继续冲 4096、8192……');
    }
    const added = addGardenTile(board);
    board = added.board;
    newTileIndex = added.index;
    if (!canGardenMove(board)) {
      ctx.playSfx('merge');
      renderBoard();
      finish(false);
      return;
    }
    ctx.playSfx(result.gained ? 'merge' : 'select');
    renderBoard();
  }

  function undo() {
    if (phase !== 'playing' || paused || undosLeft <= 0 || !history.length) return;
    const previous = history.pop();
    board = previous.board;
    score = previous.score;
    moves = previous.moves;
    reachedTarget = hasGardenWon(board);
    undosLeft -= 1;
    newTileIndex = null;
    ctx.playSfx('select');
    renderBoard();
  }

  function onKeyDown(event) {
    if (phase !== 'playing' || paused) return;
    const target = event.target;
    const tag = target?.tagName?.toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag) || target?.isContentEditable) return;
    const direction = KEY_DIRS[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    swipeStart = { x: event.clientX, y: event.clientY };
    els.board.focus({ preventScroll: true });
  }

  function onPointerUp(event) {
    if (!swipeStart) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  }

  els.board.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  els.undo.addEventListener('click', undo);
  els.restart.addEventListener('click', () => ctx.restart());
  root.querySelectorAll('.garden-dpad button').forEach((button) => {
    button.addEventListener('click', () => move(button.dataset.dir));
  });

  renderBoard();

  const handle = {
    destroy() {
      destroyed = true;
      els.board.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    },
    pause() {
      paused = true;
      swipeStart = null;
    },
    resume() {
      paused = false;
    },
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      board: board.map((row) => [...row]),
      score,
      undosLeft,
      moves,
      phase,
      paused,
      destroyed,
      maxTile: maxGardenTile(board),
    });
    handle.debugMove = (direction) => {
      move(direction);
    };
  }
  return handle;
}
