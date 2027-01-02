/* A sea's map, built from its settings. A sea is one wide open field (the hub) with caves attached to its sides. Each cave is whole of its own: fly in from the field, work the
   puzzle, reach its heart, come back out. The field holds the nest and the guardian. Caves are stamped from caves.js, rotated so their entrance faces the field.
   The same settings always give the same map. Saves count on that: a change here needs a new LAYOUT, and a change to one sea's map.js once it is out needs a new `layout` there.

   seed              the dice for everything scattered        rock     how much of the field is open (less: more rock)
   grade             0 up: how much nastier the waves in its caves get                caged    fireflies are in cages, each with cageGuards about it
   hubFF, moss ...   how many of each are scattered over the field                     waves, gems   one letter each, from the legend in caves.js
   caves             which cave, on which side (L, R, T), how far along it, and the gem at its heart
   lair              the ground the guardian is fought on, from lairs.js. Without one it is a clearing round the nest */
import { CAVES } from './caves.js';
import { LAIRS } from './lairs.js';
import { GEM_CH } from './gems.js';

const HUB_W = 44, HUB_H = 48, POCKET_L = 41, POCKET_T = 27, PAD_B = 6;
const DOOR_GROUPS = ['u', 'v', 't', 'x', 'y', 'z'], TIMED_GROUPS = ['o', 'j'];
const CUR_ROT = { '^': '>', '>': '_', '_': '<', '<': '^' };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function valueNoise(seed) {
  const h = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 97)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  const sm = u => u * u * (3 - 2 * u);
  return (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0); const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1); return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy; };
}
function rotCW(g) { const H = g.length, W = g[0].length, n = []; for (let c = 0; c < W; c++) { const row = []; for (let r = H - 1; r >= 0; r--) { const ch = g[r][c]; row.push(CUR_ROT[ch] || ch); } n.push(row); } return n; }
function prepPocket(def, W, groups) {
  let g = def.map.map(r => [...r]);
  const H = g.length, Wd = g[0].length;
  // the nest becomes the pocket's heart: a crystal, a firefly and the reward
  const ns = []; for (let r = 0; r < H; r++) for (let c = 0; c < Wd; c++) if (g[r][c] === 'N') { ns.push([c, r]); g[r][c] = '.'; }
  if (ns.length) {
    const cx = Math.round(ns.reduce((s, p) => s + p[0], 0) / ns.length), cy = Math.round(ns.reduce((s, p) => s + p[1], 0) / ns.length);
    g[cy][cx] = W.caged ? 'F' : 'g';
  }
  // door groups: give each pocket its own letters so two pockets never share a door
  const map = {};
  for (let r = 0; r < H; r++) for (let c = 0; c < Wd; c++) {
    const ch = g[r][c];
    if (ch === 'B' || GEM_CH[ch]) g[r][c] = '.';   // a pocket's only gem is the reward at its heart
    else if ('uvt'.includes(ch) || 'UVT'.includes(ch)) { const lo = ch.toLowerCase(); if (!map[lo]) map[lo] = groups.reg.shift() || lo; g[r][c] = ch === lo ? map[lo] : map[lo].toUpperCase(); }
    else if (ch === 'o' || ch === 'O') { if (!map.o) map.o = groups.timed.shift() || 'o'; g[r][c] = ch === 'o' ? map.o : map.o.toUpperCase(); }
    else if (ch === 'w' && W.grade >= 2 && (r + c) % 2 === 0) g[r][c] = 'b';
    else if (ch === 'b' && W.grade >= 3 && (r + c) % 3 === 0) g[r][c] = 'p';
  }
  if (ns.length && def.reward) { const cx = Math.round(ns.reduce((s, p) => s + p[0], 0) / ns.length), cy = Math.round(ns.reduce((s, p) => s + p[1], 0) / ns.length); if (g[cy][cx + 1] === '.') g[cy][cx + 1] = def.reward; else if (g[cy][cx - 1] === '.') g[cy][cx - 1] = def.reward; }
  return g;
}
export function composeWorld(W) {
  const rng = mulberry32(W.seed), noise = valueNoise(W.seed);
  const cols = POCKET_L * 2 + HUB_W, rows = POCKET_T + HUB_H + PAD_B, hx0 = POCKET_L, hy0 = POCKET_T;
  const g = Array.from({ length: rows }, () => Array(cols).fill('#'));
  const cx = HUB_W / 2, cy = HUB_H / 2;
  for (let r = 0; r < HUB_H; r++) for (let c = 0; c < HUB_W; c++) {
    const u = (c + .5 - cx) / (HUB_W / 2), v = (r + .5 - cy) / (HUB_H / 2), e = u * u + v * v; if (e > .97) continue;
    const n = noise(c / 3.3 + 10, r / 3.3 + 10);
    if (n > W.rock + (e > .72 ? .2 : 0)) continue;
    g[hy0 + r][hx0 + c] = '.';
  }
  const clear = (c0, r0, c1, r1) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (g[r] && g[r][c] !== undefined) g[r][c] = '.'; };
  const ncx = hx0 + Math.floor(cx), ncy = hy0 + Math.floor(cy) - 2;
  const sx = hx0 + Math.floor(cx), sy = hy0 + HUB_H - 4; clear(sx - 4, sy - 3, sx + 3, sy + 2); g[sy][sx] = 'S';
  // the guardian's ground: a lair, with its middle where the nest is and water from its door down to the start, or a clearing round the nest
  const lair = W.lair ? LAIRS[W.lair].map : null, lc = lair && ncx - lair[0].length / 2, lr = lair && ncy - 8;
  const inLair = (c, r) => !!lair && r >= lr && r < lr + lair.length && c >= lc && c < lc + lair[0].length && lair[r - lr][c - lc] !== '?';
  if (lair) { lair.forEach((line, r) => [...line].forEach((ch, c) => { if (ch !== '?') g[lr + r][lc + c] = ch; })); clear(ncx - 2, lr + lair.length, ncx + 1, sy - 3); }
  else { clear(ncx - 6, ncy - 5, ncx + 5, ncy + 6); for (let c = ncx - 2; c <= ncx + 1; c++) { g[ncy - 1][c] = 'N'; g[ncy][c] = 'N'; } g[ncy + 4][ncx] = 'B'; }
  // what the ship can reach from the start before any pocket is attached: channels must end in this
  const open = (c, r) => { const ch = g[r] && g[r][c]; return !!ch && ch !== '#'; };
  const wide = (c, r) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dc, dr]) => open(c + dc, r + dr) && open(c + dc + 1, r + dr) && open(c + dc, r + dr + 1) && open(c + dc + 1, r + dr + 1));
  const bfs = () => { const seen = new Uint8Array(cols * rows), q = [[sx, sy]]; seen[sy * cols + sx] = 1; while (q.length) { const [c, r] = q.shift(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nc = c + dc, nr = r + dr; if (!open(nc, nr) || !wide(nc, nr) || seen[nr * cols + nc]) continue; seen[nr * cols + nc] = 1; q.push([nc, nr]); } } return seen; };
  const core = bfs();
  // pockets
  const groups = { reg: DOOR_GROUPS.slice(), timed: TIMED_GROUPS.slice() }, entrances = [];
  W.caves.forEach(pd => {
    let pg = prepPocket(Object.assign({ map: CAVES[pd.cave].map }, pd), W, groups);
    const k = pd.side === 'L' ? 3 : pd.side === 'R' ? 1 : pd.side === 'B' ? 2 : 0;
    for (let i = 0; i < k; i++) pg = rotCW(pg);
    const h = pg.length, w = pg[0].length; let ec = -1, er = -1;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (pg[r][c] === 'S') { ec = c; er = r; pg[r][c] = '.'; }
    let x0, y0;
    if (pd.side === 'L') { x0 = hx0 - 1 - ec; y0 = hy0 + Math.round(pd.at * HUB_H) - er; }
    else if (pd.side === 'R') { x0 = hx0 + HUB_W - ec; y0 = hy0 + Math.round(pd.at * HUB_H) - er; }
    else { y0 = hy0 - 1 - er; x0 = hx0 + Math.round(pd.at * HUB_W) - ec; }
    x0 = Math.max(0, Math.min(cols - w, x0)); y0 = Math.max(0, Math.min(rows - h, y0));
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (pg[r][c] !== '#') g[y0 + r][x0 + c] = pg[r][c] === 'c' ? '.' : pg[r][c];
    const E = { c: x0 + ec, r: y0 + er, side: pd.side }; entrances.push(E);
    // a channel from the mouth into the field: carve inward until the field itself is open, then a crystal just inside
    const dc = pd.side === 'L' ? 1 : pd.side === 'R' ? -1 : 0, dr = pd.side === 'T' ? 1 : 0;
    let c = E.c, r = E.r, crystal = false;
    for (let i = 0; i < 40; i++) {
      c += dc; r += dr; if (c < 1 || r < 1 || c >= cols - 1 || r >= rows - 1 || inLair(c, r)) break;   // a lair keeps its walls
      const reached = core[r * cols + c];
      clear(c - (dr ? 1 : 0), r - (dc ? 1 : 0), c + (dr ? 1 : 0), r + (dc ? 1 : 0));
      if (i === 3 || (reached && !crystal)) { g[r][c] = 'c'; crystal = true; }   // one crystal per cave, just inside its mouth, even when the mouth opens straight onto the field
      if (reached) break;
    }
  });
  // keep only what the ship can reach (two cells wide) from the start; the rest becomes rock
  const seen = bfs();
  for (let r = hy0; r < hy0 + HUB_H; r++) for (let c = hx0; c < hx0 + HUB_W; c++) if (g[r][c] === '.' && !seen[r * cols + c]) g[r][c] = '#';
  // features scattered over the field
  const spots = []; for (let r = hy0 + 1; r < hy0 + HUB_H - 1; r++) for (let c = hx0 + 1; c < hx0 + HUB_W - 1; c++) if (g[r][c] === '.' && seen[r * cols + c] && !inLair(c, r) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dc, dr]) => open(c + dc, r + dr))) spots.push([c, r]);
  const taken = [];
  const far = (c, r, d, sd = 5) => taken.every(p => Math.hypot(p[0] - c, p[1] - r) >= d) && Math.hypot(c - sx, r - sy) > sd && Math.hypot(c - ncx, r - ncy) > 5 && entrances.every(E => Math.hypot(E.c - c, E.r - r) > 5);
  const place = (ch, d, needRock) => { for (let i = 0; i < 400; i++) { const [c, r] = spots[Math.floor(rng() * spots.length)]; if (g[r][c] !== '.' || !far(c, r, d, 'FbpmLCHd'.includes(ch) ? 11 : 5)) continue; if (needRock && ![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dc, dr]) => !open(c + dc, r + dr) || !open(c + 2 * dc, r + 2 * dr))) continue; g[r][c] = ch; taken.push([c, r]); return true; } return false; };
  for (let i = 0; i < W.hubFF; i++) place(W.caged ? 'F' : 'f', 7);
  [...W.waves].forEach(ch => place(ch, 6));
  [...W.gems].forEach(ch => place(ch, 8));
  for (let i = 0; i < W.moss; i++) place('h', 6);
  for (let i = 0; i < W.spores; i++) place('d', 7);
  for (let i = 0; i < W.whirls; i++) place('W', 8);
  for (let i = 0; i < W.carapace; i++) place('C', 8);
  for (let i = 0; i < W.brood; i++) place('H', 9);
  for (let i = 0; i < W.lurkers; i++) place('L', 7, true);
  return g.map(r => r.join(''));
}
