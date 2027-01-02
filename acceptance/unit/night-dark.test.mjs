/* The Big Dark in the Night Sea: cloaked in its lair, with three of the lantern's lights in cages. Nothing hurts it but in a light the crew has freed. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEY } from '../../ship/content/journey.js';
import { SCRIPT } from '../../ship/content/script.js';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { FIREFLY, FREED_R, LIGHT_MAX, SHIELD_ARC, STATION } from '../../ship/content/tuning.js';
import { cloaked, damageEnemy, inFreedLight, riseBoss, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { solidAt } from '../../ship/rules/sea.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { newState } from '../../ship/rules/state.js';
import { lightsReach } from '../../ship/rules/stations.js';
import { step } from '../../ship/rules/step.js';
import { DT, still } from './sea.mjs';

const D = BOSS_DEF.dark, ROOMS = ['west', 'east', 'north'], SHARE = D.hp * (1 - D.floor) / ROOMS.length;
const cages = st => st.enemies.filter(e => e.type === 'lightcage'), cage = (st, room) => cages(st).find(e => e.job === room);
const shades = st => st.enemies.filter(e => e.type === 'shade'), magpies = st => st.enemies.filter(e => e.type === 'magpie'), aboard = st => st.ff.filter(f => f.status === FIREFLY.ABOARD).length;
const lighthouses = st => st.lv.beacons.map((b, k) => ({ ...b, k })).filter(b => b.lighthouse);
// the Night Sea with every firefly aboard and nothing in the water but the Big Dark: the ship in the nave, inside the ring or still outside it
function lair({ closed = true } = {}) {
  const st = newState('night-sea'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true;
  st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.cages.forEach(c => { c.open = true; });
  const dark = riseBoss(st); Object.assign(st.ship, { x: dark.x, y: dark.y + (closed ? 420 : 900), vx: 0, vy: 0 });
  if (closed) { run(st, .1); assert.equal(st.arenaClosed, true); run(st, 1.3); }
  return { st, dark };
}
// the sea runs on with nobody at a station. `each` is called after every step; the ship is held where it is unless `drift`. Gives every event heard
function run(st, seconds, { each, drift } = {}) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) {
    step(st, [still], DT); if (!drift) Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0;   // nobody stops to talk
    heard.push(...st.events); if (each && each(st.events) === false) break; st.events.length = 0;
  }
  st.events.length = 0; return heard;
}
const same = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);   // a share is a third, and thirds do not add up to the last place
const names = events => events.map(e => e.e);
// Where a test reels it by hand with `keeps: 0` and strikes one great blow, the blow is taken whole: as if the crew had opened it as many times as that takes
const guestSees = st => guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
// a cage is shot open. Its guards are sent away unless they are wanted
function free(st, room, { guards } = {}) { cage(st, room).hp = 0; const heard = run(st, .05); if (!guards) st.enemies = st.enemies.filter(e => e.type !== 'shade'); return heard; }
// a place in a room: so far from where its cage stood, towards the crossing
function inRoom(st, room, out = 150) { const c = st.freed.find(f => f.room === room) || cage(st, room), A = st.arena, d = Math.hypot(A.x - c.x, A.y - c.y); return { x: c.x + (A.x - c.x) / d * out, y: c.y + (A.y - c.y) / d * out }; }
const sail = (st, to) => Object.assign(st.ship, to, { vx: 0, vy: 0 });
const lit = (st, dark) => inFreedLight(st, dark.x, dark.y);
// where a ship steps to as the Big Dark comes: off the line of its charge, to whichever side has water
function aside(st, dark, by = 190) { const { x, y } = st.ship, d = Math.hypot(x - dark.x, y - dark.y) || 1, ux = (x - dark.x) / d, uy = (y - dark.y) / d; return [1, -1].map(s => ({ x: x - uy * by * s, y: y + ux * by * s })).find(p => !solidAt(st, p.x, p.y)); }

test('it rises with three of the lantern\'s lights in cages, one at each end of its hall, and nothing hurts it or them until the ring closes', () => {
  const { st, dark } = lair({ closed: false });
  assert.deepEqual(cages(st).map(e => e.job), ROOMS); assert.deepEqual(cages(st).map(e => [e.x, e.y]), st.lv.limbs.map(p => [p.x, p.y]));
  for (const c of cages(st)) { damageEnemy(st, c, 5); assert.equal(c.hp, ETYPES.lightcage.hp); }
  damageEnemy(st, dark, 5); assert.equal(dark.hp, D.hp); assert.deepEqual(st.freed, []);
});

test('in the dark nothing hurts it: shots sink into it, and fire does not take', () => {
  const { st, dark } = lair(); assert.equal(cloaked(st, dark), true);
  damageEnemy(st, dark, 5, dark.x, dark.y); assert.equal(dark.hp, D.hp); assert.deepEqual(names(st.events), ['sink']);
  dark.burn = 3; dark.barb = 3; run(st, 2); assert.equal(dark.hp, D.hp);
});

test('with no light freed it keeps to what it did in the open sea: it spits, and it never charges', () => {
  const { st, dark } = lair(), heard = names(run(st, 20));
  assert.ok(heard.filter(e => e === 'spit').length >= 4, 'it hardly spat'); assert.ok(!heard.includes('rear') && !heard.includes('lunge'));
  assert.equal(dark.hp, D.hp);
});

test('it gathers its spit for a second before it spits: its mouth lights through the cloak, and no ring closes on it as when it rears', () => {
  const { st, dark } = lair(); let since = -1, spits = 0, shortest = 9; Object.assign(dark, { cool: 3, gatherT: 0 });   // it has not begun
  run(st, 20, { each: events => {
    if (names(events).includes('gather')) since = 0; else if (since >= 0) since += DT;
    if (since >= 0) { assert.ok(dark.mouth > 0, 'it gathers and nothing shows'); assert.equal(dark.tele, 0, 'a ring closes on it, as if it were about to charge'); }
    if (names(events).includes('spit')) { assert.ok(since >= 0, 'it spat with no warning at all'); shortest = Math.min(shortest, since); since = -1; spits++; }
  } });
  assert.ok(spits >= 4, `it spat ${spits} times`); assert.ok(shortest >= .95 && shortest < 1.5, `the shortest warning was ${shortest.toFixed(2)}s`);
});

test('a cage shot open frees its light: it burns where the cage stood, the lantern has a light back, the two shades that guarded it come out into that light, bare, and the Big Dark roars', () => {
  const { st, dark } = lair(), at = { x: cage(st, 'west').x, y: cage(st, 'west').y }, light = st.ship.light;
  const heard = free(st, 'west', { guards: true });
  assert.deepEqual(st.freed.map(f => [f.x, f.y, f.room]), [[at.x, at.y, 'west']]); assert.equal(cages(st).length, 2);
  assert.equal(st.ship.light, light + 1); assert.equal(shades(st).length, st.lv.cageGuards); for (const h of shades(st)) { assert.ok(!solidAt(st, h.x, h.y), 'a guard came out of the bark'); assert.equal(cloaked(st, h), false, 'a guard came out cloaked'); }
  assert.ok(names(heard).includes('freed')); assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [2]);
  assert.ok(dark.roar > 0); assert.equal(st.stats.kills, 0, 'a cage is not a shadow killed');
});

test('in a freed light it has no cloak, and out of that light it has it back', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3);
  Object.assign(dark, inRoom(st, 'west'), { mode: '' }); assert.equal(cloaked(st, dark), false);
  damageEnemy(st, dark, 5, dark.x, dark.y); assert.equal(dark.hp, D.hp - 5); assert.ok(names(st.events).includes('spark'));
  Object.assign(dark, { x: st.arena.x, y: st.arena.y }); damageEnemy(st, dark, 5, dark.x, dark.y); assert.equal(dark.hp, D.hp - 5);
});

test('while it reels from a charge it is bare wherever it is, light or no light', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3);
  Object.assign(dark, { x: st.arena.x, y: st.arena.y, mode: 'stun', modeT: 2 }); assert.equal(cloaked(st, dark), false);
  damageEnemy(st, dark, 5, dark.x, dark.y); assert.equal(dark.hp, D.hp - 5);
});

test('each light lets it be burnt down by a share and no further: then its cloak holds even in the light, until another is freed', () => {
  const { st, dark } = lair();
  for (const [k, room] of ROOMS.slice(0, 2).entries()) {
    free(st, room); run(st, 1.3); Object.assign(dark, inRoom(st, room), { mode: 'stun', modeT: 9 });
    damageEnemy(st, dark, 200, dark.x, dark.y); same(dark.hp, D.hp - SHARE * (k + 1));
    assert.equal(cloaked(st, dark), true); st.events.length = 0; damageEnemy(st, dark, 5, dark.x, dark.y); assert.deepEqual(names(st.events), ['sink']);
  }
});

test('its spit dies in a freed light', () => {
  const { st } = lair(); free(st, 'west'); const f = st.freed[0];
  st.blobs.push({ id: st.nextId++, x: f.x + FREED_R + 20, y: f.y, vx: -200, vy: 0, life: 4 }, { id: st.nextId++, x: st.arena.x, y: st.arena.y + 300, vx: 0, vy: 0, life: 4 });
  const heard = run(st, .4); assert.ok(names(heard).includes('fizz')); assert.equal(st.blobs.filter(b => b.vx === -200).length, 0); assert.ok(st.blobs.length >= 1);
});

test('with the ship in a freed light it waits at the edge of that light, rears for a second, and charges in with its cloak about it', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west'));
  let reared = 0, charged = false, inLight = false, early = false;
  run(st, 14, { each: events => {
    if (dark.mode === 'windup') { reared += DT; if (lit(st, dark)) early = true; assert.ok(dark.tele > 0, 'it rears and nothing shows'); }
    if (names(events).includes('lunge')) charged = true;
    if (charged && lit(st, dark)) { inLight = true; assert.equal(cloaked(st, dark), true); return false; }
  } });
  assert.ok(charged, 'it never charged'); assert.ok(reared >= .95, `it reared for ${reared.toFixed(2)}s`); assert.ok(!early, 'it reared inside the light'); assert.ok(inLight, 'its charge never reached the light');
});

test('a ship that steps aside leaves it head first in the bark behind where it stood, reeling', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west', 60));
  let reeling = false;
  run(st, 14, { drift: true, each: events => { if (names(events).includes('lunge')) sail(st, aside(st, dark)); if (dark.mode === 'stun' && lit(st, dark)) { reeling = true; return false; } } });
  assert.ok(reeling, 'it never reeled in the light'); assert.ok(!dark.wrapped, 'it reels because it hit the ship'); assert.equal(cloaked(st, dark), false); assert.ok(!solidAt(st, st.ship.x, st.ship.y));
});

test('a charge met with the shield leaves it reeling, and wide open', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west'));
  let open = false;
  run(st, 14, { each: () => { st.ship.shieldA = Math.atan2(dark.y - st.ship.y, dark.x - st.ship.x); if (dark.exposed > 0 && dark.mode === 'stun') { open = true; return false; } } });
  assert.ok(open, 'the shield never stopped it'); assert.equal(cloaked(st, dark), false); assert.ok(dark.modeT > 2.5);
});

test('it keeps out of a freed light unless it is charging, or reeling from a charge', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west'));
  let loiter = 0, longest = 0;
  run(st, 40, { each: () => { loiter = lit(st, dark) && !dark.mode && !(dark.stun > 0) ? loiter + DT : 0; longest = Math.max(longest, loiter); } });
  assert.ok(longest < 2.2, `it stood ${longest.toFixed(1)}s in the light with nothing to keep it there`);
});

test('with two lights freed it learns to breathe a pall over the light the ship is in. While it draws breath that light is torn at, and no ring closes on it as when it rears. Then the light goes out for a while, and comes back', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); free(st, 'east'); sail(st, inRoom(st, 'west'));
  let breath = 0, pall = false;
  run(st, 60, { each: events => { if (dark.mode === 'breath') { breath += DT; assert.equal(st.freed.filter(f => f.torn).length, 1, 'it draws breath and nothing shows'); assert.equal(dark.tele, 0, 'a ring closes on it, as if it were about to charge'); assert.ok(guestSees(st).freed.some(f => f.torn), 'the other phone is not told'); } else assert.equal(st.freed.filter(f => f.torn).length, 0); if (names(events).includes('pall')) { pall = true; return false; } } });
  assert.ok(pall, 'it never breathed on the light'); assert.ok(breath >= 1, `it drew breath for ${breath.toFixed(2)}s`);
  const west = st.freed.find(f => f.room === 'west'); assert.ok(west.out > 3); assert.equal(inFreedLight(st, st.ship.x, st.ship.y), false);
  assert.equal(st.freed.find(f => f.room === 'east').out, 0, 'the other light went out too');
  run(st, west.out + .2); assert.equal(west.out, 0); assert.equal(inFreedLight(st, st.ship.x, st.ship.y), true);
});

test('with one light freed it never breathes a pall', () => {
  const { st } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west'));
  assert.ok(!names(run(st, 40)).includes('pall'));
});

// how long it leaves between one charge and the next, at the shortest, with the ship sat in the north room for half a minute. Every charge has its full warning
function betweenCharges(st) {
  const at = []; let reared = 0; sail(st, inRoom(st, 'north'));
  run(st, 30, { each: events => { const dark = st.enemies.find(e => e.type === 'boss'); st.ship.light = LIGHT_MAX; if (dark.mode === 'windup') reared += DT; if (names(events).includes('lunge')) { at.push(st.time); assert.ok(reared >= .95, `it reared for ${reared.toFixed(2)}s`); reared = 0; } } });
  assert.ok(at.length >= 3, `it charged ${at.length} times`); return Math.min(...at.slice(1).map((t, i) => t - at[i]));
}

test('with every light freed it charges twice running: the second time from where the first left it, and it rears as long for that one', () => {
  const one = lair(); free(one.st, 'north'); run(one.st, 1.3); assert.ok(betweenCharges(one.st) > 4.5, 'with one light freed it already charges twice');
  const all = lair(); for (const room of ROOMS) { free(all.st, room); run(all.st, 1.3); }
  const gap = betweenCharges(all.st); assert.ok(gap < 3.6, `its charges are ${gap.toFixed(1)}s apart`);
});

test('burnt to half it runs: the sea is no longer dim, the lantern has all its light, the freed lights go home and the nest opens', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  Object.assign(dark, inRoom(st, 'north'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, D.hp * (1 - D.flees) + 1, dark.x, dark.y);
  const heard = names(run(st, .1)); assert.ok(heard.includes('bossflee'));
  assert.equal(st.bossDead, true); assert.equal(st.dim, false); assert.equal(st.ship.light, LIGHT_MAX); assert.deepEqual(st.freed, []); assert.ok(st.cues.length > 0, 'nobody says a word');
  st.cues.length = 0; run(st, 3); assert.ok(!st.enemies.some(e => e.type === 'boss'), 'it is still there'); assert.equal(st.nestOpen, true);
});

test('it cannot be made to run before every light is freed', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); free(st, 'east'); run(st, 1.3);
  Object.assign(dark, inRoom(st, 'east'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, 500, dark.x, dark.y);
  assert.ok(!names(run(st, .2)).includes('bossflee')); assert.equal(st.bossDead, false);
});

test('a ship that goes dark in the lair wakes in the water outside its door. The Big Dark is asleep again, and has back what the last light burnt and no more: the lights the crew freed still burn', () => {
  const { st, dark: was } = lair(); free(st, 'west'); run(st, 1.3); free(st, 'east'); run(st, 1.3); st.freed[0].out = 4; Object.assign(was, { hp: D.hp - SHARE - 6, keeps: 0 }); Object.assign(st.ff[0], { status: FIREFLY.STOLEN, by: was.id });
  st.ship.inv = 0; st.ship.light = 0; run(st, .05, { drift: true });
  assert.equal(st.arenaClosed, false); assert.deepEqual(st.freed.map(f => [f.room, f.out]), [['west', 0], ['east', 0]]); assert.deepEqual(cages(st).map(e => e.job), ['north']);
  const dark = st.enemies.find(e => e.type === 'boss'); same(dark.hp, D.hp - SHARE); assert.equal(dark.lurk, true); assert.equal(st.ff[0].by, dark.id, 'the firefly it kept is with nobody');
  assert.ok(!solidAt(st, st.ship.x, st.ship.y)); assert.ok(st.ship.y > st.arena.y + st.arena.r, 'it woke inside the lair');
  // back in through the door: it wakes without a roar for lights it has already lost, and can be burnt in them as before
  sail(st, { x: dark.x, y: dark.y + 420 }); const heard = names(run(st, 1.5)); assert.equal(st.arenaClosed, true); assert.ok(!heard.includes('phase') && !heard.includes('freed'));
  Object.assign(dark, inRoom(st, 'west'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, 500, dark.x, dark.y); same(dark.hp, D.hp - SHARE * 2);
});

test('a ship that came up the side of the nave wakes in water too: where it last was before the ring', () => {
  const { st, dark } = lair({ closed: false }); sail(st, { x: dark.x + 150, y: dark.y + 900 }); run(st, .1);
  sail(st, { x: dark.x + 150, y: dark.y + 430 }); run(st, .1); assert.equal(st.arenaClosed, true);
  st.ship.inv = 0; st.ship.light = 0; run(st, .05, { drift: true });
  assert.ok(!solidAt(st, st.ship.x, st.ship.y), 'it woke in the bark'); assert.ok(st.ship.y > st.arena.y + st.arena.r, 'it woke inside the lair');
});

test('the other devices are told which lights are free, which of them is out, and whether the Big Dark has its cloak', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); free(st, 'east'); st.freed[1].out = 4;
  const seen = view => ({ freed: view.freed.map(f => [f.x, f.y, f.out > 0]), cloak: view.enemies.find(e => e.type === 'boss').cloak });
  const guest = () => guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
  assert.equal(snapshot(st).fl.length, 2);
  Object.assign(dark, { x: st.arena.x, y: st.arena.y + 200, mode: '' });
  const want = { freed: st.freed.map(f => [f.x, f.y, f.out > 0]), cloak: true };
  assert.deepEqual(seen(hostView(st)), want); assert.deepEqual(seen(guest()), want);
  Object.assign(dark, inRoom(st, 'west'));
  assert.equal(seen(hostView(st)).cloak, false); assert.equal(seen(guest()).cloak, false);
});

// the copilot, alone at the front light of a ship that points at something, a second from now: where it is aiming
function copilotAims(st, at) {
  st.ship.a = Math.atan2(at.y - st.ship.y, at.x - st.ship.x); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
  let aim = null; for (let i = 0; i < 60; i++) aim = copilot.update(st, DT);
  return aim;
}
const towards = (st, aim, e) => { const d = Math.hypot(e.x - st.ship.x, e.y - st.ship.y); return (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / d > .98; };

test('a copilot at a light shoots a cage, not the cloak; and the Big Dark itself once it is bare', () => {
  const { st, dark } = lair(); sail(st, { x: st.arena.x - 150, y: st.arena.y + 40 }); Object.assign(dark, { x: st.arena.x + 150, y: st.arena.y + 40, mode: '', cool: 99 });
  const west = cage(st, 'west'); assert.ok(towards(st, copilotAims(st, west), west), 'not at the cage');
  free(st, 'west'); Object.assign(dark, inRoom(st, 'west', 250), { mode: '', roar: 0 }); sail(st, inRoom(st, 'west', 60));
  assert.ok(towards(st, copilotAims(st, dark), dark), 'not at the Big Dark, bare in the light');
});

test('a copilot at the helm makes for a cage it can open, and then for the light that was in it', () => {
  const { st } = lair(); copilot.reset();
  const goal = copilot.objective(st), near = cages(st).some(c => Math.hypot(goal.x - c.x, goal.y - c.y) < 480);
  assert.ok(near, 'it makes for no cage'); assert.ok(!solidAt(st, goal.x, goal.y));
  free(st, 'west'); copilot.reset(); const then = copilot.objective(st); assert.ok(inFreedLight(st, then.x, then.y), 'it does not make for the light');
});

test('in a freed light it has no bite but its charge: a ship it brushes on its way out is not hurt', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); st.ship.inv = 0; const light = st.ship.light;
  sail(st, inRoom(st, 'west', 200)); Object.assign(dark, { x: st.ship.x + 60, y: st.ship.y, mode: '', cool: 9 }); run(st, .3);
  assert.equal(st.ship.light, light); assert.ok(Math.hypot(dark.x - st.ship.x, dark.y - st.ship.y) >= dark.r + 30, 'they are inside each other');
  sail(st, { x: st.arena.x, y: st.arena.y + 250 }); Object.assign(dark, { x: st.ship.x + 60, y: st.ship.y, mode: '', cool: 9 }); run(st, .1);
  assert.equal(st.ship.light, light - 1, 'cloaked, its touch costs nothing');
});

test('caught in a light it cannot walk out of, it goes into the dark where it stands and comes out of it somewhere else', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  sail(st, inRoom(st, 'east')); const corner = { x: st.freed[0].x + 20, y: st.freed[0].y - 170 }; Object.assign(dark, corner, { mode: '', cool: 9 });
  let out = false; run(st, 6, { each: () => { if (!lit(st, dark) && !(dark.sink > .3)) { out = true; return false; } } });
  assert.ok(out, 'it is still in the west room, in the light');
});

test('when a light has done all it can, the Big Dark draws its cloak about it and keeps to the dark: a ship in that light is left alone for as long as it stays', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); sail(st, inRoom(st, 'west'));
  Object.assign(dark, inRoom(st, 'west', 250), { mode: 'stun', modeT: .5, keeps: 0 }); damageEnemy(st, dark, 200, dark.x, dark.y); same(dark.hp, D.hp - SHARE);
  const heard = names(run(st, 30)); assert.ok(heard.includes('cower'), 'it does not show that it is spent');
  for (const e of ['rear', 'lunge', 'spit', 'gather', 'breath', 'thief']) assert.ok(!heard.slice(heard.indexOf('cower')).includes(e), `it still does this to a ship at rest: ${e}`);
  assert.equal(cloaked(st, dark), true); assert.equal(lit(st, dark), false, 'it stands in the light');
  // out in the dark again it spits as before, and with the next light freed it comes for the ship again
  sail(st, { x: st.arena.x, y: st.arena.y + 250 }); assert.ok(names(run(st, 12)).includes('spit'), 'it has stopped spitting for good');
  free(st, 'east'); sail(st, inRoom(st, 'east')); assert.ok(names(run(st, 14)).includes('lunge'), 'it never charged again');
});

// a thief is on its way: the ship sits in the west room with every firefly aboard
function thieving() { const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); sail(st, inRoom(st, 'west')); return { st, dark }; }

test('it wants the fireflies back: with a light freed it sends a magpie out of its cloak for one of those aboard, and with none freed it sends none', () => {
  const none = lair(); assert.ok(!names(run(none.st, 40)).includes('thief')); assert.equal(magpies(none.st).length, 0);
  const { st, dark } = thieving(); let from = null;
  const heard = run(st, 40, { each: events => { if (names(events).includes('thief')) { from = Math.hypot(magpies(st)[0].x - dark.x, magpies(st)[0].y - dark.y); return false; } } });
  assert.ok(names(heard).includes('thief'), 'it sent nobody'); assert.equal(magpies(st).length, 1); assert.ok(from < dark.r + 80, `the thief came from ${from.toFixed(0)} away from it`);
  assert.ok(magpies(st).length <= 1 && !names(run(st, 10)).includes('thief'), 'it sends a second while the first is about');
});

test('a thief that takes a firefly brings it home to the Big Dark, which is the stronger for it and keeps the firefly', () => {
  const { st, dark } = thieving(), had = aboard(st); dark.hp = D.hp - 10; dark.thiefT = 99;
  const thief = Object.assign(spawnEnemy(st, 'magpie', st.ship.x + 40, st.ship.y), { stun: 0 }); st.ship.shieldA = Math.PI; run(st, .1);
  assert.equal(aboard(st), had - 1, 'it took nothing');
  let fed = false; run(st, 12, { each: events => { if (names(events).includes('fed')) { fed = true; return false; } } });
  assert.ok(fed, 'it never got home'); assert.equal(dark.hp, D.hp - 10 + D.thief.heals); assert.ok(!st.enemies.includes(thief) || thief.hp <= 0);
  const kept = st.ff.filter(f => f.status === FIREFLY.STOLEN); assert.equal(kept.length, 1); assert.equal(kept[0].by, dark.id); assert.equal(st.stats.kills, 0, 'a thief that got home is not a shadow killed');
  run(st, .5); const from = Math.hypot(kept[0].x - dark.x, kept[0].y - dark.y); assert.ok(from > dark.r && from < dark.r * 2, 'the firefly does not circle it where it can be seen');
});

test('a thief shot down on its way home drops the firefly where it falls', () => {
  const { st, dark } = thieving(), had = aboard(st); dark.thiefT = 99;
  const thief = Object.assign(spawnEnemy(st, 'magpie', st.ship.x + 40, st.ship.y), { stun: 0 }); st.ship.shieldA = Math.PI; run(st, .1); assert.equal(aboard(st), had - 1);
  sail(st, { x: st.ship.x, y: st.ship.y - 200 }); run(st, .3); const at = { x: thief.x, y: thief.y }; thief.hp = 0; run(st, .05);
  const dropped = st.ff.filter(f => f.status === FIREFLY.LOOSE); assert.equal(st.ff.filter(f => f.status === FIREFLY.STOLEN).length, 0); assert.equal(dropped.length, 1); assert.ok(Math.hypot(dropped[0].x - at.x, dropped[0].y - at.y) < 40); assert.equal(dark.hp, D.hp);
});

test('when it runs it lets go of every firefly it kept, its thieves fall, and the nest opens once the crew has them all aboard again', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  const [mine, carried] = st.ff; Object.assign(mine, { status: FIREFLY.STOLEN, by: dark.id }); const thief = spawnEnemy(st, 'magpie', st.arena.x, st.arena.y + 200); Object.assign(carried, { status: FIREFLY.STOLEN, by: thief.id });
  Object.assign(dark, inRoom(st, 'north'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, D.hp * (1 - D.flees) + 1, dark.x, dark.y); run(st, 3);
  assert.equal(st.bossDead, true); assert.equal(magpies(st).length, 0); assert.deepEqual([mine.status, carried.status], [FIREFLY.LOOSE, FIREFLY.LOOSE]); assert.equal(st.nestOpen, false);
  for (const f of [mine, carried]) { sail(st, f); run(st, .1); } assert.equal(st.nestOpen, true);
});

test('when it runs, every lighthouse in the Night Sea is lit, and none of them gutters again', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  assert.ok(lighthouses(st).every(h => st.beacon[h.k] < 1)); st.lighthouses[lighthouses(st).find(h => h.gutters).k].out = 5;
  Object.assign(dark, inRoom(st, 'north'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, D.hp * (1 - D.flees) + 1, dark.x, dark.y); const heard = names(run(st, .2));
  assert.ok(heard.includes('lighthouses')); assert.ok(lighthouses(st).every(h => st.beacon[h.k] >= 1 && st.lighthouses[h.k].out === 0));
  const house = lighthouses(st).find(h => h.gutters); sail(st, { x: house.x + 100, y: house.y }); st.cues.length = 0; assert.ok(!names(run(st, 30)).includes('pall'));
});

test('a copilot at the helm does not go after a firefly the Big Dark keeps', () => {
  const { st, dark } = lair(); free(st, 'west'); Object.assign(st.ff[0], { status: FIREFLY.STOLEN, by: dark.id, x: dark.x, y: dark.y });
  copilot.reset(); const goal = copilot.objective(st); assert.ok(inFreedLight(st, goal.x, goal.y), 'it leaves the light for the firefly');
});

test('a copilot at the helm steps out of the way of most of its charges, at whichever light it waits', () => {
  for (const room of ROOMS) {
    const { st } = lair(); free(st, room); run(st, 1.3); sail(st, inRoom(st, room, 140)); st.ship.inv = 0;
    st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
    let charges = 0, hit = 0;
    for (let i = 0; i < 40 * 60; i++) {
      const was = st.ship.light; st.enemies = st.enemies.filter(e => e.type === 'boss' || e.type === 'lightcage'); st.blobs.length = 0;   // nothing but its charge
      step(st, [still, { ...copilot.update(st, DT), h: 0, d: 0 }], DT); st.scene.length = 0;
      if (names(st.events).includes('lunge')) charges++; if (st.ship.light < was) hit++; st.ship.light = LIGHT_MAX; st.events.length = 0;
    }
    assert.ok(charges >= 4, `in the ${room} room it charged ${charges} times`); assert.ok(hit <= charges / 4, `in the ${room} room ${hit} of ${charges} charges hit`);
  }
});

test('a caged light shot open while it still roars is a light freed all the same: it roars for it, and can be burnt by that share', () => {
  const { st, dark } = lair({ closed: false }); sail(st, { x: dark.x, y: dark.y + 420 }); run(st, .1); assert.equal(st.arenaClosed, true); assert.ok(dark.roar > 0, 'it is not roaring');
  const light = st.ship.light, heard = names([...free(st, 'west'), ...run(st, 3)]);
  assert.ok(heard.includes('freed')); assert.equal(st.ship.light, light + 1); assert.ok(heard.includes('phase'), 'it never noticed the light was gone');
  Object.assign(dark, inRoom(st, 'west'), { mode: 'stun', modeT: 9, keeps: 0 }); damageEnemy(st, dark, 500, dark.x, dark.y); same(dark.hp, D.hp - SHARE);
  run(st, .2); assert.equal(dark.spent, true, 'it does not know that light has done all it can');
});

test('it comes up out of the dark for a full second as a shape in the water, with no bite and nothing to hit: a ship that is where it comes up is not hurt until it is whole', () => {
  const { st, dark } = lair(); st.ship.inv = 0; const light = st.ship.light;
  Object.assign(dark, { x: st.arena.x, y: st.arena.y - 300, mode: '', cool: 9, blind: 3 });   // it has lost sight of the ship: it goes into the dark, and this time it has nowhere to come up but right on top of the ship. It holds its breath as long as it can first
  let came = -1, whole = -1, t = 0;
  const heard = names(run(st, 7, { each: events => { t += DT; st.ship.inv = 0; if (dark.mode === 'gone' && !dark.came) dark.spot = [st.ship.x + 20, st.ship.y]; if (names(events).includes('blink')) came = t; if (came >= 0 && whole < 0 && !(dark.sink > .5)) whole = t; if (names(events).includes('hurt')) return false; } }));
  assert.ok(came >= 0, 'it never came out'); assert.ok(came >= 2.5, `with nowhere to come up but under the ship, it held its breath for only ${came.toFixed(2)}s`); assert.ok(whole - came >= 1, `it could bite ${(whole - came).toFixed(2)}s after it showed`);
  assert.ok(heard.includes('hurt'), 'whole again, and in the dark, it has lost its bite'); assert.equal(st.ship.light, light - 1);
});

test('it cannot be struck down, however hard the blow: one that takes all its strength at once still sends it running, and the sea has its ending', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  Object.assign(dark, inRoom(st, 'north'), { mode: 'stun', modeT: 9, keeps: 0 }); st.ship.light = 2; damageEnemy(st, dark, D.hp * 3, dark.x, dark.y);
  const heard = names(run(st, .1)); assert.ok(heard.includes('bossflee'), 'it never ran'); assert.ok(!heard.includes('pop'), 'it burst like any shadow'); assert.ok(heard.includes('lighthouses'));
  assert.equal(st.dim, false); assert.equal(st.ship.light, LIGHT_MAX); assert.ok(lighthouses(st).every(h => st.beacon[h.k] >= 1), 'a lighthouse is still dark');
  assert.equal(dark.mode, 'flee'); run(st, 3); assert.ok(!st.enemies.some(e => e.type === 'boss')); assert.equal(st.nestOpen, true); assert.equal(st.stats.kills, 0, 'it was counted as a shadow killed');
});

test('a charge that lands on the ship does not open it: it has what it came for, and it keeps its cloak about it there in the light until it is out of it', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west')); st.ship.inv = 0; const light = st.ship.light;
  let hit = false, bare = 0, sunk = 0;
  run(st, 14, { each: events => {
    st.ship.shieldA = Math.atan2(dark.y - st.ship.y, dark.x - st.ship.x) + Math.PI;   // the shield is turned away from it: nothing meets the charge
    if (names(events).includes('hurt')) hit = true; if (!hit) { st.ship.inv = 0; return; }
    if (!cloaked(st, dark)) bare++; const hp = dark.hp; damageEnemy(st, dark, 1, dark.x, dark.y); if (dark.hp < hp) sunk++;
    if (!lit(st, dark) && dark.mode === '') return false;
  } });
  assert.ok(hit, 'it never landed'); assert.ok(st.ship.light < light); assert.equal(bare, 0, 'being hit left it bare'); assert.equal(sunk, 0, 'being hit let the crew burn it');
});

test('it charges with its cloak about it: while it comes through a freed light at the ship nothing hurts it, and it is bare only once the charge has gone wrong', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west', 60));
  let charging = 0, bare = 0;
  run(st, 14, { drift: true, each: events => { if (names(events).includes('lunge')) sail(st, aside(st, dark)); if (dark.mode === 'charge' && lit(st, dark)) { charging++; if (!cloaked(st, dark)) bare++; } if (dark.mode === 'stun') return false; } });
  assert.ok(charging > 5, 'it never charged through the light'); assert.equal(bare, 0); assert.equal(dark.mode, 'stun'); assert.equal(cloaked(st, dark), false);
});

test('it steps out of the dark behind a ship that is under way, never in its path, and well over a second of flying from it', () => {
  for (const [vx, vy] of [[0, -260], [260, 0], [-260, 0], [0, 260], [184, -184]]) {
    const { st, dark } = lair(); sail(st, { x: st.arena.x, y: st.arena.y + 40 }); st.ship.inv = 0;
    Object.assign(dark, { x: st.arena.x, y: st.arena.y - 300, mode: '', cool: 9, blind: 3 });   // it has lost sight of the ship: it will go into the dark and come out by it
    let came = null; const from = { x: st.ship.x, y: st.ship.y };
    const heard = run(st, 3, { drift: true, each: events => { Object.assign(st.ship, { vx, vy, shieldA: Math.atan2(-vy, -vx) });   // the shield is held astern, so the ship's open side is dead ahead
       if (Math.hypot(st.ship.x - from.x, st.ship.y - from.y) > 150) Object.assign(st.ship, from); const b = events.find(e => e.e === 'blink'); if (b) came = { x: b.x - st.ship.x, y: b.y - st.ship.y }; if (came && dark.mode !== 'blink') return false; } });
    assert.ok(came, `heading ${vx},${vy}: it never came out`); assert.ok(!names(heard).includes('hurt'), `heading ${vx},${vy}: it bit as it came`);
    assert.ok(came.x * vx + came.y * vy <= 0, `heading ${vx},${vy}: it came out ahead of the ship`); assert.ok(Math.hypot(came.x, came.y) >= 210, `heading ${vx},${vy}: it came out ${Math.hypot(came.x, came.y).toFixed(0)} from the ship`);
  }
});

test('a thief is let out only from the dark and from a distance, and hangs at its hem for a second before it flies: no firefly is gone before the crew could have seen the thief', () => {
  // beside the ship and bare in the light, it lets nobody out
  const close = thieving(); Object.assign(close.dark, inRoom(close.st, 'west', 260), { mode: '', cool: 9, thiefT: 0 });
  assert.ok(!names(run(close.st, 1.2, { each: () => { Object.assign(close.dark, inRoom(close.st, 'west', 260), { mode: '', cool: 9, litT: 0 }); } })).includes('thief'), 'it let a thief out beside the ship, bare');
  // from the dark, it does: and from the chirp to the theft there is well over a second
  const { st, dark } = thieving(); dark.thiefT = 0; let out = -1, stolen = -1, t = 0, hung = 0;
  run(st, 20, { each: events => {
    t += DT; const ev = names(events);
    if (ev.includes('thief')) { out = t; assert.equal(cloaked(st, dark), true, 'it was bare'); assert.ok(Math.hypot(dark.x - st.ship.x, dark.y - st.ship.y) >= D.thief.clear, 'it was beside the ship'); }
    const m = magpies(st)[0]; if (m && out >= 0 && Math.hypot(m.vx, m.vy) < 30 && Math.hypot(m.x - dark.x, m.y - dark.y) < dark.r + 60) hung += DT;
    if (ev.includes('steal')) { stolen = t; return false; }
  } });
  assert.ok(out >= 0, 'it sent nobody'); assert.ok(stolen >= 0, 'the thief never reached the ship'); assert.ok(hung >= 1, `the thief hung at its hem for ${hung.toFixed(2)}s`); assert.ok(stolen - out >= 1.5, `a firefly was gone ${(stolen - out).toFixed(2)}s after the thief was let out`);
});

test('a copilot at the helm stands where the ship’s lights can reach the cage: with Stone in them, which does not carry far, it stands close', () => {
  for (const gem of [null, { k: 'metal', tier: 1 }, { k: 'metal', tier: 3 }, { k: 'ember', tier: 1 }]) {
    const { st } = lair(); st.gems[STATION.FRONT_LIGHT] = st.gems[STATION.BACK_LIGHT] = gem; copilot.reset();
    const goal = copilot.objective(st), cage = cages(st).reduce((a, c) => !a || Math.hypot(goal.x - c.x, goal.y - c.y) < Math.hypot(goal.x - a.x, goal.y - a.y) ? c : a, null);
    const stops = goal.why === 'wait' ? 100 : goal.hold || 60, carries = lightsReach(st), name = gem ? `${gem.k} ${gem.tier}` : 'no gem';
    assert.ok(Math.hypot(goal.x - cage.x, goal.y - cage.y) + stops <= carries + cage.r, `${name}: it stops up to ${(Math.hypot(goal.x - cage.x, goal.y - cage.y) + stops).toFixed(0)} from a cage, and a shot carries ${carries.toFixed(0)}`);
    assert.ok(!solidAt(st, goal.x, goal.y), `${name}: it makes for the bark`);
  }
});

test('a player who only works a light in its lair has a copilot that takes the helm and keeps it: the ship is not left where it lies', () => {
  const { st } = lair(); st.ship.inv = 0; st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.BACK_LIGHT; st.crew[1].travel = 0; copilot.reset();
  let atHelm = 0; const from = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < 60 * 12; i++) { step(st, [still, copilot.update(st, DT)], DT); st.scene.length = 0; st.events.length = 0; st.ship.light = 5; if (i >= 60 * 4 && st.crew[1].station === STATION.HELM) atHelm++; }
  assert.ok(atHelm > 60 * 7, `at the helm for ${(atHelm / 60).toFixed(1)} of the last 8 s`); assert.ok(Math.hypot(st.ship.x - from.x, st.ship.y - from.y) > 60, 'the ship never moved');
});

test('a crew with Stone in its lights and a copilot at the helm gets a cage open: the ship is brought close enough', () => {
  const { st } = lair(); st.gems[STATION.FRONT_LIGHT] = st.gems[STATION.BACK_LIGHT] = { k: 'metal', tier: 1 }; st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[1].travel = 0; copilot.reset();
  let freed = false;
  for (let i = 0; i < 60 * 40 && !freed; i++) {
    const c = cages(st).reduce((a, z) => !a || Math.hypot(z.x - st.ship.x, z.y - st.ship.y) < Math.hypot(a.x - st.ship.x, a.y - st.ship.y) ? z : a, null), aim = Math.atan2(c.y - st.ship.y, c.x - st.ship.x);
    const helm = copilot.drive(st, DT, copilot.objective(st), false, []);
    step(st, [{ x: Math.cos(aim), y: Math.sin(aim), h: 1, d: 0 }, { ...helm, h: 1, d: 0 }], DT); st.scene.length = 0; freed = st.events.some(e => e.e === 'freed'); st.events.length = 0;
  }
  assert.ok(freed, 'forty seconds, and no cage is open');
});

test('a ship that goes dark in its lair is not told the guardian is whole again: the lights it freed still burn, and that is what is said', () => {
  { const { st } = lair(); free(st, 'west'); st.ship.inv = 0; st.ship.light = 0; const heard = run(st, .1);
    const dark = heard.find(e => e.e === 'dark'), said = heard.filter(e => e.e === 'say').map(e => e.id);
    assert.equal(dark.ring, 2, 'the crew is told as if nothing had been kept'); assert.ok(said.includes('gate_kept') && !said.includes('gate_again'), `said: ${said}`);
    assert.ok(SCRIPT.gate_kept && !/whole/.test(SCRIPT.gate_kept[1]), 'the Keeper has nothing true to say'); assert.equal(st.freed.length, 1); }
  { const { st } = lair(); st.ship.inv = 0; st.ship.light = 0; const heard = run(st, .1);   // and with no light freed it is whole, and is said to be
    assert.equal(heard.find(e => e.e === 'dark').ring, 1); assert.ok(heard.some(e => e.e === 'say' && e.id === 'gate_again')); }
});

test('it runs, and is not said to be gone: what the crew reads when it has run says that it fled', () => {
  const { fell } = BOSS_DEF.dark; assert.ok(fell, 'it is said to be gone'); assert.ok(!/gone|dead|fell|fallen/i.test(fell), fell);
});

test('nothing said in the Night Sea, and nothing on its card, tells the crew what to do', () => {
  const sea = JOURNEY.find(s => s.id === 'night-sea'), orders = /(^|[.!?:,] )(shoot|find|keep moving|block|dodge|turn the shield|aim|hit it|light (it|them|the)|free (it|them|the)|stay in|get (in|out|to)|go (to|for) the)\b/i;   // a sentence or a clause that begins with an order
  for (const [id, [who, text]] of Object.entries(sea.lines)) if (who !== 'dark') assert.ok(!orders.test(text), `${id}: ${text}`);
  assert.ok(!orders.test(sea.hint), sea.hint);
});

// ---- opened more than once for each light, and going round the shield ----
const bearing = (st, p) => Math.atan2(p.y - st.ship.y, p.x - st.ship.x), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// the shield is held to the Big Dark, and whenever it reels wide open the crew burns it as hard as it can. `until` ends it
function blocking(st, dark, seconds, { until, hold = true } = {}) {
  return run(st, seconds, { each: events => { if (hold) st.ship.shieldA = bearing(st, dark); if (dark.mode === 'stun' && dark.exposed > 0) damageEnemy(st, dark, 2, dark.x, dark.y); return until && until(names(events), events); } });
}

test('no one opening burns more than half of what a light is worth: burnt that far it draws its cloak about it and goes under, and it has to be opened again', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west')); let opened = 0;
  const heard = names(blocking(st, dark, 30, { until: now => { if (now.includes('expose')) opened++; if (dark.mode === 'gone') return false; } }));
  assert.equal(opened, 1, 'it was never stopped on the shield'); same(dark.hp, D.hp - SHARE / 2); assert.equal(cloaked(st, dark), true); assert.ok(heard.includes('cower'), 'nothing shows that it has had enough');
  st.events.length = 0; damageEnemy(st, dark, 5, dark.x, dark.y); same(dark.hp, D.hp - SHARE / 2);
  blocking(st, dark, 30, { until: now => { if (now.includes('expose')) opened++; if (dark.spent) return false; } });
  assert.equal(opened, 2, `the light's share took ${opened} openings`); same(dark.hp, D.hp - SHARE);
});

test('a blow harder than it will stand at one go takes one opening\'s worth and no more', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  Object.assign(dark, inRoom(st, 'north'), { mode: 'stun', modeT: 9 }); const was = dark.hp; damageEnemy(st, dark, D.hp * 3, dark.x, dark.y);
  const heard = names(run(st, .1)); assert.ok(!heard.includes('bossflee') && !heard.includes('pop')); same(dark.hp, was - SHARE / 3); assert.equal(st.bossDead, false);
});

test('a charge met on the shield sends it round by the walk: the next comes from a side that shield is not on, and a shield left where it was does not stop it', () => {
  for (const room of ROOMS) {
    const { st, dark } = lair(); free(st, room); sail(st, inRoom(st, room)); let met = 0, from = null;
    blocking(st, dark, 30, { until: now => { if (now.includes('expose')) met++; if (met && dark.mode === 'gone') return false; } });
    assert.equal(met, 1, `${room}: it was never stopped`); const held = st.ship.shieldA; st.ship.inv = 0;
    const heard = names(blocking(st, dark, 20, { hold: false, until: now => { st.ship.shieldA = held; if (now.includes('lunge')) from = bearing(st, dark); if (from !== null && (now.includes('hurt') || now.includes('expose'))) return false; } }));
    assert.ok(from !== null, `${room}: it never came again`); assert.ok(off(from, held) > SHIELD_ARC / 2 + .1, `${room}: it came ${(off(from, held) * 180 / Math.PI).toFixed(0)} degrees off the shield, which covers ${(SHIELD_ARC * 90 / Math.PI).toFixed(0)}`);
    assert.ok(heard.includes('hurt') && !heard.includes('expose'), `${room}: the shield it had gone round stopped it all the same`);
  }
});

test('a shield turned to it while it comes round stops it there too: it has been turned in time', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west')); st.ship.inv = 0; const from = [];
  const heard = names(blocking(st, dark, 40, { until: now => { if (now.includes('lunge')) from.push(bearing(st, dark)); if (dark.spent) return false; } }));
  assert.equal(from.length, 2); assert.ok(off(from[0], from[1]) > 1, 'it came the same way twice'); assert.ok(!heard.includes('hurt'), 'it got past a shield that was turned to it'); assert.equal(heard.filter(e => e === 'expose').length, 2);
});

test('a charge the shield did not meet brings it back the way it came: down from the crossing', () => {
  const { st, dark } = lair(); free(st, 'west'); const home = inRoom(st, 'west'), door = inRoom(st, 'west', FREED_R + D.r + 24); sail(st, home); const from = [];
  run(st, 40, { drift: true, each: events => {
    if (names(events).includes('lunge')) { from.push({ x: dark.x, y: dark.y }); sail(st, aside(st, dark)); }
    if (dark.mode === 'stun' && dark.exposed > 0) damageEnemy(st, dark, 2, dark.x, dark.y); if (dark.mode === 'gone') sail(st, home); if (from.length === 2) return false;
  } });
  assert.equal(from.length, 2); for (const p of from) assert.ok(Math.hypot(p.x - door.x, p.y - door.y) < 110, `it came from ${Math.hypot(p.x - door.x, p.y - door.y).toFixed(0)} off the crossing's side of the light`);
});

test('a charge that ends in the bark leaves it as wide open as one met on the shield, though not for as long', () => {
  const { st, dark } = lair(); free(st, 'west'); sail(st, inRoom(st, 'west', 60));
  run(st, 14, { drift: true, each: events => { if (names(events).includes('lunge')) sail(st, aside(st, dark)); if (dark.mode === 'stun' && dark.exposed > 0) return false; } });
  assert.equal(dark.mode, 'stun'); assert.ok(dark.exposed > 2 && dark.modeT > 2 && dark.modeT < 2.6, `it reels for ${dark.modeT.toFixed(1)}s`); assert.ok(!dark.met, 'it takes the bark for a shield');
  const hp = dark.hp; damageEnemy(st, dark, 1, dark.x, dark.y); same(dark.hp, hp - 3);
});

test('it spits one gout for each light it still keeps: three, two, one, and with every light freed it has no spit left', () => {
  for (const freed of [0, 1, 2, 3]) {
    const { st } = lair(); for (const room of ROOMS.slice(0, freed)) { free(st, room); run(st, 1.3); }
    sail(st, { x: st.arena.x, y: st.arena.y + 250 }); st.blobs.length = 0; const gouts = [];
    run(st, 14, { each: events => { if (names(events).includes('spit')) gouts.push(st.blobs.filter(b => b.life > 4.9).length); } });
    if (freed < 3) { assert.ok(gouts.length >= 2, `${freed} freed: it hardly spat`); assert.deepEqual([...new Set(gouts)], [3 - freed], `${freed} freed: gouts ${gouts}`); } else assert.deepEqual(gouts, []);
  }
});

test('with every light freed it comes for a ship in the dark too: it rears on the side the shield is not on and charges from there, and a shield turned to it in time leaves it reeling, bare in the dark', () => {
  const { st, dark } = lair(); for (const room of ROOMS) { free(st, room); run(st, 1.3); }
  sail(st, { x: st.arena.x, y: st.arena.y + 250 }); const held = st.ship.shieldA; let reared = 0, from = null;
  run(st, 20, { each: events => { st.ship.shieldA = held; if (dark.mode === 'windup') reared += DT; if (names(events).includes('lunge')) { from = bearing(st, dark); return false; } } });
  assert.ok(from !== null, 'it never charged in the dark'); assert.ok(reared >= .95, `it reared for ${reared.toFixed(2)}s`); assert.equal(inFreedLight(st, dark.x, dark.y), false);
  assert.ok(off(from, held) > SHIELD_ARC / 2 + .1, `it came ${(off(from, held) * 180 / Math.PI).toFixed(0)} degrees off the shield`);
  blocking(st, dark, 3, { until: now => now.includes('expose') ? false : undefined });
  assert.equal(dark.mode, 'stun'); assert.ok(dark.exposed > 0); assert.equal(cloaked(st, dark), false); assert.equal(inFreedLight(st, dark.x, dark.y), false);
});

test('with two lights freed the second thing it does at a light is a pall, whatever came of the first', () => {
  for (const shield of [true, false]) {
    const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); free(st, 'east'); sail(st, inRoom(st, 'east'));
    const did = names(blocking(st, dark, 40, { hold: shield, until: now => now.includes('pall') ? false : undefined })).filter(e => e === 'lunge' || e === 'breath');
    assert.deepEqual(did, ['lunge', 'breath'], `shield ${shield ? 'held' : 'away'}: ${did}`);
  }
});

test('with every light freed it does not wait once it has been opened: it is under, up on another side, and charging again, sooner than it ever comes with a cage still shut', () => {
  const gap = freed => {
    const { st, dark } = lair(); for (const room of ROOMS.slice(0, freed)) { free(st, room); run(st, 1.3); } sail(st, inRoom(st, ROOMS[freed - 1])); let went = -1, came = -1, again = false;
    blocking(st, dark, 40, { until: now => { if (went < 0 && dark.mode === 'gone') went = st.time; if (went >= 0 && now.includes('rear')) again = dark.again; if (went >= 0 && now.includes('lunge')) { came = st.time; return false; } } });
    assert.ok(went >= 0 && came >= 0, `${freed} freed: it was never opened, or never came again`); return { t: came - went, again };
  };
  const one = gap(1), all = gap(3); assert.ok(one.t > 4.8 && !one.again, `with one light freed it is back in ${one.t.toFixed(1)}s`); assert.ok(all.t < 4.2 && all.again, `with every light freed it is back in ${all.t.toFixed(1)}s`);
});

test('a shield that keeps throwing it back does not keep it standing in a light: it goes under all the same', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); sail(st, inRoom(st, 'west', 60)); Object.assign(dark, inRoom(st, 'west', 250), { mode: '', cool: 9, vx: 0, vy: 0, stun: .7 });
  let t = 0, under = false; run(st, 4, { each: () => { t += DT; if (Math.round(t / DT) % 27 === 0) dark.stun = .7; if (dark.mode === 'gone') { under = true; return false; } } });   // thrown back every half second, as a shield does it
  assert.ok(under, 'it stands in the light for as long as the shield is there'); assert.ok(t < 3.2, `it took ${t.toFixed(1)}s`);
});

test('cowering, it does not stand in the way of a ship that leaves the light: flown at, it goes under, and the ship goes through where it was unhurt', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); sail(st, inRoom(st, 'west'));
  Object.assign(dark, inRoom(st, 'west', 250), { mode: 'stun', modeT: .5, keeps: 0 }); damageEnemy(st, dark, 200, dark.x, dark.y); run(st, 8); assert.equal(dark.spent, true); assert.equal(dark.mode, '');
  const was = st.stats.hurt, d = Math.hypot(dark.x - st.ship.x, dark.y - st.ship.y), to = { x: (dark.x - st.ship.x) / d, y: (dark.y - st.ship.y) / d }; let under = false; st.ship.inv = 0;
  for (let i = 0; i < 3 * 60; i++) { step(st, [{ ...to, h: 0, d: 0 }], DT); st.events.length = 0; st.scene.length = 0; if (dark.mode === 'gone') under = true; }
  assert.ok(under, 'it stood where it was'); assert.equal(st.stats.hurt, was, 'the ship was hurt on it');
});

test('it does not come up in front of a ship that is under way: flown at while it is under, it stays under until the ship has gone by', () => {
  const { st, dark } = lair(); free(st, 'west'); run(st, 1.3); sail(st, inRoom(st, 'west'));
  Object.assign(dark, inRoom(st, 'west', 250), { mode: 'stun', modeT: .5, keeps: 0 }); damageEnemy(st, dark, 200, dark.x, dark.y); run(st, 8); assert.equal(dark.spent, true);
  const d = Math.hypot(dark.x - st.ship.x, dark.y - st.ship.y), to = { x: (dark.x - st.ship.x) / d, y: (dark.y - st.ship.y) / d }; let came = 0; st.ship.inv = 0;
  for (let i = 0; i < 4 * 60; i++) {
    step(st, [{ ...to, h: 0, d: 0 }], DT); const s = st.ship;
    if (names(st.events).includes('blink')) { came++; const off = Math.hypot(dark.x - s.x, dark.y - s.y), ahead = (dark.x - s.x) * s.vx + (dark.y - s.y) * s.vy > 0; assert.ok(!(ahead && off < 300 && Math.hypot(s.vx, s.vy) > 80), `it came up ${off.toFixed(0)} px ahead of a ship doing ${Math.hypot(s.vx, s.vy).toFixed(0)}`); assert.ok(off >= 160, `it came up ${off.toFixed(0)} px from the ship`); }
    st.events.length = 0; st.scene.length = 0;
  }
  assert.ok(came > 0, 'it never came up again');
});
