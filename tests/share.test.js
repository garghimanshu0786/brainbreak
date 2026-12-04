import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceBars, boardText } from '../js/share.js';

test('pace is eight emoji squares scaled to the best stretch, and empty runs share no pace', () => {
  const p = paceBars([0, 10, 20, 30, 40, 50, 60, 70, 80, 200]);
  assert.equal([...p].length, 8);
  assert.ok(p.includes('🟩'));
  assert.equal(paceBars([0, 0, 0]), '');
});

test('a shared board shows the top five with medals and counts the rest', () => {
  const rows = Array.from({ length: 7 }, (_, i) => ({ n: `P${i}`, v: 100 - i }));
  const text = boardText({ id: 'echo', name: 'Echo' }, rows, (x) => String(x.v));
  assert.match(text, /🥇 P0 100\n🥈 P1 99\n🥉 P2 98\n4\. P3 97/);
  assert.match(text, /\+2 more/);
});
