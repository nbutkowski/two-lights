/* Everything in flight or adrift: bullets, blobs, stone chunks, slime, and what the bramble and the flytrap do. */
import { TAU, adiff, clamp, dist, lerp, lerpAngle } from '../../engine/math.js';
import { lightOf, shieldOf } from '../content/gems.js';
import { ETYPES, STATIC, isGuardian, kindOf } from '../content/shadows.js';
import { BEACON_HIT, BEACON_R, FIREFLY, SHIELD_ARC, SHIELD_R, SHIP_R } from '../content/tuning.js';
import { burst, damageEnemy, hurtShip, igniteNear, igniteSlime, inLight, nearestShadow, spawnEnemy, spawnRing } from './combat.js';
import { lightLighthouse } from './lighthouses.js';
import { LIGHTS, SHIELDS } from './gems.js';
import { hitPillar } from './pillars.js';
import { solidAt } from './sea.js';
import { hitShell, wearsPlates } from './shell-king.js';
import { podReach } from './stations.js';

export function flyBullets(st, dt) {
  for (let i = st.bullets.length - 1; i >= 0; i--) {
    const b = st.bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (lightOf(b.k).lights) igniteNear(st, b.x, b.y, 4, b.tier);
    if (b.life <= 0 || solidAt(st, b.x, b.y)) { endBullet(st, b, dt); st.bullets.splice(i, 1); }
    else if (hitShadow(st, b) || hitCage(st, b) || hitPillar(st, b) || hitBeacon(st, b)) st.bullets.splice(i, 1);
  }
}

// spent, or stopped by rock: some gems leave something where it ended, a step back from the wall
function endBullet(st, b, dt) {
  const px = b.x - b.vx * dt * 1.5, py = b.y - b.vy * dt * 1.5, L = LIGHTS[b.k];
  if (b.life > 0) { st.events.push({ e: 'spark', x: b.x, y: b.y }); if (L && L.hitsRock) L.hitsRock(st, b); }
  if (L && L.ends) L.ends(st, b, px, py);
}

// each of these says whether the bullet hit, and is used up
function hitShadow(st, b) {
  const e = st.enemies.find(z => z.mode !== 'hide' && !(z.sink > .5) && dist(b.x, b.y, z.x, z.y) < z.r + lightOf(b.k).room); if (!e) return false;
  if (wearsPlates(e)) { if (hitShell(st, b, e)) { const L = LIGHTS[b.k]; if (L && L.strikes) L.strikes(st, b, e); } return true; }
  if (kindOf(e).shell && e.crack <= 0) { hitArmour(st, b, e); return true; }
  damageEnemy(st, e, b.dmg || 1, b.x, b.y); if (!kindOf(e).rooted) { e.vx += b.vx * .08; e.vy += b.vy * .08; }   // what is rooted is not pushed: its speed would only pile up, and throw off whoever leads it
  const L = LIGHTS[b.k]; if (L && L.strikes) L.strikes(st, b, e);
  return true;
}

// whole armour turns a shot away, unless it comes from behind
function hitArmour(st, b, e) {
  const behind = (b.vx * Math.cos(e.face) + b.vy * Math.sin(e.face)) / (Math.hypot(b.vx, b.vy) || 1) > .55;
  if (behind) { e.crack = .001; damageEnemy(st, e, (b.dmg || 1) * .8, b.x, b.y); e.crack = 0; } else st.events.push({ e: 'clank', x: b.x, y: b.y });
}

function hitCage(st, b) {
  const k = st.lv.cages.findIndex((cg, i) => !st.cages[i].open && !(dist(b.x, b.y, cg.x, cg.y) > 30)); if (k < 0) return false;
  const c = st.cages[k], cg = st.lv.cages[k]; c.hp -= (b.dmg || 1); st.events.push({ e: 'clank', x: b.x, y: b.y });
  if (c.hp <= 0) { c.open = true; const f = st.ff.find(z => z.cage === k); if (f) f.status = FIREFLY.LOOSE; spawnRing(st, st.lv.guards, st.lv.cageGuards, .5); st.events.push({ e: 'cage', x: cg.x, y: cg.y }); }
  return true;
}

function hitBeacon(st, b) {
  const { beacons } = st.lv, k = beacons.findIndex((bc, i) => !(st.beacon[i] >= 1 && !bc.timed) && !(dist(b.x, b.y, bc.x, bc.y) > BEACON_R + 4)); if (k < 0) return false;
  const bc = beacons[k]; st.beacon[k] = Math.min(1, st.beacon[k] + (lightOf(b.k).lights ? .4 : bc.timed ? .1 : b.k === 'shard' ? .03 : BEACON_HIT)); st.events.push({ e: 'spark', x: b.x, y: b.y });
  if (bc.lighthouse) { if (st.beacon[k] >= 1) lightLighthouse(st, k); }
  else if (!bc.timed && st.beacon[k] >= 1) { st.events.push({ e: 'beacon', x: bc.x, y: bc.y }); openDoorIfLit(st, bc.g); }
  return true;
}

// a door opens when every one of its beacons is lit
function openDoorIfLit(st, g) { if (!st.doorOpen[g] && st.lv.beacons.every((o, j) => o.g !== g || st.beacon[j] >= 1)) { st.doorOpen[g] = true; st.events.push({ e: 'door', g }); } }

// what the crew has left in the water: stones, slime, webs and torches
export function driftHazards(st, { dt }) {
  driftChunks(st, dt);
  spreadSlime(st, dt);
  burnDown(st.webs, dt); burnDown(st.torches, dt);
  holdInWebs(st, dt);
}

function burnDown(things, dt) { for (let i = things.length - 1; i >= 0; i--) { things[i].life -= dt; if (things[i].life <= 0) things.splice(i, 1); } }

function driftChunks(st, dt) {
  for (let i = st.chunks.length - 1; i >= 0; i--) {
    const c = st.chunks[i]; c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= .96; c.vy *= .96;
    if (c.life <= 0 || solidAt(st, c.x, c.y)) { st.chunks.splice(i, 1); continue; }
    if (c.hot) igniteNear(st, c.x, c.y, 6, 1);
    const hit = st.enemies.find(e => e.mode !== 'hide' && !isGuardian(e) && dist(e.x, e.y, c.x, c.y) < e.r + 8);
    if (hit) { chunkStrikes(st, c, hit); st.chunks.splice(i, 1); }
  }
}

function chunkStrikes(st, c, hit) {
  damageEnemy(st, hit, c.dmg, c.x, c.y);
  if (c.barb) { hit.barb = Math.max(hit.barb || 0, 4 + 1.5 * c.barb); hit.barbCt = c.barb; }
  if (c.hot) hit.burn = Math.max(hit.burn, 1.6);
  if (c.dmg >= 3) { const a = Math.atan2(hit.y - c.y, hit.x - c.x); hit.vx += Math.cos(a) * 260; hit.vy += Math.sin(a) * 260; hit.stun = Math.max(hit.stun, .5); }
  st.events.push({ e: 'chunk', x: c.x, y: c.y });
}

function spreadSlime(st, dt) {
  for (let i = st.slime.length - 1; i >= 0; i--) {
    const sl = st.slime[i]; sl.life -= dt; if (sl.life <= 0) { st.slime.splice(i, 1); continue; }
    if (sl.lit && sl.spread > 0) { sl.spread -= dt; if (sl.spread <= 0) { sl.spread = 0; st.slime.forEach(o => { if (o.nap && !o.lit && dist(o.x, o.y, sl.x, sl.y) < 62) igniteSlime(st, o, o.ct); }); } }
  }
}

function distToLine(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1, u = clamp(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1); return dist(px, py, ax + vx * u, ay + vy * u); }

// a web holds what touches it, and two webs near each other hold what crosses the thread between them
function holdInWebs(st, dt) {
  const W = st.webs; if (!W.length) return;
  st.enemies.forEach(e => {
    if (e.mode === 'hide' || e.swallowed > 0 || !ETYPES[e.type].webbed) return;
    const hold = web => { e.stuck = Math.max(e.stuck || 0, .2); e.webT = web.ct; };
    for (let a = 0; a < W.length; a++) {
      if (dist(W[a].x, W[a].y, e.x, e.y) < 30 + e.r * .5) { hold(W[a]); W[a].life -= dt * 1.5; return; }
      for (let b = a + 1; b < W.length; b++) {
        if (dist(W[a].x, W[a].y, W[b].x, W[b].y) > 130 || distToLine(e.x, e.y, W[a].x, W[a].y, W[b].x, W[b].y) >= 10 + e.r * .5) continue;
        hold(W[a]); W[a].life -= dt * .8; W[b].life -= dt * .8; return;
      }
    }
  });
}

export function bramblePatrols(st, { dt, ship, shieldGem, shieldTier }) {
  // the flytrap hunts: a trap on a stalk reaches out toward a shadow near the shield and drags it in, thinning the shield meanwhile
  if (shieldOf(shieldGem).prowls) {
    // the Bramble: a thorned trap that patrols the shield side and bites whatever enters its strike zone
    const dr = ship.drone || (ship.drone = { x: ship.x, y: ship.y, bite: 0 });
    dr.bite = Math.max(0, dr.bite - dt);
    const ta = ship.shieldA + Math.sin(st.time * 1.7) * .55; let R = SHIELD_R + 62;
    if (solidAt(st, ship.x + Math.cos(ta) * R, ship.y + Math.sin(ta) * R)) R = SHIELD_R + 18;
    const k = Math.min(1, dt * 7); dr.x = lerp(dr.x, ship.x + Math.cos(ta) * R, k); dr.y = lerp(dr.y, ship.y + Math.sin(ta) * R, k);
    dr.z = 48 + 14 * shieldTier + 40 * ship.mass;
    st.enemies.forEach(e => {
      if (e.mode === 'hide' || e.hp <= 0 || e.swallowed > 0 || e.type === 'whirl' || (e.type === 'spore' && e.mode === 'bloom')) return;
      const d = dist(e.x, e.y, dr.x, dr.y); if (d > dr.z + e.r * .5) return;
      if (e.type === 'mine') { e.hp = 0; st.events.push({ e: 'block', x: e.x, y: e.y }); return; }
      if (dr.bite > 0) return;
      dr.bite = .42; const ax = (e.x - dr.x) / (d || 1), ay = (e.y - dr.y) / (d || 1);
      const dmg = 1.2 + .6 * shieldTier; damageEnemy(st, e, isGuardian(e) ? dmg * .4 : dmg, e.x, e.y);
      if (!STATIC[e.type]) { e.vx = ax * 380; e.vy = ay * 380; e.stun = Math.max(e.stun, .4); }
      if (e.hp <= 0) ship.mass = Math.min(1, ship.mass + .2);
      st.events.push({ e: 'bite', x: e.x, y: e.y });
    });
    for (let i = st.blobs.length - 1; i >= 0; i--) { const b = st.blobs[i]; if (!b.ref && dist(b.x, b.y, dr.x, dr.y) < dr.z) { st.events.push({ e: 'block', x: b.x, y: b.y }); st.blobs.splice(i, 1); } }
  } else ship.drone = null;
}

export function flytrapHunts(st, { dt, ship, shieldGem, shieldTier, eatable }) {
  if (shieldOf(shieldGem).traps) {
    const pod = ship.pod || (ship.pod = { a: ship.shieldA, len: 0, tid: 0, cool: 0 });
    pod.cool = Math.max(0, pod.cool - dt);
    const reach = podReach(st), baseArc = Math.min(SHIELD_ARC * 1.1, SHIELD_ARC * (.38 + .12 * (shieldTier - 1)) + ship.mass * SHIELD_ARC * .45);
    let target = pod.tid ? st.enemies.find(e => e.id === pod.tid) : null;
    if (target && (!eatable(target) || dist(target.x, target.y, ship.x, ship.y) > SHIELD_R + reach + 50 || Math.abs(adiff(Math.atan2(target.y - ship.y, target.x - ship.x), ship.shieldA)) > baseArc / 2 + .3)) target = null;
    if (!target && pod.cool <= 0 && pod.len < .05) {
      let bestDist = 1e9;
      st.enemies.forEach(e => { if (!eatable(e)) return; const d = dist(e.x, e.y, ship.x, ship.y); if (d > SHIELD_R + reach || d >= bestDist) return; if (Math.abs(adiff(Math.atan2(e.y - ship.y, e.x - ship.x), ship.shieldA)) > baseArc / 2 + .12) return; bestDist = d; target = e; });
      if (target) { pod.tid = target.id; pod.a = Math.atan2(target.y - ship.y, target.x - ship.x); }
    }
    if (target) {
      pod.tid = target.id;
      pod.a = lerpAngle(pod.a, Math.atan2(target.y - ship.y, target.x - ship.x), Math.min(1, dt * 9));
      pod.len = Math.min(1, pod.len + dt * (2.6 + .5 * shieldTier));
      const tipx = ship.x + Math.cos(pod.a) * (SHIELD_R + pod.len * reach), tipy = ship.y + Math.sin(pod.a) * (SHIELD_R + pod.len * reach);
      if (dist(tipx, tipy, target.x, target.y) < target.r + 14) { target.swallowed = .001; target.swallowAngle = adiff(pod.a, ship.shieldA); target.stun = 1; st.events.push({ e: 'grab', x: target.x, y: target.y }); pod.tid = 0; pod.hold = target.id; pod.cool = .7; }
    } else {
      const held = pod.hold ? st.enemies.find(e => e.id === pod.hold && e.swallowed > 0 && e.swallowed < 1) : null;
      if (held) { pod.a = Math.atan2(held.y - ship.y, held.x - ship.x); pod.len = clamp((dist(held.x, held.y, ship.x, ship.y) - SHIELD_R) / Math.max(1, reach), 0, 1); }
      else { pod.hold = 0; pod.len = Math.max(0, pod.len - dt * 3.5); }
      pod.tid = 0;
    }
  } else ship.pod = null;
}

export function flyBlobs(st, near) {
  const { dt, ship, shielded } = near;
  for (let i = st.blobs.length - 1; i >= 0; i--) {
    const b = st.blobs[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (blobIsDone(st, b, near)) { st.blobs.splice(i, 1); continue; }
    if (!b.ref && inLight(st, b.x, b.y)) { st.events.push({ e: 'fizz', x: b.x, y: b.y }); st.blobs.splice(i, 1); continue; }   // spit dies in a freed light, and in a lighthouse's
    if (!b.ref && shielded(b.x, b.y, 8)) { if (!shieldTurns(st, b, near)) st.blobs.splice(i, 1); continue; }
    if (dist(b.x, b.y, ship.x, ship.y) < SHIP_R + 7) { hurtShip(st, 0, 0, 0); st.blobs.splice(i, 1); }
  }
}

// burst into wisps, spent, stopped by rock, or sent back into a shadow
function blobIsDone(st, b, { dt, ship }) {
  if (b.goo && (b.life <= 0 || dist(b.x, b.y, ship.x, ship.y) < 100)) { hatchWisps(st, b); return true; }
  if (b.life <= 0 || solidAt(st, b.x, b.y)) return true;
  return !!b.ref && flyReflected(st, b, dt);
}

function hatchWisps(st, b) {
  const wisps = st.enemies.filter(z => z.type === 'wisp').length;
  for (let k = 0; k < 3 && wisps + k < 9; k++) { const a = Math.random() * TAU; spawnEnemy(st, 'wisp', b.x + Math.cos(a) * 18, b.y + Math.sin(a) * 18); }
  st.events.push({ e: 'burst', x: b.x, y: b.y, r: 40 });
}

// a reflected shot homes in on the nearest shadow. Says whether it struck one
function flyReflected(st, b, dt) {
  const target = nearestShadow(st, b.x, b.y);
  if (target) { const sp = Math.hypot(b.vx, b.vy) || 300, cur = Math.atan2(b.vy, b.vx), want = Math.atan2(target.y - b.y, target.x - b.x), turn = (1.5 + 1.5 * b.ref) * dt, na = cur + clamp(adiff(want, cur), -turn, turn); b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp; }
  if (b.hot) igniteNear(st, b.x, b.y, 6, b.ref);
  const hit = st.enemies.find(e => e.mode !== 'hide' && e.swallowed <= 0 && dist(e.x, e.y, b.x, b.y) < e.r + 7); if (!hit) return false;
  damageEnemy(st, hit, 1 + .5 * b.ref, b.x, b.y); hit.burn = Math.max(hit.burn, 1); if (b.hot) burst(st, b.x, b.y, 55 + 20 * b.ref, 1.2, hit);
  return true;
}

// a blob meets the shield: its gem may send it back. Anything else stops it. Says whether it flies on
function shieldTurns(st, b, near) {
  const an = Math.atan2(b.y - near.ship.y, b.x - near.ship.x), S = SHIELDS[near.shieldGem];
  if (S && S.turns) return S.turns(st, b, near, { an, nx: Math.cos(an), ny: Math.sin(an) });
  st.events.push({ e: 'block', x: b.x, y: b.y }); return false;
}
