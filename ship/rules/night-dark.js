/* The Big Dark in the Night Sea, in its lair, and the three lights of the lantern it keeps caged there.
   It is wrapped in the dark, and there nothing hurts it. In the dark it spits, one gout for each light it still keeps, from the side the
   ship's shield is not on. Shoot a cage open and the light in it burns where the cage stood: in that light it has no cloak and its spit dies,
   so to get at a ship there it has to come in, and it comes head first, with its cloak drawn close. A charge that ends in the bark or on
   the shield leaves it reeling, and bare wherever it reels; one that lands on the ship does not.
   It comes down the arm from the crossing. Once the shield has turned it, it goes round by the walk and comes from a side the shield is not on.
   Each light lets it be burnt down by a share and no further, and no one opening burns more than a part of that share: then it draws its
   cloak about it and goes under, to come at the ship again. When a share is spent it keeps to the dark, and a ship in that light is left alone.
   From the first light freed it sends a magpie for the fireflies, and is the stronger for each one brought home.
   With two lights free it learns to breathe a pall over the one the ship is in. With all three it has no spit left and charges in the dark
   too, and in a light it charges twice running.
   Burnt to half, it runs, and every lighthouse in its sea is lit. */
import { adiff, clamp, dist } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { FIREFLY, FREED_R, LIGHT_MAX, PALL, SHIP_R } from '../content/tuning.js';
import { bossSpot, cloaked, floorOf, inFreedLight, limbsOf, seek, spawnEnemy } from './combat.js';
import { lightEveryLighthouse } from './lighthouses.js';
import { los, solidAt } from './sea.js';
import { shieldArc } from './stations.js';
import { cueStory, say } from './story.js';

const REAR = 1.05, AGAIN = 1;                             // how long it rears before a charge, and before the second of two
const CHARGE = { speed: 470, lasts: 1.25, every: 2.6 };   // every: from the end of one thing it does at a light to the start of the next
const PALL_TURN = 3;                                      // of every three things it does at a light the second is a pall, once it has learnt to
const OPENINGS = [1, 2, 2, 3];                            // by lights freed: how many times it has to be opened before the share that light is worth is burnt
const BARK = 2.2;                                         // how long it reels, wide open, from a charge that ended in the bark
const ROUND = { ways: 48, past: .2 };                     // going round: how many places about a light it looks at for somewhere to come from, and how far past the shield's edge one has to be
const SPIT = { every: [3.2, 3, 2.6, 2.6], gathers: 1, speed: 150, apart: .32 };     // how often by lights freed, how long its mouth is alight first, and how far apart its gouts fly
const LINGERS = 1.6, SHY = 185, BROOD = 3, SULKS = 2.5;                                         // how long it will try to walk out of a light; how near it lets a ship come in the dark; it sends a wisp with its spit while fewer than so many small shadows are about; and how long it does nothing at all once a light is spent
const GONE = { sinks: .5, rises: 1.2, whole: .1, out: 300, lost: 2.4, far: 640, left: 2.5, holds: 2.5, clear: 160 };   // into the dark and out of it: how long it takes to go under; how long it is a shape in the water, with no bite and nothing to hit, before it is whole; how far from the ship it comes up; and how long out of sight, or how far off for how long, before it goes
const EDGE = 24, TURNS_ON = 420;                          // how far outside a light it keeps; and how near a ship has to be for it to charge again from where it is

// the freed light this place is in, if it is burning
const freedLightAt = (st, x, y) => st.freed.find(f => !(f.out > 0) && dist(f.x, f.y, x, y) < FREED_R);
const still = go => { go.tx = go.ty = 0; go.lock = true; };

// a cage has been shot open: its light burns where it stood, the lantern has one of its own back, and what guarded the cage comes out
export function freeLight(st, cage) {
  const { ship } = st, A = st.arena, d = dist(cage.x, cage.y, A.x, A.y) || 1, ux = (A.x - cage.x) / d, uy = (A.y - cage.y) / d;
  st.freed.push({ x: cage.x, y: cage.y, room: cage.job, out: 0 });
  if (ship.light < LIGHT_MAX) { ship.light++; ship.regen = 0; }
  for (let k = 0; k < st.lv.cageGuards; k++) { const side = k % 2 ? 60 : -60; spawnEnemy(st, st.lv.guards, cage.x + ux * 70 - uy * side, cage.y + uy * 70 + ux * side); }
  st.events.push({ e: 'freed', x: cage.x, y: cage.y });
}

// a light under a pall comes back by itself. And the Big Dark does not stand in a light with nothing to keep it there: how long it has is counted here,
// where a shield that keeps throwing it back cannot stop the count, and when the time is up it is let go to do something about it
export function freedLightsBurn(st, { dt }) {
  if (!st.freed.length) return;
  for (const f of st.freed) f.out = Math.max(0, f.out - dt);
  const e = st.enemies.find(z => z.type === 'boss' && !!kindOf(z).thief); if (!e) return;
  e.litT = !e.mode && inFreedLight(st, e.x, e.y) ? (e.litT || 0) + dt : 0;
  if (e.litT > LINGERS && e.stun > 0) e.stun = 0;
}

// it has seen a light go free: it roars, and drops whatever it was about
function seesLightFreed(st, e, left, freed) {
  const D = kindOf(e);
  e.cages = left; e.roar = 1.1; e.tele = 0; e.exposed = 0; e.again = false; e.spent = false; e.cool = 1.5; e.n = 0; e.way = null; if (e.mode !== 'stun') e.mode = '';
  opens(st, e, freed);
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + freed, x: e.x, y: e.y });
  say(st, left ? D.lines.first : D.lines.last);
}

function runs(st, e) {
  e.mode = 'flee'; e.modeT = 1.6; e.exposed = 0; e.tele = 0;
  st.events.push({ e: 'bossflee' }); cueStory(st, 'flee'); st.bossDead = true; st.dim = false; st.ship.light = LIGHT_MAX; st.freed.length = 0; st.blobs.length = 0;
  for (const z of st.enemies) if (z.type === kindOf(e).thief.type) { z.hp = 0; z.faded = true; }   // its thieves fall, and drop what they carry
  lightEveryLighthouse(st); st.events.push({ e: 'lighthouses' });
}

// the lights freed so far have done all they can: it draws its cloak about it, and for a while does nothing at all
function cowers(st, e) {
  e.spent = true; e.mode = ''; e.tele = 0; e.exposed = 0; e.again = false; e.met = false; e.way = null; e.gatherT = 0; e.cool = SULKS;
  st.events.push({ e: 'cower', x: e.x, y: e.y });
}

// it wants the fireflies back. From the first light freed it lets a magpie out of its cloak for one of those aboard; a thief that has one brings it home, and the Big Dark keeps it and is the stronger
function sendsThieves(st, e, freed, spent, { dt, followers }) {
  const T = kindOf(e).thief, thieves = st.enemies.filter(z => z.type === T.type && z.hp > 0);
  for (const m of thieves) {
    const f = st.ff.find(z => z.status === FIREFLY.STOLEN && z.by === m.id); if (!f) continue;
    m.far = [e.x, e.y];
    if (dist(m.x, m.y, e.x, e.y) < e.r + m.r + 30) { f.by = e.id; m.hp = 0; m.faded = true; e.hp = Math.min(kindOf(e).hp, e.hp + T.heals); st.events.push({ e: 'fed', x: e.x, y: e.y }); }
  }
  if (!freed || spent) return;
  e.thiefT = (e.thiefT ?? T.first) - dt;
  if (e.thiefT > 0 || e.mode || thieves.length || !followers.length) return;
  if (!cloaked(st, e) || dist(e.x, e.y, st.ship.x, st.ship.y) < T.clear) return;   // only out of the dark, and not from beside the ship: the crew is to see it come
  e.thiefT = T.every; const a = Math.atan2(st.ship.y - e.y, st.ship.x - e.x);
  Object.assign(spawnEnemy(st, T.type, e.x + Math.cos(a) * (e.r + 20), e.y + Math.sin(a) * (e.r + 20)), { stun: T.hangs, mode: 'hover' }); st.events.push({ e: 'thief', x: e.x, y: e.y });   // it hangs at the hem a moment, and takes nothing until it flies
}

// from here on it can be burnt by one opening's worth, and no more until it has charged again
function opens(st, e, freed) { e.keeps = Math.max(floorOf(st, e), e.hp - kindOf(e).hp * (1 - kindOf(e).floor) / kindOf(e).limbs.jobs.length / OPENINGS[freed]); }

// a charge is over, in the water, in the bark or on the shield. With every light free it turns on a ship that is still in a light, from where it is
function afterCharge(st, e, left, lit) {
  if (!left && !e.again && lit && dist(e.x, e.y, st.ship.x, st.ship.y) < TURNS_ON) { e.again = true; e.mode = 'windup'; e.modeT = AGAIN; e.tele = .05; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  else { e.again = false; e.mode = ''; e.cool = CHARGE.every; e.way = null; }
}

// it has been burnt as much as it will stand at one go: it draws its cloak about it and goes under, to come at the ship again.
// With every light free it does not wait: the second of its two charges comes as soon as it is up
function recoils(st, e, left, lit, near) {
  const twice = !left && !e.again;
  e.exposed = 0; e.tele = 0; e.again = twice; e.cool = twice ? 0 : CHARGE.every; e.way = lit && e.met ? wayIn(st, e, lit, near) : null; e.wayTo = lit;   // turned by the shield, it knows already which way it will come next
  st.events.push({ e: 'cower', x: e.x, y: e.y }); goesDark(e, e.way || (lit ? edgeOf(st, e, lit) : null));
}

// where it waits on a ship that is in a freed light when it comes from the crossing: at the edge of that light, on that side
function edgeOf(st, e, lit) { const A = st.arena, d = dist(lit.x, lit.y, A.x, A.y) || 1, R = FREED_R + e.r + EDGE; return [lit.x + (A.x - lit.x) / d * R, lit.y + (A.y - lit.y) / d * R]; }

// is there water enough for it here, inside the ring
function roomFor(st, e, x, y) {
  const A = st.arena, r = e.r * .85; if (dist(x, y, A.x, A.y) > A.r - e.r || solidAt(st, x, y)) return false;
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; if (solidAt(st, x + Math.cos(a) * r, y + Math.sin(a) * r)) return false; }
  return true;
}

// has it a clear run from here to the ship: nothing of the bark in the way of its head
function clearRun(st, e, [x, y], ship) {
  const d = dist(x, y, ship.x, ship.y), ux = (ship.x - x) / (d || 1), uy = (ship.y - y) / (d || 1), w = e.r * .8;
  for (let at = 0; at < d - SHIP_R; at += 20) for (const side of [-w, 0, w]) if (solidAt(st, x + ux * at - uy * side, y + uy * at + ux * side)) return false;
  return true;
}

// the places it can come at a light from: in the dark just outside it, all the way round, wherever there is water enough
const waysTo = new WeakMap();
function waysIn(st, e, lit) {
  if (!waysTo.has(lit)) {
    const R = FREED_R + e.r + EDGE, ways = [];
    for (let k = 0; k < ROUND.ways; k++) { const a = k / ROUND.ways * Math.PI * 2, x = lit.x + Math.cos(a) * R, y = lit.y + Math.sin(a) * R; if (roomFor(st, e, x, y)) ways.push([x, y]); }
    waysTo.set(lit, ways);
  }
  return waysTo.get(lit).filter(([x, y]) => !inFreedLight(st, x, y, e.r));
}

// which way it comes at a ship in a light. Down the arm from the crossing; but once the shield has turned it, from the side the shield is farthest from.
// Nothing, if it has no clear run at the ship from anywhere
function wayIn(st, e, lit, { ship }) {
  const door = edgeOf(st, e, lit), runs = p => clearRun(st, e, p, ship), ways = waysIn(st, e, lit).filter(runs);
  const off = p => Math.abs(adiff(Math.atan2(p[1] - ship.y, p[0] - ship.x), ship.shieldA)), nearDoor = (p, q) => dist(p[0], p[1], door[0], door[1]) - dist(q[0], q[1], door[0], door[1]);
  const round = e.met ? ways.filter(p => off(p) > shieldArc(st) / 2 + ROUND.past).sort((p, q) => off(q) - off(p))[0] : null;
  return round || (roomFor(st, e, door[0], door[1]) && runs(door) ? door : ways.sort(nearDoor)[0]) || null;
}

// it goes into the dark where it stands, to come up somewhere else: at `spot`, or else by the ship
function goesDark(e, spot) { e.mode = 'gone'; e.modeT = GONE.sinks + GONE.rises; e.came = false; e.spot = spot || null; e.blind = e.farT = 0; e.sink = Math.max(e.sink || 0, .51); }   // under at once: going, it has no bite either

// where it comes up by the ship: astern of one that is under way, so never in its path, or else on the side its shield is not covering
function comesUp(st, e, { ship, openSide }) {
  const under = Math.hypot(ship.vx, ship.vy) > 80, astern = Math.atan2(-ship.vy, -ship.vx);
  return (under ? [-.5, .5, 0].map(off => bossSpot(st, e, astern + off, GONE.out)).find(p => p && (p[0] - ship.x) * ship.vx + (p[1] - ship.y) * ship.vy <= 0) : null) || (under ? null : bossSpot(st, e, openSide, GONE.out));
}

// gone into the dark. It goes under, comes up where it means to, and is a shape in the water for a second before it is whole: until then it touches nothing and nothing touches it
function gone(st, e, go, near) {
  still(go); e.modeT -= near.dt;
  if (e.modeT > GONE.rises) { e.sink = Math.min(1, (e.sink || 0) + near.dt / GONE.sinks * 1.5); return; }
  if (!e.came) {
    // never up under a ship, nor in front of one that is under way: if that is where it means to come up, it stays under until the ship has gone by, or for as long as it can hold its breath
    const { ship } = near, p = e.spot || comesUp(st, e, near) || [e.x, e.y], off = dist(p[0], p[1], ship.x, ship.y), ahead = Math.hypot(ship.vx, ship.vy) > 80 && (p[0] - ship.x) * ship.vx + (p[1] - ship.y) * ship.vy > 0;
    if ((off < GONE.clear || (ahead && off < GONE.out)) && (e.held = (e.held || 0) + near.dt) < GONE.holds) { e.modeT = GONE.rises; e.sink = 1; return; }
    e.came = true; e.held = 0; e.sink = 1; e.spot = null; e.x = p[0]; e.y = p[1]; e.vx = e.vy = 0; st.events.push({ e: 'blink', x: e.x, y: e.y });
  }
  e.sink = e.modeT > GONE.whole ? .52 + .48 * (e.modeT - GONE.whole) / (GONE.rises - GONE.whole) : Math.max(0, e.modeT) / GONE.whole * .52;
  if (e.modeT <= 0) { e.mode = ''; e.sink = 0; e.cool = Math.max(e.cool, .9); }
}

// the ship is in a freed light: it waits at the edge of that light, and from there it charges, or breathes on the light.
// It waits at the door, and makes up its mind which way to come only when it is ready to: a shield turned after that has been turned in time
function stalk(st, e, go, lit, freed, near) {
  const { dt, ship } = near;
  if (e.wayTo !== lit) { e.way = null; e.wayTo = lit; }
  const [px, py] = e.way || edgeOf(st, e, lit);
  const away = dist(e.x, e.y, px, py), s = seek(st, e, px, py), inIt = inFreedLight(st, e.x, e.y);
  go.tx = s.x * Math.min(1, away / 50); go.ty = s.y * Math.min(1, away / 50); go.speed = inIt ? 300 : 170;
  e.blind = e.farT = 0;   // it knows where the ship is, and how it means to get there
  e.cool -= dt;
  if ((!inIt && away > 280) || e.litT > LINGERS) { goesDark(e, [px, py]); return; }   // too far round, or caught in a light: into the dark, and out of it where it means to come from
  if (e.cool > 0 || away >= 80) return;
  if (!e.way) { e.way = wayIn(st, e, lit, near); if (e.way && dist(e.x, e.y, e.way[0], e.way[1]) >= 80) { goesDark(e, e.way); return; } }   // round by the walk
  const run = !!e.way && clearRun(st, e, [e.x, e.y], ship), pall = freed >= 2 && !e.again && (!run || ((e.n || 0) + 1) % PALL_TURN === 2);
  if (pall) { e.n = (e.n || 0) + 1; e.mode = 'breath'; e.modeT = PALL.breath; e.pallOn = lit; lit.torn = true; st.events.push({ e: 'breath', x: e.x, y: e.y }); }   // a ship it cannot get at, it smokes out
  else if (run) { if (!e.again) e.n = (e.n || 0) + 1; e.mode = 'windup'; e.modeT = e.again ? AGAIN : REAR; e.tele = .05; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  else e.way = null;   // no clear run at the ship from here: it waits until there is one
}

// the ship is in the dark with it: it hangs off the ship's open side and spits, one gout for each light it still keeps, and sends a wisp.
// With no light left to it it has no spit: it rears and charges from there. It will not follow into a light, and a ship in a spent one it leaves alone
function prowl(st, e, go, freed, lit, resting, { dt, ship, openSide }) {
  const want = openSide + Math.sin(e.wob * .5) * .9, hover = 250 + 40 * Math.sin(e.wob * .31), keep = FREED_R + e.r + EDGE;
  let px = ship.x + Math.cos(want) * hover, py = ship.y + Math.sin(want) * hover;
  // it keeps out of a light that burns: beside a ship that sits in one it waits on the crossing's side, and otherwise at the nearest place outside that light where there is water for it
  const f = st.freed.find(z => !(z.out > 0) && dist(z.x, z.y, px, py) < keep);
  if (lit) [px, py] = edgeOf(st, e, lit);
  else if (f) { const d = dist(f.x, f.y, px, py) || 1, qx = f.x + (px - f.x) / d * keep, qy = f.y + (py - f.y) / d * keep; [px, py] = waysIn(st, e, f).sort((p, q) => dist(p[0], p[1], qx, qy) - dist(q[0], q[1], qx, qy))[0] || [qx, qy]; }
  const s = seek(st, e, px, py), inIt = inFreedLight(st, e.x, e.y); go.tx = s.x; go.ty = s.y; go.speed = inIt ? 300 : 70;
  // caught in a light it cannot walk out of, out of sight of the ship for a while, or left far behind: into the dark, and out of it somewhere better
  e.blind = los(st, e.x, e.y, ship.x, ship.y) ? Math.max(0, (e.blind || 0) - dt * 2) : (e.blind || 0) + dt; e.farT = go.d > GONE.far ? (e.farT || 0) + dt : 0;
  if (e.litT > LINGERS || e.blind > GONE.lost || e.farT > GONE.left) { goesDark(e, e.litT > LINGERS && lit ? edgeOf(st, e, lit) : null); return; }
  if (go.d < SHY && !inIt) { go.tx = -go.ux; go.ty = -go.uy; go.speed = 130; }   // it spits from a distance: a ship that comes at it, it backs away from
  if (e.spent && go.d < SHY && Math.hypot(ship.vx, ship.vy) > 80) { goesDark(e, null); return; }   // cowering, it will not be flown into either: it goes under, and comes up behind the ship
  e.cool -= dt;
  if (inIt || resting) { e.gatherT = 0; e.cool = Math.max(e.cool, SPIT.gathers); return; }
  const gouts = limbsOf(st, e).length;
  if (!gouts) {   // nothing left to spit with: it comes itself, and from where the shield is not. If the shield is between them it goes under first, and comes up on the ship's open side
    if (e.cool > 0) return;
    const covered = Math.abs(adiff(Math.atan2(e.y - ship.y, e.x - ship.x), ship.shieldA)) < shieldArc(st) / 2 + ROUND.past;
    if (covered && !e.round) { e.round = true; goesDark(e, comesUp(st, e, { ship, openSide })); }   // once: a shield turned to it after that has been turned in time
    else if (go.d < TURNS_ON && clearRun(st, e, [e.x, e.y], ship)) { e.round = false; e.mode = 'windup'; e.modeT = REAR; e.tele = .05; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
    return;
  }
  // its mouth is alight for a second before it spits: that is all the warning there is, and it is not the ring that closes on it when it rears
  if (e.cool <= SPIT.gathers) { if (!e.gatherT) st.events.push({ e: 'gather', x: e.x, y: e.y }); e.gatherT = (e.gatherT || 0) + dt; e.mouth = clamp(e.gatherT / SPIT.gathers, .1, 1); }
  if (e.cool > 0 || !(e.gatherT >= SPIT.gathers)) return;
  e.cool = SPIT.every[freed]; e.gatherT = 0; e.mouth = .3;
  const ahead = freed ? Math.min(.8, go.d / SPIT.speed * .5) : 0, base = Math.atan2(ship.y + ship.vy * ahead - e.y, ship.x + ship.vx * ahead - e.x);   // with a light lost it has learnt to lead the ship
  for (let k = 0; k < gouts; k++) { const a = base + (k - (gouts - 1) / 2) * SPIT.apart; st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * SPIT.speed, vy: Math.sin(a) * SPIT.speed, life: 5 }); }
  st.events.push({ e: 'spit', x: e.x, y: e.y });
  if (st.enemies.filter(z => z.type === 'wisp' || z.type === st.lv.guards).length < BROOD) { const a = Math.random() * Math.PI * 2; spawnEnemy(st, 'wisp', e.x + Math.cos(a) * (e.r + 30), e.y + Math.sin(a) * (e.r + 30)); }
}

export function nightDarkMind(st, e, go, near) {
  const D = kindOf(e), { dt, ship } = near, left = limbsOf(st, e).length, freed = D.limbs.jobs.length - left;
  e.tele = 0; e.exposed = Math.max(0, e.exposed - dt);
  if (e.wrapped && (e.mode === 'windup' || (e.mode !== 'stun' && !inFreedLight(st, e.x, e.y)))) e.wrapped = 0;   // a charge that landed: its cloak is about it until it has stopped and is out of that light, or rears again
  if (e.cages === undefined) { e.cages = D.limbs.jobs.length - (e.rose || 0); opens(st, e, freed); }   // what it rose with, not what it first sees: a cage can fall while it still roars
  if (left < e.cages) seesLightFreed(st, e, left, freed);
  e.hp = Math.max(e.hp, floorOf(st, e), e.keeps);
  if (e.mode !== 'flee' && e.hp <= D.hp * D.flees + .01) runs(st, e);
  const lit = freedLightAt(st, ship.x, ship.y), spent = freed > 0 && left > 0 && e.hp <= floorOf(st, e) + .01;
  if (!spent) e.spent = false; else if (!e.spent && e.mode !== 'flee') cowers(st, e);
  if (e.mode !== 'flee') sendsThieves(st, e, freed, spent, near);
  if (e.mode || (lit && !spent)) e.gatherT = 0;
  for (const f of st.freed) f.torn = e.mode === 'breath' && e.pallOn === f;   // the light it is breathing on is torn at: that, and the smoke it blows, are all the warning of a pall
  // it reels: from the shield, which it will go round next time; or from the bark, and then it is as wide open, though not for as long
  if (e.mode !== 'stun') e.sawReel = false;
  else if (!e.sawReel) { e.sawReel = true; e.met = e.exposed > 0; if (!e.met && !(e.wrapped > st.time)) { e.modeT = BARK; e.exposed = BARK; } }
  if (e.mode === 'flee') { still(go); e.sink = Math.min(1, (e.sink || 0) + dt * 1.2); e.modeT -= dt; if (e.modeT <= 0) { e.hp = 0; e.faded = true; } }   // it melts into the dark where it stands
  else if (e.mode === 'gone') gone(st, e, go, near);
  else if (!spent && e.hp <= e.keeps + .01 && e.mode !== 'charge' && !(e.wrapped > st.time) && (e.mode === 'stun' || inFreedLight(st, e.x, e.y))) { still(go); recoils(st, e, left, lit, near); }
  else if (e.mode === 'windup') { still(go); e.modeT -= dt; e.tele = clamp(1 - e.modeT / REAR, .05, 1); if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = CHARGE.lasts; e.dvx = go.ux; e.dvy = go.uy; e.tele = 0; e.exposed = 0; opens(st, e, freed); st.events.push({ e: 'lunge', x: e.x, y: e.y }); } }
  else if (e.mode === 'charge') { go.tx = e.dvx; go.ty = e.dvy; go.speed = CHARGE.speed; go.lock = true; e.modeT -= dt; if (e.modeT <= 0) { e.met = false; afterCharge(st, e, left, lit); } }
  else if (e.mode === 'stun') { still(go); e.modeT -= dt; if (e.modeT <= 0) afterCharge(st, e, left, lit); }
  else if (e.mode === 'breath') { still(go); e.modeT -= dt; if (e.modeT <= 0) { e.pallOn.torn = false; e.pallOn.out = PALL.lasts; st.events.push({ e: 'pall', x: e.pallOn.x, y: e.pallOn.y }); e.pallOn = null; e.mode = ''; e.cool = 1.2; e.way = null; } }
  else if (lit && !spent) stalk(st, e, go, lit, freed, near);
  else prowl(st, e, go, freed, lit, spent && (!!lit || e.cool > SPIT.gathers), near);
}
