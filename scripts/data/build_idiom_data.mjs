// Build the expanded 字字成章 bank from MIT-licensed public datasets.
//
// Inputs (download into .artifacts/data; see docs/data-sources.md):
//   idiom.json         pwxcoo/chinese-xinhua (MIT) — 31k idioms with pinyin/explanation
//   jieba-dict.txt     fxsjy/jieba (MIT) — word frequencies used only to rank common idioms
//   tangshi300.json    chinese-poetry/chinese-poetry (MIT) — 唐诗三百首 (traditional)
//
// opencc-js is only a build-time helper (installed under .artifacts/data):
//   npm install --no-save --prefix .artifacts/data opencc-js
//
// Output: src/logic/idiom-data.js (committed so runtime has no dataset dependency).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Converter } from '../../.artifacts/data/node_modules/opencc-js/dist/esm/t2cn.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = path.join(ROOT, '.artifacts', 'data');
const OUT = path.join(ROOT, 'src', 'logic', 'idiom-data.js');
const IDIOM_LIMIT = 1200;
const HAN4 = /^[\u3400-\u9fff]{4}$/;

function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8'));
}

function cleanMeaning(text, word) {
  let value = String(text || '')
    .replaceAll('～', word)
    .replace(/[◇×‖]/g, '；')
    .replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, '')
    .replace(/\s+/g, '')
    .replace(/^["“”'‘’]+|["“”'‘’]+$/g, '')
    .replace(/；+/g, '；')
    .replace(/^；|；$/g, '')
    .trim();
  const sentence = value.match(/^(.{8,90}?[。！？])/);
  if (sentence) value = sentence[1];
  if (value.length > 88) value = `${value.slice(0, 86)}…`;
  if (value.length < 8 || /[A-Za-z<>]/.test(value)) return '';
  return value;
}

function buildIdioms() {
  const freq = new Map();
  for (const line of fs.readFileSync(path.join(DATA, 'jieba-dict.txt'), 'utf8').split('\n')) {
    const [word, count] = line.split(' ');
    if (word && count && [...word].length === 4) freq.set(word, Number(count) || 0);
  }
  const raw = readJson('idiom.json');
  const seen = new Set();
  const candidates = [];
  for (const entry of raw) {
    const word = String(entry.word || '').trim();
    if (!HAN4.test(word) || seen.has(word) || !freq.has(word)) continue;
    const pinyin = String(entry.pinyin || '').trim().split(/\s+/).filter(Boolean);
    if (pinyin.length !== 4) continue;
    const meaning = cleanMeaning(entry.explanation, word);
    if (!meaning) continue;
    seen.add(word);
    candidates.push({ word, meaning, pinyin, freq: freq.get(word) });
  }
  candidates.sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word));
  return candidates.slice(0, IDIOM_LIMIT).map(({ word, meaning, pinyin }) => ({ word, meaning, pinyin }));
}

function buildPoems() {
  const toSimplified = Converter({ from: 't', to: 'cn' });
  const raw = readJson('tangshi300.json');
  const seen = new Set();
  const seenLines = new Set();
  // A handful of Tang-300 entries are duplicate copies / clearly wrong attributions.
  const skip = new Set(['赤壁::李商隐', '访羊尊师::孙革', '故行宫::王建', '春宫怨::周朴', '寄人::张佖']);
  const poems = [];
  for (const entry of raw) {
    const title = toSimplified(String(entry.title || '').trim()).replace(/\s+/g, '');
    const author = toSimplified(String(entry.author || '').trim()).replace(/\s+/g, '');
    if (title.length < 2 || author.length < 2) continue;
    if (skip.has(`${title}::${author}`)) continue;
    const lines = [];
    for (const paragraph of entry.paragraphs || []) {
      const simplified = toSimplified(String(paragraph || ''));
      for (const clause of simplified.split(/[，。！？；、\s]+/)) {
        const line = clause.replace(/[\[\]【】]/g, '').trim();
        if (line) lines.push(line);
      }
    }
    if (lines.length < 4 || lines.length > 12) continue;
    if (lines.some((line) => [...line].length !== line.length || ![5, 7].includes(line.length))) continue;
    const key = `${title}::${author}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const signature = lines.join('|');
    if (seenLines.has(signature)) continue;
    seenLines.add(signature);
    poems.push({ title, author, lines });
  }
  return poems;
}

const idioms = buildIdioms();
const poems = buildPoems();
// Give the hand-written classics pinyin too, so the 汉兜 mode can use all 1,315 idioms.
const idiomSource = fs.readFileSync(path.join(ROOT, 'src', 'logic', 'idiom.js'), 'utf8');
const baseWords = [...idiomSource.matchAll(/\{ word: '([^']+)', meaning:/g)].map((match) => match[1]);
const rawByWord = new Map(readJson('idiom.json').map((entry) => [entry.word, entry]));
const manualPinyin = {
  其乐融融: 'qí lè róng róng',
  心想事成: 'xīn xiǎng shì chéng',
  万事如意: 'wàn shì rú yì',
  岁岁平安: 'suì suì píng ān',
  团团圆圆: 'tuán tuán yuán yuán',
  前程似锦: 'qián chéng sì jǐn',
  妙笔生花: 'miào bǐ shēng huā',
  一砖一瓦: 'yī zhuān yī wǎ',
};
const basePinyin = {};
for (const word of baseWords) {
  const entry = rawByWord.get(word);
  const pinyin = String(entry?.pinyin || manualPinyin[word] || '').trim().split(/\s+/).filter(Boolean);
  if (pinyin.length === 4) basePinyin[word] = pinyin;
}
const banner = `// Generated by scripts/data/build_idiom_data.mjs — do not edit by hand.\n// Sources: pwxcoo/chinese-xinhua (MIT), chinese-poetry/chinese-poetry (MIT), fxsjy/jieba (MIT, ranking only).\n// See docs/data-sources.md for attribution and download URLs.\n`;
fs.writeFileSync(
  OUT,
  `${banner}export const GENERATED_IDIOMS = ${JSON.stringify(idioms)};\n\nexport const GENERATED_POEMS = ${JSON.stringify(poems)};\n\nexport const BASE_PINYIN = ${JSON.stringify(basePinyin)};\n`,
);
console.log(`generated ${idioms.length} idioms, ${poems.length} poems, ${Object.keys(basePinyin).length} base pinyin -> ${path.relative(ROOT, OUT)}`);
