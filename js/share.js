// Share text in the style of the daily-game greats (Wordle, NYT, LinkedIn Games):
// one emoji line per fact, no spoilers, the link last so chat apps turn it into a card.
import { fmtTime, store, esc, toast } from './core.js';
import { linkFor, myName } from './challenge.js';

const ICON = {
  switchyard: '🚂', afterimage: '🧠', echo: '🔁', ink: '🎨', flock: '🐦', sprint: '➗',
  crowns: '👑', halves: '🌓', thread: '🧵', meander: '🔤', sixes: '🔢', quilt: '🧩',
};
const STAT_ICON = {
  accuracy: '🎯', 'avg response': '⚡', 'best streak': '🔥', solved: '✅', 'top level': '📈',
  'on time': '🚉', 'next map': '🗺️', 'perfect rounds': '💯', 'most tiles held': '🧠', 'largest grid': '🔲',
};
const MEDALS = ['🥇', '🥈', '🥉'];

export const icon = (id) => ICON[id] || '🧠';

// Points gained in each eighth of the run against the best eighth, as Wordle-style squares
// (strong 🟩, steady 🟨, slow 🟧, none ⬜). Emoji squares render the same in every chat app.
export function paceBars(timeline, parts = 8) {
  if (!timeline?.length) return '';
  const total = timeline[timeline.length - 1] || 0;
  if (!total) return '';
  const at = (f) => timeline[Math.min(timeline.length - 1, Math.round(f * (timeline.length - 1)))] || 0;
  const gains = Array.from({ length: parts }, (_, i) => at((i + 1) / parts) - (i ? at(i / parts) : 0));
  const top = Math.max(...gains, 1);
  return gains.map((g) => { const f = g / top; return f >= 0.75 ? '🟩' : f >= 0.45 ? '🟨' : f > 0 ? '🟧' : '⬜'; }).join('');
}

const statsLine = (extra = []) => extra.slice(0, 3)
  .map((x) => `${STAT_ICON[x.label.toLowerCase()] || '•'} ${x.value}`).join(' · ');

export function timedText(game, { score, extra, timeline }) {
  const lines = [`${icon(game.id)} Brainbreak ${game.name} · ${score.toLocaleString()}`];
  const pace = paceBars(timeline);
  if (pace) lines.push(`Pace ${pace}`);
  const stats = statsLine(extra);
  if (stats) lines.push(stats);
  lines.push('Same round for you. Can you beat it?');
  return lines.join('\n');
}

export function puzzleText(game, { label, time, hints }) {
  const streak = store.streak();
  const lines = [
    `${icon(game.id)} Brainbreak ${game.name} ${label} · ${fmtTime(time)}`,
    hints ? `💡 ${hints} hint${hints > 1 ? 's' : ''}` : '✨ Flawless, no hints',
  ];
  if (streak >= 2) lines.push(`🔥 ${streak}-day streak`);
  lines.push('Same puzzle for you. Can you beat my time?');
  return lines.join('\n');
}

export function boardText(game, rows, fmt) {
  const lines = [`${icon(game.id)} Brainbreak ${game.name} challenge`];
  rows.slice(0, 5).forEach((x, i) => lines.push(`${MEDALS[i] || `${i + 1}.`} ${x.n} ${fmt(x)}`));
  if (rows.length > 5) lines.push(`+${rows.length - 5} more`);
  lines.push('Your turn:');
  return lines.join('\n');
}

async function copy(full) {
  try { await navigator.clipboard.writeText(full); return 'copied'; }
  catch { window.prompt('Copy this and paste it in a chat', full); return 'shown'; }
}

// Public posts only make sense when anyone on the internet can open the link.
const publicSite = () => location.hostname.endsWith('.github.io');
const nativeFirst = () => !!navigator.share && matchMedia('(pointer: coarse)').matches;
const enc = encodeURIComponent;

const g = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
const GLYPH = {
  copy: g('<rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 5.5V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  whatsapp: g('<path d="M12 3.2a8.8 8.8 0 0 0-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1 0 12 3.2Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.1 7.9c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.4l.8 1.9c.1.2.1.4 0 .6l-.5.7c-.1.2-.2.3 0 .6.4.7 1 1.4 1.6 1.9.6.5 1.2.8 1.5.9.2.1.4.1.5-.1l.7-.8c.2-.2.3-.2.6-.1l1.8.9c.3.1.4.2.4.4 0 .2 0 1-.5 1.5s-1.3.8-1.9.8c-.6 0-1.9-.2-3.6-1.5-1.7-1.3-2.8-3-3.1-3.6-.3-.6-.6-1.4-.6-2.2 0-.8.3-1.5.5-1.9Z" fill="currentColor"/>'),
  email: g('<rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m4 7.5 8 6 8-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  x: g('<path d="M17.7 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8L17.7 3Zm-1.1 16.2h1.7L7.5 4.7H5.6l11 14.5Z" fill="currentColor"/>'),
  linkedin: g('<path d="M6.9 9.5H3.8V20h3.1V9.5ZM5.3 4a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6ZM20.2 13.9c0-2.9-1.6-4.6-4-4.6-1.4 0-2.4.8-2.8 1.5V9.5h-3V20h3.1v-5.4c0-1.4.6-2.4 1.9-2.4 1.2 0 1.7.9 1.7 2.4V20h3.1v-6.1Z" fill="currentColor"/>'),
  more: g('<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
};
const LABEL = { copy: 'Copy', whatsapp: 'WhatsApp', email: 'Email', x: 'X', linkedin: 'LinkedIn', more: 'Share' };

function targets() {
  const list = ['copy', 'whatsapp', 'email'];
  if (publicSite()) list.push('x', 'linkedin');
  if (navigator.share) { if (nativeFirst()) list.unshift('more'); else list.push('more'); }
  return list;
}

const nameRow = (name) => (name
  ? `<p class="sharebar__as">Sharing as <b>${esc(name)}</b> <button type="button" class="linkbtn" data-rename>Change</button></p>`
  : `<label class="sharebar__name"><span>Your name</span><input data-share-name maxlength="24" autocomplete="nickname" placeholder="So friends know who to beat"></label>`);

// One-tap sharing: every button sends the result text plus the challenge link straight to its target.
export const shareBarHTML = (title = 'Share') => `
  <div class="sharebar" data-sharebar>
    <p class="sharebar__title">${esc(title)}</p>
    <div data-name-row>${nameRow(myName())}</div>
    <div class="sharebar__targets">${targets().map((t, i) => `
      <button type="button" class="sharebtn sharebtn--${t}${i === 0 ? ' is-primary' : ''}" data-to="${t}">
        <span class="sharebtn__icon">${GLYPH[t]}</span><span class="sharebtn__label">${LABEL[t]}</span>
      </button>`).join('')}
    </div>
  </div>`;

function nameFrom(bar) {
  const input = bar.querySelector('[data-share-name]');
  if (!input) return myName();
  const name = input.value.trim().slice(0, 24);
  if (!name) {
    input.focus();
    input.closest('.sharebar__name').classList.add('is-missing');
    toast('Add your name first so friends know who to beat');
    return null;
  }
  store.d.settings.name = name;
  store.save();
  return name;
}

function openLink(href) {
  const a = document.createElement('a');
  a.href = href;
  if (!href.startsWith('mailto:')) { a.target = '_blank'; a.rel = 'noopener'; }
  a.click();
}

// build(name) returns { text, ch }; it runs on every tap so the link always carries the latest board.
export function wireShareBar(root, build) {
  const bar = root.querySelector('[data-sharebar]');
  if (!bar) return;
  bar.addEventListener('input', (e) => e.target.closest('.sharebar__name')?.classList.remove('is-missing'));
  bar.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-share-name]')) bar.querySelector('[data-to]').click(); });
  bar.addEventListener('click', async (e) => {
    if (e.target.closest('[data-rename]')) {
      bar.querySelector('[data-name-row]').innerHTML = nameRow('');
      const input = bar.querySelector('[data-share-name]');
      input.value = myName();
      input.select();
      input.focus();
      return;
    }
    const btn = e.target.closest('[data-to]');
    if (!btn) return;
    const name = nameFrom(bar);
    if (!name) return;
    const { text, ch } = build(name);
    const url = linkFor(ch);
    const full = `${text}\n${url}`;
    const to = btn.dataset.to;
    // Popups must open synchronously inside the tap, before any await.
    if (to === 'whatsapp') openLink(`https://wa.me/?text=${enc(full)}`);
    else if (to === 'email') openLink(`mailto:?subject=${enc(text.split('\n')[0])}&body=${enc(full)}`);
    else if (to === 'x') openLink(`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`);
    else if (to === 'linkedin') {
      // LinkedIn only takes a URL, so the text goes to the clipboard to paste into the post.
      navigator.clipboard?.writeText(full).catch(() => {});
      openLink(`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`);
      toast('Result copied. Paste it into your post.');
    } else if (to === 'more') {
      try { await navigator.share({ title: 'Brainbreak', text, url }); toast('Shared'); }
      catch (err) { if (err?.name !== 'AbortError' && (await copy(full)) === 'copied') toast('Copied with the link. Paste it in a chat.'); }
    } else if ((await copy(full)) === 'copied') toast('Copied with the link. Paste it in any chat.');
    const row = bar.querySelector('[data-name-row]');
    if (row.querySelector('[data-share-name]')) row.innerHTML = nameRow(name);
  });
}

export const cardHTML = (text) => `<div class="sharecard" aria-label="Your shareable result"><pre>${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</pre></div>`;
