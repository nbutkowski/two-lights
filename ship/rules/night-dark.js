/* The Big Dark in the Night Sea, in its lair, and the three lights of the lantern it keeps caged there.
   It is wrapped in the dark, and there nothing hurts it. Shoot a cage open and the light in it burns where the cage stood: in that light it
   has no cloak and its spit dies, so to get at a ship there it has to come in, and it comes head first. A charge that ends in the bark or on
   the shield leaves it reeling, and bare wherever it reels. Each light lets it be burnt down by
   a share and no further: then it draws its cloak about it and keeps to the dark, and a ship in that light is left alone.
   From the first light freed it sends a magpie for the fireflies, and is the stronger for each one brought home.
   With two lights free it learns to breathe a pall over the one the ship is in; with all three it charges twice.
   Burnt to half, it runs, and every lighthouse in its sea is lit. */
import { clamp, dist } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { FIREFLY, FREED_R, LIGHT_MAX, PALL } from '../content/tuning.js';
import { bossSpot, cloaked, floorOf, inFreedLight, limbsOf, seek, spawnEnemy } from './combat.js';
import { lightEveryLighthouse } from './lighthouses.js';
import { los } from './sea.js';
import { cueStory, say } from './story.js';

const REAR = 1.05, AGAIN = 1;                             // how long it rears before a charge, and before the second of two
const CHARGE = { speed: 470, lasts: .9, every: 2.6 };     // every: from the end of one thing it does at a light to the start of the next
const PALL_TURN = 3;                                      // every third thing it does at a light is a pall, once it has learnt to
const SPIT = { every: [3.2, 3, 2.6, 2.6], gathers: 1, speed: 150, fan: 2 };     // how often by lights freed, how long its mouth is alight first, and from how many freed it spits three at once and leads the ship
const LINGERS = 1.6, SHY = 185, BROOD = 3, SULKS = 2.5;                                         // how long it will try to walk out of a light; how near it lets a ship come in the dark; it sends a wisp with its spit while fewer than so many small shadows are about; and how long it does nothing at all once a light is spent
const GONE = { sinks: .5, rises: 1.2, whole: .1, out: 300, lost: 2.4, far: 640, left: 2.5 };   // into the dark and out of it: how long it takes to go under; how long it is a shape in the water, with no bite and nothing to hit, before it is whole; how far from the ship it comes up; and how long out of sight, or how far off for how long, before it goes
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

// a light under a pall comes back by itself
export function freedLightsBurn(st, { dt }) { for (const f of st.freed) f.out = Math.max(0, f.out - dt); }

// it has seen a light go free: it roars, and drops whatever it was about
function seesLightFreed(st, e, left, freed) {
  const D = kindOf(e);
  e.cages = left; e.roar = 1.1; e.tele = 0; e.exposed = 0; e.again = false; e.spent = false; e.cool = 1.5; if (e.mode !== 'stun') e.mode = '';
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
  e.spent = true; e.mode = ''; e.tele = 0; e.exposed = 0; e.again = false; e.gatherT = 0; e.cool = SULKS;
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

// a charge is over, in the water, in the bark or on the shield. With every light free it turns on a ship that is still in a light, from where it is
function afterCharge(st, e, left, lit) {
  if (!left && !e.again && lit && dist(e.x, e.y, st.ship.x, st.ship.y) < TURNS_ON) { e.again = true; e.mode = 'windup'; e.modeT = AGAIN; e.tele = .05; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  else { e.again = false; e.mode = ''; e.cool = CHARGE.every; }
}

// where it waits on a ship that is in a freed light: at the edge of that light, on the side of the crossing
function edgeOf(st, e, lit) { const A = st.arena, d = dist(lit.x, lit.y, A.x, A.y) || 1, R = FREED_R + e.r + EDGE; return [lit.x + (A.x - lit.x) / d * R, lit.y + (A.y - lit.y) / d * R]; }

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
  if (!e.came) { e.came = true; e.sink = 1; const p = e.spot || comesUp(st, e, near); e.spot = null; if (p) { e.x = p[0]; e.y = p[1]; } e.vx = e.vy = 0; st.events.push({ e: 'blink', x: e.x, y: e.y }); }
  e.sink = e.modeT > GONE.whole ? .52 + .48 * (e.modeT - GONE.whole) / (GONE.rises - GONE.whole) : Math.max(0, e.modeT) / GONE.whole * .52;
  if (e.modeT <= 0) { e.mode = ''; e.sink = 0; e.cool = Math.max(e.cool, .9); }
}

// the ship is in a freed light: it waits at the edge of that light, and from there it charges, or breathes on the light
function stalk(st, e, go, lit, freed, dt) {
  const [px, py] = edgeOf(st, e, lit);
  const away = dist(e.x, e.y, px, py), s = seek(st, e, px, py), inIt = inFreedLight(st, e.x, e.y);
  go.tx = s.x * Math.min(1, away / 50); go.ty = s.y * Math.min(1, away / 50); go.speed = inIt ? 300 : 170;
  e.blind = e.farT = 0;   // it knows where the ship is, and how it means to get there
  e.cool -= dt;
  if ((!inIt && away > 280) || e.litT > LINGERS) goesDark(e, [px, py]);   // too far round, or caught in a light: into the dark, and out of it at the door
  else if (e.cool <= 0 && away < 80) {
    e.n = (e.n || 0) + 1;
    if (freed >= 2 && e.n % PALL_TURN === 0) { e.mode = 'breath'; e.modeT = PALL.breath; e.pallOn = lit; lit.torn = true; st.events.push({ e: 'breath', x: e.x, y: e.y }); }
    else { e.mode = 'windup'; e.modeT = REAR; e.tele = .05; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  }
}

// the ship is in the dark with it: it hangs off the ship's open side and spits, and sends a wisp. It will not follow into a light, and a ship in one it leaves alone
function prowl(st, e, go, freed, lit, resting, { dt, ship, openSide }) {
  const want = openSide + Math.sin(e.wob * .5) * .9, hover = 250 + 40 * Math.sin(e.wob * .31), keep = FREED_R + e.r + EDGE;
  let px = ship.x + Math.cos(want) * hover, py = ship.y + Math.sin(want) * hover;
  const f = st.freed.find(z => !(z.out > 0) && dist(z.x, z.y, px, py) < keep); if (f) { const d = dist(f.x, f.y, px, py) || 1; px = f.x + (px - f.x) / d * keep; py = f.y + (py - f.y) / d * keep; }
  const s = seek(st, e, px, py), inIt = inFreedLight(st, e.x, e.y); go.tx = s.x; go.ty = s.y; go.speed = inIt ? 300 : 70;
  // caught in a light it cannot walk out of, out of sight of the ship for a while, or left far behind: into the dark, and out of it somewhere better
  e.blind = los(st, e.x, e.y, ship.x, ship.y) ? Math.max(0, (e.blind || 0) - dt * 2) : (e.blind || 0) + dt; e.farT = go.d > GONE.far ? (e.farT || 0) + dt : 0;
  if (e.litT > LINGERS || e.blind > GONE.lost || e.farT > GONE.left) { goesDark(e, e.litT > LINGERS && lit ? edgeOf(st, e, lit) : null); return; }
  if (go.d < SHY && !inIt) { go.tx = -go.ux; go.ty = -go.uy; go.speed = 130; }   // it spits from a distance: a ship that comes at it, it backs away from
  e.cool -= dt;
  if (inIt || resting) { e.gatherT = 0; e.cool = Math.max(e.cool, SPIT.gathers); return; }
  // its mouth is alight for a second before it spits: that is all the warning there is, and it is not the ring that closes on it when it rears
  if (e.cool <= SPIT.gathers) { if (!e.gatherT) st.events.push({ e: 'gather', x: e.x, y: e.y }); e.gatherT = (e.gatherT || 0) + dt; e.mouth = clamp(e.gatherT / SPIT.gathers, .1, 1); }
  if (e.cool > 0 || !(e.gatherT >= SPIT.gathers)) return;
  e.cool = SPIT.every[freed]; e.gatherT = 0; e.mouth = .3;
  const fan = freed >= SPIT.fan ? 1 : 0, ahead = fan ? Math.min(.8, go.d / SPIT.speed * .5) : 0, base = Math.atan2(ship.y + ship.vy * ahead - e.y, ship.x + ship.vx * ahead - e.x);
  for (let k = -fan; k <= fan; k++) { const a = base + k * .32; st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * SPIT.speed, vy: Math.sin(a) * SPIT.speed, life: 5 }); }
  st.events.push({ e: 'spit', x: e.x, y: e.y });
  if (st.enemies.filter(z => z.type === 'wisp' || z.type === st.lv.guards).length < BROOD) { const a = Math.random() * Math.PI * 2; spawnEnemy(st, 'wisp', e.x + Math.cos(a) * (e.r + 30), e.y + Math.sin(a) * (e.r + 30)); }
}

export function nightDarkMind(st, e, go, near) {
  const D = kindOf(e), { dt, ship } = near, left = limbsOf(st, e).length, freed = D.limbs.jobs.length - left;
  e.tele = 0; e.exposed = Math.max(0, e.exposed - dt);
  if (e.wrapped && (e.mode === 'windup' || (e.mode !== 'stun' && !inFreedLight(st, e.x, e.y)))) e.wrapped = 0;   // a charge that landed: its cloak is about it until it has stopped and is out of that light, or rears again
  if (e.cages === undefined) e.cages = D.limbs.jobs.length - (e.rose || 0);   // what it rose with, not what it first sees: a cage can fall while it still roars
  if (left < e.cages) seesLightFreed(st, e, left, freed);
  e.hp = Math.max(e.hp, floorOf(st, e));
  if (e.mode !== 'flee' && e.hp < D.hp * D.flees) runs(st, e);
  const lit = freedLightAt(st, ship.x, ship.y), spent = freed > 0 && left > 0 && e.hp <= floorOf(st, e) + .01;
  if (!spent) e.spent = false; else if (!e.spent && e.mode !== 'flee') cowers(st, e);
  if (e.mode !== 'flee') sendsThieves(st, e, freed, spent, near);
  if (e.mode || (lit && !spent)) e.gatherT = 0;
  for (const f of st.freed) f.torn = e.mode === 'breath' && e.pallOn === f;   // the light it is breathing on is torn at: that, and the smoke it blows, are all the warning of a pall
  e.litT = !e.mode && inFreedLight(st, e.x, e.y) ? (e.litT || 0) + dt : 0;   // how long it has stood in a light with nothing to keep it there
  if (e.mode === 'flee') { still(go); e.sink = Math.min(1, (e.sink || 0) + dt * 1.2); e.modeT -= dt; if (e.modeT <= 0) { e.hp = 0; e.faded = true; } }   // it melts into the dark where it stands
  else if (e.mode === 'windup') { still(go); e.modeT -= dt; e.tele = clamp(1 - e.modeT / REAR, .05, 1); if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = CHARGE.lasts; e.dvx = go.ux; e.dvy = go.uy; e.tele = 0; st.events.push({ e: 'lunge', x: e.x, y: e.y }); } }
  else if (e.mode === 'charge') { go.tx = e.dvx; go.ty = e.dvy; go.speed = CHARGE.speed; go.lock = true; e.modeT -= dt; if (e.modeT <= 0) afterCharge(st, e, left, lit); }
  else if (e.mode === 'stun') { still(go); e.modeT -= dt; if (e.modeT <= 0) afterCharge(st, e, left, lit); }
  else if (e.mode === 'gone') gone(st, e, go, near);
  else if (e.mode === 'breath') { still(go); e.modeT -= dt; if (e.modeT <= 0) { e.pallOn.torn = false; e.pallOn.out = PALL.lasts; st.events.push({ e: 'pall', x: e.pallOn.x, y: e.pallOn.y }); e.pallOn = null; e.mode = ''; e.cool = 1.2; } }
  else if (lit && !spent) stalk(st, e, go, lit, freed, dt);
  else prowl(st, e, go, freed, lit, spent && (!!lit || e.cool > SPIT.gathers), near);
}
