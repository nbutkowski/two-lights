/* What the ship and the shadows do to each other: harm, traps, light, and new shadows. */
import { TAU, dist, rnd } from '../../engine/math.js';
import { BOSS_DEF, ETYPES, isGuardian, kindOf } from '../content/shadows.js';
import { CELL, FREED_R, INVUL } from '../content/tuning.js';
import { inLighthouseLight } from './lighthouses.js';
import { los, solidAt } from './sea.js';

export function igniteSlime(st, sl, ct) { if (!sl.nap || sl.lit) return; sl.lit = true; sl.life = sl.life0 = 1.5 + .2 * (ct || 1); sl.dps = 4 + 2 * (ct || 1); sl.spread = .09; sl.r = sl.r * 1.3; st.events.push({ e: 'ignite', x: sl.x, y: sl.y }); }
export function igniteNear(st, x, y, extra, ct) { for (const sl of st.slime) if (sl.nap && !sl.lit && dist(sl.x, sl.y, x, y) < sl.r + (extra || 0)) igniteSlime(st, sl, ct); }

export function damageEnemy(st, e, dmg, x, y) {
  if (e.mode === 'hide' || e.hp <= 0 || e.heart || e.lurk || e.sink > .5) return;   // nothing hurts an open heart, a guardian still sunk in the nest, or one gone under
  const wings = basker(st, e);   // a guardian that basks: shut, a shot on it or its limbs only warms it; open, a shot on it lands on the limb it is nearest
  if (wings && !wingsOpen(wings)) { wings.lit = (wings.lit || 0) + dmg; st.events.push({ e: 'warm', x: x === undefined ? e.x : x, y: y === undefined ? e.y : y }); return; }
  if (wings === e) { const sx = x === undefined ? e.x : x, sy = y === undefined ? e.y : y, limb = limbsOf(st, e).reduce((a, z) => !a || dist(z.x, z.y, sx, sy) < dist(a.x, a.y, sx, sy) ? z : a, null); if (limb) return damageEnemy(st, limb, dmg, x, y); }
  if (kindOf(e).shell && e.crack <= 0) dmg *= .12;          // armoured until a blocked charge cracks it
  const K = kindOf(e);
  if (cloaked(st, e)) { st.events.push({ e: 'sink', x: x === undefined ? e.x : x, y: y === undefined ? e.y : y }); return; }   // the shot is gone into the dark
  if (K.maw) dmg *= e.mode !== 'open' ? K.maw.shut ?? .25 : e.reel > 0 ? K.maw.soft : 1;   // tough while the maw is shut, and soft while it reels
  if (K.shut !== undefined && e.mode !== (K.opens || 'sing')) dmg *= K.shut;   // and a trumpet until it sings, a cold lamp until it is soft
  if (K.rime && e.hp <= floorOf(st, e)) dmg = 0;   // rimed: nothing gets through while its limbs keep it whole
  if (K.loosens && !(e.crack > 0)) dmg = 0;                 // and a plate until it is loose
  if (dmg <= 0) { st.events.push({ e: 'clank', x: x === undefined ? e.x : x, y: y === undefined ? e.y : y }); return; }
  if (e.type === 'spore' && e.mode === 'bloom') return;            // too late once it has bloomed
  if (isGuardian(e) && e.exposed > 0) dmg *= 3;
  if (e.stuck > 0) dmg *= isGuardian(e) ? 1.25 : 1.8;                         // wrapped in web: everything bites deeper
  if (isGuardian(e) && e.roar > 0) dmg *= .1;                                 // roaring: nothing much gets through
  e.hp -= dmg; e.flash = .14;
  e.hp = Math.max(e.hp, floorOf(st, e));
  if (e.type === 'magpie' && e.mode !== 'flee') { e.mode = 'flee'; e.fleeT = 1.2; }
  st.events.push({ e: 'spark', x: x === undefined ? e.x : x, y: y === undefined ? e.y : y });
}

export function spawnEnemy(st, type, x, y) {
  const t = ETYPES[type];
  const e = { id: st.nextId++, type, x, y, vx: 0, vy: 0, hp: t.hp, r: t.r, flash: 0, stun: 0, t: Math.random() * TAU, cool: rnd(1, 2.5), wob: Math.random() * TAU, sx: x, sy: y, mode: '', mouth: 0, slow: 0, burn: 0, swallowed: 0, crack: 0, face: 0, exposed: 0 };
  st.enemies.push(e); return e;
}

// somewhere for a guardian to come back up: near the ship, clear of the bark, in sight of it, inside the ring
export function bossSpot(st, e, ang, R) {
  const sh = st.ship, A = st.arena && st.arenaClosed ? st.arena : null, q = e.r * .8;
  for (let k = 0; k < 16; k++) {
    const a = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .42, rr = R * (k < 9 ? 1 : .72), x = sh.x + Math.cos(a) * rr, y = sh.y + Math.sin(a) * rr;
    if (A && dist(x, y, A.x, A.y) > A.r - e.r) continue;
    if (solidAt(st, x, y) || solidAt(st, x + q, y) || solidAt(st, x - q, y) || solidAt(st, x, y + q) || solidAt(st, x, y - q)) continue;
    if (!los(st, x, y, sh.x, sh.y) || (kindOf(e).cloak && inLight(st, x, y, e.r))) continue;
    return [x, y];
  }
  return null;
}

// is this place in a freed light that is burning? Takes the rules' sea or a view of it
export const inFreedLight = (st, x, y, pad = 0) => (st.freed || []).some(f => !(f.out > 0) && dist(f.x, f.y, x, y) < FREED_R + pad);
// or in any light that does what a freed light does: a freed light, or a lighthouse that is lit
export const inLight = (st, x, y, pad = 0) => inFreedLight(st, x, y, pad) || inLighthouseLight(st, x, y, pad);
// a cloak comes off in a light, and off whatever reels from a charge that went wrong. It holds again once the lights freed so far have done all they can,
// or once its wearer has been burnt as much as it will stand at one go (`keeps`: down to what),
// and it is drawn close while its wearer charges and once a charge has landed (`wrapped`: until when): only a charge that goes wrong opens it
export const cloaked = (st, e) => !!kindOf(e).cloak && (e.hp <= floorOf(st, e) || e.hp <= e.keeps || e.mode === 'charge' || e.wrapped > st.time || !(e.mode === 'stun' || inLight(st, e.x, e.y)));

// a guardian that basks has its wings open while it basks, and while it reels
export const wingsOpen = m => m.mode === 'bask' || m.mode === 'stun';
// the guardian that basks, if this is one or a limb of one
const basker = (st, e) => { const m = e.of === undefined ? e : st.enemies.find(z => z.id === e.of); return m && kindOf(m).basks ? m : null; };

// the limbs of a guardian that still stand
export const limbsOf = (st, e) => st.enemies.filter(z => z.of === e.id && z.hp > 0 && !ETYPES[z.type].lit);   // a stump is not one
// how low it can be brought for now: each limb lost frees a share of its strength, and the last share is free once it has stopped reeling from the last limb
export function floorOf(st, e) {
  const K = kindOf(e); if (!K.floor) return 0;
  const left = limbsOf(st, e).length; return left || e.reel > 0 ? Math.max(e.rimed || 0, K.hp * (K.floor + (1 - K.floor) * left / K.limbs.jobs.length)) : e.least || 0;   // `rimed`: the rime has closed over it higher than that; `least`: as low as its own mind lets it be brought in one go
}

export function spawnRing(st, type, n, delay) { for (let i = 0; i < n; i++) st.queue.push({ type, t: delay * i }); }

// the guardian rises at the nest and waits there, half-sunk and untouchable, until the ship comes into the ring.
// again: the guardian that was here when a ship went dark in the ring. A light that was freed stays free and its cage stays open, and what the lights before the last one burnt stays burnt
export function riseBoss(st, again) {
  const { lv } = st, kind = lv.bossKind, D = BOSS_DEF[kind];
  const e = spawnEnemy(st, 'boss', lv.boss.x, lv.boss.y); e.variant = kind; e.r = D.r; e.hp = D.hp; e.lurk = true; e.phase = 1; if (D.maw) { e.mode = 'closed'; e.cool = 3; }
  // its limbs stand where the lair has places for them, or else in a ring round it
  if (again) st.freed.forEach(f => { f.out = 0; }); else st.freed.length = 0;
  if (D.limbs) D.limbs.jobs.forEach((job, k) => { if (st.freed.some(f => f.room === job)) return; const a = Math.PI / 2 + k * TAU / D.limbs.jobs.length, at = lv.limbs[k] || { x: e.x + Math.cos(a) * D.limbs.out, y: e.y + Math.sin(a) * D.limbs.out }; Object.assign(spawnEnemy(st, D.limbs.type, at.x, at.y), { job, of: e.id, lurk: true, cool: 0 }); });
  if (again && st.freed.length) e.rose = st.freed.length;   // how many of its lights were already free when it rose
  if (again && st.freed.length) e.hp = Math.max(again.hp || 0, D.hp * (1 - (1 - D.floor) * (st.freed.length - 1) / D.limbs.jobs.length));
  const way = solidAt(st, lv.boss.x, lv.boss.y + 900) ? -1 : 1;   // the way in is from below, or from above in a sea that is flown downward
  st.arena = { x: lv.boss.x, y: lv.boss.y - 90, r: 720, ex: lv.boss.x, ey: lv.boss.y + 900 * way }; st.arenaClosed = false;
  return e;
}

export function pickSpawnPoint(st, minD = 500, maxD = 820) {
  const { ship, lv } = st; let best = null;
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * TAU, d = rnd(minD, maxD), p = [ship.x + Math.cos(a) * d, ship.y + Math.sin(a) * d];
    if (p[0] < CELL || p[1] < CELL || p[0] > lv.W - CELL || p[1] > lv.H - CELL) continue;
    if (solidAt(st, p[0], p[1]) || solidAt(st, p[0] + 30, p[1]) || solidAt(st, p[0] - 30, p[1]) || solidAt(st, p[0], p[1] + 30) || solidAt(st, p[0], p[1] - 30)) continue;
    return p;
  }
  for (let i = 0; i < 40; i++) {
    const p = lv.open[Math.floor(Math.random() * lv.open.length)];
    if (solidAt(st, p[0], p[1])) continue;
    const d = dist(p[0], p[1], ship.x, ship.y);
    if (d > minD && d < maxD) return p;
    if (d > minD * .8 && (!best || Math.abs(d - (minD + maxD) / 2) < Math.abs(best.d - (minD + maxD) / 2))) best = { p, d };
  }
  return best ? best.p : null;
}

// Steer an enemy toward a point, returning a unit-ish direction. Avoids walls a little by probing ahead.
export function seek(st, e, tx, ty) {
  let dx = tx - e.x, dy = ty - e.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  const ax = e.x + dx * (e.r + 40), ay = e.y + dy * (e.r + 40);
  if (solidAt(st, ax, ay)) { // slide along the wall: try the two perpendiculars
    const l = [-dy, dx], r = [dy, -dx];
    const lf = !solidAt(st, e.x + l[0] * (e.r + 40), e.y + l[1] * (e.r + 40)), rf = !solidAt(st, e.x + r[0] * (e.r + 40), e.y + r[1] * (e.r + 40));
    if (lf && (!rf || (e.id % 2))) return { x: l[0] * .9 + dx * .3, y: l[1] * .9 + dy * .3 };
    if (rf) return { x: r[0] * .9 + dx * .3, y: r[1] * .9 + dy * .3 };
  }
  return { x: dx, y: dy };
}

// for a mind: this shadow stays where it is, at once and not by drifting to a stop
export const still = go => { go.tx = go.ty = 0; go.lock = true; };

export function addWeb(st, x, y, ct) { if (solidAt(st, x, y)) return; st.webs.push({ id: st.nextId++, x, y, life: 7 + 2.5 * (ct || 1), life0: 7 + 2.5 * (ct || 1), ct: ct || 1 }); if (st.webs.length > 14) st.webs.shift(); st.events.push({ e: 'web', x, y }); }
export function addTorch(st, x, y, ct) { st.torches.push({ id: st.nextId++, x, y, life: 5 + 2 * (ct || 1), life0: 5 + 2 * (ct || 1) }); if (st.torches.length > 5) st.torches.shift(); st.events.push({ e: 'torch', x, y }); }

export function flakShards(st, b, x, y) {
  const a0 = Math.atan2(b.vy, b.vx), n = 5 + 2 * (b.tier || 1);
  for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * (1.1 / (n - 1)) + rnd(-.05, .05); st.bullets.push({ id: st.nextId++, x, y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, life: .3 + .05 * (b.tier || 1), a, k: 'shard', tier: b.tier, dmg: .7 }); }
  st.events.push({ e: 'burst', x, y, r: 30 });
}

export function nearestShadow(st, x, y) {
  let best = null, bestDist = 1e9; st.enemies.forEach(e => { if (e.mode === 'hide') return; const d = dist(e.x, e.y, x, y); if (d < bestDist) { bestDist = d; best = e; } });
  return best;
}

// the lure: shadows nearby go for a flare lantern or a wall torch instead of the ship
export function lureFor(st, e) {
  let best = null, bestDist = 330;
  st.torches.forEach(tc => { const d = dist(tc.x, tc.y, e.x, e.y); if (d < bestDist) { bestDist = d; best = tc; } });
  st.enemies.forEach(o => { if (o !== e && o.flare > 0) { const d = dist(o.x, o.y, e.x, e.y); if (d < bestDist) { bestDist = d; best = o; } } });
  return best;
}

export function lightNear(st, x, y, R) { return st.torches.some(tc => dist(tc.x, tc.y, x, y) < R) || st.enemies.some(o => o.flare > 0 && dist(o.x, o.y, x, y) < R); }

// a guardian crosses into a new phase: it roars, shrugs the ship off, and for a breath nothing hurts it
export function bossPhase(st, e) {
  const D = kindOf(e), f = e.hp / D.hp, ph = f < D.desperate ? 3 : f < D.wounded ? 2 : 1;
  if (ph <= (e.phase || 1)) return false;
  e.phase = ph; e.roar = 1.1; e.exposed = 0; e.tele = 0; if (e.mode === 'charge' || e.mode === 'windup') { e.mode = ''; e.modeT = 0; }
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: ph, x: e.x, y: e.y });
  const sh = st.ship, d = dist(e.x, e.y, sh.x, sh.y) || 1; sh.vx += (sh.x - e.x) / d * 240; sh.vy += (sh.y - e.y) / d * 240;
  return true;
}

export function burst(st, x, y, R, dmg, except) {
  st.enemies.forEach(e => { if (e !== except && e.mode !== 'hide' && dist(e.x, e.y, x, y) < R + e.r) { damageEnemy(st, e, dmg, e.x, e.y); e.burn = Math.max(e.burn, .8); } });
  st.events.push({ e: 'burst', x, y, r: R });
}

export function hurtShip(st, ax, ay, knock, force) {
  const ship = st.ship;
  if (ship.inv > 0 && !force) return;
  ship.light--; ship.inv = INVUL; ship.regen = 0; st.shake = .6; st.hurtT = .5; st.stats.hurt++; st.events.push({ e: 'hurt', x: ship.x, y: ship.y });
  ship.vx += ax * -knock; ship.vy += ay * -knock;
}
