/* The Siren Mother, rooted by the nest in her choir in Undertow, and the three trumpets she sings through.
   While a trumpet stands her maw is shut and nothing gets through it. Three sing in turn, each after a swell: one drags the ship to her, one lays
   mines in the ship's way, one spits. Shoot one off and she reels, maw open, until she has her breath back, and its stump is left standing.
   Two sing together. With one left the water of the eye begins to stir; with none it turns in earnest, and she seeds it with mines. Her stumps hum
   then, and shots light one as they light a beacon: with all three lit she has to draw breath and scream, maw open, pulling and spitting, and
   that is the only time she can be finished. Her strength gone, she goes under slowly, and everything of hers goes with her. */
import { clamp, dist, rnd } from '../../engine/math.js';
import { ETYPES, kindOf } from '../content/shadows.js';
import { gTier, lightOf, upTo } from '../content/gems.js';
import { CUR_SPEED, HOLD_MAX, SHIP_R, STATION } from '../content/tuning.js';
import { floorOf, hurtShip, limbsOf, spawnEnemy } from './combat.js';
import { los, solidAt } from './sea.js';
import { say } from './story.js';

const SWELL = 1.1, REEL = 5.5;                       // how long a trumpet warns before it sings, and how long a fallen one leaves her open
const SONG = { pull: 3, seed: 2.4, spit: 2.4 };      // how long each sings
const EVERY = { 3: 5.3, 2: 6.2, 1: 4.6 };            // from the start of one song to the start of the next, by how many trumpets are left. Two sing together, so they rest longer
const STIR = { 1: .4, 0: 1 }, UP_TO = 4;             // how hard the eye turns by how many trumpets are left, as a share of its full speed, and how long it takes to get there
const LAST = { seeds: 4.5, fan: [.6, 1, 1.4], gasp: 1.1, scream: 6, spit: 1.1 };   // with none left: how often she seeds the round and how far round from the ship the mines fall; her breath before a scream, how long she screams, and how often she spits in it
const MINES = 6, LEAD = 240;                         // at most so many mines; a trumpet lays each so far ahead of the ship
const HIDDEN = 5, BROOD = 3, FAR = 560;              // a ship out of her sight, or so far off, for so long is sent for, while fewer than so many hunters are about
const FALL = { burst: .12, stills: 1.2 };            // as she goes under: what is hers bursts one thing at a time, and the eye comes to rest

const mother = enemies => enemies.find(e => e.type === 'boss' && kindOf(e).turns && !e.lurk);
const stumpsOf = (st, e) => st.enemies.filter(z => z.of === e.id && ETYPES[z.type].lit);
/* how hard the water of the eye turns, 0 to 1: it stirs when one trumpet is left, and turns in earnest when none is. Not while she sleeps, and not
   once she is going under. Takes the rules' shadows or a view's, so the picture can ask too */
export function eyeTurn(enemies) {
  const m = mother(enemies); if (!m || m.mode === 'fall') return 0;
  return STIR[enemies.filter(e => e.type === kindOf(m).limbs.type).length] || 0;
}
export const eyeTurns = enemies => eyeTurn(enemies) > 0;

// what her water does to the ship: a singing trumpet drags it to her, and the turning eye carries it round her. Neither reaches a ship she cannot see:
// behind a pillar the song is broken and the water is still. Gives how it is carried
export function sirenWater(st, dt) {
  const m = mother(st.enemies), { ship } = st, none = [0, 0]; if (!m || m.hp <= 0) return none;
  const D = kindOf(m), d = dist(m.x, m.y, ship.x, ship.y); if (d < 1) return none;
  const ox = (ship.x - m.x) / d, oy = (ship.y - m.y) / d, pulls = d < D.maw.reach && limbsOf(st, m).some(t => t.job === 'pull' && t.mode === 'sing');
  if (!(pulls || m.turn) || !los(st, m.x, m.y, ship.x, ship.y)) return none;
  if (pulls) { ship.vx -= ox * D.maw.pull * dt; ship.vy -= oy * D.maw.pull * dt; }
  if (!m.turn) return none;
  const carry = [-oy * D.turns * m.turn, ox * D.turns * m.turn]; ship.x += carry[0] * dt; ship.y += carry[1] * dt; return carry;
}

// the turning eye as a helm has to reckon with it: a current at each place, as a share of a stream's speed. Null while the eye is still
export function eyeFlow(st) {
  const m = mother(st.enemies); if (!m || !m.turn) return null;
  const k = kindOf(m).turns * m.turn / CUR_SPEED, { reach } = kindOf(m).maw;
  return (x, y) => { const d = dist(m.x, m.y, x, y); return d > 1 && d < reach ? [-(y - m.y) / d * k, (x - m.x) / d * k] : null; };
}

// says whether the mine was laid
function layMine(st, m, x, y) {
  const A = st.arena;
  if (st.enemies.filter(z => z.type === 'mine').length >= MINES || solidAt(st, x, y) || (A && dist(x, y, A.x, A.y) > A.r - 40) || dist(x, y, m.x, m.y) < m.r + 30) return false;
  spawnEnemy(st, 'mine', x, y); st.events.push({ e: 'seed', x, y }); return true;
}

// a mine in the ship's way: ahead of where it is going, or anywhere near a ship that is going nowhere. Where the rock is in the way, a little to one side
function mineAhead(st, m, ship) {
  const a = Math.hypot(ship.vx, ship.vy) > 40 ? Math.atan2(ship.vy, ship.vx) + rnd(-.25, .25) : rnd(0, Math.PI * 2);
  for (const off of [0, .5, -.5, 1, -1]) if (layMine(st, m, ship.x + Math.cos(a + off) * LEAD, ship.y + Math.sin(a + off) * LEAD)) return;
}

// mines on the round the turning eye is carrying the ship: a fan of them, far enough ahead to be seen coming
function minesRound(st, m, ship) {
  const d = clamp(dist(ship.x, ship.y, m.x, m.y), 200, 600), at = Math.atan2(ship.y - m.y, ship.x - m.x);
  LAST.fan.forEach(ahead => layMine(st, m, m.x + Math.cos(at + ahead) * d, m.y + Math.sin(at + ahead) * d));
}

function spitAt(st, from, ship) {
  const a = Math.atan2(ship.y - from.y, ship.x - from.x) + rnd(-.12, .12);
  st.blobs.push({ id: st.nextId++, x: from.x + Math.cos(a) * from.r, y: from.y + Math.sin(a) * from.r, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: 4.5 });
  from.mouth = .5; st.events.push({ e: 'spit', x: from.x, y: from.y });
}

export function trumpetMind(st, e, go, { dt, ship }) {
  go.tx = go.ty = 0; if (e.lurk) return;
  if (e.mode === 'swell') { e.modeT -= dt; e.tele = clamp(1 - e.modeT / SWELL, .05, 1); if (e.modeT <= 0) { e.mode = 'sing'; e.modeT = SONG[e.job]; e.cool = 0; e.tele = 0; st.events.push({ e: 'sing', x: e.x, y: e.y, job: e.job }); } }
  else if (e.mode === 'sing') {
    e.modeT -= dt; e.cool -= dt;
    if (e.cool <= 0 && e.job !== 'pull') { e.cool = .8; const m = st.enemies.find(z => z.id === e.of); if (e.job === 'spit') spitAt(st, e, ship); else if (m) mineAhead(st, m, ship); }
    if (e.modeT <= 0) e.mode = '';
  }
}

/* What is left when one of hers is shot through. A trumpet leaves its stump, where it stood and with its job. A stump that hums is lit, and stays
   lit. And she herself does not burst: she begins to go under. Says whether the shadow stays in the sea */
export function sirenKeeps(st, e) {
  const T = ETYPES[e.type], of = st.enemies.find(z => z.id === e.of);
  if (T.leaves && of && !of.fell) {
    st.events.push({ e: 'pop', x: e.x, y: e.y, big: true }); st.stats.kills++;
    Object.assign(e, { type: T.leaves, hp: ETYPES[T.leaves].hp, r: ETYPES[T.leaves].r, mode: '', tele: 0, modeT: 0, flash: 0, burn: 0, barb: 0, stuck: 0 }); return true;
  }
  if (T.lit && of && of.fell) { st.events.push({ e: 'pop', x: e.x, y: e.y, big: true }); e.faded = true; return false; }   // it withers with her, and is not counted twice
  if (T.lit && of && !of.fell) { e.hp = T.hp; if (e.mode === 'sing') { e.mode = 'lit'; st.events.push({ e: 'lit', x: e.x, y: e.y, job: e.job }); } return true; }
  if (e.type !== 'boss' || !kindOf(e).falls || e.fell === 'under') return false;
  if (!e.fell) fall(st, e);
  e.hp = 1; return true;
}

// her strength is gone: she wails, her spit is gone from the air, the gem she kept comes aboard, and she starts to go under
function fall(st, e) {
  const kinds = st.lv.gemKinds;
  Object.assign(e, { fell: 'falling', mode: 'fall', modeT: kindOf(e).falls, cool: 0, reel: 0, gasp: 0, tele: 0, exposed: 0 });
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
  for (const t of choir) { t.mode = 'swell'; t.modeT = SWELL; t.tele = .05; st.events.push({ e: 'swell', x: t.x, y: t.y, job: t.job }); }
  e.songT = EVERY[left.length];
}

// a trumpet has fallen: she screams, the others fall silent, and her maw hangs open
function reel(st, e, left) {
  const D = kindOf(e);
  e.voices = left.length; e.reel = REEL; e.mode = 'open'; e.tele = 0; e.songT = REEL + .8; e.cool = 0; e.gasp = 0; left.forEach(t => { t.mode = ''; t.tele = 0; });
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left.length, x: e.x, y: e.y }); st.events.push({ e: 'bossmaw', x: e.x, y: e.y });
  say(st, left.length ? D.lines.first : D.lines.last);
}

/* No trumpet left. Her maw is shut, and she seeds the round the eye carries the ship on. Her stumps hum, and a stump that hums can be lit. With every
   stump lit she draws breath, where the crew can see it, and screams: maw open, pulling, spitting. Then she shuts, and the stumps go dark */
function lastStand(st, e, go, { dt, ship }) {
  const stumps = stumpsOf(st, e);
  if (e.mode === 'open') {
    e.mawOpen = Math.min(1, (e.mawOpen || 0) + dt * 2.5); e.cool -= dt; e.spitT -= dt;
    if (e.spitT <= 0) { e.spitT = LAST.spit; spitAt(st, e, ship); }
    if (e.cool <= 0) { e.mode = 'closed'; e.seedT = LAST.seeds / 2; for (const s of stumps) { s.mode = 'sing'; s.hp = ETYPES[s.type].hp; } st.events.push({ e: 'hush', x: e.x, y: e.y }); }
  } else if (e.gasp > 0) {
    e.gasp -= dt; e.tele = clamp(1 - e.gasp / LAST.gasp, .05, 1); e.mawOpen = Math.min(.4, (e.mawOpen || 0) + dt * .5);
    if (e.gasp <= 0) { e.mode = 'open'; e.cool = LAST.scream; e.spitT = .5; e.tele = 0; st.shake = Math.max(st.shake, .6); st.events.push({ e: 'bossmaw', x: e.x, y: e.y }); }
  } else {
    e.mode = 'closed'; e.tele = 0; e.mawOpen = Math.max(0, (e.mawOpen || 0) - dt * 2); e.seedT = (e.seedT ?? LAST.seeds / 2) - dt;
    for (const s of stumps) if (!s.mode) s.mode = 'sing';
    if (stumps.every(s => s.mode === 'lit')) { e.gasp = LAST.gasp; e.tele = .05; st.events.push({ e: 'gasp', x: e.x, y: e.y }); }
    else if (e.seedT <= 0 && go.d < 900) { e.seedT = LAST.seeds; minesRound(st, e, ship); }
  }
}

// a ship in her mouth is bitten, and pushed back out of it whether it felt the bite or not
function bite(st, e, go, { dt, ship }) {
  if (go.d > e.r + SHIP_R * .5) return;
  hurtShip(st, -go.ux, -go.uy, 320); ship.vx += go.ux * 900 * dt; ship.vy += go.uy * 900 * dt;
}

// a ship that hides from her is sent for: hunters come up beside her, on the side the ship is on
function sendFor(st, e, go, { dt, ship }) {
  e.farT = go.d > FAR || !los(st, e.x, e.y, ship.x, ship.y) ? (e.farT || 0) + dt : 0;
  if (e.farT < HIDDEN) return;
  e.farT = 0; const about = st.enemies.filter(z => z.type === 'hunter').length, to = Math.atan2(go.uy, go.ux);
  for (let k = 0; k < 2 && about + k < BROOD; k++) { const a = to + (k ? .6 : -.6); Object.assign(spawnEnemy(st, 'hunter', e.x + Math.cos(a) * (e.r + 40), e.y + Math.sin(a) * (e.r + 40)), { mode: 'circle', cool: rnd(1.5, 3) }); }
  st.events.push({ e: 'brood', x: e.x, y: e.y });
}

// how far a light throws, by the gem in it, and the shorter throw of the ship's two lights
const throwOf = g => { const { speed, life } = lightOf(g ? g.k : ''); return speed * upTo(life, gTier(g)); };
const shortest = st => Math.min(throwOf(st.gems[STATION.FRONT_LIGHT]), throwOf(st.gems[STATION.BACK_LIGHT]));

/* Where a helm would take the ship, for the copilot: in sight of what can be shot now, near enough for either of its lights, out of her mouth and off
   her mines. What can be shot is her open maw, a trumpet that sings or is about to, a stump that hums. The nearest such place to where the ship is */
export function byHerSide(st, e) {
  const { ship } = st, left = limbsOf(st, e), off = p => dist(p.x, p.y, ship.x, ship.y);
  const at = e.mode === 'open' ? e : left.find(t => t.mode === 'sing') || left.find(t => t.mode === 'swell') || left[0] || stumpsOf(st, e).filter(s => s.mode === 'sing').sort((p, q) => off(p) - off(q))[0] || e;
  const R = Math.min(at === e ? 340 : 300, shortest(st) + at.r - 45), clearOfHer = at === e ? 0 : 250; let best = null;   // no further off than the shorter of its lights throws
  // her own body stops a shot: not a place from which she stands in the way
  const inTheWay = (x, y) => { if (at === e) return false; const u = clamp(((e.x - x) * (at.x - x) + (e.y - y) * (at.y - y)) / (R * R), 0, 1); return dist(x + (at.x - x) * u, y + (at.y - y) * u, e.x, e.y) < e.r + 24; };
  // if her mines leave no such place, one among the mines will have to do
  for (const clear of [110, 0]) {
    for (let k = 0; k < 24 && !(best && !clear); k++) {
      const x = at.x + Math.cos(k * Math.PI / 12) * R, y = at.y + Math.sin(k * Math.PI / 12) * R;
      if (dist(x, y, e.x, e.y) < clearOfHer || [[0, 0], [50, 0], [-50, 0], [0, 50], [0, -50]].some(([p, q]) => solidAt(st, x + p, y + q)) || !los(st, x, y, at.x, at.y) || inTheWay(x, y) || st.enemies.some(z => z.type === 'mine' && dist(x, y, z.x, z.y) < clear)) continue;
      if (!best || off({ x, y }) < off(best)) best = { x, y };
    }
    if (best) return best;
  }
  return { x: ship.x, y: ship.y };
}

export function motherMind(st, e, go, near) {
  const D = kindOf(e), left = limbsOf(st, e), { dt } = near;
  go.tx = go.ty = 0;
  if (e.mode === 'fall') { goUnder(st, e, near); return; }
  if (e.voices === undefined) { e.voices = D.limbs.jobs.length; e.songT = 1.4; e.next = 0; }   // she had them all when she rose: one shot off before she first looks is missed all the same
  if (left.length < e.voices) reel(st, e, left);
  const turn = STIR[left.length] || 0; e.turn = clamp(turn, (e.turn || 0) - dt / UP_TO, (e.turn || 0) + dt / UP_TO);
  bite(st, e, go, near);
  // she reels until she has her breath back, or until the crew has taken all that this trumpet was worth
  const reeled = e.reel > 0; e.hp = Math.max(e.hp, floorOf(st, e)); e.reel = e.hp <= floorOf(st, e) ? 0 : Math.max(0, (e.reel || 0) - dt); if (reeled && !e.reel) { e.songT = .8; e.mode = 'closed'; }
  if (e.reel > 0) e.mawOpen = Math.min(1, (e.mawOpen || 0) + dt * 2.5);
  else if (left.length) conduct(st, e, go, left, dt);
  else lastStand(st, e, go, near);
  sendFor(st, e, go, near);
}
