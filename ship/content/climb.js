/* A sea's map, built from its settings, for a sea that is a climb: one way, bottom to top, in stretches laid one above another, and the guardian's lair at the top.
   Between two stretches there is a lock: a door right across the way. It opens when every firefly below it is aboard, and shuts behind the ship (ship/rules/climb.js).
   Just above each lock is a crystal, so a ship that goes dark wakes in the stretch it had reached.
   The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is out, needs a new `layout` in that map.js.

   layout   which laying-out this is: a save made in another starts the sea again
   lair     the ground the guardian is fought on, from lairs.js: the top of the climb
   climb    what lies below the lair, from the top down: the name of a stretch, or the letter of a lock's door (X, Y, Z)
   dusk     the two locks between which the water is dim */
import { LAIRS } from './lairs.js';

const WIDTH = 26;

/* The stretches, as ASCII art, each flown bottom to top. The legend is that of caves.js. Every one is 26 cells wide, and its way in and its way out are
   the four cells in the middle of its bottom and top rows. */
export const STRETCHES = {
  // the last calm water: moss, and room to turn round in before the lair
  still: [
    '###########....###########',
    '##########......##########',
    '#########..h.....#########',
    '#########........#########',
    '##########......##########',
    '###########....###########',
  ],
  // the Night Sea again: little light, fireflies in cages and what guards them, things that wait in the dark
  dim: [
    '###########....###########',
    '#########........#########',
    '######..F...........######',
    '####......##....L....#####',
    '###.......##..........####',
    '###..h.........##..F..####',
    '###............##.....####',
    '####....d..............###',
    '####.........##........###',
    '###..F.......##....h...###',
    '###....L..........w....###',
    '####..........##.....F.###',
    '#####.........##......####',
    '#######..............#####',
    '#########........#########',
    '###########....###########',
  ],
  // Undertow again: three streams across the way, a siphon at the end of two of them, and a beacon that can only be lit from the stream
  race: [
    '###########....###########',
    '########..........########',
    '########....f.....########',
    '###########VVVV###########',
    '########>>>>>>>>>>########',
    '########>>>>>>>>>>.....###',
    '###v>>>>>>>>>>>>>>...Q.###',
    '###.>>>>>>>>>>>>>>.....###',
    '########>>>>>>>>>>.....###',
    '########...............###',
    '#####.......f.....########',
    '##......<<<<<<<<<<########',
    '##.Q.f..<<<<<<<<<<########',
    '##......<<<<<<<<<<########',
    '##......<<<<<<<<<<########',
    '##................########',
    '########.....b.......#####',
    '########>>>>>>>>>>...#####',
    '########f>>>>>>>>>.h.#####',
    '########>>>>>>>>>>...#####',
    '########..........########',
    '#########........#########',
    '###########....###########',
  ],
  // the Warrens again: a honeycomb of small rooms with two ways up through it, and the carapaces that live in them. The fireflies are up the left, a gem up the right,
  // and a vault in the middle opens from the hall at the top
  combs: [
    '###########....###########',
    '##########.....###########',
    '##########..f..###########',
    '##########.....###########',
    '##########..#..###########',
    '#######..........u########',
    '#######..C...b..f.########',
    '#######...........########',
    '#######..#UU####..########',
    '####.....#.....#.....#####',
    '####..f.k#.M.h.#..C.E#####',
    '####.....#.....#.....#####',
    '#######..#######..########',
    '#######.....#.....########',
    '#######..C..#..w..########',
    '#######.....#.....########',
    '##########..#..###########',
    '####.....#.....###########',
    '####L.f........###########',
    '####...........###########',
    '###########....###########',
  ],
  // where the ship starts: nothing here but the first firefly
  foot: [
    '###########....###########',
    '##########......##########',
    '#########...f....#########',
    '#########........#########',
    '##########......##########',
    '##########..S...##########',
    '###########....###########',
    '##########################',
  ],
};

// a lock, with the crystal just above it
const lock = letter => ['###########.c..###########', `###########${letter.repeat(4)}###########`];
const isLock = part => part.length === 1;

// the doors of a climb that are locks, as the letters of their groups, from the bottom up
export const locksOf = settings => (settings.climb || []).filter(isLock).reverse().join('').toLowerCase();

export function composeClimb(W) {
  const lair = LAIRS[W.lair].map, pad = '#'.repeat((WIDTH - lair[0].length) / 2);
  const rows = [...lair.map(r => pad + r.replace(/\?/g, '#') + pad), ...W.climb.flatMap(part => isLock(part) ? lock(part) : STRETCHES[part])];
  for (const [r, row] of rows.entries()) if (row.length !== WIDTH) throw new Error(`row ${r} of the climb is ${row.length} cells wide, not ${WIDTH}`);
  return rows;
}
