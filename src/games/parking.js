import {
  PARKING_HINTS,
  PARKING_LEVEL_TOTAL,
  PARKING_SIZE,
  createParkingLevel,
  parkingBreakIce,
  parkingCarPoints,
  parkingChapterFor,
  parkingClampLevel,
  parkingClearableCars,
  parkingDriverFor,
  parkingExitInfo,
  parkingHint,
  parkingLevelBonus,
  parkingRemoveCar,
  parkingRevealCar,
  solveParkingLevel,
} from '../logic/parking.js';
import { icon } from '../lib/icons.js';
import { formatScore, prefersReducedMotion } from '../lib/utils.js';
import { getQaGameSpeed } from '../lib/qa.js';

const LEVEL_TOTAL = PARKING_LEVEL_TOTAL;
const SIZE = PARKING_SIZE;
const TONE_COUNT = 8;
const TONE_NAMES = ['珊瑚', '蜜糖', '苔绿', '湖蓝', '丁香', '青釉', '玫瑰', '奶杏'];
const DIR_LABEL = { up: '向上', right: '向右', down: '向下', left: '向左' };
const ROTATION = { right: '0deg', down: '90deg', left: '180deg', up: '-90deg' };
const DEFAULT_STATUS = '点一辆车，前方无车就能开走';
const DEFAULT_HINT = '点一辆车：它箭头前方一路空到边界，就会自动驶出停车场；被挡住会抖一下。';

function template(modeName) {
  const slots = Array.from(
    { length: SIZE * SIZE },
    (_, index) =>
      `<span class="parking-slot" style="--r:${Math.floor(index / SIZE)};--c:${index % SIZE}"></span>`,
  ).join('');

  return `
    <div class="parking-game">
      <div class="play-layout">
        <div class="play-main">
          <section class="stage-wrap parking-stage" aria-label="一键挪车">
            <div class="stage-bar parking-bar">
              <div class="hud-row">
                <span class="hud-pill hud-pill--accent">${icon('star', 15)} 得分 <strong id="pk-score">0</strong></span>
                <span class="hud-pill">${icon('box', 15)} 剩余 <strong id="pk-left">0</strong> 辆</span>
                <span class="hud-pill">${icon('layers', 15)} 关卡 <strong id="pk-level">1</strong> / ${LEVEL_TOTAL}</span>
              </div>
              <span class="hud-spacer"></span>
              <span class="parking-status" id="pk-status" role="status" aria-live="polite">${DEFAULT_STATUS}</span>
            </div>
            <div class="parking-lot-wrap">
              <div class="parking-lot">
                <span class="parking-lot__sign" aria-hidden="true"><b>P</b><i>6×6</i></span>
                <span class="parking-lot__bush parking-lot__bush--tr" aria-hidden="true"></span>
                <span class="parking-lot__bush parking-lot__bush--bl" aria-hidden="true"></span>
                <div class="parking-board" id="pk-board" role="group" aria-label="6×6 停车场：点一辆前方畅通的车让它驶出">
                  <div class="parking-grid" id="pk-grid" aria-hidden="true">${slots}</div>
                  <div class="parking-lanes" id="pk-lanes" aria-hidden="true"></div>
                  <div class="parking-cars" id="pk-cars"></div>
                  <div class="parking-floats" id="pk-floats" aria-hidden="true"></div>
                </div>
                <span class="parking-exit parking-exit--top" aria-hidden="true">${icon('arrow-up', 12)}</span>
                <span class="parking-exit parking-exit--right" aria-hidden="true">${icon('arrow-right', 12)}</span>
                <span class="parking-exit parking-exit--bottom" aria-hidden="true">${icon('arrow-down', 12)}</span>
                <span class="parking-exit parking-exit--left" aria-hidden="true">${icon('arrow-left', 12)}</span>
              </div>
              <div id="pk-overlay"></div>
            </div>
            <p class="parking-hint" id="pk-hint">${DEFAULT_HINT}</p>
          </section>
          <div class="parking-actions">
            <button class="btn btn--ghost" id="pk-hint-btn" type="button">${icon('eye', 16)} 提示 <span class="parking-hint-count" id="pk-hint-count">${PARKING_HINTS}</span></button>
            <button class="btn btn--ghost" id="pk-retry-btn" type="button">${icon('restart', 16)} 重玩本关</button>
            <button class="btn btn--ghost" id="pk-restart-btn" type="button">${icon('undo', 16)} 重新开局</button>
            <p>每关 3 次提示：先找箭头前方没有车的那一辆。清掉一辆，路只会更空。</p>
          </div>
        </div>
        <aside class="play-side">
          <section class="panel parking-panel">
            <p class="panel__eyebrow">${icon('target', 15)} 这一关 · ${modeName}</p>
            <div class="parking-stats">
              <div><strong id="pk-side-left">0</strong><span>剩余车辆</span></div>
              <div><strong id="pk-side-hints">${PARKING_HINTS}</strong><span>剩余提示</span></div>
              <div><strong id="pk-best">—</strong><span>最佳成绩</span></div>
            </div>
            <p class="panel__text">车只能顺着箭头方向开。箭头前方到边界全是空的，点一下它就会自己驶出；清空全部车辆过关。</p>
            <p class="parking-special-note" id="pk-special-note" hidden></p>
          </section>
          <section class="panel parking-chapter" aria-labelledby="pk-chapter-name">
            <p class="panel__eyebrow">${icon('leaf', 15)} 当前章节</p>
            <div class="parking-chapter__banner">
              <img id="pk-chapter-img" src="assets/parking/chapters/chapter-1.webp" alt="" width="768" height="512" loading="lazy" />
            </div>
            <strong class="parking-chapter__name" id="pk-chapter-name"></strong>
            <p class="panel__text" id="pk-chapter-desc"></p>
            <p class="parking-chapter__progress" id="pk-chapter-progress"></p>
          </section>
          <section class="panel">
            <p class="panel__eyebrow">${icon('info', 15)} 怎么玩</p>
            <ul class="parking-steps">
              <li><span>01</span><p>看车身箭头：横车向左或向右，竖车向上或向下。</p></li>
              <li><span>02</span><p>顺着箭头一路看到边界：中间没有别的车，点它就会开走。</p></li>
              <li><span>03</span><p>被挡住时车辆会抖一下，挡路的车会亮起；先清掉它。</p></li>
              <li><span>04</span><p>卡住就点「提示」：高亮现在能走的车，并画出绿色出口车道。</p></li>
              <li><span>05</span><p>第 5 关起出现冰封车 / 问号车：先点一下破冰或揭晓箭头，再点一次才会驶出。</p></li>
            </ul>
          </section>
          <section class="panel panel--flat">
            <p class="panel__eyebrow">${icon('sparkles', 15)} 小提示</p>
            <p class="panel__text">清掉一辆车，路只会更空，不会把自己堵死。先走边缘一眼能看穿的车，再一层层往里拆；每关 3 次提示，省着用还能多拿过关奖励。</p>
          </section>
        </aside>
      </div>
    </div>
  `;
}

function carBox(car) {
  if (car.orientation === 'h') {
    return {
      left: (car.col / SIZE) * 100,
      top: (car.row / SIZE) * 100,
      width: (car.length / SIZE) * 100,
      height: 100 / SIZE,
    };
  }
  // 竖车用同一套「横向向右」的车模，绕车身中心旋转 ±90° 后落进纵向格子。
  const centerCol = car.col + 0.5;
  const centerRow = car.row + car.length / 2;
  return {
    left: ((centerCol - car.length / 2) / SIZE) * 100,
    top: ((centerRow - 0.5) / SIZE) * 100,
    width: (car.length / SIZE) * 100,
    height: 100 / SIZE,
  };
}

function carMarkup(car, driver) {
  const arrow = car.hidden ? '<span class="parking-car__mystery" aria-hidden="true">?</span>' : icon('arrow-right', 18);
  const ice = car.ice
    ? `<span class="parking-car__ice" aria-hidden="true"><span class="parking-car__ice-snow">${icon('snowflake', 15)}</span><span class="parking-car__ice-tag">冰封</span></span>`
    : '';
  return `
    <span class="parking-car__rig">
      <span class="parking-car__shadow"></span>
      <span class="parking-car__wheel parking-car__wheel--fl"></span>
      <span class="parking-car__wheel parking-car__wheel--fr"></span>
      <span class="parking-car__wheel parking-car__wheel--rl"></span>
      <span class="parking-car__wheel parking-car__wheel--rr"></span>
      <span class="parking-car__body">
        <span class="parking-car__gloss"></span>
        <span class="parking-car__stripe"></span>
        <span class="parking-car__glass parking-car__glass--front"></span>
        <span class="parking-car__glass parking-car__glass--rear"></span>
        <span class="parking-car__lamp parking-car__lamp--hl parking-car__lamp--hl1"></span>
        <span class="parking-car__lamp parking-car__lamp--hl parking-car__lamp--hl2"></span>
        <span class="parking-car__lamp parking-car__lamp--tl parking-car__lamp--tl1"></span>
        <span class="parking-car__lamp parking-car__lamp--tl parking-car__lamp--tl2"></span>
        <span class="parking-car__arrow">${arrow}</span>
      </span>
      ${ice}
      <span class="parking-car__driver" aria-hidden="true"><img src="${driver.img}" alt="" width="160" height="160" loading="lazy" /></span>
    </span>
  `;
}

function describeCar(car, driver) {
  const tone = TONE_NAMES[(car.id - 1) % TONE_COUNT];
  const shape = car.orientation === 'h' ? '横车' : '竖车';
  const special = car.hidden
    ? '，箭头被问号遮住，点一下先揭晓'
    : car.ice
      ? '，被冰封住，点一下先破冰'
      : '';
  return `第 ${car.row + 1} 行第 ${car.col + 1} 列的${driver.name}司机，${tone}色${shape}，${car.length} 格，箭头${DIR_LABEL[car.direction]}${special}。按回车或空格尝试`;
}

function laneMarkup(car, path) {
  if (!path.length) return '';
  const rows = path.map((cell) => cell.row);
  const cols = path.map((cell) => cell.col);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);
  const vertical = car.orientation === 'v';
  const left = (minCol / SIZE) * 100;
  const top = (minRow / SIZE) * 100;
  const width = ((maxCol - minCol + 1) / SIZE) * 100;
  const height = ((maxRow - minRow + 1) / SIZE) * 100;
  const arrow = {
    right: 'arrow-right',
    left: 'arrow-left',
    down: 'arrow-down',
    up: 'arrow-up',
  }[car.direction];
  return `
    <span class="parking-lane parking-lane--${car.direction}${vertical ? ' parking-lane--v' : ' parking-lane--h'}" style="left:${left}%;top:${top}%;width:${width}%;height:${height}%">
      <span class="parking-lane__fill"></span>
      <span class="parking-lane__tip">${icon(arrow, 14)}</span>
    </span>
  `;
}

export function mountParking(root, ctx = {}) {
  const mode = ctx.mode === 'standard' ? 'standard' : 'easy';
  const modeName = mode === 'standard' ? '挑战' : '轻松';
  const reduceMotion = prefersReducedMotion();
  const qaSpeed = getQaGameSpeed();
  const exitMs = reduceMotion ? 90 : Math.max(110, Math.round(460 / qaSpeed));
  const floatMs = reduceMotion ? 300 : Math.max(320, Math.round(850 / Math.sqrt(qaSpeed)));

  let levelIndex = 0;
  let lastChapterNumber = null;
  let state = null;
  let score = 0;
  let levelStartScore = 0;
  let hintsLeft = PARKING_HINTS;
  let blockedClicks = 0;
  let clearedCount = 0;
  let levelCarCount = 0;
  let phase = 'playing';
  let paused = false;
  let destroyed = false;
  let hintCarId = null;
  let hintTimer = 0;
  let clearTimer = 0;
  let blockerTimer = 0;
  let statusText = DEFAULT_STATUS;
  let statusTone = '';
  const timeouts = new Set();

  root.innerHTML = template(modeName);
  const els = {
    stage: root.querySelector('.parking-stage'),
    board: root.querySelector('#pk-board'),
    cars: root.querySelector('#pk-cars'),
    lanes: root.querySelector('#pk-lanes'),
    floats: root.querySelector('#pk-floats'),
    overlay: root.querySelector('#pk-overlay'),
    score: root.querySelector('#pk-score'),
    left: root.querySelector('#pk-left'),
    level: root.querySelector('#pk-level'),
    status: root.querySelector('#pk-status'),
    hint: root.querySelector('#pk-hint'),
    hintBtn: root.querySelector('#pk-hint-btn'),
    hintCount: root.querySelector('#pk-hint-count'),
    sideLeft: root.querySelector('#pk-side-left'),
    sideHints: root.querySelector('#pk-side-hints'),
    best: root.querySelector('#pk-best'),
    specialNote: root.querySelector('#pk-special-note'),
    chapterImg: root.querySelector('#pk-chapter-img'),
    chapterName: root.querySelector('#pk-chapter-name'),
    chapterDesc: root.querySelector('#pk-chapter-desc'),
    chapterProgress: root.querySelector('#pk-chapter-progress'),
    retryBtn: root.querySelector('#pk-retry-btn'),
    restartBtn: root.querySelector('#pk-restart-btn'),
  };

  els.board.style.setProperty('--pk-exit-ms', `${exitMs}ms`);
  els.board.style.setProperty('--pk-float-ms', `${floatMs}ms`);

  /* ----------------------------- timers ----------------------------- */

  function later(fn, ms) {
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      if (!destroyed) fn();
    }, ms);
    timeouts.add(id);
    return id;
  }

  function cancelLater(id) {
    if (!id) return;
    window.clearTimeout(id);
    timeouts.delete(id);
  }

  function clearTimers() {
    for (const id of timeouts) window.clearTimeout(id);
    timeouts.clear();
    hintTimer = 0;
    clearTimer = 0;
    blockerTimer = 0;
  }

  /* ----------------------------- rendering ----------------------------- */

  function getCarNode(carId) {
    return els.cars.querySelector(`.parking-car[data-car-id="${carId}"]`);
  }

  function createCarNode(car) {
    const driver = parkingDriverFor(car, levelIndex);
    const node = document.createElement('button');
    node.type = 'button';
    node.className = [
      'parking-car',
      `parking-car--${car.orientation}`,
      `parking-car--${car.direction}`,
      `parking-car--len-${car.length}`,
      `parking-car--tone-${(car.id - 1) % TONE_COUNT}`,
      car.ice ? 'is-ice' : '',
      car.hidden ? 'is-hidden' : '',
    ].join(' ');
    node.dataset.carId = String(car.id);
    node.dataset.driver = driver.id;
    node.dataset.special = car.ice ? 'ice' : car.hidden ? 'mystery' : '';
    node.style.setProperty('--rot', ROTATION[car.direction] || '0deg');
    const box = carBox(car);
    node.style.left = `${box.left}%`;
    node.style.top = `${box.top}%`;
    node.style.width = `${box.width}%`;
    node.style.height = `${box.height}%`;
    node.setAttribute('aria-label', describeCar(car, driver));
    node.innerHTML = carMarkup(car, driver);
    return node;
  }

  function refreshCarNode(carId, refocus = false) {
    const old = getCarNode(carId);
    const car = state.cars.find((item) => item.id === carId);
    if (!old || !car) return;
    const fresh = createCarNode(car);
    old.replaceWith(fresh);
    if (refocus) fresh.focus({ preventScroll: true });
  }

  function buildCars() {
    els.cars.innerHTML = '';
    for (const car of state.cars) els.cars.appendChild(createCarNode(car));
  }

  function renderStatus() {
    els.status.textContent = paused ? '已暂停' : statusText;
    els.status.dataset.tone = paused ? '' : statusTone;
  }

  function setStatus(text, tone = '') {
    statusText = text;
    statusTone = tone;
    renderStatus();
  }

  function setHintText(text) {
    els.hint.textContent = text;
  }

  function updateHud() {
    const remaining = state ? state.cars.length : 0;
    els.score.textContent = formatScore(score);
    els.left.textContent = String(remaining);
    els.level.textContent = String(levelIndex + 1);
    els.hintCount.textContent = String(hintsLeft);
    els.sideLeft.textContent = String(remaining);
    els.sideHints.textContent = String(hintsLeft);
    const bestScore = Math.max(score, Number(ctx.getBest?.()?.score) || 0);
    els.best.textContent = bestScore > 0 ? formatScore(bestScore) : '—';
    const special = state?.special;
    if (els.specialNote) {
      const remainingFrozen = state ? state.cars.filter((item) => item.ice).length : 0;
      const remainingMystery = state ? state.cars.filter((item) => item.hidden).length : 0;
      const parts = [];
      if (remainingFrozen) parts.push(`${remainingFrozen} 辆冰封车`);
      if (remainingMystery) parts.push(`${remainingMystery} 辆问号车`);
      const prefix = special?.boss ? '冰封 BOSS' : special?.checkpoint ? '冰封检查站' : '特殊车';
      els.specialNote.textContent = parts.length
        ? `${prefix} · ${parts.join(' + ')}`
        : special?.boss || special?.checkpoint
          ? `${prefix} · 已破冰`
          : '';
      els.specialNote.hidden = !els.specialNote.textContent;
      els.specialNote.dataset.kind = special?.boss ? 'boss' : special?.checkpoint ? 'checkpoint' : 'normal';
    }
    const hintDisabled = hintsLeft <= 0 || phase !== 'playing' || paused;
    els.hintBtn.disabled = hintDisabled;
    els.hintBtn.setAttribute('aria-disabled', String(hintDisabled));
    els.hintBtn.title = hintsLeft <= 0 ? '本关提示已用完，可以重玩本关' : '高亮一辆现在就能开走的车';
    renderStatus();
  }

  function bumpScore() {
    const pill = els.score.closest('.hud-pill');
    if (!pill) return;
    pill.classList.remove('is-bump');
    void pill.offsetWidth;
    pill.classList.add('is-bump');
    later(() => pill.classList.remove('is-bump'), 340);
  }

  function spawnFloat(car, text) {
    const cx = ((car.col + (car.orientation === 'h' ? car.length / 2 : 0.5)) / SIZE) * 100;
    const cy = ((car.row + (car.orientation === 'v' ? car.length / 2 : 0.5)) / SIZE) * 100;
    const node = document.createElement('span');
    node.className = 'parking-float';
    node.textContent = text;
    node.style.left = `${cx}%`;
    node.style.top = `${cy}%`;
    els.floats.appendChild(node);
    later(() => node.remove(), floatMs + 100);
  }

  /* ----------------------------- hint ----------------------------- */

  function clearHint() {
    if (hintTimer) {
      cancelLater(hintTimer);
      hintTimer = 0;
    }
    hintCarId = null;
    els.lanes.innerHTML = '';
    els.cars.querySelectorAll('.parking-car.is-hint').forEach((node) => node.classList.remove('is-hint'));
  }

  function showHint() {
    if (phase !== 'playing' || paused || destroyed) return;
    if (hintsLeft <= 0) {
      ctx.toast?.('本关的 3 次提示用完了，可以点「重玩本关」再来一次');
      ctx.playSfx?.('click');
      return;
    }
    const hint = parkingHint(state);
    if (!hint) {
      ctx.toast?.('这一关好像没有能走的车了，点「重玩本关」重新来');
      return;
    }
    clearHint();
    hintsLeft -= 1;
    hintCarId = hint.carId;
    const car = state.cars[hint.index];
    const node = getCarNode(hint.carId);
    node?.classList.add('is-hint');
    if (car) els.lanes.innerHTML = laneMarkup(car, hint.path);
    const driver = car ? parkingDriverFor(car, levelIndex) : null;
    ctx.playSfx?.('select');
    setStatus(
      car?.ice ? '高亮车被冰封着，先破冰' : car?.hidden ? '高亮车箭头还没揭晓' : '高亮车现在就能开走',
      'hint',
    );
    setHintText(
      hint.path.length
        ? car?.ice
          ? `高亮的是${driver.name}的冰封车：先点一下破冰，再点一次就会沿着绿色车道驶出。`
          : car?.hidden
            ? `高亮的是${driver.name}的问号车：先点一下揭晓箭头，再点一次就会沿着绿色车道驶出。`
            : '高亮的车现在就能开走，绿色车道就是它一路空到边界的出口路线。'
        : car?.ice
          ? `高亮的是${driver.name}的冰封车：先点一下破冰，再点一次就会驶出。`
          : car?.hidden
            ? `高亮的是${driver.name}的问号车：先点一下揭晓箭头，再点一次就会驶出。`
            : '高亮的车已经贴着边界，点一下就能开走。',
    );
    updateHud();
    hintTimer = later(() => {
      hintTimer = 0;
      clearHint();
    }, 6500);
  }

  /* ----------------------------- exit / blocked ----------------------------- */

  function shakeCar(node) {
    if (!node) return;
    node.classList.remove('is-shaking');
    void node.offsetWidth;
    node.classList.add('is-shaking');
    later(() => node.classList.remove('is-shaking'), 430);
  }

  function attemptExit(carId) {
    if (phase !== 'playing' || paused || destroyed) return false;
    const car = state.cars.find((item) => item.id === carId);
    if (!car) return false;
    const node = getCarNode(carId);
    if (node?.classList.contains('is-leaving')) return false;

    const driver = parkingDriverFor(car, levelIndex);
    const wasFocused = Boolean(node && document.activeElement === node);
    if (car.hidden) {
      state = parkingRevealCar(state, carId) || state;
      refreshCarNode(carId, wasFocused);
      ctx.playSfx?.('sparkle');
      setStatus(`问号揭开：${driver.name}的箭头${DIR_LABEL[car.direction]}`, 'hint');
      setHintText('箭头露出来了，再点一次；前方畅通就会驶出。');
      spawnFloat(car, '?');
      updateHud();
      return true;
    }
    if (car.ice) {
      state = parkingBreakIce(state, carId) || state;
      refreshCarNode(carId, wasFocused);
      ctx.playSfx?.('hit');
      setStatus(`冰层碎了！再点一次让${driver.name}驶出`, 'hint');
      setHintText('冰封车要先破冰，再点一次才会驶出；被挡住时仍要先清掉挡路的车。');
      spawnFloat(car, '破冰');
      updateHud();
      return true;
    }

    const info = parkingExitInfo(state, carId);
    if (!info) return false;

    if (!info.canExit) {
      blockedClicks += 1;
      shakeCar(node);
      if (info.blocker) {
        const blockerNode = getCarNode(info.blocker.id);
        if (blockerNode) {
          if (blockerTimer) cancelLater(blockerTimer);
          els.cars.querySelectorAll('.parking-car.is-blocker').forEach((item) => item.classList.remove('is-blocker'));
          blockerNode.classList.add('is-blocker');
          blockerTimer = later(() => {
            blockerTimer = 0;
            blockerNode.classList.remove('is-blocker');
          }, 720);
        }
      }
      ctx.playSfx?.('hit');
      ctx.toast?.('前面有车挡着，先把挡路的车挪开');
      setStatus('前面被挡住了，先清掉挡路的车', 'warn');
      setHintText('这辆车箭头前方还有车挡着。顺着箭头方向找第一辆挡路的车，先把它送出去。');
      updateHud();
      return false;
    }

    clearHint();
    const next = parkingRemoveCar(state, carId);
    if (!next) return false;
    state = next;
    clearedCount += 1;
    const points = parkingCarPoints(car);
    score += points;
    ctx.playSfx?.('whoosh');
    bumpScore();

    if (node) {
      const cell = (els.board.clientWidth || 1) / SIZE;
      const margin = cell * 0.7;
      let tx = 0;
      let ty = 0;
      if (car.direction === 'right') tx = (SIZE - car.col - car.length) * cell + margin;
      else if (car.direction === 'left') tx = -(car.col + car.length) * cell - margin;
      else if (car.direction === 'down') ty = (SIZE - car.row - car.length) * cell + margin;
      else ty = -(car.row + car.length) * cell - margin;
      node.style.setProperty('--tx', `${tx}px`);
      node.style.setProperty('--ty', `${ty}px`);
      void node.offsetWidth;
      node.classList.add('is-leaving');
      node.style.pointerEvents = 'none';
      node.tabIndex = -1;
      node.setAttribute('aria-hidden', 'true');
      later(() => node.remove(), exitMs + 140);
    }
    spawnFloat(car, `+${points}`);

    if (state.cars.length === 0) {
      phase = 'clearing';
      setStatus('清场成功！', 'good');
      setHintText('所有车都开走了，正在结算这一关…');
      updateHud();
      clearTimer = later(() => {
        clearTimer = 0;
        showLevelClear();
      }, exitMs + 140);
    } else {
      setStatus(`${driver.name}开走了！还剩 ${state.cars.length} 辆`, '');
      setHintText(`${driver.name}司机开走了！继续找箭头前方没有车的车辆。清掉一辆，路只会更空。`);
      updateHud();
    }
    return true;
  }

  /* ----------------------------- level flow ----------------------------- */

  function applyChapter() {
    const chapter = parkingChapterFor(levelIndex);
    const changed = lastChapterNumber !== null && lastChapterNumber !== chapter.chapterNumber;
    lastChapterNumber = chapter.chapterNumber;
    els.stage.dataset.chapter = chapter.id;
    els.chapterImg.src = chapter.banner;
    els.chapterImg.alt = `${chapter.name}插画`;
    els.chapterName.textContent = chapter.echo
      ? `${chapter.name} · 回响 ${chapter.loop}`
      : chapter.name;
    els.chapterDesc.textContent = chapter.tagline;
    els.chapterProgress.textContent = `第 ${chapter.chapterNumber} 章 · 本章第 ${chapter.number} / ${chapter.size} 关 · 全程 ${levelIndex + 1} / ${LEVEL_TOTAL}`;
    if (changed) {
      ctx.toast?.(`进入第 ${chapter.chapterNumber} 章 · ${chapter.name}${chapter.echo ? ` 回响 ${chapter.loop}` : ''}`);
    }
  }

  function loadLevel(index, { resetLevelScore = false } = {}) {
    clearTimers();
    clearHint();
    if (resetLevelScore) score = levelStartScore;
    levelIndex = parkingClampLevel(index);
    state = createParkingLevel(mode, levelIndex, Math.random);
    levelStartScore = score;
    hintsLeft = PARKING_HINTS;
    blockedClicks = 0;
    clearedCount = 0;
    levelCarCount = state.cars.length;
    phase = 'playing';
    els.overlay.innerHTML = '';
    els.floats.innerHTML = '';
    els.score.closest('.hud-pill')?.classList.remove('is-bump');
    buildCars();
    applyChapter();
    setStatus(DEFAULT_STATUS);
    setHintText(DEFAULT_HINT);
    updateHud();
  }

  function restartRun() {
    if (typeof ctx.restart === 'function') {
      ctx.restart();
      return;
    }
    score = 0;
    levelStartScore = 0;
    loadLevel(0);
  }

  function showLevelClear() {
    if (phase !== 'playing' && phase !== 'clearing') return;
    if (state.cars.length > 0) return;
    phase = 'level-clear';
    clearHint();
    els.cars.querySelectorAll('.parking-car.is-leaving').forEach((node) => node.remove());
    els.floats.innerHTML = '';

    const finalLevel = levelIndex >= LEVEL_TOTAL - 1;
    const chapter = parkingChapterFor(levelIndex);
    const nextChapter = parkingChapterFor(Math.min(LEVEL_TOTAL - 1, levelIndex + 1));
    const nextChapterNote =
      !finalLevel && nextChapter.chapterNumber !== chapter.chapterNumber
        ? `<br /><small>下一章：第 ${nextChapter.chapterNumber} 章 · ${nextChapter.name}${nextChapter.echo ? ` 回响 ${nextChapter.loop}` : ''}</small>`
        : '';
    const bonus = parkingLevelBonus({ mode, hintsLeft, blockedClicks, levelIndex });
    score += bonus;
    if (finalLevel) {
      phase = 'complete';
      ctx.onFinish?.(score, true);
      ctx.playSfx?.('win');
    } else {
      ctx.onProgress?.(score, false);
      ctx.playSfx?.('chain');
    }
    setStatus(finalLevel ? '999 关全部通关！' : '清场成功！', 'good');
    updateHud();

    els.overlay.innerHTML = `
      <div class="result-overlay parking-result">
        <div class="result-card parking-result-card" role="dialog" aria-modal="true" aria-labelledby="pk-result-title">
          <span class="result-card__icon ${finalLevel ? 'is-win' : ''}">${icon(finalLevel ? 'trophy' : 'sparkles', 28)}</span>
          <p class="parking-result__eyebrow">${finalLevel ? `999 / ${LEVEL_TOTAL} · 全部通关` : `第 ${levelIndex + 1} 关 · ${chapter.name} · 清场成功`}</p>
          <h2 id="pk-result-title">${finalLevel ? '整座停车场都清空了！' : '清场成功，一路畅通！'}</h2>
          <p class="result-card__desc">${
            finalLevel
              ? '999 关的车辆全部驶出。再来一局会重新排车，依旧从第 1 关出发。'
              : `下一关会再多几辆车。先找箭头前方一眼能看穿的车，一层层往里拆。${nextChapterNote}`
          }</p>
          <div class="result-card__stats">
            <div class="result-card__stat"><strong>${formatScore(score)}</strong><span>本局得分</span></div>
            <div class="result-card__stat"><strong>${clearedCount}</strong><span>本关清空</span></div>
            <div class="result-card__stat"><strong>+${bonus}</strong><span>过关奖励</span></div>
            <div class="result-card__stat"><strong>${levelIndex + 1} / ${LEVEL_TOTAL}</strong><span>关卡进度</span></div>
          </div>
          <div class="result-card__actions">
            ${
              finalLevel
                ? `<button class="btn btn--coral" type="button" id="pk-again">再来一局 ${icon('restart', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="pk-exit">回到游乐场</button>`
                : `<button class="btn btn--coral" type="button" id="pk-next">下一关 ${icon('arrow-right', 16)}</button>
                   <button class="btn btn--ghost" type="button" id="pk-retry-result">重玩本关</button>
                   <button class="btn btn--ghost" type="button" id="pk-exit">回到游乐场</button>`
            }
          </div>
        </div>
      </div>
    `;

    els.overlay.querySelector('#pk-next')?.addEventListener('click', () => loadLevel(levelIndex + 1));
    els.overlay.querySelector('#pk-retry-result')?.addEventListener('click', () =>
      loadLevel(levelIndex, { resetLevelScore: true }),
    );
    els.overlay.querySelector('#pk-again')?.addEventListener('click', restartRun);
    els.overlay.querySelector('#pk-exit')?.addEventListener('click', () => ctx.exit?.());
    (els.overlay.querySelector('#pk-next') || els.overlay.querySelector('#pk-again'))?.focus();
  }

  /* ----------------------------- events ----------------------------- */

  function onCarsClick(event) {
    const node = event.target?.closest?.('.parking-car');
    if (!node || !els.cars.contains(node)) return;
    if (node.classList.contains('is-leaving')) return;
    if (phase !== 'playing' || paused) return;
    attemptExit(Number(node.dataset.carId));
  }

  function onBoardKeyDown(event) {
    const key = event.key;
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) return;
    if (phase !== 'playing' || paused) return;
    const active = document.activeElement;
    if (!active || !active.classList || !active.classList.contains('parking-car')) return;
    event.preventDefault();
    const from = state.cars.find((item) => item.id === Number(active.dataset.carId));
    if (!from) return;
    const center = (car) => ({
      x: car.col + (car.orientation === 'h' ? car.length / 2 : 0.5),
      y: car.row + (car.orientation === 'v' ? car.length / 2 : 0.5),
    });
    const origin = center(from);
    let best = null;
    let bestCost = Infinity;
    for (const candidate of state.cars) {
      if (candidate.id === from.id) continue;
      const point = center(candidate);
      let primary;
      let secondary;
      if (key === 'ArrowRight') {
        primary = point.x - origin.x;
        secondary = Math.abs(point.y - origin.y);
      } else if (key === 'ArrowLeft') {
        primary = origin.x - point.x;
        secondary = Math.abs(point.y - origin.y);
      } else if (key === 'ArrowDown') {
        primary = point.y - origin.y;
        secondary = Math.abs(point.x - origin.x);
      } else {
        primary = origin.y - point.y;
        secondary = Math.abs(point.x - origin.x);
      }
      if (primary <= 0.01) continue;
      const cost = primary + secondary * 0.75;
      if (cost < bestCost) {
        bestCost = cost;
        best = candidate;
      }
    }
    if (best) getCarNode(best.id)?.focus({ preventScroll: true });
  }

  function onWindowKeyDown(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (String(event.key).toLowerCase() !== 'h') return;
    if (document.body.classList.contains('modal-open')) return;
    const target = event.target;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (phase !== 'playing' || paused) return;
    event.preventDefault();
    showHint();
  }

  els.cars.addEventListener('click', onCarsClick);
  els.board.addEventListener('keydown', onBoardKeyDown);
  window.addEventListener('keydown', onWindowKeyDown);
  els.hintBtn.addEventListener('click', showHint);
  els.retryBtn.addEventListener('click', () => loadLevel(levelIndex, { resetLevelScore: true }));
  els.restartBtn.addEventListener('click', restartRun);

  /* ----------------------------- lifecycle ----------------------------- */

  const handle = {
    destroy() {
      destroyed = true;
      clearTimers();
      clearHint();
      window.removeEventListener('keydown', onWindowKeyDown);
      els.cars.removeEventListener('click', onCarsClick);
      els.board.removeEventListener('keydown', onBoardKeyDown);
    },
    pause() {
      paused = true;
      renderStatus();
      updateHud();
    },
    resume() {
      paused = false;
      renderStatus();
      updateHud();
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => {
      const current = solveParkingLevel(state);
      return {
        mode,
        levelIndex,
        level: levelIndex + 1,
        levelTotal: LEVEL_TOTAL,
        chapter: parkingChapterFor(levelIndex),
        drivers: state.cars.map((car) => parkingDriverFor(car, levelIndex).id),
        special: state.special || null,
        score,
        hintsLeft,
        phase,
        paused,
        destroyed,
        blockedClicks,
        clearedCount,
        levelCarCount,
        remaining: state.cars.length,
        cars: state.cars.map((car) => ({ ...car })),
        clearable: parkingClearableCars(state).map((car) => car.id),
        solver: { solved: current.solved, order: current.order },
        solution: [...state.solution],
        hintCarId,
        best: Number(ctx.getBest?.()?.score) || 0,
      };
    };

    // 按 debug().cars 的下标，让那辆车走一遍正常出口逻辑（能走则驶出并返回 true，被挡返回 false）。
    handle.debugExit = (index) => {
      const position = Number(index);
      if (!Number.isFinite(position)) return false;
      const car = state.cars[Math.trunc(position)];
      if (!car) return false;
      return attemptExit(car.id);
    };

    // 跳到第 index 关（0 起，夹在 0–998）；保留当前累计得分，方便 QA 测后段关卡与 999 通关。
    handle.debugGo = (index) => {
      const target = parkingClampLevel(index);
      loadLevel(target);
      return target;
    };

    // 用求解器把当前关清空并正常结算（下一关 / 通关 overlay）。
    handle.debugSolve = () => {
      if (phase === 'clearing' && state.cars.length === 0) {
        clearTimers();
        showLevelClear();
        return true;
      }
      if (phase !== 'playing') return false;
      const result = solveParkingLevel(state);
      if (!result.solved) return false;
      clearHint();
      clearTimers();
      for (const id of result.order) {
        const car = state.cars.find((item) => item.id === id);
        if (!car) continue;
        const next = parkingRemoveCar(state, id);
        if (!next) return false;
        state = next;
        score += parkingCarPoints(car);
        clearedCount += 1;
        getCarNode(id)?.remove();
      }
      els.floats.innerHTML = '';
      updateHud();
      showLevelClear();
      return true;
    };

    // 无条件清空剩余车辆并结算：即便遇到非生成器的死局也能完成这一关。
    handle.debugClearAll = () => {
      if (phase === 'clearing' && state.cars.length === 0) {
        clearTimers();
        showLevelClear();
        return true;
      }
      if (phase !== 'playing') return false;
      clearHint();
      clearTimers();
      for (const car of [...state.cars]) {
        const next = parkingRemoveCar(state, car.id);
        state = next || { ...state, cars: state.cars.filter((item) => item.id !== car.id) };
        score += parkingCarPoints(car);
        clearedCount += 1;
        getCarNode(car.id)?.remove();
      }
      els.floats.innerHTML = '';
      updateHud();
      showLevelClear();
      return true;
    };
  }

  loadLevel(0);
  return handle;
}
