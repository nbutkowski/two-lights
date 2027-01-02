/* A sea's map, built from its settings, for a sea that is a river mouth: a channel that winds up from the start and opens into a lagoon, and coves
   off the lagoon, each through a neck. The nest is in the middle of the lagoon and the guardian rises under it, so the lagoon is the guardian's ground.
   Everything is counted in cells. The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is
   out, needs a new `layout` in that map.js.

   layout   which laying-out this is: a save made in another starts the sea again
   seed     the dice for the ragged shores
   size     how many cells across and down
   lagoon   at: its middle. r: how far out its shore is. holds: what is in it, each a letter (caves.js has the legend; '#' is a standing stone)
            and how far right and down of the middle
   channel  from: where the ship starts. bends: the places it winds through on its way up to the lagoon. width: from the middle of it to a bank.
            holds: what is in it, each a letter, how far along it (0 the start, 1 the lagoon's shore) and how far to the right of the way up
   coves    each a bay off the lagoon. at: how far right and down of the lagoon's middle its own middle is. size: how far out its shore is, across
            and down. neck: how wide the way in is. isle: the rock in the middle of it, across and down, so that the way through is a way round.
            holds: what is in it, each a letter and how far right and down of the cove's middle. A fourth thing, true, cuts it into the rock: a recess
            in the shore is water ('.') cut into it, with a door across its mouth */
import { valueNoise } from './compose.js';

const EDGE = 2, RAGGED = 1.1;   // rock kept all round the map; and how far a shore wanders in and out
const NEST = [[-2, -2], [-1, -2], [0, -2], [1, -2], [-2, -1], [-1, -1], [0, -1], [1, -1]], RISES = [[-1, 1], [0, 1]];   // the nest, and where the guardian comes up, from the lagoon's middle

// how far a point is from a stretch of line, and how far along that stretch the nearest point is
function fromStretch(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
}

export function composeRiverMouth(W) {
  const [cols, rows] = W.size, g = Array.from({ length: rows }, () => Array(cols).fill('#')), noise = valueNoise(W.seed), taken = new Set();
  const L = W.lagoon, [lx, ly] = L.at, way = [W.channel.from, ...W.channel.bends];
  const inside = (c, r) => c >= EDGE && r >= EDGE && c < cols - EDGE && r < rows - EDGE;
  const wet = (c, r) => { if (inside(c, r)) g[r][c] = '.'; };
  const each = f => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) f(c, r, (noise(c / 2.3 + 7, r / 2.3 + 7) - .5) * RAGGED); };
  const put = (c, r, ch, what, cut) => {
    c = Math.round(c); r = Math.round(r); const k = `${c},${r}`;
    if (!inside(c, r) || taken.has(k) || (ch !== '#' && g[r][c] === '#' && !cut)) throw new Error(`${what} does not fit where it is put`);
    taken.add(k); g[r][c] = ch;
  };

  // the water: the channel with a wide place to start in, the lagoon, and each cove with its neck
  each((c, r, rag) => {
    const near = Math.min(...way.slice(1).map((p, i) => fromStretch(c, r, way[i], p)));
    if (near < W.channel.width + rag * .6 || Math.hypot(c - way[0][0], r - way[0][1]) < W.channel.width + 1.2) wet(c, r);
    if (Math.hypot(c - lx, r - ly) < L.r + rag * .5) wet(c, r);
    for (const cove of W.coves) {
      const cx = lx + cove.at[0], cy = ly + cove.at[1], u = (c - cx) / cove.size[0], v = (r - cy) / cove.size[1];
      if (Math.hypot(u, v) < 1 + rag / Math.min(...cove.size)) wet(c, r);
      if (fromStretch(c, r, [lx, ly], [cx, cy]) < cove.neck / 2) wet(c, r);
    }
  });
  // the isle in each cove: rock in the middle of it, so the way through is a way round
  for (const cove of W.coves) if (cove.isle) each((c, r, rag) => { if (Math.hypot((c - lx - cove.at[0]) / cove.isle[0], (r - ly - cove.at[1]) / cove.isle[1]) < 1 + rag * .3) g[r][c] = '#'; });

  // the lagoon: the nest in the middle of it, the guardian under the nest, and whatever else it holds
  NEST.forEach(([u, v]) => put(lx + u, ly + v, 'N', 'the nest')); RISES.forEach(([u, v]) => put(lx + u, ly + v, 'B', 'the guardian'));
  (L.holds || []).forEach(([ch, u, v]) => put(lx + u, ly + v, ch, `'${ch}' in the lagoon`));
  // the coves
  for (const cove of W.coves) (cove.holds || []).forEach(([ch, u, v, cut]) => put(lx + cove.at[0] + u, ly + cove.at[1] + v, ch, `'${ch}' in the ${cove.name}`, cut));
  // the channel: how long each stretch is, so a thing can be put so far along the whole of it
  const lens = way.slice(1).map((p, i) => Math.hypot(p[0] - way[i][0], p[1] - way[i][1])), whole = lens.reduce((s, l) => s + l, 0);
  put(way[0][0], way[0][1], 'S', 'the start');
  (W.channel.holds || []).forEach(([ch, along, right = 0]) => {
    let left = along * whole, i = 0; while (i < lens.length - 1 && left > lens[i]) left -= lens[i++];
    const [ax, ay] = way[i], [bx, by] = way[i + 1], ux = (bx - ax) / lens[i], uy = (by - ay) / lens[i];
    put(ax + ux * left - uy * right, ay + uy * left + ux * right, ch, `'${ch}' in the channel`);
  });
  return g.map(r => r.join(''));
}
