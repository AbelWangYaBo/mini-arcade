const memoryStore = new Map();
const KEY_PREFIX = 'arcade-';
const KNOWN_KEYS = [
  'arcade-best',
  'arcade-mode',
  'arcade-muted',
  'arcade-primal-save-v1',
  'arcade-primal-last-seen',
  'arcade-merge-codex',
  'arcade-merge-last-seen',
  'arcade-primal-codex',
  'arcade-sokoban-progress',
  'arcade-profile',
  'arcade-marble-meta',
];

function hostAdapter() {
  const adapter = globalThis.__arcadePlatformStorage;
  return adapter && typeof adapter.getItem === 'function' && typeof adapter.setItem === 'function'
    ? adapter
    : null;
}

function detectBackend() {
  if (hostAdapter()) return 'adapter';
  if (typeof globalThis.wx?.getStorageSync === 'function' && typeof globalThis.wx?.setStorageSync === 'function') {
    return 'wechat';
  }
  if (typeof globalThis.tt?.getStorageSync === 'function' && typeof globalThis.tt?.setStorageSync === 'function') {
    return 'douyin';
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) return 'browser';
  } catch {
    // Access can throw in restricted webviews.
  }
  return 'memory';
}

function backend() {
  return detectBackend();
}

function readRaw(key) {
  const type = backend();
  if (type === 'adapter') return hostAdapter().getItem(key);
  if (type === 'wechat') return globalThis.wx.getStorageSync(key);
  if (type === 'douyin') return globalThis.tt.getStorageSync(key);
  if (type === 'browser') return globalThis.localStorage.getItem(key);
  return memoryStore.get(key) ?? null;
}

function writeRaw(key, value) {
  const type = backend();
  if (type === 'adapter') {
    hostAdapter().setItem(key, value);
    return;
  }
  if (type === 'wechat') {
    globalThis.wx.setStorageSync(key, value);
    return;
  }
  if (type === 'douyin') {
    globalThis.tt.setStorageSync(key, value);
    return;
  }
  if (type === 'browser') {
    globalThis.localStorage.setItem(key, value);
    return;
  }
  memoryStore.set(key, value);
}

function deleteRaw(key) {
  const type = backend();
  if (type === 'adapter' && typeof hostAdapter().removeItem === 'function') {
    hostAdapter().removeItem(key);
    return;
  }
  if (type === 'wechat' && typeof globalThis.wx.removeStorageSync === 'function') {
    globalThis.wx.removeStorageSync(key);
    return;
  }
  if (type === 'douyin' && typeof globalThis.tt.removeStorageSync === 'function') {
    globalThis.tt.removeStorageSync(key);
    return;
  }
  if (type === 'browser') {
    globalThis.localStorage.removeItem(key);
    return;
  }
  memoryStore.delete(key);
}

export function getItem(key) {
  try {
    const value = readRaw(key);
    return value === undefined || value === null ? null : String(value);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

export function setItem(key, value) {
  const text = String(value);
  try {
    writeRaw(key, text);
  } catch {
    memoryStore.set(key, text);
  }
}

export function removeItem(key) {
  try {
    deleteRaw(key);
  } catch {
    memoryStore.delete(key);
  }
}

function allKeys() {
  const type = backend();
  try {
    if (type === 'adapter' && typeof hostAdapter().keys === 'function') {
      return hostAdapter().keys().filter((key) => key.startsWith(KEY_PREFIX));
    }
    if (type === 'wechat' && typeof globalThis.wx.getStorageInfoSync === 'function') {
      return (globalThis.wx.getStorageInfoSync().keys || []).filter((key) => key.startsWith(KEY_PREFIX));
    }
    if (type === 'douyin' && typeof globalThis.tt.getStorageInfoSync === 'function') {
      return (globalThis.tt.getStorageInfoSync().keys || []).filter((key) => key.startsWith(KEY_PREFIX));
    }
    if (type === 'browser') {
      return Object.keys(globalThis.localStorage).filter((key) => key.startsWith(KEY_PREFIX));
    }
  } catch {
    // Fall through to the known key list.
  }
  return [...new Set([...KNOWN_KEYS, ...memoryStore.keys()])];
}

export function getBackendInfo() {
  const type = backend();
  if (type === 'wechat') {
    return { id: type, label: '微信小游戏存档', detail: '已检测到 wx.setStorageSync，会保存在微信端。' };
  }
  if (type === 'douyin') {
    return { id: type, label: '抖音小游戏存档', detail: '已检测到 tt.setStorageSync，会保存在抖音端。' };
  }
  if (type === 'adapter') {
    return { id: type, label: '平台接入存档', detail: '已接入宿主提供的存档接口。' };
  }
  if (type === 'browser') {
    return { id: type, label: '浏览器本地存档', detail: '成绩和设置保存在这台设备的浏览器里。' };
  }
  return { id: type, label: '临时存档', detail: '当前环境不能持久保存，关闭页面后会丢失。' };
}

export function exportSaveData() {
  const data = {};
  for (const key of allKeys()) {
    const value = getItem(key);
    if (value !== null) data[key] = value;
  }
  return JSON.stringify(
    {
      app: 'four-ounces-playroom',
      version: 1,
      exportedAt: new Date().toISOString(),
      data,
    },
    null,
    2,
  );
}

export function importSaveData(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '不是有效的存档 JSON。' };
  }
  const data = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
    ? parsed.data
    : parsed;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, error: '存档格式不对：需要包含 data 对象。' };
  }
  const entries = Object.entries(data).filter(
    ([key, value]) => key.startsWith(KEY_PREFIX) && typeof value === 'string' && value.length < 200000,
  );
  if (!entries.length) {
    return { ok: false, error: '没有找到可导入的四两游乐场存档。' };
  }
  for (const [key, value] of entries) setItem(key, value);
  return { ok: true, count: entries.length };
}

export function exportSaveFile() {
  const text = exportSaveData();
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `four-ounces-save-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const SAVE_PREFIX = KEY_PREFIX;
