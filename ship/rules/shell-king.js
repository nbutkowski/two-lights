/* The Shell King, in his hall at the bottom of the Warrens, and the three plates of his shell: one on each flank and one on his brow.
   Nothing gets through a plate. The crew dazes him by doing something: his charge met with the shield (the longest), his charge led into
   a pillar, or being gone from where he comes up. Dazed, one plate is loose: it is shot off from its own side, and where it was he is bare
   from then on. He only rears at a ship he can see; one that hides from him he digs out, going under the ground after it.
   Each plate lost changes him. Whole, he charges, and throws clods at a ship that keeps away. One gone, he also goes under the ground and
   comes up under the ship. Two gone, he goes to his den and shuts the door: hunters come until the three lamps of the hall are lit, and then
   the light drives him out of it, dazed. With none left the lamps go out, he is bare all round, and he goes under and charges turn and turn
   about, each twice running; the ground comes up with him, in clods thrown at a ship that got clear.
   When he falls he does not burst: the Dark goes out of him, the lamps he used to mend light again, and what is left is Horace. */
import { TAU, adiff, clamp, dist } from '../../engine/math.js';
import { BOSS_DEF, ETYPES, kindOf } from '../content/shadows.js';
import { CELL } from '../content/tuning.js';
import { damageEnemy, floorOf, hurtShip, limbsOf, pickSpawnPoint, seek, spawnEnemy } from './combat.js';
import { los, solidAt } from './sea.js';
import { say } from './story.js';
import { doorMiddle } from './world.js';

const SIDE = { brow: 0, left: -TAU / 3, right: TAU / 3 };    // where each plate sits, round from the way he faces: each covers a third of him
const RIDE = 34;                                             // how far from his middle a plate rides
const REAR = 1.2, SCOOP = 1.1, RUMBLE = 1.2;                 // how long each move warns: rearing before a charge, scooping before clods, the ground shaking before he comes up
const DAZE = { block: 4.2, rock: 3, miss: 3, caught: 10 };      // how long he lies dazed: his charge blocked, run into the bark, come up under nothing, caught in his den
const LOOSE = .8, BARE = { dazed: 1.75, up: .35 };             // a plate stays loose this long after he is up again; where he is bare a shot does this much of its harm: while he lies dazed, and while he is up
const REEL = 2.2;                                            // a plate gone: he does nothing for this long. It takes none of his strength: only a shot where he is bare does
const TURN = 2.4;                                            // how fast he turns to face the ship: slowly enough to get behind him when a charge has missed
const REST = [0, 1.8, 1.6, 1.4, 1.1];                        // between two moves, by how far the fight has gone: whole, one plate gone, two, none left
const CHARGE = { speed: 540, lasts: .85, again: .45 }, CLOD = { speed: 240, life: 3.6, fan: .22 };
const UNDER = { speed: 300, faster: 340, lasts: 2.3, reach: 112 };
const SPRAY = { n: 1, fan: .2, speed: 420, life: 1.5 };      // with no shell left the ground comes up with him: clods to each side of the one thrown straight at the ship, how fast, how long they fly
const DEN = { after: 2, deep: 2, speed: 430, first: 3, every: 7, pack: 1, most: 2, sill: 40, wide: 2, flung: 3.5, tumble: 760 };   // after: how many plates gone sends him there. deep: cells behind its door. sill, wide: how far in front of the door, and how many cells to each side of its middle, a ship is in the doorway. flung, tumble: how many cells in front of the door the light drives him, and how fast he goes
const LAMP = { first: .7, every: .55 };                      // after he falls: until the first lamp lights, and from one to the next

// how far round from the way he faces a plate sits
export const sideOf = job => SIDE[job];
// does this guardian wear plates? Takes a shadow of the rules or of a view
export const wearsPlates = e => e.type === 'boss' && !!kindOf(e).limbs && !!ETYPES[kindOf(e).limbs.type].loosens;
// the plate a shot would strike that lands there, or nothing where he is bare
const plateAt = (st, e, x, y) => { const round = adiff(Math.atan2(y - e.y, x - e.x), e.face), job = Math.abs(round) <= TAU / 6 ? 'brow' : round < 0 ? 'left' : 'right'; return limbsOf(st, e).find(p => p.job === job); };
// the plate that comes loose next: they go in the order his kind names them
const nextPlate = (st, e) => kindOf(e).limbs.jobs.map(job => limbsOf(st, e).find(p => p.job === job)).find(Boolean);
// dazed, or reeling from a plate lost, he has no bite: a ship that brushes him is only pushed off
export const harmless = e => wearsPlates(e) && (e.mode === 'stunned' || e.mode === 'reel');
// would a shot from there be turned? It would by a plate that is not loose, and by the ground over him
export const shellTurns = (st, e, x, y) => { const plate = plateAt(st, e, x, y); return e.sink > .5 || (!!plate && !(plate.crack > 0)); };
// a place to shoot the loose plate from, so far out from him: or null when none is loose
export function looseSide(st, e, out) { const plate = e.crack > 0 && nextPlate(st, e); return plate ? { x: e.x + Math.cos(e.face + SIDE[plate.job]) * out, y: e.y + Math.sin(e.face + SIDE[plate.job]) * out } : null; }

// a shot lands on him: turned by a plate, or into the loose plate, or into him where he is bare. Says whether it got through to him
export function hitShell(st, b, e) {
  const plate = plateAt(st, e, b.x, b.y), dmg = b.dmg || 1;
  if (plate && !(plate.crack > 0)) { st.events.push({ e: 'clank', x: b.x, y: b.y }); return false; }
  if (plate) { damageEnemy(st, plate, dmg, b.x, b.y); return false; }
  const dazed = e.crack > 0; e.crack = Math.max(e.crack, .001); damageEnemy(st, e, dmg * (dazed ? BARE.dazed : BARE.up), b.x, b.y); if (!dazed) e.crack = 0;   // no shell there to take the edge off it
  return true;
}

// a plate has come off: he reels, and is bare where it was
function plateFalls(st, e, left) {
  const D = kindOf(e);
  e.plates = left.length; e.mode = 'reel'; e.modeT = e.reel = REEL; e.crack = 0; e.tele = 0; e.sink = 0; e.again = e.last = null; e.dazed = false; e.vx = e.vy = 0;
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'plate', x: e.x, y: e.y }); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left.length, x: e.x, y: e.y });
  say(st, left.length ? D.lines.plate : D.lines.bare);
  if (!left.length) st.lv.beacons.forEach((b, k) => { if (b.g === D.den && st.beacon[k] > 0) { st.beacon[k] = 0; st.events.push({ e: 'fizz', x: b.x, y: b.y }); } });   // the Dark in him puts out the lamps of his hall. The door they opened stays open
}

// every step: the plates ride on him, the next one is loose while he is dazed, and one that has been shot off is missed
export function platesRide(st) {
  const kings = st.enemies.filter(e => wearsPlates(e) && e.hp > 0);
  for (const p of st.enemies) if (ETYPES[p.type].loosens && p.hp > 0 && !kings.some(e => e.id === p.of)) { p.hp = 0; p.faded = true; st.events.push({ e: 'plate', x: p.x, y: p.y }); }   // he has fallen: his shell falls off him
  for (const e of kings) {
    const left = limbsOf(st, e); if (e.plates === undefined) e.plates = left.length;
    e.faded = true;   // when he falls he does not burst like a shadow: the Dark goes out of him, and he is left there
    if (left.length < e.plates) plateFalls(st, e, left);
    e.hp = Math.max(e.hp, floorOf(st, e));
    const loose = e.crack > 0 ? nextPlate(st, e) : null;
    for (const p of left) { const a = e.face + SIDE[p.job]; Object.assign(p, { x: e.x + Math.cos(a) * RIDE, y: e.y + Math.sin(a) * RIDE, face: a, vx: 0, vy: 0, sink: e.sink || 0, lurk: e.lurk, crack: p === loose ? e.crack : 0 }); }
  }
}

// every step, once a guardian with a den has fallen: the lamps of his hall light one after another, and the door of the den stays open
export function lampsRelight(st, dt) {
  const g = st.bossDead && (BOSS_DEF[st.lv.bossKind] || {}).den; if (!g) return;
  const k = st.lv.beacons.findIndex((b, i) => b.g === g && st.beacon[i] < 1);
  if (k < 0) { st.doorOpen[g] = true; return; }
  st.lampT = (st.lampT ?? LAMP.first) - dt; if (st.lampT > 0) return;
  st.beacon[k] = 1; st.lampT = LAMP.every; st.events.push({ e: 'lamp', x: st.lv.beacons[k].x, y: st.lv.beacons[k].y });
}

// a den: the door that shuts it, the place behind that door, and the way out of it, seen from the middle of the hall. Null where there is none
function denBehind(lv, g, mid) {
  const door = g && mid && doorMiddle(lv, g); if (!door) return null;
  const d = dist(mid.x, mid.y, door.x, door.y) || 1, ux = (door.x - mid.x) / d, uy = (door.y - mid.y) / d, den = { g, door, ux, uy, x: door.x + ux * DEN.deep * CELL, y: door.y + uy * DEN.deep * CELL, out: Math.atan2(-uy, -ux) };
  return !lv.doors.some(c => c.g === g && Math.floor(den.x / CELL) === c.c && Math.floor(den.y / CELL) === c.r) && lv.grid[Math.floor(den.y / CELL)][Math.floor(den.x / CELL)] !== '#' ? den : null;
}
// his den, in the fight
const denOf = (st, e) => denBehind(st.lv, kindOf(e).den, st.arena);
// and for the picture of him afterwards: the den the guardian of this sea goes home to
export const homeOf = lv => denBehind(lv, (BOSS_DEF[lv.bossKind] || {}).den, lv.nestC);
// is the ship in his den, or in its doorway? Then the door cannot shut on it. A ship in front of the door is in nobody's way: he goes in under the ground
function shipInDen(st, den) {
  const { ship } = st, past = (ship.x - den.door.x) * den.ux + (ship.y - den.door.y) * den.uy, aside = Math.abs((ship.x - den.door.x) * den.uy - (ship.y - den.door.y) * den.ux);
  return past > -(CELL / 2 + DEN.sill) && aside < DEN.wide * CELL;
}
// does he want his den and not have it yet? With enough plates gone he does, until its door has shut behind him once
const wantsDen = (st, e, stage) => stage > DEN.after && !e.denned && !!denOf(st, e);
// he makes for his den, if he wants it and the ship is not in it. Says whether he went
function makeForDen(st, e, stage) {
  if (!wantsDen(st, e, stage) || shipInDen(st, denOf(st, e))) return false;
  e.mode = 'bolt'; e.sink = 0; e.tele = 0; e.again = null; say(st, kindOf(e).lines.den); return true;
}

const turnTo = (e, go, dt, rate = TURN) => { e.face += clamp(adiff(Math.atan2(go.uy, go.ux), e.face), -rate * dt, rate * dt); };
const startRear = (st, e) => { e.mode = 'windup'; e.modeT = REAR; st.events.push({ e: 'rear', x: e.x, y: e.y }); };
const startScoop = (st, e) => { e.mode = 'scoop'; e.modeT = SCOOP; st.events.push({ e: 'scoop', x: e.x, y: e.y }); };
const startUnder = (st, e) => { e.mode = 'sink'; e.sink = 0; e.stun = 0; };
const START = { windup: startRear, scoop: startScoop, sink: startUnder };

// what he does next: from far off he throws, or goes under once he has learned to; close by he charges, or goes under, never under twice running
function pickMove(st, e, go, stage) {
  if (wantsDen(st, e, stage)) return 'sink';                    // the ship is in his den: he does not charge it there, he digs it out
  if (!los(st, e.x, e.y, st.ship.x, st.ship.y)) return stage > 1 ? 'sink' : null;   // he does not charge or throw at what he cannot see. With a plate gone he digs it out at once; whole, only when it has hidden from him a while (his kind's `unstuck`)
  if (e.again) return e.again;                                  // the second of a pair
  if (go.d > 520) return stage > 1 ? 'sink' : 'scoop';
  if (go.d > 370) return stage > 1 && e.last === 'scoop' ? 'sink' : 'scoop';
  if (stage > 3) return e.last === 'sink' ? 'windup' : 'sink';   // with no shell left: under the ground, then a charge, turn and turn about
  if (!e.n || stage === 1 || e.last === 'sink') return 'windup';   // the first is always the plain charge: it teaches the fight
  return Math.random() < .5 ? 'windup' : 'sink';
}

// the prowl: round the ship on a ring, closing or backing off to hold it; the other way round now and then, and whenever the bark is in the way
function prowl(st, e, go, { dt, ship }, stage) {
  const ringR = stage > 2 ? 215 : 255, rad = clamp((go.d - ringR) / 110, -1, 1);
  let px = go.ux * rad - go.uy * e.dir * .9, py = go.uy * rad + go.ux * e.dir * .9; const pm = Math.hypot(px, py) || 1; px /= pm; py /= pm;
  if (solidAt(st, e.x + px * (e.r + 34), e.y + py * (e.r + 34))) { e.dir = -e.dir; e.turn = 1.5 + Math.random() * 1.5; const s = seek(st, e, ship.x, ship.y); px = s.x; py = s.y; }
  e.turn = (e.turn === undefined ? 2 + Math.random() * 2 : e.turn) - dt; if (e.turn <= 0) { e.dir = -e.dir; e.turn = 1.8 + Math.random() * 2.2; }
  go.tx = px; go.ty = py; go.speed = stage > 2 ? 180 : 150; e.sink = 0; turnTo(e, go, dt);
  if (makeForDen(st, e, stage)) return;
  e.cool -= dt; if (e.cool > 0) return;
  const pick = pickMove(st, e, go, stage); if (!pick) { e.cool = .3; return; }
  e.last = pick; e.n = (e.n || 0) + 1; START[pick](st, e);
}

// dazed: the shield and the bark say that he is, and how long for is his own affair
function lieDazed(st, e, go, { dt }, stage) {
  go.tx = go.ty = 0;
  if (e.flung) { const d = dist(e.x, e.y, e.flung.x, e.flung.y), sp = Math.min(d, DEN.tumble * dt); go.lock = true; e.vx = e.vy = 0; e.farT = e.blind = e.jam = 0; if (d > 1) { e.x += (e.flung.x - e.x) / d * sp; e.y += (e.flung.y - e.y) / d * sp; } else e.flung = null; }   // driven out of his den, head over heels
  if (!e.dazed) { e.dazed = true; if (e.crack > 0) { e.modeT = e.crack > 4 ? DAZE.block : DAZE.rock; e.crack = e.modeT + LOOSE; } }
  e.modeT -= dt; if (e.modeT > 0) return;
  e.dazed = false; e.again = null;
  e.mode = ''; e.cool = stage > 3 ? .8 : 1.2;
}

// a plate has just come off. When he has his breath back he fights on, or with enough of them gone makes for his den, once
function reel(st, e, go, { dt }, stage) {
  go.tx = go.ty = 0; go.lock = true; e.mouth = .6; e.modeT -= dt; e.reel = Math.max(0, e.modeT); if (e.modeT > 0) return;
  if (!makeForDen(st, e, stage)) { e.mode = ''; e.cool = .9; }
}

function rear(st, e, go, { dt }) {
  go.tx = go.ty = 0; turnTo(e, go, dt, 7); e.modeT -= dt; if (e.modeT > 0) return;
  // he only rears at a ship he can see, and once he has reared he runs, straight at where the ship is as he goes: one that steps aside at the last, or is behind a pillar by then, has led him past it or into it
  e.mode = 'charge'; e.modeT = CHARGE.lasts; e.dvx = go.ux; e.dvy = go.uy; st.events.push({ e: 'lunge', x: e.x, y: e.y });
}

function charge(st, e, go, { dt }, stage) {
  go.tx = e.dvx; go.ty = e.dvy; go.speed = CHARGE.speed; go.lock = true; e.face = Math.atan2(e.dvy, e.dvx); e.modeT -= dt; if (e.modeT > 0) return;
  e.again = stage > 2 && !e.again ? 'windup' : null; e.mode = ''; e.cool = e.again ? CHARGE.again : REST[stage];   // with two plates gone he charges twice running
}

// a fan of clods from him, its middle thrown that way
function throwClods(st, e, base, { n, fan, speed, life }) {
  for (let k = -n; k <= n; k++) { const a = base + k * fan; st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life }); }
}

function scoop(st, e, go, { dt, ship }, stage) {
  go.tx = go.ty = 0; turnTo(e, go, dt, 7); e.modeT -= dt; e.mouth = clamp(1 - e.modeT / SCOOP, .05, 1); if (e.modeT > 0) return;   // how far the scoop has got: the clods gather over him. Not the ring that closes on a shadow about to strike: that is another warning
  const lt = Math.min(.8, go.d / CLOD.speed * .6);
  throwClods(st, e, Math.atan2(ship.y + ship.vy * lt - e.y, ship.x + ship.vx * lt - e.x), { ...CLOD, n: stage > 2 ? 2 : 1 });
  e.mouth = 0; st.events.push({ e: 'spit', x: e.x, y: e.y }); e.mode = ''; e.cool = REST[stage];
}

function goUnder(st, e, go, { dt }) {
  go.tx = go.ty = 0; go.lock = true; e.sink = Math.min(1, (e.sink || 0) + dt * 2.6); if (e.sink < 1) return;
  e.mode = 'burrow'; e.modeT = UNDER.lasts; st.events.push({ e: 'burrow', x: e.x, y: e.y }); say(st, kindOf(e).lines.burrow);
}

// under the ground and after the ship; nothing touches him. The mound shows where he is
function digToShip(st, e, go, { dt }, stage) {
  go.tx = go.ty = 0; go.lock = true; e.sink = 1; e.vx = e.vy = 0; e.modeT -= dt;
  const sp = Math.min(go.d, (stage > 3 ? UNDER.faster : UNDER.speed) * dt); e.x += go.ux * sp; e.y += go.uy * sp;
  const q = e.r * .7, free = !(solidAt(st, e.x, e.y) || solidAt(st, e.x + q, e.y) || solidAt(st, e.x - q, e.y) || solidAt(st, e.x, e.y + q) || solidAt(st, e.x, e.y - q));
  if ((go.d < 44 || e.modeT <= 0) && (free || e.modeT < -1)) { e.aimed = go.d < 130; e.mode = 'rumble'; e.modeT = RUMBLE; st.events.push({ e: 'rumble', x: e.x, y: e.y }); }
}

// he comes up. Under the ship, it is thrown; under nothing, where the ship was when the ground began to shake, he lands on his back, dazed
function comeUp(st, e, go, { dt }, stage) {
  go.tx = go.ty = 0; go.lock = true; e.sink = 1; e.vx = e.vy = 0; e.modeT -= dt; if (e.modeT > 0) return;
  e.sink = 0; st.shake = Math.max(st.shake, .7); st.events.push({ e: 'erupt', x: e.x, y: e.y }); e.face = Math.atan2(go.uy, go.ux);
  if (stage > 3 && go.d >= UNDER.reach) throwClods(st, e, e.face, SPRAY);   // a ship that got clear is not clear of these without its shield turned back, or a pillar between
  if (go.d >= UNDER.reach && e.aimed) {
    const loose = nextPlate(st, e); if (loose) e.face -= SIDE[loose.job];   // on his back, and the plate that comes loose is the one turned to the ship
    e.mode = 'stunned'; e.modeT = DAZE.miss; e.crack = DAZE.miss + LOOSE; e.dazed = true; e.again = null; st.events.push({ e: 'crack', x: e.x, y: e.y }); say(st, kindOf(e).lines.crack, true); return;
  }
  if (go.d < UNDER.reach) hurtShip(st, -go.ux, -go.uy, 380);
  e.again = stage > 3 && !e.again ? 'sink' : null; e.mode = ''; e.cool = e.again ? CHARGE.again : go.d < UNDER.reach ? 1.5 : .8;   // with no shell left he goes under twice running
}

// under the ground to his den, and the door shut behind him: the lamps that open it go dark
function boltForDen(st, e, go, { dt }) {
  const den = denOf(st, e); go.tx = go.ty = 0; go.lock = true; e.vx = e.vy = 0;
  if (!den) { e.mode = ''; e.sink = 0; e.cool = .9; return; }
  if (e.sink < 1) { e.sink = Math.min(1, (e.sink || 0) + dt * 2.6); if (e.sink >= 1) st.events.push({ e: 'burrow', x: e.x, y: e.y }); return; }
  const d = dist(e.x, e.y, den.x, den.y), sp = Math.min(d, DEN.speed * dt); if (d > 0) { e.x += (den.x - e.x) / d * sp; e.y += (den.y - e.y) / d * sp; }
  if (d - sp > 1) return;
  if (shipInDen(st, den)) { e.aimed = false; e.mode = 'rumble'; e.modeT = RUMBLE; st.events.push({ e: 'rumble', x: e.x, y: e.y }); return; }   // the ship got in first: he comes up where he is, and the door stays open
  e.denned = true; st.doorOpen[den.g] = false; st.lv.beacons.forEach((b, k) => { if (b.g === den.g) st.beacon[k] = 0; });
  e.mode = 'den'; e.face = den.out; e.cool = DEN.first; st.events.push({ e: 'denshut', x: den.door.x, y: den.door.y });
}

// hunters come into the hall from the way the crew came, a few at a time
function sendHunters(st) {
  const A = st.arena, have = st.enemies.filter(z => z.type === 'hunter').length, d = dist(A.x, A.y, A.ex, A.ey) || 1;
  for (let k = 0; k < Math.min(DEN.pack, DEN.most - have); k++) {
    const x = A.x + (A.ex - A.x) / d * (A.r - 110) + (k ? 44 : -44), y = A.y + (A.ey - A.y) / d * (A.r - 110), p = solidAt(st, x, y) ? pickSpawnPoint(st) : [x, y];
    if (p) Object.assign(spawnEnemy(st, 'hunter', p[0], p[1]), { mode: 'circle', cool: 1.5 + Math.random() * 1.5 });
  }
}

// shut in his den. Nothing reaches him, and he sends hunters, until the lamps are lit and the door opens on him: then the light drives him out, dazed
function sitInDen(st, e, go, { dt }) {
  const den = denOf(st, e); go.tx = go.ty = 0; go.lock = true; e.vx = e.vy = 0; e.sink = Math.max(0, (e.sink || 0) - dt * 2.6);
  if (!den) { e.mode = ''; e.cool = .9; return; }
  if (st.doorOpen[den.g]) {
    e.mode = 'stunned'; e.modeT = DAZE.caught; e.crack = DAZE.caught + LOOSE; e.dazed = true; e.sink = 0; e.face = den.out;
    e.flung = { x: den.door.x - den.ux * DEN.flung * CELL, y: den.door.y - den.uy * DEN.flung * CELL };   // the light drives him out of it: he lies in the hall, in front of his door
    st.enemies.forEach(z => { if (z.type === 'hunter') { z.hp = 0; z.faded = true; st.events.push({ e: 'pop', x: z.x, y: z.y }); } }); st.queue.length = 0;   // and the hunters he called go with the dark
    st.shake = Math.max(st.shake, .5); st.events.push({ e: 'crack', x: e.x, y: e.y }); say(st, kindOf(e).lines.crack, true); return;
  }
  e.face = den.out; e.farT = e.blind = e.jam = 0;   // he is not looking for a way to the ship
  e.cool -= dt; if (e.cool <= 0) { e.cool = DEN.every; sendHunters(st); }
}

const MOVES = { stunned: lieDazed, reel, windup: rear, charge, scoop, sink: goUnder, burrow: digToShip, rumble: comeUp, bolt: boltForDen, den: sitInDen };

export function shellKingMind(st, e, go, near) {
  const D = kindOf(e), stage = 1 + D.limbs.jobs.length - limbsOf(st, e).length;   // 1: whole. 2, 3: one plate gone, two. 4: none left
  e.crack = Math.max(0, e.crack - near.dt); e.tele = 0;
  if (stage === 1) e.farT = 0;   // whole, a ship he can see he throws at, however far off: he goes under only for one that hides from him
  if (!e.dir) e.dir = e.id % 2 ? 1 : -1;
  if (e.mode === 'stun') e.mode = 'stunned';
  (MOVES[e.mode] || prowl)(st, e, go, near, stage);
}
