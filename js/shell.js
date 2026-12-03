import { $, esc, store, sound, sleep, fmtTime, today, dayNumber, rng, toast, reducedMotion } from './core.js';
import { ui, art } from './icons.js';
import { ranked, withEntry, remember, askName, myName, shareLink, boardHTML, encode } from './challenge.js';

const newSeed = () => Math.random().toString(36).slice(2, 10);
const sameName = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();
// The strongest opponent who is not you, for the ghost and the verdict.
const rival = (ch, lowerWins) => (ch ? ranked(ch, lowerWins).find((x) => !sameName(x.n, myName())) : null);
const puzzleScore = (x) => `${fmtTime(x.v)}${x.h ? ` · ${x.h} hint${x.h > 1 ? 's' : ''}` : ''}`;

async function sendChallenge(ch, text) {
  const how = await shareLink(ch, text);
  toast(how === 'shared' ? 'Challenge shared' : 'Challenge link copied. Paste it in a chat.');
}

// Start a challenge before anyone has played: everyone, you included, gets the same round.
// Daily puzzles use today's puzzle so the challenge also counts as your daily solve.
export async function startChallenge(game) {
  const name = await askName();
  if (!name) return;
  const ch = { v: 1, g: game.id, s: game.daily ? `${game.id}:${today()}` : newSeed(), x: game.params?.() || undefined, e: [] };
  remember(ch, 'sent');
  await sendChallenge(ch, `${name} challenged you to Brainbreak ${game.name}${game.daily ? ` #${dayNumber()}` : ''}. Same round for everyone:`);
  location.hash = `#/vs/${encode(ch)}`;
}

// Puzzles in progress are saved by seed (board, elapsed time, hints) so leaving never loses work.
const progressOf = (seed) => store.d.progress?.[seed] || null;
function saveProgress(seed, data) {
  const all = (store.d.progress ||= {});
  all[seed] = { ...all[seed], ...data, at: Date.now() };
  const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
  keys.slice(30).forEach((k) => delete all[k]);
  store.save();
}
function clearProgress(seed) { if (store.d.progress) { delete store.d.progress[seed]; store.save(); } }
// Practice puzzles are numbered and never repeat: #1, #2, #3...
const practiceNo = (id) => store.d.practice?.[id] || 1;
const practiceSeed = (id, n = practiceNo(id)) => `${id}:practice:${n}`;

const inviteHTML = `<button class="btn btn--ghost btn--lg" data-invite>${ui.duel} Invite more players</button>`;

const headHTML = (game, sub) => `
  <div class="ghead">
    <a class="iconbtn" href="#/" aria-label="Back to all games">${ui.back}</a>
    <div class="ghead__title"><h1>${esc(game.name)}</h1><span>${esc(sub)}</span></div>
    <div class="ghead__right"></div>
  </div>`;

const introHTML = (game, extra = '') => `
  <div class="panel">
    <div class="panel__art ${game.field}">${art[game.id]}</div>
    <div>
      <p class="eyebrow">${esc(game.skill)}</p>
      <h2 style="margin-top:8px">${esc(game.name)}</h2>
    </div>
    <p class="lead">${esc(game.blurb)}</p>
    <ol class="howto">${game.howto.map((x) => `<li><span>${x}</span></li>`).join('')}</ol>
    ${game.keys ? `<p class="keys">${game.keys}</p>` : ''}
    ${extra}
  </div>`;

// ---------------- timed games ----------------
export function runTimed(game, root, { workout = null, challenge = null } = {}) {
  let alive = true;
  let session = null;
  let ch = challenge;
  let round = null;          // { seed, params } of the round being played
  let last = null;           // the finished round, kept for "Challenge a friend"
  const sub = ch ? 'Challenge' : workout ? `Workout · game ${workout.index + 1} of ${workout.total}` : game.skill;
  root.innerHTML = `<section class="game wrap" aria-labelledby="gtitle">${headHTML(game, sub)}<div class="stage"><div class="stage__inner"></div></div></section>`;
  $('.ghead__title h1', root).id = 'gtitle';
  const inner = $('.stage__inner', root);

  function intro() {
    if (ch) return challengeIntro();
    const best = store.d.best[game.id];
    inner.innerHTML = introHTML(game, `
      <div class="panel__actions">
        <button class="btn btn--lg" data-start>${ui.play} Start game</button>
        <button class="btn btn--ghost btn--lg" data-duel>${ui.duel} Challenge a friend</button>
      </div>
      ${best != null ? `<p class="gcard__best">Your best: ${best.toLocaleString()}</p>` : ''}`);
    const btn = $('[data-start]', inner);
    btn.addEventListener('click', countdown);
    $('[data-duel]', inner).addEventListener('click', () => startChallenge(game));
    btn.focus({ preventScroll: true });
  }

  function challengeIntro() {
    const top = ranked(ch, false)[0];
    inner.innerHTML = `
      <div class="panel">
        <div class="panel__art ${game.field}">${art[game.id]}</div>
        <div><p class="eyebrow">Challenge · ${esc(game.name)}</p>
          <h2 style="margin-top:8px">${top ? `${esc(top.n)} scored ${top.v.toLocaleString()}` : 'No scores yet'}</h2></div>
        <p class="lead">${top ? `You get exactly the same round. While you play, ${esc(top.n)}'s run races you live.` : 'Everyone with this link gets exactly the same round. Play first to set the score to beat.'}</p>
        ${ch.e.length ? boardHTML(ch, { lowerWins: false, fmt: (x) => x.v.toLocaleString(), me: myName() }) : ''}
        <details class="rules"><summary>How to play ${esc(game.name)}</summary><ol class="howto">${game.howto.map((x) => `<li><span>${x}</span></li>`).join('')}</ol>${game.keys ? `<p class="keys">${game.keys}</p>` : ''}</details>
        <div class="panel__actions"><button class="btn btn--lg" data-start>${ui.play} Play this round</button>${inviteHTML}</div>
      </div>`;
    const btn = $('[data-start]', inner);
    btn.addEventListener('click', async () => { if (await askName()) countdown(); });
    $('[data-invite]', inner).addEventListener('click', () => sendChallenge(ch, `Join my Brainbreak ${game.name} challenge. Same round for everyone:`));
    btn.focus({ preventScroll: true });
  }

  async function countdown() {
    round = ch ? { seed: ch.s, params: ch.x || null } : { seed: newSeed(), params: game.params?.() || null };
    const steps = reducedMotion() ? ['Go'] : ['3', '2', '1'];
    for (const n of steps) {
      if (!alive) return;
      inner.innerHTML = `<div class="countdown" aria-live="assertive">${n}</div>`;
      sound.tick();
      await sleep(reducedMotion() ? 300 : 600);
    }
    if (alive) play();
  }

  function play() {
    const ghost = rival(ch, false);
    inner.innerHTML = `
      <div class="hud" style="width:100%">
        <div class="hud__stat"><span class="hud__label">Score</span><span class="hud__value" data-score aria-live="off">0</span></div>
        ${game.duration ? '<div class="hud__timer" role="timer" aria-label="Time left"><i></i></div>' : '<div style="flex:1"></div>'}
        <div class="hud__stat" style="align-items:flex-end">
          <span class="hud__label" data-rlabel>${game.mult ? 'Bonus' : esc(game.hudLabel || 'Level')}</span>
          ${game.mult ? '<span class="mult" data-mult aria-label="Bonus level">' + '<i></i>'.repeat(4) + '</span>' : '<span class="hud__value" data-right>1</span>'}
        </div>
      </div>
      ${ghost ? `<div class="race" aria-label="Race against ${esc(ghost.n)}">
        <div class="race__row is-you"><span>You</span><i><b data-you-bar></b></i><strong data-you>0</strong></div>
        <div class="race__row"><span>${esc(ghost.n)}</span><i><b data-ghost-bar></b></i><strong data-ghost>0</strong></div>
      </div>` : ''}
      <div class="play" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:20px"></div>`;
    const scoreEl = $('[data-score]', inner);
    const bar = $('.hud__timer > i', inner);
    let finished = false;
    const started = performance.now();
    const total = (game.duration || 0) * 1000;

    let cur = 0;
    const timeline = [];
    const ghostEls = ghost && { you: $('[data-you]', inner), youBar: $('[data-you-bar]', inner), them: $('[data-ghost]', inner), themBar: $('[data-ghost-bar]', inner) };
    const ghostAt = (sec) => (ghost.t?.length ? ghost.t[Math.min(sec, ghost.t.length) - 1] ?? 0 : Math.round(ghost.v * Math.min(1, sec / (game.duration || 60))));
    const ctx = {
      el: $('.play', inner),
      rand: rng(round.seed),
      seed: round.seed,
      params: round.params,
      score(n) { cur = n; scoreEl.textContent = n.toLocaleString(); },
      mult(level) { [...inner.querySelectorAll('[data-mult] i')].forEach((el, i) => el.classList.toggle('on', i < level)); },
      right(v) { const el = $('[data-right]', inner); if (el) el.textContent = v; },
      end: () => finish(),
      get timeLeft() { return total ? Math.max(0, total - (performance.now() - started)) : Infinity; },
    };
    session = game.start(ctx);

    let raf;
    const tick = () => {
      if (!alive || finished) return;
      const sec = Math.floor((performance.now() - started) / 1000);
      while (timeline.length < sec) timeline.push(cur);
      if (ghostEls) {
        const them = sec ? ghostAt(sec) : 0;
        const top = Math.max(ghost.v, cur, 1);
        ghostEls.you.textContent = cur.toLocaleString();
        ghostEls.them.textContent = them.toLocaleString();
        ghostEls.youBar.style.transform = `scaleX(${cur / top})`;
        ghostEls.themBar.style.transform = `scaleX(${them / top})`;
      }
      if (total) {
        const left = Math.max(0, 1 - (performance.now() - started) / total);
        bar.style.transform = `scaleX(${left})`;
        bar.style.background = left < 0.15 ? 'var(--coral)' : '';
        if (left <= 0) return finish();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    function finish() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      const result = session.stop();
      session = null;
      timeline.push(result.score);
      last = { ...round, score: result.score, timeline };
      results(result);
    }
  }

  function results(r) {
    const rec = store.recordScore(game.id, r.score);
    if (workout) store.markWorkout(game.id);
    sound.win();
    const best = store.d.best[game.id];
    const next = workout && workout.index + 1 < workout.total ? `#/workout/${workout.index + 1}` : null;
    const statsHTML = `<div class="stats">${(r.extra || []).slice(0, 3).map((x) => `<div class="stat"><b>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join('')}</div>`;

    if (ch) {
      const name = myName();
      const before = rival(ch, false);
      ({ ch } = withEntry(ch, { n: name, v: r.score, t: last.timeline, d: today() }, false));
      remember(ch, 'received');
      const diff = before ? r.score - before.v : 0;
      const verdict = !before ? 'You set the score to beat' : diff > 0 ? `You beat ${esc(before.n)} by ${diff.toLocaleString()}` : diff < 0 ? `${esc(before.n)} wins by ${(-diff).toLocaleString()}` : `Dead heat with ${esc(before.n)}`;
      inner.innerHTML = `
        <div class="panel" aria-live="polite">
          <p class="eyebrow">Challenge · ${esc(game.name)}</p>
          <h2>${verdict}</h2>
          <div class="score-big">${r.score.toLocaleString()}</div>
          ${statsHTML}
          ${boardHTML(ch, { lowerWins: false, fmt: (x) => x.v.toLocaleString(), me: name })}
          <div class="panel__actions">
            <button class="btn btn--lg" data-send>${ui.share} Send the board back</button>
            <button class="btn btn--ghost btn--lg" data-again>${ui.refresh} Rematch</button>
            <a class="btn btn--ghost btn--lg" href="#/">All games</a>
          </div>
        </div>`;
      $('[data-send]', inner).addEventListener('click', () => sendChallenge(ch, `${name} scored ${r.score.toLocaleString()} in Brainbreak ${game.name}. Your turn:`));
      $('[data-again]', inner).addEventListener('click', countdown);
      $('[data-send]', inner).focus({ preventScroll: true });
      return;
    }

    inner.innerHTML = `
      <div class="panel" aria-live="polite">
        <p class="eyebrow">${esc(game.name)} · ${esc(game.skill)}</p>
        <div class="score-big">${r.score.toLocaleString()}</div>
        ${rec.isBest ? `<span class="badge-best">${ui.trophy.replace('<svg', '<svg width="16" height="16"')} New best, up from ${rec.prev.toLocaleString()}</span>`
          : `<p class="lead">${rec.first ? 'Your first score. Play again to beat it.' : `Your best is ${best.toLocaleString()}.`}</p>`}
        ${statsHTML}
        <div class="panel__actions">
          ${next ? `<a class="btn btn--lg" href="${next}">Next game ${ui.arrow}</a>` : ''}
          ${workout && !next ? `<a class="btn btn--lg" href="#/">Finish workout ${ui.check}</a>` : ''}
          <button class="btn ${workout ? 'btn--ghost' : 'btn--lg'}" data-again>${ui.refresh} Play again</button>
          <button class="btn btn--ghost ${workout ? '' : 'btn--lg'}" data-challenge>${ui.duel} Challenge a friend</button>
        </div>
      </div>`;
    $('[data-again]', inner).addEventListener('click', countdown);
    $('[data-challenge]', inner).addEventListener('click', async () => {
      const name = await askName();
      if (!name) return;
      const fresh = { v: 1, g: game.id, s: last.seed, x: last.params || undefined, e: [{ n: name, v: last.score, t: last.timeline, d: today() }] };
      remember(fresh, 'sent');
      sendChallenge(fresh, `${name} scored ${last.score.toLocaleString()} in Brainbreak ${game.name}. Same round, can you beat it?`);
    });
    ($('.panel__actions .btn', inner)).focus({ preventScroll: true });
  }

  intro();
  return () => { alive = false; if (session) session.stop(); };
}

// ---------------- daily puzzles ----------------
export function runPuzzle(game, root, { practice = false, challenge = null } = {}) {
  let alive = true;
  let ctrl = null;
  let clockTimer = null;
  let ch = challenge;
  let seed = null;
  let stopClock = null;      // saves elapsed time when the player leaves mid-puzzle
  const date = today();
  const num = dayNumber(date);
  const dailySeed = `${game.id}:${date}`;
  root.innerHTML = `<section class="game wrap" aria-labelledby="gtitle">${headHTML(game, ch ? 'Challenge' : practice ? `Practice #${practiceNo(game.id)}` : `Daily puzzle #${num}`)}<div class="stage"><div class="stage__inner"></div></div></section>`;
  $('.ghead__title h1', root).id = 'gtitle';
  const inner = $('.stage__inner', root);
  const setSub = (text) => { $('.ghead__title span', root).textContent = text; };
  const label = (sd) => (sd === dailySeed ? `Daily puzzle #${num}` : `Practice #${sd.split(':').pop()}`);

  function intro() {
    if (ch) return challengeIntro();
    const done = !practice && store.puzzle(game.id, date);
    const pSeed = practiceSeed(game.id), pNo = practiceNo(game.id);
    const practiceBtn = `<button class="btn btn--lg" data-practice-go>${ui.play} ${progressOf(pSeed) ? 'Continue' : 'Play'} practice #${pNo}</button>`;
    let actions;
    if (practice) actions = practiceBtn;
    else if (done) actions = `${practiceBtn}<button class="btn btn--ghost btn--lg" data-start>Replay today’s puzzle</button>`;
    else actions = `<button class="btn btn--lg" data-start>${ui.play} ${progressOf(dailySeed) ? 'Continue' : 'Start'} puzzle #${num}</button>`;
    inner.innerHTML = introHTML(game, `
      ${done ? `<p class="lead"><b style="color:var(--ink)">Solved today in ${fmtTime(done.time)}.</b> A new daily puzzle arrives tomorrow. Practice puzzles are unlimited.</p>` : ''}
      <div class="panel__actions">
        ${actions}
        ${practice ? '' : `<button class="btn btn--ghost btn--lg" data-duel>${ui.duel} Challenge a friend</button>`}
      </div>`);
    $('[data-start]', inner)?.addEventListener('click', () => play(dailySeed));
    $('[data-practice-go]', inner)?.addEventListener('click', () => play(practiceSeed(game.id)));
    $('[data-duel]', inner)?.addEventListener('click', () => startChallenge(game));
    ($('.panel__actions .btn', inner)).focus({ preventScroll: true });
  }

  function challengeIntro() {
    const top = ranked(ch, true)[0];
    inner.innerHTML = `
      <div class="panel">
        <div class="panel__art ${game.field}">${art[game.id]}</div>
        <div><p class="eyebrow">Challenge · ${esc(game.name)}</p>
          <h2 style="margin-top:8px">${top ? `${esc(top.n)} solved it in ${fmtTime(top.v)}` : 'No times yet'}</h2></div>
        <p class="lead">${top ? 'Same puzzle, same tiles. Their time sits next to your clock while you play.' : 'Everyone with this link gets the same puzzle. Solve it first to set the time to beat.'}</p>
        ${ch.e.length ? boardHTML(ch, { lowerWins: true, fmt: puzzleScore, me: myName() }) : ''}
        <details class="rules"><summary>How to play ${esc(game.name)}</summary><ol class="howto">${game.howto.map((x) => `<li><span>${x}</span></li>`).join('')}</ol></details>
        <div class="panel__actions"><button class="btn btn--lg" data-start>${ui.play} Start the puzzle</button>${inviteHTML}</div>
      </div>`;
    const b = $('[data-start]', inner);
    if (progressOf(ch.s)) b.lastChild.textContent = ' Continue the puzzle';
    b.addEventListener('click', async () => { if (await askName()) play(ch.s); });
    $('[data-invite]', inner).addEventListener('click', () => sendChallenge(ch, `Join my Brainbreak ${game.name} challenge. Same puzzle for everyone:`));
    b.focus({ preventScroll: true });
  }

  function play(playSeed) {
    seed = playSeed;
    if (!ch) setSub(label(seed));
    const puzzle = game.create(rng(seed));
    const ghost = rival(ch, true);
    const saved = progressOf(seed);
    let hints = saved?.h || 0;
    const started = performance.now() - (saved?.t || 0);
    stopClock = () => saveProgress(seed, { t: performance.now() - started, h: hints });
    inner.innerHTML = `
      <div class="hud" style="width:100%;justify-content:space-between">
        <div class="hud__stat"><span class="hud__label">Time</span><span class="clock" data-clock>0:00</span>${ghost ? `<span class="ghost-time" data-ghost-time>${esc(ghost.n)} ${fmtTime(ghost.v)}</span>` : ''}</div>
        <div class="toolbar">
          <button class="btn btn--ghost btn--sm" data-undo>${ui.undo} Undo</button>
          <button class="btn btn--ghost btn--sm" data-hint>${ui.hint} Hint</button>
          <button class="btn btn--ghost btn--sm" data-clear>${ui.clear} Clear</button>
        </div>
      </div>
      <div class="board-wrap" style="width:100%;display:flex;flex-direction:column;align-items:center;gap:16px"></div>`;
    const clock = $('[data-clock]', inner);
    const ghostTime = $('[data-ghost-time]', inner);
    clock.textContent = fmtTime(performance.now() - started);
    clockTimer = setInterval(() => {
      const t = performance.now() - started;
      clock.textContent = fmtTime(t);
      if (ghostTime && t > ghost.v && !ghostTime.classList.contains('is-past')) { ghostTime.classList.add('is-past'); ghostTime.textContent = `${ghost.n} finished in ${fmtTime(ghost.v)}`; }
    }, 250);

    ctrl = game.mount($('.board-wrap', inner), puzzle, {
      saved: saved?.s,
      save(state) { saveProgress(seed, { s: state, t: performance.now() - started, h: hints }); },
      solved() {
        clearInterval(clockTimer);
        stopClock = null;
        clearProgress(seed);
        const time = performance.now() - started;
        sound.win();
        setTimeout(() => alive && win(time, hints), reducedMotion() ? 50 : 650);
      },
    });
    $('[data-undo]', inner).addEventListener('click', () => ctrl.undo());
    $('[data-clear]', inner).addEventListener('click', () => ctrl.clear());
    $('[data-hint]', inner).addEventListener('click', () => { if (ctrl.hint()) { hints++; saveProgress(seed, { h: hints }); } });
  }

  function win(time, hints) {
    ctrl?.destroy?.();
    ctrl = null;
    const isDaily = seed === dailySeed;
    if (isDaily) store.recordPuzzle(game.id, date, time, hints);
    else { store.markDay(); store.save(); }
    if (seed === practiceSeed(game.id)) { (store.d.practice ||= {})[game.id] = practiceNo(game.id) + 1; store.save(); }
    const hintLine = hints ? `Solved with ${hints} hint${hints > 1 ? 's' : ''}.` : 'Solved without hints.';

    if (ch) {
      const name = myName();
      const before = rival(ch, true);
      ({ ch } = withEntry(ch, { n: name, v: Math.round(time), h: hints, d: today() }, true));
      remember(ch, 'received');
      const diff = before ? before.v - time : 0;
      const verdict = !before ? 'You set the time to beat' : diff > 0 ? `You beat ${esc(before.n)} by ${fmtTime(diff)}` : `${esc(before.n)} was faster by ${fmtTime(-diff)}`;
      inner.innerHTML = `
        <div class="panel" aria-live="polite">
          <p class="eyebrow">Challenge · ${esc(game.name)}</p>
          <h2>${verdict}</h2>
          <div class="score-big">${fmtTime(time)}</div>
          <p class="lead">${hintLine}</p>
          ${boardHTML(ch, { lowerWins: true, fmt: puzzleScore, me: name })}
          <div class="panel__actions">
            <button class="btn btn--lg" data-send>${ui.share} Send the board back</button>
            <a class="btn btn--ghost btn--lg" href="#/">All games</a>
          </div>
        </div>`;
      $('[data-send]', inner).addEventListener('click', () => sendChallenge(ch, `${name} solved Brainbreak ${game.name} in ${fmtTime(time)}. Your turn:`));
      $('[data-send]', inner).focus({ preventScroll: true });
      return;
    }

    const shareText = `Brainbreak ${game.name} ${label(seed).replace('Daily puzzle ', '')}: ${fmtTime(time)}${hints ? ` with ${hints} hint${hints > 1 ? 's' : ''}` : ', no hints'}`;
    inner.innerHTML = `
      <div class="panel" aria-live="polite">
        <p class="eyebrow">${esc(game.name)} · ${label(seed)}</p>
        <div class="score-big">${fmtTime(time)}</div>
        <p class="lead">${hintLine}</p>
        <div class="panel__actions">
          <button class="btn btn--lg" data-challenge>${ui.duel} Challenge a friend</button>
          <button class="btn btn--ghost btn--lg" data-share>${ui.share} Copy result</button>
          <button class="btn btn--ghost btn--lg" data-practice>${ui.play} Practice #${practiceNo(game.id)}</button>
        </div>
      </div>`;
    $('[data-share]', inner).addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(shareText); toast('Result copied'); }
      catch { toast(shareText); }
    });
    $('[data-challenge]', inner).addEventListener('click', async () => {
      const name = await askName();
      if (!name) return;
      const fresh = { v: 1, g: game.id, s: seed, e: [{ n: name, v: Math.round(time), h: hints, d: today() }] };
      remember(fresh, 'sent');
      sendChallenge(fresh, `${name} solved Brainbreak ${game.name} ${label(seed).replace('Daily puzzle ', '')} in ${fmtTime(time)}. Same puzzle, can you beat it?`);
    });
    $('[data-practice]', inner).addEventListener('click', () => play(practiceSeed(game.id)));
    $('[data-challenge]', inner).focus({ preventScroll: true });
  }

  intro();
  return () => { stopClock?.(); alive = false; clearInterval(clockTimer); ctrl?.destroy?.(); };
}
