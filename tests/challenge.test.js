import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode, decode, withEntry, ranked } from '../js/challenge.js';

test('a challenge survives the round trip through a link, including non-ASCII names', () => {
  const ch = { v: 1, g: 'sprint', s: 'abc123', e: [{ n: 'Aßha ✓', v: 640, t: [10, 30, 640], d: '2026-12-02' }] };
  assert.deepEqual(decode(encode(ch)), ch);
  assert.match(encode(ch), /^[A-Za-z0-9_-]+$/);
});

test('broken or hostile links decode to null instead of throwing', () => {
  assert.equal(decode('not-base64!!'), null);
  assert.equal(decode(encode({ g: 1 })), null);
});

test('timed boards keep each player once, at their best, highest first', () => {
  let ch = { g: 'echo', s: 'x', e: [{ n: 'Asha', v: 500 }] };
  ({ ch } = withEntry(ch, { n: 'Ravi', v: 700 }, false));
  ({ ch } = withEntry(ch, { n: 'ravi', v: 300 }, false));
  assert.deepEqual(ranked(ch, false).map((x) => [x.n, x.v]), [['Ravi', 700], ['Asha', 500]]);
});

test('puzzle boards rank the fastest time first and break ties on hints', () => {
  let ch = { g: 'crowns', s: 'x', e: [{ n: 'A', v: 90000, h: 1 }] };
  ({ ch } = withEntry(ch, { n: 'B', v: 90000, h: 0 }, true));
  ({ ch } = withEntry(ch, { n: 'C', v: 60000, h: 2 }, true));
  assert.deepEqual(ranked(ch, true).map((x) => x.n), ['C', 'B', 'A']);
});

test('only the top three keep their ghost timelines, so links stay short', () => {
  let ch = { g: 'echo', s: 'x', e: [] };
  for (let i = 0; i < 15; i++) ({ ch } = withEntry(ch, { n: `P${i}`, v: i * 10, t: [i] }, false));
  assert.equal(ch.e.length, 12);
  assert.equal(ch.e.filter((x) => x.t).length, 3);
});
