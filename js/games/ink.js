import { flash } from '../core.js';
import { scorer, yesNo } from './speed-kit.js';

const COLORS = [
  { word: 'RED', hex: '#d93a33' },
  { word: 'BLUE', hex: '#2f5fd0' },
  { word: 'GREEN', hex: '#12963a' },
  { word: 'YELLOW', hex: '#d4a106' },
  { word: 'BLACK', hex: '#1a1a1a' },
];

export default {
  id: 'ink',
  name: 'Ink',
  skill: 'Flexibility',
  field: 'f-ink',
  duration: 45,
  mult: true,
  short: 'Meaning or colour? Answer the right one.',
  blurb: 'A Stroop test. Read one word for its meaning and the other for its colour, and ignore everything else.',
  howto: [
    'Read the <b>meaning</b> of the left word.',
    'Look only at the <b>ink colour</b> of the right word.',
    'Do they match? Answer fast. Words start to wear misleading colours as you improve.',
  ],
  keys: 'Keyboard: <kbd>←</kbd> No <kbd>→</kbd> Yes',

  start(ctx) {
    const random = ctx.rand;
    const s = scorer(ctx);
    ctx.el.innerHTML = `
      <p class="eyebrow">Does the left <u>meaning</u> match the right <u>ink</u>?</p>
      <div class="ink-pair">
        <div class="ink-card"><span class="ink-label">Meaning</span><b data-l></b></div>
        <div class="ink-card"><span class="ink-label">Ink colour</span><b data-r></b></div>
      </div>
      <div class="feedback" data-fb aria-live="polite"></div>`;
    const L = ctx.el.querySelector('[data-l]');
    const R = ctx.el.querySelector('[data-r]');
    const pair = ctx.el.querySelector('.ink-pair');
    const fb = ctx.el.querySelector('[data-fb]');
    let answer = false, shownAt = 0, rounds = 0;

    const next = () => {
      rounds++;
      const meaning = random.pick(COLORS);
      answer = random() < 0.5;
      const ink = answer ? meaning : random.pick(COLORS.filter((c) => c !== meaning));
      const rightWord = random() < 0.6 ? random.pick(COLORS.filter((c) => c !== ink)) : ink;
      const leftInk = rounds > 8 && random() < 0.6 ? random.pick(COLORS) : COLORS[4];
      L.textContent = meaning.word; L.style.color = leftInk.hex;
      R.textContent = rightWord.word; R.style.color = ink.hex;
      pair.classList.remove('swap'); void pair.offsetWidth; pair.classList.add('swap');
      shownAt = performance.now();
    };
    next();

    const off = yesNo(ctx.el, (yes) => {
      const ok = yes === answer;
      if (ok) { s.right(performance.now() - shownAt); fb.textContent = ''; fb.className = 'feedback'; }
      else { s.wrong(); fb.textContent = answer ? 'They matched' : 'They did not match'; fb.className = 'feedback bad'; }
      flash(pair, ok);
      next();
    });

    return { stop() { off(); return s.result(); } };
  },
};
