import { rng, store, sound, buzz, PIECES } from '../core.js';
import { drawShape } from '../shapes.js';

let W = 800, H = 720;      // set per game to fit the screen
const SPEED_MIN = 72, SPEED_MAX = 116;   // board units per second, rising over a game
const APPROACH_Y = 112;                 // the lead-in line from the tunnel
const LEN = 50;             // locomotive length

// Scene palette: a flat, poster-style landscape built from the site's tokens.
const SCENE = {
  grass: '#4f9a52', grassDark: '#3f8644', grassLight: '#62ad60',
  ballast: '#a39377', sleeper: '#6d4c33', rail: '#f2eee5', railShadow: '#2f2a24',
  hill: '#2f6e3a', hillDark: '#245a2f', stone: '#cfc6b4', stoneDark: '#9c927e', mouth: '#141414',
  canopy: '#2e7a3c', canopyLight: '#3f9150', trunk: '#6d4c33', shadow: 'rgba(16,32,20,.28)',
  ink: '#1a1a1a', paper: '#f2eee5', yellow: '#f2c21a', good: '#18bc42', bad: '#ed4b44',
};

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
};

// Split n leaves into a random, reasonably balanced binary tree.
function buildTree(random, n, depth = 0) {
  if (n === 1) return { leaf: true, depth };
  const lo = Math.max(1, Math.floor(n / 3)), hi = n - lo;
  const k = lo + random.int(hi - lo + 1);
  return { leaf: false, depth, kids: [buildTree(random, k, depth + 1), buildTree(random, n - k, depth + 1)], state: random.int(2) };
}

function layout(root, n) {
  const leaves = [], nodes = [];
  let maxD = 0;
  (function walk(nd) { maxD = Math.max(maxD, nd.depth); if (nd.leaf) leaves.push(nd); else nd.kids.forEach(walk); })(root);
  const colW = (W - 40) / n;
  leaves.forEach((l, i) => { l.x = 20 + colW * (i + 0.5); });
  (function place(nd) { if (!nd.leaf) { nd.kids.forEach(place); nd.x = (nd.kids[0].x + nd.kids[1].x) / 2; } })(root);
  const top = 176, bottom = 92;
  const rowH = (H - top - bottom) / Math.max(1, maxD);
  (function setY(nd) { nd.y = top + nd.depth * rowH; nodes.push(nd); if (!nd.leaf) nd.kids.forEach(setY); })(root);
  return { leaves, nodes };
}

// Orthogonal polyline with rounded corners, sampled so trains and rails share one curve.
function rounded(points, r = 40) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p0, p1, p2] = [points[i - 1], points[i], points[i + 1]];
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y), d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const a = { x: p1.x - ((p1.x - p0.x) / d1) * rr, y: p1.y - ((p1.y - p0.y) / d1) * rr };
    const b = { x: p1.x + ((p2.x - p1.x) / d2) * rr, y: p1.y + ((p2.y - p1.y) / d2) * rr };
    for (let t = 0; t <= 1.0001; t += 1 / 14) {
      out.push({
        x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * p1.x + t * t * b.x,
        y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * p1.y + t * t * b.y,
      });
    }
  }
  out.push(points[points.length - 1]);
  let acc = 0;
  out[0].d = 0;
  for (let i = 1; i < out.length; i++) { acc += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y); out[i].d = acc; }
  return { pts: out, len: acc };
}

function pointAt(path, d) {
  const p = path.pts;
  if (d <= 0) return { x: p[0].x, y: p[0].y, a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) };
  for (let i = 1; i < p.length; i++) {
    if (p[i].d >= d) {
      const seg = p[i].d - p[i - 1].d || 1, t = (d - p[i - 1].d) / seg;
      return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, y: p[i - 1].y + (p[i].y - p[i - 1].y) * t, a: Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x) };
    }
  }
  const l = p[p.length - 1], m = p[p.length - 2];
  return { x: l.x, y: l.y, a: Math.atan2(l.y - m.y, l.x - m.x) };
}

const trace = (c, pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); };

function offsetLine(pts, off) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: p.x - ((b.y - a.y) / len) * off, y: p.y + ((b.x - a.x) / len) * off };
  });
}

// ---------- static scene: painted once per resize ----------
function paintScene(c, { paths, leaves, switches, tx, seed }) {
  const r = rng(seed);
  c.fillStyle = SCENE.grass;
  c.fillRect(0, 0, W, H);
  // soft meadow patches
  for (let i = 0; i < 26; i++) {
    c.fillStyle = r() < 0.5 ? SCENE.grassLight : SCENE.grassDark;
    c.globalAlpha = 0.35;
    c.beginPath(); c.ellipse(r() * W, r() * H, 40 + r() * 80, 20 + r() * 40, r() * Math.PI, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  // grass tufts
  c.strokeStyle = SCENE.grassDark; c.lineWidth = 2; c.lineCap = 'round';
  for (let i = 0; i < 220; i++) {
    const x = r() * W, y = r() * H;
    c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x - 5, y - 6); c.moveTo(x, y); c.lineTo(x, y - 8); c.moveTo(x + 3, y); c.lineTo(x + 5, y - 6); c.stroke();
  }

  // rails: ballast, sleepers, then two steel rails with a shadow
  paths.forEach((p) => { trace(c, p.pts); c.lineWidth = 36; c.strokeStyle = SCENE.ballast; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); });
  paths.forEach((p) => {
    for (let d = 8; d < p.len; d += 15) {
      const q = pointAt(p, d);
      c.save(); c.translate(q.x, q.y); c.rotate(q.a);
      c.fillStyle = SCENE.sleeper; c.fillRect(-3.5, -15, 7, 30);
      c.restore();
    }
  });
  paths.forEach((p) => {
    [-8, 8].forEach((off) => {
      const line = offsetLine(p.pts, off);
      trace(c, line); c.lineWidth = 5; c.strokeStyle = SCENE.railShadow; c.stroke();
      trace(c, line); c.lineWidth = 2.6; c.strokeStyle = SCENE.rail; c.stroke();
    });
  });

  // trees, kept off the tracks and buildings
  const busy = [];
  paths.forEach((p) => { for (let d = 0; d < p.len; d += 20) busy.push(pointAt(p, d)); });
  leaves.forEach((l) => busy.push({ x: l.x, y: l.y + 28, big: true }));
  switches.forEach((s) => busy.push(s));
  const clear = (x, y, rad) => busy.every((b) => Math.hypot(b.x - x, b.y - y) > rad + (b.big ? 60 : 30));
  const trees = [];
  for (let i = 0; i < 260 && trees.length < 34; i++) {
    const x = 20 + r() * (W - 40), y = 20 + r() * (H - 30), rad = 14 + r() * 12;
    if (Math.hypot(x - tx, y) < 120) continue;
    if (!clear(x, y, rad) || trees.some((t) => Math.hypot(t.x - x, t.y - y) < t.rad + rad + 4)) continue;
    trees.push({ x, y, rad });
  }
  trees.sort((a, b) => a.y - b.y).forEach(({ x, y, rad }) => {
    c.fillStyle = SCENE.shadow; c.beginPath(); c.ellipse(x + 5, y + rad * 0.7, rad * 0.95, rad * 0.45, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = SCENE.trunk; c.fillRect(x - 2.5, y, 5, rad * 0.6);
    c.fillStyle = SCENE.canopy; c.beginPath(); c.arc(x, y - rad * 0.2, rad, 0, Math.PI * 2); c.fill();
    c.fillStyle = SCENE.canopyLight; c.beginPath(); c.arc(x - rad * 0.3, y - rad * 0.5, rad * 0.5, 0, Math.PI * 2); c.fill();
  });
  // a few flowers
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = r() * H;
    if (!clear(x, y, 4)) continue;
    c.fillStyle = r() < 0.5 ? '#f2eee5' : '#f2c21a';
    c.beginPath(); c.arc(x, y, 2.2, 0, Math.PI * 2); c.fill();
  }

  // tunnel: a hill with a stone portal, raised so trains leave it heading straight down
  c.save();
  c.translate(0, -30);
  c.fillStyle = SCENE.shadow; c.beginPath(); c.ellipse(tx + 6, 30, 130, 92, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = SCENE.hillDark; c.beginPath(); c.ellipse(tx, 18, 128, 90, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = SCENE.hill; c.beginPath(); c.ellipse(tx - 10, 6, 112, 76, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = SCENE.stoneDark; c.beginPath(); c.roundRect(tx - 40, 24, 80, 70, [40, 40, 6, 6]); c.fill();
  c.fillStyle = SCENE.stone; c.beginPath(); c.roundRect(tx - 36, 26, 72, 64, [36, 36, 4, 4]); c.fill();
  c.fillStyle = SCENE.mouth; c.beginPath(); c.roundRect(tx - 24, 38, 48, 52, [24, 24, 0, 0]); c.fill();
  c.strokeStyle = SCENE.stoneDark; c.lineWidth = 2;
  [[-30, 40], [30, 40], [-34, 62], [34, 62]].forEach(([dx, dy]) => { c.beginPath(); c.moveTo(tx + dx - 5, 26 + dy - 10); c.lineTo(tx + dx + 5, 26 + dy - 10); c.stroke(); });
  c.restore();
}

function paintStation(c, l, glow, hs) {
  const hex = l.piece.hex;
  c.save();
  c.translate(l.x, l.y); c.scale(hs, hs);
  // platform
  c.fillStyle = SCENE.shadow; c.beginPath(); c.roundRect(-44, 10, 96, 62, 10); c.fill();
  c.fillStyle = '#d9d2c3'; c.beginPath(); c.roundRect(-48, 4, 96, 62, 10); c.fill();
  c.fillStyle = '#c4bba8'; c.fillRect(-48, 56, 96, 10);
  // house body, windows and door
  c.fillStyle = hex; c.beginPath(); c.roundRect(-32, 22, 64, 38, 4); c.fill();
  c.fillStyle = SCENE.paper;
  c.fillRect(-25, 32, 12, 11); c.fillRect(13, 32, 12, 11);
  c.fillStyle = SCENE.ink; c.fillRect(-20, 32, 2, 11); c.fillRect(18, 32, 2, 11);
  c.beginPath(); c.roundRect(-7, 40, 14, 20, [7, 7, 0, 0]); c.fill();
  // roof, chimney and the sign that names the station's shape
  c.fillStyle = shade(hex, -0.5); c.fillRect(16, -6, 9, 16);
  c.fillStyle = shade(hex, -0.28); c.beginPath(); c.moveTo(-42, 26); c.lineTo(0, -12); c.lineTo(42, 26); c.closePath(); c.fill();
  c.fillStyle = SCENE.paper; c.strokeStyle = SCENE.ink; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 10, 12.5, 0, Math.PI * 2); c.fill(); c.stroke();
  drawShape(c, l.piece.shape, 0, 10, 8.5, SCENE.ink);
  if (glow) {
    c.globalAlpha = glow.a; c.strokeStyle = glow.ok ? SCENE.good : SCENE.bad; c.lineWidth = 6;
    c.beginPath(); c.roundRect(-52 - glow.g, -16 - glow.g, 104 + glow.g * 2, 86 + glow.g * 2, 14); c.stroke();
    c.globalAlpha = 1;
  }
  c.restore();
}

function paintTrain(c, t, p) {
  const hex = t.piece.hex;
  c.save();
  c.translate(p.x, p.y); c.rotate(p.a);
  c.fillStyle = SCENE.shadow; c.beginPath(); c.roundRect(-LEN + 4, -13, LEN, 32, 10); c.fill();
  // wheels peeking out
  c.fillStyle = SCENE.ink;
  [-LEN + 12, -12].forEach((wx) => { c.fillRect(wx - 5, -18, 10, 5); c.fillRect(wx - 5, 13, 10, 5); });
  // body, cab and nose
  c.fillStyle = hex; c.beginPath(); c.roundRect(-LEN, -15, LEN, 30, [6, 14, 14, 6]); c.fill();
  c.fillStyle = shade(hex, -0.3); c.beginPath(); c.roundRect(-LEN, -15, 16, 30, [6, 0, 0, 6]); c.fill();
  c.fillStyle = shade(hex, 0.35); c.fillRect(-LEN + 18, -11, LEN - 30, 4);
  c.strokeStyle = SCENE.ink; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-LEN, -15, LEN, 30, [6, 14, 14, 6]); c.stroke();
  c.fillStyle = SCENE.ink; c.beginPath(); c.arc(-9, 0, 4.5, 0, Math.PI * 2); c.fill();
  c.restore();
  // roof badge with the train's shape, kept upright
  const bx = p.x + Math.cos(p.a) * (-LEN / 2 - 2), by = p.y + Math.sin(p.a) * (-LEN / 2 - 2);
  c.fillStyle = SCENE.paper; c.strokeStyle = SCENE.ink; c.lineWidth = 2;
  c.beginPath(); c.arc(bx, by, 9.5, 0, Math.PI * 2); c.fill(); c.stroke();
  drawShape(c, t.piece.shape, bx, by, 6.5, SCENE.ink);
}

function paintSwitch(c, s, scale, hover) {
  const base = Math.max(25, 17 / scale);
  const pop = (s.flip || 0) * 5 + (hover ? 2 : 0);
  const r = base + pop;
  const dir = s.kids[s.state].x < s.x ? -1 : 1;
  c.fillStyle = SCENE.shadow; c.beginPath(); c.arc(s.x + 3, s.y + 5, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = SCENE.yellow; c.beginPath(); c.arc(s.x, s.y, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = SCENE.ink; c.lineWidth = 3; c.stroke();
  c.fillStyle = SCENE.paper; c.beginPath(); c.arc(s.x, s.y, r * 0.72, 0, Math.PI * 2); c.fill();
  // arrow along the set branch
  const k = r / 26;
  c.save(); c.translate(s.x, s.y); c.scale(dir * k, k);
  c.fillStyle = SCENE.ink;
  c.beginPath(); c.moveTo(13, 0); c.lineTo(1, -11); c.lineTo(1, -5); c.lineTo(-11, -5); c.lineTo(-11, 5); c.lineTo(1, 5); c.lineTo(1, 11); c.closePath(); c.fill();
  c.restore();
  // keyboard number
  const nx = s.x + r * 0.78, ny = s.y - r * 0.78;
  c.fillStyle = SCENE.ink; c.beginPath(); c.arc(nx, ny, 9 * Math.max(1, k * 0.8), 0, Math.PI * 2); c.fill();
  c.fillStyle = SCENE.paper; c.font = `800 ${Math.round(12 * Math.max(1, k * 0.8))}px Gabarito, sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(s.num), nx, ny + 0.5);
}

export default {
  id: 'switchyard',
  name: 'Switchyard',
  skill: 'Divided attention',
  field: 'f-paper',
  duration: 75,
  hudLabel: 'Arrived',
  short: 'Route coloured trains to matching stations.',
  blurb: 'Trains roll out of the tunnel one after another. Flip the switches so each one reaches the station of its own colour.',
  howto: [
    'Each train carries a colour and a shape. Its station has the same.',
    'Tap a yellow switch to send trains the other way. The arrow and the open track show where it points.',
    'Plan ahead: several trains are on the line at once. Your map grows as you get better.',
  ],
  keys: 'Keyboard: press a switch’s number to flip it',

  // The map size travels with a challenge so both players get the same network.
  params() { return { n: Math.min(7, Math.max(3, store.d.levels?.switchyard || 3)) }; },

  start(ctx) {
    const random = ctx.rand;
    const levels = (store.d.levels ||= {});
    const nStations = Math.min(7, Math.max(3, ctx.params?.n || levels.switchyard || 3));
    ctx.el.innerHTML = `<div class="yard"><canvas role="img"></canvas></div>
      <p class="keys" style="justify-content:center">Tap the yellow switches. ${nStations} stations on this map.</p>`;
    const yardEl = ctx.el.querySelector('.yard');
    const roomW = yardEl.clientWidth - 12;
    const roomH = window.innerHeight - yardEl.getBoundingClientRect().top - 56;
    W = roomW < 520 ? 600 : 800;
    H = Math.round(Math.min(W * 1.55, Math.max(620, W * (roomH / roomW))));

    const root = buildTree(random, nStations);
    const { leaves, nodes } = layout(root, nStations);
    const colours = random.shuffle(PIECES).slice(0, nStations);
    leaves.forEach((l, i) => { l.piece = colours[i]; });
    const switches = nodes.filter((nd) => !nd.leaf);
    switches.sort((a, b) => a.y - b.y || a.x - b.x).forEach((s, i) => { s.num = i + 1; });
    const houseScale = Math.min(1, ((W - 40) / nStations - 8) / 96);

    // The tunnel sits in the top corner away from the first switch, so every train
    // runs a long lead-in in plain view before its first decision.
    const tx = root.x < W / 2 ? W - 74 : 74;
    root.path = rounded([{ x: tx, y: 10 }, { x: tx, y: APPROACH_Y }, { x: root.x, y: APPROACH_Y }, { x: root.x, y: root.y }]);
    nodes.forEach((nd) => { if (!nd.leaf) nd.kids.forEach((k) => { k.path = rounded([{ x: nd.x, y: nd.y }, { x: k.x, y: nd.y }, { x: k.x, y: k.y }]); }); });
    const paths = nodes.map((nd) => nd.path);
    const seed = ctx.seed;
    ctx.el.querySelector('canvas').setAttribute('aria-label', `Rail network with ${switches.length} switches and ${nStations} stations`);

    const canvas = ctx.el.querySelector('canvas');
    const c = canvas.getContext('2d');
    const bg = document.createElement('canvas');
    const yard = canvas.parentElement;
    let scale = 1, dpr = 1;
    const resize = () => {
      yard.style.maxWidth = '';
      const room = window.innerHeight - yard.getBoundingClientRect().top - 56;
      yard.style.maxWidth = `${Math.min(680, Math.max(280, room * (W / H) + 12))}px`;
      const w = canvas.clientWidth;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      scale = w / W;
      canvas.width = bg.width = Math.round(w * dpr);
      canvas.height = bg.height = Math.round(H * scale * dpr);
      canvas.style.height = `${H * scale}px`;
      const b = bg.getContext('2d');
      b.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      paintScene(b, { paths, leaves, switches, tx, seed });
    };
    resize();
    window.addEventListener('resize', resize);

    const points = 100 + 25 * (nStations - 3);
    const trains = [], smoke = [], pops = [];
    let arrived = 0, correct = 0, spawnIn = 0.4, elapsed = 0, last = performance.now(), raf, alive = true, hover = null;
    ctx.right('0/0');

    const nearest = (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale;
      let best = null, bd = Math.max(70, 30 / scale);
      switches.forEach((s) => { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } });
      return best;
    };
    const toggle = (s) => { s.state ^= 1; s.flip = 1; sound.tick(); };
    canvas.addEventListener('pointerdown', (e) => { const s = nearest(e); if (s) { e.preventDefault(); toggle(s); } });
    canvas.addEventListener('pointermove', (e) => { hover = nearest(e); canvas.style.cursor = hover ? 'pointer' : 'default'; });
    canvas.addEventListener('pointerleave', () => { hover = null; });
    const onKey = (e) => { const s = switches.find((sw) => String(sw.num) === e.key); if (s) { e.preventDefault(); toggle(s); } };
    window.addEventListener('keydown', onKey);

    const arrive = (t, leaf) => {
      arrived++;
      const ok = leaf.piece === t.piece;
      if (ok) { correct++; ctx.score(correct * points); sound.good(); }
      else { sound.bad(); buzz(40); }
      leaf.glow = { ok, t: 0 };
      pops.push({ x: leaf.x, y: leaf.y - 20, text: ok ? `+${points}` : '×', ok, t: 0 });
      ctx.right(`${correct}/${arrived}`);
    };

    const step = (dt) => {
      elapsed += dt;
      spawnIn -= dt;
      const interval = Math.max(2.1, 3.6 - elapsed * 0.018 - (nStations - 3) * 0.12);
      const speed = Math.min(SPEED_MAX, SPEED_MIN + elapsed * 0.8);
      if (spawnIn <= 0) { trains.push({ node: root, d: 0, piece: random.pick(colours), puff: 0 }); spawnIn = interval; }
      for (let i = trains.length - 1; i >= 0; i--) {
        const t = trains[i];
        t.d += speed * dt;
        while (t.node && t.d >= t.node.path.len) {
          const over = t.d - t.node.path.len;
          if (t.node.leaf) { arrive(t, t.node); trains.splice(i, 1); t.node = null; break; }
          t.node = t.node.kids[t.node.state];
          t.d = over;
        }
        if (t.node && (t.node !== root || t.d > 60) && (t.puff -= dt) <= 0) {
          t.puff = 0.28;
          const p = pointAt(t.node.path, t.d);
          smoke.push({ x: p.x - Math.cos(p.a) * 9, y: p.y - Math.sin(p.a) * 9, t: 0, dx: (Math.random() - 0.5) * 10 });
        }
      }
      switches.forEach((s) => { if (s.flip) s.flip = Math.max(0, s.flip - dt * 5); });
      leaves.forEach((l) => { if (l.glow && (l.glow.t += dt) > 0.8) l.glow = null; });
      for (let i = smoke.length - 1; i >= 0; i--) if ((smoke[i].t += dt) > 1.1) smoke.splice(i, 1);
      for (let i = pops.length - 1; i >= 0; i--) if ((pops[i].t += dt) > 1) pops.splice(i, 1);
    };

    const draw = () => {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(bg, 0, 0);
      c.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      // close the branch each switch is not set to
      switches.forEach((s) => {
        const off = s.kids[1 - s.state].path;
        trace(c, off.pts); c.lineWidth = 38; c.lineCap = 'butt'; c.strokeStyle = 'rgba(20,46,26,.42)'; c.stroke();
        const p = pointAt(off, Math.min(off.len - 10, 46));
        c.save(); c.translate(p.x, p.y); c.rotate(p.a);
        c.fillStyle = SCENE.bad; c.fillRect(-4, -17, 8, 34);
        c.fillStyle = SCENE.paper; c.fillRect(-4, -5, 8, 10);
        c.restore();
      });
      c.lineCap = 'round';
      leaves.forEach((l) => paintStation(c, l, l.glow && { ok: l.glow.ok, a: 1 - l.glow.t / 0.8, g: (l.glow.t / 0.8) * 14 }, houseScale));
      c.save();
      c.beginPath(); c.rect(0, 0, W, H); c.roundRect(tx - 40, -40, 80, 104, [0, 0, 6, 6]); c.clip('evenodd');
      trains.forEach((t) => paintTrain(c, t, pointAt(t.node.path, t.d)));
      c.restore();
      smoke.forEach((s) => {
        const k = s.t / 1.1;
        c.globalAlpha = 0.55 * (1 - k); c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(s.x + s.dx * k, s.y - 18 * k, 4 + 8 * k, 0, Math.PI * 2); c.fill();
      });
      c.globalAlpha = 1;
      switches.forEach((s) => paintSwitch(c, s, scale, s === hover));
      pops.forEach((p) => {
        const k = p.t;
        c.globalAlpha = 1 - k * k;
        c.font = `800 ${p.ok ? 26 : 32}px Gabarito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 5; c.strokeStyle = SCENE.ink; c.strokeText(p.text, p.x, p.y - 30 * k);
        c.fillStyle = p.ok ? SCENE.paper : SCENE.bad; c.fillText(p.text, p.x, p.y - 30 * k);
      });
      c.globalAlpha = 1;
    };

    const loop = (now) => {
      if (!alive) return;
      step(Math.min(0.05, (now - last) / 1000));
      last = now;
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return {
      stop() {
        alive = false;
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        window.removeEventListener('keydown', onKey);
        const acc = arrived ? correct / arrived : 0;
        if (arrived >= 10 && acc >= 0.85) levels.switchyard = Math.min(7, nStations + 1);
        else if (arrived >= 6 && acc < 0.6) levels.switchyard = Math.max(3, nStations - 1);
        else levels.switchyard = nStations;
        store.save();
        return {
          score: correct * points,
          extra: [
            { label: 'On time', value: `${correct} of ${arrived}` },
            { label: 'Accuracy', value: arrived ? `${Math.round(acc * 100)}%` : '–' },
            { label: 'Next map', value: `${levels.switchyard} stations` },
          ],
        };
      },
    };
  },
};
