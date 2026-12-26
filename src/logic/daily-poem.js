// 今日诗签：按日期稳定地从 31 条日签中选一句；不依赖随机种子，跨刷新/跨设备一致。
import { DAILY_POEMS } from './daily-poem-data.js';

export { DAILY_POEMS };

export function dailyPoemFor(dateKey) {
  const key = String(dateKey || '');
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return DAILY_POEMS[(hash >>> 0) % DAILY_POEMS.length];
}

export function poemSpeechText(poem) {
  return `《${poem.title}》，${poem.author}。${poem.lines.join('，')}。`;
}
