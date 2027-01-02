import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnEnemy } from '../../ship/rules/combat.js';
import { flyBlobs, flyBullets } from '../../ship/rules/shots.js';
import { DT, heard, quietSea } from './sea.mjs';

const shoot = (st, x, y, more) => st.bullets.push({ id: st.nextId++, x, y, vx: 1, vy: 0, life: 1, a: 0, k: '', tier: 0, dmg: 1, ...more });
const near = (st, more) => ({ dt: DT, ship: st.ship, shielded: () => false, shieldGem: '', shieldTier: 0, ...more });
const blob = (st, x, y, more) => { const b = { id: st.nextId++, x, y, vx: 10, vy: 0, life: 3, ...more }; st.blobs.push(b); return b; };

test('a bullet hurts the shadow it hits and is used up', () => {
  const st = quietSea(), { x, y } = st.ship, e = spawnEnemy(st, 'hunter', x, y), hp = e.hp; shoot(st, x, y);
  flyBullets(st, DT); assert.equal(e.hp, hp - 1); assert.equal(st.bullets.length, 0);
});

test('a bullet passes a shadow that is hiding, and fades when its time is up', () => {
  const st = quietSea(), { x, y } = st.ship, e = spawnEnemy(st, 'lurker', x, y), hp = e.hp; e.mode = 'hide'; shoot(st, x, y);
  flyBullets(st, DT); assert.equal(e.hp, hp); assert.equal(st.bullets.length, 1);
  st.bullets[0].life = 0; flyBullets(st, DT); assert.equal(st.bullets.length, 0);
});

test('whole armour turns a shot from the front, and lets one in from behind', () => {
  for (const [face, sound] of [[Math.PI, 'clank'], [0, 'spark']]) {
    const st = quietSea(), { x, y } = st.ship, e = spawnEnemy(st, 'carapace', x, y), hp = e.hp; e.face = face; shoot(st, x, y);
    flyBullets(st, DT); assert.deepEqual(heard(st), [sound]); assert.equal(e.hp < hp, sound === 'spark');
  }
});

test('a door waits for all of its beacons', () => {
  const st = quietSea(), { x, y } = st.ship; st.lv.beacons = [{ x, y, g: 'u' }, { x: x + 500, y, g: 'u' }]; st.beacon = [.99, 0];
  shoot(st, x, y); flyBullets(st, DT); assert.equal(st.beacon[0], 1); assert.equal(st.doorOpen.u, false);
  st.beacon = [.99, 1]; shoot(st, x, y); flyBullets(st, DT); assert.equal(st.doorOpen.u, true);
});

test('shooting a cage open frees its firefly and wakes the guards', () => {
  const st = quietSea(), { x, y } = st.ship; st.lv.cages = [{ x, y }]; st.cages = [{ hp: 1, open: false }]; st.ff = [{ id: 100, x, y, status: 3, cage: 0 }];
  shoot(st, x, y); flyBullets(st, DT); assert.equal(st.cages[0].open, true); assert.equal(st.ff[0].status, 0); assert.equal(st.queue.length, st.lv.cageGuards);
});

test('a blob that reaches the ship costs a light', () => {
  const st = quietSea(), lights = st.ship.light; blob(st, st.ship.x, st.ship.y); flyBlobs(st, near(st)); assert.equal(st.ship.light, lights - 1); assert.equal(st.blobs.length, 0);
});

test('the shield stops a blob, and with a stone or an ember sends it back', () => {
  for (const [shieldGem, left] of [['', 0], ['metal', 1], ['ember', 1]]) {
    const st = quietSea(), lights = st.ship.light, b = blob(st, st.ship.x + 50, st.ship.y, { vx: -100 }); flyBlobs(st, near(st, { shieldGem, shieldTier: 1, shielded: () => true }));
    assert.equal(st.ship.light, lights); assert.equal(st.blobs.length, left, shieldGem); if (left) assert.ok(b.ref > 0 && b.vx > 0, shieldGem);
  }
});

test('a blob sent back flies out through the shield', () => {
  const st = quietSea(), b = blob(st, st.ship.x + 50, st.ship.y, { ref: 1 }); flyBlobs(st, near(st, { shielded: () => true })); assert.deepEqual(st.blobs, [b]); assert.deepEqual(heard(st), []);
});
