import {
  GRAVITY_COLS,
  GRAVITY_KINDS,
  GRAVITY_MODES,
  createGravityBoard,
  ensureGravityMove,
  findGravityGroup,
  getTopTile,
  gravityTopCount,
  resolveGravityBurst,
  resolveGravitySelection,
} from '../logic/gravity.js';
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';

const SPECIAL_ICONS = {
  cross: 'plus',
  blast: 'sparkles',
};

function template() {
  return `
    <div class="gravity-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap gravity-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('target', 15)} 分数 <strong id="gravity-score">0</strong><span class="gravity-target-total"> / <span id="gravity-target">2000</span></span></span>
                <span class="hud-pill">${icon('layers', 15)} 步数 <strong id="gravity-moves">26</strong></span>
                <span class="hud-pill">${icon('sparkles', 15)} 最高连消 <strong id="gravity-combo">×1</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <button class="gravity-burst" id="gravity-burst" type="button" aria-label="星爆：清除场上数量最多的一种星屑">
                <span class="gravity-burst__icon">${icon('sparkles', 16)}</span>
                <span class="gravity-burst__label">星爆</span>
                <small id="gravity-burst-pct">0%</small>
                <i id="gravity-burst-fill"></i>
              </button>
            </div>
            <div class="gravity-board-wrap" id="gravity-board-wrap">
              <div class="gravity-board" id="gravity-board" aria-label="无敌消除叠层棋盘"></div>
              <div id="gravity-overlay"></div>
            </div>
            <p class="gravity-hint" id="gravity-hint"></p>
          </section>
          <div class="gravity-actions">
            <button class="btn btn--ghost" id="gravity-restart" type="button">${icon('restart', 16)} 重新开局</button>
            <p>点一颗星屑；至少 2 颗相邻同色才会消除。叠层里还有星屑，会一层层露出来。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="gravity-goal">
              <div class="gravity-goal__score"><strong id="gravity-target-side">2000</strong><span>目标分数</span></div>
              <div class="gravity-goal__moves">剩 <strong id="gravity-moves-side">26</strong> 步</div>
            </div>
            <div class="gravity-progress" aria-hidden="true"><i id="gravity-progress-fill"></i></div>
            <p class="panel__text">先达到目标分数就过关；步数用完时还没达到，就再来一局。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 星屑图鉴</p>
            <div class="gravity-legend">
              <div class="legend-item">
                <span class="legend-gem legend-gem--jade"></span>
                <span><strong>同色相连 ≥2</strong><small>点击整组消除</small></span>
              </div>
              <div class="legend-item">
                <span class="legend-gem legend-gem--violet"></span>
                <span><strong>紫晶</strong><small>清空它所在的整行与整列</small></span>
              </div>
              <div class="legend-item">
                <span class="legend-gem legend-gem--ember"></span>
                <span><strong>熔橙</strong><small>引爆周围 3×3 的星屑</small></span>
              </div>
            </div>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('info', 15)} 小提示</p>
            <p class="panel__text" id="gravity-tip">先找 4 颗以上的大组，分数更高。紫晶和熔橙触发的连锁，不需要额外步数。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function gemUnderMarkup(stack) {
  const under = stack.slice(0, -1);
  if (!under.length) return '';
  return under
    .slice(-2)
    .map((tile, index) => {
      const kind = GRAVITY_KINDS[tile.kind] || GRAVITY_KINDS.jade;
      return `<span class="gem-under gem-under--${under.length > 1 && index === 0 ? 2 : 1}" style="background:${kind.base}"></span>`;
    })
    .join('');
}

function gemMarkup(tile) {
  const specialIcon = tile.special ? icon(SPECIAL_ICONS[tile.special] || 'sparkles', 20) : '';
  return `
    <span class="gem gem--${tile.kind}${tile.special ? ' gem--special' : ''}">
      <span class="gem__gloss" aria-hidden="true"></span>
      ${tile.special ? `<span class="gem__special" aria-hidden="true">${specialIcon}</span>` : ''}
    </span>
  `;
}

function labelForTile(board, r, c) {
  const stack = board[r][c];
  if (!stack.length) return `第 ${r + 1} 行第 ${c + 1} 列，空位`;
  const tile = stack[stack.length - 1];
  const kind = GRAVITY_KINDS[tile.kind];
  const special = tile.special === 'cross' ? '，紫晶，清空整行整列' : tile.special === 'blast' ? '，熔橙，爆炸 3×3' : '';
  return `第 ${r + 1} 行第 ${c + 1} 列，${kind.name}${special}，共 ${stack.length} 层`;
}

export function mountGravity(root, ctx) {
  const cfg = GRAVITY_MODES[ctx.mode] || GRAVITY_MODES.easy;
  let board = createGravityBoard();
  let score = 0;
  let moves = cfg.moves;
  let burst = 0;
  let maxCombo = 1;
  let clearedCount = 0;
  let burstUsed = 0;
  let finished = false;
  let ending = false;

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#gravity-board'),
    boardWrap: root.querySelector('#gravity-board-wrap'),
    overlay: root.querySelector('#gravity-overlay'),
    score: root.querySelector('#gravity-score'),
    target: root.querySelector('#gravity-target'),
    targetSide: root.querySelector('#gravity-target-side'),
    moves: root.querySelector('#gravity-moves'),
    movesSide: root.querySelector('#gravity-moves-side'),
    combo: root.querySelector('#gravity-combo'),
    burst: root.querySelector('#gravity-burst'),
    burstPct: root.querySelector('#gravity-burst-pct'),
    burstFill: root.querySelector('#gravity-burst-fill'),
    progressFill: root.querySelector('#gravity-progress-fill'),
    hint: root.querySelector('#gravity-hint'),
    restart: root.querySelector('#gravity-restart'),
  };
  els.target.textContent = formatScore(cfg.target);
  els.targetSide.textContent = formatScore(cfg.target);
  els.moves.textContent = moves;
  els.movesSide.textContent = moves;

  const initial = ensureGravityMove(board, Math.random);
  board = initial.board;

  function renderBoard(focusIndex = null) {
    els.board.innerHTML = board
      .map((row, r) =>
        row
          .map((stack, c) => {
            const index = r * GRAVITY_COLS + c;
            const top = stack.length ? stack[stack.length - 1] : null;
            if (!top) {
              return `
                <button class="gravity-cell is-empty" type="button" data-index="${index}" aria-label="${labelForTile(board, r, c)}">
                  <span class="gravity-cell__empty">${icon('sparkles', 18)}</span>
                </button>
              `;
            }
            return `
              <button class="gravity-cell${top.special ? ' has-special' : ''}" type="button" data-index="${index}" aria-label="${labelForTile(board, r, c)}">
                <span class="gem-stack">
                  ${gemUnderMarkup(stack)}
                  ${gemMarkup(top)}
                </span>
                ${stack.length > 1 ? `<span class="gem-depth">${stack.length}</span>` : ''}
              </button>
            `;
          })
          .join(''),
      )
      .join('');
    if (focusIndex !== null) {
      els.board.querySelector(`[data-index="${focusIndex}"]`)?.focus({ preventScroll: true });
    }
  }

  function renderHud() {
    els.score.textContent = formatScore(score);
    els.moves.textContent = Math.max(0, moves);
    els.movesSide.textContent = Math.max(0, moves);
    els.combo.textContent = `×${maxCombo}`;
    const pct = Math.min(100, (score / cfg.target) * 100);
    els.progressFill.style.width = `${pct}%`;
    els.burstPct.textContent = `${Math.floor(burst)}%`;
    els.burstFill.style.width = `${Math.min(100, burst)}%`;
    const ready = burst >= 100 && !finished && !ending;
    els.burst.disabled = !ready;
    els.burst.classList.toggle('is-ready', ready);
    els.burst.setAttribute('aria-disabled', String(!ready));
    if (finished) {
      els.hint.textContent = '本局结束。';
    } else if (moves <= 0 && burst >= 100) {
      els.hint.textContent = '步数用完了，但星爆还能用！点右上角的「星爆」再拼一次。';
    } else if (moves <= 0) {
      els.hint.textContent = '步数用完了。点击「重新开局」再试一次。';
    } else if (burst >= 100) {
      els.hint.textContent = '星爆就绪：点右上角，清掉场上数量最多的一种星屑。';
    } else if (gravityTopCount(board) <= 0) {
      els.hint.textContent = '棋盘空了，真厉害。再来一局吧。';
    } else {
      els.hint.textContent = '点击一组相连的同色星屑；新露出的同色组会自动连消，倍率逐层提高。';
    }
  }

  function renderAll(focusIndex = null) {
    renderBoard(focusIndex);
    renderHud();
  }

  function spawnPulse(index, gained, chainCount) {
    const wrapRect = els.boardWrap.getBoundingClientRect();
    let cx = wrapRect.width / 2;
    let cy = wrapRect.height / 2;
    if (index !== null) {
      const cell = els.board.querySelector(`[data-index="${index}"]`);
      if (!cell) return;
      const rect = cell.getBoundingClientRect();
      cx = rect.left - wrapRect.left + rect.width / 2;
      cy = rect.top - wrapRect.top + rect.height / 2;
    }
    const pulse = document.createElement('span');
    pulse.className = 'gravity-pulse';
    pulse.style.left = `${cx}px`;
    pulse.style.top = `${cy}px`;
    els.boardWrap.appendChild(pulse);
    window.setTimeout(() => pulse.remove(), 600);
    const float = document.createElement('span');
    float.className = 'gravity-float';
    float.textContent = `+${formatScore(gained)}`;
    float.style.left = `${cx}px`;
    float.style.top = `${cy}px`;
    els.boardWrap.appendChild(float);
    window.setTimeout(() => float.remove(), 950);
    if (chainCount > 0) {
      const chain = document.createElement('span');
      chain.className = 'gravity-chain';
      chain.textContent = `连消 ×${chainCount + 1}`;
      chain.style.left = '50%';
      chain.style.top = '48%';
      els.boardWrap.appendChild(chain);
      window.setTimeout(() => chain.remove(), 900);
    }
  }

  function finish(won) {
    if (finished) return;
    finished = true;
    ctx.onFinish(score, won);
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="gravity-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'sparkles' : 'layers', 28)}</span>
          <h2 id="gravity-result-title">${won ? '目标达成！' : '还差一点点'}</h2>
          <p class="result-card__desc">${won ? '叠层被你清得干干净净，星爆也没闲着。' : '先找 4 颗以上的大组，再让紫晶和熔橙互相引爆。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${Math.max(0, moves)}</strong><span>剩余步数</span></div>
            <div class="result-card__stat"><strong>×${maxCombo}</strong><span>最高连消</span></div>
            <div class="result-card__stat"><strong>${clearedCount}</strong><span>消除星屑</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="gravity-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="gravity-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#gravity-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#gravity-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#gravity-again')?.focus();
    renderHud();
  }

  function applyResult(result, clickedIndex) {
    const wasBurst = Boolean(result.chosenKind);
    board = result.board;
    score += result.gained;
    clearedCount += result.cleared.length;
    maxCombo = Math.max(maxCombo, result.maxCombo);
    if (wasBurst) {
      burst = 0;
      burstUsed += 1;
    } else {
      burst = Math.min(100, burst + result.burstGain);
      moves -= 1;
    }
    ctx.playSfx(result.chains > 0 ? 'chain' : 'pop');
    spawnPulse(clickedIndex ?? 0, result.gained, result.chains);
    renderAll(wasBurst ? null : clickedIndex);

    if (score >= cfg.target) {
      ending = true;
      renderHud();
      window.setTimeout(() => finish(true), 260);
      return;
    }
    if (!wasBurst && moves <= 0 && burst < 100) {
      ending = true;
      renderHud();
      window.setTimeout(() => finish(false), 300);
      return;
    }
    const ensured = ensureGravityMove(board, Math.random);
    if (ensured.changed) {
      board = ensured.board;
      if (ensured.refilled) {
        ctx.toast('星屑回填，新的组合出现了');
      } else {
        ctx.toast('星屑换了个位置，又有了可以消除的组合');
      }
      renderAll(wasBurst ? null : clickedIndex);
    }
    if (wasBurst && moves <= 0 && burst < 100) {
      ending = true;
      renderHud();
      window.setTimeout(() => finish(false), 300);
    }
  }

  function handleCell(r, c, index) {
    if (finished || ending) return;
    if (moves <= 0) {
      if (burst >= 100) ctx.toast('步数用完了，点右上角的「星爆」再拼一次');
      else ctx.toast('步数用完了，重新开局再试一次');
      return;
    }
    const top = getTopTile(board, r, c);
    if (!top) return;
    const group = findGravityGroup(board, r, c);
    if (group.length < 2) {
      ctx.playSfx('click');
      const cell = els.board.querySelector(`[data-index="${index}"]`);
      if (cell) {
        cell.classList.remove('is-shaking');
        void cell.offsetWidth;
        cell.classList.add('is-shaking');
        window.setTimeout(() => cell.classList.remove('is-shaking'), 300);
      }
      ctx.toast('至少连上 2 颗同色星屑才能消除');
      return;
    }
    const result = resolveGravitySelection(board, r, c);
    if (!result) return;
    const hadBurst = burst >= 100;
    applyResult(result, index);
    if (!hadBurst && burst >= 100 && score < cfg.target) {
      ctx.toast('星爆就绪！点右上角的「星爆」清场');
    }
  }

  function handleBurst() {
    if (finished || ending || burst < 100) return;
    const result = resolveGravityBurst(board);
    if (!result) return;
    applyResult(result, null);
  }

  function onBoardClick(event) {
    const cell = event.target.closest('.gravity-cell');
    if (!cell) return;
    const index = Number(cell.dataset.index);
    const r = Math.floor(index / GRAVITY_COLS);
    const c = index % GRAVITY_COLS;
    handleCell(r, c, index);
  }

  els.board.addEventListener('click', onBoardClick);
  els.burst.addEventListener('click', handleBurst);
  els.restart.addEventListener('click', () => ctx.restart());

  renderAll();

  const handle = {
    destroy() {
      els.board.removeEventListener('click', onBoardClick);
    },
    pause() {},
    resume() {},
  };
  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({ score, moves, burst, maxCombo, clearedCount, finished, ending, board });
  }
  return handle;
}
