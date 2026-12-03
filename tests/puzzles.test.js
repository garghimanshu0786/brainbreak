import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../js/core.js';
import { crownsCreate, crownsSolve, crownsDeduce, halvesCreate, halvesSolve, halvesValidLine, threadCreate, threadValid } from '../js/puzzles.js';

const seeds = Array.from({ length: 25 }, (_, i) => `seed-${i}`);

test('crowns puzzles have exactly one solution, matching the stored one', () => {
  for (const s of seeds) {
    const p = crownsCreate(rng(s), 8);
    const { count, first } = crownsSolve(p.n, p.region, 2);
    assert.equal(count, 1);
    assert.deepEqual(first, p.solution);
    assert.equal(new Set(p.region).size, p.n);
  }
});

test('crowns puzzles never need a guess and have no oversized regions', () => {
  for (const s of seeds) {
    const p = crownsCreate(rng(s), 8);
    assert.ok(crownsDeduce(p.n, p.region));
    const sizes = new Array(p.n).fill(0); p.region.forEach((r) => sizes[r]++);
    assert.ok(Math.max(...sizes) <= 16);
  }
});

test('crowns generation is deterministic per seed', () => {
  assert.deepEqual(crownsCreate(rng('2026-12-02'), 8), crownsCreate(rng('2026-12-02'), 8));
});

test('halves puzzles have exactly one solution, and it is valid', () => {
  for (const s of seeds) {
    const p = halvesCreate(rng(s), 6);
    const { count, first } = halvesSolve(p.n, p.givens, p.edges, 2);
    assert.equal(count, 1);
    assert.deepEqual(first, p.solution);
    for (let r = 0; r < 6; r++) {
      const row = p.solution.slice(r * 6, r * 6 + 6);
      assert.ok(halvesValidLine(row));
      assert.equal(row.filter((v) => v === 1).length, 3);
    }
  }
});

test('thread solution path is valid and visits every cell', () => {
  for (const s of seeds) {
    const p = threadCreate(rng(s), 6, 10);
    assert.ok(threadValid(p.n, p.numbers, p.last, p.solution));
  }
});

test('thread rejects paths that skip numbers or cells', () => {
  const p = threadCreate(rng('x'), 6, 10);
  assert.equal(threadValid(p.n, p.numbers, p.last, p.solution.slice(0, -1)), false);
  assert.equal(threadValid(p.n, p.numbers, p.last, [...p.solution].reverse()), false);
});

import { meanderCreate, meanderValid } from '../js/puzzles.js';
import { WORDS } from '../js/words.js';

test('meander puzzles use every open tile exactly once with real words along adjacent cells', () => {
  for (const s of seeds) {
    for (const n of [6, 7]) {
      const p = meanderCreate(rng(s), WORDS, n);
      const open = p.letters.filter(Boolean).length;
      assert.equal(p.words.reduce((a, w) => a + w.word.length, 0), open);
      assert.equal(open + p.words.length - 1, n * n);
      for (const { word, path } of p.words) {
        assert.ok(WORDS[word.length].includes(word));
        assert.equal(path.map((c) => p.letters[c]).join(''), word);
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i];
          assert.ok(Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n)));
        }
      }
      assert.ok(meanderValid(p, p.words));
      assert.equal(new Set(p.words.map((w) => w.word)).size, p.words.length);
    }
  }
});

test('meander rejects an incomplete or misspelled set of words', () => {
  const p = meanderCreate(rng('m'), WORDS, 6);
  assert.equal(meanderValid(p, p.words.slice(1)), false);
  const bent = p.words.map((w, i) => (i ? w : { ...w, path: [...w.path].reverse() }));
  assert.equal(meanderValid(p, bent), false);
});

import { sixesCreate, sixesSolve, sixesValid, quiltCreate, quiltSolve, quiltCheck } from '../js/puzzles.js';

test('sixes puzzles have exactly one solution, and it is a valid 6×6 sudoku', () => {
  for (const s of seeds) {
    const p = sixesCreate(rng(s));
    const { count, first } = sixesSolve(p.givens);
    assert.equal(count, 1);
    assert.deepEqual(first, p.solution);
    assert.ok(sixesValid(p.solution));
    assert.ok(p.givens.filter(Boolean).length >= 12);
  }
});

test('quilt puzzles have one tiling, and the checker accepts it and rejects broken ones', () => {
  for (const s of seeds) {
    const p = quiltCreate(rng(s), 6);
    assert.equal(quiltSolve(6, p.clues).count, 1);
    assert.equal(quiltCheck(6, p.clues, p.solution).solved, true);
    assert.equal(quiltCheck(6, p.clues, p.solution.slice(1)).solved, false);
    assert.ok(p.clues.every((c) => c.size || c.shape !== 'any'));
  }
});
