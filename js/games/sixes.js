import { sound } from '../core.js';
import { sixesCreate, sixesValid } from '../puzzles.js';

const N = 6;
const box = (i) => Math.floor(Math.floor(i / N) / 2) * 2 + Math.floor((i % N) / 3);
const peers = (i, j) => i !== j && (Math.floor(i / N) === Math.floor(j / N) || i % N === j % N || box(i) === box(j));

export default {
  id: 'sixes',
  name: 'Sixes',
  skill: 'Logic',
  field: 'f-paper',
  daily: true,
  short: 'A 6×6 sudoku: 1 to 6 in every row, column and box.',
  blurb: 'Fill the grid so every row, every column and every 2×3 box holds the numbers 1 to 6 exactly once.',
  howto: [
    'Tap a cell, then tap a number. Tap the same number again to clear it.',
    'A number that repeats in its row, column or box turns red.',
    'Every puzzle has exactly one answer. You never need to guess.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>1</kbd>–<kbd>6</kbd> to fill, <kbd>Backspace</kbd> to clear',

  create(rand) { return sixesCreate(rand); },

  mount(el, p, ctx) {
    const { givens, solution } = p;
    const cells = Array.isArray(ctx.saved) && ctx.saved.length === N * N ? ctx.saved.map((v, i) => givens[i] || v) : givens.slice();
    const history = [];
    let sel = givens.findIndex((v) => !v);
    let done = false;

    el.innerHTML = `
      <div class="pboard sixes" style="--n:${N}" role="grid" aria-label="Sixes board, 6 by 6">
        ${cells.map((_, i) => `<button class="pcell${givens[i] ? ' is-given' : ''}" data-i="${i}" tabindex="${i === sel ? 0 : -1}"></button>`).join('')}
      </div>
      <div class="numpad" role="group" aria-label="Numbers">
        ${[1, 2, 3, 4, 5, 6].map((v) => `<button class="key" data-v="${v}">${v}</button>`).join('')}
        <button class="key key--fn" data-v="0" aria-label="Clear cell"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12Z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/></svg></button>
      </div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const els = [...board.children];
    const fb = el.querySelector('[data-fb]');
    const keys = [...el.querySelectorAll('.numpad .key')];

    const render = () => {
      const bad = new Set();
      cells.forEach((v, i) => { if (v) cells.forEach((w, j) => { if (w === v && peers(i, j)) bad.add(i); }); });
      els.forEach((e, i) => {
        const v = cells[i];
        e.textContent = v || '';
        e.classList.toggle('is-sel', i === sel);
        e.classList.toggle('is-peer', sel >= 0 && peers(i, sel));
        e.classList.toggle('is-same', sel >= 0 && !!v && v === cells[sel] && i !== sel);
        e.classList.toggle('is-bad', bad.has(i));
        e.setAttribute('aria-label', `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}, ${v || 'empty'}${givens[i] ? ', given' : ''}`);
      });
      // a number used six times is complete; dim its key
      keys.forEach((k) => { const v = +k.dataset.v; if (v) k.classList.toggle('is-done', cells.filter((x) => x === v).length === N); });
      const filled = cells.filter(Boolean).length;
      fb.textContent = bad.size ? 'A number repeats in a row, column or box' : `${filled} of ${N * N} filled`;
      fb.className = `feedback${bad.size ? ' bad' : ''}`;
      ctx.save?.(cells.slice());
      if (!done && filled === N * N && sixesValid(cells)) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      }
    };

    const set = (v) => {
      if (done || sel < 0 || givens[sel]) return;
      const next = cells[sel] === v ? 0 : v;
      if (next === cells[sel]) return;
      history.push([sel, cells[sel]]);
      cells[sel] = next;
      sound.tick();
      render();
    };
    const select = (i) => {
      sel = i;
      els.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; });
      render();
    };

    board.addEventListener('click', (e) => { const t = e.target.closest('.pcell'); if (t) select(+t.dataset.i); });
    keys.forEach((k) => k.addEventListener('click', () => { set(+k.dataset.v); els[sel]?.focus({ preventScroll: true }); }));
    board.addEventListener('keydown', (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: N, ArrowUp: -N }[e.key];
      if (mv !== undefined) {
        e.preventDefault();
        const j = sel + mv;
        if (j < 0 || j >= N * N || (Math.abs(mv) === 1 && Math.floor(j / N) !== Math.floor(sel / N))) return;
        select(j); els[j].focus();
      } else if (/^[1-6]$/.test(e.key)) { e.preventDefault(); set(+e.key); }
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); set(0); }
    });

    render();
    return {
      undo() { if (done) return; const last = history.pop(); if (last) { cells[last[0]] = last[1]; render(); } },
      clear() {
        if (done) return;
        cells.forEach((v, i) => { if (!givens[i] && v) { history.push([i, v]); cells[i] = 0; } });
        render();
      },
      hint() {
        if (done) return false;
        const wrong = cells.map((v, i) => i).filter((i) => cells[i] && cells[i] !== solution[i]);
        const target = wrong[0] ?? (sel >= 0 && !cells[sel] ? sel : cells.findIndex((v) => !v));
        if (target < 0) return false;
        history.push([target, cells[target]]);
        cells[target] = solution[target];
        sel = target;
        render();
        els[target].classList.remove('is-hint'); void els[target].offsetWidth; els[target].classList.add('is-hint');
        return true;
      },
      destroy() {},
    };
  },
};
