/* The Heart of the Dark is a climb: three stretches one above another, a lock between each that opens when every firefly below it is aboard and shuts
   behind the ship, and the crown at the top, where the last Big Dark is fought. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrongWithMap } from '../check-seas.mjs';
import { STRETCHES, locksOf } from '../../ship/content/climb.js';
import { layOut, seaDef } from '../../ship/content/journey.js';
import { LAIRS } from '../../ship/content/lairs.js';
import heartwood from '../../ship/content/seas/heartwood/sea.js';
import { CELL, FIREFLY, STATION } from '../../ship/content/tuning.js';
import { riseBoss, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { isSolid, los, solidAt } from '../../ship/rules/sea.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, still } from './sea.mjs';

const MAP = layOut(heartwood.map), ROWS = MAP.length, COLS = MAP[0].length, LOCKS = locksOf(heartwood.map), RING = 720;
const at = (c, r) => (MAP[r] || '')[c] || '#', rowOf = ch => MAP.findIndex(r => r.includes(ch)), count = chars => [...MAP.join('')].filter(ch => chars.includes(ch)).length;
// the Heart with nothing in the water and nobody about to speak
function climb() {
  const st = newState('heartwood'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.spores.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; return st;
}
// the sea goes on for so long with nobody at a station, the ship held where it is. Gives the names of the events heard
function run(st, seconds = .1) {
  const heard = [], held = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) { step(st, [still, still], DT); Object.assign(st.ship, held, { vx: 0, vy: 0 }); st.scene.length = 0; heard.push(...st.events); st.events.length = 0; }
  return heard;
}
const lockY = (st, g) => Math.min(...st.lv.doors.filter(d => d.g === g).map(d => d.r)) * CELL, below = (st, g) => st.ff.filter(f => f.y > lockY(st, g));
const gather = (st, g, but = []) => below(st, g).forEach(f => { if (!but.includes(f)) f.status = FIREFLY.ABOARD; });
const sail = (st, c, r) => Object.assign(st.ship, { x: (c + .5) * CELL, y: (r + .5) * CELL, vx: 0, vy: 0 });
// the cells a ship can get to from a cell, through water at least two cells wide, with the doors of these letters shut
function reach(from, shut = '') {
  const open = (c, r) => !'#'.includes(at(c, r)) && !shut.includes(at(c, r));
  const wide = (c, r) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dc, dr]) => open(c + dc, r + dr) && open(c + dc + 1, r + dr) && open(c + dc, r + dr + 1) && open(c + dc + 1, r + dr + 1));
  const seen = new Set(), todo = [from];
  while (todo.length) { const [c, r] = todo.pop(), k = `${c},${r}`; if (seen.has(k) || !open(c, r) || !wide(c, r)) continue; seen.add(k); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return seen;
}
const START = [MAP[rowOf('S')].indexOf('S'), rowOf('S')];

test('the Heart of the Dark is laid out whole: every firefly, the nest and the guardian can be reached, and no lock is locked behind itself', () => {
  assert.equal(LOCKS, 'xyz'); assert.deepEqual(wrongWithMap(MAP, LOCKS), []);
  assert.equal(seaDef('heartwood').map.join('\n'), MAP.join('\n'));
});

test('it is one climb and not a field: tall and narrow, from the start at the bottom to the nest at the top', () => {
  assert.ok(ROWS > COLS * 3, `${COLS} wide and ${ROWS} tall`); assert.ok(rowOf('S') > ROWS - 6); assert.ok(rowOf('N') < 12);
  assert.ok(count('fgF') >= 12 && count('fgF') <= 18, `${count('fgF')} fireflies`);
});

test('every firefly, crystal and beacon is on water two cells wide all the way from the start', () => {
  const seen = reach(START);
  MAP.forEach((row, r) => [...row].forEach((ch, c) => { if ('fFcB'.includes(ch)) assert.ok(seen.has(`${c},${r}`), `the '${ch}' at ${c},${r} is up a way too narrow to fly`); }));
});

test('each lock is right across the way: with it shut there is no way up, and a crystal is the first thing above it', () => {
  for (const L of LOCKS.toUpperCase()) {
    const r = rowOf(L), seen = reach(START, L);
    assert.ok(![...seen].some(k => +k.split(',')[1] < r), `there is a way round lock ${L}`);
    assert.ok(MAP[r - 1].includes('c'), `no crystal above lock ${L}`);
  }
  assert.equal(count('ojOJ'), 0, 'a door that shuts again could shut the ship in'); assert.equal(count('m'), 0, 'a magpie could carry a firefly over a lock');
});

test('the map of each stretch holds what one sea had and nothing of the other two: carapaces only in the Combs, streams and siphons only in the Race, caged fireflies only in the Dim, and none of them in the still water before the guardian', () => {
  const has = (name, chars) => [...STRETCHES[name].join('')].filter(ch => chars.includes(ch)).length;
  assert.ok(has('combs', 'C') >= 3 && has('race', 'C') === 0 && has('dim', 'C') === 0);
  assert.ok(has('race', '<>') > 60 && has('race', 'Q') === 2 && has('combs', '<>^_Q') === 0 && has('dim', '<>^_Q') === 0);
  assert.ok(has('dim', 'F') >= 3 && has('combs', 'F') === 0 && has('race', 'F') === 0);
  assert.equal(has('still', 'CQFLkwbpd'), 0, 'the water before the guardian is not calm'); assert.ok(has('still', 'h') >= 1);
});

test('a lock stays shut while a firefly below it is still out, and opens when the last of them is aboard', () => {
  const st = climb(), last = below(st, 'x')[0]; assert.equal(below(st, 'x').length, 5);
  gather(st, 'x', [last]); run(st); assert.equal(st.doorOpen.x, false);
  last.status = FIREFLY.ABOARD; const heard = run(st);
  assert.equal(st.doorOpen.x, true); assert.deepEqual(heard.filter(e => e.e === 'door').map(e => e.g), ['x']); assert.equal(st.doorOpen.y, false);
});

test('a lock shuts behind the ship, lights the crystal above it, and there is no way back down', () => {
  const st = climb(), r = rowOf('X'); gather(st, 'x'); sail(st, 12, r + 2); run(st); assert.equal(st.doorOpen.x, true);
  sail(st, 14, r); run(st); assert.equal(st.doorOpen.x, true, 'it shut on a ship that was in it');
  sail(st, 14, r - 2); const heard = run(st).map(e => e.e);
  assert.equal(st.doorOpen.x, false); assert.ok(heard.includes('lockshut')); assert.ok(heard.includes('checkpoint'));
  assert.ok(isSolid(st, 12, r)); assert.deepEqual([st.cp.x, st.cp.y], [12.5 * CELL, (r - .5) * CELL]);
  st.ship.inv = 0; st.ship.light = 0; run(st, .05); assert.ok(st.ship.y < r * CELL, 'a ship that went dark woke below the lock');
});

test('a ship carried back below a lock finds it open again: nobody is ever shut out of the way up', () => {
  const st = climb(), r = rowOf('X'); gather(st, 'x'); sail(st, 14, r - 2); run(st); assert.equal(st.doorOpen.x, false);
  sail(st, 12, r + 3); run(st); assert.equal(st.doorOpen.x, true);
});

test('the water between the second lock and the third is dim, and no other water is', () => {
  const st = climb(), dim = r => { sail(st, 12, r); run(st, .05); return st.dim; };
  assert.equal(dim(rowOf('S')), false); assert.equal(dim(rowOf('X') - 3), false);
  assert.equal(dim(rowOf('Y') - 3), true); assert.equal(dim(rowOf('Z') + 3), true);
  assert.equal(dim(rowOf('Z') - 3), false); assert.equal(dim(rowOf('B')), false);
});

test('a copilot at the helm does not make for the gem in the vault of the Combs while its door is shut, though it is the nearest thing', () => {
  const st = climb(), vault = st.lv.gems.reduce((a, g) => Math.abs(g.x - 12 * CELL) < Math.abs(a.x - 12 * CELL) ? g : a), room = st.ff.reduce((a, f) => from(f, vault) < from(a, vault) ? f : a);
  st.ff.forEach(f => { if (f.y >= room.y) f.status = FIREFLY.ABOARD; }); Object.assign(st.ship, { x: room.x + 2 * CELL, y: room.y, vx: 0, vy: 0 }); run(st); copilot.reset();
  assert.equal(st.doorOpen.u, false); assert.equal(copilot.findPath(st, vault.x, vault.y), null, 'the vault is not shut in');
  const goal = copilot.objective(st); assert.ok(copilot.findPath(st, goal.x, goal.y), `it makes for the ${goal.why} at ${Math.floor(goal.x / CELL)},${Math.floor(goal.y / CELL)}, which it cannot get to`);
  st.doorOpen.u = true; st.beacon.fill(1); copilot.reset(); st.time += 2;
  const then = copilot.objective(st); assert.deepEqual([then.why, then.x, then.y], ['gem', vault.x, vault.y], 'with the door open it is worth having');
});

test('a copilot at the helm in the Race does not sit under the shut door for the firefly beyond it: it makes for the beacon', () => {
  const st = climb(), door = rowOf('V'); gather(st, 'x', []); st.ff.forEach(f => { if (f.y > door * CELL) f.status = FIREFLY.ABOARD; });   // everything below the door is aboard
  sail(st, 14, door + 1); run(st); copilot.reset();
  const goal = copilot.objective(st), beacon = st.lv.beacons.find(b => b.g === 'v');
  assert.equal(goal.why, 'beacon', `it makes for the ${goal.why} at ${Math.floor(goal.x / CELL)},${Math.floor(goal.y / CELL)}`); assert.ok(from(goal, beacon) < 2 * CELL);
});

test('a copilot at a light with a cage behind the ship crosses to the other light, and opens it', () => {
  const st = climb(), k = st.lv.cages.findIndex(c => !isSolid(st, Math.floor(c.x / CELL) + 2, Math.floor(c.y / CELL))), cage = st.lv.cages[k];
  Object.assign(st.ship, { x: cage.x + 2 * CELL, y: cage.y, vx: 0, vy: 0, a: 0 });   // the cage is dead astern
  st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset();
  const held = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < 12 * 60 && !st.cages[k].open; i++) { step(st, [still, { ...copilot.update(st, DT), h: 1, d: 0 }], DT); Object.assign(st.ship, held, { vx: 0, vy: 0, a: 0 }); st.scene.length = 0; st.events.length = 0; st.enemies.length = 0; }
  assert.ok(st.cages[k].open, `it sat at station ${st.crew[1].station} and the cage has ${st.cages[k].hp} left`);
});

test('a copilot at the helm does not make for a firefly beyond a lock that is shut', () => {
  const st = climb(), r = rowOf('X'), far = below(st, 'x').reduce((a, f) => f.y > a.y && f.x < 8 * CELL ? f : a);
  gather(st, 'x', [far]); sail(st, 12, r + 2); run(st); copilot.reset();
  const goal = copilot.objective(st); assert.ok(goal.y > r * CELL, `it makes for ${Math.floor(goal.x / CELL)},${Math.floor(goal.y / CELL)}, above the lock`);
});

// the one at the light keeps it on the beacon; the one at the helm leans up the stream, or does nothing
function lightRaceBeacon(helm) {
  const st = climb(), k = st.lv.beacons.findIndex(b => b.g === 'v'), b = st.lv.beacons[k]; st.crew[1].station = STATION.FRONT_LIGHT;
  Object.assign(st.ship, { x: b.x + 5 * CELL, y: b.y, vx: 0, vy: 0, a: Math.PI });
  for (let i = 0; i < 12 * 60 && st.beacon[k] < 1; i++) { const d = Math.hypot(b.x - st.ship.x, b.y - st.ship.y) || 1; step(st, [helm, { x: (b.x - st.ship.x) / d, y: (b.y - st.ship.y) / d, h: 1, d: 0 }], DT); st.events.length = 0; st.scene.length = 0; }
  return { st, lit: st.beacon[k] };
}

test('two can light the beacon of the Race: one holds the ship against the stream while the other shoots up it. Nobody holding, the ship is carried off first', () => {
  const held = lightRaceBeacon({ ...still, x: -.75, h: 1 }); assert.ok(held.lit >= 1, `after twelve seconds it is ${(held.lit * 100).toFixed(0)}% lit`); assert.equal(held.st.doorOpen.v, true);
  assert.ok(lightRaceBeacon(still).lit < 1, 'nobody had to hold the ship');
});

test('a copilot at a light lights the beacon of the Race, and does not shoot at a mine that lies behind the rock', () => {
  const st = climb(), k = st.lv.beacons.findIndex(b => b.g === 'v'), b = st.lv.beacons[k], held = { x: b.x + 3 * CELL, y: b.y };
  Object.assign(st.ship, held, { vx: 0, vy: 0, a: Math.PI }); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset();
  const mine = spawnEnemy(st, 'mine', b.x + 2 * CELL, b.y + 3.7 * CELL); assert.ok(!los(st, held.x, held.y, mine.x, mine.y) && !solidAt(st, mine.x, mine.y), 'the mine is not behind the rock');
  for (let i = 0; i < 8 * 60 && st.beacon[k] < 1; i++) { step(st, [still, { ...copilot.update(st, DT), h: 1, d: 0 }], DT); Object.assign(st.ship, held, { vx: 0, vy: 0, a: Math.PI }); st.scene.length = 0; st.events.length = 0; }
  assert.ok(st.beacon[k] >= 1, `after eight seconds it is ${(st.beacon[k] * 100).toFixed(0)}% lit, with the copilot at station ${st.crew[1].station}`);
});

// the crown, and the ring of roots round it
const crown = () => { const st = climb(); st.bossSpawned = true; riseBoss(st); return { st, lv: st.lv, ring: st.arena }; };
const from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

test('all of the crown is inside the ring of roots: its hall, its four stumps, its moss and the nest; only the way in crosses the ring', () => {
  const { st, lv, ring } = crown();
  for (let r = 0; r < LAIRS.crown.map.length; r++) for (let c = 0; c < COLS; c++) {
    const p = { x: (c + .5) * CELL, y: (r + .5) * CELL }, way = Math.abs(p.x - lv.boss.x) < 2 * CELL && p.y > lv.boss.y + 5 * CELL;
    if (!isSolid(st, c, r) && !way) assert.ok(from(p, ring) < RING - 30, `the water at ${c},${r} is ${from(p, ring).toFixed(0)} from the middle of the ring`);
  }
  assert.ok(from(lv.nestC, ring) < 130); assert.equal(lv.moss.filter(m => from(m, ring) < RING).length, 2);
  const stumps = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => ({ x: ring.x + sx * 3 * CELL, y: lv.boss.y - CELL + sy * 2.5 * CELL }));
  for (const p of stumps) assert.ok(solidAt(st, p.x, p.y), 'a stump is missing');
  assert.deepEqual([lv.boss.x % CELL, lv.nestC.x], [0, lv.boss.x], 'the guardian does not rise on the middle line of the crown');
});

test('a ship that goes dark in the crown wakes on the still water below the ring, above the last lock', () => {
  const { st, ring } = crown(); assert.ok(!solidAt(st, ring.ex, ring.ey), 'the way back in starts in the bark');
  assert.ok(ring.ey > ring.y + RING && ring.ey < rowOf('Z') * CELL);
});

test('a lair is as wide as it is marked, and the crown has a middle line', () => {
  const { map } = LAIRS.crown; assert.equal(new Set(map.map(r => r.length)).size, 1); assert.equal(map[0].length % 2, 0);
});
