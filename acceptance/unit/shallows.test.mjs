/* The Shallows is a river mouth: a channel up to a lagoon with three coves off it. The crew learns the ship there, one thing at a time. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrongWithMap } from '../check-seas.mjs';
import { layOut, seaDef } from '../../ship/content/journey.js';
import shallows from '../../ship/content/seas/shallows/sea.js';
import { CELL } from '../../ship/content/tuning.js';
import { riseBoss } from '../../ship/rules/combat.js';
import { solidAt } from '../../ship/rules/sea.js';
import { step } from '../../ship/rules/step.js';
import { DT, quietSea, still } from './sea.mjs';

const MAP = layOut(shallows.map), ROWS = MAP.length, COLS = MAP[0].length, at = (c, r) => (MAP[r] || '')[c] || '#';
const find = ch => { const out = []; MAP.forEach((row, r) => [...row].forEach((x, c) => { if (x === ch) out.push({ c, r }); })); return out; };
const S = find('S')[0], NEST = find('N'), MID = { c: NEST.reduce((s, n) => s + n.c, 0) / NEST.length + .5, r: NEST.reduce((s, n) => s + n.r, 0) / NEST.length + 1.5 };
const fromMid = (c, r) => Math.hypot(c + .5 - MID.c, r + .5 - MID.r);
// the waters that are left when the lagoon is taken out of the map: each with its cells, and how far each cell is from where that water was entered
function waters(lagoon = 9.5) {
  const seen = new Map(), out = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (at(c, r) === '#' || fromMid(c, r) < lagoon || seen.has(`${c},${r}`)) continue;
    const cells = [], todo = [[c, r]]; seen.set(`${c},${r}`, 1);
    while (todo.length) { const [x, y] = todo.shift(); cells.push({ c: x, r: y, ch: at(x, y) }); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (at(x + dx, y + dy) !== '#' && fromMid(x + dx, y + dy) >= lagoon && !seen.has(k)) { seen.set(k, 1); todo.push([x + dx, y + dy]); } } }
    out.push(cells);
  }
  return out;
}
const WATERS = waters(), CHANNEL = WATERS.find(w => w.some(z => z.ch === 'S')), COVES = WATERS.filter(w => w !== CHANNEL);
const holds = (water, chars) => water.filter(z => chars.includes(z.ch)).length;
const coveOn = side => COVES.find(w => { const u = w.reduce((s, z) => s + z.c, 0) / w.length - MID.c, v = w.reduce((s, z) => s + z.r, 0) / w.length - MID.r; return side === 'west' ? u < -10 : side === 'east' ? u > 10 : v < -10; });

test('the Shallows is laid out whole: every firefly, the nest and the guardian can be reached', () => {
  assert.deepEqual(wrongWithMap(MAP), []);
  assert.equal(seaDef('shallows').map.join('\n'), MAP.join('\n'));
});

test('it is a river mouth and not a field with caves: about half the size it was, with a lagoon and three coves off it', () => {
  assert.ok(COLS * ROWS > 4200 && COLS * ROWS < 5700, `${COLS}x${ROWS} cells`);   // it was 126 by 81
  assert.equal(COVES.length, 3, 'taking the lagoon away leaves the channel and three coves');
  for (const side of ['west', 'north', 'east']) assert.ok(coveOn(side), `no cove to the ${side}`);
  const all = MAP.join(''), count = chars => [...all].filter(ch => chars.includes(ch)).length;
  assert.ok(count('fgF') >= 12 && count('fgF') <= 18, `${count('fgF')} fireflies`);
});

test('on the way up the channel the crew meets one thing at a time: a firefly, one wisp, a firefly, a barnacle, a firefly, a gem, and then a crystal', () => {
  const far = z => Math.hypot(z.c - S.c, z.r - S.r) + (S.r - z.r);   // the channel runs up the map, so what is higher is later
  const met = CHANNEL.filter(z => !'.Sh'.includes(z.ch)).sort((a, b) => far(a) - far(b)).map(z => z.ch).join('');
  assert.equal(met, 'fafkfMc');
  assert.equal(holds(CHANNEL, 'wbpmsLCQHWd'), 0, 'nothing else lives in the channel');
});

test('the one wisp of the channel comes alone', () => {
  const st = quietSea(), wave = st.lv.waves.find(w => w.type === 'a'); st.introT = 0; st.ambientT = 1e6;
  Object.assign(st.ship, { x: wave.x, y: wave.y });
  step(st, [still, still], DT);
  assert.deepEqual(st.enemies.map(e => e.type), ['wisp']); assert.equal(st.queue.length, 0);
});

test('the channel is never cramped: it is five cells of water across all the way up, and so is the neck of every cove', () => {
  for (let r = S.r - 2; r > MID.r + 10; r--) { const wide = CHANNEL.filter(z => z.r === r).length; assert.ok(wide >= 5, `row ${r} of the channel is ${wide} across`); }
  assert.ok([8, 9].every(n => [[-n, 0], [n, 0], [0, -n]].every(([u, v]) => [-2, -1, 0, 1, 2].every(k => at(Math.floor(MID.c) + u + (v ? k : 0), Math.floor(MID.r) + v + (u ? k : 0)) !== '#'))), 'a neck is less than five across');
});

test('each cove is one lesson: wisps in the west, barnacles and spitters in the north, hunters and a lurker in the east, and fireflies in all three', () => {
  const west = coveOn('west'), north = coveOn('north'), east = coveOn('east');
  assert.ok(holds(west, 'w') >= 2 && !holds(west, 'bpkL'), 'the west cove'); assert.ok(holds(north, 'k') >= 3 && holds(north, 'p') && !holds(north, 'wbL'), 'the north cove');
  assert.ok(holds(east, 'b') >= 2 && holds(east, 'L') && !holds(east, 'wpk'), 'the east cove');
  for (const cove of COVES) assert.ok(holds(cove, 'f') >= 4, 'a cove with fewer than four fireflies');
});

test('the west cove keeps a gem in its far shore behind a door, and a beacon back by the isle wants a light held on it', () => {
  const st = quietSea(), west = coveOn('west'), gem = find('A')[0];
  assert.equal(st.lv.beacons.length, 1); assert.equal(holds(west, 'u'), 1); assert.equal(st.lv.doors.length, 2);
  const seen = new Set([`${S.c},${S.r}`]), todo = [[S.c, S.r]];   // everywhere a ship can go while the door is shut
  while (todo.length) { const [x, y] = todo.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!'#U'.includes(at(x + dx, y + dy)) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); } } }
  assert.ok(!seen.has(`${gem.c},${gem.r}`), 'the gem can be had without opening the door');
  assert.ok(find('f').every(f => seen.has(`${f.c},${f.r}`)), 'a firefly is behind the door');
});

test('that gem is in the shore and not in an isle: all the water about it is out past its door, so nothing is left stuck behind its walls', () => {
  const gem = find('A')[0], doors = find('U'), door = { c: doors.reduce((s, z) => s + z.c, 0) / doors.length, r: doors.reduce((s, z) => s + z.r, 0) / doors.length };
  const out = Math.abs(door.c - gem.c) > Math.abs(door.r - gem.r) ? { c: Math.sign(door.c - gem.c), r: 0 } : { c: 0, r: Math.sign(door.r - gem.r) };   // the way out of the door
  const seen = new Set([`${S.c},${S.r}`]), todo = [[S.c, S.r]];
  while (todo.length) { const [x, y] = todo.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!'#U'.includes(at(x + dx, y + dy)) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); } } }
  const behind = [...seen].map(k => k.split(',').map(Number)).filter(([c, r]) => Math.hypot(c - gem.c, r - gem.r) < 7 && (c - door.c) * out.c + (r - door.r) * out.r < -.6);
  assert.deepEqual(behind, [], 'there is water behind the walls of the place the gem is in');
});

test('a ship at the start has open water to fly into on either hand', () => {
  for (const dc of [-1, 1, 2, 3]) assert.notEqual(at(S.c + dc, S.r), '#', `rock ${dc} from the start`);
});

test('the lagoon is the guardian\'s ground: the nest in the middle of it, three standing stones round the nest, glow moss, and no firefly', () => {
  const st = quietSea(); riseBoss(st); const A = st.arena, away = p => Math.hypot(p.x - A.x, p.y - A.y);
  let stones = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (at(c, r) === '#' && away({ x: (c + .5) * CELL, y: (r + .5) * CELL }) < 560) stones++;
  assert.equal(stones, 3);
  assert.ok(st.lv.moss.filter(m => away(m) < A.r - 60).length >= 2, 'glow moss inside the ring');
  assert.ok(st.lv.fireflies.every(f => away(f) > A.r + 120), 'a firefly in the lagoon would close the ring the moment it was taken');
  assert.ok(away(st.lv.nestC) < 200, 'the nest is not in the middle');
});

test('there is a crystal on every way into the lagoon, and a ship that goes dark in the ring wakes in water', () => {
  const st = quietSea(); riseBoss(st); const A = st.arena, away = p => Math.hypot(p.x - A.x, p.y - A.y);
  assert.equal(st.lv.checkpoints.length, 4); assert.ok(st.lv.checkpoints.every(c => away(c) > A.r && away(c) < A.r + 500));
  assert.equal(solidAt(st, A.ex, A.ey), false); assert.equal(solidAt(st, A.x, A.y + 300), false);
});
