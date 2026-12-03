import { sound } from '../core.js';
import { threadCreate, threadValid } from '../puzzles.js';

export default {
  id: 'thread',
  name: 'Thread',
  skill: 'Planning',
  field: 'f-paper',
  daily: true,
  short: 'One line through every cell, in order.',
  blurb: 'Draw one unbroken line that passes through every cell of the grid, visiting the numbers in order.',
  howto: [
    'Start on <b>1</b> and drag to the next cell. Lines move up, down, left and right.',
    'Pass the numbers in order and end on the highest one.',
    'Drag back along your line to undo part of it. Fill every cell to finish.',
  ],
  keys: 'Keyboard: arrow keys extend or retract the line from its end',

  create(rand) { return threadCreate(rand, 6, 10); },

  mount(el, p, ctx) {
    const { n, numbers, last, solution } = p;
    const start = numbers.indexOf(1);
    let path = Array.isArray(ctx.saved) && ctx.saved[0] === start ? ctx.saved.slice() : [start];
    const history = [];
    let done = false;
    el.innerHTML = `<div class="pboard thread" style="--n:${n}" role="grid" aria-label="Thread board, ${n} by ${n}">
        <svg class="thread__line" viewBox="0 0 ${n} ${n}" preserveAspectRatio="none" aria-hidden="true"><polyline points="" /></svg>
      </div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const line = board.querySelector('polyline');
    const fb = el.querySelector('[data-fb]');
    board.insertAdjacentHTML('beforeend', numbers.map((v, i) =>
      `<div class="pcell" data-i="${i}" role="gridcell" aria-label="Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}${v ? `, number ${v}` : ''}">${v ? `<b class="dot">${v}</b>` : ''}</div>`).join(''));
    const els = [...board.querySelectorAll('.pcell')];
    board.tabIndex = 0;

    const adj = (a, b) => Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n));
    const nextNumber = () => { let k = 0; path.forEach((i) => { if (numbers[i]) k = Math.max(k, numbers[i]); }); return k + 1; };

    const render = () => {
      const inPath = new Set(path);
      els.forEach((e, i) => e.classList.toggle('is-on', inPath.has(i)));
      line.setAttribute('points', path.map((i) => `${(i % n) + 0.5},${Math.floor(i / n) + 0.5}`).join(' '));
      ctx.save?.(path.slice());
      const nx = nextNumber();
      fb.textContent = path.length === n * n ? '' : nx <= last ? `${path.length} of ${n * n} cells · next: ${nx}` : `${path.length} of ${n * n} cells`;
      fb.className = 'feedback';
      if (!done && threadValid(n, numbers, last, path)) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      } else if (path.length === n * n && !done) {
        fb.textContent = `Every cell is covered, but the line must end on ${last}`; fb.className = 'feedback bad';
      }
    };

    // Try to move the line's end onto cell i. Returns true if the path changed.
    const step = (i) => {
      if (done || i < 0) return false;
      const end = path[path.length - 1];
      if (i === end) return false;
      if (path.length > 1 && i === path[path.length - 2]) { path.pop(); return true; }
      const at = path.indexOf(i);
      if (at >= 0) { path = path.slice(0, at + 1); return true; }
      if (!adj(end, i)) return false;
      if (numbers[i] && numbers[i] !== nextNumber()) return false;
      if (numbers[end] === last) return false;
      path.push(i);
      return true;
    };

    let dragging = false;
    const cellAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('.pcell'); return t && board.contains(t) ? +t.dataset.i : -1; };
    board.addEventListener('pointerdown', (e) => {
      const i = cellAt(e.clientX, e.clientY);
      if (i < 0 || done) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      history.push(path.slice());
      dragging = true;
      if (path.includes(i)) { path = path.slice(0, path.indexOf(i) + 1); }
      else step(i);
      render();
    });
    board.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const i = cellAt(e.clientX, e.clientY);
      const end = path[path.length - 1];
      if (i < 0 || i === end) return;
      // fill gaps when the pointer skips a cell along a straight line
      const er = Math.floor(end / n), ec = end % n, r = Math.floor(i / n), c = i % n;
      if ((er === r || ec === c) && !adj(end, i)) {
        const sr = Math.sign(r - er), sc = Math.sign(c - ec);
        let cur = end;
        while (cur !== i) { const nxt = cur + sr * n + sc; if (!step(nxt)) break; cur = nxt; }
      } else if (step(i)) sound.tick();
      render();
    });
    const up = () => {
      if (!dragging) return;
      dragging = false;
      const prev = history[history.length - 1];
      if (prev && prev.join() === path.join()) history.pop();
    };
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', up);
    board.addEventListener('keydown', (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key];
      if (mv === undefined) return;
      e.preventDefault();
      const end = path[path.length - 1], j = end + mv;
      if (j < 0 || j >= n * n || (Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(end / n))) return;
      const before = path.slice();
      if (step(j)) { history.push(before); sound.tick(); render(); }
    });

    render();
    return {
      undo() { if (done) return; const prev = history.pop(); if (prev) { path = prev; render(); } },
      clear() { if (done) return; history.push(path.slice()); path = [start]; render(); },
      hint() {
        if (done) return false;
        let k = 0;
        while (k < path.length && path[k] === solution[k]) k++;
        history.push(path.slice());
        path = solution.slice(0, Math.min(solution.length, k + 1));
        const i = path[path.length - 1];
        els[i].classList.remove('is-hint'); void els[i].offsetWidth; els[i].classList.add('is-hint');
        render();
        return true;
      },
      destroy() {},
    };
  },
};
