/* The Night Sea: open dark water round the Big Dark's lair, with islands in it and a lighthouse on each. What a lit lighthouse does for a ship, and what the dark does to one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrongWithMap } from '../check-seas.mjs';
import { layOut, seaDef } from '../../ship/content/journey.js';
import nightSea from '../../ship/content/seas/night-sea/sea.js';
import { ETYPES, WAVES } from '../../ship/content/shadows.js';
import { CELL, FIREFLY, FREED_R, LIGHT_MAX, PALL, STATION } from '../../ship/content/tuning.js';
import { cloaked, damageEnemy, inLight, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { los, parseLevel, solidAt } from '../../ship/rules/sea.js';
import { readSave, saveData } from '../../ship/app/save-data.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, still } from './sea.mjs';

const MAP = layOut(nightSea.map), LV = parseLevel('night-sea'), from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const houses = LV.beacons.map((b, k) => ({ ...b, k })).filter(b => b.lighthouse), harbour = houses.reduce((a, b) => from(b, LV.start) < from(a, LV.start) ? b : a);
const door = { x: LV.boss.x, y: LV.boss.y + 8 * CELL };   // where the nave opens on the sea
// the Night Sea with nothing in the water and nothing about to happen: the ship is set down where it is wanted
function dark(at = LV.start) {
  const st = newState('night-sea'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.spores.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 0; st.crew[0].station = STATION.HELM;
  Object.assign(st.ship, { x: at.x, y: at.y, vx: 0, vy: 0 }); return st;
}
// the sea goes on with nobody at a station and the ship held where it is. Gives every event heard; `each` may stop it
function run(st, seconds, each) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) { step(st, [still, still], DT); Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0; heard.push(...st.events); const stop = each && each(st.events) === false; st.events.length = 0; if (stop) break; }
  return heard;
}
const names = events => events.map(e => e.e);
const light = (st, house) => { st.beacon[house.k] = 1; };
const beside = (house, dx = 120, dy = 0) => ({ x: house.x + dx, y: house.y + dy });
// one at the front light keeps it on a place for so many seconds, as a thumb would
function shootAt(st, place, seconds) {
  st.crew[1].station = STATION.FRONT_LIGHT; st.ship.a = Math.atan2(place.y - st.ship.y, place.x - st.ship.x); const heard = [];
  for (let i = 0; i < seconds * 60; i++) { const d = from(place, st.ship); step(st, [still, { x: (place.x - st.ship.x) / d, y: (place.y - st.ship.y) / d, h: 1, d: 0 }], DT); heard.push(...names(st.events)); st.events.length = 0; }
  return heard;
}

test('the Night Sea is laid out whole: every firefly, the nest and the guardian can be reached', () => {
  assert.deepEqual(wrongWithMap(MAP), []); assert.equal(seaDef('night-sea').map.join('\n'), MAP.join('\n'));
});

test('it is open dark water with islands in it, not a field with caves: hardly a wall but the shore and the lair', () => {
  const all = MAP.join(''), count = chars => [...all].filter(ch => chars.includes(ch)).length, lairAt = p => from(p, LV.boss) < 9.5 * CELL;
  let water = 0, rock = 0;   // inside the shore: every cell with water on both sides of it in its row and above and below it in its column
  MAP.forEach((line, r) => [...line].forEach((ch, c) => {
    if (lairAt({ x: (c + .5) * CELL, y: (r + .5) * CELL })) return;
    const col = MAP.map(l => l[c]).join(''), inside = /[^#]/.test(line.slice(0, c)) && /[^#]/.test(line.slice(c + 1)) && /[^#]/.test(col.slice(0, r)) && /[^#]/.test(col.slice(r + 1));
    if (ch !== '#') water++; else if (inside) rock++;
  }));
  assert.ok(water > 2400, `only ${water} cells of water`); assert.ok(rock / (rock + water) < .08, `${(100 * rock / (rock + water)).toFixed(0)}% of what is inside the shore is rock`);
  assert.equal(count('UVTXYZOJuvtxyzoj'), 0, 'a door in open water'); assert.equal(count('<>^_'), 0);
  assert.ok(houses.length >= 8, `${houses.length} lighthouses`); assert.ok(count('fgF') >= 24 && count('fgF') <= 34, `${count('fgF')} fireflies`); assert.ok(count('c') >= 3, 'fewer than three crystals');
});

test('the ship starts in a harbour, with a lighthouse in reach of its lights and nothing that bites within a screen of it', () => {
  assert.ok(from(harbour, LV.start) < 450, `the nearest lighthouse is ${from(harbour, LV.start).toFixed(0)} away`); assert.ok(los({ lv: LV, doorOpen: {} }, LV.start.x, LV.start.y, harbour.x, harbour.y));
  for (const p of [...LV.waves, ...LV.lurkers, ...LV.statics, ...LV.spores, ...LV.cages]) assert.ok(from(p, LV.start) > 700, `something waits ${from(p, LV.start).toFixed(0)} from the start`);
  assert.ok(LV.fireflies.some(f => from(f, harbour) < FREED_R), 'no firefly in the harbour'); assert.equal(harbour.gutters, false);
});

test('a lighthouse is lit by shooting it. Lit, it gives the lantern a light back and says so, and opens no door', () => {
  const st = dark(beside(harbour, 0, 260)), had = st.ship.light;
  const heard = shootAt(st, harbour, 6);
  assert.ok(st.beacon[harbour.k] >= 1, `after six seconds it is ${(st.beacon[harbour.k] * 100).toFixed(0)}% lit`); assert.equal(heard.filter(e => e === 'lighthouse').length, 1);
  assert.ok(!heard.includes('door') && !heard.includes('beacon')); assert.equal(st.ship.light, had + 1);
  assert.equal(inLight(st, st.ship.x, st.ship.y), true); assert.equal(inLight(st, harbour.x + FREED_R + 30, harbour.y), false);
});

test('a lighthouse that is dark lights nothing', () => {
  const st = dark(beside(harbour)); assert.equal(inLight(st, st.ship.x, st.ship.y), false);
  st.beacon[harbour.k] = .9; assert.equal(inLight(st, st.ship.x, st.ship.y), false);
});

test('spit dies in the light of a lit lighthouse, and flies on through the dark', () => {
  const st = dark(beside(harbour)); st.ship.inv = 1e6;
  const spit = () => { st.blobs.length = 0; st.blobs.push({ id: st.nextId++, x: harbour.x - 200, y: harbour.y - 200, vx: 0, vy: 0, life: 4 }); return names(run(st, .3)); };
  assert.ok(!spit().includes('fizz')); assert.equal(st.blobs.length, 1);
  light(st, harbour); assert.ok(spit().includes('fizz')); assert.equal(st.blobs.length, 0);
});

test('a shade cannot be hurt in the dark: shots sink into it. In the light of a lit lighthouse it is bare', () => {
  const st = dark(beside(harbour)), shade = spawnEnemy(st, 'shade', harbour.x - 150, harbour.y - 150);
  assert.equal(cloaked(st, shade), true); damageEnemy(st, shade, 1, shade.x, shade.y); assert.equal(shade.hp, ETYPES.shade.hp); assert.deepEqual(names(st.events), ['sink']);
  light(st, harbour); st.events.length = 0;
  assert.equal(cloaked(st, shade), false); damageEnemy(st, shade, 1, shade.x, shade.y); assert.equal(shade.hp, ETYPES.shade.hp - 1); assert.ok(names(st.events).includes('spark'));
});

test('a shade bites in the dark, and in the light it has no bite: nor does the shield or the dew hurt it in the dark', () => {
  const st = dark(beside(harbour)), at = { x: st.ship.x + 30, y: st.ship.y }, had = st.ship.light;
  st.ship.shieldA = Math.PI; const shade = Object.assign(spawnEnemy(st, 'shade', at.x, at.y), { stun: 0, up: 0 }); run(st, .05);   // one that is up already
  assert.equal(st.ship.light, had - 1, 'in the dark it did not bite');
  st.ship.inv = 0; st.ship.shieldA = 0; Object.assign(shade, at, { stun: 0 }); st.slime.push({ id: st.nextId++, x: at.x, y: at.y, r: 60, life: 5, life0: 5, dps: 9 }); run(st, .05);
  assert.equal(shade.hp, ETYPES.shade.hp, 'the shield or the dew hurt it through its cloak'); assert.equal(st.ship.light, had - 1, 'it bit through the shield');
  st.slime.length = 0; light(st, harbour); st.ship.inv = 0; st.ship.shieldA = Math.PI; Object.assign(shade, at, { stun: 0 }); run(st, .05);
  assert.equal(st.ship.light, had - 1, 'in the light it still bit'); assert.ok(from(shade, st.ship) >= shade.r + 30, 'they are inside each other');
});

test('a shade comes up out of the dark as the Big Dark does: for more than a second it is a shape in the water that bites nothing and that nothing touches, even in a light, and then it is whole', () => {
  const st = dark(beside(harbour)); light(st, harbour); const at = { x: st.ship.x + 30, y: st.ship.y }, had = st.ship.light; st.ship.inv = 0; st.ship.shieldA = Math.PI;
  const shade = spawnEnemy(st, 'shade', at.x, at.y); let rising = 0;
  run(st, 3, () => { if (!(shade.sink > .5)) return false; rising += DT; if (rising < .1) assert.ok(guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0).enemies.find(e => e.id === shade.id).sink > .5, 'the other phone sees it whole'); Object.assign(shade, { stun: 0 }); damageEnemy(st, shade, 1, shade.x, shade.y); assert.equal(shade.hp, ETYPES.shade.hp, 'it was hurt while it was a shape'); assert.ok(from(shade, at) < 2, 'it moved'); });
  assert.ok(rising >= 1.1 && rising <= 1.3, `it took ${rising.toFixed(2)}s to come up`); assert.equal(st.ship.light, had, 'it bit before it was whole');
  run(st, .1); assert.equal(shade.sink, 0); damageEnemy(st, shade, 1, shade.x, shade.y); assert.equal(shade.hp, ETYPES.shade.hp - 1);
});

test('a cage in the Night Sea is guarded by shades, and they come when it is shot open', () => {
  const cage = LV.cages[0], st = dark({ x: cage.x + 200, y: cage.y }); st.ship.inv = 1e6;
  const heard = shootAt(st, cage, 3); assert.ok(heard.includes('cage')); run(st, 2.5);
  assert.equal(st.enemies.filter(e => e.type === 'shade').length, LV.cageGuards); assert.equal(st.enemies.filter(e => e.type === 'hunter').length, 0);
});

test('a lurker cannot hide in the light of a lit lighthouse', () => {
  const st = dark(beside(harbour, 0, 300)), lurker = Object.assign(spawnEnemy(st, 'lurker', harbour.x - 200, harbour.y), { mode: 'hide', cool: 9 });
  run(st, 1); assert.equal(lurker.mode, 'hide');
  light(st, harbour); run(st, 1); assert.notEqual(lurker.mode, 'hide'); damageEnemy(st, lurker, 1); assert.equal(lurker.hp, ETYPES.lurker.hp - 1);
});

test('every lighthouse shows the way to two others over open water, and is shown by those two: round the lair and home to the harbour', () => {
  const sea = { lv: LV, doorOpen: {} }, seen = new Set([harbour.k]), todo = [harbour.k]; let steps = 0;
  for (const h of houses) {
    assert.equal(h.shows.length, 2, 'a lighthouse shows two ways');
    for (const k of h.shows) { const o = LV.beacons[k]; assert.ok(o.lighthouse && k !== h.k); assert.ok(o.shows.includes(h.k), 'the way shown leads nowhere back'); assert.ok(los(sea, h.x, h.y, o.x, o.y), `rock between the lighthouses at ${h.x},${h.y} and ${o.x},${o.y}`); assert.ok(from(h, o) < 24 * CELL, 'the next light is out of all reach'); }
  }
  while (todo.length) { const k = todo.pop(); steps++; for (const n of LV.beacons[k].shows) if (!seen.has(n)) { seen.add(n); todo.push(n); } }
  assert.equal(seen.size, houses.length, 'a lighthouse no light leads to'); assert.equal(steps, houses.length);
  // round the lair: the ways shown never cross it
  for (const h of houses) for (const k of h.shows) for (let u = 0; u <= 1; u += .05) { const o = LV.beacons[k], p = { x: h.x + (o.x - h.x) * u, y: h.y + (o.y - h.y) * u }; assert.ok(from(p, LV.boss) > 9 * CELL, 'a way shown runs through the lair'); }
});

test('every firefly and every cage is on an island or on a way a lighthouse shows: none is lost in the open dark', () => {
  const toWay = p => Math.min(...houses.flatMap(h => h.shows.map(k => { const o = LV.beacons[k], vx = o.x - h.x, vy = o.y - h.y, u = Math.max(0, Math.min(1, ((p.x - h.x) * vx + (p.y - h.y) * vy) / (vx * vx + vy * vy))); return Math.hypot(p.x - h.x - vx * u, p.y - h.y - vy * u); })));
  const islets = LV.gems;   // a gem is the prize of a small island off the ways, and the only thing that is
  for (const p of [...LV.fireflies, ...LV.cages]) assert.ok(toWay(p) < 5.5 * CELL || islets.some(g => from(g, p) < 4 * CELL), `the one at ${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)} is ${(toWay(p) / CELL).toFixed(1)} cells from any way`);
  for (const g of LV.gems) assert.ok(toWay(g) > 3 * CELL, 'a gem lies on the way');
});

test('a lighthouse within the Big Dark’s breath gutters while the ship is in its light: after a breath of over a second a pall puts it out for a while, and it comes back', () => {
  const house = houses.find(h => h.gutters), st = dark(beside(house)); st.ship.inv = 1e6; light(st, house);
  let breath = 0, out = false;
  run(st, 40, events => { if (st.lighthouses[house.k].breath > 0) breath += DT; if (names(events).includes('pall')) { out = true; return false; } });
  assert.ok(out, 'no pall came over it'); assert.ok(breath >= 1 && breath <= 1.6, `it guttered for ${breath.toFixed(2)}s`);
  assert.equal(inLight(st, st.ship.x, st.ship.y), false); assert.ok(st.lighthouses[house.k].out > PALL.lasts - 1); assert.ok(st.beacon[house.k] >= 1, 'it has to be lit again');
  run(st, PALL.lasts + .2); assert.equal(st.lighthouses[house.k].out, 0); assert.equal(inLight(st, st.ship.x, st.ship.y), true);
});

test('a lighthouse out of its breath never gutters, and one within it only for a ship in its light', () => {
  const st = dark(beside(harbour)); light(st, harbour); assert.ok(!names(run(st, 40)).includes('pall'));
  const house = houses.find(h => h.gutters), far = dark(beside(house, FREED_R + 200)); light(far, house); assert.ok(!names(run(far, 40)).includes('pall'));
});

test('the lighthouses in its breath stand two together, near enough to cross from one to the other while the first is out', () => {
  const inBreath = houses.filter(h => h.gutters); assert.equal(inBreath.length, 2);
  const apart = from(inBreath[0], inBreath[1]); assert.ok(apart > FREED_R && apart < 2.6 * FREED_R, `they are ${apart.toFixed(0)} apart`);
  assert.ok(inBreath.every(h => h.y < LV.boss.y - 10 * CELL), 'they are not behind the lair, where its breath would reach');
});

test('the other devices are told which lighthouses are lit, which is under a pall and which gutters', () => {
  const st = dark(), [a, b, c] = houses; light(st, a); light(st, b); light(st, c); st.lighthouses[b.k].out = 3; st.lighthouses[c.k].breath = .5;
  const seen = view => [a, b, c].map(h => [view.beacon[h.k] >= 1, view.lighthouses[h.k].out > 0, view.lighthouses[h.k].breath > 0]);
  const guest = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0), want = [[true, false, false], [true, true, false], [true, false, true]];
  assert.deepEqual(seen(hostView(st)), want); assert.deepEqual(seen(guest), want);
  assert.equal(inLight(guest, a.x, a.y), true); assert.equal(inLight(guest, b.x, b.y), false, 'a guest draws a light under a pall as burning');
});

test('a calm stretch leads from the harbour up to the lair’s door, with a crystal and moss on it', () => {
  const onWay = p => Math.abs(p.x - door.x) < 5 * CELL && p.y > door.y && p.y < LV.start.y + 2 * CELL;
  assert.ok(Math.abs(LV.start.x - door.x) < 3 * CELL && LV.start.y > door.y, 'the harbour is not south of the door');
  assert.ok(LV.checkpoints.some(onWay), 'no crystal between the harbour and the door'); assert.ok(LV.moss.some(onWay), 'no moss there');
  for (const p of [...LV.waves, ...LV.lurkers, ...LV.statics, ...LV.spores, ...LV.cages]) assert.ok(!onWay(p), 'something waits on the calm stretch');
});

test('the crew has met everything the Big Dark will ask of it before it reaches the lair: spit, a cloak, a cage, a charge to block, a thief and a pall', () => {
  const waves = LV.waves.map(w => WAVES[w.type].map(([kind]) => kind)).flat();
  assert.ok(waves.includes('spitter'), 'no spit'); assert.ok(waves.includes('magpie'), 'no thief'); assert.equal(ETYPES[LV.guards].cloak, true, 'no cloak');
  assert.ok(LV.cages.length >= 6); assert.ok(LV.statics.some(z => ETYPES[z.type].shell), 'nothing that rears and charges'); assert.ok(houses.some(h => h.gutters), 'no pall');
  // and each of those where a lighthouse stands, so that it is met in the light or at the edge of it
  for (const cage of LV.cages) assert.ok(houses.some(h => from(h, cage) < 2 * FREED_R), 'a cage with no lighthouse near it');
});

test('a copilot at the helm makes for a lighthouse that is dark, and one at a light shoots it', () => {
  const st = dark(beside(harbour, 0, 300)); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.said.all = 1; st.bossSpawned = true; st.gemTaken.fill(true); st.cages.forEach(c => { c.open = true; }); houses.forEach(h => { if (h !== harbour) light(st, h); });
  st.ship.light = LIGHT_MAX - 1; copilot.reset(); const goal = copilot.objective(st); assert.ok(from(goal, harbour) < 200, 'it makes for something else');
  st.ship.a = -Math.PI / 2; st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.think = 1e6;
  for (let i = 0; i < 60 * 8 && st.beacon[harbour.k] < 1; i++) { step(st, [still, { ...copilot.update(st, DT), h: 1, d: 0 }], DT); st.events.length = 0; }
  assert.ok(st.beacon[harbour.k] >= 1, 'it did not light it'); assert.ok(st.ship.light <= LIGHT_MAX);
});

test('a ship that goes dark out on the water wakes by the lighthouse it lit last, not back in the harbour', () => {
  const far = houses.reduce((a, b) => b.y < a.y ? b : a), st = dark(beside(far, 0, 260));
  shootAt(st, far, 6); assert.ok(st.beacon[far.k] >= 1);
  Object.assign(st.ship, { x: far.x + 500, y: far.y + 300, light: 0, inv: 0 }); step(st, [still, still], DT);
  assert.equal(st.stats.dark, 1); assert.ok(from(st.ship, far) < 120, 'it woke somewhere else'); assert.ok(!solidAt(st, st.ship.x, st.ship.y), 'it woke in the bark');
  assert.ok(inLight(st, st.ship.x, st.ship.y), 'it woke in the dark');
});

test('a shade that has lost the ship goes back into the dark: it does not wait about the sea for ever, and is no shadow killed', () => {
  const north = houses.reduce((a, b) => b.y < a.y ? b : a), st = dark(LV.start), near = spawnEnemy(st, 'shade', st.ship.x + 300, st.ship.y - 200), far = spawnEnemy(st, 'shade', north.x, north.y + 100);
  run(st, 8); assert.ok(st.enemies.includes(near), 'one that is still about the ship went too'); assert.ok(!st.enemies.includes(far), 'it waits'); assert.equal(st.stats.kills, 0);
});

test('a copilot in the light of a lit lighthouse does not take the shield against spit: it dies at the edge of that light, and the spitter is worth a shot', () => {
  const st = dark(beside(harbour, 60)); light(st, harbour); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; st.ship.a = 0;
  const spitter = spawnEnemy(st, 'spitter', harbour.x + 330, harbour.y); spitter.cool = 99;
  st.blobs.push({ id: st.nextId++, x: harbour.x + 280, y: harbour.y, vx: -150, vy: 0, life: 5 });
  copilot.reset(); copilot.update(st, DT); assert.equal(st.crew[1].station, STATION.FRONT_LIGHT, 'it left the light for the shield');
  // out in the dark, with no lighthouse to light, the same spit is worth the shield
  const out = dark(door); out.crew[1].station = STATION.FRONT_LIGHT; out.crew[1].travel = 0; out.ship.a = 0; assert.ok(houses.every(h => from(h, door) > 400));
  out.blobs.push({ id: out.nextId++, x: door.x + 220, y: door.y, vx: -150, vy: 0, life: 5 });
  copilot.reset(); copilot.update(out, DT); assert.equal(out.crew[1].station, STATION.SHIELD);
});

test('a copilot at a light lights a dark lighthouse beside the ship before it shoots at what is round it: its light is worth more than a shot', () => {
  const at = { x: harbour.x, y: harbour.y + 200 }, st = dark(at); st.said.all = 1; st.bossSpawned = true; st.ship.a = -Math.PI / 2; st.ship.inv = 1e6; assert.ok(st.beacon[harbour.k] < 1);
  st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset();
  // wisps off to one side of it, where a shot at them is no shot at the lighthouse, and more of them than can be shot away
  const wisps = [0, 1, 2].map(k => spawnEnemy(st, 'wisp', at.x + 200, at.y - 90 - k * 30)); wisps.forEach(w => { w.hp = 1e6; });
  for (let i = 0; i < 60 * 6 && st.beacon[harbour.k] < 1; i++) { step(st, [still, { ...copilot.update(st, DT), h: 1, d: 0 }], DT); Object.assign(st.ship, at, { vx: 0, vy: 0 }); wisps.forEach((w, k) => Object.assign(w, { x: at.x + 200, y: at.y - 90 - k * 30 })); st.events.length = 0; }
  assert.ok(st.beacon[harbour.k] >= 1, 'it shot at the wisps and never lit it');
});

test('a crew that picks the Night Sea back up finds the lighthouses it lit still burning, and has the lights they gave it', () => {
  const st = dark(); const lit = houses.slice(0, 2); lit.forEach(h => light(st, h));
  const sv = readSave(JSON.stringify(saveData(st, null, 0))), again = newState(sv.sea, null, { gems: sv.gems, hold: sv.hold, resume: sv, log: sv.log });
  for (const h of houses) assert.equal(again.beacon[h.k] >= 1, lit.includes(h));
  assert.equal(again.ship.light, newState('night-sea').ship.light + 2, 'the lights those lighthouses gave are gone');
  assert.ok(inLight(again, lit[0].x + 100, lit[0].y));
  // and never more than the lantern holds
  houses.forEach(h => light(st, h)); const all = readSave(JSON.stringify(saveData(st, null, 0)));
  assert.equal(newState(all.sea, null, { gems: all.gems, hold: all.hold, resume: all, log: all.log }).ship.light, LIGHT_MAX);
});
