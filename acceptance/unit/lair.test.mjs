/* A lair: the ground a guardian is fought on. The Night Sea has the first: a round hall with one way in, the nest among four posts in the middle of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAIRS } from '../../ship/content/lairs.js';
import { CELL } from '../../ship/content/tuning.js';
import { riseBoss } from '../../ship/rules/combat.js';
import { isSolid, parseLevel, solidAt } from '../../ship/rules/sea.js';
import { newState } from '../../ship/rules/state.js';
import { wrongWithMap } from '../check-seas.mjs';

const RING = 720;
const lair = () => { const lv = parseLevel('night-sea'); return { lv, st: { lv, doorOpen: {} }, ring: { x: lv.boss.x, y: lv.boss.y - 90 } }; };
const from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// the cells the ship can get to from a place, without going through any that `shut` names
function reach(st, x, y, shut = () => false) {
  const seen = new Set(), todo = [[Math.floor(x / CELL), Math.floor(y / CELL)]];
  while (todo.length) { const [c, r] = todo.pop(), at = `${c},${r}`; if (seen.has(at) || isSolid(st, c, r) || shut(c, r)) continue; seen.add(at); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return seen;
}
const middle = at => { const [c, r] = at.split(',').map(Number); return { x: (c + .5) * CELL, y: (r + .5) * CELL }; };

test('the Big Dark of the Night Sea is fought in a lair, and the only way in is up the nave from the south', () => {
  const { lv, st, ring } = lair(), nave = (c, r) => Math.abs((c + .5) * CELL - lv.boss.x) < 2 * CELL && (r + .5) * CELL > lv.boss.y + 2 * CELL;
  assert.ok(reach(st, lv.start.x, lv.start.y).has(`${Math.floor(lv.boss.x / CELL)},${Math.floor(lv.boss.y / CELL)}`), 'no way in at all');
  const around = reach(st, lv.start.x, lv.start.y, nave);
  for (const at of around) assert.ok(from(middle(at), ring) > RING - CELL, `with the nave shut the ship still gets to ${at}, inside the ring`);
});

test('all of the lair is inside the ring of roots: its hall, its nest, its moss and the places of the three caged lights', () => {
  const { lv, st, ring } = lair(), inside = reach(st, lv.boss.x, lv.boss.y, (c, r) => from(middle(`${c},${r}`), ring) > RING + CELL);
  const rooms = [...inside].map(middle).filter(p => Math.abs(p.x - lv.boss.x) > 2 * CELL || p.y < lv.boss.y);   // all of it but the nave, which runs out through the ring
  for (const p of rooms) assert.ok(from(p, ring) < RING - 30, `the water at ${p.x},${p.y} is ${from(p, ring).toFixed(0)} from the middle`);
  assert.equal(lv.limbs.length, 3); for (const p of lv.limbs) { assert.ok(from(p, ring) < RING - 60); assert.ok(!solidAt(st, p.x, p.y)); }
  assert.ok(from(lv.nestC, ring) < 100, 'the nest is not in the crossing'); assert.equal(lv.moss.filter(m => from(m, ring) < RING).length, 2);
  assert.deepEqual([lv.boss.x % CELL, lv.nestC.x], [0, lv.boss.x], 'the guardian does not rise on the middle line of its lair');
});

test('the three caged lights are apart: at the west, the east and the north end of the hall', () => {
  const { lv, ring } = lair(), [west, east, north] = lv.limbs;
  assert.ok(west.x < ring.x - 5 * CELL && east.x > ring.x + 5 * CELL && north.y < ring.y - 5 * CELL);
  assert.ok(Math.abs(west.y - east.y) < 1 && Math.abs(north.x - ring.x) < 1);
});

test('the Night Sea is whole with its lair in it, and the ring opens on water for a ship that went dark inside', () => {
  const st = newState('night-sea'); assert.deepEqual(wrongWithMap(st.lv.grid.map(r => r.join(''))), []);
  riseBoss(st); assert.ok(!solidAt(st, st.arena.ex, st.arena.ey), 'the way back in starts in the bark');
  assert.ok(st.arena.ey > st.arena.y + RING, 'it does not start below the door');
});

test('a lair is as wide as it is marked, and every row of it is as long', () => {
  for (const [name, { map }] of Object.entries(LAIRS)) { assert.equal(new Set(map.map(r => r.length)).size, 1, name); assert.equal(map[0].length % 2, 0, `${name} has no middle line`); }
});
