/* What only one gem does. Numbers are in ship/content/gems.js; here is the rest, by gem. A gem with nothing special needs no entry.

   HELMS    wake      behind a moving ship                          burns    during a dash
   LIGHTS   strikes   a shot has hit a shadow                       ends     it is spent, or stopped by rock            hitsRock   it is stopped by rock
   SHIELDS  turns     a blob meets the shield; true if it flies on  meets    a shadow is pushed off by the shield       digested   a swallowed shadow is gone
            works     every step */
import { dist, rnd } from '../../engine/math.js';
import { ETYPES } from '../content/shadows.js';
import { SHIELD_R, SHIP_MAX } from '../content/tuning.js';
import { addTorch, addWeb, burst, damageEnemy, flakShards, igniteNear, nearestShadow } from './combat.js';

export function dropChunk(st, chunk) { st.chunks.push({ id: st.nextId++, ...chunk }); if (st.chunks.length > 30) st.chunks.shift(); }

// flint or burrs, thrown out astern
function dropAstern(st, sp, dt, every, chunk) {
  const { ship } = st; if (sp <= 60) return;
  ship.chaffT -= dt; if (ship.chaffT > 0) return;
  const a = Math.atan2(ship.vy, ship.vx) + Math.PI; ship.chaffT = every;
  dropChunk(st, { x: ship.x + Math.cos(a) * 34, y: ship.y + Math.sin(a) * 34, vx: Math.cos(a + rnd(-.5, .5)) * 40, vy: Math.sin(a + rnd(-.5, .5)) * 40, ...chunk });
}

export const HELMS = {
  metal: { wake(st, sp, dt, T) { dropAstern(st, sp, dt, 1.1 / T, { life: 6 + 2 * T, dmg: T >= 3 ? 3 : 2, barb: 0 }); } },
  caltrops: { wake(st, sp, dt, T) { dropAstern(st, sp, dt, .9 / T, { life: 9, dmg: .5, barb: T }); } },
  mire: {
    // dew
    wake(st, sp, dt, T) {
      const { ship } = st; if (sp <= 40) return;
      ship.slimeT -= dt; if (ship.slimeT > 0) return;
      ship.slimeT = .16; const life = 2.2 + .6 * T; st.slime.push({ id: st.nextId++, x: ship.x - ship.vx * .08, y: ship.y - ship.vy * .08, life, life0: life, r: 24 + 3 * T, dps: .5 + .4 * T, nap: false, ct: T }); if (st.slime.length > 40) st.slime.shift();
    },
  },
  comet: {
    // hot stones
    burns(st, dt, T) {
      const { ship } = st; ship.chaffT -= dt;
      if (ship.chaffT <= 0) { ship.chaffT = .06; dropChunk(st, { x: ship.x - ship.vx * .03, y: ship.y - ship.vy * .03, vx: rnd(-30, 30), vy: rnd(-30, 30), life: 2.6 + .6 * T, dmg: 1.2 + .4 * T, hot: true }); }
      igniteNear(st, ship.x, ship.y, 20, T);
    },
  },
};

const emberBursts = (st, b, except) => burst(st, b.x, b.y, 70 + 22 * b.tier, 2, except);
export const LIGHTS = {
  ember: { strikes: emberBursts, hitsRock(st, b) { emberBursts(st, b, null); } },
  net: {
    strikes(st, b, e) { addWeb(st, e.x, e.y, b.tier); e.stuck = Math.max(e.stuck || 0, e.type === 'boss' ? .25 : .9); e.webT = b.tier; },
    ends(st, b, x, y) { addWeb(st, x, y, b.tier); },
  },
  ice: {
    // colder with every hit: slow, and at the third it stands still for a moment
    strikes(st, b, e) { e.chill = (e.slow > 0 && e.chill || 0) + 1; e.slow = Math.max(e.slow, 1.6 + .4 * b.tier); e.cold = true; if (e.chill < 3) return; e.chill = 0; e.stun = Math.max(e.stun, (e.type === 'boss' ? .2 : .7) + .15 * b.tier); st.events.push({ e: 'freeze', x: e.x, y: e.y }); },
  },
  flare: {
    strikes(st, b, e) { if (ETYPES[e.type].heavy) addTorch(st, b.x, b.y, b.tier); else { e.flare = 3.5 + b.tier; e.flareCt = b.tier; st.events.push({ e: 'lantern', x: e.x, y: e.y }); } },
    ends(st, b, x, y) { addTorch(st, x, y, b.tier); },
  },
  flak: {
    strikes(st, b, e) { flakShards(st, b, b.x, b.y); e.burn = Math.max(e.burn, 1); },
    ends(st, b, x, y) { flakShards(st, b, x, y); },
  },
  mire: {
    strikes(st, b, e) { const R = 100 + 30 * b.tier; st.enemies.forEach(o => { if (o !== e && o.mode !== 'hide' && dist(o.x, o.y, e.x, e.y) < R) { o.slow = Math.max(o.slow, 2.2); if (b.tier >= 3) damageEnemy(st, o, 1); } }); e.slow = Math.max(e.slow, 2.5 + .5 * b.tier); st.events.push({ e: 'glob', x: b.x, y: b.y, r: R }); },
  },
};

// flown into a shadow: the harder the faster. at: how it lies from the ship
function ram(st, e, { ax, ay }, { ship, shieldTier, shipSpeed }) {
  const hurt = .6 + .5 * shieldTier + shipSpeed / SHIP_MAX * (1 + .6 * shieldTier); damageEnemy(st, e, e.type === 'boss' ? hurt * .4 : hurt, ship.x + ax * SHIELD_R, ship.y + ay * SHIELD_R);
  e.vx = ax * 360; e.vy = ay * 360; st.events.push({ e: 'spike', x: ship.x + ax * SHIELD_R, y: ship.y + ay * SHIELD_R });
}
const toRim = (b, ship, { nx, ny }) => { b.x = ship.x + nx * (SHIELD_R + 12); b.y = ship.y + ny * (SHIELD_R + 12); };
const thinner = { turns(st, b, { ship }) { ship.mass = Math.max(0, ship.mass - .22); st.events.push({ e: 'block', x: b.x, y: b.y }); return false; } };   // a shot costs the flytrap some of what it ate

export const SHIELDS = {
  ember: {
    // aims it at a shadow
    turns(st, b, { ship, shieldTier }, rim) { const target = nearestShadow(st, b.x, b.y), ta = target ? Math.atan2(target.y - b.y, target.x - b.x) : rim.an; b.vx = Math.cos(ta) * 300; b.vy = Math.sin(ta) * 300; b.ref = shieldTier; b.life = 3; toRim(b, ship, rim); st.events.push({ e: 'mirror', x: b.x, y: b.y }); return true; },
    meets(st, e, at, { shieldTier }) { damageEnemy(st, e, .4 * shieldTier, e.x, e.y); e.burn = Math.max(e.burn, 1.2 + .6 * shieldTier); },
  },
  metal: {
    // bounces it
    turns(st, b, { ship }, rim) { const { nx, ny } = rim, dot = b.vx * nx + b.vy * ny; b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; toRim(b, ship, rim); b.life = Math.min(b.life, 1.2); b.ref = 0.0001; st.events.push({ e: 'block', x: b.x, y: b.y }); return true; },
    meets: ram,
  },
  forge: {
    // melts it to slag
    turns(st, b, { shieldTier }) { st.slime.push({ id: st.nextId++, x: b.x, y: b.y, life: 2.6, life0: 2.6, r: 24 + 4 * shieldTier, dps: 1.4 + .5 * shieldTier, hot: true }); if (st.slime.length > 40) st.slime.shift(); st.events.push({ e: 'slag', x: b.x, y: b.y }); return false; },
    meets(st, e, at, near) { const { shieldTier } = near; ram(st, e, at, near); burst(st, e.x, e.y, 55 + 25 * shieldTier, .8 + .4 * shieldTier, e); e.burn = Math.max(e.burn, 1.5 + .5 * shieldTier); },
  },
  ice: { meets(st, e, at, { shieldTier }) { e.slow = Math.max(e.slow, 1.5 + .5 * shieldTier); e.cold = true; } },
  mire: thinner,
  gut: {
    ...thinner,
    // every meal comes back out as a fireball. an: where on the shield it was eaten
    digested(st, e, an, { ship, shieldTier }) {
      let target = null, bestDist = 1e9; st.enemies.forEach(o => { if (o === e || o.mode === 'hide' || o.hp <= 0 || o.swallowed > 0) return; const dd = dist(o.x, o.y, ship.x, ship.y); if (dd < bestDist) { bestDist = dd; target = o; } });
      const ta = target ? Math.atan2(target.y - e.y, target.x - e.x) : an;
      st.blobs.push({ id: st.nextId++, x: ship.x + Math.cos(an) * (SHIELD_R + 14), y: ship.y + Math.sin(an) * (SHIELD_R + 14), vx: Math.cos(ta) * 320, vy: Math.sin(ta) * 320, life: 3, ref: shieldTier, hot: true });
      st.events.push({ e: 'spitfire', x: e.x, y: e.y });
    },
  },
};
