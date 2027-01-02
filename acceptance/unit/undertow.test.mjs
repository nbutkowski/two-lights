/* Undertow is two gyres round an eye: what the water does with a ship there, and that the sea can be finished. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrongWithMap } from '../check-seas.mjs';
import { layOut, seaDef } from '../../ship/content/journey.js';
import undertow from '../../ship/content/seas/undertow/sea.js';
import { CELL, FIREFLY, SHIP_MAX, STATION } from '../../ship/content/tuning.js';
import { riseBoss, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { curAt, los, solidAt } from '../../ship/rules/sea.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, still } from './sea.mjs';

const MAP = layOut(undertow.map), ROWS = MAP.length, COLS = MAP[0].length, MID = { c: (COLS - 1) / 2, r: (ROWS - 1) / 2 };
// how far out a cell is, counted in cells from the middle: the tracks of a gyre are the cells that are equally far
const out = (c, r) => Math.max(Math.abs(c - MID.c), Math.abs(r - MID.r)), at = (c, r) => (MAP[r] || '')[c] || '#';
const cellOf = p => ({ c: Math.floor(p.x / CELL), r: Math.floor(p.y / CELL) }), outOf = p => out(cellOf(p).c, cellOf(p).r);
// Undertow with nothing in the water but the water, and the ship set down in a cell
function stream(c, r) {
  const st = newState('undertow'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM;
  Object.assign(st.ship, { x: (c + .5) * CELL, y: (r + .5) * CELL, vx: 0, vy: 0 }); return st;
}
// the sea goes on for so many seconds with the helm pushed one way, or left alone; `each` sees the ship after every step and may stop it
function drift(st, seconds, push = still, each = () => false) { for (let i = 0; i < seconds * 60; i++) { step(st, [push, still], DT); st.events.length = 0; if (each(st.ship)) return true; } return false; }
const side = p => { const u = p.x / CELL - MID.c - .5, v = p.y / CELL - MID.r - .5; return Math.abs(v) >= Math.abs(u) ? (v < 0 ? 'top' : 'bottom') : (u < 0 ? 'left' : 'right'); };
// a cell of the stream on the left of the middle, so many tracks in from the shore side of a gyre whose tracks run from `from` to `to` cells out
const leftOf = n => ({ c: MID.c - n, r: MID.r });
const OUTER = { in: 27, out: 33 }, INNER = { in: 14, out: 19 };

test('Undertow is laid out whole: every firefly, the nest and the guardian can be reached, and nothing is locked behind itself', () => {
  assert.deepEqual(wrongWithMap(MAP), []);
  assert.equal(seaDef('undertow').map.join('\n'), MAP.join('\n'));
});

test('it is two rings of current and not a field with caves', () => {
  const all = MAP.join(''), count = chars => [...all].filter(ch => chars.includes(ch)).length;
  assert.ok(count('<>^_') > 1500, `only ${count('<>^_')} cells of current`);
  for (const track of [OUTER.in, OUTER.out, INNER.in, INNER.out]) assert.match(at(MID.c - track, MID.r), /[<>^_]/, `no stream ${track} cells out`);
  assert.equal(at(MID.c, MID.r + 5), '.', 'the eye is not open water');
  assert.ok(count('fgF') >= 26 && count('fgF') <= 36, `${count('fgF')} fireflies`); assert.ok(count('c') >= 4, 'fewer than four crystals');
  assert.equal(count('ojOJ'), 0, 'a door that shuts again can shut the ship in');
});

test('a ship nobody steers is carried all the way round the outer gyre, clockwise, past its rocks, and never out of the stream', () => {
  const st = stream(leftOf(31).c, MID.r), seen = [];
  const round = drift(st, 200, still, ship => { const s = side(ship); if (seen[seen.length - 1] !== s) seen.push(s); assert.ok(outOf(ship) >= OUTER.in && outOf(ship) <= OUTER.out, `it left the stream on the ${s}`); return seen.length === 5; });
  assert.ok(round, `it got as far as ${seen.join(', ')}`); assert.deepEqual(seen, ['left', 'top', 'right', 'bottom', 'left']);
});

test('the inner gyre runs the other way', () => {
  const st = stream(leftOf(15).c, MID.r), seen = [];
  drift(st, 120, still, ship => { const s = side(ship); if (seen[seen.length - 1] !== s) seen.push(s); return seen.length === 5; });
  assert.deepEqual(seen, ['left', 'bottom', 'right', 'top', 'left']);
});

test('the inside track of the outer gyre goes down the Throat, and the outside track of the inner one out by the Spout', () => {
  const st = stream(MID.c - 12, MID.r - OUTER.in - 1);   // on the top, two tracks from the isle, before the Throat
  assert.ok(drift(st, 40, still, ship => outOf(ship) <= INNER.out), 'the Throat did not take it to the inner gyre');
  assert.ok(drift(st, 120, still, ship => outOf(ship) >= OUTER.in), 'the Spout did not bring it back out');
  assert.equal(side(st.ship), 'right');
});

test('a ship can hold against the stream and make way up it, slowly', () => {
  const st = stream(leftOf(30).c, MID.r), y0 = st.ship.y;   // here the stream runs up the map
  drift(st, 4, { ...still, y: 1 });
  const made = (st.ship.y - y0) / 4; assert.ok(made > 30 && made < SHIP_MAX * .6, `it made ${made.toFixed(0)} a second against the stream`);
});

test('the water by the shore is calm, so a crew can rest and look', () => {
  const st = stream(leftOf(35).c, MID.r), { x, y } = st.ship; drift(st, 3);
  assert.ok(Math.hypot(st.ship.x - x, st.ship.y - y) < 5);
});

test('the eye is shut until its three beacons are lit', () => {
  const st = stream(MID.c, MID.r + 5), { lv } = st, gate = lv.doors.filter(d => d.g === 'u');
  assert.equal(lv.beacons.filter(b => b.g === 'u').length, 3); assert.ok(gate.length >= 3);
  // with the gate shut, no way from the start to the eye
  const shut = new Set(), todo = [[Math.floor(lv.start.x / CELL), Math.floor(lv.start.y / CELL)]];
  while (todo.length) { const [c, r] = todo.pop(), k = `${c},${r}`; if (shut.has(k) || '#U'.includes(at(c, r))) continue; shut.add(k); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  assert.ok(!shut.has(`${MID.c},${MID.r + 5}`), 'the eye is open from the start');
  for (const b of lv.beacons) assert.ok(shut.has(`${Math.floor(b.x / CELL)},${Math.floor(b.y / CELL)}`), `beacon '${b.g}' is behind the gate`);
});

// The eye holds the Siren Mother's lair, the choir: a porch inside the eye gate, a round with her and the nest in it, and three stalls off the round, each behind a pillar
const RING = 720, from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), middle = key => { const [c, r] = key.split(',').map(Number); return { x: (c + .5) * CELL, y: (r + .5) * CELL }; };
// the cells the ship can get to from a place, without going through any that `shut` names. The eye gate is open
function reach(st, x, y, shut = () => false) {
  const seen = new Set(), todo = [[Math.floor(x / CELL), Math.floor(y / CELL)]];
  while (todo.length) { const [c, r] = todo.pop(), k = `${c},${r}`; if (seen.has(k) || at(c, r) === '#' || shut(c, r)) continue; seen.add(k); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return seen;
}
const choir = () => { const st = stream(MID.c, MID.r + 5), { lv } = st; return { st, lv, ring: { x: lv.boss.x, y: lv.boss.y - 90 } }; };

test('the Siren Mother is fought in her choir, and the only way in is from the porch inside the eye gate', () => {
  const { lv, ring } = choir(), gate = (c, r) => at(c, r) === 'U';
  const inside = reach(null, lv.boss.x, lv.boss.y, gate), porch = [...inside].map(middle).filter(p => from(p, ring) > RING);
  assert.ok(porch.length >= 12, `the porch is ${porch.length} cells of water`); for (const p of porch) assert.ok(p.y > ring.y + RING - CELL && Math.abs(p.x - ring.x) < 6 * CELL, 'the choir leaks out of the ring somewhere other than its door');
  assert.equal(lv.checkpoints.filter(c => porch.some(p => from(p, c) < 1)).length, 1, 'no crystal on the porch');
  assert.equal(lv.fireflies.filter(f => porch.some(p => from(p, f) < 1)).length, 3, 'the last three fireflies are not on the porch');
  for (const f of lv.fireflies) assert.ok(from(f, ring) > RING + 60, 'a firefly is inside the ring, where taking it would shut the roots');
  for (const k of inside) assert.ok([...'<>^_'].every(ch => at(...k.split(',').map(Number)) !== ch), 'there is a current in the eye');
});

test('all of the choir is inside the ring of roots: the round, the stalls, the nest, the moss and the places of her three trumpets', () => {
  const { st, lv, ring } = choir(), inside = [...reach(null, lv.boss.x, lv.boss.y, (c, r) => from(middle(`${c},${r}`), ring) > RING + CELL / 2)].map(middle);
  const room = inside.filter(p => Math.abs(p.x - ring.x) > 2 * CELL || p.y < lv.boss.y + 4 * CELL);   // all of it but the way in, which runs out through the ring
  assert.ok(room.length > 90, `the choir is ${room.length} cells of water`);
  for (const p of room) assert.ok(from(p, ring) < RING - 30, `the water at ${p.x},${p.y} is ${from(p, ring).toFixed(0)} from the middle`);
  assert.equal(lv.limbs.length, 3); for (const p of lv.limbs) { const d = from(p, lv.boss); assert.ok(d > 200 && d < 320, `a trumpet stands ${d.toFixed(0)} from her`); }
  assert.ok(from(lv.nestC, ring) < 100, 'the nest is not in the middle of the round'); assert.equal(lv.moss.filter(m => from(m, ring) < RING).length, 2);
  assert.equal(lv.boss.x % CELL, 0, 'she does not rise on the middle line of her choir'); assert.equal(lv.nestC.x, lv.boss.x);
  riseBoss(st); assert.equal(at(Math.floor(st.arena.ex / CELL), Math.floor(st.arena.ey / CELL)), '.', 'a ship that goes dark in the ring wakes in rock');
  assert.ok(st.arena.ey > ring.y + RING, 'it wakes inside the ring');
});

test('a pillar stands in the mouth of each stall, and a ship behind one is out of her sight', () => {
  const { st, lv, ring } = choir(), inside = reach(null, lv.boss.x, lv.boss.y, (c, r) => from(middle(`${c},${r}`), ring) > RING);
  // a pillar is rock with the choir's water on every side of it
  const rockIn = new Set(); for (const k of inside) { const [c, r] = k.split(',').map(Number); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(c + dc, r + dr) === '#') rockIn.add(`${c + dc},${r + dr}`); }
  const pillars = []; for (const k of rockIn) { if (pillars.some(p => p.has(k))) continue; const p = new Set(), todo = [k]; let wall = false; while (todo.length) { const q = todo.pop(); if (p.has(q)) continue; const [c, r] = q.split(',').map(Number); if (at(c, r) !== '#') continue; if (from(middle(q), ring) > RING) { wall = true; break; } p.add(q); todo.push(`${c + 1},${r}`, `${c - 1},${r}`, `${c},${r + 1}`, `${c},${r - 1}`); } if (!wall) pillars.push(p); }
  assert.equal(pillars.length, 3, `${pillars.length} pillars stand in the choir`);
  for (const p of pillars) {
    assert.equal(p.size, 4, 'a pillar is not two cells each way');
    const mid = [...p].map(middle).reduce((a, q) => ({ x: a.x + q.x / p.size, y: a.y + q.y / p.size }), { x: 0, y: 0 }), d = from(mid, lv.boss), behind = { x: lv.boss.x + (mid.x - lv.boss.x) * (d + 1.7 * CELL) / d, y: lv.boss.y + (mid.y - lv.boss.y) * (d + 1.7 * CELL) / d };
    assert.ok(d > 3.5 * CELL && d < 5 * CELL, `a pillar is ${d.toFixed(0)} from her`);
    assert.ok(inside.has(`${Math.floor(behind.x / CELL)},${Math.floor(behind.y / CELL)}`), 'there is no stall behind a pillar'); assert.equal(los(st, behind.x, behind.y, lv.boss.x, lv.boss.y), false, 'she can see into a stall');
  }
});

// the one at the light keeps it on a beacon, as a thumb would; the one at the helm leans up the stream, or does nothing
const aimAt = (st, b) => { const d = Math.hypot(b.x - st.ship.x, b.y - st.ship.y) || 1; return { x: (b.x - st.ship.x) / d, y: (b.y - st.ship.y) / d, h: 1, d: 0 }; };
function shootFromStream(st, k, helm, seconds = 12) { st.crew[1].station = STATION.FRONT_LIGHT; const heard = []; for (let i = 0; i < seconds * 60 && st.beacon[k] < 1; i++) { step(st, [helm, aimAt(st, st.lv.beacons[k])], DT); heard.push(...st.events.map(e => e.e)); st.events.length = 0; } return heard; }
const HOLD = { ...still, y: -.7, h: 1 }, isleBeacon = st => st.lv.beacons.findIndex(b => Math.floor(b.x / CELL) === MID.c + 26 && Math.floor(b.y / CELL) === MID.r + 4);

test('two can light the beacon on the isle: one holds the ship against the stream while the other shoots across it', () => {
  const st = stream(MID.c + 28, MID.r + 4), k = isleBeacon(st); assert.ok(k >= 0, 'no beacon on the right of the isle');
  shootFromStream(st, k, HOLD); assert.ok(st.beacon[k] >= 1, `after twelve seconds it is ${(st.beacon[k] * 100).toFixed(0)}% lit`);
  // with nobody holding, the ship is carried off before the beacon is lit
  const gone = stream(MID.c + 28, MID.r + 4); shootFromStream(gone, k, still); assert.ok(gone.beacon[k] < 1, 'nobody had to hold the ship');
});

test('the third beacon opens the eye gate, and says so', () => {
  const st = stream(MID.c + 28, MID.r + 4), k = isleBeacon(st);
  st.lv.beacons.forEach((b, i) => { if (b.g === 'u' && i !== k) st.beacon[i] = 1; }); assert.equal(st.doorOpen.u, false);
  assert.ok(shootFromStream(st, k, HOLD).includes('door')); assert.equal(st.doorOpen.u, true);
});

// The copilot at the helm of a ship in this sea: the water is not still, and a beacon is not always to be seen from under it
const aboard = st => { st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[1].travel = 0; copilot.reset(); return st; };

test('a copilot at the helm stops for a beacon in water from which the beacon can be shot', () => {
  const st0 = stream(MID.c, MID.r + 5);
  st0.lv.beacons.forEach((b, i) => {
    const st = aboard(stream(Math.floor(b.x / CELL), Math.floor(b.y / CELL))); st.beacon.fill(1); st.beacon[i] = 0;
    const goal = copilot.objective(st); assert.equal(goal.why, 'beacon');
    assert.equal(solidAt(st, goal.x, goal.y), false, `it stops for beacon ${i} in rock`); assert.ok(los(st, goal.x, goal.y, b.x, b.y), `it stops for beacon ${i} where rock hides it`);
    assert.ok(Math.hypot(goal.x - b.x, goal.y - b.y) < 320, `it stops ${Math.hypot(goal.x - b.x, goal.y - b.y).toFixed(0)} from beacon ${i}`);
  });
});

test('a copilot that has stopped for a beacon in the stream holds the ship there, and does not let it be carried off', () => {
  const st = aboard(stream(MID.c, MID.r + 5)), i = st.lv.beacons.findIndex((b, k) => { const g = copilot.standBy(st, b, k); return !!curAt(st, g.x, g.y); });
  assert.ok(i >= 0, 'no beacon of this sea is shot from the stream'); st.beacon.fill(1); st.beacon[i] = 0; const at = copilot.standBy(st, st.lv.beacons[i], i);
  Object.assign(st.ship, { x: at.x, y: at.y, vx: 0, vy: 0 }); copilot.reset(); const goal = copilot.objective(st); assert.equal(goal.why, 'beacon'); let far = 0;
  for (let k = 0; k < 6 * 60; k++) { step(st, [still, { ...copilot.update(st, DT), h: 1, d: 0 }], DT); st.events.length = 0; st.enemies.length = 0; far = Math.max(far, Math.hypot(st.ship.x - goal.x, st.ship.y - goal.y)); }
  assert.ok(far < 90, `the ship got ${far.toFixed(0)} from where it stopped`);
});

test('a copilot at the helm goes round with a gyre to what lies up the stream, and does not fight the water to it', () => {
  // the ship on the bottom of the outer gyre, which runs west there, and a firefly a little way east of it: up the stream
  const c = MID.c, r = MID.r + 30, st = aboard(stream(c, r)); assert.ok(curAt(st, st.ship.x, st.ship.y)[0] < 0, 'the water here does not run west');
  const path = copilot.findPath(st, (c + 12.5) * CELL, (r + .5) * CELL); assert.ok(path, 'it finds no way');
  let against = 0; for (let k = 1; k < path.length; k++) { const cu = curAt(st, path[k][0], path[k][1]), dx = path[k][0] - path[k - 1][0], dy = path[k][1] - path[k - 1][1], L = Math.hypot(dx, dy) || 1; if (cu && (cu[0] * dx + cu[1] * dy) / L < -.5) against++; }
  assert.ok(against <= 3, `its way runs against the stream for ${against} cells`);
});

test('a copilot keeps the helm of a ship in the stream while its crewmate is at a light, though there is something to shoot', () => {
  const st = aboard(stream(MID.c + 30, MID.r)); spawnEnemy(st, 'wisp', st.ship.x + 200, st.ship.y); assert.ok(curAt(st, st.ship.x, st.ship.y), 'the ship is not in the stream');
  for (let k = 0; k < 4 * 60; k++) copilot.update(st, DT); assert.equal(st.crew[1].station, STATION.HELM);
  // but with nobody at a light, it goes to one itself
  st.crew[0].station = -1; for (let k = 0; k < 4 * 60; k++) copilot.update(st, DT); assert.notEqual(st.crew[1].station, STATION.HELM);
});

test('a copilot at the helm does not set out for what is behind a shut door', () => {
  const st = aboard(stream(MID.c, MID.r + 5)), { lv } = st, shut = lv.doors.filter(d => d.g !== 'u'); assert.ok(shut.length, 'no pool of this sea has a door');
  // a gem behind a door, and the ship in the water just outside that door
  const locked = lv.gems.map((g, i) => ({ g, i })).filter(({ g }) => { const seen = reach(null, g.x, g.y, (c, r) => 'UVTXYZOJ'.includes(at(c, r))); return !seen.has(`${Math.floor(lv.start.x / CELL)},${Math.floor(lv.start.y / CELL)}`); });
  assert.ok(locked.length, 'no gem of this sea is behind a door'); st.gemTaken.fill(true); st.gemTaken[locked[0].i] = false; st.beacon.fill(1); st.doorOpen[shut[0].g] = false;
  Object.assign(st.ship, { x: locked[0].g.x + 2.2 * CELL, y: locked[0].g.y - 2.9 * CELL }); copilot.reset();
  const goal = copilot.objective(st); assert.notEqual(goal.why, 'gem', 'it sets out for a gem it cannot get to');
});

