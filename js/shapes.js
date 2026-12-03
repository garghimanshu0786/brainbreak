// Shape library shared by SVG games and the canvas game.

const P = {
  circle: '<circle cx="50" cy="50" r="34"/>',
  square: '<rect x="18" y="18" width="64" height="64" rx="8"/>',
  triangle: '<path d="M50 14 88 82H12Z" stroke-linejoin="round"/>',
  diamond: '<path d="M50 10 90 50 50 90 10 50Z"/>',
  star: '<path d="m50 10 11.8 24 26.4 3.9-19.1 18.6 4.5 26.3L50 70.3 26.4 82.8l4.5-26.3L11.8 37.9 38.2 34Z"/>',
  plus: '<path d="M38 12h24v26h26v24H62v26H38V62H12V38h26Z"/>',
  ring: '<path fill-rule="evenodd" d="M50 14a36 36 0 1 1 0 72 36 36 0 0 1 0-72Zm0 18a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"/>',
  hexagon: '<path d="M50 10 85 30v40L50 90 15 70V30Z"/>',
  drop: '<path d="M50 10C66 34 80 48 80 63a30 30 0 0 1-60 0c0-15 14-29 30-53Z"/>',
  arch: '<path d="M14 86V50a36 36 0 0 1 72 0v36H64V52a14 14 0 0 0-28 0v34Z"/>',
};

export const SHAPES = Object.keys(P);

export const svgShape = (name, fill = '#1a1a1a', extra = '') =>
  `<svg viewBox="0 0 100 100" fill="${fill}" aria-hidden="true" ${extra}>${P[name]}</svg>`;

export function drawShape(c, name, x, y, r, fill, stroke = null) {
  c.save();
  c.translate(x, y);
  c.scale(r / 40, r / 40);
  c.translate(-50, -50);
  const path = new Path2D(pathData(name));
  c.fillStyle = fill;
  c.fill(path, 'evenodd');
  if (stroke) { c.lineWidth = 6; c.strokeStyle = stroke; c.stroke(path); }
  c.restore();
}

const pathData = (name) => ({
  circle: 'M50 16a34 34 0 1 1 0 68 34 34 0 0 1 0-68Z',
  square: 'M18 18h64v64H18Z',
  triangle: 'M50 14 88 82H12Z',
  diamond: 'M50 10 90 50 50 90 10 50Z',
  star: 'm50 10 11.8 24 26.4 3.9-19.1 18.6 4.5 26.3L50 70.3 26.4 82.8l4.5-26.3L11.8 37.9 38.2 34Z',
  plus: 'M38 12h24v26h26v24H62v26H38V62H12V38h26Z',
  ring: 'M50 14a36 36 0 1 1 0 72 36 36 0 0 1 0-72Zm0 18a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z',
}[name] || 'M50 16a34 34 0 1 1 0 68 34 34 0 0 1 0-68Z');
