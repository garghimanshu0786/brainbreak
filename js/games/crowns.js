import { sound, buzz } from '../core.js';
import { crownsCreate } from '../puzzles.js';

// Eight clearly different hues (red, orange, yellow, green, teal, blue, pink, stone) so no two regions look alike.
const TINTS = ['#f29a93', '#f7bd7f', '#f2da6b', '#9fd49a', '#86d0c8', '#a3c0f0', '#eba3cb', '#c9c2b4'];
const CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 18.5 2 8l5.5 4L12 4.5l4.5 7.5L22 8l-1.5 10.5Z" fill="currentColor"/><rect x="3.5" y="19.5" width="17" height="2" rx="1" fill="currentColor"/></svg>';

export default {
  id: 'crowns',
  name: 'Crowns',
  skill: 'Logic',
  field: 'f-paper',
  daily: true,
  short: 'One crown per row, column and colour.',
  blurb: 'Place one crown in every row, every column and every coloured region. No two crowns may touch, not even at a corner.',
  howto: [
    'Tap once to mark a cell with ×, twice for a crown, a third time to clear.',
    'Drag across cells to mark many with × at once.',
    'Every puzzle has exactly one answer. You never need to guess.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>Space</kbd> for ×, <kbd>Enter</kbd> for a crown',

  create(rand) { return crownsCreate(rand, 8); },

  mount(el, p, ctx) {
    const { n, region, solution } = p;
    // saved progress carries the board layout, so it is only restored onto the same board
    const sig = region.join('');
    const cells = ctx.saved?.sig === sig && ctx.saved.cells?.length === n * n ? ctx.saved.cells.slice() : new Array(n * n).fill(0); // 0 empty, 1 ×, 2 crown
    const history = [];
    let done = false;
    el.innerHTML = `<div class="pboard crowns" style="--n:${n}" role="grid" aria-label="Crowns board, ${n} by ${n}"></div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const fb = el.querySelector('[data-fb]');
    const same = (i, j) => j >= 0 && j < n * n && region[i] === region[j];
    board.innerHTML = cells.map((_, i) => {
      const r = Math.floor(i / n), c = i % n;
      const edge = [
        r > 0 && !same(i, i - n),
        c < n - 1 && !same(i, i + 1),
        r < n - 1 && !same(i, i + n),
        c > 0 && !same(i, i - 1),
      ];
      const width = edge.map((e) => (e ? 'var(--thick)' : 'var(--thin)')).join(' ');
      const colour = edge.map((e) => (e ? 'var(--ink)' : 'rgba(26,26,26,.16)')).join(' ');
      return `<button class="pcell" data-i="${i}" tabindex="${i === 0 ? 0 : -1}" style="background:${TINTS[region[i]]};border-width:${width};border-color:${colour}" aria-label="Row ${r + 1}, column ${c + 1}"></button>`;
    }).join('');
    const els = [...board.children];

    const conflicts = () => {
      const crowns = cells.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
      const bad = new Set();
      for (let a = 0; a < crowns.length; a++) for (let b = a + 1; b < crowns.length; b++) {
        const i = crowns[a], j = crowns[b];
        const ri = Math.floor(i / n), ci = i % n, rj = Math.floor(j / n), cj = j % n;
        if (ri === rj || ci === cj || region[i] === region[j] || (Math.abs(ri - rj) <= 1 && Math.abs(ci - cj) <= 1)) { bad.add(i); bad.add(j); }
      }
      return { crowns, bad };
    };

    const render = () => {
      const { crowns, bad } = conflicts();
      els.forEach((e, i) => {
        const v = cells[i];
        e.innerHTML = v === 2 ? CROWN : v === 1 ? '<span class="xmark">×</span>' : '';
        e.classList.toggle('is-bad', bad.has(i));
        e.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}${v === 2 ? ', crown' : v === 1 ? ', marked' : ''}`);
      });
      fb.textContent = bad.size ? 'Two crowns clash' : `${crowns.length} of ${n} crowns`;
      fb.className = `feedback${bad.size ? ' bad' : ''}`;
      ctx.save?.({ sig, cells: cells.slice() });
      if (!done && crowns.length === n && !bad.size) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      }
    };

    const set = (changes) => {
      if (done || !changes.length) return;
      history.push(changes.map(([i]) => [i, cells[i]]));
      changes.forEach(([i, v]) => { cells[i] = v; });
      render();
    };

    // pointer: tap cycles, drag marks ×
    let drag = null;
    const cellAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('.pcell'); return t && board.contains(t) ? +t.dataset.i : -1; };
    board.addEventListener('pointerdown', (e) => {
      const i = cellAt(e.clientX, e.clientY);
      if (i < 0 || done) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      drag = { start: i, moved: false, changes: [] };
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const i = cellAt(e.clientX, e.clientY);
      if (i < 0 || (i === drag.start && !drag.moved)) return;
      if (!drag.moved) { drag.moved = true; if (cells[drag.start] === 0) { drag.changes.push([drag.start, cells[drag.start]]); cells[drag.start] = 1; } }
      if (cells[i] === 0) { drag.changes.push([i, 0]); cells[i] = 1; }
      render();
    });
    const end = () => {
      if (!drag) return;
      if (!drag.moved) set([[drag.start, (cells[drag.start] + 1) % 3]]);
      else if (drag.changes.length) history.push(drag.changes);
      if (cells[drag.start] === 2 || !drag.moved) sound.tick();
      drag = null;
    };
    board.addEventListener('pointerup', end);
    board.addEventListener('pointercancel', end);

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
      } else if (e.key === ' ') { e.preventDefault(); set([[i, cells[i] === 1 ? 0 : 1]]); }
      else if (e.key === 'Enter') { e.preventDefault(); set([[i, cells[i] === 2 ? 0 : 2]]); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); set([[i, 0]]); }
    });

    render();
    return {
      undo() { if (done) return; const last = history.pop(); if (last) { last.reverse().forEach(([i, v]) => { cells[i] = v; }); render(); } },
      clear() { if (done) return; set(cells.map((v, i) => [i, 0]).filter(([i]) => cells[i] !== 0)); },
      hint() {
        if (done) return false;
        const wrong = cells.findIndex((v, i) => v === 2 && solution[Math.floor(i / n)] !== i % n);
        if (wrong >= 0) { set([[wrong, 0]]); flashCell(wrong); return true; }
        const rows = [...Array(n).keys()].filter((r) => cells[r * n + solution[r]] !== 2);
        if (!rows.length) return false;
        const r = rows[Math.floor(Math.random() * rows.length)];
        const i = r * n + solution[r];
        set([[i, 2]]);
        flashCell(i);
        buzz(15);
        return true;
      },
      destroy() {},
    };
    function flashCell(i) { els[i].classList.remove('is-hint'); void els[i].offsetWidth; els[i].classList.add('is-hint'); }
  },
};
