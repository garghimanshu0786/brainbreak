import { sound } from '../core.js';
import { threadCreate, threadValid } from '../puzzles.js';

// A ball of yarn that unspools the thread. Drawn in cell units around (0,0); the face stays upright
// while the strands roll underneath it.
const YARN = `
  <defs><clipPath id="yarn-clip"><circle r=".31"/></clipPath></defs>
  <g class="yarn">
    <ellipse class="yarn__shadow" cx="0" cy=".3" rx=".22" ry=".05"/>
    <g class="yarn__hop">
      <circle class="yarn__body" r=".31"/>
      <g clip-path="url(#yarn-clip)"><g class="yarn__roll">
        <circle r=".31" fill="none"/>
        <path d="M-.34-.1Q0-.36.34-.1M-.36.06Q0-.2.36.06M-.32.2Q0-.02.32.2M-.12-.34Q-.3 0-.12.34"/>
      </g></g>
      <circle class="yarn__rim" r=".31"/>
      <ellipse class="yarn__shine" cx="-.13" cy="-.17" rx=".07" ry=".045" transform="rotate(-30 -.13 -.17)"/>
      <g class="yarn__face">
        <g class="yarn__eyes"><circle cx="-.1" cy="-.03" r=".075"/><circle cx=".1" cy="-.03" r=".075"/>
          <g class="yarn__look"><circle cx="-.1" cy="-.03" r=".04"/><circle cx=".1" cy="-.03" r=".04"/></g></g>
        <path class="yarn__happy" d="M-.16-.01Q-.1-.1-.04-.01M.04-.01Q.1-.1.16-.01"/>
        <circle class="yarn__cheek" cx="-.19" cy=".08" r=".045"/><circle class="yarn__cheek" cx=".19" cy=".08" r=".045"/>
        <path class="yarn__mouth" d="M-.045.09Q0 .14.045.09"/>
      </g>
      <g class="yarn__tag"><circle cx=".25" cy="-.25" r=".14"/><text x=".25" y="-.245"></text></g>
    </g>
  </g>`;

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
        <svg class="thread__heads" viewBox="0 0 ${n} ${n}" preserveAspectRatio="none" aria-hidden="true">${YARN}</svg>
      </div>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const line = board.querySelector('polyline');
    const head = board.querySelector('.yarn');
    const roll = head.querySelector('.yarn__roll');
    const look = head.querySelector('.yarn__look');
    const tag = head.querySelector('.yarn__tag');
    let headAt = -1, spin = 0;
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
      moveHead(path[path.length - 1]);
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

    // The yarn ball sits on the line's end: it rolls one cell at a time and looks where it is going.
    function moveHead(i) {
      if (i === headAt) return;
      // the ball covers the number it stands on, so it wears that number as a tag
      tag.classList.toggle('is-on', !!numbers[i]);
      tag.lastChild.textContent = numbers[i] || '';
      const d = headAt < 0 ? 0 : i - headAt;
      const oneStep = headAt >= 0 && adj(headAt, i);
      if (oneStep) {
        const dx = Math.abs(d) === 1 ? Math.sign(d) : 0, dy = Math.abs(d) === n ? Math.sign(d) : 0;
        spin += (dx || dy) * 90;
        roll.style.transform = `rotate(${spin}deg)`;
        look.style.transform = `translate(${dx * 0.035}px, ${dy * 0.035}px)`;
      }
      // jumps (hint, clear, resume) teleport instead of sliding across other cells
      head.classList.toggle('is-jump', !oneStep);
      head.style.transform = `translate(${(i % n) + 0.5}px, ${Math.floor(i / n) + 0.5}px)`;
      headAt = i;
    }

    // Try to move the line's end onto cell i. Returns true if the path changed.
    // Moving back onto the previous cell retraces; any other cell already on the line is blocked,
    // so a drag that slides across the line never wipes part of it.
    const step = (i) => {
      if (done || i < 0) return false;
      const end = path[path.length - 1];
      if (i === end) return false;
      if (path.length > 1 && i === path[path.length - 2]) { path.pop(); return true; }
      if (path.includes(i)) return false;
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
    // Arrow keys steer the line whenever the puzzle is on screen, not only after clicking the board.
    const onKey = (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key];
      if (mv === undefined || done || e.metaKey || e.ctrlKey || e.altKey || !board.isConnected) return;
      if (e.target.closest?.('input, textarea, select, dialog')) return;
      e.preventDefault();
      const end = path[path.length - 1], j = end + mv;
      if (j < 0 || j >= n * n || (Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(end / n))) return;
      const before = path.slice();
      if (step(j)) { history.push(before); sound.tick(); render(); }
    };
    window.addEventListener('keydown', onKey);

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
      destroy() { window.removeEventListener('keydown', onKey); },
    };
  },
};
