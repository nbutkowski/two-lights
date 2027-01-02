/* The last Big Dark, in the crown at the top of the Heart's climb, and the three cold things it wears: bars round its ember, a maw over the bars, a shell over all.
   Shots strike the outermost, and that is shut to them until the crew does what its stretch of the climb taught:
     the shell   it goes round to the side the shield is not on, rears, and charges. Met with a shield turned to it in time, or left to end head first in the bark, the shell is cracked for a while
     the maw     it swells, then drags the ship in and sows mines in the way. Its lips part only while the ship is held near it against the drag, and then it can be shot
     the bars    it rattles them and two guards fly out, and spits from behind them. Both guards down, the bars hang open until half of them is shot away
   Each one shot off takes its trick with it, gives the lantern a light back, and leaves the Big Dark reeling and bare for as long as it takes to burn a share of its strength, or a few seconds.
   With nothing left to wear it has only what was always its own: fans of five, wisps, and the dark to step through.
   Spent, it leaves a heart, and the heart takes two: the lantern is carried in and held there while a second hand keeps its breath off with the shield. */
import { adiff, clamp, dist, rnd } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { helmProfile } from '../content/gems.js';
import { LIGHT_MAX, SHIP_R, STATION } from '../content/tuning.js';
import { floorOf, hurtShip, limbsOf, seek, spawnEnemy } from './combat.js';
import { collide, los, solidAt } from './sea.js';
import { cue, say } from './story.js';

const OPEN = 'sing';                                  // a cold thing that can be hurt: the word the `shut` trait waits for
const REEL = 4.5;                                     // how long it reels, bare, when a cold thing is shot off
// the shell: how long before the first charge, how long it rears, how late in that it stops watching the ship, how long and how fast it charges, from how far, how long between, how long a crack lasts
// and how much of the shell one crack lets be shot away (half);
// how far clear of the shield's edge it has to be before it will rear, and how squarely it has to meet the bark for that to count as head first (1 is dead square)
const SHELL = { first: 1.6, rear: 1.05, aim: .3, charge: .75, speed: 500, from: 440, every: 2, crack: 4.2, share: 7, clear: .3, nose: .6 };
// the maw: how long it swells, drags and stays shut, how hard it drags and from how far, how near the ship has to be for it to open and how far for it to shut again, how often it sows a mine, how many at most
// and how many as it begins to swell;
// how fast a ship is going in when it is being carried and not held, how long it has to be held before the lips part, how much of the maw one drag lets be shot away (half),
// and how long a ship that is being carried in has to see a mine before it can be on it
const MAW = { first: 2, swell: 1.1, drag: 4.2, shut: 2.6, pull: 330, reach: 700, near: 300, far: 340, seed: .9, mines: 4, first2: 2, carried: 45, hold: .4, share: 7, ahead: 1.1 };
// the bars: how long it rattles them, how many guards, how long they hang open, how much of them can be shot away each time (half), how often it spits while its guards fly,
// and how long a guard can be out of the ship's sight before it is called back
const BARS = { first: 1, rattle: 1.05, guards: 2, open: 5.5, share: 7, spit: 4, lost: 2.5 };
// bare: how often it throws a fan and of how many, how many wisps it keeps, and how much it takes in a breath before it steps into the dark, and how long before it will again
const BARE = { spit: 2.1, fan: 5, wisps: 3, stung: 10, breath: 1.5, again: 5 };
const SPIT = { glow: 1, speed: 190, spread: .3, life: 4.5 };   // its mouth glows this long before it spits
// the heart: how long the lantern has to be held in it and in how small a ring; how long a breath gathers, and how long it rests between them, at first and once the heart is part full;
// how near the ship has to be for the breath to gather off its hull, how far out the motes gather, how many and how far apart, how fast they creep and then fly; how fast its breath carries
// a ship nobody steers and from how near, and from how far off it blows at a lantern at all; how fast the heart empties with the lantern out of it, and how hard a mote that gets through throws the ship back
const HEART = { hold: 3.5, ring: .6, gather: 1.15, rest: .7, quick: .3, near: 90, out: 150, motes: 5, apart: .13, creep: 6, speed: 215, wind: 55, reach: 230, far: 330, drain: 1.5, knock: 240 };

const outermost = left => left[left.length - 1];
// the guards it let out from behind the bars that are still flying
const guardsOf = (st, dark) => st.enemies.filter(z => z.guards === dark.id && z.hp > 0);

// a cold thing has been shot off: the trick it was for is gone, and the Big Dark reels
function shed(st, dark, left) {
  const D = kindOf(dark), lost = D.limbs.jobs.slice(left.length, dark.worn);
  Object.assign(dark, { worn: left.length, reel: REEL, mode: 'stun', modeT: REEL, exposed: REEL, crack: 0, tele: 0, cool: 1.4, charged: false }); lamed(dark);
  if (lost.includes('maw')) for (const z of st.enemies) if (z.type === 'mine') { z.faded = true; z.hp = 0; }
  if (st.ship.light < LIGHT_MAX) { st.ship.light++; st.ship.regen = 0; st.events.push({ e: 'regen' }); }   // some of the warmth it kept in is out: the lantern has a light back
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: dark.variant, p: 1 + D.limbs.jobs.length - left.length, x: dark.x, y: dark.y });
  if (!st.said[D.lines.first]) { say(st, D.lines.first); cue(st, [[3.5, D.lines.reply]]); }
  if (!left.length) say(st, D.lines.last);
}

// what it still wears. Whichever of them notices first that one is gone, the Big Dark or another cold thing, it reels from then
function stillWorn(st, dark) {
  const left = limbsOf(st, dark);
  if (dark.worn === undefined) { dark.worn = left.length; dark.cool = SHELL.first; }
  if (left.length < dark.worn && !dark.lurk && !dark.heart) shed(st, dark, left);
  return left;
}

// a mine in the ship's way to the maw, and never so close in front of a ship being carried in that it is on the mine before it has had a second to see it
function sow(st, dark, ship, d, ox, oy, inward) {
  const clear = Math.max(90, SHIP_R + 30 + Math.max(0, inward) * MAW.ahead);
  if (st.enemies.filter(z => z.type === 'mine').length >= MAW.mines || d - clear < dark.r + 70) return;
  for (let k = 0; k < 6; k++) {
    const out = rnd(dark.r + 70, d - clear), side = rnd(-70, 70), x = dark.x + ox * out - oy * side, y = dark.y + oy * out + ox * side;
    if (solidAt(st, x, y) || dist(x, y, dark.x, dark.y) < dark.r + 40 || dist(x, y, ship.x, ship.y) < clear) continue;
    spawnEnemy(st, 'mine', x, y); st.events.push({ e: 'seed', x, y }); return;
  }
}

function shutMaw(e, dark) {
  Object.assign(e, { mode: '', cool: MAW.shut, mouth: 0, drags: false });
  if (dark.mode === 'gape') { dark.mode = ''; dark.cool = Math.max(dark.cool, .8); }
}

// the places guards come out from behind the bars: to either side of the way to the ship, the nearest to it first
function* gaps(st, dark, ship) {
  const at = Math.atan2(ship.y - dark.y, ship.x - dark.x);
  for (let k = 0; k < 12; k++) {
    const a = at + (k % 2 ? 1 : -1) * (1.1 + Math.floor(k / 2) * .45), x = dark.x + Math.cos(a) * (dark.r + 44), y = dark.y + Math.sin(a) * (dark.r + 44);
    if (!solidAt(st, x, y)) yield { x, y };
  }
}
// two guards from behind the bars, one to either side of the way to the ship
function letOut(st, dark, ship) {
  let out = 0; for (const { x, y } of gaps(st, dark, ship)) { if (out++ >= BARS.guards) break; Object.assign(spawnEnemy(st, 'hunter', x, y), { mode: 'circle', cool: rnd(1.2, 2.2), guards: dark.id }); }
}
// a guard that has lost the ship behind the bark goes back to the bars, and comes out again where it can see it: the bars do not stay shut for a guard nobody can get at
function callBack(st, dark, ship, dt) {
  for (const g of guardsOf(st, dark)) {
    g.lostT = los(st, g.x, g.y, ship.x, ship.y) ? 0 : (g.lostT || 0) + dt; if (g.lostT < BARS.lost) continue;
    for (const at of gaps(st, dark, ship)) if (los(st, at.x, at.y, ship.x, ship.y)) { Object.assign(g, at, { vx: 0, vy: 0, mode: 'circle', cool: rnd(1.2, 2.2), lostT: 0 }); st.events.push({ e: 'blink', x: g.x, y: g.y }); break; }
  }
}

function rattle(st, e) { e.mode = 'rattle'; e.modeT = BARS.rattle; e.mouth = .2; st.events.push({ e: 'rattle', x: e.x, y: e.y }); }

// what each cold thing does while it is the outermost
const WORN = {
  // the shell looks for how a charge ended: on the shield, head first in the bark, or home
  shell(st, e, dark, { dt, ship }) {
    if (dark.mode === 'windup') { e.mouth = clamp(1 - dark.modeT / SHELL.rear, .05, 1); e.face = Math.atan2(dark.dvy, dark.dvx); } else e.mouth = 0;   // reared, the shell points the way it will go
    if (e.mode === OPEN) {
      e.modeT -= dt; if (e.modeT > 0 && e.hp > e.from - SHELL.share) return;   // one crack is worth half the shell
      e.mode = ''; if (dark.mode === 'stun' && !(dark.reel > 0)) { dark.mode = ''; dark.cool = SHELL.every; }
      return;
    }
    if (dark.mode !== 'stun' || !dark.charged) return;
    // a charge stops short on the shield, on the ship, or on the bark. Home: it hurt the ship, or is up against it. One that only clipped the bark on its way past cracks nothing
    const met = dark.exposed > 0, home = st.stats.hurt > dark.hurtWas || dist(dark.x, dark.y, ship.x, ship.y) < dark.r * .8 + SHIP_R + 12, wall = collide(st, { x: dark.x + dark.dvx * 10, y: dark.y + dark.dvy * 10 }, dark.r * .8);
    const bark = !home && !!wall && wall.nx * dark.dvx + wall.ny * dark.dvy < -SHELL.nose;   // head first: the bark is in front of its nose, not at its side
    dark.charged = false; dark.exposed = 0;
    if (!met && !bark) return;
    e.mode = OPEN; e.from = e.hp; e.modeT = dark.modeT = SHELL.crack; st.shake = Math.max(st.shake, .6); st.events.push({ e: 'crack', x: dark.x, y: dark.y });
  },
  // the maw keeps its own time: shut, swelling, dragging. Swelling, it sows mines in the ship's way; then it drags the ship to it, as far as it can see it, and sows more. Its lips part only while the ship is held near it
  // against the drag: that is when it can be shot, and one drag is worth half of it. A ship that is carried in finds it shut all the way, and is bitten
  maw(st, e, dark, { dt, ship, arc }) {
    const d = dist(dark.x, dark.y, ship.x, ship.y) || 1, ox = (ship.x - dark.x) / d, oy = (ship.y - dark.y) / d, pulls = e.mode === 'drag' || e.mode === OPEN;
    e.drags = e.mode === 'swell' || pulls; e.mawOpen = clamp((e.mawOpen || 0) + (e.mode === OPEN ? dt * 4 : -dt * 3), pulls ? .3 : 0, 1);   // `drags`: it is about to drag the ship in, or it is at it
    if (e.mode === 'swell') {
      e.modeT -= dt; e.mouth = clamp(1 - e.modeT / MAW.swell, .05, 1);   // it fattens: `mouth` is how far
      if (e.modeT <= 0) { Object.assign(e, { mode: 'drag', modeT: MAW.drag, cool: MAW.seed, mouth: 0, from: e.hp, heldT: 0 }); st.events.push({ e: 'bossmaw', x: e.x, y: e.y }); }
    } else if (pulls) {
      e.modeT -= dt; e.cool -= dt;
      const sees = los(st, dark.x, dark.y, ship.x, ship.y), inward = -(ship.vx * ox + ship.vy * oy), way = Math.atan2(-oy, -ox);
      // held: near it and in its sight, not going in, and kept there by the helm and not by bark the ship has been dragged against
      const held = d < MAW.near && sees && inward < MAW.carried && ![0, .8, -.8].some(off => solidAt(st, ship.x + Math.cos(way + off) * (SHIP_R + 8), ship.y + Math.sin(way + off) * (SHIP_R + 8)));
      e.heldT = held ? e.heldT + dt : 0;
      if (e.mode === 'drag' && e.heldT >= MAW.hold) { e.mode = OPEN; st.events.push({ e: 'gape', x: e.x, y: e.y }); } else if (e.mode === OPEN && (d > MAW.far || !sees || inward > MAW.carried * 2)) e.mode = 'drag';
      if (d < MAW.reach && sees) { ship.vx -= ox * MAW.pull * dt; ship.vy -= oy * MAW.pull * dt; }
      if (e.cool <= 0) { e.cool = MAW.seed; sow(st, dark, ship, d, ox, oy, inward); }
      const bitten = d < dark.r + SHIP_R + 4;
      if (bitten) {
        if (Math.abs(adiff(way, ship.shieldA)) < arc / 2) st.events.push({ e: 'block', x: ship.x - ox * SHIP_R, y: ship.y - oy * SHIP_R }); else hurtShip(st, -ox, -oy, 0);
        ship.vx = ox * 300; ship.vy = oy * 300;   // and spat out again
      }
      if (bitten || e.modeT <= 0 || e.hp <= e.from - MAW.share) shutMaw(e, dark);
    } else {
      e.cool -= dt;
      if (e.cool <= 0 && !dark.mode && d < MAW.reach) {
        e.mode = 'swell'; e.modeT = MAW.swell; e.mouth = .05; dark.mode = 'gape'; st.events.push({ e: 'swell', x: e.x, y: e.y, job: e.job });
        for (let k = 0; k < MAW.first2; k++) sow(st, dark, ship, d, ox, oy, 0);   // the first of its mines are down before it drags: a ship that is carried in has had the whole of the swell to see them
      }
    }
  },
  // the bars are shut while a guard flies. With none left they hang open, until half of them is shot away or the Big Dark has had enough
  bars(st, e, dark, { dt, ship }) {
    if (e.mode === 'rattle') { e.modeT -= dt; e.mouth = .2; if (e.modeT <= 0) { letOut(st, dark, ship); e.mode = 'kept'; } }
    else if (e.mode === 'kept') { callBack(st, dark, ship, dt); if (!guardsOf(st, dark).length) { e.mode = OPEN; e.modeT = BARS.open; e.from = e.hp; st.events.push({ e: 'rattle', open: 1, x: e.x, y: e.y }); } }
    else if (e.mode === OPEN) { e.modeT -= dt; if (e.modeT <= 0 || e.hp <= e.from - BARS.share) rattle(st, e); }
    else { e.cool -= dt; if (e.cool <= 0) rattle(st, e); }
  },
};
const FIRST = { shell: 0, maw: MAW.first, bars: BARS.first };

// a cold thing rides on the Big Dark. Under another it is out of reach, and so is the next one while the Big Dark reels
export function coldMind(st, e, go, near) {
  const dark = st.enemies.find(z => z.id === e.of); go.tx = go.ty = 0; if (!dark) return;
  const left = stillWorn(st, dark); e.x = dark.x; e.y = dark.y;
  if (outermost(left) !== e || dark.reel > 0) { Object.assign(e, { mode: 'hide', sink: 1, tele: 0, drags: false }); return; }
  if (e.mode === 'hide') Object.assign(e, { mode: '', sink: .5, cool: FIRST[e.job], kept: e.hp });   // it is the outermost now, and can be struck from the first
  e.sink = Math.max(dark.sink || 0, (e.sink || 0) - near.dt * 2.5);   // it closes over the Big Dark, and goes into the dark when the Big Dark does
  if (e.mode === OPEN) e.kept = e.hp; else { e.hp = Math.max(e.hp, e.kept ?? e.hp); e.burn = 0; e.barb = 0; }   // shut, nothing gets at it: not fire, not barbs, not slime
  if (e.lurk || dark.lurk || dark.heart) return;
  WORN[e.job](st, e, dark, near);
  dark.crack = e.mode === OPEN ? 1 : 0; lamed(dark);   // what tells every device that it can be hurt now
}

// it keeps to the side of the ship the shield is not on, and goes round the ship to get there, not through it
function hover(st, e, go, { ship, openSide }, out, speed) {
  const want = openSide + Math.sin(e.wob * .5) * .9, now = Math.atan2(e.y - ship.y, e.x - ship.x), off = adiff(want, now), next = Math.abs(off) > .5 ? now + Math.sign(off) * .5 : want;
  const px = ship.x + Math.cos(next) * out, py = ship.y + Math.sin(next) * out, s = seek(st, e, px, py), pd = dist(e.x, e.y, px, py);
  go.tx = s.x * Math.min(1, pd / 80); go.ty = s.y * Math.min(1, pd / 80); go.speed = speed;
}

// its mouth glows, and then it spits so many at once. A fan leads the ship. Says whether it spat
function spits(st, e, go, { dt, ship }, every, n) {
  e.cool -= dt; if (e.cool < SPIT.glow) { e.mouth = clamp(1 - e.cool / SPIT.glow, .05, 1); e.face = Math.atan2(go.uy, go.ux); }
  if (e.cool > 0 || go.d > 760) return false;
  const lead = n > 1 ? Math.min(.8, go.d / SPIT.speed * .6) : 0, base = Math.atan2(ship.y + ship.vy * lead - e.y, ship.x + ship.vx * lead - e.x);
  for (let k = 0; k < n; k++) { const a = base + (k - (n - 1) / 2) * SPIT.spread; st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * SPIT.speed, vy: Math.sin(a) * SPIT.speed, life: SPIT.life }); }
  e.cool = every; e.mouth = .3; st.events.push({ e: 'spit', x: e.x, y: e.y }); return true;
}

// can the whole of it get at the ship from there? All the way to where it would strike, its body touches no bark
function lane(st, e, x, y, ship) {
  const d = dist(x, y, ship.x, ship.y) || 1, ux = (ship.x - x) / d, uy = (ship.y - y) / d, run = Math.max(0, d - SHIP_R - e.r * .8 + 6);
  for (let t = 0; t <= run; t += 14) if (collide(st, { x: x + ux * t, y: y + uy * t }, e.r * .8 - 3)) return false;
  return !collide(st, { x: x + ux * run, y: y + uy * run }, e.r * .8 - 3);
}

// somewhere to step out of the dark on the side of the ship the shield is not on, with a clear run at the ship. Or nothing, and it comes out wherever it can
function roundTheShield(st, e, { ship, openSide, arc }) {
  const A = st.arena, q = e.r * .8, most = Math.PI - arc / 2 - SHELL.clear;
  for (const out of [230, 300, 170]) for (let k = 0; k < 9; k++) {
    const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .42; if (Math.abs(off) > most) break;
    const x = ship.x + Math.cos(openSide + off) * out, y = ship.y + Math.sin(openSide + off) * out;
    if (A && st.arenaClosed && dist(x, y, A.x, A.y) > A.r - e.r) continue;
    if ([[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].some(([p, r]) => solidAt(st, x + p, y + r)) || !lane(st, e, x, y, ship)) continue;
    return [x, y];
  }
  return null;
}

// in its shell it gets round to the side of the ship the shield is not on, rears, and charges at where the ship was a moment before it went
function charges(st, e, go, near) {
  const { dt, ship } = near;
  if (e.mode === 'windup') {
    go.tx = go.ty = 0; go.lock = true; e.vx = e.vy = 0; e.modeT -= dt;   // reared, it stands where it is: the run it chose is the run it takes
    if (e.modeT > SHELL.aim || e.dvx === undefined) { const lx = ship.x + ship.vx * .2 - e.x, ly = ship.y + ship.vy * .2 - e.y, lm = Math.hypot(lx, ly) || 1; e.dvx = lx / lm; e.dvy = ly / lm; }
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = SHELL.charge; e.charged = true; e.hurtWas = st.stats.hurt; st.events.push({ e: 'lunge', x: e.x, y: e.y }); }
  } else if (e.mode === 'charge') {
    go.tx = e.dvx; go.ty = e.dvy; go.speed = SHELL.speed; go.lock = true; e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = ''; e.cool = SHELL.every; e.charged = false; }
  } else {
    if (e.round) { go.tx = go.ty = 0; go.lock = true; e.vx = e.vy = 0; } else hover(st, e, go, near, 300, 110);   // out of the dark where it has a clear run, it stays there
    e.cool -= dt;
    if (e.cool > 0 || go.d > SHELL.from || !los(st, e.x, e.y, ship.x, ship.y)) { if (e.cool <= 0) e.round = false; return; }
    // it will not rear at the shield. With the shield turned its way it goes round through the dark, and rears where it comes out, wherever the shield is by then:
    // so a shield left where it was meets nothing, and a hand at the shield has the second it rears for to turn it
    // Nor with bark in its way: a ship that keeps still is never spared by a stump it did not put there
    const clear = Math.abs(adiff(Math.atan2(e.y - ship.y, e.x - ship.x), ship.shieldA)) > near.arc / 2 + SHELL.clear && lane(st, e, e.x, e.y, ship);
    if (clear || e.round) { Object.assign(e, { mode: 'windup', modeT: SHELL.rear, dvx: go.ux, dvy: go.uy, round: false }); st.events.push({ e: 'rear', x: e.x, y: e.y }); }
    else { const spot = roundTheShield(st, e, near); if (spot) Object.assign(e, { mode: 'blink', modeT: 1, blinked: false, round: true, spot }); else e.cool = 1; }   // no way round to a ship backed into the bark with its shield out: it waits for it
  }
}

// with nothing on, it throws fans and sends wisps; stung hard, it steps into the dark and out of it somewhere else
function bare(st, e, go, near) {
  hover(st, e, go, near, 230, 85);
  if (spits(st, e, go, near, BARE.spit, BARE.fan) && st.enemies.filter(z => z.type === 'wisp').length < BARE.wisps) spawnEnemy(st, 'wisp', e.x - go.ux * (e.r + 30), e.y - go.uy * (e.r + 30));
  e.dartC = Math.max(0, (e.dartC || 0) - near.dt); e.hpT = (e.hpT || 0) + near.dt; if (e.hpMark === undefined || e.hpT > BARE.breath) { e.hpT = 0; e.hpMark = e.hp; }
  if (e.hpMark - e.hp > BARE.stung && e.dartC <= 0) Object.assign(e, { mode: 'blink', modeT: 1, blinked: false, dartC: BARE.again, hpMark: e.hp, mouth: 0, cool: Math.max(e.cool, SPIT.glow) });
}

// the roots that hold the ship in the ring hold it in too: it does not leave the crown by its neck
function keepIn(st, e) {
  const A = st.arena; if (!A || !st.arenaClosed) return;
  const lim = A.r - e.r, d = dist(e.x, e.y, A.x, A.y); if (d <= lim) return;
  const nx = (e.x - A.x) / d, ny = (e.y - A.y) / d, out = e.vx * nx + e.vy * ny;
  e.x = A.x + nx * lim; e.y = A.y + ny * lim; if (out > 0) { e.vx -= out * nx; e.vy -= out * ny; }
}

/* Its breath. Motes gather on one side for a second, and then blow at the lantern together. From far off they come from the heart. Once the lantern is in the heart, or close to it,
   they gather off the side of the ship the shield is not on, and keep to that side of the hull however the ship turns: a shield left where it was stops none of them,
   and only a hand that turns it to them while they gather takes them all. Says whether a mote got through to the lantern */
function breathes(st, e, { dt, ship, arc }) {
  const d = dist(e.x, e.y, ship.x, ship.y) || 1; let through = false;
  // the lantern has come into the heart under a breath blown at it from afar: that breath is spent, and the next gathers off the hull at once. Otherwise one alone could slip in behind it and fill the heart before the next
  if (e.gust && !e.gust.hull && d < HEART.near) { for (const b of e.gust.motes) if (st.blobs.includes(b)) st.blobs.splice(st.blobs.indexOf(b), 1); e.gust = null; e.cool = 0; }
  const g = e.gust;
  if (!g) {
    if (d < HEART.near) e.cool = Math.min(e.cool, HEART.rest);   // with the lantern in it, it never rests for long: however the ship came in, the breath is on it before the heart is full
    e.cool -= dt; if (e.cool > 0 || d > HEART.far) return false;   // a lantern that keeps away is left alone
    const hull = d < HEART.near, from = hull ? ship : e, a = hull ? ship.shieldA + Math.PI + rnd(-.7, .7) : Math.atan2(ship.y - e.y, ship.x - e.x) + rnd(-.5, .5), motes = [];
    for (let k = 0; k < HEART.motes; k++) {
      const b = a + (k - (HEART.motes - 1) / 2) * HEART.apart, x = from.x + Math.cos(b) * HEART.out, y = from.y + Math.sin(b) * HEART.out, to = Math.atan2(ship.y - y, ship.x - x);
      motes.push({ id: st.nextId++, x, y, vx: Math.cos(to) * HEART.creep, vy: Math.sin(to) * HEART.creep, life: HEART.gather + 4, off: b - ship.a }); st.blobs.push(motes[k]);
    }
    e.gust = { t: HEART.gather, out: HEART.out, hull, motes, bow: ship.a, shield: ship.shieldA, slip: 0 }; st.events.push({ e: 'gather', x: e.x, y: e.y });
    return false;
  }
  const was = g.t; g.t -= dt;
  if (was > 0 && g.t <= 0) { st.events.push({ e: 'spit', x: e.x, y: e.y }); if (!g.hull) for (const b of g.motes) { const to = Math.atan2(ship.y - b.y, ship.x - b.x); b.vx = Math.cos(to) * HEART.speed; b.vy = Math.sin(to) * HEART.speed; } }
  // a mote that is gone after it blew ended on the shield, or on the lantern
  for (const b of g.motes.filter(m => !st.blobs.includes(m))) {
    g.motes.splice(g.motes.indexOf(b), 1);
    if (g.t <= 0 && dist(b.x, b.y, ship.x, ship.y) < SHIP_R + 40 && Math.abs(adiff(Math.atan2(b.y - ship.y, b.x - ship.x), ship.shieldA)) > arc / 2) through = true;
  }
  if (g.hull) {
    // off the hull: each keeps its own place round the ship, and comes in along it. They ride round with the bow only as a shield nobody is turning does:
    // a bow that swings does not bring that shield to them, and does not carry them away from a shield a hand is turning
    const swung = adiff(ship.a, g.bow), turned = adiff(ship.shieldA, g.shield); if (Math.abs(swung - turned) > 1e-6) g.slip += swung; g.bow = ship.a; g.shield = ship.shieldA;
    const speed = g.t > 0 ? HEART.creep : HEART.speed; g.out -= speed * dt;
    for (const b of g.motes) { const a = ship.a + b.off - g.slip; Object.assign(b, { x: ship.x + Math.cos(a) * g.out, y: ship.y + Math.sin(a) * g.out, vx: -Math.cos(a) * speed, vy: -Math.sin(a) * speed }); }
    if (d > HEART.reach) { for (const b of g.motes) st.blobs.splice(st.blobs.indexOf(b), 1); g.motes.length = 0; }   // the ship is gone from the heart: its breath does not follow
  }
  if (!g.motes.length) { e.gust = null; e.cool = e.heartT > 1.5 ? HEART.quick : HEART.rest; }
  // and the breath pushes the ship out from the heart, as hard whatever helm it has, so a ship nobody steers does not stay
  if (d < HEART.reach) {
    const push = HEART.wind * helmProfile(st.gems[STATION.HELM]).drag * dt + (through ? HEART.knock : 0), ux = d > 4 ? (ship.x - e.x) / d : Math.cos(ship.shieldA), uy = d > 4 ? (ship.y - e.y) / d : Math.sin(ship.shieldA);
    ship.vx += ux * push; ship.vy += uy * push;
  }
  return through;
}

/* The heart that is left when its strength is gone. It comes to rest in the middle of the crown, and has nothing left but its breath.
   The lantern has to be carried into it and held there while the heart fills, and that takes two: one to fly it in against the breath, one to keep the breath off it with the shield.
   A mote that gets through costs a light, throws the ship back, and the heart has to be filled again from the start */
export function heartMind(st, e, go, near) {
  const { dt, ship } = near, A = st.arena;
  go.tx = go.ty = 0; go.lock = true; e.vx = e.vy = 0; e.roar = Math.max(0, e.roar - dt); e.mouth = .35 + .25 * Math.sin(st.time * 4); e.tele = 0; e.bare = false;
  st.queue.length = 0; st.ambientT = Math.max(st.ambientT, 30);   // nothing comes out of the dark while the heart is open, not even the wisps that wander every sea
  if (A && st.arenaClosed) { const k = Math.min(1, dt * 4); e.x += (A.x - e.x) * k; e.y += (A.y - e.y) * k; }   // where there is water all round it
  const through = breathes(st, e, near), inside = dist(e.x, e.y, ship.x, ship.y) < e.r * HEART.ring;
  e.heartT = through ? 0 : inside ? e.heartT + dt : Math.max(0, e.heartT - dt * HEART.drain);
  if (e.heartT >= HEART.hold) { e.hp = 0; e.faded = true; st.blobs.length = 0; st.events.push({ e: 'heart', x: e.x, y: e.y }); }   // it does not burst: it is lit
}

// it has no bite while it lies stunned and open, cracked or reeling: it and the ship only push apart. Said wherever that changes, since its own mind is not asked while it is dazed
function lamed(dark) { dark.mild = dark.mode === 'stun' && (dark.reel > 0 || dark.crack > 0); }

// stunned or reeling it lies where it fell: it goes nowhere, and what throws it back (the shield it struck, the shots that strike it) does not carry it far
function lies(e, go, dt) { const slow = Math.pow(1e-6, dt); go.tx = go.ty = 0; e.vx *= slow; e.vy *= slow; }

export function lastDarkMind(st, e, go, near) {
  const { dt, ship } = near, left = stillWorn(st, e), worn = outermost(left), floor = floorOf(st, e);
  e.exposed = Math.max(0, e.exposed - dt); e.tele = 0; e.hp = Math.max(e.hp, floor);   // a share it is not yet free to lose is not lost, whatever burns it
  e.bare = !worn || e.reel > 0;   // nothing is on it just now: for whoever has to choose what to shoot at
  lamed(e);
  if (e.reel > 0) {
    // reeling from the loss of a cold thing: bare until the share that thing kept is burnt, or it has its breath back
    lies(e, go, dt); e.reel = e.hp <= floor ? 0 : Math.max(0, e.reel - dt);
    if (!e.reel) Object.assign(e, { mode: '', exposed: 0, cool: 1.2 });
  }
  else if (e.mode === 'stun') { lies(e, go, dt); e.modeT -= dt; if (e.modeT <= 0) Object.assign(e, { mode: '', cool: Math.max(e.cool, SHELL.every * .6), charged: false }); }
  else if (e.mode === 'gape') { go.tx = go.ty = 0; go.lock = true; if (!worn || worn.job !== 'maw' || !worn.mode) e.mode = ''; }
  else if (!worn) bare(st, e, go, near);
  else if (worn.job === 'shell') charges(st, e, go, near);
  else if (worn.job === 'maw') { const s = seek(st, e, ship.x, ship.y), far = go.d > 340 ? 1 : 0; go.tx = s.x * far; go.ty = s.y * far; go.speed = 60; }   // it has no need to come close
  else if (worn.mode === OPEN) { hover(st, e, go, near, 300, 45); e.cool = Math.max(e.cool, SPIT.glow + .4); }   // its guards are down: it backs away, slowly and not far, and has no breath to spit
  else { hover(st, e, go, near, 270, 55); spits(st, e, go, near, BARS.spit, 1); }
  keepIn(st, e);
}
