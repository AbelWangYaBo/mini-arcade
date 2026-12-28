// 原始超进化 · 放置合成 + 自动战斗 + 时代进化（UI）
// 调研对照：《菜鸡超进化》《最后合成的原始人》《人类战争进化史》：
// 拖拽同种同阶合体、方块产金币/点击拾取、肉买方块、金币升级、自动战斗占地、
// 每关三选一增益、离线收益、从石器时代一路进化到星际时代。
import { icon } from '../lib/icons.js';
import { formatScore } from '../lib/utils.js';
import { getQaGameSpeed } from '../lib/qa.js';
import { getItem, setItem } from '../lib/storage.js';
import {
  PRIMAL_BASE_MAX_LEVEL,
  PRIMAL_BATTLE_TOTAL,
  PRIMAL_BOARD_COLS,
  PRIMAL_BOARD_SIZE,
  PRIMAL_BUFFS,
  PRIMAL_COIN_EXCHANGE,
  PRIMAL_ERAS,
  PRIMAL_LOCKED_CELLS,
  PRIMAL_MEAT_EXCHANGE,
  PRIMAL_SAVE_KEY,
  PRIMAL_LAST_SEEN_KEY,
  PRIMAL_TECH,
  PRIMAL_TECH_KEYS,
  PRIMAL_TRAY_SIZE,
  PRIMAL_UNITS,
  PRIMAL_UNIT_MAX_LEVEL,
  clonePrimalSave,
  createPrimalSave,
  formatPrimalNumber,
  normalizePrimalSave,
  parsePrimalSave,
  primalAdvanceBattle,
  primalApplyBuff,
  primalBaseMaxHp,
  primalBaseUpgradeCost,
  primalBattleConfig,
  primalBuffEffects,
  primalBuyBlock,
  primalBuyCost,
  primalCellUnlockBattle,
  primalClaimOffline,
  primalClaimRewards,
  primalCoinRate,
  primalConsumeTrayMeteor,
  primalEraForBattle,
  primalExchangeCoins,
  primalExchangeMeat,
  primalOfflineGain,
  primalPlaceBlock,
  primalRefreshCost,
  primalRefreshTray,
  primalRollBuffs,
  primalScore,
  primalSellBlock,
  primalSellValue,
  primalShopUnits,
  primalTechCost,
  primalUnitStats,
  primalUnitUpgradeCost,
  primalUnlockedCells,
  primalUpgradeBase,
  primalUpgradeTech,
  primalUpgradeUnit,
  serializePrimalSave,
} from '../logic/primal.js';
import {
  createPrimalBattle,
  primalActivateWarcry,
  primalBankBattleLoot,
  primalBattleSummary,
  primalCollectPickup,
  primalMeteorStrike,
  primalTapAlly,
  primalWarcryCooldown,
  stepPrimalBattle,
} from '../logic/primal-battle.js';

const TIPS = [
  '肉价会随方块数量和关卡上涨；棋盘快满时，先点方块「回收」再买新的更划算。',
  '旧时代的方块虽然还能打，但新时代兵种成长更高；进化后记得把旧方块换成新兵种。',
  '战吼能让全体战士短时间爆发，留到强敌波次或敌方营地快空时再按。',
  '离线收益按方块产金速度计算，上限 8 小时；睡前把棋盘摆满、把低阶方块合高更划算。',
  '每 5 战的强敌会掉进化晶；图腾是永久加成，越早点越赚。',
  '点击掉在地上的肉和金币能多拿 25%；点自己的战士也能摸出金币。',
  '陨石方块可以直接点托盘里的陨石砸敌方营地，不用占棋盘格。',
  '强敌和时空恶霸的奖励更高，但敌方营地也更厚；先合出一两个高阶方块再挑战。',
  '时空恶霸每 10 秒蓄力「时空震击」：看到红色预警就开战吼或砸陨石抢血；它残血 40% 后会狂暴，出兵更快。',
];

const ICON_MEAT = 'assets/primal/icons/icon-meat.webp';
const ICON_COIN = 'assets/primal/icons/icon-coin.webp';
const ICON_CRYSTAL = 'assets/primal/icons/icon-crystal.webp';
const ICON_TYRANT = 'assets/primal/enemies/enemy-tyrant.webp';

const BUFF_ICON = {
  atk: 'swords',
  hp: 'shield',
  heal: 'flame',
  base: 'heart',
  meat: 'leaf',
  coin: 'star',
  spawn: 'bolt',
  shop: 'box',
  offline: 'clock',
  warcry: 'flame',
  meteor: 'sparkles',
};

function fmt(value) {
  return formatPrimalNumber(value);
}

function fmtDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours} 小时 ${minutes} 分`;
  if (minutes > 0) return `${minutes} 分钟`;
  return `${total} 秒`;
}

function pct(value) {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

function cellLabel(index) {
  return `第 ${Math.floor(index / PRIMAL_BOARD_COLS) + 1} 行第 ${(index % PRIMAL_BOARD_COLS) + 1} 列`;
}

function unitRoleName(role) {
  return role === 'ranged' ? '远程' : '近战';
}

function blockMarkup(block, zone, index, options = {}) {
  if (!block) return '';
  if (block.kind === 'meteor') {
    return `
      <button class="pr-block pr-block--meteor${options.selected ? ' is-selected' : ''}" type="button" data-zone="${zone}" data-index="${index}" data-kind="meteor" aria-label="陨石方块，点一下砸向敌方营地">
        <span class="pr-block__badge">×1</span>
        <span class="pr-block__meteor" aria-hidden="true">☄</span>
        <span class="pr-block__name">点一下砸基地</span>
      </button>
    `;
  }
  const unit = PRIMAL_UNITS[block.unit];
  if (!unit) return '';
  const selected = Boolean(options.selected);
  const hint = Boolean(options.hint);
  const label = `${unit.name} ${block.level} 阶${unitRoleName(unit.role)}方块${selected ? '，已选中' : ''}`;
  return `
    <button class="pr-block pr-block--era${unit.era} pr-block--${unit.role}${selected ? ' is-selected' : ''}${hint ? ' is-hint' : ''}${block.level >= 5 ? ' is-max' : ''}" type="button" data-zone="${zone}" data-index="${index}" data-kind="unit" data-unit="${block.unit}" data-level="${block.level}" aria-label="${label}" aria-pressed="${selected}">
      <span class="pr-block__badge">+${block.level}</span>
      <img class="pr-block__art" src="${unit.art}" alt="" width="96" height="96" draggable="false" />
      <span class="pr-block__name">${unit.name}</span>
    </button>
  `;
}

function template() {
  return `
    <div class="primal-game">
      <div class="pr-layout">
        <div class="pr-main">
          <div class="pr-resbar">
            <div class="pr-res pr-res--meat">
              <img src="${ICON_MEAT}" alt="" draggable="false" />
              <div><strong id="pr-meat">30</strong><small>肉 · 买方块</small></div>
            </div>
            <div class="pr-res pr-res--coin">
              <img src="${ICON_COIN}" alt="" draggable="false" />
              <div><strong id="pr-coin">0</strong><small>金币 · 升级</small></div>
            </div>
            <div class="pr-res pr-res--crystal">
              <img src="${ICON_CRYSTAL}" alt="" draggable="false" />
              <div><strong id="pr-crystal">0</strong><small>进化晶 · 图腾</small></div>
            </div>
            <span class="pr-resbar__rate" id="pr-coin-rate">+0/秒</span>
            <span class="pr-resbar__spacer"></span>
            <button class="pr-era-btn" id="pr-era-btn" type="button" title="部落进化 / 兵种">
              <img id="pr-era-building" src="assets/primal/buildings/building-1.webp" alt="" draggable="false" />
              <span><small id="pr-era-name">石器时代</small><b>部落进化</b></span>
            </button>
            <button class="pr-speed-btn" id="pr-speed" type="button" aria-label="切换战斗速度" title="战斗速度">×1</button>
          </div>
          <section class="pr-battle" id="pr-battle" aria-label="部落战场">
            <img class="pr-battle__bg" id="pr-backdrop" src="assets/primal/backdrops/era-1.webp" alt="" draggable="false" />
            <div class="pr-battle__shade" aria-hidden="true"></div>
            <div class="pr-battle__top">
              <div class="pr-hp pr-hp--ally">
                <div class="pr-hp__label"><span>部落营地</span><b id="pr-base-hp">100</b></div>
                <div class="pr-hp__track"><i id="pr-base-fill"></i></div>
              </div>
              <div class="pr-battle__mid">
                <span class="pr-battle__era" id="pr-battle-era">石器时代</span>
                <strong id="pr-battle-title">战役 1</strong>
                <span class="pr-battle__tag" id="pr-battle-tag"></span>
              </div>
              <div class="pr-hp pr-hp--enemy">
                <div class="pr-hp__label"><b id="pr-enemy-hp">150</b><span id="pr-enemy-name">剑齿虎</span></div>
                <div class="pr-hp__track"><i id="pr-enemy-fill"></i></div>
              </div>
            </div>
            <div class="pr-battle__stage" id="pr-stage">
              <img class="pr-boss" id="pr-boss" src="${ICON_TYRANT}" alt="时空恶霸" draggable="false" />
              <div class="pr-units" id="pr-units"></div>
              <div class="pr-projs" id="pr-projs"></div>
              <div class="pr-pickups" id="pr-pickups"></div>
              <div class="pr-floats" id="pr-floats"></div>
            </div>
            <div class="pr-battle__bottom">
              <span class="pr-battle__hint" id="pr-battle-hint">拖拽同种同阶方块合体 · 点金币/肉拾取 · 点战士摸金币</span>
              <button class="pr-warcry" id="pr-warcry" type="button" aria-label="战吼：短时间提升全体战士攻击与速度">
                <span class="pr-warcry__ring" id="pr-warcry-ring" aria-hidden="true"></span>
                <b>战吼</b><small id="pr-warcry-note">就绪</small>
              </button>
            </div>
          </section>
          <section class="pr-board-card" aria-label="部落合成台">
            <div class="pr-board-head">
              <div class="pr-board-title"><b>部落合成台</b><small>同种同阶拖到一起合体 · 点「购买」用肉买方块</small></div>
              <div class="pr-board-tools">
                <span class="pr-select-note" id="pr-select-note"></span>
                <button class="pr-tool-btn" id="pr-sell" type="button" hidden></button>
              </div>
            </div>
            <div class="pr-board" id="pr-board" role="group" aria-label="5 列 4 行合成棋盘"></div>
            <div class="pr-tray-row">
              <div class="pr-tray-wrap">
                <span class="pr-tray-label">待命托盘 <small>拖到棋盘 / 点选放置</small></span>
                <div class="pr-tray" id="pr-tray"></div>
              </div>
              <div class="pr-shop">
                <button class="pr-buy" id="pr-buy" type="button"><img src="${ICON_MEAT}" alt="" draggable="false" /><span>购买方块</span><b id="pr-buy-cost">11</b></button>
                <button class="pr-refresh" id="pr-refresh" type="button">换一批 <b id="pr-refresh-cost">4</b></button>
              </div>
            </div>
          </section>
        </div>
        <aside class="pr-side">
          <section class="pr-side-card pr-side-card--goal">
            <div class="pr-side-card__head"><span class="pr-eyebrow">当前战役</span><span class="pr-score">部落评分 <b id="pr-score">0</b></span></div>
            <h2 id="pr-side-title">战役 1 · 剑齿虎</h2>
            <p class="pr-side-desc" id="pr-side-desc"></p>
            <div class="pr-era-progress">
              <div class="pr-era-progress__bar"><i id="pr-era-progress"></i></div>
              <small id="pr-next-era-note"></small>
            </div>
            <div class="pr-reward-row">
              <span><img src="${ICON_MEAT}" alt="" draggable="false" />肉 <b id="pr-reward-meat">0</b></span>
              <span><img src="${ICON_COIN}" alt="" draggable="false" />金币 <b id="pr-reward-coin">0</b></span>
              <span><img src="${ICON_CRYSTAL}" alt="" draggable="false" />进化晶 <b id="pr-reward-crystal">0</b></span>
            </div>
            <button class="btn btn--coral pr-evolve-cta" id="pr-evolve-cta" type="button">${icon('sparkles', 16)} 部落进化 / 兵种</button>
          </section>
          <section class="pr-side-card">
            <div class="pr-side-card__head"><span class="pr-eyebrow">本时代增益</span><small id="pr-buff-count">0 层</small></div>
            <div class="pr-buff-list" id="pr-buffs"></div>
            <div class="pr-exchange-row">
              <button class="pr-exchange" id="pr-meat-exchange" type="button">烤肉换金币 <small>${PRIMAL_MEAT_EXCHANGE.meat} 肉 → ${PRIMAL_MEAT_EXCHANGE.coins} 金币</small></button>
              <button class="pr-exchange" id="pr-coin-exchange" type="button">金币换进化晶 <small>${PRIMAL_COIN_EXCHANGE.coins} 金币 → ${PRIMAL_COIN_EXCHANGE.crystals} 晶</small></button>
            </div>
          </section>
          <section class="pr-side-card">
            <div class="pr-side-card__head"><span class="pr-eyebrow">怎么玩</span></div>
            <ol class="pr-steps">
              <li><b>买方块</b><span>用打怪掉落的肉在托盘买方块，拖到棋盘空格；同种同阶拖到一起合体升级。</span></li>
              <li><b>自动出征</b><span>方块会持续派出战士，自动和敌人对冲；打空敌方营地就通关。</span></li>
              <li><b>三选一增益</b><span>每场胜利选一份增益；每 5 战是强敌，每 80 战是时空恶霸，打完进入新时代。</span></li>
              <li><b>升级与离线</b><span>金币升兵种和营地、进化晶点图腾；离线时方块也会继续攒金币和肉。</span></li>
            </ol>
          </section>
          <section class="pr-side-card pr-side-card--tip">
            <div class="pr-side-card__head"><span class="pr-eyebrow">部落小贴士</span></div>
            <p id="pr-tip"></p>
          </section>
        </aside>
      </div>
      <div class="pr-overlay-root" id="pr-overlay"></div>
      <div class="pr-toast" id="pr-toast" role="status" aria-live="polite"></div>
    </div>
  `;
}

export function mountPrimal(root, ctx) {
  const isDaily = Boolean(ctx.dailyDate);
  const now = Date.now();
  let save = isDaily ? createPrimalSave(now) : loadSave();
  let battle = null;
  let phase = 'battle';
  let overlayKind = null;
  let paused = false;
  let destroyed = false;
  let speed = 1;
  let selected = null;
  let dragging = null;
  let ghost = null;
  let suppressClick = false;
  let buffOffer = [];
  let buffRerolls = 1;
  let buffRewards = null;
  let pendingEra = null;
  let pendingComplete = false;
  let panelReturn = null;
  let resetArmed = false;
  let resetTimer = 0;
  let toastTimer = 0;
  let tipIndex = 0;
  let battleTimer = 0;
  let lastTs = 0;
  let acc = 0;
  let idleTimer = 0;
  let saveTimer = 0;
  let lastSeenAt = Date.now();
  let offlineInfo = null;
  let defeatReason = 'base';
  let unitNodes = new Map();
  let projNodes = new Map();
  let stage3d = null;
  let stage3dLoading = false;
  let pickupNodes = new Map();
  let nodeCleanup = [];
  let lastUiSync = 0;
  let lastBattleEvent = 0;
  const banked = { meat: 0, coins: 0 };

  root.innerHTML = template();
  const els = {
    meat: root.querySelector('#pr-meat'),
    coin: root.querySelector('#pr-coin'),
    crystal: root.querySelector('#pr-crystal'),
    rate: root.querySelector('#pr-coin-rate'),
    eraBtn: root.querySelector('#pr-era-btn'),
    eraBuilding: root.querySelector('#pr-era-building'),
    eraName: root.querySelector('#pr-era-name'),
    speed: root.querySelector('#pr-speed'),
    battle: root.querySelector('#pr-battle'),
    backdrop: root.querySelector('#pr-backdrop'),
    baseHp: root.querySelector('#pr-base-hp'),
    baseFill: root.querySelector('#pr-base-fill'),
    enemyHp: root.querySelector('#pr-enemy-hp'),
    enemyName: root.querySelector('#pr-enemy-name'),
    enemyFill: root.querySelector('#pr-enemy-fill'),
    battleEra: root.querySelector('#pr-battle-era'),
    battleTitle: root.querySelector('#pr-battle-title'),
    battleTag: root.querySelector('#pr-battle-tag'),
    boss: root.querySelector('#pr-boss'),
    stage: root.querySelector('#pr-stage'),
    units: root.querySelector('#pr-units'),
    projs: root.querySelector('#pr-projs'),
    pickups: root.querySelector('#pr-pickups'),
    floats: root.querySelector('#pr-floats'),
    battleHint: root.querySelector('#pr-battle-hint'),
    warcry: root.querySelector('#pr-warcry'),
    warcryRing: root.querySelector('#pr-warcry-ring'),
    warcryNote: root.querySelector('#pr-warcry-note'),
    board: root.querySelector('#pr-board'),
    tray: root.querySelector('#pr-tray'),
    buy: root.querySelector('#pr-buy'),
    buyCost: root.querySelector('#pr-buy-cost'),
    refresh: root.querySelector('#pr-refresh'),
    refreshCost: root.querySelector('#pr-refresh-cost'),
    sell: root.querySelector('#pr-sell'),
    selectNote: root.querySelector('#pr-select-note'),
    sideTitle: root.querySelector('#pr-side-title'),
    sideDesc: root.querySelector('#pr-side-desc'),
    eraProgress: root.querySelector('#pr-era-progress'),
    nextEraNote: root.querySelector('#pr-next-era-note'),
    rewardMeat: root.querySelector('#pr-reward-meat'),
    rewardCoin: root.querySelector('#pr-reward-coin'),
    rewardCrystal: root.querySelector('#pr-reward-crystal'),
    score: root.querySelector('#pr-score'),
    buffs: root.querySelector('#pr-buffs'),
    buffCount: root.querySelector('#pr-buff-count'),
    evolveCta: root.querySelector('#pr-evolve-cta'),
    meatExchange: root.querySelector('#pr-meat-exchange'),
    coinExchange: root.querySelector('#pr-coin-exchange'),
    tip: root.querySelector('#pr-tip'),
    overlay: root.querySelector('#pr-overlay'),
    toast: root.querySelector('#pr-toast'),
  };

  // ---------- 存档 ----------

  function loadSave() {
    const stored = getItem(PRIMAL_SAVE_KEY);
    const parsed = parsePrimalSave(stored, Date.now());
    if (parsed) return parsed;
    const created = createPrimalSave(Date.now());
    const lastSeen = Number(getItem(PRIMAL_LAST_SEEN_KEY));
    if (Number.isFinite(lastSeen) && lastSeen > 0) created.lastSeen = lastSeen;
    return created;
  }

  function persist() {
    if (isDaily || destroyed) return;
    save.lastSeen = Date.now();
    lastSeenAt = save.lastSeen;
    setItem(PRIMAL_SAVE_KEY, serializePrimalSave(save));
    setItem(PRIMAL_LAST_SEEN_KEY, String(save.lastSeen));
  }

  function availableMeat() {
    return save.meat + (battle ? battle.meatCollected : 0);
  }

  function availableCoins() {
    return save.coins + (battle ? battle.coinsCollected : 0);
  }

  function topUpMeat(cost) {
    if (save.meat >= cost || !battle) return;
    const need = Math.min(cost - save.meat, battle.meatCollected);
    save.meat += need;
    battle.meatCollected -= need;
    banked.meat += need;
  }

  function topUpCoins(cost) {
    if (save.coins >= cost || !battle) return;
    const need = Math.min(cost - save.coins, battle.coinsCollected);
    save.coins += need;
    battle.coinsCollected -= need;
    banked.coins += need;
  }

  function claimOffline(showOverlay) {
    if (isDaily) return;
    const at = Date.now();
    const gain = primalOfflineGain(save, at);
    if (gain.coins <= 0 && gain.meat <= 0) {
      save.lastSeen = at;
      return;
    }
    const claimed = primalClaimOffline(save, at);
    save = claimed.save;
    offlineInfo = gain;
    persist();
    if (showOverlay) {
      overlayKind = 'offline';
      renderOverlay();
    } else {
      showToast(`离线期间部落攒了 ${fmt(gain.coins)} 金币、${fmt(gain.meat)} 肉`);
    }
    updateResources();
  }

  // ---------- 提示 ----------

  function showToast(text, tone = 'info') {
    if (!els.toast) return;
    els.toast.textContent = text;
    els.toast.dataset.tone = tone;
    els.toast.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => els.toast.classList.remove('is-show'), 2400);
  }

  function floatText(text, x, lane, tone = 'dmg', extra = '') {
    if (!els.floats || !text) return;
    if (els.floats.childElementCount > 26) els.floats.firstElementChild?.remove();
    const node = document.createElement('span');
    node.className = `pr-float pr-float--${tone}${extra ? ` ${extra}` : ''}`;
    node.textContent = text;
    node.style.setProperty('--x', Math.max(0.08, Math.min(0.92, Number(x) || 0.5)));
    node.style.setProperty('--lane', Number(lane) || 0);
    els.floats.appendChild(node);
    window.setTimeout(() => node.remove(), 950);
  }

  function floatAt(text, tone = 'info', extra = '', lane = 1.6) {
    if (!els.floats || !text) return;
    const node = document.createElement('span');
    node.className = `pr-float pr-float--${tone}${extra ? ` ${extra}` : ''}`;
    node.textContent = text;
    node.style.setProperty('--x', 0.5);
    node.style.setProperty('--lane', lane);
    els.floats.appendChild(node);
    window.setTimeout(() => node.remove(), 1100);
  }

  // ---------- 渲染：资源 / 侧栏 ----------

  function updateResources() {
    els.meat.textContent = fmt(availableMeat());
    els.coin.textContent = fmt(availableCoins());
    els.crystal.textContent = fmt(save.crystals);
    const effects = primalBuffEffects(save.buffs);
    const rate = primalCoinRate(save) * effects.coinMul;
    els.rate.textContent = `+${rate >= 10 ? fmt(rate) : rate.toFixed(1)}/秒`;
    if (els.buyCost) els.buyCost.textContent = fmt(primalBuyCost(save));
    if (els.refreshCost) els.refreshCost.textContent = fmt(primalRefreshCost(save));
    els.buy.disabled = availableMeat() < primalBuyCost(save) || !save.tray.some((item) => !item);
    els.refresh.disabled = availableMeat() < primalRefreshCost(save) || !save.tray.some((item) => item && item.kind === 'unit');
    els.meatExchange.disabled = availableMeat() < PRIMAL_MEAT_EXCHANGE.meat;
    els.coinExchange.disabled = availableCoins() < PRIMAL_COIN_EXCHANGE.coins;
    if (els.score) els.score.textContent = fmt(primalScore(save));
    if (els.buffCount) {
      const total = Object.entries(save.buffs || {}).reduce((sum, [key, value]) => sum + (key === 'baseBonus' ? 0 : Number(value) || 0), 0) + (Number(save.buffs?.baseBonus) || 0);
      els.buffCount.textContent = `${total} 层`;
    }
  }

  function renderSidebar() {
    const era = primalEraForBattle(save.battle);
    const cfg = primalBattleConfig(save.battle);
    const nextEra = PRIMAL_ERAS.find((item) => item.id === era.id + 1);
    const within = save.battle - era.from;
    const span = era.to - era.from + 1;
    els.sideTitle.textContent = `战役 ${save.battle} · ${cfg.enemyName}`;
    const tag = cfg.boss ? '时空恶霸' : cfg.elite ? '强敌' : cfg.isEraFinal ? '时代决战' : '';
    els.sideDesc.textContent = cfg.boss
      ? `时空恶霸守在${era.name}的尽头：每 10 秒蓄力「时空震击」，残血 40% 后狂暴（出兵更快、震击更痛）。打空它的营地，就能进入${nextEra ? nextEra.name : '星海尽头'}。`
      : cfg.elite
        ? `每 5 战的强敌，敌方营地更厚、奖励更高，还会掉 1 枚进化晶。`
        : `派方块出兵，把${cfg.enemyName}的营地打空。第 ${era.to} 战是${era.name}的时代决战。`;
    els.eraProgress.style.width = pct((within + 1) / span);
    els.nextEraNote.textContent = nextEra
      ? `下一时代：${nextEra.name} · 通关第 ${era.to} 战役后进化（还有 ${Math.max(0, era.to - save.battle + 1)} 战）`
      : `已到最终时代：${era.name} · 目标第 ${PRIMAL_BATTLE_TOTAL} 战役`;
    els.rewardMeat.textContent = fmt(cfg.rewards.meat);
    els.rewardCoin.textContent = fmt(cfg.rewards.coins);
    els.rewardCrystal.textContent = fmt(cfg.rewards.crystals);
    els.tip.textContent = TIPS[tipIndex % TIPS.length];

    // buffs
    const chips = [];
    for (const key of Object.keys(save.buffs || {})) {
      if (key === 'baseBonus') {
        if (save.buffs.baseBonus > 0) {
          chips.push(`<span class="pr-buff-chip">${icon('heart', 13)} 营地加固 ×${save.buffs.baseBonus}</span>`);
        }
        continue;
      }
      const count = Number(save.buffs[key]) || 0;
      if (count <= 0) continue;
      const buff = PRIMAL_BUFFS[key];
      if (!buff) continue;
      chips.push(`<span class="pr-buff-chip" title="${buff.desc}">${icon(BUFF_ICON[key] || 'sparkles', 13)} ${buff.title} ×${count}</span>`);
    }
    els.buffs.innerHTML = chips.length
      ? chips.join('')
      : '<span class="pr-buff-empty">还没有增益。通关后从三份里选一份，增益会在进入新时代时刷新。</span>';
  }

  // ---------- 渲染：棋盘 / 托盘 ----------

  function renderBoard() {
    const unlocked = primalUnlockedCells(save.cleared);
    const cells = [];
    for (let i = 0; i < PRIMAL_BOARD_SIZE; i += 1) {
      const block = save.cells[i];
      const lock = PRIMAL_LOCKED_CELLS.find((item) => item.index === i);
      let inner = '';
      if (block) {
        const isSel = selected && selected.zone === 'board' && selected.index === i;
        inner = blockMarkup(block, 'board', i, { selected: isSel });
      } else if (!unlocked[i]) {
        inner = `<div class="pr-cell__locked"><span>${icon('lock', 16)}</span><small>第 ${lock?.unlockAt || '?'} 战役</small></div>`;
      } else {
        inner = `<span class="pr-cell__plus" aria-hidden="true">+</span><button class="pr-cell__empty" type="button" data-zone="board" data-index="${i}" aria-label="${cellLabel(i)}，空格，点一下放置选中的方块"></button>`;
      }
      cells.push(`<div class="pr-cell${block ? ' has-block' : ''}${!unlocked[i] ? ' is-locked' : ''}" data-cell="${i}">${inner}</div>`);
    }
    els.board.innerHTML = cells.join('');
    const tray = [];
    for (let i = 0; i < PRIMAL_TRAY_SIZE; i += 1) {
      const block = save.tray[i];
      const isSel = selected && selected.zone === 'tray' && selected.index === i;
      tray.push(`<div class="pr-tray-slot${block ? ' has-block' : ''}" data-tray="${i}">${
        block ? blockMarkup(block, 'tray', i, { selected: isSel }) : `<span class="pr-tray-slot__empty">${i + 1}</span>`
      }</div>`);
    }
    const bank = Number(save.meteorBank) || 0;
    if (bank > 0) {
      tray.push(`<button class="pr-meteor-bank" id="pr-meteor-bank" type="button" aria-label="使用陨石，砸向敌方营地"><span>☄</span><b>陨石 ×${bank}</b><small>点一下砸敌方营地</small></button>`);
    }
    els.tray.innerHTML = tray.join('');
    // selected note + sell button
    if (selected) {
      const block = selected.zone === 'board' ? save.cells[selected.index] : save.tray[selected.index];
      if (block && block.kind === 'unit') {
        const unit = PRIMAL_UNITS[block.unit];
        els.selectNote.textContent = `已选：${unit.name} ${block.level} 阶`;
        if (selected.zone === 'board') {
          els.sell.hidden = false;
          els.sell.textContent = `回收 +${fmt(primalSellValue(save, block))} 肉`;
        } else {
          els.sell.hidden = true;
        }
      } else if (block && block.kind === 'meteor') {
        els.selectNote.textContent = '陨石：点一下直接砸敌方营地';
        els.sell.hidden = true;
      } else {
        els.selectNote.textContent = '';
        els.sell.hidden = true;
      }
    } else {
      els.selectNote.textContent = '';
      els.sell.hidden = true;
    }
  }

  // ---------- 渲染：战斗 HUD / 单位 ----------

  function applyEraChrome() {
    if (!battle) return;
    const era = battle.config.era;
    els.backdrop.src = era.backdrop;
    els.eraBuilding.src = era.building;
    els.eraName.textContent = era.name;
    els.battleEra.textContent = era.name;
    els.battleTitle.textContent = `战役 ${battle.battle}`;
    els.battleTag.textContent = battle.config.boss ? '时空恶霸' : battle.config.elite ? '强敌' : battle.config.isEraFinal ? '时代决战' : '';
    els.battleTag.dataset.kind = battle.config.boss ? 'boss' : battle.config.elite ? 'elite' : battle.config.isEraFinal ? 'final' : '';
    els.enemyName.textContent = battle.config.enemyName;
    els.boss.classList.toggle('is-show', Boolean(battle.config.boss));
    els.battle.dataset.era = String(era.id);
    els.battle.dataset.boss = battle.config.boss ? 'true' : 'false';
    els.battle.classList.remove('is-warcry');
    if (stage3d) stage3d.setEra(battle.eraId || era.id, { boss: Boolean(battle.config.boss) });
  }

  function updateBattleHud() {
    if (!battle) return;
    const baseRatio = Math.max(0, Math.min(1, battle.baseHp / Math.max(1, battle.baseMax)));
    const enemyRatio = Math.max(0, Math.min(1, battle.enemyBaseHp / Math.max(1, battle.enemyBaseMax)));
    els.baseHp.textContent = fmt(battle.baseHp);
    els.baseFill.style.width = pct(baseRatio);
    els.baseFill.dataset.low = baseRatio < 0.3 ? 'true' : 'false';
    els.enemyHp.textContent = fmt(battle.enemyBaseHp);
    els.enemyFill.style.width = pct(enemyRatio);
    els.enemyFill.dataset.low = enemyRatio < 0.3 ? 'true' : 'false';
    // warcry
    const now = battle.time;
    const ready = now >= battle.warcryReadyAt;
    const active = now < battle.warcryUntil;
    const total = Math.max(0.001, battle.warcryReadyAt - (active ? battle.warcryUntil : 0));
    let progress = 1;
    if (active) progress = 1 - (battle.warcryUntil - now) / 5;
    else if (!ready) progress = 1 - (battle.warcryReadyAt - now) / Math.max(0.001, primalWarcryCooldown(save));
    els.warcryRing.style.setProperty('--cd', pct(Math.max(0, Math.min(1, progress))));
    els.warcry.classList.toggle('is-ready', ready && !active);
    els.warcry.classList.toggle('is-active', active);
    els.warcry.disabled = !ready || phase !== 'battle';
    els.warcryNote.textContent = active ? `爆发 ${Math.max(0, battle.warcryUntil - now).toFixed(1)}s` : ready ? '就绪' : `冷却 ${Math.max(0, battle.warcryReadyAt - now).toFixed(0)}s`;
    els.speed.textContent = `×${speed}`;
    els.battle.classList.toggle('is-warcry', active);
  }

  function ensureUnitNode(unit) {
    let node = unitNodes.get(unit.id);
    if (node) return node;
    node = document.createElement('div');
    node.className = `pr-unit pr-unit--${unit.side}${unit.role === 'ranged' ? ' is-ranged' : ''}`;
    node.dataset.unit = unit.id;
    node.innerHTML = `
      <span class="pr-unit__shadow" aria-hidden="true"></span>
      <span class="pr-unit__body">
        <span class="pr-unit__hp" aria-hidden="true"><i></i></span>
        <img src="${unit.art}" alt="" draggable="false" />
        ${unit.level > 1 ? `<span class="pr-unit__lvl">+${unit.level}</span>` : ''}
      </span>
    `;
    node.style.setProperty('--x', unit.x);
    node.style.setProperty('--lane', unit.lane);
    els.units.appendChild(node);
    unitNodes.set(unit.id, node);
    return node;
  }

  function clearBattleDom() {
    for (const node of unitNodes.values()) node.remove();
    for (const node of projNodes.values()) node.remove();
    for (const node of pickupNodes.values()) node.remove();
    unitNodes = new Map();
    projNodes = new Map();
    pickupNodes = new Map();
    for (const timer of nodeCleanup) window.clearTimeout(timer);
    nodeCleanup = [];
    els.units.innerHTML = '';
    els.projs.innerHTML = '';
    els.pickups.innerHTML = '';
    els.floats.innerHTML = '';
  }

  function syncPickupsDom() {
    const livePickup = new Set();
    for (const pickup of battle.pickups) {
      if (pickup.collected) continue;
      livePickup.add(pickup.id);
      let node = pickupNodes.get(pickup.id);
      if (!node) {
        node = document.createElement('button');
        node.type = 'button';
        node.className = `pr-pickup pr-pickup--${pickup.resource}`;
        node.dataset.pickup = pickup.id;
        node.setAttribute('aria-label', `拾取${pickup.resource === 'coin' ? '金币' : '肉'} ${pickup.amount}`);
        node.innerHTML = `<img src="${pickup.resource === 'coin' ? ICON_COIN : ICON_MEAT}" alt="" draggable="false" />`;
        els.pickups.appendChild(node);
        pickupNodes.set(pickup.id, node);
      }
      node.style.setProperty('--x', pickup.x);
      node.style.setProperty('--lane', pickup.lane);
      node.style.setProperty('--life', pct(1 - pickup.age / pickup.ttl));
    }
    for (const [id, node] of [...pickupNodes.entries()]) {
      if (livePickup.has(id)) continue;
      node.remove();
      pickupNodes.delete(id);
    }
  }

  function syncBattleDom() {
    if (!battle) return;
    if (stage3d) {
      // 实时 3D 舞台接管单位 / 投射物 / Boss；DOM 只保留可点击的掉落物和飘字。
      stage3d.sync(battle);
      syncPickupsDom();
      return;
    }
    const alive = new Set();
    for (const unit of battle.units) {
      if (unit.dead) continue;
      alive.add(unit.id);
      const node = ensureUnitNode(unit);
      node.style.setProperty('--x', unit.x);
      node.style.setProperty('--lane', unit.lane);
      const ratio = Math.max(0, unit.hp / Math.max(1, unit.maxHp));
      node.classList.toggle('is-hurt', ratio < 0.999);
      node.querySelector('.pr-unit__hp i').style.width = pct(ratio);
    }
    for (const [id, node] of [...unitNodes.entries()]) {
      if (alive.has(id)) continue;
      if (node.classList.contains('is-dying')) continue;
      node.classList.add('is-dying');
      const timer = window.setTimeout(() => {
        node.remove();
        if (unitNodes.get(id) === node) unitNodes.delete(id);
      }, 460);
      nodeCleanup.push(timer);
    }
    // projectiles
    const liveProj = new Set();
    for (const projectile of battle.projectiles) {
      liveProj.add(projectile.id);
      let node = projNodes.get(projectile.id);
      if (!node) {
        node = document.createElement('span');
        node.className = `pr-proj pr-proj--${projectile.kind} pr-proj--${projectile.side}`;
        node.setAttribute('aria-hidden', 'true');
        els.projs.appendChild(node);
        projNodes.set(projectile.id, node);
      }
      node.style.setProperty('--x', projectile.x);
      node.style.setProperty('--lane', projectile.lane);
    }
    for (const [id, node] of [...projNodes.entries()]) {
      if (liveProj.has(id)) continue;
      node.remove();
      projNodes.delete(id);
    }
    syncPickupsDom();
  }

  // ---------- 战斗事件 ----------

  function flashUnit(unitId, tone = 'hit') {
    const node = unitNodes.get(unitId);
    if (!node) return;
    node.classList.remove('is-hit', 'is-heal');
    // Force a reflow so repeated hits restart the animation.
    void node.offsetWidth;
    node.classList.add(tone === 'heal' ? 'is-heal' : 'is-hit');
    window.setTimeout(() => node.classList.remove('is-hit', 'is-heal'), 220);
  }

  function lungeUnit(unitId) {
    const node = unitNodes.get(unitId);
    if (!node) return;
    node.classList.remove('is-attacking');
    void node.offsetWidth;
    node.classList.add('is-attacking');
    window.setTimeout(() => node.classList.remove('is-attacking'), 260);
  }

  function shakeBattle(side) {
    els.battle.classList.remove('is-shake-ally', 'is-shake-enemy');
    void els.battle.offsetWidth;
    els.battle.classList.add(side === 'ally' ? 'is-shake-ally' : 'is-shake-enemy');
    window.setTimeout(() => els.battle.classList.remove('is-shake-ally', 'is-shake-enemy'), 320);
  }

  function spawnMeteorFx(damage) {
    const node = document.createElement('span');
    node.className = 'pr-meteor-fx';
    node.textContent = '☄';
    node.setAttribute('aria-hidden', 'true');
    els.stage.appendChild(node);
    window.setTimeout(() => node.remove(), 900);
    floatText(`-${fmt(damage)}`, 0.86, 1.4, 'meteor');
    shakeBattle('enemy');
  }

  function handleBattleEvents(events) {
    for (const event of events) {
      stage3d?.event(event);
      switch (event.type) {
        case 'spawn':
          break;
        case 'attack':
          lungeUnit(event.id);
          break;
        case 'hit':
          flashUnit(event.targetId, 'hit');
          if (event.damage >= 1) {
            floatText(`-${fmt(event.damage)}`, event.x, event.lane, event.targetSide === 'enemy' ? 'dmg' : 'hurt');
          }
          if (event.targetSide === 'enemy') ctx.playSfx?.('hit');
          break;
        case 'shoot':
          ctx.playSfx?.('shoot');
          break;
        case 'death':
          if (event.side === 'enemy') {
            ctx.playSfx?.('pop');
          } else {
            ctx.playSfx?.('hurt');
          }
          break;
        case 'base-hit':
          if (event.side === 'enemy') {
            flashUnit('enemy-base', 'hit');
            if (battle.config.boss) {
              els.boss.classList.remove('is-hit');
              void els.boss.offsetWidth;
              els.boss.classList.add('is-hit');
              window.setTimeout(() => els.boss.classList.remove('is-hit'), 220);
            }
            floatText(`-${fmt(event.damage)}`, 0.9, 1.4, 'dmg');
            shakeBattle('enemy');
            ctx.playSfx?.('hit');
          } else {
            floatText(`-${fmt(event.damage)}`, 0.1, 1.4, 'hurt');
            shakeBattle('ally');
            ctx.playSfx?.('hurt');
          }
          break;
        case 'collect':
          floatText(`+${fmt(event.amount)} ${event.resource === 'coin' ? '金币' : '肉'}`, event.x, event.lane, 'pickup');
          if (!event.auto) {
            ctx.playSfx?.('sparkle');
            updateResources();
          }
          break;
        case 'warcry':
          ctx.playSfx?.('chain');
          floatAt('战吼！全体冲锋', 'buff');
          break;
        case 'meteor':
          spawnMeteorFx(event.damage);
          ctx.playSfx?.('whoosh');
          break;
        case 'boss-windup':
          floatAt('时空恶霸蓄力：时空震击！', 'hurt', '', 2.7);
          ctx.playSfx?.('whoosh');
          break;
        case 'boss-slam': {
          floatAt('时空震击！', 'hurt', '', 2.7);
          shakeBattle('ally');
          els.battle.classList.remove('is-slam');
          void els.battle.offsetWidth;
          els.battle.classList.add('is-slam');
          window.setTimeout(() => els.battle.classList.remove('is-slam'), 480);
          ctx.playSfx?.('hurt');
          break;
        }
        case 'boss-enrage':
          floatAt('时空恶霸狂暴了！', 'hurt', '', 2.7);
          showToast('时空恶霸残血狂暴：出兵更快、震击更痛', 'warn');
          ctx.playSfx?.('chain');
          break;
        case 'victory':
          break;
        case 'defeat':
          break;
        default:
          break;
      }
    }
  }

  // ---------- 交互：合成 / 购买 / 回收 ----------

  function applySaveResult(result, options = {}) {
    if (!result.ok) return false;
    save = result.save;
    if (options.sound) ctx.playSfx?.(options.sound);
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
    return true;
  }

  function rejectPlace(result, target) {
    if (!result.ok) {
      if (result.reason === 'locked') {
        showToast(`这个格子还没解锁：通关第 ${result.unlockAt} 战役后开放`, 'warn');
      } else if (result.reason === 'mismatch') {
        showToast('要两个同种同阶的方块才能合体', 'warn');
        if (target && target.zone === 'board') selected = target;
      } else if (result.reason === 'occupied') {
        showToast('这个格子已经有方块了，先拖到空格或同种同阶方块上', 'warn');
        if (target && target.zone === 'board') selected = target;
      } else if (result.reason === 'empty') {
        selected = null;
      } else if (result.reason === 'same') {
        selected = null;
      } else if (result.reason === 'invalid') {
        selected = null;
      }
    }
    renderBoard();
    return false;
  }

  function attemptPlace(fromRef, toRef, options = {}) {
    const fromBlock = fromRef.zone === 'board' ? save.cells[fromRef.index] : save.tray[fromRef.index];
    if (!fromBlock) {
      selected = null;
      renderBoard();
      return false;
    }
    if (fromBlock.kind === 'meteor' && fromRef.zone === 'tray') {
      // Meteor from the tray is always thrown directly at the enemy base.
      return useMeteor(fromRef, options);
    }
    const result = primalPlaceBlock(save, fromRef, toRef);
    if (!result.ok) {
      rejectPlace(result, toRef);
      return false;
    }
    if (result.kind === 'meteor') {
      // Placing a meteor block on the board triggers the strike and consumes it.
      save = result.save;
      selected = null;
      updateResources();
      renderBoard();
      renderSidebar();
      persist();
      triggerMeteor();
      return true;
    }
    save = result.save;
    selected = null;
    if (result.kind === 'merge') {
      ctx.playSfx?.('merge');
      const unit = PRIMAL_UNITS[result.merged.unit];
      floatAt(`${unit.name} 合到 ${result.merged.level} 阶！`, 'merge');
      burstAt(toRef.zone === 'board' ? toRef.index : -1);
    } else {
      ctx.playSfx?.('select');
    }
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
    return true;
  }

  function burstAt(cellIndex) {
    if (cellIndex < 0) return;
    const cell = els.board.querySelector(`[data-cell="${cellIndex}"]`);
    if (!cell) return;
    const ring = document.createElement('span');
    ring.className = 'pr-burst';
    ring.setAttribute('aria-hidden', 'true');
    cell.appendChild(ring);
    window.setTimeout(() => ring.remove(), 620);
  }

  function triggerMeteor() {
    if (!battle || battle.phase !== 'playing') {
      showToast('陨石会在下一场战斗里砸向敌方营地', 'info');
      return false;
    }
    const events = primalMeteorStrike(battle, save);
    if (!events) return false;
    handleBattleEvents(events);
    updateBattleHud();
    syncBattleDom();
    return true;
  }

  function useMeteor(trayRef, options = {}) {
    if (!battle || battle.phase !== 'playing') {
      showToast('陨石会在下一场战斗里砸向敌方营地', 'info');
      return false;
    }
    const index = trayRef.index;
    if (index >= 0 && index < PRIMAL_TRAY_SIZE) {
      const consumed = primalConsumeTrayMeteor(save, index);
      if (!consumed.ok) return false;
      save = consumed.save;
    } else if (Number(save.meteorBank) > 0) {
      save = { ...save, meteorBank: save.meteorBank - 1 };
    } else {
      return false;
    }
    selected = null;
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
    return triggerMeteor();
  }

  function handleTap(ref) {
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const block = ref.zone === 'board' ? save.cells[ref.index] : save.tray[ref.index];
    if (block && block.kind === 'meteor' && ref.zone === 'tray') {
      useMeteor(ref);
      return;
    }
    if (!selected) {
      if (block) {
        selected = ref;
        ctx.playSfx?.('select');
        renderBoard();
      }
      return;
    }
    if (selected.zone === ref.zone && selected.index === ref.index) {
      selected = null;
      ctx.playSfx?.('click');
      renderBoard();
      return;
    }
    const targetBlock = block;
    if (!targetBlock && ref.zone === 'board') {
      // Move into an empty cell (or reject if locked).
      attemptPlace(selected, ref);
      return;
    }
    if (targetBlock) {
      attemptPlace(selected, ref);
      return;
    }
    // Tapping an empty tray slot: move a board block back into the tray.
    if (ref.zone === 'tray' && selected.zone === 'board') {
      attemptPlace(selected, ref);
    }
  }

  function buyBlock() {
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const cost = primalBuyCost(save);
    if (availableMeat() < cost) {
      showToast(`肉不够（需要 ${fmt(cost)}），多打几只怪或点地上的肉`, 'warn');
      return;
    }
    if (!save.tray.some((item) => !item)) {
      showToast('托盘满了，先把托盘里的方块放到棋盘上', 'warn');
      return;
    }
    topUpMeat(cost);
    const result = primalBuyBlock(save, Math.random);
    if (!result.ok) {
      showToast(result.reason === 'tray-full' ? '托盘满了' : '肉不够', 'warn');
      return;
    }
    save = result.save;
    ctx.playSfx?.('pop');
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
  }

  function refreshTray() {
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const cost = primalRefreshCost(save);
    if (availableMeat() < cost) {
      showToast(`肉不够（换一批需要 ${fmt(cost)}）`, 'warn');
      return;
    }
    if (!save.tray.some((item) => item && item.kind === 'unit')) {
      showToast('托盘里没有可以换的兵种方块', 'info');
      return;
    }
    topUpMeat(cost);
    const result = primalRefreshTray(save, Math.random);
    if (!result.ok) return;
    save = result.save;
    ctx.playSfx?.('click');
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
  }

  function sellSelected() {
    if (!selected || selected.zone !== 'board') return;
    const result = primalSellBlock(save, selected);
    if (!result.ok) return;
    save = result.save;
    selected = null;
    ctx.playSfx?.('click');
    showToast(`回收方块，换回 ${fmt(result.value)} 肉`, 'info');
    updateResources();
    renderBoard();
    renderSidebar();
    persist();
  }

  function exchangeMeat() {
    if (availableMeat() < PRIMAL_MEAT_EXCHANGE.meat) return;
    topUpMeat(PRIMAL_MEAT_EXCHANGE.meat);
    const result = primalExchangeMeat(save);
    if (!result.ok) return;
    save = result.save;
    ctx.playSfx?.('coin');
    updateResources();
    renderBoard();
    persist();
  }

  function exchangeCoins() {
    if (availableCoins() < PRIMAL_COIN_EXCHANGE.coins) return;
    topUpCoins(PRIMAL_COIN_EXCHANGE.coins);
    const result = primalExchangeCoins(save);
    if (!result.ok) return;
    save = result.save;
    ctx.playSfx?.('sparkle');
    updateResources();
    renderSidebar();
    renderBoard();
    persist();
  }

  // ---------- 拖拽 ----------

  function cleanupDrag() {
    if (ghost) {
      ghost.remove();
      ghost = null;
    }
    root.querySelectorAll('.is-dragging, .is-drop-hover, .is-drop-bad').forEach((el) => el.classList.remove('is-dragging', 'is-drop-hover', 'is-drop-bad'));
    dragging = null;
  }

  function onPointerDown(event) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const blockEl = event.target.closest('.pr-block');
    if (!blockEl) return;
    const zone = blockEl.dataset.zone;
    const index = Number(blockEl.dataset.index);
    if (!Number.isInteger(index)) return;
    const block = zone === 'board' ? save.cells[index] : save.tray[index];
    if (!block) return;
    if (block.kind === 'meteor') return; // meteor is tap-only
    dragging = { pointerId: event.pointerId, from: { zone, index }, startX: event.clientX, startY: event.clientY, moved: false, target: null };
  }

  function onPointerMove(event) {
    if (!dragging || dragging.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragging.startX;
    const dy = event.clientY - dragging.startY;
    if (!dragging.moved && Math.hypot(dx, dy) > 7) {
      dragging.moved = true;
      selected = { ...dragging.from };
      const source = root.querySelector(`.pr-block[data-zone="${dragging.from.zone}"][data-index="${dragging.from.index}"]`);
      if (source) {
        ghost = source.cloneNode(true);
        ghost.classList.add('pr-ghost');
        ghost.classList.remove('is-selected', 'is-hint', 'is-dragging');
        ghost.removeAttribute('data-zone');
        ghost.removeAttribute('data-index');
        ghost.setAttribute('aria-hidden', 'true');
        document.body.appendChild(ghost);
        source.classList.add('is-dragging');
      }
      renderBoard();
    }
    if (dragging.moved && ghost) {
      event.preventDefault();
      ghost.style.left = `${event.clientX}px`;
      ghost.style.top = `${event.clientY}px`;
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const cell = under?.closest?.('[data-cell]');
      const tray = under?.closest?.('[data-tray]');
      const target = cell ? { zone: 'board', index: Number(cell.dataset.cell) } : tray ? { zone: 'tray', index: Number(tray.dataset.tray) } : null;
      const same = target && target.zone === dragging.from.zone && target.index === dragging.from.index;
      root.querySelectorAll('.is-drop-hover, .is-drop-bad').forEach((el) => el.classList.remove('is-drop-hover', 'is-drop-bad'));
      dragging.target = null;
      if (target && !same) {
        const source = dragging.from.zone === 'board' ? save.cells[dragging.from.index] : save.tray[dragging.from.index];
        const targetBlock = target.zone === 'board' ? save.cells[target.index] : save.tray[target.index];
        const unlocked = target.zone === 'tray' || primalUnlockedCells(save.cleared)[target.index];
        const ok = unlocked && (!targetBlock || (source && targetBlock && targetBlock.kind === 'unit' && source.kind === 'unit' && targetBlock.unit === source.unit && targetBlock.level === source.level && targetBlock.level < 5));
        dragging.target = target;
        const el = target.zone === 'board' ? cell : tray;
        el?.classList.add(ok ? 'is-drop-hover' : 'is-drop-bad');
      }
    }
  }

  function onPointerUp(event) {
    if (!dragging || dragging.pointerId !== event.pointerId) return;
    const current = dragging;
    const wasMoved = current.moved;
    const from = current.from;
    cleanupDrag();
    if (!wasMoved) return; // let click handle tap/select
    suppressClick = true;
    window.setTimeout(() => {
      suppressClick = false;
    }, 80);
    let target = current.target;
    if (!target) {
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const cell = under?.closest?.('[data-cell]');
      const tray = under?.closest?.('[data-tray]');
      target = cell ? { zone: 'board', index: Number(cell.dataset.cell) } : tray ? { zone: 'tray', index: Number(tray.dataset.tray) } : null;
    }
    if (!target) {
      selected = null;
      renderBoard();
      return;
    }
    if (target.zone === from.zone && target.index === from.index) {
      selected = { ...from };
      renderBoard();
      return;
    }
    attemptPlace(from, target);
  }

  function onPointerCancel(event) {
    if (!dragging || dragging.pointerId !== event.pointerId) return;
    cleanupDrag();
    renderBoard();
  }

  function onBoardClick(event) {
    if (suppressClick) return;
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const blockEl = event.target.closest('.pr-block');
    const emptyEl = event.target.closest('.pr-cell__empty');
    if (blockEl) {
      const zone = blockEl.dataset.zone;
      const index = Number(blockEl.dataset.index);
      if (zone === 'board' || zone === 'tray') handleTap({ zone, index });
      return;
    }
    if (emptyEl) {
      handleTap({ zone: 'board', index: Number(emptyEl.dataset.index) });
      return;
    }
    const cell = event.target.closest('[data-cell]');
    if (cell && selected) {
      const index = Number(cell.dataset.cell);
      if (save.cells[index]) handleTap({ zone: 'board', index });
    }
  }

  function onTrayClick(event) {
    if (suppressClick) return;
    if (phase !== 'battle' || overlayKind || panelReturn) return;
    const bank = event.target.closest('#pr-meteor-bank');
    if (bank) {
      if (Number(save.meteorBank) > 0) {
        save = { ...save, meteorBank: save.meteorBank - 1 };
        updateResources();
        renderBoard();
        renderSidebar();
        persist();
        triggerMeteor();
      }
      return;
    }
    const blockEl = event.target.closest('.pr-block');
    if (blockEl) {
      handleTap({ zone: 'tray', index: Number(blockEl.dataset.index) });
      return;
    }
    const slot = event.target.closest('[data-tray]');
    if (slot && selected) {
      handleTap({ zone: 'tray', index: Number(slot.dataset.tray) });
    }
  }

  function onPickupClick(event) {
    const node = event.target.closest('[data-pickup]');
    if (!node || !battle || phase !== 'battle' || overlayKind) return;
    const result = primalCollectPickup(battle, node.dataset.pickup, save);
    if (!result) return;
    handleBattleEvents([result]);
    syncBattleDom();
    updateResources();
  }

  function onUnitClick(event) {
    if (!battle || phase !== 'battle' || overlayKind || panelReturn) return;
    const node = event.target.closest('[data-unit]');
    if (!node) return;
    const result = primalTapAlly(battle, save, node.dataset.unit);
    if (!result) return;
    floatText(`+${fmt(result.amount)} 金币`, result.x, result.lane, 'pickup');
    ctx.playSfx?.('coin');
    updateResources();
  }

  function onWarcry() {
    if (!battle || phase !== 'battle' || overlayKind || panelReturn) return;
    const event = primalActivateWarcry(battle, save);
    if (!event) return;
    handleBattleEvents([event]);
    updateBattleHud();
  }

  function onSpeed() {
    speed = speed === 2 ? 1 : 2;
    els.speed.textContent = `×${speed}`;
    showToast(speed === 2 ? '战斗速度 ×2' : '战斗速度 ×1', 'info');
  }

  // ---------- 战斗流程 ----------

  function beginBattle() {
    defeatReason = 'base';
    battle = createPrimalBattle(save, { rng: Math.random });
    banked.meat = 0;
    banked.coins = 0;
    phase = 'battle';
    overlayKind = null;
    selected = null;
    buffOffer = [];
    pendingEra = null;
    pendingComplete = false;
    acc = 0;
    lastTs = 0;
    tipIndex = (save.battle + save.era) % TIPS.length;
    clearBattleDom();
    els.overlay.innerHTML = '';
    applyEraChrome();
    updateResources();
    renderBoard();
    renderSidebar();
    updateBattleHud();
    ctx.playSfx?.('whoosh');
  }

  function handleVictory() {
    if (phase !== 'battle' || !battle) return;
    phase = 'resolving';
    stage3d?.event({ type: 'victory' });
    const cfg = battle.config;
    const bankedSave = primalBankBattleLoot(save, battle);
    save = bankedSave;
    const rewards = primalClaimRewards(save, save.battle, cfg);
    save = rewards.save;
    ctx.playSfx?.('win');
    const adv = primalAdvanceBattle(save, save.battle, cfg);
    save = adv.save;
    const score = primalScore(save);
    ctx.onProgress?.(score, false);
    persist();
    buffRewards = {
      battle: cfg.battle,
      meat: rewards.meat,
      coins: rewards.coins,
      crystals: rewards.crystals,
      lootMeat: battle.meatCollected,
      lootCoins: battle.coinsCollected,
      kills: battle.kills,
    };
    pendingEra = adv.eraUp ? cfg.era.id + 1 : null;
    pendingComplete = adv.completed;
    updateResources();
    renderSidebar();
    if (adv.completed) {
      phase = 'complete';
      overlayKind = 'complete';
      ctx.onFinish?.(score, true);
      renderOverlay();
      return;
    }
    if (adv.eraUp) {
      phase = 'era-up';
      overlayKind = 'era-up';
      // 让时代进化的弹层后面直接显示新时代的 3D 场景。
      if (stage3d) {
        stage3d.clearActors();
        stage3d.setEra(cfg.era.id + 1, { boss: false });
      }
      renderOverlay();
      return;
    }
    openBuffOverlay();
  }

  function handleDefeat() {
    if (phase !== 'battle' || !battle) return;
    defeatReason = battle.timeout ? 'timeout' : 'base';
    phase = 'defeat';
    stage3d?.event({ type: 'defeat' });
    save = primalBankBattleLoot(save, battle);
    save.baseHp = Math.max(1, Math.round(primalBaseMaxHp(save.baseLevel, save.buffs) * 0.6));
    save.lastSeen = Date.now();
    persist();
    ctx.playSfx?.('fail');
    ctx.onProgress?.(primalScore(save), false);
    overlayKind = 'defeat';
    updateResources();
    renderSidebar();
    renderOverlay();
  }

  function openBuffOverlay() {
    phase = 'buff';
    overlayKind = 'buff';
    buffOffer = primalRollBuffs(save, Math.random, 3);
    buffRerolls = 1;
    renderOverlay();
  }

  function pickBuff(id) {
    const result = primalApplyBuff(save, id);
    if (!result.applied) {
      showToast('这份增益已经叠满了，换一个吧', 'warn');
      return;
    }
    save = result.save;
    persist();
    const buff = PRIMAL_BUFFS[id];
    showToast(`获得增益：${buff.title}`, 'info');
    closeOverlay();
    beginBattle();
  }

  function skipBuff() {
    const bonus = 30 + save.battle * 2;
    save.coins += bonus;
    save.totalCoins += bonus;
    persist();
    showToast(`跳过增益，换得 ${fmt(bonus)} 金币`, 'info');
    closeOverlay();
    beginBattle();
  }

  function closeOverlay() {
    overlayKind = null;
    els.overlay.innerHTML = '';
    if (phase === 'buff' || phase === 'era-up') phase = 'battle';
  }

  // ---------- 覆盖层：增益 / 时代 / 失败 / 通关 / 离线 / 部落进化 ----------

  function overlayShell(content, options = {}) {
    return `<div class="pr-overlay${options.wide ? ' pr-overlay--wide' : ''}${options.kind ? ` pr-overlay--${options.kind}` : ''}" role="dialog" aria-modal="true" aria-label="${options.label || '部落进化'}">
      <div class="pr-modal${options.wide ? ' pr-modal--wide' : ''}">${content}</div>
    </div>`;
  }

  function buffOverlayMarkup() {
    const rewards = buffRewards || { battle: save.battle, meat: 0, coins: 0, crystals: 0, kills: 0 };
    const cards = buffOffer
      .map((id) => {
        const buff = PRIMAL_BUFFS[id];
        if (!buff) return '';
        return `
          <button class="pr-buff-card" type="button" data-buff="${id}">
            <span class="pr-buff-card__icon">${icon(BUFF_ICON[id] || 'sparkles', 26)}</span>
            <b class="pr-buff-card__title">${buff.title}</b>
            <span class="pr-buff-card__desc">${buff.desc}</span>
            <span class="pr-buff-card__cta">选择这份 ${icon('arrow-right', 14)}</span>
          </button>
        `;
      })
      .join('');
    return overlayShell(
      `
        <div class="pr-modal__head">
          <span class="pr-modal__icon">${icon('sparkles', 26)}</span>
          <div>
            <p class="pr-eyebrow">战役 ${rewards.battle} · 胜利</p>
            <h2 id="pr-modal-title">挑一份进化增益</h2>
            <p class="pr-modal__sub">战利品已入账：肉 +${fmt(rewards.meat)}、金币 +${fmt(rewards.coins)}${rewards.crystals ? `、进化晶 +${fmt(rewards.crystals)}` : ''}。增益在进入新时代时刷新。</p>
          </div>
        </div>
        <div class="pr-buff-grid">${cards}</div>
        <div class="pr-modal__actions">
          <button class="btn btn--ghost" type="button" id="pr-buff-reroll" ${buffRerolls <= 0 ? 'disabled' : ''}>${icon('restart', 15)} 换一批${buffRerolls > 0 ? '（剩 1 次）' : ''}</button>
          <button class="btn btn--ghost" type="button" id="pr-buff-skip">跳过，换 ${fmt(30 + save.battle * 2)} 金币</button>
        </div>
      `,
      { kind: 'buff', label: '选择增益' },
    );
  }

  function eraUpOverlayMarkup() {
    const eraId = pendingEra || save.era;
    const era = PRIMAL_ERAS.find((item) => item.id === eraId) || PRIMAL_ERAS[0];
    const prev = PRIMAL_ERAS.find((item) => item.id === era.id - 1) || era;
    const units = era.units
      .map((id) => {
        const unit = PRIMAL_UNITS[id];
        return `<div class="pr-unlock-unit"><img src="${unit.art}" alt="" draggable="false" /><b>${unit.name}</b><small>${unitRoleName(unit.role)} · ${unit.blurb}</small></div>`;
      })
      .join('');
    return overlayShell(
      `
        <div class="pr-eraup">
          <div class="pr-eraup__buildings">
            <div class="pr-eraup__building"><img src="${prev.building}" alt="" draggable="false" /><small>${prev.name}</small></div>
            <span class="pr-eraup__arrow" aria-hidden="true">${icon('arrow-right', 30)}</span>
            <div class="pr-eraup__building is-new"><img src="${era.building}" alt="" draggable="false" /><small>${era.name}</small></div>
          </div>
          <p class="pr-eyebrow">时代进化</p>
          <h2 id="pr-modal-title">${era.name} · ${era.en}</h2>
          <p class="pr-modal__sub">${era.blurb} ${era.bonus}。</p>
          <div class="pr-unlock-grid">${units}</div>
          <p class="pr-eraup__note">${icon('info', 14)} 新时代兵种已加入购买池；旧时代的方块还能用，但成长不如新兵种，可以在棋盘上点「回收」换肉。</p>
          <div class="pr-modal__actions">
            <button class="btn btn--coral" type="button" id="pr-eraup-continue">进入 ${era.name} ${icon('arrow-right', 16)}</button>
          </div>
        </div>
      `,
      { kind: 'era', label: '时代进化' },
    );
  }

  function defeatOverlayMarkup() {
    const era = primalEraForBattle(save.battle);
    const cfg = primalBattleConfig(save.battle);
    const timeout = defeatReason === 'timeout';
    return overlayShell(
      `
        <div class="pr-modal__head">
          <span class="pr-modal__icon pr-modal__icon--warn">${icon(timeout ? 'clock' : 'shield', 26)}</span>
          <div>
            <p class="pr-eyebrow">战役 ${save.battle} · ${era.name}</p>
            <h2 id="pr-modal-title">${timeout ? '久攻不下，部落暂时撤退' : '营地被攻破了'}</h2>
            <p class="pr-modal__sub">${timeout
              ? `打了 90 秒还没打空${cfg.enemyName}的营地。别担心，方块和资源都保留，营地已恢复 60% 生命；合出更高阶的方块、升一级兵种或换上新兵种，再打一次。`
              : `${cfg.enemyName} 冲进了营地。别担心，部落还在：营地已恢复 60% 生命，方块和资源都保留。买几个新方块、合出高阶兵，再打一次。`}</p>
          </div>
        </div>
        <div class="pr-defeat-tips">
          <span>${icon('info', 14)} 试试：先合出 1 个高阶方块，再补 2~3 个同兵种低阶方块铺场。</span>
          <span>${icon('sparkles', 14)} 金币够的话，去「部落进化」升一级兵种或营地。</span>
        </div>
        <div class="pr-modal__actions">
          <button class="btn btn--coral" type="button" id="pr-defeat-retry">${icon('restart', 16)} 重整旗鼓</button>
          <button class="btn btn--ghost" type="button" id="pr-defeat-evolve">${icon('sparkles', 16)} 部落进化 / 兵种</button>
          <button class="btn btn--ghost" type="button" id="pr-defeat-exit">回到游乐场</button>
        </div>
      `,
      { kind: 'defeat', label: '战斗失败' },
    );
  }

  function completeOverlayMarkup() {
    return overlayShell(
      `
        <div class="pr-modal__head">
          <span class="pr-modal__icon">${icon('trophy', 28)}</span>
          <div>
            <p class="pr-eyebrow">999 / ${PRIMAL_BATTLE_TOTAL} · 全部通关</p>
            <h2 id="pr-modal-title">从山洞一路打到了星海！</h2>
            <p class="pr-modal__sub">部落评分 ${formatScore(primalScore(save))}。999 场战役、5 个时代全部走完；你可以继续驻守星际时代，也可以回到游乐场看看别的游戏。</p>
          </div>
        </div>
        <div class="pr-modal__actions">
          <button class="btn btn--coral" type="button" id="pr-complete-stay">${icon('restart', 16)} 继续驻守 999</button>
          <button class="btn btn--ghost" type="button" id="pr-complete-exit">回到游乐场</button>
        </div>
      `,
      { kind: 'complete', label: '通关' },
    );
  }

  function offlineOverlayMarkup() {
    const gain = offlineInfo || { seconds: 0, coins: 0, meat: 0, capped: false };
    return overlayShell(
      `
        <div class="pr-modal__head">
          <span class="pr-modal__icon">${icon('cloud', 26)}</span>
          <div>
            <p class="pr-eyebrow">欢迎回来</p>
            <h2 id="pr-modal-title">离线期间部落也没闲着</h2>
            <p class="pr-modal__sub">你离开了 ${fmtDuration(gain.seconds)}${gain.capped ? '（离线收益上限 8 小时）' : ''}，方块们攒下了：</p>
          </div>
        </div>
        <div class="pr-offline-gains">
          <div><img src="${ICON_COIN}" alt="" draggable="false" /><strong>+${fmt(gain.coins)}</strong><span>金币</span></div>
          <div><img src="${ICON_MEAT}" alt="" draggable="false" /><strong>+${fmt(gain.meat)}</strong><span>肉</span></div>
        </div>
        <p class="pr-modal__sub">离线收益按方块产金速度计算，最多累计 8 小时；把棋盘摆满、把低阶方块合高，离线更划算。</p>
        <div class="pr-modal__actions">
          <button class="btn btn--coral" type="button" id="pr-offline-ok">收下 ${icon('arrow-right', 16)}</button>
        </div>
      `,
      { kind: 'offline', label: '离线收益' },
    );
  }

  function panelUnitCard(unitId) {
    const unit = PRIMAL_UNITS[unitId];
    const stats = primalUnitStats(unitId, save);
    const level = save.unitLevels[unitId] || 1;
    const cost = primalUnitUpgradeCost(unitId, level);
    const maxed = !Number.isFinite(cost);
    const affordable = !maxed && availableCoins() >= cost;
    const era = primalEraForBattle(save.battle);
    const locked = unit.era > era.id;
    return `
      <div class="pr-unit-card${locked ? ' is-locked' : ''}">
        <div class="pr-unit-card__art"><img src="${unit.art}" alt="" draggable="false" /></div>
        <div class="pr-unit-card__body">
          <div class="pr-unit-card__title"><b>${unit.name}</b><span class="pr-role-tag pr-role-tag--${unit.role}">${unitRoleName(unit.role)}</span><small>Lv.${level}</small></div>
          <p class="pr-unit-card__blurb">${unit.blurb}</p>
          <div class="pr-unit-card__stats"><span>${icon('swords', 13)} 攻击 <b>${fmt(stats.attack)}</b></span><span>${icon('heart', 13)} 生命 <b>${fmt(stats.hp)}</b></span><span>${icon('clock', 13)} 出兵 <b>${stats.spawn.toFixed(1)}s</b></span></div>
          ${locked
            ? `<span class="pr-unit-card__locked">${icon('lock', 14)} ${PRIMAL_ERAS.find((item) => item.id === unit.era)?.name || '后续时代'}解锁</span>`
            : `<button class="pr-upgrade-btn" type="button" data-upgrade-unit="${unitId}" ${maxed || !affordable ? 'disabled' : ''}>${maxed ? '已满级' : `升级 Lv.${level + 1} · <img src="${ICON_COIN}" alt="金币" draggable="false" /> ${fmt(cost)}`}</button>`}
        </div>
      </div>
    `;
  }

  function panelOverlayMarkup() {
    const era = primalEraForBattle(save.battle);
    const nextEra = PRIMAL_ERAS.find((item) => item.id === era.id + 1);
    const unlocked = Object.keys(PRIMAL_UNITS).filter((id) => PRIMAL_UNITS[id].era <= era.id);
    const baseCost = primalBaseUpgradeCost(save.baseLevel);
    const baseMaxed = !Number.isFinite(baseCost);
    const baseAffordable = !baseMaxed && availableCoins() >= baseCost;
    const baseMaxHp = primalBaseMaxHp(save.baseLevel, save.buffs);
    const techRows = PRIMAL_TECH_KEYS.map((key) => {
      const tech = PRIMAL_TECH[key];
      const level = save.tech[key] || 0;
      const cost = primalTechCost(key, level);
      const maxed = !Number.isFinite(cost);
      const affordable = !maxed && save.crystals >= cost;
      return `
        <div class="pr-tech-row">
          <span class="pr-tech-row__icon">${icon(tech.icon, 18)}</span>
          <div class="pr-tech-row__copy"><b>${tech.name} <small>Lv.${level}</small></b><span>${tech.desc}</span></div>
          <button class="pr-upgrade-btn pr-upgrade-btn--small" type="button" data-upgrade-tech="${key}" ${maxed || !affordable ? 'disabled' : ''}>${maxed ? '已满级' : `升级 · <img src="${ICON_CRYSTAL}" alt="进化晶" draggable="false" /> ${cost}`}</button>
        </div>
      `;
    }).join('');
    const eraCards = PRIMAL_ERAS.map((item) => {
      const unlockedEra = item.id <= era.id;
      const units = item.units.map((id) => PRIMAL_UNITS[id].name).join(' · ');
      return `
        <div class="pr-era-card${unlockedEra ? ' is-unlocked' : ''}${item.id === era.id ? ' is-current' : ''}">
          <div class="pr-era-card__art"><img src="${item.building}" alt="" draggable="false" /></div>
          <div class="pr-era-card__copy"><b>${item.name}</b><small>第 ${item.from}–${item.to} 战役 · ${units}</small><span>${unlockedEra ? (item.id === era.id ? '当前时代' : '已走过') : `${icon('lock', 12)} 通关第 ${item.from - 1} 战役解锁`}</span></div>
        </div>
      `;
    }).join('');
    return overlayShell(
      `
        <div class="pr-panel">
          <div class="pr-panel__head">
            <div>
              <p class="pr-eyebrow">部落进化</p>
              <h2 id="pr-modal-title">${era.name} · 第 ${save.battle} 战役</h2>
              <p class="pr-modal__sub">${era.blurb} ${era.bonus}。</p>
            </div>
            <button class="pr-close-btn" type="button" id="pr-panel-close" aria-label="关闭部落进化">${icon('close', 20)}</button>
          </div>
          <div class="pr-panel__era">
            <div class="pr-panel__era-main">
              <img src="${era.building}" alt="" draggable="false" />
              <div>
                <b>${era.name}</b>
                <small>${nextEra ? `下一时代：${nextEra.name} · 通关第 ${era.to} 战役后进化` : '已到最终时代 · 星际远征'}</small>
                <div class="pr-era-progress__bar"><i style="width:${pct((save.battle - era.from + 1) / (era.to - era.from + 1))}"></i></div>
              </div>
            </div>
            <div class="pr-panel__era-next">${nextEra ? `<img src="${nextEra.building}" alt="" draggable="false" /><small>${nextEra.name}</small>` : `<span class="pr-panel__era-final">${icon('trophy', 22)}<small>星海尽头</small></span>`}</div>
          </div>
          <section class="pr-panel__section">
            <h3>兵种 <small>金币升级 · 当前时代 ${unlocked.length}/${Object.keys(PRIMAL_UNITS).length} 已解锁</small></h3>
            <div class="pr-unit-grid">${unlocked.map((id) => panelUnitCard(id)).join('')}</div>
          </section>
          <section class="pr-panel__section">
            <h3>部落与图腾 <small>金币升营地 · 进化晶点图腾</small></h3>
            <div class="pr-panel__two">
              <div class="pr-base-card">
                <div class="pr-base-card__art"><img src="${era.building}" alt="" draggable="false" /></div>
                <div class="pr-base-card__copy">
                  <b>部落营地 Lv.${save.baseLevel} / ${PRIMAL_BASE_MAX_LEVEL}</b>
                  <span>生命上限 <strong>${fmt(baseMaxHp)}</strong>（当前 ${fmt(save.baseHp)}）· 每级 +30</span>
                  <button class="pr-upgrade-btn" type="button" id="pr-upgrade-base" ${baseMaxed || !baseAffordable ? 'disabled' : ''}>${baseMaxed ? '营地已满级' : `升级营地 · <img src="${ICON_COIN}" alt="金币" draggable="false" /> ${fmt(baseCost)}`}</button>
                </div>
              </div>
              <div class="pr-tech-list">${techRows}</div>
            </div>
          </section>
          <section class="pr-panel__section">
            <h3>时代图鉴 <small>从石器时代到星际时代</small></h3>
            <div class="pr-era-grid">${eraCards}</div>
          </section>
          <div class="pr-panel__foot">
            <div class="pr-panel__exchange">
              <button class="pr-exchange" type="button" id="pr-panel-meat-exchange">烤肉换金币 <small>${PRIMAL_MEAT_EXCHANGE.meat} 肉 → ${PRIMAL_MEAT_EXCHANGE.coins} 金币</small></button>
              <button class="pr-exchange" type="button" id="pr-panel-coin-exchange">金币换进化晶 <small>${PRIMAL_COIN_EXCHANGE.coins} 金币 → ${PRIMAL_COIN_EXCHANGE.crystals} 晶</small></button>
            </div>
            <button class="pr-reset-btn${resetArmed ? ' is-armed' : ''}" type="button" id="pr-reset-save">${resetArmed ? '再点一次确认重置部落' : '重置部落进度'}</button>
          </div>
        </div>
      `,
      { kind: 'panel', wide: true, label: '部落进化' },
    );
  }

  function renderOverlay() {
    if (!overlayKind) {
      els.overlay.innerHTML = '';
      return;
    }
    let html = '';
    if (overlayKind === 'buff') html = buffOverlayMarkup();
    else if (overlayKind === 'era-up') html = eraUpOverlayMarkup();
    else if (overlayKind === 'defeat') html = defeatOverlayMarkup();
    else if (overlayKind === 'complete') html = completeOverlayMarkup();
    else if (overlayKind === 'offline') html = offlineOverlayMarkup();
    else if (overlayKind === 'panel') html = panelOverlayMarkup();
    els.overlay.innerHTML = html;
    // Focus the primary action for keyboard users.
    const focusTarget = els.overlay.querySelector('.pr-buff-card, #pr-eraup-continue, #pr-defeat-retry, #pr-offline-ok, #pr-complete-stay, #pr-panel-close');
    focusTarget?.focus?.({ preventScroll: true });
  }

  function openPanel(options = {}) {
    if (panelReturn) return;
    panelReturn = options.returnTo || null;
    resetArmed = false;
    overlayKind = 'panel';
    renderOverlay();
  }

  function closePanel() {
    if (overlayKind !== 'panel') return;
    overlayKind = null;
    els.overlay.innerHTML = '';
    if (panelReturn === 'defeat') {
      panelReturn = null;
      overlayKind = 'defeat';
      renderOverlay();
    } else {
      panelReturn = null;
      if (phase === 'battle') renderBoard();
    }
    persist();
  }

  function closeOverlayAndResume() {
    overlayKind = null;
    els.overlay.innerHTML = '';
    if (phase === 'battle') {
      acc = 0;
      lastTs = 0;
    }
  }

  // ---------- 覆盖层事件 ----------

  function onOverlayClick(event) {
    const buffCard = event.target.closest('[data-buff]');
    if (buffCard) {
      pickBuff(buffCard.dataset.buff);
      return;
    }
    if (event.target.closest('#pr-buff-reroll')) {
      if (buffRerolls <= 0) return;
      buffRerolls -= 1;
      buffOffer = primalRollBuffs(save, Math.random, 3);
      renderOverlay();
      return;
    }
    if (event.target.closest('#pr-buff-skip')) {
      skipBuff();
      return;
    }
    if (event.target.closest('#pr-eraup-continue')) {
      overlayKind = null;
      els.overlay.innerHTML = '';
      ctx.playSfx?.('chain');
      openBuffOverlay();
      return;
    }
    if (event.target.closest('#pr-defeat-retry')) {
      overlayKind = null;
      els.overlay.innerHTML = '';
      ctx.playSfx?.('whoosh');
      beginBattle();
      return;
    }
    if (event.target.closest('#pr-defeat-evolve')) {
      openPanel({ returnTo: 'defeat' });
      return;
    }
    if (event.target.closest('#pr-defeat-exit') || event.target.closest('#pr-complete-exit')) {
      persist();
      ctx.exit?.();
      return;
    }
    if (event.target.closest('#pr-complete-stay')) {
      overlayKind = null;
      els.overlay.innerHTML = '';
      beginBattle();
      return;
    }
    if (event.target.closest('#pr-offline-ok')) {
      closeOverlayAndResume();
      return;
    }
    if (event.target.closest('#pr-panel-close')) {
      closePanel();
      return;
    }
    if (event.target.closest('#pr-upgrade-base')) {
      const cost = primalBaseUpgradeCost(save.baseLevel);
      if (!Number.isFinite(cost)) return;
      if (availableCoins() < cost) {
        showToast(`金币不够（需要 ${fmt(cost)}）`, 'warn');
        return;
      }
      topUpCoins(cost);
      const result = primalUpgradeBase(save);
      if (!result.ok) return;
      save = result.save;
      ctx.playSfx?.('chain');
      afterPanelChange();
      return;
    }
    const unitBtn = event.target.closest('[data-upgrade-unit]');
    if (unitBtn) {
      const unitId = unitBtn.dataset.upgradeUnit;
      const level = save.unitLevels[unitId] || 1;
      const cost = primalUnitUpgradeCost(unitId, level);
      if (!Number.isFinite(cost)) return;
      if (availableCoins() < cost) {
        showToast(`金币不够（需要 ${fmt(cost)}）`, 'warn');
        return;
      }
      topUpCoins(cost);
      const result = primalUpgradeUnit(save, unitId);
      if (!result.ok) return;
      save = result.save;
      ctx.playSfx?.('chain');
      afterPanelChange();
      return;
    }
    const techBtn = event.target.closest('[data-upgrade-tech]');
    if (techBtn) {
      const key = techBtn.dataset.upgradeTech;
      const level = save.tech[key] || 0;
      const cost = primalTechCost(key, level);
      if (!Number.isFinite(cost)) return;
      if (save.crystals < cost) {
        showToast(`进化晶不够（需要 ${cost} 枚）`, 'warn');
        return;
      }
      const result = primalUpgradeTech(save, key);
      if (!result.ok) return;
      save = result.save;
      ctx.playSfx?.('sparkle');
      afterPanelChange();
      return;
    }
    if (event.target.closest('#pr-panel-meat-exchange') || event.target.closest('#pr-panel-coin-exchange')) {
      const isMeat = Boolean(event.target.closest('#pr-panel-meat-exchange'));
      if (isMeat) topUpMeat(PRIMAL_MEAT_EXCHANGE.meat);
      else topUpCoins(PRIMAL_COIN_EXCHANGE.coins);
      const result = isMeat ? primalExchangeMeat(save) : primalExchangeCoins(save);
      if (!result.ok) {
        showToast(isMeat ? '肉不够' : '金币不够', 'warn');
        return;
      }
      save = result.save;
      ctx.playSfx?.('coin');
      afterPanelChange();
      return;
    }
    if (event.target.closest('#pr-reset-save')) {
      if (!resetArmed) {
        resetArmed = true;
        renderOverlay();
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          resetArmed = false;
          if (overlayKind === 'panel') renderOverlay();
        }, 4000);
        return;
      }
      resetArmed = false;
      window.clearTimeout(resetTimer);
      resetSave();
      return;
    }
    // Click on the backdrop of a non-blocking overlay closes it.
    if (event.target.classList?.contains('pr-overlay') && (overlayKind === 'panel' || overlayKind === 'offline')) {
      if (overlayKind === 'panel') closePanel();
      else closeOverlayAndResume();
    }
  }

  function afterPanelChange() {
    const scroll = els.overlay.querySelector('.pr-overlay')?.scrollTop || 0;
    updateResources();
    renderSidebar();
    renderBoard();
    persist();
    renderOverlay();
    const overlay = els.overlay.querySelector('.pr-overlay');
    if (overlay) overlay.scrollTop = scroll;
  }

  function resetSave() {
    window.clearTimeout(resetTimer);
    save = createPrimalSave(Date.now());
    if (!isDaily) {
      setItem(PRIMAL_SAVE_KEY, serializePrimalSave(save));
      setItem(PRIMAL_LAST_SEEN_KEY, String(save.lastSeen));
    }
    overlayKind = null;
    els.overlay.innerHTML = '';
    panelReturn = null;
    selected = null;
    showToast('部落进度已重置，从第 1 战役重新开始', 'info');
    beginBattle();
  }

  // ---------- 主循环 ----------

  function battleLoop() {
    if (destroyed) return;
    const ts = performance.now();
    if (paused || panelReturn || overlayKind) {
      lastTs = ts;
      return;
    }
    if (phase !== 'battle' || !battle) {
      lastTs = ts;
      return;
    }
    if (!lastTs) lastTs = ts;
    // Background tabs throttle timers to ~1s; allow the catch-up step so the
    // battle keeps progressing (and QA can run in a hidden headless tab).
    const realDt = Math.min(1.2, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    const qaSpeed = getQaGameSpeed();
    const speedMul = (speed === 2 ? 2 : 1) * qaSpeed;
    acc += realDt * speedMul;
    let steps = 0;
    const maxSteps = qaSpeed > 1 ? 60 : 20;
    while (acc >= 0.08 && steps < maxSteps && battle.phase === 'playing' && phase === 'battle') {
      const events = stepPrimalBattle(battle, 0.08, save);
      handleBattleEvents(events);
      acc -= 0.08;
      steps += 1;
    }
    if (acc > 1.2) acc = 1.2;
    if (battle.phase === 'victory') {
      syncBattleDom();
      updateBattleHud();
      handleVictory();
      return;
    }
    if (battle.phase === 'defeat') {
      syncBattleDom();
      updateBattleHud();
      handleDefeat();
      return;
    }
    syncBattleDom();
    if (ts - lastUiSync > 90) {
      lastUiSync = ts;
      updateBattleHud();
      updateResources();
    }
  }

  function idleTick() {
    if (destroyed || isDaily) return;
    if (save.battle !== undefined) {
      const effects = primalBuffEffects(save.buffs);
      const gain = primalCoinRate(save) * effects.coinMul;
      if (gain > 0) {
        save.coins += gain;
        save.totalCoins += gain;
      }
    }
    saveTimer += 1;
    if (saveTimer >= 5) {
      saveTimer = 0;
      persist();
    }
    updateResources();
  }

  function onVisibility() {
    if (destroyed) return;
    if (document.visibilityState === 'hidden') {
      persist();
    } else if (document.visibilityState === 'visible') {
      claimOffline(false);
      lastTs = 0;
    }
  }

  function onBeforeUnload() {
    persist();
  }

  // ---------- 3D 舞台（按需加载；失败时保留 2.5D 精灵降级） ----------

  async function initStage3D() {
    if (destroyed || stage3d || stage3dLoading) return;
    try {
      if (new URLSearchParams(location.search).get('3d') === '0') return;
      const mod = await import('./primal-3d.js');
      if (destroyed || !mod.is3DSupported()) return;
      stage3dLoading = true;
      const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
      const stage = await mod.createPrimalStage3D({
        container: els.battle,
        reducedMotion: reduced,
        onAllyTap: (unitId) => {
          if (!battle || phase !== 'battle' || overlayKind || panelReturn) return;
          const result = primalTapAlly(battle, save, unitId);
          if (!result) return;
          floatText(`+${fmt(result.amount)} 金币`, result.x, result.lane, 'pickup');
          ctx.playSfx?.('coin');
          updateResources();
          stage3d?.event({ type: 'tap', id: result.id, x: result.x, lane: result.lane });
        },
      });
      if (destroyed) {
        stage.dispose();
        return;
      }
      stage3d = stage;
      els.battle.classList.add('is-3d');
      clearBattleDom();
      stage.setEra(battle?.eraId || save.era, { boss: Boolean(battle?.config?.boss) });
      if (battle) stage.sync(battle);
      if (paused) stage.setPaused(true);
    } catch (error) {
      console.warn('[primal] 3D 舞台不可用，使用 2.5D 降级', error);
      stage3d = null;
      els.battle.classList.remove('is-3d');
    } finally {
      stage3dLoading = false;
    }
  }

  // ---------- 初始化 ----------

  if (!isDaily) {
    const offline = primalOfflineGain(save, Date.now());
    if (offline.coins > 0 || offline.meat > 0) {
      const claimed = primalClaimOffline(save, Date.now());
      save = claimed.save;
      offlineInfo = offline;
    }
    persist();
  }

  // Bind events.
  root.querySelector('#pr-board')?.addEventListener('click', onBoardClick);
  root.querySelector('#pr-tray')?.addEventListener('click', onTrayClick);
  root.querySelector('#pr-pickups')?.addEventListener('click', onPickupClick);
  root.querySelector('#pr-units')?.addEventListener('click', onUnitClick);
  els.buy.addEventListener('click', buyBlock);
  els.refresh.addEventListener('click', refreshTray);
  els.sell.addEventListener('click', sellSelected);
  els.meatExchange.addEventListener('click', exchangeMeat);
  els.coinExchange.addEventListener('click', exchangeCoins);
  els.warcry.addEventListener('click', onWarcry);
  els.speed.addEventListener('click', onSpeed);
  els.eraBtn.addEventListener('click', () => openPanel());
  els.evolveCta.addEventListener('click', () => openPanel());
  els.overlay.addEventListener('click', onOverlayClick);
  root.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: false });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('beforeunload', onBeforeUnload);

  // Start the first battle and show any offline reward overlay.
  beginBattle();
  if (offlineInfo && (offlineInfo.coins > 0 || offlineInfo.meat > 0)) {
    overlayKind = 'offline';
    renderOverlay();
  }
  idleTimer = window.setInterval(idleTick, 1000);
  battleTimer = window.setInterval(battleLoop, 80);
  initStage3D();

  const handle = {
    destroy() {
      destroyed = true;
      persist();
      window.clearInterval(battleTimer);
      window.clearInterval(idleTimer);
      window.clearTimeout(toastTimer);
      window.clearTimeout(resetTimer);
      for (const timer of nodeCleanup) window.clearTimeout(timer);
      cleanupDrag();
      root.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      stage3d?.dispose();
      stage3d = null;
    },
    pause() {
      paused = true;
      stage3d?.setPaused(true);
    },
    resume() {
      paused = false;
      lastTs = 0;
      stage3d?.setPaused(false);
    },
  };

  if (import.meta.env.DEV || window.__arcadeQaDebug) {
    handle.debug = () => ({
      phase,
      overlayKind,
      panelReturn,
      paused,
      speed,
      selected,
      isDaily,
      threeD: Boolean(stage3d),
      save: {
        battle: save.battle,
        cleared: save.cleared,
        era: save.era,
        meat: save.meat,
        coins: save.coins,
        crystals: save.crystals,
        baseLevel: save.baseLevel,
        baseHp: save.baseHp,
        baseMax: primalBaseMaxHp(save.baseLevel, save.buffs),
        tray: save.tray,
        cells: save.cells,
        buffs: save.buffs,
        unitLevels: save.unitLevels,
        tech: save.tech,
        meteorBank: save.meteorBank,
        score: primalScore(save),
        completed: save.completed,
      },
      battle: battle ? primalBattleSummary(battle) : null,
      buffOffer,
      buffRerolls,
      availableMeat: availableMeat(),
      availableCoins: availableCoins(),
    });
    handle.debug3D = () => (stage3d ? stage3d.debug() : null);
    handle.debugAddResources = (resources = {}) => {
      if (Number.isFinite(resources.meat)) save.meat = Math.max(0, save.meat + Math.round(resources.meat));
      if (Number.isFinite(resources.coins)) save.coins = Math.max(0, save.coins + Math.round(resources.coins));
      if (Number.isFinite(resources.crystals)) save.crystals = Math.max(0, save.crystals + Math.round(resources.crystals));
      updateResources();
      renderSidebar();
      persist();
      return handle.debug();
    };
    handle.debugSetBattle = (battleNumber) => {
      const next = Math.max(1, Math.min(PRIMAL_BATTLE_TOTAL, Math.floor(Number(battleNumber) || 1)));
      save.battle = next;
      save.cleared = Math.max(save.cleared, next - 1);
      save.era = primalEraForBattle(next).id;
      save.baseHp = primalBaseMaxHp(save.baseLevel, save.buffs);
      save.buffs = Object.fromEntries(Object.keys(save.buffs).map((key) => [key, 0]));
      save.buffs.baseBonus = 0;
      overlayKind = null;
      els.overlay.innerHTML = '';
      beginBattle();
      persist();
      return handle.debug();
    };
    handle.debugSetEnemyHp = (hp) => {
      if (!battle) return handle.debug();
      const next = Math.max(1, Math.min(battle.enemyBaseMax, Math.round(Number(hp) || 1)));
      battle.enemyBaseHp = next;
      updateBattleHud();
      syncBattleDom();
      return handle.debug();
    };
    handle.debugWin = () => {
      if (!battle || phase !== 'battle') return handle.debug();
      battle.enemyBaseHp = 0;
      battle.phase = 'victory';
      handleVictory();
      return handle.debug();
    };
    handle.debugStep = (seconds = 1) => {
      if (!battle || phase !== 'battle') return handle.debug();
      let remaining = Math.max(0, Number(seconds) || 0);
      let guard = 0;
      while (remaining > 0 && battle.phase === 'playing' && phase === 'battle' && guard < 6000) {
        const dt = Math.min(0.08, remaining);
        const events = stepPrimalBattle(battle, dt, save);
        handleBattleEvents(events);
        remaining -= dt;
        guard += 1;
      }
      syncBattleDom();
      updateBattleHud();
      updateResources();
      if (battle.phase === 'victory') handleVictory();
      else if (battle.phase === 'defeat') handleDefeat();
      return handle.debug();
    };
    handle.debugLose = () => {
      if (!battle || phase !== 'battle') return handle.debug();
      battle.baseHp = 0;
      battle.phase = 'defeat';
      handleDefeat();
      return handle.debug();
    };
    handle.debugPickBuff = (id) => {
      if (overlayKind !== 'buff') return handle.debug();
      pickBuff(id || buffOffer[0]);
      return handle.debug();
    };
    handle.debugSkipBuff = () => {
      if (overlayKind !== 'buff') return handle.debug();
      skipBuff();
      return handle.debug();
    };
    handle.debugBuy = () => {
      buyBlock();
      return handle.debug();
    };
    handle.debugPlace = (from, to) => {
      const ok = attemptPlace(from, to);
      return { ok, state: handle.debug() };
    };
    handle.debugSell = (index) => {
      const result = primalSellBlock(save, { zone: 'board', index: Number(index) });
      if (result.ok) {
        save = result.save;
        updateResources();
        renderBoard();
        renderSidebar();
        persist();
      }
      return { ok: result.ok, state: handle.debug() };
    };
    handle.debugUseMeteor = (trayIndex = 0) => {
      const ok = useMeteor({ zone: 'tray', index: Number(trayIndex) });
      return { ok, state: handle.debug() };
    };
    handle.debugSetTime = (seconds) => {
      save.lastSeen = Date.now() - Math.max(0, Math.floor(Number(seconds) || 0)) * 1000;
      const at = Date.now();
      const gain = primalOfflineGain(save, at);
      const claimed = primalClaimOffline(save, at);
      save = claimed.save;
      offlineInfo = gain;
      persist();
      updateResources();
      renderSidebar();
      if (gain.coins > 0 || gain.meat > 0) {
        overlayKind = 'offline';
        renderOverlay();
      }
      return { gain, state: handle.debug() };
    };
    handle.debugOpenPanel = () => {
      openPanel();
      return handle.debug();
    };
    handle.debugCloseOverlay = () => {
      if (overlayKind === 'panel') closePanel();
      else if (overlayKind === 'offline') closeOverlayAndResume();
      else if (overlayKind === 'era-up') {
        overlayKind = null;
        els.overlay.innerHTML = '';
        openBuffOverlay();
      } else if (overlayKind === 'buff') {
        pickBuff(buffOffer[0]);
      } else if (overlayKind === 'defeat') {
        overlayKind = null;
        els.overlay.innerHTML = '';
        beginBattle();
      }
      return handle.debug();
    };
    handle.debugSetSpeed = (value) => {
      speed = Number(value) === 2 ? 2 : 1;
      updateBattleHud();
      return handle.debug();
    };
    handle.debugSetBlocks = (specs = []) => {
      const cells = Array(PRIMAL_BOARD_SIZE).fill(null);
      let uid = 1;
      specs.forEach((spec, index) => {
        if (!spec || index >= PRIMAL_BOARD_SIZE) return;
        const unit = typeof spec === 'string' ? spec : spec.unit;
        const level = typeof spec === 'string' ? 1 : Number(spec.level) || 1;
        if (!PRIMAL_UNITS[unit]) return;
        cells[index] = { uid: uid++, kind: 'unit', unit, level: Math.max(1, Math.min(5, level)) };
      });
      save.cells = cells;
      save.nextUid = Math.max(save.nextUid, uid + 1);
      updateResources();
      renderBoard();
      renderSidebar();
      persist();
      return handle.debug();
    };
    handle.debugAddMeteor = (count = 1) => {
      const n = Math.max(1, Math.floor(Number(count) || 1));
      for (let i = 0; i < n; i += 1) {
        const slot = save.tray.findIndex((item) => !item);
        if (slot >= 0) {
          save.tray[slot] = { uid: save.nextUid, kind: 'meteor', unit: 'meteor', level: 1 };
          save.nextUid += 1;
        } else {
          save.meteorBank = (Number(save.meteorBank) || 0) + 1;
        }
      }
      updateResources();
      renderBoard();
      renderSidebar();
      persist();
      return handle.debug();
    };
    handle.debugSetResources = (resources = {}) => {
      if (Number.isFinite(resources.meat)) save.meat = Math.max(0, Math.round(resources.meat));
      if (Number.isFinite(resources.coins)) save.coins = Math.max(0, Math.round(resources.coins));
      if (Number.isFinite(resources.crystals)) save.crystals = Math.max(0, Math.round(resources.crystals));
      updateResources();
      renderSidebar();
      persist();
      return handle.debug();
    };
  }
  return handle;
}
