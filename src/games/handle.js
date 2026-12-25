import {
  getHandlePinyin,
  handleGuessLimit,
  handleScore,
  handleShareText,
  isHandleWord,
  normalizeHandleWord,
  pickHandleAnswer,
  scoreHandleGuess,
} from '../logic/handle.js';
import { icon } from '../lib/icons.js';
import { formatScore, clamp } from '../lib/utils.js';
import { getLocalDateKey } from '../lib/profile.js';
import { idiomModeNavMarkup } from './idiom-modes.js';
import { IDIOMS } from '../logic/idiom.js';

const STATE_LABEL = { green: '位置正确', yellow: '存在但位置不对', gray: '不在答案中' };
let globalRound = 0;

function template(limit) {
  return `
    <div class="handle-game">
      <div class="play-layout">
        <div class="play-main">
          ${idiomModeNavMarkup('handle')}
          <section class="stage-wrap handle-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('sparkles', 15)} 汉兜 <strong id="handle-word">四字成语</strong></span>
                <span class="hud-pill">${icon('target', 15)} 最多 <strong id="handle-limit">${limit}</strong> 次</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="handle-score">0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="handle-round" id="handle-round">第 1 局</span>
            </div>
            <div class="handle-board-wrap">
              <div class="handle-board" id="handle-board" role="grid" aria-label="汉兜猜词棋盘"></div>
              <div class="handle-legend" aria-hidden="true">
                <span><i class="handle-dot is-green"></i>字/拼音都对</span>
                <span><i class="handle-dot is-yellow"></i>有这个字/读音</span>
                <span><i class="handle-dot is-gray"></i>没有</span>
              </div>
            </div>
            <form class="handle-form" id="handle-form" autocomplete="off">
              <label class="handle-input-label" for="handle-input">输入四字成语</label>
              <input class="handle-input" id="handle-input" name="guess" type="text" inputmode="text" maxlength="4" placeholder="例如：画龙点睛" aria-describedby="handle-hint" />
              <button class="btn btn--coral handle-submit" id="handle-submit" type="submit">猜一猜 ${icon('arrow-right', 16)}</button>
            </form>
            <p class="handle-hint" id="handle-hint" aria-live="polite">输入一个四字成语；每个字和它的拼音都会给出绿 / 黄 / 灰提示。</p>
            <div id="handle-overlay"></div>
          </section>
          <div class="handle-actions">
            <button class="btn btn--ghost" id="handle-restart" type="button">${icon('restart', 16)} 重新开局</button>
            <button class="btn btn--ghost" id="handle-hint-btn" type="button">${icon('sparkles', 16)} 提示一个字</button>
            <a class="btn btn--ghost" href="#/play/idiom?mode=handle&daily=${getLocalDateKey()}">${icon('clock', 16)} 每日汉兜</a>
            <a class="btn btn--ghost" href="#/play/idiom">${icon('book', 16)} 换回限时拼字</a>
            <p>每局一个四字成语，最多 ${limit} 次机会；绿色表示字和位置都对。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="handle-goal">
              <strong>猜出四字成语</strong>
              <span>字 + 拼音双重提示</span>
            </div>
            <p class="panel__text">每猜一次，四个字和它们的拼音都会亮起颜色；把字和读音一起锁定，就能用更少的次数猜中。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('book', 15)} 怎么玩</p>
            <ul class="handle-steps">
              <li><span>01</span><p>输入一个四字成语，点「猜一猜」；必须是词库里的常见成语。</p></li>
              <li><span>02</span><p>字：绿色 = 这个字位置对；黄色 = 有这个字但位置不对；灰色 = 没有。</p></li>
              <li><span>03</span><p>拼音：每个字的声母 / 韵母 / 声调整体给绿 / 黄 / 灰，能帮你排除同音字。</p></li>
              <li><span>04</span><p>${limit} 次内猜中即胜；同一个字出现多次时，按 Wordle 的计数规则处理。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">先随便猜一个常见成语，收集绿色位置和拼音线索；如果只差声调，优先试同音字。别急着猜生僻词。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function tileMarkup(item, submitted) {
  if (!submitted) return '<span class="handle-tile is-empty" aria-hidden="true"></span>';
  const pinyinState = item.pinyinState || 'gray';
  return `<div class="handle-tile is-${item.state}" role="gridcell" aria-label="${item.char}，${STATE_LABEL[item.state]}；拼音 ${item.text}，${STATE_LABEL[pinyinState]}"><strong>${item.char}</strong><small class="handle-pinyin is-${pinyinState}">${item.text}</small></div>`;
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy copy path (also covers denied clipboard permissions)
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } finally {
      area.remove();
    }
    return copied;
  } catch {
    return false;
  }
}

export function mountHandle(root, ctx) {
  const limit = handleGuessLimit(ctx.mode);
  let answer = null;
  let guesses = [];
  let results = [];
  let roundCount = 0;
  let score = 0;
  let finished = false;
  let won = false;
  let paused = false;
  let destroyed = false;
  let usedWords = new Set();
  let pending = null;
  let hintUsed = false;
  let hintPos = -1;

  root.innerHTML = template(limit);
  const els = {
    board: root.querySelector('#handle-board'),
    form: root.querySelector('#handle-form'),
    input: root.querySelector('#handle-input'),
    submit: root.querySelector('#handle-submit'),
    hint: root.querySelector('#handle-hint'),
    overlay: root.querySelector('#handle-overlay'),
    score: root.querySelector('#handle-score'),
    round: root.querySelector('#handle-round'),
    restart: root.querySelector('#handle-restart'),
    hintBtn: root.querySelector('#handle-hint-btn'),
    limit: root.querySelector('#handle-limit'),
  };
  els.limit.textContent = String(limit);

  function renderBoard() {
    const rows = [];
    for (let row = 0; row < limit; row += 1) {
      const result = results[row];
      if (result) {
        rows.push(
          `<div class="handle-row is-submitted" role="row">${result.chars
            .map((char, index) =>
              tileMarkup(
                { ...char, text: result.pinyin[index].text, pinyinState: result.pinyin[index].state },
                true,
              ),
            )
            .join('')}</div>`,
        );
      } else {
        const active = row === results.length && !finished;
        rows.push(
          `<div class="handle-row ${active ? 'is-active' : ''}" role="row" aria-label="第 ${row + 1} 次猜测${active ? '，当前行' : ''}">${Array.from(
            { length: 4 },
            () => tileMarkup(null, false),
          ).join('')}</div>`,
        );
      }
    }
    els.board.innerHTML = rows.join('');
    els.board.dataset.rows = String(results.length);
  }

  function updateHud() {
    els.score.textContent = formatScore(score);
    els.round.textContent = `第 ${roundCount} 局`;
    els.submit.disabled = finished || paused;
    els.input.disabled = finished || paused;
    els.hintBtn.disabled = finished || paused || hintUsed;
    els.restart.disabled = paused && false;
  }

  function startRound() {
    globalRound += 1;
    roundCount = globalRound;
    answer = pickHandleAnswer(Math.random, usedWords);
    usedWords.add(answer.word);
    guesses = [];
    results = [];
    score = 0;
    finished = false;
    won = false;
    paused = false;
    hintUsed = false;
    hintPos = -1;
    els.input.value = '';
    els.overlay.innerHTML = '';
    els.hint.textContent = '输入一个四字成语；每个字和它的拼音都会给出绿 / 黄 / 灰提示。';
    renderBoard();
    updateHud();
    els.input.focus({ preventScroll: true });
  }

  function resultOverlay() {
    const word = answer.word;
    const pinyin = answer.pinyin.join(' ');
    const meaning = IDIOMS.find((item) => item.word === word)?.meaning || '';
    els.overlay.innerHTML = `
      <div class="result-overlay handle-result-overlay">
        <div class="result-card handle-result-card" role="dialog" aria-modal="true" aria-labelledby="handle-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'book', 28)}</span>
          <p class="eyebrow">${won ? `HANDLE · ${guesses.length} / ${limit}` : `HANDLE · ${limit} / ${limit}`}</p>
          <h2 id="handle-result-title">${won ? '这个成语，被你猜中了！' : '次数用完了，答案揭晓'}</h2>
          <p class="result-card__desc">${won ? '字和拼音的线索都对上了。再来一局，试试更少的次数。' : '先看答案的拼音，再回想刚才的绿 / 黄线索；下一局会换一个成语。'}</p>
          <div class="handle-answer-reveal">
            <strong>${word}</strong>
            <span>${pinyin}</span>
          </div>
          ${meaning ? `<p class="handle-answer-meaning"><b>释义</b> ${meaning}</p>` : ''}
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${guesses.length}</strong><span>猜的次数</span></div>
            <div class="result-card__stat"><strong>${limit}</strong><span>次数上限</span></div>
            <div class="result-card__stat"><strong>${won ? '猜中' : '未猜中'}</strong><span>结果</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="handle-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="handle-share">${icon('sparkles', 16)} 复制战绩</button>
            <a class="btn btn--ghost" href="#/play/idiom">换回限时拼字</a>
            <button class="btn btn--ghost" type="button" id="handle-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#handle-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#handle-share')?.addEventListener('click', async () => {
      const text = handleShareText({ results, guesses: guesses.length, limit, daily: Boolean(ctx.dailyDate) });
      const copied = await copyText(text);
      ctx.toast?.(copied ? '已复制汉兜战绩，去分享吧' : '复制失败，可以截图分享');
    });
    els.overlay.querySelector('#handle-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#handle-again')?.focus({ preventScroll: true });
  }

  function revealHint() {
    if (finished || paused || hintUsed) return;
    const greenPositions = new Set();
    for (const result of results) {
      result.chars.forEach((item, index) => {
        if (item.state === 'green') greenPositions.add(index);
      });
    }
    const candidates = [...answer.word].map((_, index) => index).filter((index) => !greenPositions.has(index));
    const pool = candidates.length ? candidates : [...answer.word].map((_, index) => index);
    hintPos = pool[Math.floor(Math.random() * pool.length)];
    hintUsed = true;
    els.hint.textContent = `提示：第 ${hintPos + 1} 位是「${answer.word[hintPos]}」，读作 ${answer.pinyin[hintPos]}。`;
    ctx.playSfx('sparkle');
    updateHud();
  }

  function finishRound(isWin) {
    finished = true;
    won = isWin;
    score = handleScore({ guesses: guesses.length, limit, won });
    if (isWin) ctx.playSfx('win');
    else ctx.playSfx('fail');
    ctx.onFinish(score, isWin);
    updateHud();
    renderBoard();
    resultOverlay();
  }

  function submitGuess(raw, options = {}) {
    if (finished || paused) return { ok: false, reason: 'finished' };
    const word = normalizeHandleWord(raw);
    if ([...word].length !== 4) {
      if (!options.silent) els.hint.textContent = '请输入四字成语：4 个字，不能多也不能少。';
      return { ok: false, reason: 'length' };
    }
    if (!isHandleWord(word)) {
      if (!options.silent) els.hint.textContent = '这个四字词不在词库里，换一个常见成语试试。';
      return { ok: false, reason: 'word' };
    }
    if (guesses.includes(word)) {
      if (!options.silent) els.hint.textContent = '已经猜过这个成语了，换一个试试。';
      return { ok: false, reason: 'duplicate' };
    }
    const result = scoreHandleGuess(answer, word);
    if (!result) return { ok: false, reason: 'invalid' };
    guesses.push(word);
    results.push(result);
    els.input.value = '';
    renderBoard();
    updateHud();
    if (result.won) {
      els.hint.textContent = `猜中了！${word} · 用了 ${guesses.length} 次。`;
      finishRound(true);
      return { ok: true, won: true, result };
    }
    if (guesses.length >= limit) {
      els.hint.textContent = `次数用完了。答案是「${answer.word}」。`;
      finishRound(false);
      return { ok: true, won: false, result };
    }
    const greenCount = result.chars.filter((item) => item.state === 'green').length;
    const yellowCount = result.chars.filter((item) => item.state === 'yellow').length;
    const pinyinGreen = result.pinyin.filter((item) => item.state === 'green').length;
    const pinyinYellow = result.pinyin.filter((item) => item.state === 'yellow').length;
    els.hint.textContent = `字：${greenCount} 绿 / ${yellowCount} 黄 · 拼音：${pinyinGreen} 绿 / ${pinyinYellow} 黄；还有 ${limit - guesses.length} 次机会。`;
    ctx.playSfx('click');
    return { ok: true, won: false, result };
  }

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitGuess(els.input.value);
    els.input.focus({ preventScroll: true });
  });
  els.restart.addEventListener('click', () => ctx.restart());
  els.hintBtn.addEventListener('click', revealHint);

  startRound();

  const handle = {
    destroy() {
      destroyed = true;
      if (pending) window.clearTimeout(pending);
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
      mode: ctx.mode,
      limit,
      answer: answer?.word,
      pinyin: answer?.pinyin,
      guesses: [...guesses],
      results: results.map((result) => ({
        word: result.word,
        chars: result.chars.map((item) => item.state),
        pinyin: result.pinyin.map((item) => item.state),
        won: result.won,
      })),
      roundCount,
      score,
      finished,
      won,
      paused,
      hintUsed,
      hintPos,
    });
    handle.debugGuess = (word) => submitGuess(word, { silent: true });
    handle.debugAnswer = () => answer?.word;
    handle.debugSolve = () => {
      if (finished) return false;
      const result = submitGuess(answer.word, { silent: true });
      return Boolean(result.ok && result.won);
    };
  }
  return handle;
}
