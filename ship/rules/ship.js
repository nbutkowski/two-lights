/* The crew's hands on the ship: walking, aiming, firing, flying, and going dark. */
import { adiff, clamp, dist, lerp, lerpAngle, norm, rnd } from '../../engine/math.js';
import { gTier, helmOf, helmProfile, lightOf, upTo } from '../content/gems.js';
import { STATIC, kindOf } from '../content/shadows.js';
import { CUR_SPEED, DASH_SPEED, DASH_T, FIREFLY, LANTERN_ARC, LIGHT_MAX, REGEN_EVERY, SHIELD_TURN, SHIP_MAX, SHIP_R, STATION, ST_POS, WALL_HURT, ZERO } from '../content/tuning.js';
import { act, restActions } from './actions.js';
import { damageEnemy, hurtShip, riseBoss } from './combat.js';
import { HELMS } from './gems.js';
import { collide, curAt, solidAt } from './sea.js';
import { sirenWater } from './siren-mother.js';
import { say } from './story.js';

// every hand does what its station does. Says which of the helm and the shield a hand is working
export function crewWork(st, inputs, dt) {
  const held = { helm: false, shield: false };
  st.crew.forEach((cm, i) => {
    cm.travel = Math.max(0, cm.travel - dt);
    if (cm.station < 0 || cm.travel > 0) return;
    const inp = inputs[i] || ZERO, mag = Math.min(1, Math.hypot(inp.x, inp.y));
    if (cm.station === STATION.HELM) { if (steerHelm(st, inp, mag, dt)) held.helm = true; }
    else if (cm.station === STATION.FRONT_LIGHT || cm.station === STATION.BACK_LIGHT) workLight(st, cm.station, inp, mag, dt);
    else if (cm.station === STATION.SHIELD && mag > .15) { turnShield(st.ship, inp, dt); held.shield = true; }
    if (inp.d) act(st, cm.station, inp, mag);
  });
  return held;
}

function steerHelm(st, inp, mag, dt) {
  const { ship } = st, hg = st.gems[STATION.HELM], held = mag > .02;
  if (held && ship.dash <= 0) {
    const P = helmProfile(hg), want = mag * (SHIP_MAX * P.top), m0 = Math.hypot(inp.x, inp.y), k = Math.min(1, dt * P.resp);
    ship.vx = lerp(ship.vx, inp.x / m0 * want, k); ship.vy = lerp(ship.vy, inp.y / m0 * want, k);
  }
  return held;
}

function turnShield(ship, inp, dt) {
  const want = Math.atan2(inp.y, inp.x), d = adiff(want, ship.shieldA);
  ship.shieldA = norm(ship.shieldA + clamp(d, -SHIELD_TURN * dt, SHIELD_TURN * dt));
}

function workLight(st, s, inp, mag, dt) {
  if (!(mag > .15 || inp.h)) return;
  const L = st.ship.lan[s - 1]; aimLight(st.ship, s, inp, mag, dt);
  L.cool -= dt;
  if (L.cool <= 0) { const g = st.gems[s], k = g ? g.k : ''; L.cool = lightOf(k).every; fireLight(st, s, k); }
}

function aimLight(ship, s, inp, mag, dt) {
  const L = ship.lan[s - 1];
  L.a = lerpAngle(L.a, withinArc(mag > .15 ? Math.atan2(inp.y, inp.x) : L.a, s === STATION.FRONT_LIGHT ? ship.a : ship.a + Math.PI), Math.min(1, dt * 14));
}

// a light swings only so far to either side of its own end of the ship
function withinArc(want, centre) { const off = adiff(want, centre); return Math.abs(off) > LANTERN_ARC / 2 ? centre + Math.sign(off) * LANTERN_ARC / 2 : want; }

// one shot, or a spread of them, as the gem in that light has it
function fireLight(st, s, k) {
  const { ship } = st, L = ship.lan[s - 1], tier = gTier(st.gems[s]), { speed, life, dmg = 1, wobble, pellets, apart } = lightOf(k), n = pellets ? upTo(pellets, tier) : 1;
  const [sx, sy] = ST_POS[s], ca = Math.cos(ship.a), sa = Math.sin(ship.a), x = ship.x + sx * ca - sy * sa, y = ship.y + sx * sa + sy * ca;
  for (let i = 0; i < n; i++) {
    const a = L.a + (pellets ? (i - (n - 1) / 2) * apart : 0) + (wobble ? rnd(-wobble, wobble) : 0);
    st.bullets.push({ id: st.nextId++, x, y, vx: Math.cos(a) * speed + ship.vx * .3, vy: Math.sin(a) * speed + ship.vy * .3, life: upTo(life, tier), a, k, tier, dmg });
  }
  st.events.push({ e: 'shoot', k });
}

// held: which of the helm and the shield a hand is working, as crewWork() says
export function moveShip(st, dt, held) {
  const { ship } = st;
  ship.dash = Math.max(0, ship.dash - dt); restActions(ship, dt);
  const sp = easeSpeed(ship, helmProfile(st.gems[STATION.HELM]), dt, held.helm);
  leaveWake(st, sp, dt);
  if (ship.dash > 0) burnThrough(st, dt);
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  driftInWater(st, dt);
  hitWalls(st);
  if (sp > 25) comeRound(ship, dt, held.shield);
  regenLight(st, dt);
}

// What a hand at a station does to the ship and nothing else: no shots, no harm, nothing said. For a guest that cannot wait to hear it from the host (ship/app/ahead.js)
export function handsAhead(st, s, push, dt) {
  const { ship } = st, mag = Math.min(1, Math.hypot(push.x, push.y));
  if (s === STATION.SHIELD) { if (mag > .15) turnShield(ship, push, dt); return; }
  if (s !== STATION.HELM) { if (mag > .15 || push.h) aimLight(ship, s, push, mag, dt); return; }
  const held = steerHelm(st, push, mag, dt); if (push.d) act(st, s, push, mag);
  ship.dash = Math.max(0, ship.dash - dt); restActions(ship, dt);
  const sp = easeSpeed(ship, helmProfile(st.gems[STATION.HELM]), dt, held);
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  carryShip(st, dt); bounce(st); if (sp > 25) comeRound(ship, dt, false); holdInRing(st, { ship });
}

// the bow comes round to the way the ship is going. A shield nobody is turning comes round with it, so it stays on the side it was put
function comeRound(ship, dt, shieldHeld) {
  const was = ship.a; ship.a = lerpAngle(ship.a, Math.atan2(ship.vy, ship.vx), Math.min(1, dt * 5));
  if (!shieldHeld) ship.shieldA = norm(ship.shieldA + adiff(ship.a, was));
}

// coasts when nobody steers, and never goes over the top speed. Gives the speed before the cap
function easeSpeed(ship, profile, dt, helmHeld) {
  if (!helmHeld && ship.dash <= 0) { const drag = Math.exp(-profile.drag * dt); ship.vx *= drag; ship.vy *= drag; }
  const sp = Math.hypot(ship.vx, ship.vy), cap = ship.dash > 0 ? DASH_SPEED : SHIP_MAX * Math.max(1.35, profile.top * 1.05);
  if (sp > cap) { ship.vx *= cap / sp; ship.vy *= cap / sp; }
  return sp;
}

// what the helm's gem leaves behind a moving ship
function leaveWake(st, sp, dt) { const hg = st.gems[STATION.HELM], H = hg && HELMS[hg.k]; if (H && H.wake) H.wake(st, sp, dt, gTier(hg)); }

// a dash burns what it passes
function burnThrough(st, dt) {
  const { ship } = st, hg = st.gems[STATION.HELM], hT = gTier(hg), hk = hg ? hg.k : '', { power = 1, reach = 14, feeds } = helmOf(hk).dash || {}, dmg = (1.5 + .5 * (hg ? hT : 1)) * power * dt / DASH_T;
  st.enemies.forEach(e => {
    if (e.type === 'boss' || dist(e.x, e.y, ship.x, ship.y) >= SHIP_R + e.r + reach) return;
    const was = e.hp > 0; damageEnemy(st, e, dmg); e.burn = Math.max(e.burn, 1.5);
    if (feeds && was && e.hp <= 0) feedPhoenix(st, e, hT);
  });
  st.events.push({ e: 'trail', x: ship.x, y: ship.y });
  if (HELMS[hk] && HELMS[hk].burns) HELMS[hk].burns(st, dt, hT);
}

// the phoenix eats what it burns: every second kill (every kill at II) relights one lantern
function feedPhoenix(st, e, tier) {
  const { ship } = st; ship.feed = (ship.feed || 0) + 1; if (ship.feed < 3 - Math.min(2, tier)) return;
  ship.feed = 0; if (ship.light < LIGHT_MAX) { ship.light++; ship.regen = 0; st.events.push({ e: 'feed', x: e.x, y: e.y }); }
}

function carryShip(st, dt) { const { ship } = st, cu = curAt(st, ship.x, ship.y); if (cu) { ship.x += cu[0] * CUR_SPEED * dt; ship.y += cu[1] * CUR_SPEED * dt; } }

// currents carry the ship; a whirl swings it round, and an open maw drags it in, unless its owner is reeling
function driftInWater(st, dt) {
  const { ship } = st; carryShip(st, dt); sirenWater(st, dt);
  st.enemies.forEach(e => {
    if (e.type === 'whirl' && e.hp > 0) { const d = dist(e.x, e.y, ship.x, ship.y); if (d < 250 && d > 1) { const ox = (ship.x - e.x) / d, oy = (ship.y - e.y) / d, f = 1 - d / 250; ship.x += (-oy * 150 + ox * 90) * f * dt; ship.y += (ox * 150 + oy * 90) * f * dt; } }
    if (kindOf(e).maw && e.mode === 'open' && !(e.reel > 0)) { const d = dist(e.x, e.y, ship.x, ship.y), { maw } = kindOf(e), { pull } = maw; if (d < maw.reach && d > 1) { ship.vx += (e.x - ship.x) / d * pull * dt; ship.vy += (e.y - ship.y) / d * pull * dt; } }
  });
}

// off the rock again. Gives where it was hit and how hard, or null
function bounce(st) {
  const { ship } = st, hit = collide(st, ship, SHIP_R); if (!hit) return null;
  const dot = ship.vx * hit.nx + ship.vy * hit.ny; if (dot >= 0) return null;
  ship.vx -= 1.4 * dot * hit.nx; ship.vy -= 1.4 * dot * hit.ny; return { ...hit, dot };
}

function hitWalls(st) {
  const { ship } = st, hit = bounce(st); if (!hit) return;
  const { dot } = hit;
  // rock does not forgive: a hard hit costs a light, a dash into a wall always does
  if (-dot > WALL_HURT || (ship.dash > 0 && -dot > 140)) {
    const dashing = ship.dash > 0; ship.dash = 0;
    if (ship.inv <= 0 || dashing) { hurtShip(st, hit.nx, hit.ny, 0, dashing); st.events.push({ e: 'wallhit', x: ship.x - hit.nx * SHIP_R, y: ship.y - hit.ny * SHIP_R }); }
    st.shake = Math.max(st.shake, .5);
  } else if (-dot > 120) { st.events.push({ e: 'bump' }); st.shake = Math.max(st.shake, .25); }
}

function regenLight(st, dt) {
  const { ship } = st; ship.regen += dt;
  if (ship.regen > REGEN_EVERY * (st.dim ? 1.7 : 1) && ship.light < LIGHT_MAX) { ship.light++; ship.regen = 0; st.events.push({ e: 'regen' }); }
}

export function goDark(st, { ship }) {
  if (ship.light <= 0) {
    const inRing = st.arena && st.arenaClosed && !st.bossDead, heart = inRing && st.enemies.find(e => e.heart);   // a heart that is open stays open, and nothing it wore comes back
    const kept = inRing && !heart && st.freed.length > 0;   // what was freed of a guardian's lights stays free: it is not whole again, and is not said to be
    st.events.push({ e: 'dark', ring: heart ? 3 : kept ? 2 : inRing ? 1 : 0 }); st.stats.dark++; if (inRing) { if (!heart) say(st, kept ? 'gate_kept' : 'gate_again'); } else if (!st.dark1) { st.dark1 = true; say(st, 'dark_first'); }
    if (inRing) { const A = st.arena, ok = !solidAt(st, A.ex, A.ey); ship.x = ok ? A.ex : A.x; ship.y = ok ? A.ey : A.y; } else { ship.x = st.cp.x; ship.y = st.cp.y; }
    ship.vx = ship.vy = 0; ship.light = LIGHT_MAX; ship.inv = 2.5; ship.regen = 0;
    st.blobs.length = 0; st.bullets.length = 0; st.queue.length = 0; st.chunks.length = 0; st.slime.length = 0; st.webs.length = 0; st.torches.length = 0; ship.drone = null; ship.mass = 0; ship.dash = 0;
    st.enemies = st.enemies.filter(e => STATIC[e.type] || (e.type === 'magpie' && st.ff.some(f => f.status === FIREFLY.STOLEN && f.by === e.id)));
    st.enemies.forEach(e => { if (STATIC[e.type]) { e.x = e.sx; e.y = e.sy; e.vx = e.vy = 0; e.tx = undefined; if (e.type === 'boss') { e.mode = ''; e.exposed = 0; } Object.assign(e, kindOf(e).rests); } });
    st.ambientT = 10;
    if (heart) Object.assign(heart, { mode: 'heart', heartT: 0, gust: null, cool: 2 });
    else if (inRing) { const was = st.enemies.find(e => e.type === 'boss'); st.enemies = st.enemies.filter(e => e.type !== 'boss' && e.of === undefined); const now = riseBoss(st, was || true); if (was) st.ff.forEach(f => { if (f.status === FIREFLY.STOLEN && f.by === was.id) f.by = now.id; }); }   // the scenario is strung again: the guardian back in the nest, the ring open
  }
}

export function holdInRing(st, { ship }) {
  /* the closed ring: the roots will not let the ship out while the guardian stands */
  if (st.arena && st.arenaClosed && !st.bossDead) {
    const A = st.arena, lim = A.r - SHIP_R, d = dist(ship.x, ship.y, A.x, A.y);
    if (d > lim) { const nx = (ship.x - A.x) / d, ny = (ship.y - A.y) / d; ship.x = A.x + nx * lim; ship.y = A.y + ny * lim; const vn = ship.vx * nx + ship.vy * ny; if (vn > 0) { ship.vx -= vn * 1.5 * nx; ship.vy -= vn * 1.5 * ny; st.shake = Math.max(st.shake, .15); } }
  }
}
