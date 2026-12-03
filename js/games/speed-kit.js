import { sound, buzz } from '../core.js';

// Shared scoring for fast yes/no games: a bonus level rises every 4 correct in a row.
export function scorer(ctx, { base = 50, step = 4, max = 5 } = {}) {
  let score = 0, mult = 1, run = 0, correct = 0, total = 0, rtSum = 0, bestRun = 0, streak = 0;
  ctx.mult(0);
  return {
    right(rt) {
      correct++; total++; run++; streak++; rtSum += rt;
      bestRun = Math.max(bestRun, streak);
      score += base * mult;
      if (run >= step && mult < max) { mult++; run = 0; }
      ctx.score(score);
      ctx.mult(mult - 1);
      sound.good();
    },
    wrong() {
      total++; run = 0; streak = 0; mult = 1;
      ctx.mult(0);
      sound.bad();
      buzz(40);
    },
    get mult() { return mult; },
    result() {
      return {
        score,
        extra: [
          { label: 'Accuracy', value: total ? `${Math.round((correct / total) * 100)}%` : '–' },
          { label: 'Avg response', value: correct ? `${(rtSum / correct / 1000).toFixed(2)}s` : '–' },
          { label: 'Best streak', value: String(bestRun) },
        ],
      };
    },
  };
}

// Two-choice keyboard + buttons. Left = No, Right = Yes.
export function yesNo(el, onAnswer) {
  el.insertAdjacentHTML('beforeend', `
    <div class="answers">
      <button class="answer" data-a="no"><kbd aria-hidden="true">←</kbd> No</button>
      <button class="answer answer--yes" data-a="yes">Yes <kbd aria-hidden="true">→</kbd></button>
    </div>`);
  const btns = el.querySelectorAll('.answer');
  const press = (val) => {
    const b = el.querySelector(`[data-a="${val}"]`);
    b.classList.add('is-pressed');
    setTimeout(() => b.classList.remove('is-pressed'), 110);
    onAnswer(val === 'yes');
  };
  btns.forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b.dataset.a); }));
  btns.forEach((b) => b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(b.dataset.a); } }));
  const onKey = (e) => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); press('no'); }
    if (e.key === 'ArrowRight') { e.preventDefault(); press('yes'); }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
