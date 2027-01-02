/* Pillars: a firefly frozen in ice, out on open water. Shots wake one; then it thaws only while the ship holds its ground inside its warmth,
   and cools, slowly, while the ship is anywhere else. A siege comes at it from all sides for as long as it is lit. Thawed, it gives up what it
   held, and the thaw throws back whatever was crowding the ship. Numbers and sieges: ship/content/pillars.js.
   A pillar may hold a firefly, or be one of a guardian's (`of`): the Winter Mother has three great ones, and is the last one herself. */
import { TAU, clamp, dist, rnd } from '../../engine/math.js';
import { PILLAR, SIEGES } from '../content/pillars.js';
import { ETYPES, isGuardian, kindOf } from '../content/shadows.js';
import { FIREFLY } from '../content/tuning.js';
import { spawnEnemy } from './combat.js';
import { los, solidAt } from './sea.js';

const CROWD = 44;   // no siege adds to a sea that already holds so many shadows

// a pillar, frozen. `more` is what is its own: the firefly in it, or whose it is and what for
export const newPillar = (x, y, more) => ({ x, y, ff: -1, heat: 0, lit: false, free: false, woke: 0, t: 0, away: 0, sent: 0, siege: null, warmth: PILLAR.warmth, thaw: PILLAR.thaw, out: PILLAR.out, great: 0, ...more });

// the sea's own pillars, and the fireflies frozen in them, which come after every other firefly
export const seaPillars = (lv, before) => lv.pillars.map((p, i) => newPillar(p.x, p.y, { ff: before + i }));
export const frozenFireflies = lv => lv.pillars.map((p, i) => ({ id: 200 + i, x: p.x, y: p.y, status: FIREFLY.CAGED, ph: Math.random() * TAU, by: -1, pillar: i }));

const freeze = p => { p.lit = false; p.heat = 0; p.woke = 0; p.siege = null; };

// a shot that strikes a pillar is spent on the ice. Enough of them wake it. Says whether the shot struck
export function hitPillar(st, b) {
  const p = st.pillars.find(z => !z.free && !z.asleep && dist(b.x, b.y, z.x, z.y) < PILLAR.hit); if (!p) return false;
  st.events.push({ e: p.lit ? 'spark' : 'chip', x: b.x, y: b.y });
  if (!p.lit && (p.woke += b.dmg || 1) >= PILLAR.wake) wake(st, p);
  return true;
}

function wake(st, p) {
  p.lit = true; p.t = 0; p.away = 0; p.sent = 0; p.woke = 0;
  if (!p.great) { p.siege = SIEGES[Math.min(st.sieges || 0, SIEGES.length - 1)]; st.sieges = (st.sieges || 0) + 1; }
  st.events.push({ e: 'pillarlit', x: p.x, y: p.y, great: p.great });
}

// the next wave of a siege comes up all round the pillar, evenly, wherever there is open water between it and the pillar
function besiege(st, p) {
  const S = p.siege; if (!S) return;
  while (p.sent < S.waves.length && p.t >= S.waves[p.sent][0]) {
    const [, kind, n] = S.waves[p.sent++], a0 = Math.random() * TAU; if (st.enemies.length > CROWD) continue;
    for (let k = 0; k < n; k++) for (const reach of [1, .8, 1.2, .62]) {
      const a = a0 + k * TAU / n + rnd(-.2, .2), x = p.x + Math.cos(a) * p.out * reach, y = p.y + Math.sin(a) * p.out * reach;
      if (solidAt(st, x, y) || !los(st, x, y, p.x, p.y) || (st.arenaClosed && dist(x, y, st.arena.x, st.arena.y) > st.arena.r - 30)) continue;   // nor behind rock, where it would only be stuck
      const e = spawnEnemy(st, kind, x, y); if (kind === 'hunter') { e.mode = 'circle'; e.cool = rnd(1.5, 3); } break;
    }
    st.events.push({ e: 'siege', x: p.x, y: p.y, kind });
  }
  if (S.every && p.t >= S.every) { p.t -= S.every; p.sent = 0; }
}

// thawed: what it held is let go, and everything near is thrown back. The small things do not survive it
function thawed(st, p) {
  const { ship } = st, f = st.ff[p.ff];
  p.free = true; p.lit = false; p.heat = 1; p.siege = null;
  if (f && f.status === FIREFLY.CAGED) { f.status = FIREFLY.LOOSE; f.x = ship.x; f.y = ship.y; }   // loose, and on the ship: it is gathered in this same step
  st.enemies.forEach(e => {
    const d = dist(e.x, e.y, p.x, p.y); if (e.mode === 'hide' || isGuardian(e) || kindOf(e).rooted || d > PILLAR.burst + e.r) return;
    if (ETYPES[e.type].hp <= 1) { e.hp = 0; return; }
    e.vx = (e.x - p.x) / (d || 1) * 420; e.vy = (e.y - p.y) / (d || 1) * 420; e.stun = Math.max(e.stun, 1.2); if (e.mode === 'glide' || e.mode === 'dive') { e.mode = ''; e.modeT = 1.5; }
  });
  st.shake = Math.max(st.shake, .5); st.events.push({ e: 'thaw', x: p.x, y: p.y, great: p.great });
}

export function thawPillars(st, { dt, ship }) {
  if (!st.pillars.length) return;
  // a ship that went dark left its pillars to freeze over: the ones it had not finished
  if (st.pillarDarks !== st.stats.dark) { if (st.pillarDarks !== undefined) st.pillars.forEach(p => { if (!p.free && !p.great) freeze(p); }); st.pillarDarks = st.stats.dark; }
  for (const p of st.pillars) {
    if (p.free) continue;
    const f = st.ff[p.ff]; if (f && f.status !== FIREFLY.CAGED) { p.free = true; p.heat = 1; continue; }   // a journey picked back up with this one aboard
    if (!p.lit) continue;
    const inside = dist(ship.x, ship.y, p.x, p.y) < p.warmth;
    p.t += dt; p.away = inside ? 0 : p.away + dt;
    p.heat = clamp(p.heat + (inside ? dt / p.thaw : -dt * (p.cools ?? PILLAR.cools)), 0, 1);
    if (p.heat >= 1) { thawed(st, p); continue; }
    if (p.away > PILLAR.naps && p.heat <= 0 && !p.great) { freeze(p); st.events.push({ e: 'pillarcold', x: p.x, y: p.y }); continue; }
    besiege(st, p);
  }
}
