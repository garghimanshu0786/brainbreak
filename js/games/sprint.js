import { sound, buzz, flash } from '../core.js';

// Each level returns [text, answer]. Answers are always non-negative integers.
const makeLevels = (random) => { const r = (a, b) => a + random.int(b - a + 1); return [
  () => { const a = r(1, 9), b = r(1, 9); return [`${a} + ${b}`, a + b]; },
  () => { const a = r(11, 49), b = r(2, 9); return random() < 0.5 ? [`${a} + ${b}`, a + b] : [`${a} − ${b}`, a - b]; },
  () => { const a = r(2, 9), b = r(2, 9); return [`${a} × ${b}`, a * b]; },
  () => { const a = r(12, 89), b = r(11, Math.min(a, 59)); return random() < 0.5 ? [`${a} + ${b}`, a + b] : [`${a} − ${b}`, a - b]; },
  () => { const b = r(2, 9), q = r(2, 12); return [`${b * q} ÷ ${b}`, q]; },
  () => { const a = r(12, 39), b = r(3, 9); return [`${a} × ${b}`, a * b]; },
  () => { const a = r(3, 9), b = r(3, 12), c = r(5, 40); return [`${a} × ${b} + ${c}`, a * b + c]; },
  () => { const a = r(11, 25), b = r(11, 19); return [`${a} × ${b}`, a * b]; },
]; };
const LEVEL_COUNT = 8;

export default {
  id: 'sprint',
  name: 'Sprint',
  skill: 'Math',
  field: 'f-blue',
  duration: 60,
  hudLabel: 'Level',
  short: 'Sixty seconds of mental arithmetic.',
  blurb: 'Sixty seconds of mental arithmetic. No enter key: the next sum appears the moment your answer is right.',
  howto: [
    'Type the answer. A correct answer moves on by itself.',
    'Three right in a row moves you up a level. Harder sums score more.',
    'A wrong answer clears the box and drops you a level. Skip a sum if you are stuck.',
  ],
  keys: 'Keyboard: type digits, <kbd>Backspace</kbd> to erase, <kbd>Tab</kbd> to skip',

  start(ctx) {
    const random = ctx.rand;
    const LEVELS = makeLevels(random);
    let level = 1, run = 0, score = 0, correct = 0, mistakes = 0, skips = 0, topLevel = 1;
    let text = '', answer = 0, input = '';
    ctx.el.innerHTML = `
      <div class="sum" data-sum aria-live="polite"><span data-q></span><span class="sum__eq">=</span><span class="sum__in" data-in></span></div>
      <div class="keypad" role="group" aria-label="Number pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button class="key" data-k="${n}">${n}</button>`).join('')}
        <button class="key key--fn" data-k="back" aria-label="Erase"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12Z"/><path d="m11.5 9.5 5 5M16.5 9.5l-5 5"/></svg></button>
        <button class="key" data-k="0">0</button>
        <button class="key key--fn" data-k="skip">Skip</button>
      </div>`;
    const sum = ctx.el.querySelector('[data-sum]');
    const q = ctx.el.querySelector('[data-q]');
    const inEl = ctx.el.querySelector('[data-in]');

    const next = () => {
      let t, a;
      do { [t, a] = LEVELS[level - 1](); } while (t === text);
      text = t; answer = a; input = '';
      q.textContent = text; inEl.textContent = '';
      inEl.classList.add('empty');
      ctx.right(level);
    };

    const setLevel = (l) => { level = Math.max(1, Math.min(LEVELS.length, l)); topLevel = Math.max(topLevel, level); };

    const type = (k) => {
      if (k === 'back') { input = input.slice(0, -1); }
      else if (k === 'skip') { skips++; run = 0; setLevel(level - 1); sound.bad(); return next(); }
      else if (input.length < 5) { input += k; }
      inEl.textContent = input;
      inEl.classList.toggle('empty', !input);
      const ans = String(answer);
      if (input === ans) {
        correct++; run++;
        score += 10 * level;
        ctx.score(score);
        sound.good();
        flash(sum, true);
        if (run >= 3) { run = 0; setLevel(level + 1); }
        next();
      } else if (input.length >= ans.length) {
        mistakes++; run = 0;
        sound.bad(); buzz(40);
        flash(sum, false);
        setLevel(level - 1);
        setTimeout(next, 220);
        input = '';
      }
    };

    const press = (k) => {
      const b = ctx.el.querySelector(`[data-k="${k}"]`);
      if (b) { b.classList.add('is-pressed'); setTimeout(() => b.classList.remove('is-pressed'), 100); }
      type(k);
    };
    ctx.el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.k); }));
    const onKey = (e) => {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); press('back'); }
      else if (e.key === 'Tab') { e.preventDefault(); press('skip'); }
      else if (e.key === 'Enter') e.preventDefault();   // answers submit themselves; Enter must not skip the next sum
    };
    window.addEventListener('keydown', onKey);
    next();

    return {
      stop() {
        window.removeEventListener('keydown', onKey);
        return {
          score,
          extra: [
            { label: 'Solved', value: String(correct) },
            { label: 'Accuracy', value: correct + mistakes ? `${Math.round((correct / (correct + mistakes)) * 100)}%` : '–' },
            { label: 'Top level', value: `${topLevel} of ${LEVEL_COUNT}` },
          ],
        };
      },
    };
  },
};
