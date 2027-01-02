/* The sixth sea: Ice, the skater and the brace; the round lake; and its one rule, the pillar, which is thawed by holding ground beside it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEY, layoutOf, seaDef } from '../../ship/content/journey.js';
import { PILLAR, SIEGES } from '../../ship/content/pillars.js';
import { ETYPES } from '../../ship/content/shadows.js';
import { CELL, FIREFLY, STATION } from '../../ship/content/tuning.js';
import { spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { wrongWithMap } from '../check-seas.mjs';
import { newState } from '../../ship/rules/state.js';
import { crewWork, moveShip } from '../../ship/rules/ship.js';
import { step } from '../../ship/rules/step.js';
import { DT, heard, quietSea, still } from './sea.mjs';

const mere = () => { const st = newState('frozen-mere'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0; st.waves.fill(true); st.spores.fill(true); st.ambientT = 1e6; st.introT = 0; return st; };
const tap = { ...still, d: 1 };

test('a shot of Ice slows a shadow, and the third one stops it', () => {
  const st = quietSea(), e = spawnEnemy(st, 'carapace', st.ship.x + 60, st.ship.y); e.crack = 9; e.hp = 9;
  const hit = () => { st.bullets.push({ id: st.nextId++, x: e.x, y: e.y, vx: 0, vy: 0, life: 1, a: 0, k: 'ice', tier: 1, dmg: .1 }); step(st, [still, still], DT); };
  hit(); assert.ok(e.slow > 0); assert.ok(!(e.stun > 0)); hit(); hit(); assert.ok(e.stun > .5); assert.ok(heard(st).includes('freeze'));
  const thawed = spawnEnemy(st, 'carapace', st.ship.x - 90, st.ship.y); thawed.chill = 2; thawed.slow = 0; st.bullets.push({ id: st.nextId++, x: thawed.x, y: thawed.y, vx: 0, vy: 0, life: 1, a: 0, k: 'ice', tier: 1, dmg: .1 }); thawed.crack = 9; step(st, [still, still], DT); assert.ok(!(thawed.stun > 0));   // it warmed up in between
});

test('an Ice helm glides on when the thumb lifts', () => {
  const far = k => { const st = quietSea(); st.gems[0] = k && { k, tier: 1 }; st.ship.vx = 200; for (let i = 0; i < 30; i++) moveShip(st, DT, { helm: false, shield: false }); return st.ship.vx; };
  assert.ok(far('ice') > far(null) * 1.3);
});

test('the shield’s brace throws back what is near, and only in this sea', () => {
  const brace = st => { st.crew[1].station = STATION.SHIELD; const e = spawnEnemy(st, 'wisp', st.ship.x + 100, st.ship.y); st.blobs.push({ id: 9, x: st.ship.x, y: st.ship.y - 120, vx: 0, vy: 100, life: 3 }); crewWork(st, [still, tap], DT); return e; };
  const there = mere(), e = brace(there); assert.ok(e.vx > 200); assert.ok(there.blobs[0].vy < 0); assert.ok(heard(there).includes('brace')); assert.ok(there.ship.rests[STATION.SHIELD] > 0);
  const here = quietSea(); assert.equal(brace(here).vx, 0);
});

test('a skater warns, then crosses in a straight line and cannot turn', () => {
  const st = mere(), e = spawnEnemy(st, 'skater', st.ship.x + 220, st.ship.y); st.ship.inv = 99; let warned = false;
  for (let i = 0; i < 300 && e.mode !== 'glide'; i++) { step(st, [still, still], DT); warned = warned || e.tele > 0; }
  assert.ok(warned); assert.equal(e.mode, 'glide'); const { dvx, dvy } = e; st.ship.y += 200; for (let i = 0; i < 10; i++) step(st, [still, still], DT); assert.deepEqual([e.dvx, e.dvy], [dvx, dvy]);
});

/* The lake, and the pillars in it */
const MAP = seaDef('frozen-mere').map, cells = ch => MAP.flatMap((row, r) => [...row].flatMap((c, k) => c === ch ? [[k, r]] : []));
// the sea runs on with nobody at a station. `each` is called before every step. Gives every event heard
function run(st, seconds, each) { const heard = []; for (let i = 0; i < seconds * 60; i++) { if (each) each(st); step(st, [still, still], DT); heard.push(...st.events); st.events.length = 0; } return heard; }
const beside = (st, p, by = 90) => Object.assign(st.ship, { x: p.x, y: p.y + by, vx: 0, vy: 0 });
const shootAt = (st, p, n = 1) => { for (let i = 0; i < n; i++) st.bullets.push({ id: st.nextId++, x: p.x, y: p.y, vx: 0, vy: 0, life: 1, a: 0, k: '', dmg: 1 }); };
const firstPillar = st => st.pillars.reduce((a, p) => !a || Math.hypot(p.x - st.lv.start.x, p.y - st.lv.start.y) < Math.hypot(a.x - st.lv.start.x, a.y - st.lv.start.y) ? p : a, null);
// a pillar woken, with the ship beside it and nothing able to hurt it
function woken(st = mere(), p = firstPillar(st)) { st.ship.inv = 1e6; beside(st, p); shootAt(st, p, PILLAR.wake); run(st, .05); return { st, p }; }

test('the Mere is one round lake, with the start on its near shore and the guardian beyond its far one', () => {
  assert.deepEqual(wrongWithMap(MAP), []); assert.equal(seaDef('frozen-mere').plan, 'mere'); assert.equal(JOURNEY.at(-1).id, 'frozen-mere');
  const [[sc, sr]] = cells('S'), [[bc, br]] = cells('B'), rows = MAP.length, water = (c, r) => (MAP[r] || [])[c] !== undefined && MAP[r][c] !== '#';
  // the widest row of water is the lake's middle: open water for 18 cells every way from there, but for an islet or two
  const wide = MAP.map((row, r) => [...row].filter(ch => ch !== '#').length), mr = wide.indexOf(Math.max(...wide)), mc = Math.round((MAP[mr].indexOf('.') + MAP[mr].lastIndexOf('.')) / 2);
  let open = 0, all = 0; for (let r = -18; r <= 18; r++) for (let c = -18; c <= 18; c++) if (c * c + r * r <= 18 * 18) { all++; if (water(mc + c, mr + r)) open++; }
  assert.ok(open / all > .93, `only ${(open / all * 100).toFixed(0)}% of the lake is water`);
  assert.ok(sr > mr + 18 && br < mr - 18, 'the start is south of the lake and the guardian north of it'); assert.ok(sr < rows && Math.abs(sc - mc) < 4 && Math.abs(bc - mc) < 4);
  assert.ok(cells('N').every(([, r]) => r < br), 'the Door is behind her');
});

test('each firefly frozen in a pillar stands out in open water, with room to hold ground all round it', () => {
  const pillars = cells('P'); assert.ok(pillars.length >= 6, `there are ${pillars.length} pillars`);
  for (const [c, r] of pillars) { let water = 0, all = 0; for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) if (dc * dc + dr * dr <= 9) { all++; if (MAP[r + dr][c + dc] !== '#') water++; } assert.ok(water / all > .7, `the pillar at ${c},${r} is hemmed in`); }
  const st = mere(); assert.equal(st.pillars.length, pillars.length);
  assert.equal(st.ff.filter(f => f.status === FIREFLY.CAGED).length, pillars.length, 'each has a firefly in it'); assert.ok(st.ff.some(f => f.status === FIREFLY.LOOSE), 'and some fireflies are loose');
});

test('the first pillar is in a cove, where shadows can only come from one side; a crystal and quiet water come before the guardian', () => {
  const st = mere(), p = firstPillar(st), pc = Math.floor(p.x / CELL), pr = Math.floor(p.y / CELL), rock = (c, r) => (MAP[r] || [])[c] === '#' || (MAP[r] || [])[c] === undefined;
  assert.ok(Math.hypot(p.x - st.lv.start.x, p.y - st.lv.start.y) < 7 * CELL); assert.ok([-1, 1].every(side => [3, 4, 5, 6].some(d => rock(pc + side * d, pr))), 'rock to either side of it');
  const [[bc, br]] = cells('B'), calm = cells('c').filter(([c, r]) => r > br && r - br < 16 && Math.abs(c - bc) < 4); assert.ok(calm.length, 'a crystal on the way in to her');
  const waves = 'wbmps'; for (const [, cr] of calm) for (let r = cr - 2; r <= cr + 2; r++) assert.ok(![...MAP[r]].some(ch => waves.includes(ch)), 'nothing waits by that crystal');
});

test('a frozen firefly cannot be picked up: the ship may sit on its pillar for as long as it likes', () => {
  const st = mere(), p = firstPillar(st); st.ship.inv = 1e6; run(st, 3, () => beside(st, p, 0));
  assert.equal(st.ff[p.ff].status, FIREFLY.CAGED); assert.equal(p.lit, false); assert.equal(p.heat, 0);
});

test('shots wake a pillar, and then it thaws only while the ship holds its ground beside it', () => {
  const st = mere(), p = firstPillar(st); st.ship.inv = 1e6; beside(st, p);
  shootAt(st, p, PILLAR.wake - 1); run(st, .05); assert.equal(p.lit, false, 'not yet'); assert.equal(st.bullets.length, 0, 'the ice takes the shots');
  shootAt(st, p, 1); const heard = run(st, .05); assert.equal(p.lit, true); assert.ok(heard.some(e => e.e === 'pillarlit'));
  run(st, 2, () => beside(st, p)); const warm = p.heat; assert.ok(warm > .15 && warm < 1, `after two seconds it is ${warm.toFixed(2)} thawed`);
  run(st, 2, () => beside(st, p, PILLAR.warmth + 80)); assert.ok(p.heat < warm, 'it cools with the ship outside its warmth'); assert.ok(p.heat > warm - .2, 'but slowly');
  const end = run(st, p.thaw + 1, () => beside(st, p)); assert.equal(p.free, true); assert.ok(end.some(e => e.e === 'thaw')); assert.ok(end.some(e => e.e === 'firefly'));
  assert.equal(st.ff[p.ff].status, FIREFLY.ABOARD, 'its firefly comes aboard by itself');
});

test('a pillar that was woken and then left alone goes cold, and has to be woken again', () => {
  const { st, p } = woken(); const heard = run(st, PILLAR.naps + 2, () => beside(st, p, 900));
  assert.equal(p.lit, false); assert.ok(heard.some(e => e.e === 'pillarcold'));
  shootAt(st, p, PILLAR.wake); run(st, .05); assert.equal(p.lit, true);
});

test('while a pillar thaws, shadows come at it from all sides', () => {
  const st = mere(), p = st.pillars.find(z => z !== firstPillar(st)); st.sieges = 2; woken(st, p);
  const heard = run(st, 7, () => { beside(st, p); p.heat = Math.min(p.heat, .5); }), came = st.enemies.filter(e => e.type !== 'lurker');
  assert.ok(heard.some(e => e.e === 'siege')); assert.ok(came.length >= 4, `${came.length} came`);
  const from = came.map(e => Math.atan2(e.sy - p.y, e.sx - p.x)).sort((a, b) => a - b), gaps = from.map((a, i) => i ? a - from[i - 1] : a + Math.PI * 2 - from.at(-1));
  assert.ok(Math.max(...gaps) < Math.PI, 'no half of the ice is left quiet');
});

test('the first pillar a crew wakes is the gentlest, and each siege after it is harder', () => {
  const weight = siege => siege.waves.reduce((s, [, kind, n]) => s + ETYPES[kind].hp * n * (ETYPES[kind].speed > 100 ? 1.5 : 1), 0), w = SIEGES.map(weight);
  assert.ok(SIEGES[0].waves.every(([, kind]) => kind === 'wisp'), 'only wisps at the first'); for (let i = 1; i < w.length; i++) assert.ok(w[i] >= w[i - 1], `siege ${i + 1} is lighter than the one before`);
  assert.ok(SIEGES.some(s => s.waves.some(([, kind]) => kind === 'skater'))); assert.ok(SIEGES.some(s => s.waves.some(([, kind]) => kind === 'flurry')));
  const st = mere(), [a, b] = st.pillars; woken(st, a); woken(st, b); assert.equal(a.siege, SIEGES[0]); assert.equal(b.siege, SIEGES[1]);
});

test('the thaw throws back what was crowding the ship', () => {
  const { st, p } = woken(); const e = spawnEnemy(st, 'hunter', p.x + 60, p.y + 40); e.mode = 'circle'; e.cool = 9; p.heat = .999;
  const heard = run(st, .1, () => beside(st, p)); assert.equal(p.free, true); assert.ok(heard.some(ev => ev.e === 'thaw')); assert.ok(e.stun > .5); assert.ok(e.vx > 100, 'thrown away from the pillar');
});

test('going dark lets a waking pillar freeze over again, but not one that is already thawed', () => {
  const st = mere(), [a, b] = st.pillars; woken(st, a); a.heat = .999; run(st, .1, () => beside(st, a)); woken(st, b); run(st, 1, () => beside(st, b)); assert.ok(b.heat > 0);
  st.ship.inv = 0; st.ship.light = 0; run(st, .1);
  assert.equal(st.stats.dark, 1); assert.equal(a.free, true); assert.equal(st.ff[a.ff].status, FIREFLY.ABOARD); assert.equal(b.lit, false); assert.equal(b.heat, 0);
});

test('a journey picked back up has its thawed pillars thawed, and a save from the sea\'s old shape starts it again', () => {
  const was = mere(), p = firstPillar(was), k = was.pillars.indexOf(p), ff = was.ff.map((f, i) => i === p.ff ? 1 : 0);
  assert.equal(layoutOf('frozen-mere'), 4);
  const st = newState('frozen-mere', null, { resume: { sea: 'frozen-mere', lay: 4, ff, cps: [] } }); run(st, .05);
  assert.equal(st.pillars[k].free, true); assert.equal(st.ff[p.ff].status, FIREFLY.ABOARD); assert.equal(st.pillars.filter(z => z.free).length, 1);
  const old = newState('frozen-mere', null, { resume: { sea: 'frozen-mere', lay: 3, ff: ff.map(() => 1), cps: [1] } });
  assert.ok(old.ff.every(f => f.status !== FIREFLY.ABOARD)); assert.deepEqual([old.ship.x, old.ship.y], [old.lv.start.x, old.lv.start.y]);
});

test('the other phone sees a pillar wake, warm and thaw', () => {
  const { st, p } = woken(); run(st, 2, () => beside(st, p)); const k = st.pillars.indexOf(p);
  const seen = () => guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0).pillars[k];
  assert.equal(seen().lit, true); assert.ok(Math.abs(seen().heat - p.heat) < .01); assert.deepEqual([seen().x, seen().y, seen().warmth], [p.x, p.y, p.warmth]);
  assert.deepEqual(Object.keys(hostView(st)).sort(), Object.keys(guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: snapshot(st) }] }, 0)).sort());
  p.heat = .999; run(st, .1, () => beside(st, p)); assert.equal(seen().free, true); assert.equal(hostView(st).pillars[k].free, true);
});

test('alone at a light, the copilot takes the helm to a pillar and holds the ship beside it while it thaws', () => {
  const st = mere(), p = firstPillar(st); st.ship.inv = 1e6; st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; copilot.reset();
  st.ff.forEach(f => { if (f.status === FIREFLY.LOOSE) f.status = FIREFLY.ABOARD; });
  for (let i = 0; i < 60 * 14 && !p.lit; i++) { step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; if (Math.hypot(st.ship.x - p.x, st.ship.y - p.y) < 260) shootAt(st, p, 1); }
  assert.equal(p.lit, true, 'the copilot brought the ship within reach of the pillar');
  for (let i = 0; i < 60 * (p.thaw + 6) && !p.free; i++) { step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; st.enemies.length = 0; }
  assert.equal(p.free, true, `it got to ${p.heat.toFixed(2)}`);
});

test('a copilot at a light wakes a pillar before it shoots at a shadow that is neither close nor open', () => {
  const st = mere(), p = firstPillar(st); st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; copilot.reset(); copilot.think = 1e6;
  const at = { x: p.x, y: p.y + 150 }; Object.assign(st.ship, at, { vx: 0, vy: 0, a: -Math.PI / 2 });
  st.enemies.length = 0; st.queue.length = 0; const far = spawnEnemy(st, 'wisp', at.x + 150, at.y - 260); far.hp = 1e6;   // in the light's arc, well off the line to the pillar
  for (let i = 0; i < 60 * 6 && !p.lit; i++) { step(st, [still, copilot.update(st, DT)], DT); Object.assign(st.ship, at, { vx: 0, vy: 0 }); Object.assign(far, { x: at.x + 150, y: at.y - 260 }); st.events.length = 0; }
  assert.equal(p.lit, true, 'it shot at the wisp and never woke the pillar');
});

test('alone at the helm, the copilot wakes a pillar from a light, and at the shield it braces when shadows crowd the ship', () => {
  const st = mere(), p = firstPillar(st); st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; copilot.reset(); copilot.think = 1e6;
  Object.assign(st.ship, { x: p.x, y: p.y + 150, vx: 0, vy: 0, a: -Math.PI / 2 });
  for (let i = 0; i < 60 * 6 && !p.lit; i++) { step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; }
  assert.equal(p.lit, true);
  st.enemies.length = 0; st.queue.length = 0; p.siege = null; st.crew[1].station = STATION.SHIELD; st.crew[1].travel = 0; copilot.think = 1e6;
  for (const a of [0, 2, 4]) { const e = spawnEnemy(st, 'flurry', st.ship.x + Math.cos(a) * 120, st.ship.y + Math.sin(a) * 120); e.stun = 2; }
  let braced = false; for (let i = 0; i < 30 && !braced; i++) { step(st, [still, copilot.update(st, DT)], DT); braced = heard(st).includes('brace'); st.events.length = 0; }
  assert.ok(braced);
});
