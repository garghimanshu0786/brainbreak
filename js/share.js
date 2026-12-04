// Share text in the style of the daily-game greats (Wordle, NYT, LinkedIn Games):
// one emoji line per fact, no spoilers, the link last so chat apps turn it into a card.
import { fmtTime, store } from './core.js';
import { linkFor } from './challenge.js';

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

// Native share sheet on phones; on desktop, copy text and link together.
export async function share(text, ch) {
  const url = linkFor(ch);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title: 'Brainbreak', text, url }); return 'shared'; }
    catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied'; }
  catch { window.prompt('Copy this and paste it in a chat', `${text}\n${url}`); return 'shown'; }
}

export const cardHTML = (text) => `<div class="sharecard" aria-label="Your shareable result"><pre>${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</pre></div>`;
