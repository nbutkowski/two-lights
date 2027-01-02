/* The shellbacks of the Warrens: Horace's kin, and what the crew learns from one before it meets him. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ETYPES, STATIC_CH } from '../../ship/content/shadows.js';
import { CELL, STATION } from '../../ship/content/tuning.js';
import { hurtShip, spawnEnemy } from '../../ship/rules/combat.js';
import { solidAt } from '../../ship/rules/sea.js';
import { newState } from '../../ship/rules/state.js';
import { copilot } from '../../ship/rules/copilot.js';
import { step } from '../../ship/rules/step.js';
import { DT, dice, still } from './sea.mjs';

// the Warrens with nothing in it but what a test puts there, and the ship in the chamber where the shellback lives
function warrens() {
  Math.random = dice(5); const st = newState('warrens'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 0; return st;
}
// open water with room round it: the floor of the hall at the bottom, below its nest, with nobody at home
function openWater(st) { st.bossSpawned = true; const { nestC } = st.lv; return { x: nestC.x - 250, y: nestC.y + 2.5 * CELL }; }
const from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// the sea runs on with nobody at a station; the ship is held where it is, or moved by `each`. Gives the names of what was heard
function run(st, seconds, each) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) { step(st, [still], DT); Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0; for (const e of st.events) heard.push(e.e); if (each && each(at) === false) break; st.events.length = 0; }
  st.events.length = 0; return heard;
}
// a shellback awake on one side of a pillar of the hall, and the ship out of its sight on the other
function hidden(st) {
  st.bossSpawned = true; const { nestC } = st.lv, cells = [];
  for (let r = 0; r < st.lv.rows; r++) for (let c = 0; c < st.lv.cols; c++) { const q = { x: (c + .5) * CELL, y: (r + .5) * CELL }; if (st.lv.grid[r][c] === '#' && from(q, nestC) < 6 * CELL && q.x < nestC.x && q.y > nestC.y) cells.push(q); }
  const pillar = { x: cells.reduce((t, q) => t + q.x, 0) / cells.length, y: cells.reduce((t, q) => t + q.y, 0) / cells.length };
  Object.assign(st.ship, { x: pillar.x, y: pillar.y - 175, vx: 0, vy: 0 });
  return Object.assign(spawnEnemy(st, 'shellback', pillar.x + 60, pillar.y + 200), { mode: 'stalk', cool: 9, face: -Math.PI / 2 });
}
// a shellback awake, so far to the right of the ship
function shellback(st, off = 260) { const p = openWater(st); Object.assign(st.ship, p, { vx: 0, vy: 0 }); return Object.assign(spawnEnemy(st, 'shellback', p.x + off, p.y), { mode: 'stalk', cool: 9, face: Math.PI }); }

test('the Warrens has a shellback in it, past the carapace: a crew meets one before it meets the Shell King', () => {
  assert.equal(STATIC_CH.D, 'shellback'); const st = newState('warrens'), kinds = st.lv.statics.map(s => s.type);
  assert.ok(kinds.includes('carapace'), 'the carapace is gone'); assert.ok(kinds.includes('shellback'), 'there is no shellback');
  const row = type => st.lv.statics.find(s => s.type === type).y; assert.ok(row('carapace') < row('shellback') && row('shellback') < st.lv.nestC.y - 20 * CELL, 'it is not between the carapace and the hall');
});

test('a shellback charges like a carapace: it rears for most of a second, and a charge met with the shield leaves it cracked', () => {
  const st = warrens(), e = shellback(st, 240); e.cool = .05; st.ship.shieldA = 0;
  const heard = run(st, 3); assert.ok(heard.indexOf('rear') >= 0 && heard.indexOf('lunge') > heard.indexOf('rear')); assert.ok(heard.includes('crack'));
  assert.equal(e.mode, 'stunned'); assert.ok(e.crack > 0);
});

test('a shellback that runs into the bark is cracked by it, as the Shell King is', () => {
  const st = warrens(), e = shellback(st); let x = e.x; while (!solidAt(st, x + 40, e.y)) x += 10;
  Object.assign(e, { x: x - 130, mode: 'charge', modeT: .6, dvx: 1, dvy: 0, vx: 560, vy: 0, face: 0 }); Object.assign(st.ship, { x: e.x - 500 });
  const heard = run(st, .6); assert.ok(heard.includes('crack'), 'the bark did not crack it'); assert.equal(e.mode, 'stunned'); assert.ok(e.crack > 1.5);
});

test('a shellback that cannot see the ship goes under the ground after it; the ground shakes for a second or more where it will come up, and a ship still there is thrown', () => {
  const st = warrens(), e = hidden(st), had = st.ship.light, at = {};
  const heard = run(st, 8, () => { for (const ev of st.events) if (at[ev.e] === undefined) at[ev.e] = st.time; if (at.erupt !== undefined) return false; });
  assert.ok(heard.includes('burrow'), 'it never went under'); assert.ok(at.erupt - at.rumble >= 1, `the ground shook for ${(at.erupt - at.rumble).toFixed(2)} s`);
  assert.ok(from(e, st.ship) < 112, 'it did not come up under the ship'); assert.equal(st.ship.light, had - 1); assert.ok(!(e.crack > 0));
});

test('under the ground nothing touches it, and it touches nothing', () => {
  const st = warrens(), e = shellback(st, 40); Object.assign(e, { mode: 'burrow', modeT: 2, sink: 1 }); const had = st.ship.light, hp = e.hp;
  st.bullets.push({ id: st.nextId++, x: e.x, y: e.y, vx: 0, vy: 0, life: 1, k: 'plain', dmg: 1 }); run(st, .5);
  assert.equal(e.hp, hp); assert.equal(st.ship.light, had);
});

test('a ship that is gone from where a shellback comes up leaves it on its back, cracked, and then a shot from any side hurts it', () => {
  const st = warrens(), e = hidden(st); let moved = false;
  const heard = run(st, 8, at => { if (e.mode === 'rumble' && !moved) { at.x += 220; moved = true; } if (e.mode === 'stunned') return false; });
  assert.ok(heard.includes('erupt') && heard.includes('crack')); assert.equal(e.mode, 'stunned'); assert.ok(e.crack > 1.5, 'it is not cracked for long enough to use');
  const hp = e.hp; e.face = Math.atan2(st.ship.y - e.y, st.ship.x - e.x); st.bullets.push({ id: st.nextId++, x: e.x + Math.cos(e.face) * 10, y: e.y + Math.sin(e.face) * 10, vx: -Math.cos(e.face) * 500, vy: -Math.sin(e.face) * 500, life: 1, k: 'plain', dmg: 1 });
  run(st, .1); assert.ok(e.hp < hp, 'a shot from the front was turned, with it on its back');
});

test('whole, a shellback turns a shot from the front like a carapace', () => {
  const st = warrens(), e = shellback(st, 200), hp = e.hp;
  st.bullets.push({ id: st.nextId++, x: e.x - 20, y: e.y, vx: 500, vy: 0, life: 1, k: 'plain', dmg: 1 }); const heard = run(st, .1);
  assert.equal(e.hp, hp); assert.ok(heard.includes('clank')); assert.equal(ETYPES.shellback.hp, ETYPES.carapace.hp);
});

test('a ship that has gone dark finds the shellback asleep again, and above the ground', () => {
  const st = warrens(), e = shellback(st, 400); Object.assign(e, { mode: 'burrow', modeT: 2, sink: 1, blind: 1.5 }); st.ship.light = 1; st.ship.inv = 0;
  hurtShip(st, 0, 0, 0); for (let i = 0; i < 12; i++) { step(st, [still], DT); st.scene.length = 0; }   // the ship is not held here: it wakes at its crystal, far off
  assert.ok(st.stats.dark > 0, 'the ship did not go dark');
  const after = st.enemies.filter(z => z.type === 'shellback'); assert.equal(after.length, 1);
  assert.equal(after[0].mode, 'sleep'); assert.ok(!(after[0].sink > 0), 'it is still under the ground'); assert.ok(!(after[0].crack > 0));
});

test('a copilot at the helm takes the ship off the ground that shakes over a shellback, and is not thrown', () => {
  const st = warrens(), at = openWater(st); Object.assign(st.ship, at, { vx: 0, vy: 0 }); const had = st.ship.light;
  const e = spawnEnemy(st, 'shellback', at.x + 20, at.y); Object.assign(e, { mode: 'rumble', modeT: 1.2, sink: 1, aimed: true });
  st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[0].travel = st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;   // it stays where it was put
  for (let i = 0; i < 120 && e.mode === 'rumble'; i++) { step(st, [still, copilot.update(st, DT)], DT); st.scene.length = 0; st.events.length = 0; }
  assert.equal(st.ship.light, had, 'the ship was thrown'); assert.ok(e.crack > 0, 'it did not come up under nothing');
});
