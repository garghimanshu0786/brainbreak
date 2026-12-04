// Challenges: a whole head-to-head lives in the link, so no server is needed.
// A challenge is { v, g: gameId, s: seed, x: params, e: [entry] }.
// Timed entry: { n: name, v: score, t: [score at each second], d: date }.
// Puzzle entry: { n: name, v: milliseconds, h: hints, d: date }.
import { store, h, esc } from './core.js';

const MAX_ENTRIES = 12;
const MAX_GHOSTS = 3;

const toB64 = (str) => btoa(String.fromCharCode(...new TextEncoder().encode(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

// Ghost timelines are sent as base-36 per-second gains ("0.k.f.1c"), about half the size of
// running totals. Entry dates are dropped: nothing reads them.
const packT = (t) => t.map((v, i) => Math.max(0, v - (t[i - 1] || 0)).toString(36)).join('.');
const unpackT = (s) => { let acc = 0; return s.split('.').map((x) => (acc += parseInt(x, 36) || 0)); };
export const encode = (ch) => toB64(JSON.stringify({
  ...ch,
  e: (ch.e || []).map(({ d, t, ...x }) => (Array.isArray(t) ? { ...x, t: packT(t) } : x)),
}));
export function decode(code) {
  try {
    const ch = JSON.parse(fromB64(code));
    if (!ch || typeof ch.g !== 'string' || typeof ch.s !== 'string' || !Array.isArray(ch.e)) return null;
    ch.e = ch.e.filter((x) => x && typeof x.n === 'string' && Number.isFinite(x.v)).map((x) => {
      const t = typeof x.t === 'string' ? unpackT(x.t) : Array.isArray(x.t) ? x.t : undefined;
      return { ...x, n: x.n.slice(0, 24), t };
    });
    return ch;
  } catch { return null; }
}

export const linkFor = (ch) => `${location.origin}${location.pathname}#/vs/${encode(ch)}`;

// Higher score wins for timed games; lower time (then fewer hints) for puzzles.
export const ranked = (ch, lowerWins) => ch.e.slice().sort((a, b) => (lowerWins ? a.v - b.v || (a.h || 0) - (b.h || 0) : b.v - a.v));

export function withEntry(ch, entry, lowerWins) {
  const others = ch.e.filter((x) => x.n.toLowerCase() !== entry.n.toLowerCase());
  const mine = ch.e.find((x) => x.n.toLowerCase() === entry.n.toLowerCase());
  const better = !mine || (lowerWins ? entry.v < mine.v : entry.v > mine.v);
  const next = { ...ch, e: [...others, better ? entry : mine] };
  next.e = ranked(next, lowerWins).slice(0, MAX_ENTRIES).map((x, i) => (i < MAX_GHOSTS ? x : { ...x, t: undefined }));
  return { ch: next, improved: better };
}

export function remember(ch, role) {
  const d = store.d;
  d.challenges ||= {};
  const id = `${ch.g}:${ch.s}`;
  d.challenges[id] = { code: encode(ch), g: ch.g, at: Date.now(), role: d.challenges[id]?.role || role };
  const ids = Object.keys(d.challenges).sort((a, b) => d.challenges[b].at - d.challenges[a].at);
  ids.slice(20).forEach((k) => delete d.challenges[k]);
  store.save();
}

export const recent = () => Object.values(store.d.challenges || {}).sort((a, b) => b.at - a.at);

export const myName = () => store.d.settings.name || '';

// Ask for a display name once; it travels in challenge links.
export function askName() {
  if (myName()) return Promise.resolve(myName());
  return new Promise((resolve) => {
    const dlg = h(`
      <dialog class="dialog" aria-labelledby="nm-title">
        <form method="dialog" class="dialog__body">
          <h2 id="nm-title">Your name</h2>
          <p class="lead">Shown to the people you challenge. It is only stored in this browser and in the links you share.</p>
          <label class="field"><span>Name</span><input name="name" maxlength="24" autocomplete="nickname" required placeholder="e.g. Asha"></label>
          <div class="panel__actions"><button class="btn btn--lg" value="ok">Save name</button><button class="btn btn--ghost btn--lg" value="cancel" formnovalidate>Cancel</button></div>
        </form>
      </dialog>`);
    document.body.append(dlg);
    const input = dlg.querySelector('input');
    dlg.addEventListener('close', () => {
      const name = dlg.returnValue === 'ok' ? input.value.trim().slice(0, 24) : '';
      if (name) { store.d.settings.name = name; store.save(); }
      dlg.remove();
      resolve(name || null);
    });
    dlg.showModal();
    input.focus();
  });
}

export function boardHTML(ch, { lowerWins, fmt, me }) {
  const rows = ranked(ch, lowerWins);
  return `<ol class="board">${rows.map((x, i) => `
    <li class="board__row${me && x.n.toLowerCase() === me.toLowerCase() ? ' is-me' : ''}">
      <span class="board__rank">${i + 1}</span>
      <span class="board__name">${esc(x.n)}${me && x.n.toLowerCase() === me.toLowerCase() ? ' <em>you</em>' : ''}</span>
      <span class="board__score">${fmt(x)}</span>
    </li>`).join('')}</ol>`;
}

