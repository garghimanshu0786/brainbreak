import { sound, buzz, sleep, flash } from '../core.js';

const TRIALS = 12;
const sizeFor = (k) => (k <= 3 ? 3 : k <= 5 ? 4 : k <= 8 ? 5 : k <= 12 ? 6 : 7);

export default {
  id: 'afterimage',
  name: 'Afterimage',
  skill: 'Memory',
  field: 'f-coral',
  duration: 0,
  hudLabel: 'Round',
  short: 'Rebuild a pattern of tiles from memory.',
  blurb: 'A spatial span test. Tiles light up for a moment; put them back from memory.',
  howto: [
    'Watch which tiles light up.',
    'When they go dark, tap every tile that was lit.',
    'Get them all and the next pattern grows. Twelve rounds.',
  ],
  keys: 'Keyboard: arrow keys to move, <kbd>Space</kbd> to pick a tile',

  start(ctx) {
    const random = ctx.rand;
    let k = 3, trial = 0, score = 0, perfect = 0, maxK = 3, held = 0, alive = true;
    ctx.el.innerHTML = `
      <p class="eyebrow" data-q aria-live="polite">Watch</p>
      <div class="matrix" data-grid role="grid" aria-label="Memory grid"></div>
      <div class="feedback" data-fb aria-live="polite"></div>`;
    const grid = ctx.el.querySelector('[data-grid]');
    const q = ctx.el.querySelector('[data-q]');
    const fb = ctx.el.querySelector('[data-fb]');
    let state = null;

    const round = async () => {
      if (!alive) return;
      if (trial >= TRIALS) return ctx.end();
      trial++;
      ctx.right(`${trial}/${TRIALS}`);
      const n = sizeFor(k);
      const cells = random.shuffle([...Array(n * n).keys()]);
      const lit = new Set(cells.slice(0, k));
      state = { lit, found: new Set(), open: false, n, focus: 0 };
      grid.style.setProperty('--n', n);
      grid.innerHTML = [...Array(n * n)].map((_, i) => `<button class="tile" data-i="${i}" tabindex="${i === 0 ? 0 : -1}" aria-label="Tile ${Math.floor(i / n) + 1}, ${(i % n) + 1}"></button>`).join('');
      q.textContent = `Watch ${k} tiles`;
      fb.textContent = '';
      await sleep(450);
      if (!alive) return;
      lit.forEach((i) => grid.children[i].classList.add('is-lit'));
      await sleep(900 + 90 * k);
      if (!alive) return;
      lit.forEach((i) => grid.children[i].classList.remove('is-lit'));
      await sleep(150);
      q.textContent = `Find the ${k} tiles`;
      state.open = true;
    };

    const pick = async (i) => {
      if (!state?.open || state.found.has(i)) return;
      const tile = grid.children[i];
      if (state.lit.has(i)) {
        state.found.add(i);
        tile.classList.add('is-found');
        score += 5 * k;
        ctx.score(score);
        sound.tick();
        if (state.found.size === state.lit.size) {
          state.open = false;
          score += 20 * k;
          perfect++;
          held = Math.max(held, k);
          ctx.score(score);
          sound.good();
          flash(grid, true);
          fb.textContent = 'All found'; fb.className = 'feedback good';
          k++; maxK = Math.max(maxK, k);
          await sleep(700);
          round();
        }
      } else {
        state.open = false;
        tile.classList.add('is-miss');
        sound.bad(); buzz(50);
        flash(grid, false);
        state.lit.forEach((j) => { if (!state.found.has(j)) grid.children[j].classList.add('is-missed'); });
        fb.textContent = 'Here is where they were'; fb.className = 'feedback bad';
        k = Math.max(3, k - 1);
        await sleep(1300);
        round();
      }
    };

    grid.addEventListener('pointerdown', (e) => {
      const t = e.target.closest('.tile');
      if (t) { e.preventDefault(); pick(+t.dataset.i); }
    });
    grid.addEventListener('keydown', (e) => {
      if (!state) return;
      const { n } = state;
      const t = e.target.closest('.tile');
      if (!t) return;
      let i = +t.dataset.i;
      const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n };
      if (moves[e.key] !== undefined) {
        e.preventDefault();
        const j = i + moves[e.key];
        if (j >= 0 && j < n * n && !(Math.abs(moves[e.key]) === 1 && Math.floor(j / n) !== Math.floor(i / n))) i = j;
        [...grid.children].forEach((c, idx) => c.tabIndex = idx === i ? 0 : -1);
        grid.children[i].focus();
      } else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); pick(i); }
    });

    round();
    return {
      stop() {
        alive = false;
        return {
          score,
          extra: [
            { label: 'Perfect rounds', value: `${perfect} of ${TRIALS}` },
            { label: 'Most tiles held', value: held ? String(held) : '–' },
            { label: 'Largest grid', value: `${sizeFor(maxK)}×${sizeFor(maxK)}` },
          ],
        };
      },
    };
  },
};
