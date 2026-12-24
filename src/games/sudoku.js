import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';
import {
  SUDOKU_CELLS,
  createSudokuPuzzle,
  getSudokuConflicts,
  isSudokuSolved,
  sudokuModeConfig,
  sudokuScore,
} from '../logic/sudoku.js';

function template() {
  return `
    <div class="sudoku-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap sudoku-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="sudoku-score">0</strong></span>
                <span class="hud-pill">${icon('clock', 15)} 用时 <strong id="sudoku-time">00:00</strong></span>
                <span class="hud-pill">${icon('bolt', 15)} 错误 <strong id="sudoku-mistakes">0</strong></span>
                <span class="hud-pill">${icon('grid', 15)} 空格 <strong id="sudoku-empty">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="sudoku-status" id="sudoku-status">选择一个空格开始</span>
            </div>
            <div class="sudoku-board-wrap">
              <div class="sudoku-board" id="sudoku-board" role="grid" aria-label="数独棋盘"></div>
              <div id="sudoku-overlay"></div>
            </div>
            <div class="sudoku-pad" id="sudoku-pad" role="group" aria-label="数字键盘">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                .map(
                  (digit) =>
                    `<button class="sudoku-digit" type="button" data-digit="${digit}" aria-label="填入 ${digit}">${digit}</button>`,
                )
                .join('')}
              <button class="sudoku-digit sudoku-digit--erase" type="button" data-digit="0" aria-label="擦除当前格">${icon('undo', 17)}</button>
            </div>
            <div class="sudoku-actions">
              <button class="btn btn--ghost btn--small" id="sudoku-hint" type="button">${icon('sparkles', 15)} 提示 <span id="sudoku-hints-left"></span></button>
              <button class="btn btn--ghost btn--small" id="sudoku-undo" type="button">${icon('undo', 15)} 撤销</button>
              <button class="btn btn--ghost btn--small sudoku-notes-btn" id="sudoku-notes" type="button" aria-pressed="false">${icon('book', 15)} 笔记 <span id="sudoku-notes-label">关</span></button>
              <button class="btn btn--ghost btn--small" id="sudoku-restart" type="button">${icon('restart', 15)} 重新开始</button>
              <p id="sudoku-hint-text">选中空格后点数字，或直接用键盘 1–9 输入；方向键可以移动选中格。</p>
            </div>
          </section>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一局</p>
            <div class="sudoku-goal">
              <div><strong id="sudoku-clues">0</strong><span>题目提示数</span></div>
              <div><strong id="sudoku-progress">0%</strong><span>已完成</span></div>
            </div>
            <p class="panel__text">每行、每列、每个 3×3 宫都要填入 1–9，不能重复。题目只有唯一解，慢慢推理，不用猜。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="sudoku-steps">
              <li><span>01</span><p>点一个空格，再点下方数字 1–9 填入；点错会记一次错误，可以改。</p></li>
              <li><span>02</span><p>选中格子后，用键盘 1–9 输入更快；Backspace / Delete 擦除，方向键移动。按 N 或点「笔记」可切换候选数标记。</p></li>
              <li><span>03</span><p>每行、每列、每个 3×3 宫都不能有重复数字；填满全部格子即完成。</p></li>
              <li><span>04</span><p>提示会直接填一个正确答案；用提示和错误都会扣分。轻松 4 次提示，挑战 2 次。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先找只缺一个数字的行、列或宫；再看数字在宫里的位置。同一个小格里的候选数会互相排除。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function mountSudoku(root, ctx) {
  const config = sudokuModeConfig(ctx.mode);
  const puzzleData = createSudokuPuzzle(ctx.mode, Math.random);
  const puzzle = puzzleData.puzzle.slice();
  const solution = puzzleData.solution.slice();
  let board = puzzle.slice();
  let selected = -1;
  let mistakes = 0;
  let hintsLeft = config.hints;
  let noteMode = false;
  let elapsed = 0;
  let score = 0;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let solved = false;
  const history = [];
  const hinted = new Set();
  const notes = Array.from({ length: SUDOKU_CELLS }, () => new Set());
  let timerId = 0;

  root.innerHTML = template();
  const els = {
    board: root.querySelector('#sudoku-board'),
    overlay: root.querySelector('#sudoku-overlay'),
    score: root.querySelector('#sudoku-score'),
    time: root.querySelector('#sudoku-time'),
    mistakes: root.querySelector('#sudoku-mistakes'),
    empty: root.querySelector('#sudoku-empty'),
    status: root.querySelector('#sudoku-status'),
    pad: root.querySelector('#sudoku-pad'),
    hint: root.querySelector('#sudoku-hint'),
    hintsLeft: root.querySelector('#sudoku-hints-left'),
    undo: root.querySelector('#sudoku-undo'),
    notes: root.querySelector('#sudoku-notes'),
    notesLabel: root.querySelector('#sudoku-notes-label'),
    restart: root.querySelector('#sudoku-restart'),
    hintsText: root.querySelector('#sudoku-hint-text'),
    clues: root.querySelector('#sudoku-clues'),
    progress: root.querySelector('#sudoku-progress'),
  };

  function selectedValue() {
    return selected >= 0 ? board[selected] : 0;
  }

  function emptyCount() {
    return board.filter((value) => !value).length;
  }

  function currentScore() {
    return sudokuScore({
      seconds: elapsed,
      mistakes,
      hints: config.hints - hintsLeft,
      mode: ctx.mode,
    });
  }

  function updateHud() {
    score = currentScore();
    const empty = emptyCount();
    els.score.textContent = formatScore(score);
    els.time.textContent = formatTime(elapsed);
    els.mistakes.textContent = String(mistakes);
    els.empty.textContent = String(empty);
    els.hintsLeft.textContent = String(hintsLeft);
    els.hint.disabled = hintsLeft <= 0 || solved;
    els.undo.disabled = history.length === 0 || solved;
    els.notes.setAttribute('aria-pressed', String(noteMode));
    els.notesLabel.textContent = noteMode ? '开' : '关';
    els.notes.classList.toggle('is-active', noteMode);
    els.clues.textContent = String(puzzle.filter((value) => value).length);
    els.progress.textContent = `${Math.round(((SUDOKU_CELLS - empty) / SUDOKU_CELLS) * 100)}%`;
    els.status.textContent = paused
      ? '已暂停'
      : solved
        ? '数独完成'
        : selected < 0
          ? '选择一个空格开始'
          : mistakes > 0
            ? `已选第 ${Math.floor(selected / 9) + 1} 行第 ${(selected % 9) + 1} 列 · 错误 ${mistakes}`
            : `已选第 ${Math.floor(selected / 9) + 1} 行第 ${(selected % 9) + 1} 列`;
  }

  function cellClasses(index, conflicts) {
    const classes = ['sudoku-cell'];
    const row = Math.floor(index / 9);
    const col = index % 9;
    const value = board[index];
    if (col === 2 || col === 5) classes.push('is-box-right');
    if (row === 2 || row === 5) classes.push('is-box-bottom');
    if (puzzle[index]) classes.push('is-given');
    if (index === selected) classes.push('is-selected');
    if (selected >= 0 && index !== selected) {
      const sr = Math.floor(selected / 9);
      const sc = selected % 9;
      if (
        row === sr ||
        col === sc ||
        (Math.floor(row / 3) === Math.floor(sr / 3) && Math.floor(col / 3) === Math.floor(sc / 3))
      ) {
        classes.push('is-peer');
      }
    }
    if (value && selectedValue() && value === selectedValue() && index !== selected) classes.push('is-same');
    if (!puzzle[index] && value && value !== solution[index]) classes.push('is-error');
    if (conflicts.has(index)) classes.push('is-conflict');
    if (hinted.has(index)) classes.push('is-hint');
    if (!value && notes[index].size) classes.push('has-notes');
    return classes.join(' ');
  }

  function renderBoard() {
    const conflicts = getSudokuConflicts(board);
    els.board.innerHTML = board
      .map((value, index) => {
        const row = Math.floor(index / 9);
        const col = index % 9;
        const given = Boolean(puzzle[index]);
        const label = `第 ${row + 1} 行第 ${col + 1} 列，${given ? '题目' : '填写'} ${value || '空'}`;
        const noteHtml =
          !value && notes[index].size
            ? `<span class="sudoku-notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                .map((digit) => `<i>${notes[index].has(digit) ? digit : ''}</i>`)
                .join('')}</span>`
            : '';
        return `<button class="${cellClasses(index, conflicts)}" type="button" role="gridcell" data-cell="${index}" aria-label="${label}" aria-selected="${index === selected}">${value || noteHtml}</button>`;
      })
      .join('');
  }

  function select(index) {
    if (paused || solved || index < 0 || index >= SUDOKU_CELLS) return;
    selected = index;
    renderBoard();
    updateHud();
  }

  function pushHistory(index, previousValue) {
    history.push({
      index,
      value: previousValue,
      mistakes,
      hintsLeft,
      hint: hinted.has(index),
      notes: notes.map((set) => [...set]),
    });
  }

  function place(digit) {
    if (paused || solved || selected < 0 || puzzle[selected]) return;
    if (noteMode) {
      if (digit === 0) {
        if (!notes[selected].size) return;
        pushHistory(selected, board[selected]);
        notes[selected].clear();
      } else {
        pushHistory(selected, board[selected]);
        if (notes[selected].has(digit)) notes[selected].delete(digit);
        else notes[selected].add(digit);
      }
      ctx.playSfx('click');
      renderBoard();
      updateHud();
      return;
    }
    const previous = board[selected];
    if (digit === 0) {
      if (!previous) return;
      pushHistory(selected, previous);
      board[selected] = 0;
      hinted.delete(selected);
      notes[selected].clear();
    } else {
      if (previous === digit) return;
      pushHistory(selected, previous);
      board[selected] = digit;
      notes[selected].clear();
      if (digit !== solution[selected]) {
        mistakes += 1;
        ctx.playSfx('fail');
      } else {
        hinted.delete(selected);
        ctx.playSfx('click');
      }
    }
    renderBoard();
    updateHud();
    if (isSudokuSolved(board, solution)) finish();
  }

  function erase() {
    if (paused || solved || selected < 0 || puzzle[selected]) return;
    if (noteMode) {
      if (!notes[selected].size) return;
      pushHistory(selected, board[selected]);
      notes[selected].clear();
      renderBoard();
      updateHud();
      return;
    }
    if (!board[selected]) return;
    pushHistory(selected, board[selected]);
    board[selected] = 0;
    hinted.delete(selected);
    notes[selected].clear();
    renderBoard();
    updateHud();
  }

  function undo() {
    if (paused || solved || !history.length) return;
    const entry = history.pop();
    board[entry.index] = entry.value;
    mistakes = entry.mistakes;
    hintsLeft = entry.hintsLeft;
    for (let i = 0; i < SUDOKU_CELLS; i += 1) {
      notes[i] = new Set(entry.notes?.[i] || []);
    }
    if (entry.hint) hinted.add(entry.index);
    else hinted.delete(entry.index);
    selected = entry.index;
    renderBoard();
    updateHud();
  }

  function hint() {
    if (paused || solved || hintsLeft <= 0) return;
    let target = selected;
    if (target < 0 || puzzle[target] || board[target] === solution[target]) {
      target = board.findIndex((value, index) => !puzzle[index] && value !== solution[index]);
    }
    if (target < 0) return;
    pushHistory(target, board[target]);
    board[target] = solution[target];
    notes[target].clear();
    hinted.add(target);
    hintsLeft -= 1;
    selected = target;
    ctx.playSfx('sparkle');
    renderBoard();
    updateHud();
    if (isSudokuSolved(board, solution)) finish();
  }

  function finish() {
    if (solved) return;
    solved = true;
    phase = 'complete';
    score = currentScore();
    ctx.onFinish(score, true);
    ctx.playSfx('win');
    updateHud();
    els.overlay.innerHTML = `
      <div class="result-overlay">
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="sudoku-result-title">
          <span class="result-card__icon is-win">${icon('trophy', 28)}</span>
          <h2 id="sudoku-result-title">数独完成！</h2>
          <p class="result-card__desc">${mistakes === 0 ? '零失误，推理很干净。' : '每次错误都算数，下一次试试先找唯一候选。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${formatTime(elapsed)}</strong><span>用时</span></div>
            <div class="result-card__stat"><strong>${mistakes}</strong><span>错误</span></div>
            <div class="result-card__stat"><strong>${config.hints - hintsLeft}</strong><span>使用提示</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="sudoku-again">再来一题 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="sudoku-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#sudoku-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#sudoku-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#sudoku-again')?.focus();
  }

  function onBoardClick(event) {
    const button = event.target.closest('[data-cell]');
    if (!button) return;
    select(Number(button.dataset.cell));
  }

  function onPadClick(event) {
    const button = event.target.closest('[data-digit]');
    if (!button) return;
    place(Number(button.dataset.digit));
  }

  function onKeyDown(event) {
    if (paused || solved || destroyed) return;
    if (event.key >= '1' && event.key <= '9') {
      event.preventDefault();
      place(Number(event.key));
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      erase();
      return;
    }
    if (event.key === 'n' || event.key === 'N') {
      event.preventDefault();
      noteMode = !noteMode;
      updateHud();
      return;
    }
    const deltas = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (event.key in deltas) {
      event.preventDefault();
      if (selected < 0) {
        select(0);
        return;
      }
      const row = Math.floor(selected / 9);
      const col = selected % 9;
      if (event.key === 'ArrowLeft' && col === 0) return;
      if (event.key === 'ArrowRight' && col === 8) return;
      const next = selected + deltas[event.key];
      if (next >= 0 && next < SUDOKU_CELLS) select(next);
    }
  }

  els.board.addEventListener('click', onBoardClick);
  els.pad.addEventListener('click', onPadClick);
  window.addEventListener('keydown', onKeyDown);
  els.hint.addEventListener('click', hint);
  els.undo.addEventListener('click', undo);
  els.notes.addEventListener('click', () => {
    noteMode = !noteMode;
    updateHud();
  });
  els.restart.addEventListener('click', () => ctx.restart());

  timerId = window.setInterval(() => {
    if (destroyed || paused || solved) return;
    elapsed += 1;
    updateHud();
  }, 1000);

  renderBoard();
  updateHud();

  const handle = {
    destroy() {
      destroyed = true;
      window.clearInterval(timerId);
      els.board.removeEventListener('click', onBoardClick);
      els.pad.removeEventListener('click', onPadClick);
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
      board: board.slice(),
      puzzle: puzzle.slice(),
      solution: solution.slice(),
      selected,
      mistakes,
      hintsLeft,
      noteMode,
      notesCount: notes.reduce((sum, set) => sum + set.size, 0),
      elapsed,
      score,
      phase,
      paused,
      solved,
      destroyed,
      historyLength: history.length,
    });
    handle.debugSolve = () => {
      if (solved) return;
      for (const set of notes) set.clear();
      for (let i = 0; i < SUDOKU_CELLS; i += 1) board[i] = solution[i];
      finish();
    };
  }
  return handle;
}
