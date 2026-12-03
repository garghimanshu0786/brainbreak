// Shared utilities: storage, seeded randomness, sound, haptics, DOM helpers.

const KEY = 'brainbreak:v1';

const defaults = () => ({
  scores: {},      // gameId -> [{ s, t }]
  best: {},        // gameId -> number
  puzzles: {},     // "crowns:2026-12-02" -> { time, hints }
  workout: {},     // date -> [gameId]
  days: [],        // ISO dates with any finished play
  settings: { sound: false },
});

export const store = {
  data: null,
  load() {
    try { this.data = { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch { this.data = defaults(); }
    return this.data;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ } },
  get d() { return this.data || this.load(); },

  recordScore(id, score) {
    const d = this.d;
    (d.scores[id] ||= []).push({ s: score, t: Date.now() });
    if (d.scores[id].length > 60) d.scores[id].shift();
    const prev = d.best[id] ?? null;
    const isBest = prev === null || score > prev;
    if (isBest) d.best[id] = score;
    this.markDay();
    this.save();
    return { isBest: isBest && prev !== null, prev, first: prev === null };
  },
  recordPuzzle(id, date, time, hints) {
    const k = `${id}:${date}`;
    const d = this.d;
    const prev = d.puzzles[k];
    if (!prev || time < prev.time) d.puzzles[k] = { time, hints };
    this.markDay();
    this.save();
  },
  puzzle(id, date) { return this.d.puzzles[`${id}:${date}`]; },
  markWorkout(id) {
    const d = this.d, day = today();
    const done = (d.workout[day] ||= []);
    if (!done.includes(id)) done.push(id);
    this.save();
  },
  workoutDone(day = today()) { return this.d.workout[day] || []; },
  markDay() {
    const d = this.d, day = today();
    if (!d.days.includes(day)) { d.days.push(day); if (d.days.length > 400) d.days.shift(); }
  },
  streak() {
    const set = new Set(this.d.days);
    let n = 0;
    const cur = new Date();
    if (!set.has(iso(cur))) cur.setDate(cur.getDate() - 1);
    while (set.has(iso(cur))) { n++; cur.setDate(cur.getDate() - 1); }
    return n;
  },
};

export const iso = (dt) => {
  const y = dt.getFullYear(), m = String(dt.getMonth() + 1).padStart(2, '0'), d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
export const today = () => iso(new Date());

// Day number since launch: used as the public puzzle number.
export const dayNumber = (date = today()) => {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 0, 1)) / 86400000) + 1;
};

// Deterministic RNG (mulberry32) seeded from any string.
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (n) => Math.floor(next() * n);
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.shuffle = (arr) => { const a2 = arr.slice(); for (let i = a2.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; };
  return next;
}
export const random = rng(Math.random().toString(36) + Date.now());

// ---------- sound (off by default) ----------
let actx = null;
export const sound = {
  get on() { return !!store.d.settings.sound; },
  toggle() { store.d.settings.sound = !store.d.settings.sound; store.save(); return this.on; },
  tone(freq, dur = 0.09, type = 'sine', vol = 0.08, when = 0) {
    if (!this.on) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + when;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* audio unavailable */ }
  },
  good() { this.tone(660, 0.08, 'triangle'); this.tone(990, 0.1, 'triangle', 0.06, 0.06); },
  bad() { this.tone(180, 0.16, 'square', 0.04); },
  tick() { this.tone(520, 0.05, 'sine', 0.05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.07, i * 0.09)); },
};
export const buzz = (ms = 30) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };

// ---------- DOM ----------
export const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let toastTimer;
export function toast(msg) {
  let el = $('.toast');
  if (!el) { el = h('<div class="toast" role="status" aria-live="polite"></div>'); document.body.append(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

export function flash(el, good) {
  const c = good ? 'flash-good' : 'flash-bad';
  el.classList.remove('flash-good', 'flash-bad');
  void el.offsetWidth;
  el.classList.add(c);
}

// Colours with a matching shape, so pieces never rely on colour alone.
export const PIECES = [
  { name: 'coral', hex: '#ed4b44', shape: 'circle' },
  { name: 'blue', hex: '#2f5fd0', shape: 'square' },
  { name: 'yellow', hex: '#f2c21a', shape: 'triangle' },
  { name: 'green', hex: '#18bc42', shape: 'diamond' },
  { name: 'ink', hex: '#1a1a1a', shape: 'ring' },
  { name: 'orange', hex: '#f08a24', shape: 'star' },
  { name: 'pink', hex: '#e8649f', shape: 'plus' },
];
