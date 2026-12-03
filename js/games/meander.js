import { sound, buzz } from '../core.js';
import { meanderCreate, meanderValid } from '../puzzles.js';
import { WORDS } from '../words.js';

// Each found word is a snake: a soft fill with a stronger edge, from the site palette.
const TINT = ['#f7a09b', '#9cc0f2', '#f6d56b', '#8fdca4', '#f8bd84', '#f3a8cb', '#94d6d0', '#d8bfa4'];
const LINE = ['#d93a33', '#2f5fd0', '#c99700', '#12963a', '#d9731a', '#c94b85', '#147f78', '#8a5a3c'];

export default {
  id: 'meander',
  name: 'Meander',
  skill: 'Words',
  field: 'f-paper',
  daily: true,
  short: 'Find hidden words that wind through the grid.',
  blurb: 'Every letter belongs to one hidden word. Words bend through the grid, never diagonally, and together they use every tile.',
  howto: [
    'Drag from a letter through its neighbours, up, down, left or right, to spell a word. Release to try it.',
    'The rows below show how long each hidden word is. Every tile is used exactly once.',
    'Tap a found word to lift it off the board. A hint shows the next letter or moves a word that sits in the wrong tiles.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>Enter</kbd> to start and finish a word, <kbd>Esc</kbd> to cancel',

  create(rand) { return meanderCreate(rand, WORDS, 6); },

  mount(el, p, ctx) {
    const { n, letters, words } = p;
    const order = words.map((w, i) => i).sort((a, b) => words[a].word.length - words[b].word.length || a - b);
    const placed = Array.isArray(ctx.saved?.p) ? ctx.saved.p.filter((x) => words[x.wi]) : [];   // { wi, path, colour }
    const hints = Array.isArray(ctx.saved?.h) && ctx.saved.h.length === words.length ? ctx.saved.h.slice() : new Array(words.length).fill(0);
    const history = [];
    let trace = [];
    let done = false;
    let focus = letters.findIndex(Boolean);
    let fresh = -1;                // word index just found, animated once
    let shown = null;              // { text, good } kept on screen briefly after a try

    el.classList.add('mlayout');
    el.closest('.stage__inner')?.style.setProperty('max-width', '920px');
    el.innerHTML = `
      <div class="mword is-empty" data-cur aria-live="polite"></div>
      <div class="pboard meander" style="--n:${n}" role="grid" aria-label="Meander board, ${n} by ${n}">
        <svg class="thread__line mlines" viewBox="0 0 ${n} ${n}" preserveAspectRatio="none" aria-hidden="true"></svg>
      </div>
      <ol class="mlist" aria-label="Hidden words"></ol>
      <p class="feedback" data-fb aria-live="polite"></p>`;
    const board = el.querySelector('.pboard');
    const svg = el.querySelector('.mlines');
    const cur = el.querySelector('[data-cur]');
    const list = el.querySelector('.mlist');
    const fb = el.querySelector('[data-fb]');
    board.insertAdjacentHTML('beforeend', letters.map((ch, i) => ch
      ? `<div class="pcell mtile" data-i="${i}" role="gridcell" tabindex="${i === focus ? 0 : -1}" aria-label="${ch}" style="--d:${(i % n) + Math.floor(i / n)}"><span>${ch}</span></div>`
      : `<div class="pcell mwall" data-i="${i}" aria-hidden="true"><span></span></div>`).join(''));
    const els = [...board.querySelectorAll('.pcell')];

    const owner = () => { const m = new Map(); placed.forEach((pw, k) => pw.path.forEach((c) => m.set(c, k))); return m; };
    const adj = (a, b) => Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n));
    const pts = (path) => path.map((c) => `${(c % n) + 0.5},${Math.floor(c / n) + 0.5}`).join(' ');
    const nextColour = () => { const usedC = new Set(placed.map((pw) => pw.colour)); for (let k = 0; k < TINT.length; k++) if (!usedC.has(k)) return k; return placed.length % TINT.length; };

    const snake = (path, fill, edge, extra = '') => {
      const p2 = pts(path);
      return `<g class="${extra}"><polyline class="snake-edge" points="${p2}" style="stroke:${edge}"/>`
        + `<polyline class="snake-body" points="${p2}" style="stroke:${fill}"/>`
        + `<polyline class="snake-shine" points="${p2}"/></g>`;
    };

    const render = () => {
      const own = owner();
      const hinted = new Map();
      words.forEach((w, wi) => { if (!placed.some((pw) => pw.wi === wi)) w.path.slice(0, hints[wi]).forEach((c, k) => hinted.set(c, k + 1)); });
      els.forEach((e, i) => {
        if (!letters[i]) return;
        e.classList.toggle('is-found', own.has(i));
        e.classList.toggle('is-trace', trace.includes(i));
        e.classList.toggle('is-hinted', hinted.has(i));
        e.firstChild.dataset.hint = hinted.get(i) || '';
      });
      let art = placed.map((pw) => snake(pw.path, TINT[pw.colour], LINE[pw.colour], pw.wi === fresh ? 'is-new' : '')).join('');
      if (trace.length) {
        art += snake(trace, '#2b2b2b', '#111', 'is-trace');
        const head = trace[trace.length - 1];
        art += `<circle cx="${(head % n) + 0.5}" cy="${Math.floor(head / n) + 0.5}" r=".44" fill="none" stroke="#f2c21a" stroke-width=".07"/>`;
      }
      svg.innerHTML = art;

      const text = trace.length ? trace.map((c) => letters[c]).join('') : shown?.text || '';
      cur.className = `mword${text ? '' : ' is-empty'}${!trace.length && shown ? (shown.good ? ' is-good' : ' is-bad') : ''}`;
      cur.innerHTML = [...text].map((ch) => `<b>${ch}</b>`).join('');

      list.innerHTML = order.map((wi) => {
        const w = words[wi].word;
        const pw = placed.find((x) => x.wi === wi);
        const show = pw ? w : w.slice(0, hints[wi]);
        const style = pw ? `style="--wc:${TINT[pw.colour]};--wl:${LINE[pw.colour]}"` : '';
        return `<li class="mrow${pw ? ' is-found' : ''}${wi === fresh ? ' is-new' : ''}" ${style} aria-label="${pw ? `${w}, found` : `${w.length} letters`}">
          <span class="mrow__len">${w.length}</span>
          <span class="mrow__slots">${[...w].map((_, k) => `<span style="--k:${k}">${show[k] || ''}</span>`).join('')}</span>
          <svg class="mrow__tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
        </li>`;
      }).join('');
      fresh = -1;
      if (!trace.length) ctx.save?.({ p: placed.map(({ wi, path, colour }) => ({ wi, path, colour })), h: hints.slice() });
      if (!done && placed.length === words.length && meanderValid(p, placed.map((pw) => ({ path: pw.path })))) {
        done = true;
        board.classList.add('is-solved');
        fb.textContent = 'Solved'; fb.className = 'feedback good';
        ctx.solved();
      }
    };

    const say = (msg, good) => { fb.textContent = msg; fb.className = `feedback${good === true ? ' good' : good === false ? ' bad' : ''}`; };

    let shownTimer;
    const showTry = (text, good) => {
      shown = { text, good };
      clearTimeout(shownTimer);
      shownTimer = setTimeout(() => { shown = null; if (!trace.length) render(); }, 900);
    };

    const submit = () => {
      const path = trace;
      trace = [];
      if (path.length < 2) { render(); return; }
      const spelled = path.map((c) => letters[c]).join('');
      const wi = words.findIndex((w, k) => w.word === spelled && !placed.some((pw) => pw.wi === k));
      if (wi >= 0) {
        const entry = { wi, path, colour: nextColour() };
        placed.push(entry);
        history.push({ add: entry });
        fresh = wi;
        showTry(spelled, true);
        sound.good();
        say(`Found ${spelled}`, true);
      } else {
        showTry(spelled, false);
        sound.bad(); buzz(30);
        say(words.some((w) => w.word === spelled) ? `${spelled} is already on the board` : `${spelled} is not one of the hidden words`, false);
      }
      render();
    };

    const removeAt = (i) => {
      const k = owner().get(i);
      if (k === undefined) return false;
      const [entry] = placed.splice(k, 1);
      history.push({ remove: entry });
      sound.tick();
      say(`Lifted ${words[entry.wi].word}`);
      render();
      return true;
    };

    // extend or retract the traced line onto cell i
    const extend = (i) => {
      if (i < 0 || !letters[i] || owner().has(i)) return false;
      if (!trace.length) { trace = [i]; return true; }
      const end = trace[trace.length - 1];
      if (i === end) return false;
      if (trace.length > 1 && i === trace[trace.length - 2]) { trace.pop(); return true; }
      if (trace.includes(i) || !adj(end, i)) return false;
      trace.push(i);
      return true;
    };

    let drag = null;
    const cellAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest('.pcell'); return t && board.contains(t) ? +t.dataset.i : -1; };
    board.addEventListener('pointerdown', (e) => {
      if (done) return;
      const i = cellAt(e.clientX, e.clientY);
      if (i < 0 || !letters[i]) return;
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      drag = { start: i, onWord: owner().has(i) };
      if (!drag.onWord) { trace = []; shown = null; extend(i); render(); }
    });
    board.addEventListener('pointermove', (e) => {
      if (!drag || drag.onWord) return;
      const i = cellAt(e.clientX, e.clientY);
      if (i >= 0 && extend(i)) { sound.tick(); render(); }
    });
    const up = (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.onWord) { if (cellAt(e.clientX, e.clientY) === d.start) removeAt(d.start); return; }
      submit();
    };
    board.addEventListener('pointerup', up);
    board.addEventListener('pointercancel', () => { drag = null; trace = []; render(); });

    board.addEventListener('keydown', (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.key];
      if (mv !== undefined) {
        e.preventDefault();
        const j = focus + mv;
        if (j < 0 || j >= n * n || (Math.abs(mv) === 1 && Math.floor(j / n) !== Math.floor(focus / n))) return;
        if (trace.length) { if (extend(j)) { focus = j; sound.tick(); } }
        else focus = j;
        els.forEach((c, k) => { if (letters[k]) c.tabIndex = k === focus ? 0 : -1; });
        els[focus].focus();
        render();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (trace.length) submit();
        else if (owner().has(focus)) removeAt(focus);
        else if (letters[focus]) { extend(focus); render(); }
      } else if (e.key === 'Escape') { trace = []; render(); }
    });

    render();
    say(`Find ${words.length} hidden words. Every tile is used once.`);
    return {
      undo() {
        if (done) return;
        const last = history.pop();
        if (!last) return;
        if (last.add) placed.splice(placed.indexOf(last.add), 1);
        else if (last.remove) placed.push(last.remove);
        else if (last.clear) placed.push(...last.clear);
        render();
      },
      clear() {
        if (done || !placed.length) return;
        history.push({ clear: placed.splice(0) });
        trace = [];
        render();
      },
      hint() {
        if (done) return false;
        // a word spelled along the wrong tiles blocks the rest of the board
        const wrong = placed.find((pw) => pw.path.join() !== words[pw.wi].path.join());
        if (wrong) {
          placed.splice(placed.indexOf(wrong), 1);
          history.push({ remove: wrong });
          say(`${words[wrong.wi].word} was in the wrong tiles, so it was lifted`);
          render();
          return true;
        }
        const wi = order.find((k) => !placed.some((pw) => pw.wi === k));
        if (wi === undefined) return false;
        hints[wi]++;
        if (hints[wi] >= words[wi].word.length) {
          const entry = { wi, path: words[wi].path.slice(), colour: nextColour() };
          placed.push(entry);
          history.push({ add: entry });
          say(`Placed ${words[wi].word}`);
        } else say(hints[wi] === 1 ? 'First letter shown' : 'Next letter shown');
        render();
        return true;
      },
      destroy() {},
    };
  },
};
