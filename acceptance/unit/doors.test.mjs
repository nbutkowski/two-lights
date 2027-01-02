import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL } from '../../ship/content/tuning.js';
import { newState } from '../../ship/rules/state.js';
import { beaconAt, darkBeacons, doorMiddle } from '../../ship/rules/world.js';

// the Warrens: the first sea with beacons and doors, and one door there takes three beacons
const warrens = () => newState('warrens'), groupsOf = lv => [...new Set(lv.beacons.map(b => b.g))];
const threeBeaconDoor = lv => groupsOf(lv).find(g => lv.beacons.filter(b => b.g === g).length === 3);

test('the middle of a door is in the gap the door closes', () => {
  const { lv } = warrens(); assert.ok(groupsOf(lv).length >= 4);
  for (const g of groupsOf(lv)) { const at = doorMiddle(lv, g); assert.ok(lv.doors.some(d => d.g === g && Math.abs((d.c + .5) * CELL - at.x) <= CELL && Math.abs((d.r + .5) * CELL - at.y) <= CELL), `door ${g}`); }
  assert.equal(doorMiddle(lv, 'nosuch'), null);
});

test('a beacon is found by where it stands', () => {
  const { lv } = warrens(); lv.beacons.forEach((b, i) => assert.equal(beaconAt(lv, b.x + 3, b.y - 2), i));
  assert.equal(beaconAt(lv, -500, -500), -1);
});

test('a door with three beacons has two left after the first, nearest first, and none after the last', () => {
  const st = warrens(), { lv } = st, g = threeBeaconDoor(lv), mine = lv.beacons.map((b, i) => [b, i]).filter(([b]) => b.g === g), [first, k] = mine[0];
  const left = darkBeacons(lv, st.beacon, k, first);
  assert.equal(left.length, 2); assert.ok(left.every(b => b.g === g && b !== first));
  assert.ok(Math.hypot(left[0].x - first.x, left[0].y - first.y) <= Math.hypot(left[1].x - first.x, left[1].y - first.y));
  mine.forEach(([, i]) => { st.beacon[i] = 1; }); assert.deepEqual(darkBeacons(lv, st.beacon, k, first), []);
});

test('the snapshot a guest has may not know yet that the beacon is lit: it is not counted all the same', () => {
  const st = warrens(), { lv } = st, g = threeBeaconDoor(lv), k = lv.beacons.findIndex(b => b.g === g); st.beacon[k] = .93;
  assert.ok(!darkBeacons(lv, st.beacon, k, lv.beacons[k]).includes(lv.beacons[k]));
});
