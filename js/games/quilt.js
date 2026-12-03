import { sound, buzz } from '../core.js';
import { quiltCreate, quiltCheck } from '../puzzles.js';

const FILL = ['#f7a09b', '#9cc0f2', '#f6d56b', '#8fdca4', '#f8bd84', '#f3a8cb', '#94d6d0', '#d8bfa4', '#c7b8f0', '#b9d98a', '#f2c4a8', '#a8d4e8', '#e8d48f', '#d9a8c7', '#9fd1b8'];
const EDGE = ['#d93a33', '#2f5fd0', '#c99700', '#12963a', '#d9731a', '#c94b85', '#147f78', '#8a5a3c', '#6f5bc9', '#5e8f22', '#c4683a', '#2f86ad', '#a68a1c', '#a0457e', '#2f8a63'];
const SHAPE_ICON = {
  square: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  wide: '<rect x="3" y="8" width="18" height="8" rx="2"/>',
  tall: '<rect x="8" y="3" width="8" height="18" rx="2"/>',
  any: '<path d="M4 9h7V4h9v11h-7v5H4Z"/>',
};
const SHAPE_NAME = { square: 'square', wide: 'wide rectangle', tall: 'tall rectangle', any: 'any shape' };
const PROBLEM = {
  empty: 'A patch needs a clue inside it',
  clues: 'A patch can only hold one clue',
  size: 'That patch is the wrong size',
  shape: 'That patch is the wrong shape',
};

export default {
  id: 'quilt',
  name: 'Quilt',
  skill: 'Spatial',
  field: 'f-paper',
  daily: true,
  short: 'Cut the grid into patches, one clue in each.',
  blurb: 'Divide the whole grid into rectangles. Each one holds exactly one clue and matches its shape and size.',
  howto: [
    'Drag from one corner to the opposite corner to draw a patch. Tap a patch to remove it.',
    'The icon on a clue gives the patch’s shape: square, wide, tall, or any. A number gives its size in cells.',
    'Patches cover the grid with no gaps and no overlaps. Every puzzle has one answer.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>Enter</kbd> to start and finish a patch, <kbd>Backspace</kbd> to remove',

  create(rand) { return quiltCreate(rand, 6); },

  mount(el, p, ctx) {
    const { n, clues, solution } = p;
    const clueAt = new Map(clues.map((c, k) => [c.cell, k]));
    const valid = (r) => r && [r.top, r.left, r.w, r.h].every(Number.isInteger) && r.top >= 0 && r.left >= 0 && r.w > 0 && r.h > 0 && r.top + r.h <= n && r.left + r.w <= n;
    let regions = Array.isArray(ctx.saved) ? ctx.saved.filter(valid) : [];
    const history = [];
    let drag = null;     // { a, b } anchor and current cell
    let focus = 0;
    let done = false;

    el.innerHTML = `
      <div class="pboard quilt" style="--n:${n}" role="grid" aria-label="Quilt board, ${n} by ${n}">
        <div class="qlayer" aria-hidden="true"></div>
        ${Array.from({ length: n * n }, (_, i) => {
          const k = clueAt.get(i);
          const c = clues[k];
          const label = c ? `, clue: ${SHAPE_NAME[c.shape]}${c.size ? `, ${c.size} cells` : ''}` : '';
          const inner = c ? `<span class="qclue"><svg viewBox="0 0 24 24" aria-hidden="true">${SHAPE_ICON[c.shape]}</svg>${c.size ? `<b>${c.size}</b>` : ''}</span>` : '';
          return `<div class="pcell qcell" data-i="${i}" role="gridcell" tabindex="${i === 0 ? 0 : -1}" aria-label="Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}${label}">${inner}</div>`;
        }).join('')}
      </div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const layer = el.querySelector('.qlayer');
    const els = [...board.querySelectorAll('.qcell')];
    const fb = el.querySelector('[data-fb]');

    const rectOf = (a, b) => {
      const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
      return { top: Math.min(ra, rb), left: Math.min(ca, cb), h: Math.abs(ra - rb) + 1, w: Math.abs(ca - cb) + 1 };
    };
    const contains = (r, i) => { const y = Math.floor(i / n), x = i % n; return y >= r.top && y < r.top + r.h && x >= r.left && x < r.left + r.w; };
    const overlaps = (a, b) => a.left < b.left + b.w && b.left < a.left + a.w && a.top < b.top + b.h && b.top < a.top + a.h;
    const clueIn = (r) => clues.findIndex((c) => contains(r, c.cell));
    const box = (r, cls, k) => `<div class="qpatch ${cls}" style="grid-area:${r.top + 1} / ${r.left + 1} / span ${r.h} / span ${r.w};${k >= 0 ? `--f:${FILL[k % FILL.length]};--e:${EDGE[k % EDGE.length]}` : ''}"></div>`;

    const render = () => {
      const { problems, solved } = quiltCheck(n, clues, regions);
      layer.innerHTML = regions.map((r, k) => box(r, problems[k] ? 'is-bad' : '', problems[k] === 'empty' || problems[k] === 'clues' ? -1 : clueIn(r))).join('')
        + (drag ? box(rectOf(drag.a, drag.b), 'is-draft', -1) : '');
      const covered = new Set(); regions.forEach((r) => els.forEach((_, i) => { if (contains(r, i)) covered.add(i); }));
      const firstProblem = problems.find(Boolean);
      fb.textContent = firstProblem ? PROBLEM[firstProblem] : `${covered.size} of ${n * n} cells covered`;
      fb.className = `feedback${firstProblem ? ' bad' : ''}`;
      if (!drag) ctx.save?.(regions.map((r) => ({ ...r })));
      if (!done && solved) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      }
    };

    const commit = (r) => {
      const kept = regions.filter((x) => !overlaps(x, r));
      history.push(regions);
      regions = [...kept, r];
      const { problems } = quiltCheck(n, clues, regions);
      if (problems[problems.length - 1]) { sound.bad(); buzz(25); } else sound.good();
      render();
    };
    const removeAt = (i) => {
      const k = regions.findIndex((r) => contains(r, i));
      if (k < 0) return false;
      history.push(regions);
      regions = regions.filter((_, j) => j !== k);
      sound.tick();
      render();
      return true;
    };

    const cellAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('.qcell'); return t && board.contains(t) ? +t.dataset.i : -1; };
    board.addEventListener('pointerdown', (e) => {
      if (done) return;
      const i = cellAt(e.clientX, e.clientY);
      if (i < 0) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      drag = { a: i, b: i, moved: false };
      render();
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const i = cellAt(e.clientX, e.clientY);
      if (i >= 0 && i !== drag.b) { drag.b = i; drag.moved = true; render(); }
    });
    board.addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null;
      // a tap on an existing patch removes it; any other tap or drag draws one
      if (!d.moved && removeAt(d.a)) return;
      commit(rectOf(d.a, d.b));
    });
    board.addEventListener('pointercancel', () => { drag = null; render(); });

    board.addEventListener('keydown', (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key];
      if (mv !== undefined) {
        e.preventDefault();
        const j = focus + mv;
        if (j < 0 || j >= n * n || (Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(focus / n))) return;
        focus = j;
        els.forEach((c, k) => { c.tabIndex = k === j ? 0 : -1; });
        els[j].focus();
        if (drag) { drag.b = j; render(); }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (drag) { const d = drag; drag = null; commit(rectOf(d.a, d.b)); }
        else { drag = { a: focus, b: focus }; render(); }
      } else if (e.key === 'Escape') { drag = null; render(); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); removeAt(focus); }
    });

    render();
    return {
      undo() { if (done) return; const prev = history.pop(); if (prev) { regions = prev; render(); } },
      clear() { if (done || !regions.length) return; history.push(regions); regions = []; render(); },
      hint() {
        if (done) return false;
        const { problems } = quiltCheck(n, clues, regions);
        const wrong = regions.findIndex((r, k) => problems[k] || !solution.some((s) => s.top === r.top && s.left === r.left && s.w === r.w && s.h === r.h));
        if (wrong >= 0) { history.push(regions); regions = regions.filter((_, j) => j !== wrong); render(); return true; }
        const missing = solution.find((s) => !regions.some((r) => r.top === s.top && r.left === s.left && r.w === s.w && r.h === s.h));
        if (!missing) return false;
        commit({ ...missing });
        return true;
      },
      destroy() {},
    };
  },
};
