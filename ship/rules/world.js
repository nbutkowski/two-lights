/* What the sea gives: fireflies, gems, crystals, doors, moss, and the nest. */
import { dist, lerp } from '../../engine/math.js';
import { seaDef } from '../content/journey.js';
import { CELL, CP_R, FF_PICK_R, FIREFLY, HOLD_MAX, LIGHT_MAX, TIMED } from '../content/tuning.js';
import { spawnEnemy } from './combat.js';
import { finishSea } from './log.js';
import { say, scene } from './story.js';

export function gatherFireflies(st, { dt, ship }) {
  st.ff.forEach((f, i) => {
    if (f.status === FIREFLY.LOOSE) {
      if (dist(f.x, f.y, ship.x, ship.y) < FF_PICK_R) { f.status = FIREFLY.ABOARD; st.events.push({ e: 'firefly', x: f.x, y: f.y, n: st.ff.filter(z => z.status === FIREFLY.ABOARD).length }); if (f.heart) st.events.push({ e: 'heart', x: f.x, y: f.y }); }
    } else if (f.status === FIREFLY.ABOARD) {
      // aboard: a loose swarm. Each keeps an orbit of its own (some one way round, some the other, breathing in and out) and hangs back by its own
      // amount when the ship moves, so a ship at speed trails them like a comet's tail and a ship at rest wears them like a halo
      const k = i % 5, dir = i % 2 ? 1 : -1, ang = f.ph + st.time * dir * (.9 + k * .22), rad = 46 + ((i * 7) % 5) * 7 + Math.sin(st.time * 1.7 + f.ph * 3) * 7, lag = .05 + k * .03;
      const tx = ship.x - ship.vx * lag + Math.cos(ang) * rad, ty = ship.y - ship.vy * lag + Math.sin(ang) * rad * .84;
      const s = Math.min(1, dt * (7 - k * .7)); f.x = lerp(f.x, tx, s); f.y = lerp(f.y, ty, s);
    }
  });
  const got = st.ff.filter(f => f.status === FIREFLY.ABOARD).length;
  if (got === 1 && !st.said.first) { st.said.first = 1; say(st, seaDef(st.sea).story.first); }
  if (got * 2 >= st.ff.length && st.ff.length && !st.said.half && got < st.ff.length) { st.said.half = 1; say(st, 'half'); }
  if (got === st.ff.length && st.ff.length && !st.said.all) { st.said.all = 1; st.calm = { ids: [seaDef(st.sea).story.all], t: 0 }; }
  if (st.calm) { st.calm.t += dt; if (st.calm.t > .8 && (st.calm.t > 7 || !st.enemies.some(e => !e.lurk && e.hp > 0 && e.mode !== 'hide' && e.mode !== 'sleep' && e.mode !== 'closed' && dist(e.x, e.y, ship.x, ship.y) < 560))) { scene(st, st.calm.ids); st.calm = null; } }
  return got;
}

export function gatherGems(st, { dt, ship, lv }) {
  /* gems: placed pickups and drops */
  lv.gems.forEach((g, i) => { if (!st.gemTaken[i] && dist(g.x, g.y, ship.x, ship.y) < FF_PICK_R) { if (st.hold.length >= HOLD_MAX) return; st.gemTaken[i] = true; st.hold.push(g.k); st.events.push({ e: 'gem', k: g.k, x: g.x, y: g.y }); } });
  for (let i = st.drops.length - 1; i >= 0; i--) { const d = st.drops[i]; d.t += dt; if (dist(d.x, d.y, ship.x, ship.y) < FF_PICK_R && st.hold.length < HOLD_MAX) { st.hold.push(d.k); st.events.push({ e: 'gem', k: d.k, x: d.x, y: d.y }); st.drops.splice(i, 1); } }
}

// a crystal is lit, if it is not yet: the ship will wake there, and has a light back
export function lightCrystal(st, i) {
  const c = st.lv.checkpoints[i], { ship } = st; if (!c || st.cps[i]) return;
  st.cps[i] = true; st.cp = { x: c.x, y: c.y }; st.events.push({ e: 'checkpoint', x: c.x, y: c.y }); if (ship.light < LIGHT_MAX) ship.light = Math.min(LIGHT_MAX, ship.light + 1);
}

export function lightCrystals(st, { ship, lv }) {
  lv.checkpoints.forEach((c, i) => { if (dist(c.x, c.y, ship.x, ship.y) < CP_R) lightCrystal(st, i); });
}

export function workDoors(st, { dt, ship, lv }) {
  // a timed gate the ship has made it through stays open for good: nobody gets shut in on the far side
  lv.doors.forEach(d => { if (!TIMED[d.g] || !st.doorOpen[d.g] || st.latch[d.g] || dist((d.c + .5) * CELL, (d.r + .5) * CELL, ship.x, ship.y) > CELL * .8) return; st.latch[d.g] = 1; lv.beacons.forEach((bc, k) => { if (bc.g === d.g) st.beacon[k] = 1; }); st.events.push({ e: 'doorlatch', g: d.g }); });
  lv.beacons.forEach((bc, k) => { if (!bc.timed || st.latch[bc.g]) return; st.beacon[k] = Math.max(0, st.beacon[k] - dt * .08); });
  Object.keys(TIMED).forEach(tg => { const any = lv.beacons.some(bc => bc.g === tg); if (!any) return; const o = lv.beacons.some((bc, k) => bc.g === tg && st.beacon[k] >= .6); if (o !== st.doorOpen[tg]) { st.doorOpen[tg] = o; st.events.push({ e: o ? 'door' : 'doorshut', g: tg }); } });
}

// the middle of the door that those beacons open, or null when there is no such door
export function doorMiddle(lv, g) {
  const cells = lv.doors.filter(d => d.g === g); if (!cells.length) return null;
  return { x: (cells.reduce((s, d) => s + d.c, 0) / cells.length + .5) * CELL, y: (cells.reduce((s, d) => s + d.r, 0) / cells.length + .5) * CELL };
}

// which beacon stands there, or -1
export function beaconAt(lv, x, y) { return lv.beacons.findIndex(b => dist(b.x, b.y, x, y) < CELL / 2); }

// the other beacons of the same door as beacon `lit` that are still dark, the nearest to `from` first. charge: how lit each beacon is, 0 to 1
export function darkBeacons(lv, charge, lit, from) {
  const g = lv.beacons[lit].g;
  return lv.beacons.filter((b, i) => i !== lit && b.g === g && !(charge[i] >= 1)).sort((a, b) => dist(a.x, a.y, from.x, from.y) - dist(b.x, b.y, from.x, from.y));
}

export function wakeGrowths(st, { dt, ship, lv }) {
  lv.moss.forEach((m, i) => { st.moss[i] = Math.max(0, st.moss[i] - dt); if (st.moss[i] <= 0 && ship.light < LIGHT_MAX && dist(m.x, m.y, ship.x, ship.y) < 70) { st.moss[i] = 28; ship.light++; ship.regen = 0; st.events.push({ e: 'moss', x: m.x, y: m.y }); } });
  lv.spores.forEach((sp, i) => { if (!st.spores[i] && dist(sp.x, sp.y, ship.x, ship.y) < 280) { st.spores[i] = true; const e = spawnEnemy(st, 'spore', sp.x, sp.y); e.mode = 'beep'; e.cool = 3.2; st.events.push({ e: 'beep', x: sp.x, y: sp.y }); } });
}

export function openNest(st, got, { ship, lv }) {
  const wasOpen = st.nestOpen;
  st.nestOpen = got === st.ff.length && st.bossDead && st.phase === 'play';   // a guardian whose fall is an ending of its own opens no nest
  if (st.nestOpen && !wasOpen) { st.events.push({ e: 'nest' }); say(st, 'nest'); }
  if (st.nestOpen) {
    const c = Math.floor(ship.x / CELL), r = Math.floor(ship.y / CELL);
    if (st.phase === 'play' && lv.nest.some(n => n.c === c && n.r === r)) { st.phase = 'complete'; st.completeT = 7; finishSea(st); st.events.push({ e: 'complete' }); }
  }
}
