/* A sea's map, built from a picture. The picture is rows of '#' (rock) and '.' (water), however small; where it came from is not this file's business.
   The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is out, needs a new `layout` in that map.js.

   seed      the dice                       picture   the rows
   use       'style': a new sea with the same small shapes in it as the picture (wave function collapse). 'shape': the picture itself is the sea
   across, down   how big the sea is, in blocks of two cells, so that no passage is narrower than two
   fireflies, crystals, moss   how many of each          gems   one letter each, from the legend in caves.js
   waves     one letter each, from the easiest to the worst: the first is put near the start and the last near the nest */

const N = 3, WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]], EDGE = 2, TRIES = 20;   // a pattern is N by N blocks
const MIN_POOL = 20;   // cells: water smaller than this is filled in, and larger is joined to the rest

function dice(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// every N by N patch of the picture, as the bits of a number, with how often it is seen. The picture wraps, and is also seen in a mirror
function patternsOf(picture) {
  const H = picture.length, W = picture[0].length, seen = new Map();
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const mirror of [false, true]) {
    let bits = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (picture[(r + y) % H][(c + (mirror ? N - 1 - x : x)) % W] !== '#') bits |= 1 << (y * N + x);
    seen.set(bits, (seen.get(bits) || 0) + 1);
  }
  return seen;
}

// may pattern b stand one step from pattern a, this way? Only if they agree wherever they overlap
function agree(a, b, [dx, dy]) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const bx = x - dx, by = y - dy; if (bx >= 0 && by >= 0 && bx < N && by < N && (a >> (y * N + x) & 1) !== (b >> (by * N + bx) & 1)) return false; }
  return true;
}

// one try at a new picture in the style of the old. null when it has worked itself into a corner
function collapse(seen, across, down, rng) {
  const pats = [...seen.keys()], weight = [...seen.values()], P = pats.length, cells = across * down;
  const fits = WAYS.map(way => pats.map(a => pats.flatMap((b, j) => agree(a, b, way) ? [j] : [])));
  const may = new Uint8Array(cells * P).fill(1), left = new Int32Array(cells).fill(P), help = new Int32Array(cells * P * 4), todo = [];
  // help: how many patterns, in the cell on that side, still allow this one here
  for (let i = 0; i < cells; i++) for (let p = 0; p < P; p++) for (let d = 0; d < 4; d++) help[(i * P + p) * 4 + d] = fits[d][p].length;
  const ban = (i, p) => { may[i * P + p] = 0; left[i]--; todo.push([i, p]); };
  const spread = () => {
    while (todo.length) {
      const [i, p] = todo.pop(), x = i % across, y = (i - x) / across;
      for (let d = 0; d < 4; d++) {
        const nx = x + WAYS[d][0], ny = y + WAYS[d][1]; if (nx < 0 || ny < 0 || nx >= across || ny >= down) continue;
        const j = ny * across + nx;
        for (const q of fits[d][p]) if (--help[(j * P + q) * 4 + (d + 2) % 4] === 0 && may[j * P + q]) { ban(j, q); if (!left[j]) return false; }
      }
    }
    return true;
  };
  for (let i = 0; i < cells; i++) for (let p = 0; p < P; p++) if (may[i * P + p] && WAYS.some((way, d) => !fits[d][p].length)) ban(i, p);
  if (!spread()) return null;
  for (;;) {
    let at = -1, least = Infinity;
    for (let i = 0; i < cells; i++) if (left[i] > 1) { const n = left[i] + rng() * .9; if (n < least) { least = n; at = i; } }
    if (at < 0) break;
    let sum = 0; for (let p = 0; p < P; p++) if (may[at * P + p]) sum += weight[p];
    let roll = rng() * sum, pick = -1; for (let p = 0; p < P; p++) if (may[at * P + p]) { pick = p; roll -= weight[p]; if (roll <= 0) break; }
    for (let p = 0; p < P; p++) if (p !== pick && may[at * P + p]) ban(at, p);
    if (!spread()) return null;
  }
  return Array.from({ length: down }, (_, y) => Array.from({ length: across }, (_, x) => { for (let p = 0; p < P; p++) if (may[(y * across + x) * P + p]) return pats[p] & 1 ? '.' : '#'; return '#'; }).join(''));
}

// the picture itself, made larger or smaller
const stretched = (picture, across, down) => Array.from({ length: down }, (_, y) => Array.from({ length: across }, (_, x) => picture[Math.floor(y * picture.length / down)][Math.floor(x * picture[0].length / across)]).join(''));

function inTheStyleOf(picture, across, down, rng) {
  const seen = patternsOf(picture);
  for (let i = 0; i < TRIES; i++) { const made = collapse(seen, across, down, rng); if (made) return made; }
  return stretched(picture, across, down);
}

export function composePicture(W) {
  const rng = dice(W.seed), { across, down } = W, cols = across * 2 + EDGE * 2, rows = down * 2 + EDGE * 2;
  const blocks = W.use === 'shape' ? stretched(W.picture, across, down) : inTheStyleOf(W.picture, across, down, rng);
  const inside = (c, r) => c >= EDGE && r >= EDGE && c < cols - EDGE && r < rows - EDGE;
  let g = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => inside(c, r) ? blocks[(r - EDGE) >> 1][(c - EDGE) >> 1] : '#'));
  const open = (c, r) => inside(c, r) && g[r][c] !== '#', clear = (c0, r0, c1, r1) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (inside(c, r)) g[r][c] = '.'; };
  // the corners of the blocks are worn off: rock only ever goes, so no passage narrows
  const round = (c, r) => { let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (open(c + x, r + y)) n++; return n >= 5; };
  g = g.map((line, r) => line.map((ch, c) => ch === '#' && inside(c, r) && round(c, r) ? '.' : ch));

  // how many steps to everywhere, from here
  const stepsFrom = (c0, r0) => { const far = new Int32Array(cols * rows).fill(-1), q = [[c0, r0]]; far[r0 * cols + c0] = 0; for (let i = 0; i < q.length; i++) { const [c, r] = q[i]; for (const [x, y] of WAYS) if (open(c + x, r + y) && far[(r + y) * cols + c + x] < 0) { far[(r + y) * cols + c + x] = far[r * cols + c] + 1; q.push([c + x, r + y]); } } return { far, q }; };
  // one water: what is small is filled in, and the rest is joined to the largest by the shortest way through the rock
  const pools = [], known = new Set();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (open(c, r) && !known.has(r * cols + c)) { const { q } = stepsFrom(c, r); q.forEach(([x, y]) => known.add(y * cols + x)); pools.push(q); }
  pools.sort((a, b) => b.length - a.length);
  if (!pools.length) clear((cols >> 1) - 8, (rows >> 1) - 12, (cols >> 1) + 8, (rows >> 1) + 12);
  const main = new Set((pools[0] || []).map(([c, r]) => r * cols + c));
  for (const pool of pools.slice(1)) {
    if (pool.length < MIN_POOL) { pool.forEach(([c, r]) => { g[r][c] = '#'; }); continue; }
    const from = new Map(pool.map(([c, r]) => [r * cols + c, null])), q = pool.slice(); let end = null;
    for (let i = 0; i < q.length && end === null; i++) { const [c, r] = q[i]; if (main.has(r * cols + c)) end = r * cols + c; else for (const [x, y] of WAYS) { const k = (r + y) * cols + c + x; if (inside(c + x, r + y) && !from.has(k)) { from.set(k, r * cols + c); q.push([c + x, r + y]); } } }
    for (let k = end; k !== null; k = from.get(k)) { const c = k % cols, r = (k - c) / cols; clear(c, r, c + (c + 1 < cols - EDGE ? 1 : -1), r + (r + 1 < rows - EDGE ? 1 : -1)); }
    pool.forEach(([c, r]) => main.add(r * cols + c));
  }

  // the start is as far south as there is water, and the nest is the longest way from it
  const water = []; for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) if (open(c, r)) water.push([c, r]);
  const within = (v, a, b) => Math.max(a, Math.min(b, v)), low = water.filter(([, r]) => r === water[0][1]), [lowC, lowR] = low[Math.floor(rng() * low.length)];
  const sx = within(lowC, EDGE + 3, cols - EDGE - 4), sy = within(lowR - 1, EDGE + 3, rows - EDGE - 3);
  clear(Math.min(sx, lowC), Math.min(sy, lowR), Math.max(sx, lowC), Math.max(sy, lowR)); clear(sx - 3, sy - 3, sx + 3, sy + 2);
  const first = stepsFrom(sx, sy), apart = ([c, r]) => Math.hypot(c - sx, r - sy) >= Math.min(cols, rows) * .45, end = first.q.slice().reverse().find(apart) || first.q.at(-1);
  const nc = within(end[0], EDGE + 6, cols - EDGE - 6), nr = within(end[1], EDGE + 5, rows - EDGE - 7);
  clear(Math.min(nc, end[0]), Math.min(nr, end[1]), Math.max(nc, end[0]), Math.max(nr, end[1])); clear(nc - 6, nr - 5, nc + 5, nr + 6);
  for (let c = nc - 2; c <= nc + 1; c++) { g[nr - 1][c] = 'N'; g[nr][c] = 'N'; }
  g[nr + 4][nc] = 'B'; g[sy][sx] = 'S';

  // what is in it, each thing in its own stretch of the way from the start to the nest
  const { q: way } = stepsFrom(sx, sy), taken = [];
  const spots = way.filter(([c, r]) => g[r][c] === '.' && WAYS.every(([x, y]) => open(c + x, r + y)) && Math.hypot(c - sx, r - sy) > 5 && Math.hypot(c - nc, r - nr) > 8);
  const put = (ch, from, to, room) => {
    const lo = Math.floor(from * spots.length), n = Math.max(1, Math.floor(to * spots.length) - lo);
    for (let i = 0; i < 300 && spots.length; i++) { const [c, r] = spots[Math.min(spots.length - 1, lo + Math.floor(rng() * n))]; if (g[r][c] !== '.' || taken.some(([x, y]) => Math.hypot(x - c, y - r) < room * (1 - i / 400))) continue; g[r][c] = ch; taken.push([c, r]); return; }
  };
  const along = (letters, room, start = 0) => letters.forEach((ch, i) => put(ch, start + (1 - start) * i / letters.length, start + (1 - start) * (i + 1) / letters.length, room));
  along(Array(W.crystals).fill('c'), 6); along(Array(W.fireflies).fill('f'), 6); along([...W.waves], 5, .12); along([...W.gems], 6, .25); along(Array(W.moss).fill('h'), 5);
  return g.map(line => line.join(''));
}
