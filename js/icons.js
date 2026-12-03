// Inline SVG icons. UI icons use currentColor; game art is drawn for a flat field.

const s = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ui = {
  flame: s('<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 3 0-3-1-5 1-8.5Z" fill="currentColor" stroke="none"/>'),
  check: s('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  arrow: s('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  back: s('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  play: s('<path d="M7 5v14l12-7Z" fill="currentColor"/>'),
  soundOn: s('<path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  soundOff: s('<path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor"/><path d="m17 9.5 5 5M22 9.5l-5 5"/>'),
  chart: s('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  undo: s('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  clear: s('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  hint: s('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>'),
  share: s('<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  refresh: s('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  trophy: s('<path d="M8 4h8v5a4 4 0 0 1-8 0Z M8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9.5 17h5v4h-5Z"/>'),
  pause: s('<path d="M8 5v14M16 5v14"/>'),
  duel: s('<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>'),
};

export const brandMark = `<svg class="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
  <rect width="32" height="32" rx="9" fill="#1a1a1a"/>
  <circle cx="11" cy="11" r="4" fill="#ed4b44"/>
  <rect x="17" y="7" width="8" height="8" rx="2" fill="#f2c21a"/>
  <path d="M7 25 11 17l4 8Z" fill="#18bc42"/>
  <circle cx="21" cy="21" r="4" fill="none" stroke="#e6e0d2" stroke-width="2.4"/>
</svg>`;

const g = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;

export const art = {
  switchyard: g(`
    <path d="M10 8v16c0 6 4 8 10 8h4c6 0 8 4 8 10v14" fill="none" stroke="#1a1a1a" stroke-width="5" stroke-linecap="round"/>
    <path d="M10 22c0 6 2 10 10 10h20c8 0 14 2 14 10v14" fill="none" stroke="#1a1a1a" stroke-width="5" stroke-linecap="round" opacity=".35"/>
    <circle cx="32" cy="56" r="6" fill="#f2c21a" stroke="#1a1a1a" stroke-width="3"/>
    <circle cx="54" cy="56" r="6" fill="#2f5fd0" stroke="#1a1a1a" stroke-width="3"/>
    <rect x="4" y="6" width="12" height="16" rx="4" fill="#fff" stroke="#1a1a1a" stroke-width="3"/>`),
  afterimage: g(`
    ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => {
      const on = (r === 0 && c === 1) || (r === 1 && c === 2) || (r === 2 && c === 0);
      return `<rect x="${6 + c * 18}" y="${6 + r * 18}" width="16" height="16" rx="4" fill="${on ? '#1a1a1a' : 'rgba(26,26,26,.18)'}"/>`;
    }).join('')).join('')}`),
  echo: g(`
    <rect x="6" y="14" width="30" height="30" rx="8" fill="#1a1a1a"/>
    <rect x="26" y="22" width="30" height="30" rx="8" fill="none" stroke="#1a1a1a" stroke-width="4" stroke-dasharray="6 5"/>`),
  ink: g(`
    <text x="8" y="46" font-family="Gabarito, sans-serif" font-weight="800" font-size="36" fill="currentColor">A</text>
    <text x="32" y="56" font-family="Gabarito, sans-serif" font-weight="800" font-size="36" fill="#f2c21a" stroke="#1a1a1a" stroke-width="2" paint-order="stroke">a</text>`),
  flock: g(`
    ${[[32, 16, 0], [16, 32, 180], [48, 32, 180], [32, 48, 180], [32, 32, 0]].map(([x, y, rot], i) =>
      `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-9 5 0-6 9 5 0 1Z" fill="${i === 4 ? '#1a1a1a' : 'rgba(26,26,26,.38)'}"/>`).join('')}`),
  sprint: g(`
    <text x="32" y="44" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="34" fill="#fff">7×8</text>
    <rect x="10" y="50" width="44" height="5" rx="2.5" fill="#fff" opacity=".45"/>
    <rect x="10" y="50" width="28" height="5" rx="2.5" fill="#fff"/>`),
  crowns: g(`
    <rect x="4" y="4" width="56" height="56" rx="10" fill="#1a1a1a"/>
    ${[['#f6b7b3', '#f6b7b3', '#b7d4f5'], ['#f6b7b3', '#f7dc7f', '#b7d4f5'], ['#a9e2b8', '#a9e2b8', '#b7d4f5']].map((row, r) => row.map((fill, c) =>
      `<rect x="${7 + c * 17}" y="${7 + r * 17}" width="16" height="16" rx="3" fill="${fill}"/>`).join('')).join('')}
    <path d="M10.5 19 9.5 12l3.5 2.6L15 9.5l2 5.1 3.5-2.6-1 7Z" fill="#1a1a1a"/>
    <path d="M27.5 53 26.5 46l3.5 2.6L32 43.5l2 5.1 3.5-2.6-1 7Z" fill="#1a1a1a"/>`),
  halves: g(`
    <rect x="6" y="6" width="24" height="24" rx="6" fill="rgba(26,26,26,.09)"/><circle cx="18" cy="18" r="7" fill="#f08a24"/>
    <rect x="34" y="6" width="24" height="24" rx="6" fill="rgba(26,26,26,.09)"/><rect x="39" y="11" width="14" height="14" rx="3" fill="#2f5fd0"/>
    <rect x="6" y="34" width="24" height="24" rx="6" fill="rgba(26,26,26,.09)"/><rect x="11" y="39" width="14" height="14" rx="3" fill="#2f5fd0"/>
    <rect x="34" y="34" width="24" height="24" rx="6" fill="rgba(26,26,26,.09)"/><circle cx="46" cy="46" r="7" fill="#f08a24"/>`),
  thread: g(`
    ${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${6 + c * 13.5}" y="${6 + r * 13.5}" width="12.5" height="12.5" rx="2.5" fill="rgba(26,26,26,.09)"/>`).join('')).join('')}
    <path d="M12.3 12.3h40.5v13.5H12.3v13.5h40.5v13.5H12.3" fill="none" stroke="#ed4b44" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="12.3" cy="12.3" r="7" fill="#1a1a1a"/><text x="12.3" y="16.3" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="11" fill="#fff">1</text>
    <circle cx="12.3" cy="52.8" r="7" fill="#1a1a1a"/><text x="12.3" y="56.8" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="11" fill="#fff">2</text>`),
  meander: g(`
    <rect x="4" y="4" width="56" height="56" rx="10" fill="rgba(26,26,26,.09)"/>
    ${[[15, 15, 'W'], [32, 15, 'O'], [49, 15, 'R'], [49, 32, 'D'], [32, 32, 'S'], [15, 32, 'P'], [15, 49, 'A'], [32, 49, 'T']].map(([x, y, ch], i) =>
      `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="3.5" fill="${i < 4 ? '#b7d4f5' : '#f2eee5'}" stroke="${i < 4 ? '#2f5fd0' : 'none'}" stroke-width="1.5"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="11" fill="#1a1a1a">${ch}</text>`).join('')}
    <rect x="42" y="42" width="14" height="14" rx="3.5" fill="#1a1a1a" opacity=".78"/>`),
  sixes: g(`
    <rect x="4" y="4" width="56" height="56" rx="10" fill="#f2eee5" stroke="#1a1a1a" stroke-width="3"/>
    <path d="M32 6v52M6 23h52M6 41h52" stroke="#1a1a1a" stroke-width="2.5"/>
    <path d="M19 6v52M45 6v52M6 14h52M6 32h52M6 50h52" stroke="rgba(26,26,26,.2)" stroke-width="1"/>
    ${[[12, 12, '1', '#1a1a1a'], [38, 12, '4', '#2f5fd0'], [25, 30, '6', '#1a1a1a'], [51, 30, '2', '#2f5fd0'], [12, 48, '3', '#2f5fd0'], [38, 48, '5', '#1a1a1a']].map(([x, y, t, f]) =>
      `<text x="${x}" y="${y + 4}" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="11" fill="${f}">${t}</text>`).join('')}`),
  quilt: g(`
    <rect x="5" y="5" width="34" height="22" rx="5" fill="#f7a09b" stroke="#d93a33" stroke-width="2.5"/>
    <rect x="43" y="5" width="16" height="36" rx="5" fill="#9cc0f2" stroke="#2f5fd0" stroke-width="2.5"/>
    <rect x="5" y="31" width="20" height="28" rx="5" fill="#8fdca4" stroke="#12963a" stroke-width="2.5"/>
    <rect x="29" y="31" width="10" height="28" rx="4" fill="#f6d56b" stroke="#c99700" stroke-width="2.5"/>
    <rect x="43" y="45" width="16" height="14" rx="4" fill="#f8bd84" stroke="#d9731a" stroke-width="2.5"/>
    <rect x="14" y="10" width="16" height="12" rx="6" fill="#1a1a1a"/><text x="22" y="19.5" text-anchor="middle" font-family="Gabarito, sans-serif" font-weight="800" font-size="10" fill="#f2eee5">6</text>`),
};
