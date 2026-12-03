import { sound } from '../core.js';
import { halvesCreate } from '../puzzles.js';

const SYM = {
  1: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="#f08a24" stroke="#1a1a1a" stroke-width="1.6"/></svg>',
  2: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="#2f5fd0" stroke="#1a1a1a" stroke-width="1.6"/></svg>',
};
const NAME = { 0: 'empty', 1: 'circle', 2: 'square' };

export default {
  id: 'halves',
  name: 'Halves',
  skill: 'Logic',
  field: 'f-paper',
  daily: true,
  short: 'Balance circles and squares on every line.',
  blurb: 'Fill the grid with circles and squares so every row and column is split evenly between them.',
  howto: [
    'Each row and each column holds 3 circles and 3 squares.',
    'No more than 2 of the same symbol may sit next to each other in a line.',
    'Cells joined by <b>=</b> hold the same symbol. Cells joined by <b>×</b> hold different ones.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>Space</kbd> to cycle, <kbd>1</kbd> circle, <kbd>2</kbd> square',

  create(rand) { return halvesCreate(rand, 6); },

  mount(el, p, ctx) {
    const { n, givens, edges, solution } = p;
    const cells = Array.isArray(ctx.saved) && ctx.saved.length === n * n ? ctx.saved.map((v, i) => givens[i] || v) : givens.slice();
    const history = [];
    let done = false;
    el.innerHTML = `<div class="pboard halves" style="--n:${n}" role="grid" aria-label="Halves board, ${n} by ${n}"></div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const fb = el.querySelector('[data-fb]');
    board.innerHTML = cells.map((v, i) => `<button class="pcell${givens[i] ? ' is-given' : ''}" data-i="${i}" tabindex="${i === 0 ? 0 : -1}"></button>`).join('')
      + edges.map((e, k) => {
        const r = Math.floor(e.a / n), c = e.a % n, horiz = e.b === e.a + 1;
        const x = ((c + (horiz ? 1 : 0.5)) / n) * 100, y = ((r + (horiz ? 0.5 : 1)) / n) * 100;
        return `<span class="clue" data-k="${k}" style="left:${x}%;top:${y}%" aria-hidden="true">${e.same ? '=' : '×'}</span>`;
      }).join('');
    const els = [...board.querySelectorAll('.pcell')];
    const clueEls = [...board.querySelectorAll('.clue')];

    const errors = () => {
      const bad = new Set(), badClue = new Set();
      const line = (idx) => {
        const vals = idx.map((i) => cells[i]);
        for (const v of [1, 2]) if (vals.filter((x) => x === v).length > n / 2) idx.forEach((i) => { if (cells[i] === v) bad.add(i); });
        for (let k = 2; k < n; k++) if (vals[k] && vals[k] === vals[k - 1] && vals[k] === vals[k - 2]) { bad.add(idx[k]); bad.add(idx[k - 1]); bad.add(idx[k - 2]); }
      };
      for (let r = 0; r < n; r++) line([...Array(n)].map((_, c) => r * n + c));
      for (let c = 0; c < n; c++) line([...Array(n)].map((_, r) => r * n + c));
      edges.forEach((e, k) => {
        const a = cells[e.a], b = cells[e.b];
        if (a && b && (e.same ? a !== b : a === b)) { badClue.add(k); bad.add(e.a); bad.add(e.b); }
      });
      return { bad, badClue };
    };

    const render = () => {
      const { bad, badClue } = errors();
      els.forEach((e, i) => {
        e.innerHTML = cells[i] ? SYM[cells[i]] : '';
        e.classList.toggle('is-bad', bad.has(i));
        e.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${NAME[cells[i]]}${givens[i] ? ', fixed' : ''}`);
      });
      clueEls.forEach((c, k) => c.classList.toggle('is-bad', badClue.has(k)));
      const filled = cells.filter(Boolean).length;
      fb.textContent = bad.size ? 'Something breaks a rule' : `${filled} of ${n * n} filled`;
      fb.className = `feedback${bad.size ? ' bad' : ''}`;
      ctx.save?.(cells.slice());
      if (!done && filled === n * n && !bad.size) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      }
    };

    const set = (i, v) => {
      if (done || givens[i] || cells[i] === v) return;
      history.push([i, cells[i]]);
      cells[i] = v;
      sound.tick();
      render();
    };

    board.addEventListener('click', (e) => {
      const t = e.target.closest('.pcell'); if (!t) return;
      const i = +t.dataset.i;
      set(i, (cells[i] + 1) % 3);
    });
    board.addEventListener('contextmenu', (e) => {
      const t = e.target.closest('.pcell'); if (!t) return;
      e.preventDefault();
      const i = +t.dataset.i;
      set(i, (cells[i] + 2) % 3);
    });
    board.addEventListener('keydown', (e) => {
      const t = e.target.closest('.pcell'); if (!t) return;
      let i = +t.dataset.i;
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key];
      if (mv !== undefined) {
        e.preventDefault();
        const j = i + mv;
        if (j >= 0 && j < n * n && !(Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(i / n))) i = j;
        els.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; });
        els[i].focus();
      } else if (e.key === '1') set(i, 1);
      else if (e.key === '2') set(i, 2);
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') set(i, 0);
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
        const empty = cells.map((v, i) => i).filter((i) => !cells[i]);
        const pool = wrong.length ? wrong : empty;
        if (!pool.length) return false;
        const i = pool[Math.floor(Math.random() * pool.length)];
        set(i, solution[i]);
        els[i].classList.remove('is-hint'); void els[i].offsetWidth; els[i].classList.add('is-hint');
        return true;
      },
      destroy() {},
    };
  },
};
