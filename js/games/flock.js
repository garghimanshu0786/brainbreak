import { flash } from '../core.js';
import { scorer } from './speed-kit.js';
import { ui } from '../icons.js';

const DIRS = { up: 0, right: 90, down: 180, left: 270 };
const KEYS = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' };
const FORMS = {
  plus: [[0, -1], [-1, 0], [1, 0], [0, 1]],
  cross: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  row: [[-2, 0], [-1, 0], [1, 0], [2, 0]],
  column: [[0, -2], [0, -1], [0, 1], [0, 2]],
  vee: [[-2, -2], [-1, -1], [1, -1], [2, -2]],
};
const BIRD = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 36 33 20 25 4 33Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

export default {
  id: 'flock',
  name: 'Flock',
  skill: 'Attention',
  field: 'f-green',
  duration: 45,
  mult: true,
  short: 'Follow the centre bird, ignore the rest.',
  blurb: 'A flanker test. Five birds fly together; only the one in the middle matters.',
  howto: [
    'Find the bird in the centre of the flock.',
    'Press the arrow for the way <b>it</b> points, not the way the others point.',
    'Later flocks change shape and drift. Keep your eyes on the centre.',
  ],
  keys: 'Keyboard: <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> · or swipe on the sky',

  start(ctx) {
    const random = ctx.rand;
    const s = scorer(ctx);
    ctx.el.innerHTML = `
      <div class="sky" data-sky aria-label="Flock of birds" role="img"><div class="flock" data-flock></div></div>
      <div class="dpad" role="group" aria-label="Direction of the centre bird">
        ${Object.keys(DIRS).map((d) => `<button class="answer dpad__${d}" data-d="${d}" aria-label="${d}">${ui.arrow.replace('<svg', `<svg style="width:26px;height:26px;transform:rotate(${DIRS[d] - 90}deg)"`)}</button>`).join('')}
      </div>
      <div class="feedback" data-fb aria-live="polite"></div>`;
    const sky = ctx.el.querySelector('[data-sky]');
    const flock = ctx.el.querySelector('[data-flock]');
    const fb = ctx.el.querySelector('[data-fb]');
    let target = 'up', shownAt = 0, rounds = 0;

    const next = () => {
      rounds++;
      const lvl = s.mult;
      const formNames = lvl < 2 ? ['plus', 'row'] : Object.keys(FORMS);
      const form = FORMS[random.pick(formNames)];
      target = random.pick(Object.keys(DIRS));
      const congruent = random() < (rounds < 6 ? 0.6 : 0.35);
      const flank = congruent ? target : random.pick(Object.keys(DIRS).filter((d) => d !== target));
      const birds = [[0, 0, target], ...form.map(([x, y]) => [x, y, flank])];
      const spread = 54;
      const ox = (random() - 0.5) * 36 * Math.min(lvl, 3);
      const oy = (random() - 0.5) * 16 * Math.min(lvl, 3);
      flock.innerHTML = birds.map(([x, y, d], i) =>
        `<span class="bird${i === 0 ? ' bird--lead' : ''}" style="left:${x * spread}px;top:${y * spread}px;transform:translate(-50%,-50%) rotate(${DIRS[d]}deg)">${BIRD}</span>`).join('');
      flock.style.setProperty('--ox', `${ox}px`);
      flock.style.setProperty('--oy', `${oy}px`);
      flock.classList.toggle('drift', lvl >= 3);
      flock.classList.remove('arrive'); void flock.offsetWidth; flock.classList.add('arrive');
      shownAt = performance.now();
    };
    next();

    const answer = (d) => {
      const ok = d === target;
      if (ok) { s.right(performance.now() - shownAt); fb.textContent = ''; fb.className = 'feedback'; }
      else { s.wrong(); fb.textContent = `The centre bird pointed ${target}`; fb.className = 'feedback bad'; }
      flash(sky, ok);
      next();
    };

    const press = (d) => {
      const b = ctx.el.querySelector(`[data-d="${d}"]`);
      b.classList.add('is-pressed'); setTimeout(() => b.classList.remove('is-pressed'), 110);
      answer(d);
    };
    ctx.el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.d); }));
    const onKey = (e) => { if (KEYS[e.key] && !e.repeat) { e.preventDefault(); press(KEYS[e.key]); } };
    window.addEventListener('keydown', onKey);

    let sx = 0, sy = 0;
    const down = (e) => { sx = e.clientX; sy = e.clientY; };
    const up = (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
      press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    };
    sky.addEventListener('pointerdown', down);
    sky.addEventListener('pointerup', up);

    return { stop() { window.removeEventListener('keydown', onKey); return s.result(); } };
  },
};
