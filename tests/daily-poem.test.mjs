import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_POEMS, dailyPoemFor, poemSpeechText } from '../src/logic/daily-poem.js';

test('daily poem bank has 31 unique valid lines with title and author', () => {
  assert.equal(DAILY_POEMS.length, 31);
  assert.equal(new Set(DAILY_POEMS.map((item) => item.line)).size, 31);
  for (const item of DAILY_POEMS) {
    assert.ok([5, 7].includes([...item.line].length), item.line);
    assert.ok(item.title.length >= 2);
    assert.ok(item.author.length >= 2);
    assert.ok(Array.isArray(item.lines) && item.lines.length >= 2, item.title);
    assert.ok(item.lines.includes(item.line), item.title);
  }
});

test('daily poem selection is stable per date and rotates across dates', () => {
  const a = dailyPoemFor('2026-12-26');
  const b = dailyPoemFor('2026-12-26');
  assert.deepEqual(a, b);
  const dates = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'];
  const picked = dates.map((date) => dailyPoemFor(date).line);
  assert.ok(new Set(picked).size >= 5);
  assert.equal(dailyPoemFor('').line, dailyPoemFor('').line);
});

test('poem speech text reads title, author and all lines', () => {
  const poem = dailyPoemFor('2026-12-26');
  const text = poemSpeechText(poem);
  assert.ok(text.startsWith(`《${poem.title}》，${poem.author}。`));
  for (const line of poem.lines) assert.ok(text.includes(line));
});
