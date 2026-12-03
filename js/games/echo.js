import { flash } from '../core.js';
import { svgShape } from '../shapes.js';
import { scorer, yesNo } from './speed-kit.js';

const SET = ['circle', 'square', 'triangle', 'diamond', 'star', 'plus', 'hexagon', 'drop'];

export default {
  id: 'echo',
  name: 'Echo',
  skill: 'Speed',
  field: 'f-yellow',
  duration: 45,
  mult: true,
  short: 'Does this shape match the last one?',
  blurb: 'A 1-back test. Decide, as fast as you can, whether each shape matches the one right before it.',
  howto: [
    'Remember the first shape.',
    'A new shape replaces it. Same as the last one? Answer <b>Yes</b> or <b>No</b>.',
    'Four right in a row raises your bonus. A miss resets it.',
  ],
  keys: 'Keyboard: <kbd>←</kbd> No <kbd>→</kbd> Yes',

  start(ctx) {
    const random = ctx.rand;
    const s = scorer(ctx);
    ctx.el.innerHTML = `
      <p class="eyebrow" data-q>Remember this shape</p>
      <div class="qstage"><div class="qcard" data-card></div></div>
      <div class="feedback" data-fb aria-live="polite"></div>`;
    const stage = ctx.el.querySelector('.qstage');
    const q = ctx.el.querySelector('[data-q]');
    const fb = ctx.el.querySelector('[data-fb]');
    let prev = random.pick(SET);
    let cur = prev;
    let shownAt = 0;
    let ready = false;
    let timer;

    const show = (shape, first = false) => {
      const old = stage.querySelector('[data-card]');
      const card = document.createElement('div');
      card.className = 'qcard is-in';
      card.dataset.card = '';
      card.innerHTML = svgShape(shape);
      if (old && !first) { old.classList.add('is-out'); old.removeAttribute('data-card'); setTimeout(() => old.remove(), 260); }
      else if (old) old.remove();
      stage.append(card);
      shownAt = performance.now();
    };

    const next = () => {
      prev = cur;
      cur = random() < 0.5 ? prev : random.pick(SET.filter((x) => x !== prev));
      show(cur);
      ready = true;
    };

    show(cur, true);
    timer = setTimeout(() => { q.textContent = 'Does it match the previous shape?'; next(); }, 1100);

    const off = yesNo(ctx.el, (yes) => {
      if (!ready) return;
      const ok = yes === (cur === prev);
      const card = stage.querySelector('[data-card]');
      if (ok) { s.right(performance.now() - shownAt); fb.textContent = ''; }
      else { s.wrong(); fb.textContent = cur === prev ? 'It was the same' : 'It was different'; fb.className = 'feedback bad'; }
      if (ok) fb.className = 'feedback';
      flash(card, ok);
      next();
    });

    return { stop() { clearTimeout(timer); off(); return s.result(); } };
  },
};
