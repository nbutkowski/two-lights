/* The Siren Mother, rooted by the nest in her choir in Undertow, and the three trumpets she sings through.
   While a trumpet stands her maw is shut and nothing gets through it, and nothing gets through a trumpet until it sings. Three sing in turn, each
   after a swell: one drags the ship to her, one sows mines in the ship's way, one spits. A voice reaches only what it can see: rock between
   a trumpet and the ship breaks its song. Shoot one off and its song is gone for good, with whatever it had put in the water; she reels, maw open,
   until she has her breath back; the others draw breath with her and are whole again; and its stump is left standing.
   Two sing together, and the water of the eye begins to stir. With one left the eye turns in earnest and she calls her brood. With none she has
   nothing to sing with. Her stumps hum then, and shots light one as they light a beacon, for a while: with all three alight at once she has to
   draw breath and scream. Her scream goes out from her as a ring, the choir throws it back, and it goes out again: it hurts a ship it
   passes, and met on the shield it is thrown back at her. Her throat is bare until the scream is spent, and that is the only time she can be finished. Her strength gone, she goes under slowly, and everything of hers goes with her. */
import { adiff, clamp, dist, rnd } from '../../engine/math.js';
import { gTier, lightOf, upTo } from '../content/gems.js';
import { ETYPES, kindOf } from '../content/shadows.js';
import { CUR_SPEED, HOLD_MAX, SHIELD_R, SHIP_MAX, SHIP_R, SHIP_RESP, STATION } from '../content/tuning.js';
import { floorOf, hurtShip, limbsOf, spawnEnemy } from './combat.js';
import { los, solidAt } from './sea.js';
import { say } from './story.js';

const SWELL = 1.1, REEL = 5.5, DRAG = 390;           // how long a trumpet warns before it sings, how long a fallen one leaves her open, and how hard the one that pulls drags the ship
const SONG = { pull: 3, seed: 2.4, spit: 2.4 };      // how long each sings
const EVERY = { 3: 5.3, 2: 6.4, 1: 5.3 };            // from the start of one song to the start of the next, by how many trumpets are left. Two sing together, so they rest longer
const STIR = { 2: .45, 1: 1, 0: 1 }, UP_TO = 4;      // how hard the eye turns by how many trumpets are left, as a share of its full speed, and how long it takes to get there
const SOWS = { most: 6, ahead: 1.15, least: 260, lasts: 10 };   // mines: at most so many; each is sown where the ship will be in so many seconds, and no nearer than this; and how long one lasts
const SPIT = { every: .8, speed: 230, life: 3.6 };   // the trumpet that spits: how often, how fast and how far
export const CRY = { burns: 18, gasp: 1.1, first: .3, speed: 260, wall: 560, rings: 2, knock: 260, thrown: 12, rung: .35 };   // her last stand: how long a stump stays alight; her breath before a scream; then so many rings, each out from her to the wall of the choir and back; what a ring thrown back at her takes from her; and how long after its echo a ship the ring struck is still safe
const HIDDEN = 5, BROOD = 3, FAR = 560;              // a ship out of her sight, or so far off, for so long is sent for, while fewer than so many hunters are about
const FALL = { burst: .12, stills: 1.2 };            // as she goes under: what is hers bursts one thing at a time, and the eye comes to rest

const mother = enemies => enemies.find(e => e.type === 'boss' && kindOf(e).turns && !e.lurk);
const stumpsOf = (st, e) => st.enemies.filter(z => z.of === e.id && ETYPES[z.type].lit);
const hears = (st, from, ship) => los(st, from.x, from.y, ship.x, ship.y);   // a voice reaches only what it can see
/* how hard the water of the eye turns, 0 to 1: it stirs when two trumpets are left, and turns in earnest from then on. Not while she sleeps, and not
   once she is going under. Takes the rules' shadows or a view's, so the picture can ask too */
export function eyeTurn(enemies) {
  const m = mother(enemies); if (!m || m.mode === 'fall') return 0;
  return STIR[enemies.filter(e => e.type === kindOf(m).limbs.type).length] || 0;
}
export const eyeTurns = enemies => eyeTurn(enemies) > 0;

/* Where the ring of her scream is, so far into it (0 to 1): how far out from her, and whether it is on its way back. Null before the first has left
   her and between one and the next. For the rules and the picture alike */
const OUT = r => (CRY.wall - r) / CRY.speed;
export const screamLasts = r => CRY.first + CRY.rings * 2 * OUT(r);
export function screamRing(u, r) {
  const out = OUT(r), t = u * screamLasts(r) - CRY.first; if (t < 0 || t >= CRY.rings * 2 * out) return null;
  const into = t % (2 * out); return into < out ? { r: r + into * CRY.speed, back: false } : { r: CRY.wall - (into - out) * CRY.speed, back: true };
}

// what her water does to the ship: a singing trumpet drags it to her, and the turning eye carries it round her. The trumpet drags only a ship it can
// see, and the eye carries only a ship she can: behind a pillar the song is broken and the water is still. Gives how it is carried
export function sirenWater(st, dt) {
  const m = mother(st.enemies), { ship } = st, none = [0, 0]; if (!m || m.hp <= 0) return none;
  const D = kindOf(m), d = dist(m.x, m.y, ship.x, ship.y); if (d < 1) return none;
  const ox = (ship.x - m.x) / d, oy = (ship.y - m.y) / d, horn = d < D.maw.reach && limbsOf(st, m).find(t => t.job === 'pull' && t.mode === 'sing');
  if (horn && hears(st, horn, ship)) { ship.vx -= ox * DRAG * dt; ship.vy -= oy * DRAG * dt; }
  if (!m.turn || !hears(st, m, ship)) return none;
  const carry = [-oy * D.turns * m.turn, ox * D.turns * m.turn]; ship.x += carry[0] * dt; ship.y += carry[1] * dt; return carry;
}

// the turning eye at each place, as a share of a stream's speed. Null while the eye is still
function eyeAt(st) {
  const m = mother(st.enemies); if (!m || !m.turn) return null;
  const k = kindOf(m).turns * m.turn / CUR_SPEED, { reach } = kindOf(m).maw;
  return (x, y) => { const d = dist(m.x, m.y, x, y); return d > 1 && d < reach ? [-(y - m.y) / d * k, (x - m.x) / d * k] : null; };
}

/* Her water as a helm has to reckon with it: a current at each place, as a share of a stream's speed. The turning eye, and, while the trumpet that
   pulls is singing, a stream to her as strong as a helm has to steer to stand still in its drag. Null while her water is still */
export function eyeFlow(st) {
  const m = mother(st.enemies); if (!m) return null;
  const eye = eyeAt(st), horn = limbsOf(st, m).find(t => t.job === 'pull' && t.mode === 'sing'), k = DRAG / (SHIP_MAX * SHIP_RESP) * SHIP_MAX / CUR_SPEED, { reach } = kindOf(m).maw; if (!eye && !horn) return null;
  return (x, y) => {
    const d = dist(m.x, m.y, x, y), c = eye && eye(x, y), dragged = horn && d > 1 && d < reach && los(st, horn.x, horn.y, x, y); if (!c && !dragged) return null;
    return [(c ? c[0] : 0) + (dragged ? (m.x - x) / d * k : 0), (c ? c[1] : 0) + (dragged ? (m.y - y) / d * k : 0)];
  };
}

// says whether the mine was sown
function sow(st, m, x, y) {
  const A = st.arena;
  if (st.enemies.filter(z => z.sownBy === m.id).length >= SOWS.most || solidAt(st, x, y) || (A && dist(x, y, A.x, A.y) > A.r - 40) || dist(x, y, m.x, m.y) < m.r + 30) return false;
  Object.assign(spawnEnemy(st, 'mine', x, y), { sownBy: m.id, sown: SOWS.lasts }); st.events.push({ e: 'seed', x, y }); return true;
}

// a mine in the ship's way: where it will be in a little over a second as it is going and as the eye is carrying it, or anywhere round a ship that is
// going nowhere. Never nearer than a ship at full speed needs a second to cover. Where the rock is in the way, a little to one side
function mineAhead(st, m, ship) {
  const flow = eyeAt(st), c = flow && hears(st, m, ship) && flow(ship.x, ship.y), vx = ship.vx + (c ? c[0] * CUR_SPEED : 0), vy = ship.vy + (c ? c[1] * CUR_SPEED : 0), going = Math.hypot(vx, vy);
  const a = going > 40 ? Math.atan2(vy, vx) + rnd(-.25, .25) : rnd(0, Math.PI * 2), far = Math.max(SOWS.least, going * SOWS.ahead);
  for (const off of [0, .5, -.5, 1, -1]) if (sow(st, m, ship.x + Math.cos(a + off) * far, ship.y + Math.sin(a + off) * far)) return;
}

// a mine does not last, and none outlasts the trumpet that sowed it
function tendMines(st, e, left, dt) {
  const sows = left.some(t => t.job === 'seed');
  for (const z of st.enemies) if (z.sownBy === e.id && z.hp > 0) { z.sown -= dt; if (z.sown <= 0 || !sows) z.hp = 0; }
}

function spitAt(st, from, ship) {
  const a = Math.atan2(ship.y - from.y, ship.x - from.x) + rnd(-.08, .08);
  st.blobs.push({ id: st.nextId++, x: from.x + Math.cos(a) * from.r, y: from.y + Math.sin(a) * from.r, vx: Math.cos(a) * SPIT.speed, vy: Math.sin(a) * SPIT.speed, life: SPIT.life });
  st.events.push({ e: 'spit', x: from.x, y: from.y });
}

// how far a trumpet has swollen is told by its own mouth, and by nothing else
export function trumpetMind(st, e, go, { dt, ship }) {
  go.tx = go.ty = 0; if (e.lurk) return;
  if (e.mode === 'swell') { e.modeT -= dt; e.mouth = clamp(1 - e.modeT / SWELL, .05, 1); if (e.modeT <= 0) { e.mode = 'sing'; e.modeT = SONG[e.job]; e.cool = 0; st.events.push({ e: 'sing', x: e.x, y: e.y, job: e.job }); } }
  else if (e.mode === 'sing') {
    e.modeT -= dt; e.cool -= dt; e.mouth = 1;
    if (e.cool <= 0 && e.job !== 'pull') { e.cool = SPIT.every; const m = st.enemies.find(z => z.id === e.of); if (e.job === 'spit') spitAt(st, e, ship); else if (m) mineAhead(st, m, ship); }
    if (e.modeT <= 0) { e.mode = ''; e.mouth = 0; }
  }
}

/* What is left when one of hers is shot through. A trumpet leaves its stump, where it stood and with its job. A stump that hums is lit. And she
   herself does not burst: she begins to go under. Says whether the shadow stays in the sea */
export function sirenKeeps(st, e) {
  const T = ETYPES[e.type], of = st.enemies.find(z => z.id === e.of);
  if (T.leaves && of && !of.fell) {
    st.events.push({ e: 'pop', x: e.x, y: e.y, big: true }); st.stats.kills++;
    Object.assign(e, { type: T.leaves, hp: ETYPES[T.leaves].hp, r: ETYPES[T.leaves].r, mode: '', tele: 0, mouth: 0, modeT: 0, flash: 0, burn: 0, barb: 0, stuck: 0 }); return true;
  }
  if (T.lit && of && of.fell) { st.events.push({ e: 'pop', x: e.x, y: e.y, big: true }); e.faded = true; return false; }   // it withers with her, and is not counted twice
  if (T.lit && of && !of.fell) { e.hp = T.hp; if (e.mode === 'sing') { e.mode = 'lit'; st.events.push({ e: 'lit', x: e.x, y: e.y, job: e.job }); } return true; }
  if (e.type !== 'boss' || !kindOf(e).falls || e.fell === 'under') return false;
  if (!e.fell) fall(st, e);
  e.hp = 1; return true;
}

// her strength is gone: she wails, her scream dies in the air, the gem she kept comes aboard, and she starts to go under
function fall(st, e) {
  const kinds = st.lv.gemKinds;
  Object.assign(e, { fell: 'falling', mode: 'fall', modeT: kindOf(e).falls, cool: 0, reel: 0, gasp: 0, cry: -1, mouth: 0, tele: 0, exposed: 0 });
  st.blobs.length = 0; st.queue.length = 0; st.ambientT = Math.max(st.ambientT, 30); st.shake = 1;
  st.events.push({ e: 'motherfall', x: e.x, y: e.y });
  if (st.hold.length < HOLD_MAX) { const k = kinds[Math.floor(Math.random() * kinds.length)]; st.hold.push(k); e.gave = true; st.events.push({ e: 'gem', k, x: e.x, y: e.y }); }
}

// she goes under: the eye comes to rest, what is hers bursts one thing after another, nearest her first, and then she is gone
function goUnder(st, e, { dt }) {
  const lasts = kindOf(e).falls;
  e.modeT -= dt; e.cool -= dt; e.sink = clamp(1 - e.modeT / lasts, 0, 1); e.mawOpen = Math.min(.45, (e.mawOpen || 0) + dt); e.turn = Math.max(0, (e.turn || 0) - dt / FALL.stills);
  if (e.cool <= 0) { const hers = st.enemies.filter(z => z !== e && z.hp > 0).sort((a, b) => dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y))[0]; if (hers) { hers.hp = 0; e.cool = FALL.burst; } }
  if (e.modeT <= 0) { e.fell = 'under'; e.hp = 0; }
}

// the next trumpet in the round that is not already at it
function nextToSing(e, left) {
  const { jobs } = kindOf(e).limbs;
  for (let k = 0; k < jobs.length; k++) { const i = (e.next + k) % jobs.length, t = left.find(z => z.job === jobs[i] && !z.mode); if (t) { e.next = i + 1; return t; } }
  return null;
}

// one trumpet swells, then sings; when only two are left, both at once
function conduct(st, e, go, left, dt) {
  e.mode = 'closed'; e.mawOpen = Math.max(0, (e.mawOpen || 0) - dt * 2); e.songT -= dt;
  if (e.songT > 0 || go.d > 900) return;
  const choir = left.length === 2 ? left.filter(t => !t.mode) : [nextToSing(e, left)].filter(Boolean); if (!choir.length) return;
  for (const t of choir) { t.mode = 'swell'; t.modeT = SWELL; t.mouth = .05; st.events.push({ e: 'swell', x: t.x, y: t.y, job: t.job }); }
  e.songT = EVERY[left.length];
}

/* A trumpet has fallen. Its song is gone for good, and what it had put in the water with it: the spit in the air now, the mines in a moment. She
   screams, her maw hangs open, and the trumpets she has left fall silent and draw breath: what was taken from them is given back */
function reel(st, e, left) {
  const D = kindOf(e), gone = D.limbs.jobs.filter(job => !e.lost.includes(job) && !left.some(t => t.job === job));
  e.lost.push(...gone); e.voices = left.length; e.reel = REEL; e.mode = 'open'; e.songT = REEL + .8; e.cool = 0; e.gasp = 0; e.mouth = 0;
  left.forEach(t => { t.mode = ''; t.mouth = 0; t.hp = ETYPES[t.type].hp; });
  if (gone.includes('spit')) { for (const b of st.blobs) st.events.push({ e: 'fizz', x: b.x, y: b.y }); st.blobs.length = 0; }
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left.length, x: e.x, y: e.y }); st.events.push({ e: 'bossmaw', x: e.x, y: e.y });
  say(st, D.lines[gone[0]]); if (!left.length) say(st, D.lines.last);
}

/* No trumpet left, and nothing of theirs: she does not drag, sow or spit. Her maw is shut. Her stumps hum, and a stump that hums can be lit; one that
   is lit burns down and hums again, and what light a humming one has been given leaks away as slowly. With every stump alight at once she draws
   breath, where the crew can see it, and screams */
function lastStand(st, e, near) {
  const stumps = stumpsOf(st, e), { dt } = near;
  if (e.cry >= 0) { scream(st, e, near, stumps); return; }
  if (e.gasp > 0) {
    e.gasp -= dt; e.mouth = clamp(1 - e.gasp / CRY.gasp, .05, 1); e.mawOpen = .45 * e.mouth;
    if (e.gasp <= 0) { e.mode = 'open'; e.cry = 0; e.had = e.hp; e.mouth = .01; st.shake = Math.max(st.shake, .6); st.events.push({ e: 'bossmaw', x: e.x, y: e.y }); }
    return;
  }
  e.mode = 'closed'; e.mawOpen = Math.max(0, (e.mawOpen || 0) - dt * 2);
  for (const s of stumps) {
    const full = ETYPES[s.type].hp;
    if (!s.mode) s.mode = 'sing';
    else if (s.mode === 'sing') s.hp = Math.min(full, s.hp + full * dt / CRY.burns);
    else { s.hp -= full * dt / CRY.burns; if (s.hp <= .01) { s.mode = 'sing'; s.hp = full; st.events.push({ e: 'dim', x: s.x, y: s.y, job: s.job }); } }
  }
  if (stumps.length && stumps.every(s => s.mode === 'lit')) { e.gasp = CRY.gasp; e.mouth = .05; for (const s of stumps) s.hp = ETYPES[s.type].hp; st.events.push({ e: 'gasp', x: e.x, y: e.y }); }
}

/* Her scream: her maw is open and her throat is as soft as when she reels, for as long as it lasts. It goes out from her as a ring, the wall of the
   choir throws it back, and it goes out again. The ring hurts a ship it passes and throws it the way the ring is going, unless the shield is
   turned to meet it: to her as it goes out, away from her as it comes back. Met on the shield, it is thrown back at her and takes a share of
   her strength. A ring that has struck the ship is spent on it: nothing hurts that ship until the echo of that ring has gone by. It does not
   reach a ship she cannot see. Spent, she shuts, and the stumps go dark */
function scream(st, e, { dt, ship, arc }, stumps) {
  const lasts = screamLasts(e.r), d = dist(e.x, e.y, ship.x, ship.y), was = screamRing(e.cry / lasts, e.r);
  if (e.hp < e.had) e.hp -= (e.had - e.hp) * (kindOf(e).maw.soft - 1);   // what the lights took since she last looked, taken again
  e.cry += dt; e.mawOpen = Math.min(1, (e.mawOpen || 0) + dt * 2.5); e.mouth = clamp(e.cry / lasts, .01, 1);
  const ring = screamRing(e.cry / lasts, e.r);
  if (ring && !ring.back && (!was || was.back)) st.events.push({ e: 'cry', x: e.x, y: e.y });
  if (was && ring && was.back === ring.back && (was.r - d) * (ring.r - d) <= 0 && d > 1 && hears(st, e, ship)) {
    // where it comes from, as the ship has it
    const from = Math.atan2(e.y - ship.y, e.x - ship.x) + (ring.back ? Math.PI : 0), ux = Math.cos(from), uy = Math.sin(from);
    if (Math.abs(adiff(from, ship.shieldA)) < arc / 2) { e.hp -= CRY.thrown; e.flash = .14; st.events.push({ e: 'block', x: ship.x + ux * SHIELD_R, y: ship.y + uy * SHIELD_R }); st.events.push({ e: 'thrown', x: e.x, y: e.y }); }
    else { const had = ship.light; hurtShip(st, ux, uy, CRY.knock); if (ship.light < had && !ring.back) ship.inv = Math.max(ship.inv, 2 * (CRY.wall - d) / CRY.speed + CRY.rung); }
  }
  e.had = e.hp;
  if (e.cry < lasts) return;
  e.cry = -1; e.mouth = 0; e.mode = 'closed'; for (const s of stumps) { s.mode = 'sing'; s.hp = ETYPES[s.type].hp; } st.events.push({ e: 'hush', x: e.x, y: e.y });
}

/* Which way the shield has to face to meet the ring of her scream: to her until the ring has gone by on its way out, then away from her until its
   echo has gone by. Null while she is not screaming, and for a ship she cannot see. For a hand at the shield that is not a person's */
export function meetsRing(st, e) {
  const { ship } = st; if (!(e.cry >= 0) || !hears(st, e, ship)) return null;
  const ring = screamRing(e.cry / screamLasts(e.r), e.r), d = dist(e.x, e.y, ship.x, ship.y), toHer = Math.atan2(e.y - ship.y, e.x - ship.x);
  return ring && ring.r > d + (ring.back ? -6 : 6) ? toHer + Math.PI : toHer;
}

// a ship in her mouth is bitten, and pushed back out of it whether it felt the bite or not
function bite(st, e, go, { dt, ship }) {
  if (go.d > e.r + SHIP_R * .5) return;
  hurtShip(st, -go.ux, -go.uy, 320); ship.vx += go.ux * 900 * dt; ship.vy += go.uy * 900 * dt;
}

// her brood: hunters come up beside her, on the side the ship is on, while fewer than so many are about
function callBrood(st, e, go) {
  const about = st.enemies.filter(z => z.type === 'hunter').length, to = Math.atan2(go.uy, go.ux);
  for (let k = 0; k < 2 && about + k < BROOD; k++) { const a = to + (k ? .6 : -.6); Object.assign(spawnEnemy(st, 'hunter', e.x + Math.cos(a) * (e.r + 40), e.y + Math.sin(a) * (e.r + 40)), { mode: 'circle', cool: rnd(1.5, 3), calledBy: e.id }); }
  st.events.push({ e: 'brood', x: e.x, y: e.y });
}

// her brood comes to her voice, and goes with the last of it: the last stand is hers alone
function broodGoes(st) {
  for (const z of st.enemies) if (z.calledBy !== undefined && z.hp > 0) { z.hp = 0; z.faded = true; st.events.push({ e: 'pop', x: z.x, y: z.y }); }   // faded: nobody shot it, so nobody is counted as having shot it
}

// a ship that hides from her is sent for
function sendFor(st, e, go, { dt, ship }) {
  e.farT = go.d > FAR || !hears(st, e, ship) ? (e.farT || 0) + dt : 0;
  if (e.farT < HIDDEN) return;
  e.farT = 0; callBrood(st, e, go);
}

// how far a light throws, by the gem in it, and the shorter throw of the ship's two lights
const throwOf = g => { const { speed, life } = lightOf(g ? g.k : ''); return speed * upTo(life, gTier(g)); };
const shortest = st => Math.min(throwOf(st.gems[STATION.FRONT_LIGHT]), throwOf(st.gems[STATION.BACK_LIGHT]));

/* Where a helm would take the ship, for the copilot: in sight of what it means to shoot, near enough for either of its lights, out of her mouth and off
   her mines. That is her maw while it is open or she draws breath to scream; or else one trumpet, where it waits for that one to sing and does
   not chase the song round her: the nearest when it chose, but the one that pulls last, because a helm that is steering out of its drag has
   its back to what it came to shoot; or else a stump that hums, the nearest when it chose. It keeps to what it
   chose, and to the place it chose, for as long as they will do: a helm that thinks again at every mine goes nowhere.
   sitting: the helm that asks sits where it is put and does not step out of the way of spit, as the copilot does. It takes the trumpet that
   spits first, wherever the ship is: what it cannot stand is the horn's drag with spit in it */
export function byHerSide(st, e, sitting) {
  const { ship } = st, off = p => dist(p.x, p.y, ship.x, ship.y), nearest = all => all.sort((p, q) => off(p) - off(q))[0];
  const kept = all => all.find(z => z.id === e.camp);
  const left = limbsOf(st, e), hum = stumpsOf(st, e).filter(s => s.mode === 'sing'), at = e.mode === 'open' || e.gasp > 0 ? e : kept(left) || (sitting && left.find(t => t.job === 'spit')) || nearest(left.filter(t => t.job !== 'pull')) || left[0] || kept(hum) || nearest(hum) || e;
  const R = Math.min(at === e ? 340 : 300, shortest(st) + at.r - 45), clearOfHer = at === e ? 0 : 250;   // no further off than the shorter of its lights throws
  // her own body stops a shot: not a place from which she stands in the way
  const inTheWay = (x, y) => { if (at === e) return false; const u = clamp(((e.x - x) * (at.x - x) + (e.y - y) * (at.y - y)) / (R * R), 0, 1); return dist(x + (at.x - x) * u, y + (at.y - y) * u, e.x, e.y) < e.r + 24; };
  const fits = (x, y, clear) => !(dist(x, y, e.x, e.y) < clearOfHer || [[0, 0], [50, 0], [-50, 0], [0, 50], [0, -50]].some(([p, q]) => solidAt(st, x + p, y + q)) || !los(st, x, y, at.x, at.y) || inTheWay(x, y) || st.enemies.some(z => z.type === 'mine' && dist(x, y, z.x, z.y) < clear));
  const was = e.stand; e.camp = at.id;
  if (was && was.by === at.id && Math.abs(dist(was.x, was.y, at.x, at.y) - R) < 1 && fits(was.x, was.y, 80)) return { x: was.x, y: was.y };
  // if her mines leave no such place, one among the mines will have to do
  for (const clear of [110, 0]) {
    let best = null;
    for (let k = 0; k < 24; k++) { const x = at.x + Math.cos(k * Math.PI / 12) * R, y = at.y + Math.sin(k * Math.PI / 12) * R; if (fits(x, y, clear) && (!best || off({ x, y }) < off(best))) best = { x, y }; }
    if (best) { e.stand = { ...best, by: at.id }; return best; }
  }
  return { x: ship.x, y: ship.y };
}

export function motherMind(st, e, go, near) {
  const D = kindOf(e), left = limbsOf(st, e), { dt } = near;
  go.tx = go.ty = 0;
  if (e.mode === 'fall') { goUnder(st, e, near); return; }
  if (e.voices === undefined) { e.voices = D.limbs.jobs.length; e.songT = 1.4; e.next = 0; e.lost = []; e.cry = -1; }   // she had them all when she rose: one shot off before she first looks is missed all the same
  if (left.length < e.voices) reel(st, e, left);
  const turn = STIR[left.length] || 0; e.turn = clamp(turn, (e.turn || 0) - dt / UP_TO, (e.turn || 0) + dt / UP_TO);
  tendMines(st, e, left, dt); bite(st, e, go, near);
  // she reels until she has her breath back, or until the crew has taken all that this trumpet was worth. With one voice left she calls her brood as she shuts
  const reeled = e.reel > 0; e.hp = Math.max(e.hp, floorOf(st, e)); e.reel = e.hp <= floorOf(st, e) ? 0 : Math.max(0, (e.reel || 0) - dt);
  if (reeled && !e.reel) { e.songT = .8; e.mode = 'closed'; if (left.length === 1) callBrood(st, e, go); }
  if (e.reel > 0) e.mawOpen = Math.min(1, (e.mawOpen || 0) + dt * 2.5);
  else if (left.length) conduct(st, e, go, left, dt);
  else lastStand(st, e, near);
  if (left.length) sendFor(st, e, go, near); else broodGoes(st);   // no voice, no call
}
