// Pure puzzle generators and solvers (no DOM), shared by the puzzle games and tests.

// ---------- Crowns: one crown per row, column and region; crowns never touch ----------
export function crownsSolve(n, region, limit = 2) {
  let count = 0, first = null;
  const cols = new Array(n).fill(false), regs = new Array(n).fill(false), pos = [];
  (function row(r) {
    if (count >= limit) return;
    if (r === n) { count++; if (!first) first = pos.slice(); return; }
    for (let c = 0; c < n; c++) {
      if (cols[c] || regs[region[r * n + c]]) continue;
      if (r > 0 && Math.abs(pos[r - 1] - c) <= 1) continue;
      cols[c] = regs[region[r * n + c]] = true; pos[r] = c;
      row(r + 1);
      cols[c] = regs[region[r * n + c]] = false;
      if (count >= limit) return;
    }
  })(0);
  return { count, first };
}

const MAX_REGION = 16;

// Solve with the deductions a person uses (forced cells, eliminations, pigeonhole on rows and
// columns). Returns true only if that alone places every crown, so a puzzle never needs a guess.
export function crownsDeduce(n, region) {
  const N = n * n, R = (i) => Math.floor(i / n), C = (i) => i % n;
  const st = new Array(N).fill(0);   // 0 open, 1 crown, -1 ruled out
  const hits = (a, b) => R(a) === R(b) || C(a) === C(b) || region[a] === region[b] || (Math.abs(R(a) - R(b)) <= 1 && Math.abs(C(a) - C(b)) <= 1);
  const place = (i) => { st[i] = 1; for (let j = 0; j < N; j++) if (j !== i && st[j] === 0 && hits(i, j)) st[j] = -1; };
  const groups = [];
  for (let k = 0; k < n; k++) {
    groups.push([...Array(n)].map((_, c) => k * n + c), [...Array(n)].map((_, r) => r * n + k), [...Array(N).keys()].filter((i) => region[i] === k));
  }
  for (let progress = true; progress;) {
    progress = false;
    for (const g of groups) {
      if (g.some((i) => st[i] === 1)) continue;
      const open = g.filter((i) => st[i] === 0);
      if (!open.length) return false;
      if (open.length === 1) { place(open[0]); progress = true; continue; }
      for (let j = 0; j < N; j++) {
        if (st[j] === 0 && !g.includes(j) && open.every((i) => hits(i, j))) { st[j] = -1; progress = true; }
      }
    }
    for (const axis of [R, C]) {
      const span = [];
      for (let k = 0; k < n; k++) {
        const own = [...Array(N).keys()].filter((i) => region[i] === k);
        if (own.some((i) => st[i] === 1)) continue;
        span.push({ k, lines: new Set(own.filter((i) => st[i] === 0).map(axis)) });
      }
      for (let mask = 1; mask < 1 << span.length; mask++) {
        const pick = span.filter((_, b) => (mask >> b) & 1);
        if (pick.length > 4) continue;
        const lines = new Set(pick.flatMap((x) => [...x.lines]));
        if (lines.size !== pick.length) continue;
        const ks = new Set(pick.map((x) => x.k));
        for (let i = 0; i < N; i++) if (st[i] === 0 && lines.has(axis(i)) && !ks.has(region[i])) { st[i] = -1; progress = true; }
      }
    }
  }
  return st.filter((x) => x === 1).length === n;
}

export function crownsCreate(rand, n = 8) {
  for (let attempt = 0; attempt < 4000; attempt++) {
    // 1. a valid crown placement
    const pos = [];
    const place = (r) => {
      if (r === n) return true;
      for (const c of rand.shuffle([...Array(n).keys()])) {
        if (pos.includes(c) || (r > 0 && Math.abs(pos[r - 1] - c) <= 1)) continue;
        pos[r] = c;
        if (place(r + 1)) return true;
      }
      pos.length = r;
      return false;
    };
    place(0);
    // 2. grow one region from each crown
    for (let tries = 0; tries < 30; tries++) {
      const region = new Array(n * n).fill(-1);
      const cells = [...Array(n)].map(() => []);
      pos.forEach((c, r) => { region[r * n + c] = r; cells[r].push(r * n + c); });
      let left = n * n - n;
      // each region gets a random appetite; smaller regions grow faster, so sizes stay balanced but varied
      const appetite = [...Array(n)].map(() => 0.1 + rand() * 4);
      const weights = new Array(n).fill(1);
      const free = (i) => {
        const r = Math.floor(i / n), c = i % n, o = [];
        if (r > 0 && region[i - n] === -1) o.push(i - n);
        if (r < n - 1 && region[i + n] === -1) o.push(i + n);
        if (c > 0 && region[i - 1] === -1) o.push(i - 1);
        if (c < n - 1 && region[i + 1] === -1) o.push(i + 1);
        return o;
      };
      while (left > 0) {
        for (let j = 0; j < n; j++) if (weights[j] > 0.001) weights[j] = appetite[j] / cells[j].length ** 0.5;
        let k = 0, tot = weights.reduce((a, b) => a + b, 0), x = rand() * tot;
        while (k < n - 1 && x > weights[k]) { x -= weights[k]; k++; }
        let target = -1;
        for (let t = 0; t < 8 && target < 0; t++) { const o = free(rand.pick(cells[k])); if (o.length) target = rand.pick(o); }
        if (target < 0) {
          const frontier = cells[k].flatMap(free);
          if (!frontier.length) { weights[k] = 0.0001; continue; }
          target = rand.pick(frontier);
        }
        region[target] = k;
        cells[k].push(target);
        left--;
      }
      if (Math.max(...cells.map((c) => c.length)) > MAX_REGION) continue;
      if (crownsSolve(n, region, 2).count === 1 && crownsDeduce(n, region)) return { n, region, solution: pos.slice() };
    }
  }
  throw new Error('crowns: no unique puzzle');
}

// ---------- Halves: two symbols, 3 each per row/column, never three in a line ----------
export function halvesValidLine(line) {
  const n = line.length, half = n / 2;
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    if (line[i] === 1) a++; else if (line[i] === 2) b++;
    if (i >= 2 && line[i] && line[i] === line[i - 1] && line[i] === line[i - 2]) return false;
  }
  return a <= half && b <= half;
}

export function halvesSolve(n, givens, edges, limit = 2) {
  const g = givens.slice();
  let count = 0, first = null;
  const edgeAt = new Map();
  edges.forEach((e) => { (edgeAt.get(e.a) || edgeAt.set(e.a, []).get(e.a)).push(e); (edgeAt.get(e.b) || edgeAt.set(e.b, []).get(e.b)).push(e); });
  const ok = (i) => {
    const r = Math.floor(i / n), c = i % n;
    if (!halvesValidLine(g.slice(r * n, r * n + n))) return false;
    const col = []; for (let k = 0; k < n; k++) col.push(g[k * n + c]);
    if (!halvesValidLine(col)) return false;
    for (const e of edgeAt.get(i) || []) {
      const x = g[e.a], y = g[e.b];
      if (x && y && (e.same ? x !== y : x === y)) return false;
    }
    return true;
  };
  (function go(i) {
    if (count >= limit) return;
    if (i === n * n) { count++; if (!first) first = g.slice(); return; }
    if (givens[i]) { if (ok(i)) go(i + 1); return; }
    for (const v of [1, 2]) {
      g[i] = v;
      if (ok(i)) go(i + 1);
      if (count >= limit) break;
    }
    g[i] = 0;
  })(0);
  return { count, first };
}

export function halvesCreate(rand, n = 6) {
  // full random solution
  const sol = new Array(n * n).fill(0);
  const fill = (i) => {
    if (i === n * n) return true;
    for (const v of rand() < 0.5 ? [1, 2] : [2, 1]) {
      sol[i] = v;
      const r = Math.floor(i / n), c = i % n;
      const col = []; for (let k = 0; k < n; k++) col.push(sol[k * n + c]);
      if (halvesValidLine(sol.slice(r * n, r * n + n)) && halvesValidLine(col) && fill(i + 1)) return true;
    }
    sol[i] = 0;
    return false;
  };
  fill(0);
  // candidate clues
  const all = [];
  for (let i = 0; i < n * n; i++) all.push({ t: 'g', i });
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c;
    if (c < n - 1) all.push({ t: 'e', a: i, b: i + 1 });
    if (r < n - 1) all.push({ t: 'e', a: i, b: i + n });
  }
  const build = (clues) => {
    const givens = new Array(n * n).fill(0), edges = [];
    clues.forEach((k) => { if (k.t === 'g') givens[k.i] = sol[k.i]; else edges.push({ a: k.a, b: k.b, same: sol[k.a] === sol[k.b] }); });
    return { givens, edges };
  };
  const order = rand.shuffle(all);
  let clues = [];
  for (const k of order) {
    clues.push(k);
    const { givens, edges } = build(clues);
    if (clues.length >= 6 && halvesSolve(n, givens, edges).count === 1) break;
  }
  // remove clues that are not needed
  for (const k of rand.shuffle(clues)) {
    const trial = clues.filter((x) => x !== k);
    const { givens, edges } = build(trial);
    if (halvesSolve(n, givens, edges).count === 1) clues = trial;
  }
  const { givens, edges } = build(clues);
  return { n, givens, edges, solution: sol };
}

// ---------- Thread: one path through every cell, numbers in order ----------
// Random Hamiltonian path over an n×n grid: a serpentine randomised with backbite moves.
export function hamiltonian(rand, n) {
  let path = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) path.push(r * n + (r % 2 ? n - 1 - c : c));
  const nb = (i) => { const r = Math.floor(i / n), c = i % n, o = []; if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
  for (let s = 0; s < n * n * 60; s++) {
    if (rand() < 0.5) path.reverse();
    const end = path[path.length - 1];
    const prev = path[path.length - 2];
    const pick = rand.pick(nb(end).filter((x) => x !== prev));
    const k = path.indexOf(pick);
    // reverse the tail after `pick`, making the old neighbour the new end
    path = path.slice(0, k + 1).concat(path.slice(k + 1).reverse());
  }
  return path;
}

export function threadCreate(rand, n = 6, marks = 10) {
  const path = hamiltonian(rand, n);
  const idx = [0];
  const gap = (path.length - 1) / (marks - 1);
  for (let m = 1; m < marks - 1; m++) {
    const base = Math.round(m * gap + (rand() - 0.5) * gap * 0.6);
    idx.push(Math.max(idx[idx.length - 1] + 1, Math.min(path.length - 2, base)));
  }
  idx.push(path.length - 1);
  const numbers = new Array(n * n).fill(0);
  idx.forEach((p, k) => { numbers[path[p]] = k + 1; });
  return { n, numbers, solution: path, last: marks };
}

export function threadValid(n, numbers, last, path) {
  if (path.length !== n * n || new Set(path).size !== n * n) return false;
  let want = 1;
  for (let k = 0; k < path.length; k++) {
    if (k) { const a = path[k - 1], b = path[k]; if (Math.abs(a - b) !== n && !(Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n))) return false; }
    const v = numbers[path[k]];
    if (v) { if (v !== want) return false; want++; }
  }
  return want === last + 1 && numbers[path[path.length - 1]] === last;
}

// ---------- Meander: hidden words wind through the grid and use every letter once ----------
export function meanderCreate(rand, words, n = 6) {
  const cells = n * n;
  for (let attempt = 0; attempt < 200; attempt++) {
    // word count k leaves k-1 wall tiles between consecutive words
    const k = Math.max(3, Math.round((cells + 1) / 7));
    let total = cells - (k - 1);
    const lens = new Array(k).fill(4);
    let left = total - 4 * k;
    let guard = 0;
    while (left > 0 && guard++ < 500) {
      const i = rand.int(k);
      if (lens[i] < 8) { lens[i]++; left--; }
    }
    if (left !== 0) continue;
    const order = rand.shuffle(lens.map((_, i) => i));
    const used = new Set();
    const chosen = order.map((i) => {
      const pool = words[lens[i]].filter((w) => !used.has(w));
      const w = rand.pick(pool);
      used.add(w);
      return w;
    });
    const path = hamiltonian(rand, n);
    const letters = new Array(cells).fill('');
    const out = [];
    let at = 0;
    lens.forEach((len, i) => {
      const seg = path.slice(at, at + len);
      const word = chosen[order.indexOf(i)];
      seg.forEach((cell, j) => { letters[cell] = word[j]; });
      out.push({ word, path: seg });
      at += len + 1;   // skip one cell: it becomes a wall
    });
    return { n, letters, words: out };
  }
  throw new Error('meander: could not build a puzzle');
}

export function meanderValid(p, placed) {
  const used = new Set();
  for (const { path } of placed) for (const c of path) { if (used.has(c)) return false; used.add(c); }
  const open = p.letters.filter(Boolean).length;
  if (used.size !== open) return false;
  const remaining = p.words.map((w) => w.word);
  for (const { path } of placed) {
    const w = path.map((c) => p.letters[c]).join('');
    const i = remaining.indexOf(w);
    if (i < 0) return false;
    remaining.splice(i, 1);
  }
  return remaining.length === 0;
}

// ---------- Sixes: 6×6 sudoku, 2×3 boxes ----------
const SIX = 6;
const boxOf = (i) => Math.floor(Math.floor(i / SIX) / 2) * 2 + Math.floor((i % SIX) / 3);
const PEERS = Array.from({ length: SIX * SIX }, (_, i) => {
  const set = new Set();
  for (let j = 0; j < SIX * SIX; j++) {
    if (j !== i && (Math.floor(j / SIX) === Math.floor(i / SIX) || j % SIX === i % SIX || boxOf(j) === boxOf(i))) set.add(j);
  }
  return [...set];
});

export function sixesSolve(grid, limit = 2) {
  const g = grid.slice();
  let count = 0, first = null;
  (function go() {
    if (count >= limit) return;
    // most constrained empty cell first
    let best = -1, bestOpts = null;
    for (let i = 0; i < SIX * SIX; i++) {
      if (g[i]) continue;
      const used = new Set(PEERS[i].map((j) => g[j]));
      const opts = [1, 2, 3, 4, 5, 6].filter((v) => !used.has(v));
      if (!opts.length) return;
      if (!bestOpts || opts.length < bestOpts.length) { best = i; bestOpts = opts; }
    }
    if (best < 0) { count++; if (!first) first = g.slice(); return; }
    for (const v of bestOpts) { g[best] = v; go(); g[best] = 0; if (count >= limit) return; }
  })();
  return { count, first };
}

export function sixesCreate(rand, minGivens = 12) {
  const full = new Array(SIX * SIX).fill(0);
  (function fill(i) {
    if (i === SIX * SIX) return true;
    for (const v of rand.shuffle([1, 2, 3, 4, 5, 6])) {
      if (PEERS[i].some((j) => full[j] === v)) continue;
      full[i] = v;
      if (fill(i + 1)) return true;
    }
    full[i] = 0;
    return false;
  })(0);
  const givens = full.slice();
  let left = SIX * SIX;
  for (const i of rand.shuffle([...Array(SIX * SIX).keys()])) {
    if (left <= minGivens) break;
    const keep = givens[i];
    givens[i] = 0;
    if (sixesSolve(givens).count === 1) left--;
    else givens[i] = keep;
  }
  return { givens, solution: full };
}

export function sixesValid(grid) {
  return grid.every((v, i) => v >= 1 && v <= 6 && PEERS[i].every((j) => grid[j] !== v));
}

// ---------- Quilt: cut the grid into rectangles, one clue each ----------
// A clue is { cell, shape: 'square'|'wide'|'tall'|'any', size: number|null }.
const shapeOf = (w, h) => (w === h ? 'square' : w > h ? 'wide' : 'tall');

function rectsFor(n, clue, clueCells) {
  const r0 = Math.floor(clue.cell / n), c0 = clue.cell % n, out = [];
  for (let top = 0; top <= r0; top++) for (let left = 0; left <= c0; left++) {
    for (let bottom = r0; bottom < n; bottom++) for (let right = c0; right < n; right++) {
      const w = right - left + 1, h = bottom - top + 1;
      if (clue.size && w * h !== clue.size) continue;
      if (clue.shape !== 'any' && shapeOf(w, h) !== clue.shape) continue;
      const cells = [];
      let clash = false;
      for (let r = top; r <= bottom && !clash; r++) for (let c = left; c <= right; c++) {
        const i = r * n + c;
        if (i !== clue.cell && clueCells.has(i)) { clash = true; break; }
        cells.push(i);
      }
      if (!clash) out.push({ top, left, w, h, cells });
    }
  }
  return out;
}

export function quiltSolve(n, clues, limit = 2) {
  const clueCells = new Set(clues.map((c) => c.cell));
  const cands = clues.map((c) => rectsFor(n, c, clueCells));
  const used = new Array(n * n).fill(false);
  const pick = new Array(clues.length).fill(null);
  let count = 0, first = null;
  (function go(placed) {
    if (count >= limit) return;
    if (placed === clues.length) {
      if (used.every(Boolean)) { count++; if (!first) first = pick.slice(); }
      return;
    }
    let best = -1, bestOpts = null;
    for (let k = 0; k < clues.length; k++) {
      if (pick[k]) continue;
      const opts = cands[k].filter((r) => r.cells.every((i) => !used[i]));
      if (!opts.length) return;
      if (!bestOpts || opts.length < bestOpts.length) { best = k; bestOpts = opts; }
    }
    for (const r of bestOpts) {
      r.cells.forEach((i) => { used[i] = true; });
      pick[best] = r;
      go(placed + 1);
      pick[best] = null;
      r.cells.forEach((i) => { used[i] = false; });
      if (count >= limit) return;
    }
  })(0);
  return { count, first };
}

export function quiltCreate(rand, n = 6) {
  for (let attempt = 0; attempt < 500; attempt++) {
    // random partition into rectangles of 2..8 cells
    const owner = new Array(n * n).fill(-1);
    const rects = [];
    const place = () => {
      const start = owner.indexOf(-1);
      if (start < 0) return true;
      const r0 = Math.floor(start / n), c0 = start % n;
      const opts = [];
      for (let h = 1; r0 + h <= n; h++) for (let w = 1; c0 + w <= n; w++) {
        const a = w * h;
        if (a < 2 || a > 8) continue;
        let ok = true;
        for (let r = r0; r < r0 + h && ok; r++) for (let c = c0; c < c0 + w; c++) if (owner[r * n + c] !== -1) { ok = false; break; }
        if (ok) opts.push([w, h]);
      }
      for (const [w, h] of rand.shuffle(opts)) {
        const id = rects.length;
        rects.push({ top: r0, left: c0, w, h });
        for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) owner[r * n + c] = id;
        if (place()) return true;
        rects.pop();
        for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) owner[r * n + c] = -1;
      }
      return false;
    };
    if (!place() || rects.length < 6) continue;
    const full = rects.map((r) => {
      const cells = [];
      for (let y = r.top; y < r.top + r.h; y++) for (let x = r.left; x < r.left + r.w; x++) cells.push(y * n + x);
      return { cell: rand.pick(cells), shape: shapeOf(r.w, r.h), size: r.w * r.h };
    });
    if (quiltSolve(n, full).count !== 1) continue;
    // hide some information while the answer stays unique
    const clues = full.map((c) => ({ ...c }));
    for (const k of rand.shuffle(clues.map((_, i) => i))) {
      const keep = { ...clues[k] };
      const r = rand();
      if (r < 0.35) clues[k].size = null;            // shape only
      else if (r < 0.6) clues[k].shape = 'any';      // size only
      else continue;
      if (quiltSolve(n, clues).count !== 1) clues[k] = keep;
    }
    const sol = quiltSolve(n, clues).first.map(({ top, left, w, h }) => ({ top, left, w, h }));
    return { n, clues, solution: sol };
  }
  throw new Error('quilt: could not build a puzzle');
}

// regions: [{ top, left, w, h }]. Valid when they tile the grid and each holds exactly one matching clue.
export function quiltCheck(n, clues, regions) {
  const cover = new Array(n * n).fill(0);
  const problems = regions.map((rg) => {
    const inside = clues.filter((c) => {
      const r = Math.floor(c.cell / n), col = c.cell % n;
      return r >= rg.top && r < rg.top + rg.h && col >= rg.left && col < rg.left + rg.w;
    });
    for (let r = rg.top; r < rg.top + rg.h; r++) for (let c = rg.left; c < rg.left + rg.w; c++) cover[r * n + c]++;
    if (inside.length !== 1) return inside.length ? 'clues' : 'empty';
    const cl = inside[0];
    if (cl.size && rg.w * rg.h !== cl.size) return 'size';
    if (cl.shape !== 'any' && shapeOf(rg.w, rg.h) !== cl.shape) return 'shape';
    return null;
  });
  const solved = cover.every((v) => v === 1) && problems.every((x) => x === null);
  return { problems, solved };
}
