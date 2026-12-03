import { store, sound, $, esc, today, dayNumber, rng, fmtTime } from './core.js';
import { ui, art, brandMark } from './icons.js';
import { runTimed, runPuzzle, startChallenge } from './shell.js';
import { decode, recent, ranked, myName, remember } from './challenge.js';
import switchyard from './games/switchyard.js';
import afterimage from './games/afterimage.js';
import echo from './games/echo.js';
import ink from './games/ink.js';
import flock from './games/flock.js';
import sprint from './games/sprint.js';
import crowns from './games/crowns.js';
import halves from './games/halves.js';
import thread from './games/thread.js';
import meander from './games/meander.js';
import sixes from './games/sixes.js';
import quilt from './games/quilt.js';

const TRAINING = [switchyard, afterimage, echo, ink, flock, sprint];
const PUZZLES = [crowns, halves, thread, meander, sixes, quilt];
const ALL = [...TRAINING, ...PUZZLES];
const byId = Object.fromEntries(ALL.map((g) => [g.id, g]));

// Three training games with different skills, the same for everyone on a given day.
function workoutFor(date = today()) {
  const r = rng(`workout:${date}`);
  const picks = [];
  for (const g of r.shuffle(TRAINING)) {
    if (picks.length < 3 && !picks.some((p) => p.skill === g.skill)) picks.push(g);
  }
  return picks;
}

const app = $('#app');
let cleanup = null;

function header() {
  const streak = store.streak();
  const route = location.hash || '#/';
  $('#bar').innerHTML = `
    <div class="wrap bar__in">
      <a class="brand" href="#/" aria-label="Brainbreak home">${brandMark}<span>Brainbreak</span></a>
      <nav class="bar__nav" aria-label="Main">
        <a class="navlink" href="#/" ${route === '#/' ? 'aria-current="page"' : ''}>Games</a>
        <a class="navlink" href="#/stats" ${route === '#/stats' ? 'aria-current="page"' : ''}>${ui.chart.replace('<svg', '<svg width="18" height="18"')}<span>Stats</span></a>
        <span class="streak" title="Days in a row with at least one game" aria-label="${streak} day streak">${ui.flame}${streak}</span>
        <button class="iconbtn" data-sound aria-pressed="${sound.on}" aria-label="Sound">${sound.on ? ui.soundOn : ui.soundOff}</button>
      </nav>
    </div>`;
  $('[data-sound]').addEventListener('click', (e) => {
    const on = sound.toggle();
    e.currentTarget.innerHTML = on ? ui.soundOn : ui.soundOff;
    e.currentTarget.setAttribute('aria-pressed', on);
    if (on) sound.good();
  });
}

function gameCard(g) {
  const best = store.d.best[g.id];
  return `
    <a class="gcard ${g.field}" href="#/play/${g.id}">
      <div class="gcard__art">${art[g.id]}</div>
      <div class="gcard__meta"><span class="tag">${esc(g.skill)}</span></div>
      <h3>${esc(g.name)}</h3>
      <p>${esc(g.short)}</p>
      <span class="gcard__best">${best != null ? `Best ${best.toLocaleString()}` : 'Not played yet'}</span>
      <svg class="gcard__go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </a>`;
}

function puzzleCard(g) {
  const done = store.puzzle(g.id, today());
  return `
    <a class="gcard puzzle-card f-paper" href="#/puzzle/${g.id}">
      <div class="gcard__art">${art[g.id]}</div>
      <div class="gcard__meta"><span class="tag">#${dayNumber()}</span></div>
      <h3>${esc(g.name)}</h3>
      <p>${esc(g.short)}</p>
      ${done ? `<span class="solved" style="color:var(--good)">${ui.check} Solved in ${fmtTime(done.time)}</span>` : '<span class="gcard__best">Today’s puzzle is ready</span>'}
      <svg class="gcard__go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </a>`;
}

function challengesHTML() {
  const me = (myName() || '').toLowerCase();
  const cards = recent().slice(0, 6).map((c) => {
    const ch = decode(c.code);
    const g = ch && byId[ch.g];
    if (!g) return '';
    const rows = ranked(ch, !!g.daily);
    const mine = rows.findIndex((x) => x.n.toLowerCase() === me);
    const others = rows.filter((x) => x.n.toLowerCase() !== me).map((x) => x.n);
    const state = mine < 0 ? ['Your turn', ''] : rows.length === 1 ? ['Waiting', ''] : mine === 0 ? ['You lead', 'is-lead'] : [`#${mine + 1} of ${rows.length}`, 'is-behind'];
    return `<a class="gcard ccard" href="#/vs/${c.code}">
      <span class="gcard__art ${g.field}">${art[g.id]}</span>
      <span class="ccard__body"><b>${esc(g.name)}</b><span>${others.length ? `vs ${esc(others.slice(0, 3).join(', '))}${others.length > 3 ? ` +${others.length - 3}` : ''}` : 'Sent, waiting for players'}</span></span>
      <span class="ccard__state ${state[1]}">${state[0]}</span>
    </a>`;
  }).join('');
  return `
      <section class="section" aria-labelledby="chh">
        <div class="section__head"><h2 id="chh">Play with friends</h2><p>Pick a game and share the link. Everyone plays the same round, whenever they like.</p></div>
        <div class="picker" role="group" aria-label="Challenge a friend to a game">
          ${ALL.map((g) => `<button class="pick" data-challenge-game="${g.id}"><span class="pick__art ${g.field}">${art[g.id]}</span>${esc(g.name)}</button>`).join('')}
        </div>
        ${cards ? `<div class="grid challenges" style="margin-top:14px">${cards}</div>` : ''}
      </section>`;
}

function home() {
  const plan = workoutFor();
  const done = store.workoutDone();
  const doneCount = plan.filter((g) => done.includes(g.id)).length;
  const nextIndex = plan.findIndex((g) => !done.includes(g.id));
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  app.innerHTML = `
    <div class="wrap">
      <section class="hero" data-enter>
        <div class="hero__copy">
          <p class="eyebrow">${esc(dateLabel)}</p>
          <h1>Brain games for a short break.</h1>
          <p class="hero__lead">Twelve quick games built on classic memory, attention, logic and word tests. Three a day takes about five minutes.</p>
          <div class="hero__actions">
            <a class="btn btn--lg" href="#/workout/${nextIndex < 0 ? 0 : nextIndex}">${ui.play} ${doneCount === 0 ? 'Start today’s workout' : doneCount < 3 ? 'Continue workout' : 'Replay workout'}</a>
            <a class="btn btn--ghost btn--lg" href="#puzzles" data-scroll>Today’s puzzles</a>
          </div>
        </div>
        <div class="workout" aria-labelledby="wk">
          <div class="workout__top"><h2 id="wk">Today’s workout</h2><span class="workout__date">${doneCount} of 3 done</span></div>
          <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${doneCount}" aria-label="Workout progress"><i style="width:${(doneCount / 3) * 100}%"></i></div>
          <ol class="workout__list">
            ${plan.map((g, i) => `
              <li><a class="wstep" href="#/workout/${i}">
                <span class="wstep__icon ${g.field}">${art[g.id]}</span>
                <span><span class="wstep__name">${esc(g.name)}</span><br><span class="wstep__skill">${esc(g.skill)} · ${g.duration ? `${g.duration} s` : '12 rounds'}</span></span>
                <span class="wstep__state ${done.includes(g.id) ? 'is-done' : ''}">${done.includes(g.id) ? `${ui.check} Done` : `Play ${ui.arrow}`}</span>
              </a></li>`).join('')}
          </ol>
        </div>
      </section>

      <section class="section" id="puzzles" aria-labelledby="pz">
        <div class="section__head"><h2 id="pz">Daily puzzles</h2><p>New at midnight. Same puzzle for everyone.</p></div>
        <div class="grid puzzles">${PUZZLES.map(puzzleCard).join('')}</div>
      </section>

      ${challengesHTML()}

      <section class="section" aria-labelledby="tg">
        <div class="section__head"><h2 id="tg">Training games</h2><p>Short, timed and adaptive.</p></div>
        <div class="grid">${TRAINING.map(gameCard).join('')}</div>
      </section>

      <p class="note">Scores stay in this browser; nothing is sent anywhere. The training games adapt well-known research tasks (1-back, Stroop, flanker, spatial span) for fun and practice. They are not a medical tool and make no claim to raise intelligence.</p>
    </div>`;
  app.querySelectorAll('[data-challenge-game]').forEach((b) => b.addEventListener('click', () => startChallenge(byId[b.dataset.challengeGame])));
  $('[data-scroll]', app).addEventListener('click', (e) => { e.preventDefault(); $('#puzzles').scrollIntoView({ behavior: 'smooth' }); });
}

function sparkline(vals) {
  if (vals.length < 2) return '';
  const max = Math.max(...vals), min = Math.min(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * 116 + 2},${30 - ((v - min) / span) * 26}`).join(' ');
  return `<svg class="spark" viewBox="0 0 120 32" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="#1a1a1a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function stats() {
  const d = store.d;
  const plays = Object.values(d.scores).reduce((a, s) => a + s.length, 0);
  const solved = Object.keys(d.puzzles).length;
  app.innerHTML = `
    <div class="wrap">
      <section class="section" aria-labelledby="st">
        <div class="section__head"><h2 id="st" style="font-size:clamp(36px,5vw,56px)">Your stats</h2><p>Saved in this browser only.</p></div>
        <div class="kpis">
          <div class="kpi"><b>${store.streak()}</b><span>Day streak</span></div>
          <div class="kpi"><b>${plays}</b><span>Games played</span></div>
          <div class="kpi"><b>${solved}</b><span>Puzzles solved</span></div>
        </div>
      </section>
      <section class="section" aria-labelledby="tr">
        <div class="section__head"><h2 id="tr">Training games</h2></div>
        <table class="table">
          <thead><tr><th>Game</th><th class="hide-s">Skill</th><th>Plays</th><th>Best</th><th class="hide-s">Last 10</th></tr></thead>
          <tbody>
            ${TRAINING.map((g) => {
              const s = d.scores[g.id] || [];
              return `<tr>
                <td><a class="gname" href="#/play/${g.id}" style="text-decoration:none"><i class="${g.field}">${art[g.id]}</i>${esc(g.name)}</a></td>
                <td class="hide-s">${esc(g.skill)}</td>
                <td class="num">${s.length}</td>
                <td class="num">${d.best[g.id] != null ? d.best[g.id].toLocaleString() : '–'}</td>
                <td class="hide-s">${sparkline(s.slice(-10).map((x) => x.s)) || '<span style="color:var(--muted)">Play twice to see a trend</span>'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
      <section class="section" aria-labelledby="pzs">
        <div class="section__head"><h2 id="pzs">Puzzles</h2></div>
        <table class="table">
          <thead><tr><th>Puzzle</th><th>Solved</th><th>Fastest</th><th class="hide-s">Today</th></tr></thead>
          <tbody>
            ${PUZZLES.map((g) => {
              const mine = Object.entries(d.puzzles).filter(([k]) => k.startsWith(`${g.id}:`)).map(([, v]) => v.time);
              const t = store.puzzle(g.id, today());
              return `<tr>
                <td><a class="gname" href="#/puzzle/${g.id}" style="text-decoration:none"><i class="f-paper">${art[g.id]}</i>${esc(g.name)}</a></td>
                <td class="num">${mine.length}</td>
                <td class="num">${mine.length ? fmtTime(Math.min(...mine)) : '–'}</td>
                <td class="hide-s">${t ? fmtTime(t.time) : '<span style="color:var(--muted)">Not yet</span>'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>
    </div>`;
}

function notFound() {
  app.innerHTML = `<div class="wrap section"><div class="panel"><h2>Page not found</h2><p class="lead">That game does not exist.</p><div class="panel__actions"><a class="btn btn--lg" href="#/">See all games</a></div></div></div>`;
}

function route() {
  cleanup?.();
  cleanup = null;
  const hash = location.hash || '#/';
  const parts = hash === '#puzzles' ? [''] : hash.replace(/^#\/?/, '').split('/');
  header();
  window.scrollTo(0, 0);
  if (!parts[0]) home();
  else if (parts[0] === 'stats') stats();
  else if (parts[0] === 'play' && byId[parts[1]]) {
    const g = byId[parts[1]];
    cleanup = g.daily ? runPuzzle(g, app, { practice: true }) : runTimed(g, app);
  } else if (parts[0] === 'puzzle' && byId[parts[1]]?.daily) cleanup = runPuzzle(byId[parts[1]], app, { practice: parts[2] === 'practice' });
  else if (parts[0] === 'vs') {
    const ch = decode(parts.slice(1).join('/'));
    const g = ch && byId[ch.g];
    if (!g) notFound();
    else {
      remember(ch, 'received');
      cleanup = g.daily ? runPuzzle(g, app, { challenge: ch }) : runTimed(g, app, { challenge: ch });
    }
  } else if (parts[0] === 'workout') {
    const plan = workoutFor();
    const i = Math.min(plan.length - 1, Math.max(0, +parts[1] || 0));
    cleanup = runTimed(plan[i], app, { workout: { index: i, total: plan.length } });
  } else notFound();
  const title = parts[0] === 'stats' ? 'Stats' : parts[0] === 'vs' ? 'Challenge' : byId[parts[1]]?.name;
  document.title = title ? `${title} · Brainbreak` : 'Brainbreak · Brain games for a short break';
  app.focus({ preventScroll: true });
  if (hash === '#puzzles') $('#puzzles')?.scrollIntoView();
}

// A tab left open keeps running the code it loaded. Check for a newer release when the
// player comes back to the tab or the home screen, and reload if one is out.
let version = null, lastCheck = 0;
async function checkForUpdate() {
  if (Date.now() - lastCheck < 30000) return;
  lastCheck = Date.now();
  try {
    const { v } = await (await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' })).json();
    if (version === null) version = v;
    else if (v !== version) location.reload();
  } catch { /* offline or local dev without version.json */ }
}
const onHome = () => !location.hash || location.hash === '#/' || location.hash === '#puzzles';
document.addEventListener('visibilitychange', () => { if (!document.hidden && onHome()) checkForUpdate(); });

store.load();
checkForUpdate();
window.addEventListener('hashchange', () => { if (!location.hash || location.hash === '#/') checkForUpdate(); route(); });
route();

