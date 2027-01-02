/* The Shell King in his hall at the bottom of the Warrens. He wears three plates: one on each flank and one on his brow. Nothing hurts him
   through a plate. A plate comes loose while he is dazed, and is shot off from its own side; where one is gone he is bare. Each plate lost
   changes what he does, and with two gone he shuts himself in his den until the three lamps of the hall are lit. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DEF } from '../../ship/content/shadows.js';
import { CELL, FIREFLY, LIGHT_MAX, SHIP_MAX, STATION } from '../../ship/content/tuning.js';
import { riseBoss, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { solidAt } from '../../ship/rules/sea.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { doorMiddle } from '../../ship/rules/world.js';
import { DT, dice, still } from './sea.mjs';

const D = BOSS_DEF.king, SIDE = { brow: 0, left: -Math.PI * 2 / 3, right: Math.PI * 2 / 3 };
const plates = st => st.enemies.filter(e => e.type === 'plate'), plate = (st, job) => plates(st).find(e => e.job === job);
const hunters = st => st.enemies.filter(e => e.type === 'hunter');
const lamps = st => st.lv.beacons.map((b, k) => ({ ...b, k })).filter(b => b.g === 'z');
const from = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// the sea runs on with nobody at a station. `each` is called after every step; the ship is held where it is unless `drift`. Gives every event heard
function run(st, seconds, { each, drift } = {}) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) {
    step(st, [still], DT); if (!drift) Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0;   // nobody stops to talk
    heard.push(...st.events); if (each && each(st.events) === false) break; st.events.length = 0;
  }
  st.events.length = 0; return heard;
}
const names = events => events.map(e => e.e);
// the middle of each pillar of his hall
function pillars(st) {
  const A = st.arena, { lv } = st, found = {};
  for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) { const p = { x: (c + .5) * CELL, y: (r + .5) * CELL }; if (lv.grid[r][c] === '#' && from(p, A) < A.r - CELL) (found[`${p.x > A.x},${p.y > A.y}`] ||= []).push(p); }
  return Object.values(found).map(cells => ({ x: cells.reduce((t, p) => t + p.x, 0) / cells.length, y: cells.reduce((t, p) => t + p.y, 0) / cells.length }));
}
// the sea runs on with the ship kept on the far side of a pillar from him, wherever he goes. Gives every event heard
function hide(st, king, seconds) {
  const heard = [];
  for (let i = 0; i < seconds * 60; i++) {
    const p = pillars(st).sort((p1, p2) => from(p1, st.ship) - from(p2, st.ship))[0], d = from(p, king) || 1;
    if (!(king.sink > .5)) sail(st, { x: p.x + (p.x - king.x) / d * 175, y: p.y + (p.y - king.y) / d * 175 });
    step(st, [still], DT); st.scene.length = 0; heard.push(...st.events); st.events.length = 0;
  }
  return heard;
}
// the Warrens with every firefly aboard and nothing in the water but the Shell King: the ship in his hall, under the nest, the ring closed and his roar over
function hall({ closed = true } = {}) {
  Math.random = dice(17);   // the same hall every time; a test that wants other dice sets them after
  const st = newState('warrens'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true;
  st.ff.forEach(f => { f.status = FIREFLY.ABOARD; });
  const king = riseBoss(st); Object.assign(st.ship, { x: king.x, y: king.y + (closed ? 260 : -900), vx: 0, vy: 0 });
  if (closed) { run(st, .1); assert.equal(st.arenaClosed, true); run(st, 1.3); }
  return { st, king };
}
const sail = (st, to) => Object.assign(st.ship, to, { vx: 0, vy: 0 });
// he is held where he stands, looking one way, and does nothing of his own
const hold = (king, face = 0) => Object.assign(king, { stun: 1e6, face, mode: '', vx: 0, vy: 0 });
// a place so far from him, on the side of one of his plates
const beside = (king, job, out = 200) => ({ x: king.x + Math.cos(king.face + SIDE[job]) * out, y: king.y + Math.sin(king.face + SIDE[job]) * out });
// shots from a place, straight at the middle of him, one after another. Gives what was heard
function shoot(st, place, at, n = 1) {
  const heard = [];
  for (let k = 0; k < n; k++) { const a = Math.atan2(at.y - place.y, at.x - place.x); st.bullets.push({ id: st.nextId++, x: place.x, y: place.y, vx: Math.cos(a) * 580, vy: Math.sin(a) * 580, life: 1, a, k: '', tier: 0, dmg: 1 }); heard.push(...run(st, Math.min(1, from(place, at) / 580 + .1))); }
  return heard;
}
// a plate is knocked off, and he is given time to get over it
function shed(st, king, job, { wait = 3 } = {}) { plate(st, job).hp = 0; const heard = run(st, .05); if (wait) { run(st, wait); } return heard; }
// the middle of the hall, and a clear place in it
const middle = st => ({ x: st.arena.x, y: st.arena.y + 150 });

test('the Shell King wears three plates, on his left flank, his right flank and his brow, and they go where he goes', () => {
  const { st, king } = hall();
  assert.deepEqual(plates(st).map(p => p.job).sort(), ['brow', 'left', 'right']);
  run(st, 2, { drift: true });
  for (const p of plates(st)) { assert.ok(from(p, king) < king.r, `his ${p.job} plate is ${from(p, king).toFixed(0)} away from him`); assert.ok(from(p, beside(king, p.job, king.r)) < 30, `his ${p.job} plate is not on his ${p.job}`); }
});

test('with all three plates on, a shot from any side is turned and he is not hurt', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); hold(king);
  for (const job of ['brow', 'left', 'right']) assert.ok(names(shoot(st, beside(king, job), king, 3)).includes('clank'), `nothing rang off his ${job} plate`);
  assert.equal(king.hp, D.hp); assert.ok(plates(st).every(p => p.hp === plates(st)[0].hp && p.crack === 0));
});

test('a charge blocked with the shield leaves him dazed for four seconds or more, with one plate loose: the one on his left flank', () => {
  const { st, king } = hall(); st.ship.shieldA = 0; st.ship.inv = 0; const light = st.ship.light;
  Object.assign(king, { x: st.ship.x + 150, y: st.ship.y, mode: 'charge', modeT: .8, dvx: -1, dvy: 0, vx: -540, vy: 0, face: Math.PI });
  const heard = names(run(st, .5)); assert.ok(heard.includes('crack')); assert.equal(st.ship.light, light, 'the shield did not hold');
  assert.equal(king.mode, 'stunned'); assert.ok(plate(st, 'left').crack > 0, 'no plate is loose'); assert.equal(plate(st, 'right').crack, 0); assert.equal(plate(st, 'brow').crack, 0);
  let dazed = .5; run(st, 6, { each: () => { if (king.mode !== 'stunned') return false; dazed += DT; } }); assert.ok(dazed >= 4 && dazed < 6, `dazed for ${dazed.toFixed(1)} s`);
});

test('a charge led into a pillar dazes him and loosens a plate too', () => {
  const { st, king } = hall(), { lv } = st, A = st.arena;
  const pillar = []; for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) if (lv.grid[r][c] === '#' && from({ x: (c + .5) * CELL, y: (r + .5) * CELL }, A) < A.r - CELL && (c + .5) * CELL > A.x && (r + .5) * CELL > A.y) pillar.push(c, r);
  const y = (Math.min(pillar[1], pillar[3], pillar[5], pillar[7]) + 1) * CELL, x = Math.min(pillar[0], pillar[2], pillar[4], pillar[6]) * CELL;
  sail(st, { x: x - 330, y: A.y - 250 }); Object.assign(king, { x: x - 170, y, mode: 'charge', modeT: .8, dvx: 1, dvy: 0, vx: 540, vy: 0, face: 0 });
  const heard = names(run(st, .6)); assert.ok(heard.includes('crack'), 'he went through it, or round it'); assert.equal(king.mode, 'stunned'); assert.ok(plate(st, 'left').crack > 0);
});

test('the loose plate is shot off from its own side; from any other side the shots are still turned', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); hold(king); king.crack = 99; run(st, .05);
  assert.ok(plate(st, 'left').crack > 0);
  assert.ok(names(shoot(st, beside(king, 'brow'), king, 3)).includes('clank')); assert.ok(names(shoot(st, beside(king, 'right'), king, 3)).includes('clank'));
  const whole = plate(st, 'left').hp; shoot(st, beside(king, 'left'), king, 2); assert.equal(plate(st, 'left').hp, whole - 2);
  const heard = shoot(st, beside(king, 'left'), king, whole); assert.equal(plate(st, 'left'), undefined, 'it is still on him');
  assert.ok(names(heard).includes('plate'), 'nobody heard it go'); assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [2]);
  assert.ok(king.hp > D.hp - 2, `the plate took ${D.hp - king.hp} of his strength with it: only a shot where he is bare does that`);
});

test('when a plate comes off he reels: for two seconds he makes no move, and then the next plate is the one that comes loose', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); Math.random = dice(3);
  const heard = names(shed(st, king, 'left', { wait: 0 })); assert.ok(heard.includes('plate'));
  const moves = names(run(st, 2)).filter(e => ['rear', 'lunge', 'scoop', 'spit', 'burrow', 'rumble'].includes(e)); assert.deepEqual(moves, []);
  run(st, 1.5); hold(king); king.crack = 99; run(st, .05); assert.ok(plate(st, 'right').crack > 0); assert.equal(plate(st, 'brow').crack, 0);
});

const near = (a, b) => Math.abs(a - b) < 1e-6;

test('where a plate is gone he is bare: a shot there hurts him a little at any time, and a shot on a plate still does not', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); shed(st, king, 'left'); Object.assign(king, middle(st)); hold(king);
  const was = king.hp; shoot(st, beside(king, 'left'), king, 3); assert.ok(king.hp < was && king.hp > was - 1.5, `three shots took ${was - king.hp}`); const then = king.hp;
  shoot(st, beside(king, 'brow'), king, 3); shoot(st, beside(king, 'right'), king, 3); assert.equal(king.hp, then);
});

test('dazed, he is hurt five times as much where he is bare as when he is up: the openings the crew earns are what wear him down', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); shed(st, king, 'left'); Object.assign(king, middle(st)); hold(king);
  const up = king.hp; shoot(st, beside(king, 'left'), king, 2); const tookUp = up - king.hp; king.crack = 99; run(st, .05);
  const dazed = king.hp; shoot(st, beside(king, 'left'), king, 2); assert.ok(near(dazed - king.hp, tookUp * 5), `up ${tookUp}, dazed ${dazed - king.hp}`); assert.ok(dazed - king.hp >= 3);
});

test('harm done where he is bare is not lost when the next plate falls', () => {
  const worn = hall(), fresh = hall();
  for (const { st, king } of [worn, fresh]) { Object.assign(king, middle(st)); shed(st, king, 'left'); Object.assign(king, middle(st)); hold(king); king.crack = 99; run(st, .05); }
  shoot(worn.st, beside(worn.king, 'left'), worn.king, 12); const before = worn.king.hp; assert.ok(before < D.hp - 10);
  for (const { st, king } of [worn, fresh]) { king.denned = true; shed(st, king, 'right', { wait: 0 }); }
  assert.ok(near(worn.king.hp, before), `he had ${before} and the plate falling left him ${worn.king.hp}`); assert.equal(fresh.king.hp, D.hp);
});

test('with no shell left he has half his strength or more, however hard the crew wore him down on the way', () => {
  const { st, king } = hall(); king.denned = true;
  for (const job of ['left', 'right', 'brow']) { Object.assign(king, middle(st)); shed(st, king, job, { wait: 0 }); Object.assign(king, middle(st)); hold(king); king.crack = 99; run(st, .05); if (job !== 'brow') shoot(st, beside(king, 'left'), king, 60); }
  assert.equal(plates(st).length, 0); assert.ok(king.hp >= D.hp * .5 - .01, `with no shell he has ${king.hp} of ${D.hp}`); assert.ok(king.hp <= D.hp * .7);
});

test('he cannot be brought lower than the plates he has left allow', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); shed(st, king, 'left'); Object.assign(king, middle(st)); hold(king); king.crack = 99; run(st, .05);
  shoot(st, beside(king, 'left'), king, 40); assert.ok(Math.abs(king.hp - D.hp * (D.floor + (1 - D.floor) * 2 / 3)) < .01, `he is at ${king.hp}`);
});

test('with every plate on he rears and charges, and throws clods at a ship that keeps away, and does not go under the ground for a ship he can see', () => {
  Math.random = dice(11); const { st, king } = hall();
  const close = names(run(st, 30)); assert.ok(close.includes('rear') && close.includes('lunge')); assert.ok(!close.includes('burrow'));
  sail(st, { x: st.arena.x - 500, y: st.arena.y }); Object.assign(king, { x: st.arena.x + 300, y: st.arena.y + 150, mode: '', cool: .1, again: null, stun: 0 });   // he is across the hall, with nothing between
  const far = names(run(st, 30)); assert.ok(far.includes('scoop'), 'he throws nothing'); assert.ok(!far.includes('burrow'));
});

test('whole, he does not run at a ship he cannot see: one that hides from him behind a pillar he digs out, going under the ground after it', () => {
  const { st, king } = hall(); Math.random = dice(3); sail(st, { x: pillars(st)[0].x, y: pillars(st)[0].y + 175 });
  const heard = names(hide(st, king, 40)); assert.equal(plates(st).length, 3);
  assert.ok(!heard.includes('lunge'), 'he charged a ship he could not see'); assert.ok(!heard.includes('crack'), 'he ran into the pillar the ship was behind, and no one made him');
  assert.ok(heard.includes('burrow') && heard.includes('erupt'), 'he left it behind its pillar for forty seconds');
});

test('a ship he has seen, that is behind a pillar by the time he runs, leads him into the pillar: he lies dazed with a plate loose, and the ship is not touched', () => {
  const { st, king } = hall(); Math.random = dice(3); const A = st.arena, open = q => !solidAt(st, q.x, q.y) && from(q, A) < A.r - 110;
  let set = null;   // a pillar with open floor on both sides of it: he stands on one side, the ship beside the pillar where he can see it, and its hiding place is straight behind the pillar from him
  for (const p of pillars(st)) for (let k = 0; k < 8 && !set; k++) {
    const a = k * Math.PI / 4, u = { x: Math.cos(a), y: Math.sin(a) }, he = { x: p.x + u.x * 330, y: p.y + u.y * 330 }, seen = { x: p.x + u.x * 100 - u.y * 200, y: p.y + u.y * 100 + u.x * 200 }, hidden = { x: p.x - u.x * 175, y: p.y - u.y * 175 };
    if (open(he) && open(seen) && open(hidden)) set = { he, seen, hidden, a };
  }
  assert.ok(set, 'the hall has no such pillar'); sail(st, set.seen); Object.assign(king, set.he, { mode: '', cool: .05, again: null, stun: 0, n: 0, face: set.a + Math.PI });
  const had = st.ship.light, heard = names(run(st, .4)); assert.ok(heard.includes('rear'), 'he did not rear at a ship he could see'); assert.equal(king.mode, 'windup');
  sail(st, set.hidden); heard.push(...names(run(st, 2.5)));
  assert.ok(heard.includes('lunge'), 'he did not run'); assert.ok(heard.includes('crack'), 'he did not run into the pillar'); assert.equal(king.mode, 'stunned'); assert.ok(plate(st, 'left').crack > 0); assert.equal(st.ship.light, had);
});
test('a ship that sits still behind a pillar gets nothing for it: he comes round, runs at it where it sits, and is not dazed', () => {
  const { st, king } = hall(); Math.random = dice(3); sail(st, { x: pillars(st)[0].x, y: pillars(st)[0].y + 175 }); Object.assign(king, { x: pillars(st)[0].x + 40, y: pillars(st)[0].y - 300, mode: '', cool: 1 });
  let dazed = false, hurts = 0;
  run(st, 15, { each: ev => { st.ship.inv = 0; for (const e of ev) { if (e.e === 'crack') dazed = true; if (e.e === 'hurt') hurts++; } } });
  assert.ok(!dazed, 'he was dazed, and the ship had done nothing'); assert.ok(hurts >= 2, `in fifteen seconds it was hurt ${hurts} times`);
});
test('with a plate gone, a ship that hides behind a pillar is dug out: he goes under the ground after it, and still does not run into the pillar', () => {
  const { st, king } = hall(); Math.random = dice(3); shed(st, king, 'left'); sail(st, { x: pillars(st)[0].x, y: pillars(st)[0].y + 175 });
  const heard = names(hide(st, king, 40));
  assert.ok(heard.includes('rumble'), 'he never went under after it'); assert.ok(!heard.includes('lunge'), 'he charged a ship he could not see');
});

test('a charge met with the shield dazes him for longer than one that ends in a pillar', () => {
  const blocked = hall(); blocked.st.ship.shieldA = 0; blocked.st.ship.inv = 0;
  Object.assign(blocked.king, { x: blocked.st.ship.x + 150, y: blocked.st.ship.y, mode: 'charge', modeT: .8, dvx: -1, dvy: 0, vx: -540, vy: 0, face: Math.PI });
  const crashed = hall(), p = pillars(crashed.st).find(q => q.x > crashed.st.arena.x && q.y > crashed.st.arena.y);
  sail(crashed.st, { x: p.x - 430, y: crashed.st.arena.y - 250 }); Object.assign(crashed.king, { x: p.x - 270, y: p.y, mode: 'charge', modeT: .8, dvx: 1, dvy: 0, vx: 540, vy: 0, face: 0 });
  const lasts = ({ st, king }) => { let t = 0, seen = false; run(st, 9, { each: () => { if (king.mode === 'stunned') { seen = true; t += DT; } else if (seen) return false; } }); return t; };
  const block = lasts(blocked), rock = lasts(crashed);
  assert.ok(rock >= 2.5, `a pillar dazes him for only ${rock.toFixed(1)} s`); assert.ok(block >= rock + .8, `blocked ${block.toFixed(1)} s, into a pillar ${rock.toFixed(1)} s`);
});

test('he runs at where the ship is as he goes, not at where it is going: a ship that steps aside at the last is missed', () => {
  const { st, king } = hall(); sail(st, middle(st)); Object.assign(king, { x: st.ship.x + 250, y: st.ship.y, mode: 'windup', modeT: .01, face: Math.PI, stun: 0 }); Object.assign(st.ship, { vx: 0, vy: 285 });
  step(st, [still], DT); assert.equal(king.mode, 'charge'); assert.ok(Math.abs(king.dvy) < .05 && king.dvx < -.99, `he ran ${Math.atan2(king.dvy, -king.dvx).toFixed(2)} rad ahead of the ship`);
});
test('whole, he charges once and then rests: no second charge comes on the heels of the first', () => {
  const { st, king } = hall(); Math.random = dice(4); Object.assign(king, { x: st.ship.x + 330, y: st.ship.y - 200, mode: 'charge', modeT: .2, dvx: 0, dvy: -1, face: -Math.PI / 2 });
  run(st, .3); assert.equal(king.mode, ''); assert.ok(king.cool > 1.5, `he rests for ${king.cool.toFixed(1)} s`);
});

test('with one plate gone he has a new move: he goes under the ground and comes up where the ship is', () => {
  const { st, king } = hall(); Math.random = dice(5); shed(st, king, 'left');
  const heard = names(run(st, 40)); assert.ok(heard.includes('burrow'), 'he never went under'); assert.ok(heard.includes('rumble') && heard.includes('erupt'));
});

test('with two plates gone he goes under the ground to his den and shuts its door behind him', () => {
  const { st, king } = hall(); Math.random = dice(7); const A = st.arena, door = doorMiddle(st.lv, 'z');
  shed(st, king, 'left'); const heard = shed(st, king, 'right', { wait: 0 }); assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [3]);
  const then = names(run(st, 9, { each: () => king.mode !== 'den' }));
  assert.equal(king.mode, 'den', 'he is not in his den'); assert.ok(from(king, A) > from(door, A), 'he is on the hall side of his door'); assert.equal(st.doorOpen.z, false);
  assert.ok(then.includes('denshut'), 'nobody heard the door'); assert.ok(!solidAt(st, king.x, king.y));
});

test('lamps lit before he went in are dark again when the door shuts', () => {
  const { st, king } = hall(); Math.random = dice(7); lamps(st).forEach(b => { st.beacon[b.k] = 1; }); st.doorOpen.z = true;
  shed(st, king, 'left'); shed(st, king, 'right', { wait: 0 }); run(st, 9, { each: () => king.mode !== 'den' });
  assert.equal(st.doorOpen.z, false); assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [0, 0, 0]);
});

// he is sent to his den, and the sea runs until he is in it
function shutIn() {
  const { st, king } = hall(); Math.random = dice(7); shed(st, king, 'left'); shed(st, king, 'right', { wait: 0 }); run(st, 9, { each: () => king.mode !== 'den' });
  assert.equal(king.mode, 'den'); return { st, king };
}
// a lamp is lit by the last shot it needed
function light(st, b) { st.beacon[b.k] = .95; return shoot(st, { x: b.x, y: b.y + 60 }, b); }

test('while he is shut in, hunters come into the hall from the way the crew came, one at a time and never more than two at once, until the lamps are lit', () => {
  const { st, king } = shutIn(), A = st.arena; let most = 0, first = null;
  run(st, 20, { each: () => { most = Math.max(most, hunters(st).length); first = first || hunters(st)[0] && { x: hunters(st)[0].x, y: hunters(st)[0].y }; } });
  assert.equal(most, 2, `${most} hunters at once`); assert.ok(first.y < A.y - A.r * .4, 'they did not come from the tunnel'); assert.equal(king.mode, 'den', 'he came out by himself');
  assert.equal(king.hp, king.hp); shoot(st, { x: king.x - 300, y: king.y }, king, 3); assert.equal(st.doorOpen.z, false);
});

test('a crew that flies up to the shut door of his den gets nothing for it: he stays shut in until the lamps are lit', () => {
  const { st, king } = shutIn(), door = doorMiddle(st.lv, 'z'), A = st.arena, back = Math.hypot(door.x - A.x, door.y - A.y);
  for (const off of [120, 250]) {
    sail(st, { x: door.x - (door.x - A.x) / back * off, y: door.y - (door.y - A.y) / back * off }); const heard = names(run(st, 12));
    assert.equal(king.mode, 'den', `with the ship ${off} from the door he left his den, and no lamp lit`); assert.ok(!heard.includes('crack'), 'he was caught with no lamp lit');
    assert.equal(st.doorOpen.z, false); assert.ok(lamps(st).every(b => st.beacon[b.k] < 1));
  }
});

test('a ship in front of his door when he makes for his den does not keep him out of it', () => {
  const { st, king } = hall(); Math.random = dice(7); const door = doorMiddle(st.lv, 'z'), A = st.arena, back = Math.hypot(door.x - A.x, door.y - A.y);
  sail(st, { x: door.x - (door.x - A.x) / back * 200, y: door.y - (door.y - A.y) / back * 200 });
  shed(st, king, 'left'); shed(st, king, 'right', { wait: 0 }); run(st, 9, { each: () => king.mode !== 'den' });
  assert.equal(king.mode, 'den', 'he never got to his den'); assert.equal(st.doorOpen.z, false);
});

test('a ship inside his den keeps him out of it only while it is there: he goes under after it, and shuts himself in as soon as it is out', () => {
  const { st, king } = hall(); Math.random = dice(7); const door = doorMiddle(st.lv, 'z'), A = st.arena, back = Math.hypot(door.x - A.x, door.y - A.y);
  lamps(st).forEach(b => light(st, b)); assert.equal(st.doorOpen.z, true, 'the lamps did not open the den before he had been in it');
  const inside = { x: door.x + (door.x - A.x) / back * 150, y: door.y + (door.y - A.y) / back * 150 }; assert.ok(!solidAt(st, inside.x, inside.y)); sail(st, inside);
  shed(st, king, 'left'); shed(st, king, 'right', { wait: 0 });
  const heard = names(run(st, 14)); assert.notEqual(king.mode, 'den', 'he shut himself in with the ship'); assert.equal(st.doorOpen.z, true);
  assert.ok(heard.includes('rumble'), 'he did not go under after a ship in his den'); assert.ok(!heard.includes('rear'), 'he charged a ship that has nowhere to go');
  sail(st, middle(st)); run(st, 12, { each: () => king.mode !== 'den' });
  assert.equal(king.mode, 'den', 'with the ship out of his den he still did not go in'); assert.equal(st.doorOpen.z, false);
});

test('the three lamps lit, the door opens on him and the light drives him out: he lies dazed in the hall in front of his door, his brow plate loose', () => {
  const { st, king } = shutIn(), [a, b, c] = lamps(st), A = st.arena, door = doorMiddle(st.lv, 'z');
  run(st, 5); light(st, a); light(st, b); assert.equal(st.doorOpen.z, false); assert.equal(king.mode, 'den'); assert.ok(hunters(st).length > 0, 'he sent no hunters');
  const heard = names(light(st, c)); assert.equal(st.doorOpen.z, true); run(st, 1.2); assert.ok(heard.includes('crack'));
  assert.equal(hunters(st).length, 0, 'the hunters he called are still about, with all the lamps lit');
  assert.equal(king.mode, 'stunned'); assert.ok(plate(st, 'brow').crack > 0, 'his brow plate is not loose');
  assert.ok(from(king, A) < from(door, A) - CELL, 'he is still in his den'); assert.ok(from(king, A) < A.r - 220, 'he lies where a ship in the ring cannot get round him'); assert.ok(!solidAt(st, king.x, king.y));
  const stand = beside(king, 'brow', 190); assert.ok(from(stand, A) < A.r - 40 && !solidAt(st, stand.x, stand.y), 'there is no room in the ring to stand before his brow'); sail(st, stand); st.enemies = st.enemies.filter(e => e.type !== 'hunter');
  const whole = plate(st, 'brow').hp; shoot(st, stand, king, 2); assert.equal(plate(st, 'brow').hp, whole - 2, 'shots at his brow do not reach it');
});

test('a crew that lights the farthest lamp last still has time to cross the hall and shoot his brow plate off before he is up', () => {
  const { st, king } = shutIn(), door = doorMiddle(st.lv, 'z'), A = st.arena, byFar = lamps(st).sort((p, q) => from(q, door) - from(p, door));
  const clear = () => { st.enemies = st.enemies.filter(e => e.type !== 'hunter'); st.queue.length = 0; };
  clear(); light(st, byFar[2]); light(st, byFar[1]); sail(st, { x: byFar[0].x + (A.x - byFar[0].x) * .15, y: byFar[0].y + (A.y - byFar[0].y) * .15 }); light(st, byFar[0]);
  assert.equal(st.doorOpen.z, true); assert.ok(from(st.ship, door) > 1200, 'the ship is not at the far lamp');
  st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; let took = null, there = false;
  for (let i = 0; i < 60 * 14 && took === null; i++) {
    clear(); const to = { x: A.x + (door.x - A.x) * .62, y: A.y + (door.y - A.y) * .62 }, d = from(to, st.ship), aim = Math.atan2(king.y - st.ship.y, king.x - st.ship.x);
    there = there || d < 50;   // and once across, the helm lets go: the bow stays on him
    step(st, [there ? still : { x: (to.x - st.ship.x) / d, y: (to.y - st.ship.y) / d, h: 0, d: 0 }, { x: Math.cos(aim), y: Math.sin(aim), h: 1, d: 0 }], DT); st.scene.length = 0; st.events.length = 0;
    if (!plate(st, 'brow')) took = i / 60; else if (king.mode !== 'stunned') break;
  }
  assert.ok(took !== null, `he was up again (${king.mode}) with his brow plate still on, ${plate(st, 'brow') ? plate(st, 'brow').hp : 0} of it left`);
});

test('driven out of his den he does not go back to it, and from then on a charge that misses is followed by another', () => {
  const { st, king } = shutIn(); Math.random = dice(9); lamps(st).forEach(b => light(st, b)); st.enemies = st.enemies.filter(e => e.type !== 'hunter');
  const heard = []; let denAgain = false;
  for (let k = 0; k < 500; k++) {   // the ship stands in the open floor, and steps out of the way of each charge
    sail(st, king.mode === 'charge' ? { x: king.x - king.dvy * 220, y: king.y + king.dvx * 220 } : middle(st));
    run(st, .1, { each: ev => { for (const e of ev) if (e.e === 'lunge') heard.push(st.time); denAgain = denAgain || king.mode === 'den' || king.mode === 'bolt'; } });
  }
  assert.ok(!denAgain, 'he went back to his den'); assert.equal(st.doorOpen.z, true);
  assert.ok(heard.slice(1).some((t, i) => t - heard[i] < 3.2), 'he never charged twice running');
});

test('with no plate left every side of him is bare', () => {
  const { st, king } = hall(); king.denned = true; for (const job of ['left', 'right', 'brow']) shed(st, king, job);
  Object.assign(king, middle(st)); hold(king); assert.equal(plates(st).length, 0);
  for (const job of ['left', 'right', 'brow']) { const was = king.hp; shoot(st, beside(king, job), king, 2); assert.ok(king.hp < was, `his ${job} is not bare`); }
});

test('every dangerous move warns for a second or more, and each has a warning of its own', () => {
  const { st, king } = hall(); Math.random = dice(21); const last = {}, short = [];
  const watch = ev => { for (const e of ev) {
    if (e.e === 'rear' || e.e === 'scoop' || e.e === 'rumble') last[e.e] = st.time;
    const warned = { lunge: 'rear', spit: 'scoop', erupt: 'rumble' }[e.e]; if (warned && st.time - (last[warned] ?? -9) < .99) short.push(`${e.e} ${(st.time - last[warned]).toFixed(2)} s after ${warned}`);
    if (e.e === 'lunge' || e.e === 'spit' || e.e === 'erupt') last[e.e] = st.time;
  } };
  run(st, 25, { each: watch }); sail(st, { x: st.arena.x - 500, y: st.arena.y }); Object.assign(king, { x: st.arena.x + 300, y: st.arena.y + 150, mode: '', cool: .1, again: null }); run(st, 20, { each: watch });
  shed(st, king, 'left'); run(st, 40, { each: watch });
  for (const move of ['lunge', 'spit', 'erupt']) assert.ok(last[move], `he never came to the ${move}`);
  assert.deepEqual(short, []);
});

test('scooping up clods does not show the ring that closes on a shadow about to strike: the clods gather over him, and that is its warning alone', () => {
  const { st, king } = hall(); sail(st, { x: st.arena.x - 500, y: st.arena.y }); Object.assign(king, { x: st.arena.x + 300, y: st.arena.y + 150, mode: 'scoop', modeT: 1.1, stun: 0 });
  const seen = []; run(st, 1, { each: () => { if (king.mode === 'scoop') seen.push([king.tele || 0, hostView(st).enemies.find(e => e.type === 'boss').mouth]); } });
  assert.ok(seen.length > 50); assert.ok(seen.every(([ring]) => ring === 0), 'the closing ring shows while he scoops');
  assert.ok(seen[seen.length - 1][1] > seen[5][1] + .5 && seen[seen.length - 1][1] <= 1, 'the other devices are not told how far the scoop has got');
});

// he is about to come up, so far to the right of the ship, which got clear in time
const aboutToComeUp = (st, king, off = 210) => Object.assign(king, { x: st.ship.x + off, y: st.ship.y, mode: 'rumble', modeT: .1, sink: 1, aimed: true, stun: 0, cool: 9 });
const bare = () => { const { st, king } = hall(); king.denned = true; for (const job of ['left', 'right', 'brow']) shed(st, king, job); sail(st, middle(st)); return { st, king }; };

test('with no shell left the ground comes up with him: each time he comes up he throws clods at the ship, faster than it can fly; with a plate on he throws none', () => {
  const { st, king } = bare(); st.blobs.length = 0; aboutToComeUp(st, king);
  const heard = names(run(st, .2)); assert.ok(heard.includes('erupt')); assert.ok(st.blobs.length >= 3, `${st.blobs.length} clods`);
  for (const c of st.blobs) { assert.ok(Math.hypot(c.vx, c.vy) > SHIP_MAX + 80, 'a ship can fly away from them'); assert.ok(c.vx < 0, 'they are not thrown at the ship'); }
  const plated = hall(); shed(plated.st, plated.king, 'left'); sail(plated.st, middle(plated.st)); plated.st.blobs.length = 0; aboutToComeUp(plated.st, plated.king);
  assert.ok(names(run(plated.st, .2)).includes('erupt')); assert.equal(plated.st.blobs.length, 0, 'with a plate still on he threw clods as he came up');
});

test('those clods are stopped by a shield turned to where he came up, and not by one left pointing the other way', () => {
  const turned = bare(), away = bare();
  for (const [{ st, king }, shieldA] of [[turned, 0], [away, Math.PI]]) { st.blobs.length = 0; st.ship.inv = 0; st.ship.shieldA = shieldA; aboutToComeUp(st, king); king.stun = 0; }
  const had = turned.st.ship.light, heard = names(run(turned.st, 1.5)); assert.equal(turned.st.ship.light, had, 'the shield did not stop them'); assert.ok(heard.includes('block'));
  run(away.st, 1.5); assert.ok(away.st.ship.light < had, 'they missed a ship that stood still with its shield turned away');
});

test('with no shell left he does everything twice running, turn and turn about: up from under the ground first, then a charge, and the second of each pair warns as long as the first', () => {
  const { st, king } = bare(); Math.random = dice(5);
  const last = {}, short = [], times = { lunge: [], erupt: [] }, order = [];
  const watch = ev => { for (const e of ev) {
    if (e.e === 'rear' || e.e === 'scoop' || e.e === 'rumble') last[e.e] = st.time;
    const warned = { lunge: 'rear', spit: 'scoop', erupt: 'rumble' }[e.e]; if (warned && st.time - (last[warned] ?? -9) < .99) short.push(`${e.e} ${(st.time - last[warned]).toFixed(2)} s after ${warned}`);
    if (times[e.e]) { times[e.e].push(st.time); order.push(e.e); }
  } };
  for (let k = 0; k < 600; k++) {   // he is kept from falling; the ship stands in the open floor, and steps out of the way of each charge
    king.hp = D.hp * .5; sail(st, king.mode === 'charge' ? { x: king.x - king.dvy * 220, y: king.y + king.dvx * 220 } : middle(st)); run(st, .1, { each: watch });
  }
  assert.deepEqual(short, []); assert.equal(order[0], 'erupt', 'the first thing he did with no shell was not to go under');
  for (const move of ['lunge', 'erupt']) assert.ok(times[move].slice(1).some((t, i) => t - times[move][i] < 3.8), `he never came to the ${move} twice running`);
  assert.ok(!order.join(' ').includes('lunge lunge lunge'), 'he charged three times running'); assert.ok(!order.join(' ').includes('erupt erupt erupt'), 'he came up three times running');
});

test('after a charge that missed he is slow to turn, so for a moment the ship is behind him', () => {
  const { st, king } = hall(); Object.assign(king, { x: st.ship.x + 200, y: st.ship.y - 140, mode: 'charge', modeT: .3, dvx: -1, dvy: 0, vx: -540, vy: 0, face: Math.PI });
  run(st, .35); assert.equal(king.mode, ''); const to = Math.atan2(st.ship.y - king.y, st.ship.x - king.x), off = Math.abs(Math.atan2(Math.sin(to - king.face), Math.cos(to - king.face)));
  assert.ok(off > 1, 'he has turned on the ship already'); run(st, 1.5, { each: () => king.mode === '' });
});

test('when he falls, the three lamps of his hall light one after another and the door of his den is left open', () => {
  const { st, king } = hall(); king.hp = 0; const heard = run(st, .1); assert.ok(names(heard).includes('bossdead')); assert.equal(st.bossDead, true);
  assert.ok(lamps(st).some(b => st.beacon[b.k] < 1), 'all at once');
  const after = run(st, 4); assert.equal(after.filter(e => e.e === 'lamp').length + heard.filter(e => e.e === 'lamp').length, 3);
  assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [1, 1, 1]); assert.equal(st.doorOpen.z, true);
  assert.ok(!names(after).includes('door') && !names(after).includes('beacon'), 'the crew is sent off to a door, with the nest open');
});

test('when his last plate falls the Dark in him puts out the lamps the crew lit; the door they opened stays open, and he does not go back in', () => {
  const { st, king } = shutIn(); lamps(st).forEach(b => light(st, b)); run(st, 1); assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [1, 1, 1]);
  const heard = names(shed(st, king, 'brow')); assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [0, 0, 0], 'the lamps are still lit'); assert.ok(heard.filter(e => e === 'fizz').length >= 3, 'they went out without a sign');
  assert.equal(st.doorOpen.z, true); run(st, 12); assert.ok(king.mode !== 'den' && king.mode !== 'bolt'); assert.equal(st.doorOpen.z, true);
});

test('in a fight played to the end the lamps light again when he falls, one after another, as they do in a hall where they were never lit', () => {
  const { st, king } = shutIn(); lamps(st).forEach(b => light(st, b)); run(st, 1); shed(st, king, 'brow'); run(st, 3);
  king.hp = 0; const heard = run(st, 4); assert.ok(names(heard).includes('bossdead'));
  assert.equal(heard.filter(e => e.e === 'lamp').length, 3); assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [1, 1, 1]); assert.equal(st.doorOpen.z, true);
});

test('when he falls he is not gone: the Dark is out of him and he is left where he fell, every shadow and clod about goes with it, and the lantern is full', () => {
  const { st, king } = bare(); const at = { x: king.x, y: king.y }; st.ship.light = 2;
  spawnEnemy(st, 'hunter', king.x + 200, king.y); spawnEnemy(st, 'hunter', king.x - 260, king.y + 40); st.blobs.push({ id: st.nextId++, x: king.x, y: king.y - 300, vx: 0, vy: 10, life: 3 });
  const kills = st.stats.kills; king.hp = 0; const heard = run(st, .3);
  assert.ok(!heard.some(e => e.e === 'pop' && from(e, at) < 5), 'he burst like any shadow'); assert.equal(st.stats.kills, kills + 2, 'he is counted among the shadows burst');
  assert.equal(st.bossDead, true); assert.deepEqual(st.enemies.map(e => e.type), [], 'something he called outlived him'); assert.equal(st.blobs.length, 0); assert.equal(st.ship.light, LIGHT_MAX);
  assert.ok(st.woken && from(st.woken, at) < 1, 'nothing of him is left where he fell');
  const guest = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
  assert.ok(from(hostView(st).woken, at) < 1 && from(guest.woken, at) < 1, 'the other devices are not told where he is');
});

test('a ship that goes dark in the ring meets him whole again: three plates, and all his strength', () => {
  const { st, king } = hall(); shed(st, king, 'left'); assert.equal(plates(st).length, 2);
  st.ship.inv = 0; st.ship.light = 0; run(st, .1, { drift: true });
  const again = st.enemies.find(e => e.type === 'boss'); assert.equal(plates(st).length, 3); assert.equal(again.hp, D.hp); assert.equal(again.lurk, true); assert.ok(plates(st).every(p => p.of === again.id));
});

test('a ship that goes dark before the ring closes still finds him with his plates', () => {
  const { st } = hall({ closed: false }); st.ship.inv = 0; st.ship.light = 0; run(st, .1, { drift: true });
  assert.equal(plates(st).length, 3);
});

// the copilot, alone at the front light of a ship that points at something, a second from now: where it is aiming
function copilotAims(st, at) {
  st.ship.a = Math.atan2(at.y - st.ship.y, at.x - st.ship.x); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
  let aim = null; for (let i = 0; i < 60; i++) aim = copilot.update(st, DT);
  return aim;
}
const towards = (st, aim, e) => { const d = Math.hypot(e.x - st.ship.x, e.y - st.ship.y); return (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / d > .98; };

test('a copilot at a light does not waste shots on his plates: it fires at him only from a side where a shot does something', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); hold(king); sail(st, beside(king, 'left', 220));
  assert.deepEqual(copilotAims(st, king), { x: 0, y: 0 }, 'it shoots at whole armour');
  king.crack = 99; run(st, .05); hold(king); assert.ok(towards(st, copilotAims(st, king), king), 'it does not shoot at the loose plate');
  sail(st, beside(king, 'brow', 220)); assert.deepEqual(copilotAims(st, king), { x: 0, y: 0 }, 'it shoots at the wrong side of him');
});

test('a copilot takes the shield when he rears, and turns it to him', () => {
  const { st, king } = hall(); Object.assign(king, { x: st.ship.x + 240, y: st.ship.y, mode: 'windup', modeT: 1, cool: 9 }); king.stun = 0;
  st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = .5;
  let aim = null; for (let i = 0; i < 100; i++) { king.modeT = 1; aim = copilot.update(st, DT); step(st, [still, aim], DT); st.scene.length = 0; }
  assert.equal(st.crew[1].station, STATION.SHIELD); assert.ok(towards(st, aim, king));
});

test('a copilot at the helm takes the ship round to the side of the loose plate, and to the lamps when he is shut in', () => {
  const { st, king } = hall(); Object.assign(king, middle(st)); hold(king); king.crack = 99; run(st, .05); sail(st, beside(king, 'brow', 220)); copilot.reset();
  const goal = copilot.objective(st); assert.ok(from(goal, beside(king, 'left', 200)) < 90, 'it does not make for his left flank'); assert.ok(!solidAt(st, goal.x, goal.y));
  const shut = shutIn(); copilot.reset(); const then = copilot.objective(shut.st); assert.ok(lamps(shut.st).some(b => from(then, b) < 200), 'it does not make for a lamp');
});

test('a copilot at the helm takes the ship off the ground that shakes under it, and is not there when he comes up', () => {
  const { st, king } = hall(); shed(st, king, 'left'); sail(st, middle(st)); Object.assign(st.ship, { vx: 0, vy: 0 });
  st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[0].travel = st.crew[1].travel = 0; copilot.reset();
  aboutToComeUp(st, king, 20); king.modeT = 1.2; const had = st.ship.light;
  for (let i = 0; i < 80 && king.mode === 'rumble'; i++) { step(st, [still, copilot.update(st, DT)], DT); st.scene.length = 0; }
  assert.equal(king.mode, 'stunned', 'he came up under the ship'); assert.equal(st.ship.light, had);
});

test('the other devices are told which plates he has on and which is loose', () => {
  const { st, king } = hall(); shed(st, king, 'left'); hold(king); king.crack = 99; run(st, .05);
  const seen = view => view.enemies.filter(e => e.type === 'plate').map(e => [e.job, e.crack > 0]).sort();
  const guest = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
  assert.deepEqual(seen(hostView(st)), [['brow', false], ['right', true]]); assert.deepEqual(seen(guest), [['brow', false], ['right', true]]);
});

test('a crew that was already on the nest when he fell still sees the lamps light before the sea ends', () => {
  const { st, king } = hall(); Object.assign(st.ship, { x: st.lv.nestC.x, y: st.lv.nestC.y, vx: 0, vy: 0 }); king.hp = 0;
  run(st, .2); assert.equal(st.phase, 'complete', 'the sea did not end with the ship on the nest');
  const heard = run(st, 4); assert.equal(heard.filter(e => e.e === 'lamp').length, 3);
  assert.deepEqual(lamps(st).map(b => st.beacon[b.k]), [1, 1, 1]); assert.equal(st.doorOpen.z, true);
});
