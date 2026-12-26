import {
  buildIdiomRound,
  buildPoetryRound,
  checkIdiomAnswer,
  idiomModeConfig,
  pickIdiomEntry,
  pickPoetryLine,
  poemLineKey,
  shouldPickIdiomPoetry,
} from '../logic/idiom.js';
import { icon } from '../lib/icons.js';
import { formatScore, clamp } from '../lib/utils.js';
import { poemSpeechText } from '../logic/daily-poem.js';
import { mountHandle } from './handle.js';
import { mountFeihua } from './feihua.js';
import { idiomModeNavMarkup } from './idiom-modes.js';
import { mountJielong } from './jielong.js';

function template() {
  return `
    <div class="idiom-game">
      <div class="play-layout">
        <div class="play-main">
          ${idiomModeNavMarkup('quiz')}
          <section class="stage-wrap idiom-stage">
            <div class="stage-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('clock', 15)} 时间 <strong id="idiom-time">80</strong>s</span>
                <span class="hud-pill">${icon('star', 15)} 得分 <strong id="idiom-score">0</strong></span>
                <span class="hud-pill">${icon('flame', 15)} 连对 <strong id="idiom-combo">×0</strong></span>
              </div>
              <span class="hud-spacer"></span>
              <span class="idiom-round" id="idiom-round">第 1 题</span>
            </div>
            <div class="idiom-board" id="idiom-board">
              <div class="idiom-meaning">
                <span class="idiom-meaning__label" id="idiom-meaning-label">${icon('book', 15)} 释义</span>
                <p id="idiom-meaning"></p>
              </div>
              <div class="idiom-slots" id="idiom-slots" aria-label="题目答案"></div>
              <div class="idiom-tray" id="idiom-tray" aria-label="可选择的字"></div>
            </div>
            <p class="idiom-hint" id="idiom-hint">点击字块开始计时；把答案按正确顺序拼出来。</p>
            <div class="idiom-reveal" id="idiom-reveal" hidden></div>
            <div id="idiom-overlay"></div>
          </section>
          <div class="idiom-actions">
            <button class="btn btn--ghost" id="idiom-restart" type="button">${icon('restart', 16)} 重新开始</button>
            <button class="btn btn--ghost" id="idiom-skip" type="button">${icon('arrow-right', 16)} 跳过这题 <span class="idiom-skip-cost">-5s</span></button>
            <a class="btn btn--ghost" href="#/play/idiom?mode=handle">${icon('sparkles', 16)} 玩汉兜</a>
            <a class="btn btn--ghost" href="#/play/idiom?mode=feihua">${icon('sparkles', 16)} 飞花令</a>
            <p>字块上的字可以重复使用，按错了点一下已选的字就能拿回来。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel">
            <p class="panel__eyebrow">${icon('target', 15)} 本局目标</p>
            <div class="idiom-goal">
              <strong id="idiom-target">700</strong>
              <span>目标分数</span>
            </div>
            <div class="idiom-progress" aria-hidden="true"><i id="idiom-progress-fill"></i></div>
            <p class="panel__text">在时间结束前尽量多拼成语和诗句。答对加时，连对还有额外加分；时间到时达到目标就算过关。</p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('book', 15)} 怎么玩</p>
            <ul class="idiom-steps">
              <li><span>01</span><p>轻松模式看释义猜四字成语；挑战模式首题是古诗词，之后成语和诗词混合。</p></li>
              <li><span>02</span><p>从下面的字块里按顺序点出答案；挑战模式的候选字更多。</p></li>
              <li><span>03</span><p>点已选的字可以取回；答案填满后会自动判断。</p></li>
              <li><span>04</span><p>答对古诗词会展开整首诗；答对加分并加时，连对分数更高。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text" id="idiom-tip">挑战模式首题一定是古诗词，之后成语和诗词混合，候选字也更多；不确定时，先看释义里最关键的动词或名词，或者回忆上一句。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

export function mountIdiom(root, ctx) {
  if (ctx.variant === 'handle') return mountHandle(root, ctx);
  if (ctx.variant === 'feihua') return mountFeihua(root, ctx);
  if (ctx.variant === 'jielong') return mountJielong(root, ctx);
  const config = idiomModeConfig(ctx.mode);
  let remaining = config.seconds;
  let score = 0;
  let combo = 0;
  let roundCount = 0;
  let correctCount = 0;
  let started = false;
  let paused = false;
  let finished = false;
  let checking = false;
  let revealOpen = false;
  let lastTick = performance.now();
  let tickId = 0;
  let pendingTimeout = null;
  let destroyed = false;
  let currentRound = null;
  let chosen = [];
  const usedWords = new Set();
  const usedPoemLines = new Set();
  const bestBefore = ctx.getBest()?.score || 0;

  root.innerHTML = template();
  const els = {
    time: root.querySelector('#idiom-time'),
    score: root.querySelector('#idiom-score'),
    combo: root.querySelector('#idiom-combo'),
    round: root.querySelector('#idiom-round'),
    target: root.querySelector('#idiom-target'),
    progress: root.querySelector('#idiom-progress-fill'),
    meaning: root.querySelector('#idiom-meaning'),
    meaningLabel: root.querySelector('#idiom-meaning-label'),
    slots: root.querySelector('#idiom-slots'),
    tray: root.querySelector('#idiom-tray'),
    board: root.querySelector('#idiom-board'),
    hint: root.querySelector('#idiom-hint'),
    overlay: root.querySelector('#idiom-overlay'),
    reveal: root.querySelector('#idiom-reveal'),
    restart: root.querySelector('#idiom-restart'),
    skip: root.querySelector('#idiom-skip'),
  };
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
    els.round.textContent = `第 ${roundCount} 题 · ${currentRound?.type === 'poem' ? '诗词' : '成语'}`;
    els.progress.style.width = `${clamp((score / config.target) * 100, 0, 100)}%`;
    els.skip.disabled = finished || checking || revealOpen;
  }

  function nextRound() {
    window.speechSynthesis?.cancel?.();
    checking = false;
    chosen = [];
    revealOpen = false;
    els.reveal.hidden = true;
    els.reveal.innerHTML = '';
    roundCount += 1;
    const wantPoetry = shouldPickIdiomPoetry(ctx.mode, roundCount - 1, Math.random);
    if (wantPoetry) {
      const pick = pickPoetryLine(usedPoemLines, Math.random);
      usedPoemLines.add(poemLineKey(pick.poem, pick.lineIndex));
      currentRound = buildPoetryRound(pick.poem, pick.lineIndex, Math.random, ctx.mode);
    } else {
      const entry = pickIdiomEntry(usedWords);
      usedWords.add(entry.word);
      currentRound = buildIdiomRound(entry, Math.random, ctx.mode);
    }
    currentRound.tiles = currentRound.tiles.map((char, index) => ({ id: index, char }));
    if (currentRound.type === 'poem') {
      els.meaningLabel.innerHTML = `${icon('book', 15)} 诗词`;
      els.meaning.innerHTML = `<span class="idiom-poem-title">《${currentRound.title}》 · ${currentRound.author}</span><small>上一句：${currentRound.previousLine}</small>`;
    } else {
      els.meaningLabel.innerHTML = `${icon('book', 15)} 释义`;
      els.meaning.textContent = currentRound.meaning;
    }
    els.slots.classList.toggle('is-long', currentRound.answer.length > 4);
    els.tray.classList.toggle('is-crowded', currentRound.tiles.length > 6);
    els.board.classList.remove('is-correct');
    els.hint.textContent = started
      ? '把答案按正确顺序拼起来；点一下已选的字可以取回。'
      : '点击字块开始计时；把答案按正确顺序拼出来。';
    renderChoices();
    updateHud();
  }

  function renderChoices() {
    const chosenIds = new Set(chosen);
    els.slots.innerHTML = Array.from({ length: currentRound.answer.length }, (_, index) => {
      const tile = currentRound.tiles[chosen[index]];
      if (tile) {
        return `<button class="idiom-slot is-filled" type="button" data-slot="${index}" aria-label="第 ${index + 1} 个字：${tile.char}，点击取回">${tile.char}</button>`;
      }
      return `<span class="idiom-slot is-empty" aria-hidden="true">${index + 1}</span>`;
    }).join('');
    els.tray.innerHTML = currentRound.tiles
      .map(
        (tile) =>
          `<button class="idiom-tile${chosenIds.has(tile.id) ? ' is-used' : ''}" type="button" data-tile="${tile.id}" aria-label="选择字：${tile.char}" ${chosenIds.has(tile.id) || checking || revealOpen ? 'disabled' : ''}>${tile.char}</button>`,
      )
      .join('');
  }

  function startClock() {
    if (started || finished) return;
    started = true;
    lastTick = performance.now();
    els.hint.textContent = '把答案按正确顺序拼起来；点一下已选的字可以取回。';
  }

  function handleTile(tileId) {
    if (finished || checking || revealOpen) return;
    startClock();
    if (chosen.includes(tileId) || chosen.length >= currentRound.answer.length) return;
    chosen.push(tileId);
    ctx.playSfx('click');
    renderChoices();
    updateHud();
    if (chosen.length === currentRound.answer.length) checkAnswer();
  }

  function handleSlot(slotIndex) {
    if (finished || checking || revealOpen) return;
    if (slotIndex >= chosen.length) return;
    chosen.splice(slotIndex, 1);
    ctx.playSfx('select');
    renderChoices();
  }

  function checkAnswer() {
    checking = true;
    const answer = chosen.map((id) => currentRound.tiles[id].char);
    if (checkIdiomAnswer(answer, currentRound.answer)) {
      const gained = 100 + Math.min(5, combo) * 20;
      score += gained;
      combo += 1;
      correctCount += 1;
      remaining = Math.min(config.seconds, remaining + config.timeBonus);
      els.board.classList.add('is-correct');
      els.hint.textContent = `答对了！${currentRound.answer} · +${gained} 分，+${config.timeBonus} 秒`;
      ctx.playSfx('merge');
      updateHud();
      renderChoices();
      if (currentRound.type === 'poem') {
        later(() => openPoemReveal(currentRound), 480);
      } else {
        later(() => nextRound(), 380);
      }
      return;
    }
    combo = 0;
    ctx.playSfx('fail');
    els.slots.classList.add('is-shaking');
    els.hint.textContent = currentRound.type === 'poem'
      ? '顺序还不对，再看看上一句和作者。字可以取回来重新排。'
      : '顺序还不对，再看一眼释义。字可以取回来重新排。';
    updateHud();
    window.setTimeout(() => els.slots.classList.remove('is-shaking'), 320);
    later(() => {
      checking = false;
      chosen = [];
      renderChoices();
      updateHud();
    }, 380);
  }

  function openPoemReveal(round) {
    if (finished) return;
    revealOpen = true;
    els.reveal.hidden = false;
    els.reveal.innerHTML = `
      <div class="idiom-poem-card" role="dialog" aria-modal="true" aria-labelledby="idiom-poem-title">
        <p class="eyebrow">诗词补完</p>
        <h3 id="idiom-poem-title">《${round.title}》</h3>
        <p class="idiom-poem-author">${round.author}</p>
        <div class="idiom-poem-lines">
          ${round.lines
            .map(
              (line, index) =>
                `<span class="${index === round.lineIndex ? 'is-answer' : ''}">${line}${index % 2 === 0 ? '，' : '。'}</span>`,
            )
            .join('')}
        </div>
        <div class="idiom-poem-actions">
          <button class="btn btn--ghost btn--small" id="idiom-poem-read" type="button">${icon('volume', 15)} 朗读全诗</button>
          <button class="btn btn--coral" id="idiom-poem-continue" type="button">继续答题 ${icon('arrow-right', 16)}</button>
        </div>
      </div>
    `;
    els.reveal.querySelector('#idiom-poem-read')?.addEventListener('click', () => {
      const synth = window.speechSynthesis;
      if (!synth || typeof window.SpeechSynthesisUtterance !== 'function') {
        ctx.toast?.('当前浏览器不支持朗读，可以读一读文字');
        return;
      }
      if (synth.speaking || synth.pending) {
        synth.cancel();
        ctx.toast?.('已停止朗读');
        return;
      }
      const utterance = new SpeechSynthesisUtterance(poemSpeechText(round));
      utterance.lang = 'zh-CN';
      utterance.rate = 0.86;
      const voices = synth.getVoices?.() || [];
      const zhVoice = voices.find((voice) => /^zh(-|_)?(CN|Hans)/i.test(voice.lang)) || voices.find((voice) => /^zh/i.test(voice.lang));
      if (zhVoice) utterance.voice = zhVoice;
      synth.cancel();
      synth.speak(utterance);
      ctx.toast?.('正在朗读这一首…');
    });
    els.reveal.querySelector('#idiom-poem-continue')?.addEventListener('click', () => {
      revealOpen = false;
      els.reveal.hidden = true;
      els.reveal.innerHTML = '';
      lastTick = performance.now();
      ctx.playSfx('click');
      nextRound();
    });
    els.reveal.querySelector('#idiom-poem-continue')?.focus();
    ctx.playSfx('sparkle');
  }

  function skipRound() {
    if (finished || checking || revealOpen) return;
    startClock();
    remaining = Math.max(0, remaining - 5);
    combo = 0;
    els.hint.textContent = '跳过一题，扣 5 秒。';
    updateHud();
    nextRound();
  }

  function finish() {
    if (finished) return;
    finished = true;
    window.speechSynthesis?.cancel?.();
    checking = false;
    revealOpen = false;
    els.reveal.hidden = true;
    els.reveal.innerHTML = '';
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
        <div class="result-card" role="dialog" aria-modal="true" aria-labelledby="idiom-result-title">
          <span class="result-card__icon ${won ? 'is-win' : 'is-lose'}">${icon(won ? 'trophy' : 'book', 28)}</span>
          <h2 id="idiom-result-title">${won ? '出口成章！' : '时间到，差一点点'}</h2>
          <p class="result-card__desc">${won ? '这一局的目标已经拿下。再开一局，试试更高的连对。' : '先看释义里的关键词，再把字块按顺序拼起来。'}</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${correctCount}</strong><span>答对题目</span></div>
            <div class="result-card__stat"><strong>${formatScore(config.target)}</strong><span>目标分数</span></div>
            <div class="result-card__stat"><strong>${formatScore(Math.max(bestBefore, score))}</strong><span>最佳得分</span></div>
          </div>
          <div class="result-card__actions">
            <button class="btn btn--coral" type="button" id="idiom-again">再来一局 ${icon('restart', 16)}</button>
            <button class="btn btn--ghost" type="button" id="idiom-exit">回到游乐场</button>
          </div>
        </div>
      </div>
    `;
    els.overlay.querySelector('#idiom-again')?.addEventListener('click', () => ctx.restart());
    els.overlay.querySelector('#idiom-exit')?.addEventListener('click', () => ctx.exit());
    els.overlay.querySelector('#idiom-again')?.focus();
  }

  function tick() {
    if (paused || finished || revealOpen) return;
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

  els.tray.addEventListener('click', (event) => {
    const button = event.target.closest('[data-tile]');
    if (button) handleTile(Number(button.dataset.tile));
  });
  els.slots.addEventListener('click', (event) => {
    const button = event.target.closest('[data-slot]');
    if (button) handleSlot(Number(button.dataset.slot));
  });
  els.skip.addEventListener('click', skipRound);
  els.restart.addEventListener('click', () => ctx.restart());

  tickId = window.setInterval(tick, 100);
  nextRound();
  updateHud();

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
      remaining,
      score,
      combo,
      roundCount,
      correctCount,
      started,
      paused,
      finished,
      checking,
      revealOpen,
      chosen: [...chosen],
      type: currentRound?.type,
      answer: currentRound?.answer,
      title: currentRound?.title,
      lineIndex: currentRound?.lineIndex,
      tiles: currentRound?.tiles.map((tile) => tile.char),
    });
    handle.debugSolve = () => {
      if (finished || checking || revealOpen) return false;
      const usedIds = new Set();
      const indices = [...currentRound.answer].map((char) => {
        const tile = currentRound.tiles.find((item) => item.char === char && !usedIds.has(item.id));
        if (tile) usedIds.add(tile.id);
        return tile?.id;
      });
      if (indices.some((index) => index === undefined)) return false;
      chosen = indices;
      startClock();
      renderChoices();
      checkAnswer();
      return true;
    };
  }
  return handle;
}
