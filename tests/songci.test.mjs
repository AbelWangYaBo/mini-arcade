import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGCI_POEMS } from '../src/logic/songci-data.js';
import { POEMS } from '../src/logic/idiom.js';
import { feihuaLinePool } from '../src/logic/feihua.js';

test('Song ci supplement is 26 unique all-5/7-char poems and is wired into quiz and feihua', () => {
  assert.equal(SONGCI_POEMS.length, 26);
  const signatures = new Set(SONGCI_POEMS.map((poem) => poem.lines.join('|')));
  assert.equal(signatures.size, 26);
  for (const poem of SONGCI_POEMS) {
    assert.ok(poem.title && poem.author);
    assert.ok(poem.lines.length >= 4);
    assert.ok(poem.lines.every((line) => [5, 7].includes([...line].length)));
    assert.ok(POEMS.some((item) => item.lines.join('|') === poem.lines.join('|')));
  }
  const bridge = feihuaLinePool('桥');
  assert.ok(bridge.some((item) => item.title === '卜算子' && item.author === '陆游'));
});
