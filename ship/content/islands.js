/* A sea's map, built from its settings, for a sea that is open water with islands in it: the Night Sea. Hardly a wall but the shore and the guardian's lair,
   which stands in the middle with its door to the south. The islands stand in a ring round it, each with a lighthouse, and the harbour is the southernmost.
   Everything is counted in cells from the middle of the lair: u to the east, v to the south.
   The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is out, needs a new `layout` in that map.js.

   layout   which laying-out this is: a save made in another starts the sea again
   seed     the dice for the ragged shore and the reefs                reefs    how much of the open water is a lone rock, 0 to 1
   lair     the ground the guardian is fought on, from lairs.js
   islands  which island (ISLANDS, below) and where its middle is
   water    what is put in the open water: the letter (caves.js has the legend) and where */
import { valueNoise } from './compose.js';
import { LAIRS } from './lairs.js';
import { LIGHTHOUSE_CH } from './tuning.js';

const ACROSS = 34, UP = 35, DOWN = 37, SHORE = { u: 31, v: 31, south: 1 };   // how far the map reaches from the middle, and the shore: an oval, a little to the south
const CLEAR = 1.6, QUIET = 11;   // cells: no reef so near a way between two lighthouses; nor so near the lair's door, south of it

/* The islands, as ASCII art. No bark stands within three cells of a cage: what is shot at there should not have anything to hide behind.
   The legend is that of caves.js, and besides:
     ?  left as the sea has it
     i  a lighthouse: shoot it to light it      q  a lighthouse within the Big Dark's breath: lit, it gutters */
export const ISLANDS = {
  // where the ship starts: a cove in the south shore, open to the north, with the first lighthouse at its mouth
  harbour: [
    '?.....i.....?',
    '#...........#',
    '#...f...f...#',
    '##.........##',
    '?#..h.S....#?',
    '?##.......##?',
    '??#########??',
  ],
  // moss and loose fireflies round a lighthouse. The spitters that wait beyond it show what its light is worth
  glade: [
    '?....##.?',
    '.....f...',
    '.#.h.....',
    '.#..i..h.',
    '..f......',
    '.#..f....',
    '??.....??',
  ],
  // two cages inside the lighthouse's light
  camp: [
    '?.......##?',
    '...F.......',
    '.........f.',
    '..c..i.....',
    '#......F...',
    '#..........',
    '?.........?',
  ],
  // bark either side of a lighthouse. What sleeps beyond it is put in the water, far enough off that a ship can wake by the lighthouse in peace
  shelf: [
    '?..##......',
    '......f....',
    '.#.........',
    '.#c..i.....',
    '.f.......#.',
    '......F..#.',
    '??.h......?',
  ],
  // behind the lair: two lighthouses in its breath, a cage by each and one in the dark between them
  twins: [
    '??.............??',
    '?...............?',
    '....F.......F....',
    '....q.......q....',
    '........F........',
    '?.......p.......?',
    '??...#.....#...??',
  ],
  ledge: [
    '......##..?',
    '....f......',
    '.........#.',
    '.....i..c#.',
    '.#.......f.',
    '.#..F......',
    '?......h.??',
  ],
  // two cages out in the dark, either side of the lighthouse's light
  outpost: [
    '??.........??',
    '?.........F.?',
    '.............',
    '...f.........',
    '......i....c.',
    '.#...........',
    '.#........#..',
    '?.F.......#.?',
    '??.........??',
  ],
  dell: [
    '?.##....?',
    '...f.....',
    '.....h.#.',
    '.h..i..#.',
    '......f..',
    '....f..#.',
    '?......??',
  ],
  // off the ways the lighthouses show: a gem, and what keeps it
  nursery: [
    '?...?',
    '.#A..',
    '.#f.H',
    '.....',
    '?...?',
  ],
  hoard: [
    '?...?',
    '.L.#.',
    '..Ek.',
    '.f.L.',
    '?...?',
  ],
};

// of these places, the two nearest to each, by their place in the list. The lighthouses of a sea show each other the way like this
export function nearestTwo(places) {
  return places.map((p, k) => places.map((q, j) => [Math.hypot(q.x - p.x, q.y - p.y), j]).filter(([, j]) => j !== k).sort((a, b) => a[0] - b[0]).slice(0, 2).map(([, j]) => j));
}

export function composeIslands(W) {
  const cols = ACROSS * 2 + 1, rows = UP + DOWN + 1, g = Array.from({ length: rows }, () => Array(cols).fill('#')), noise = valueNoise(W.seed), taken = new Set();
  const inMap = (u, v) => Math.abs(u) < ACROSS && v > -UP && v < DOWN, set = (u, v, ch) => { g[UP + v][ACROSS + u] = ch; }, get = (u, v) => inMap(u, v) ? g[UP + v][ACROSS + u] : '#';
  const each = f => { for (let v = -UP + 1; v < DOWN; v++) for (let u = -ACROSS + 1; u < ACROSS; u++) f(u, v); };

  // the water: an oval with a ragged shore
  each((u, v) => { const e = ((u + .5) / SHORE.u) ** 2 + ((v + .5 - SHORE.south) / SHORE.v) ** 2; if (e + (noise(u / 3.1 + 40, v / 3.1 + 40) - .5) * .16 < 1) set(u, v, '.'); });
  // the lair, with the middle line of its nest on the middle line of the sea. Its door is at the bottom
  const lair = LAIRS[W.lair].map, lu = -lair[0].length / 2, lv = -8;
  lair.forEach((line, r) => [...line].forEach((ch, c) => { if (ch !== '?') { set(lu + c, lv + r, ch); taken.add(`${lu + c},${lv + r}`); } }));

  const claim = (u, v, what) => { const k = `${u},${v}`; if (taken.has(k) || !inMap(u, v)) throw new Error(`${what} does not fit where it is put`); taken.add(k); };
  // the islands, each with its middle where it is put
  (W.islands || []).forEach(({ island, at: [u0, v0] }) => {
    const art = ISLANDS[island], left = u0 - (art[0].length - 1) / 2, top = v0 - (art.length - 1) / 2;
    art.forEach((line, r) => [...line].forEach((ch, c) => { if (ch === '?') return; claim(left + c, top + r, `the ${island} at ${u0},${v0}`); set(left + c, top + r, ch); }));
  });
  // what is in the open water
  (W.water || []).forEach(({ put, at: [u, v] }) => { claim(u, v, `'${put}' at ${u},${v}`); set(u, v, put); });

  // the reefs: lone rocks in the open water, none of them in a way between two lighthouses, on the water before the lair's door, or against anything else
  const houses = []; each((u, v) => { if (LIGHTHOUSE_CH.includes(get(u, v))) houses.push({ x: u, y: v }); });
  const ways = nearestTwo(houses).flatMap((two, k) => two.map(j => [houses[k], houses[j]]));
  const toWay = (u, v) => Math.min(...ways.map(([a, b]) => { const wx = b.x - a.x, wy = b.y - a.y, t = Math.max(0, Math.min(1, ((u - a.x) * wx + (v - a.y) * wy) / (wx * wx + wy * wy))); return Math.hypot(u - a.x - wx * t, v - a.y - wy * t); }));
  const open = (u, v) => get(u, v) === '.' && !taken.has(`${u},${v}`), alone = (u, v) => [-1, 0, 1].every(dv => [-1, 0, 1].every(du => (!du && !dv) || open(u + du, v + dv)));
  const reefs = []; each((u, v) => { if (open(u, v) && alone(u, v) && noise(u * 1.9 + 7, v * 1.9 + 7) < W.reefs && toWay(u, v) > CLEAR && !(Math.abs(u) < 4 && v > 0 && v < lair.length + QUIET)) reefs.push([u, v]); });
  reefs.forEach(([u, v]) => { if (alone(u, v)) set(u, v, '#'); });   // no two of them touch, so none shuts anything in
  return g.map(r => r.join(''));
}
