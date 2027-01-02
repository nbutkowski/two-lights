/* What a climb has that no other sea has: its locks, and its dusk. A lock is the door between two stretches. It opens when every firefly below it
   is aboard, and shuts behind the ship once the ship is clear of it. Nothing of this is kept: it all follows from where the ship and the fireflies are,
   so a ship that is ever below a lock again finds it open. */
import { locksOf } from '../content/climb.js';
import { seaDef } from '../content/journey.js';
import { CELL, FIREFLY, SHIP_R } from '../content/tuning.js';
import { lightCrystal } from './world.js';

const CLIMBS = new WeakMap();
// the locks of this sea, from the bottom up, each with the top and bottom of its door; and between which heights the water is dim
function climbOf(lv) {
  if (!CLIMBS.has(lv)) {
    const def = seaDef(lv.sea), locks = [...locksOf(def)].map(g => { const rows = lv.doors.filter(d => d.g === g).map(d => d.r); return { g, top: Math.min(...rows) * CELL, bottom: (Math.max(...rows) + 1) * CELL }; });
    const [from, to] = (def.dusk || []).map(g => locks.find(L => L.g === g));
    CLIMBS.set(lv, { locks, dusk: from && to ? { below: from.top, above: to.bottom } : null });
  }
  return CLIMBS.get(lv);
}

// is there a shut lock between the ship and this place?
export const beyondLock = (st, p) => climbOf(st.lv).locks.some(L => !st.doorOpen[L.g] && (p.y < L.top) !== (st.ship.y < L.top));

export function workLocks(st, { ship, lv }) {
  const { locks, dusk } = climbOf(lv);
  for (const L of locks) {
    const passed = ship.y < L.top - SHIP_R - 2, open = !passed && st.ff.every(f => f.y < L.bottom || f.status === FIREFLY.ABOARD);
    if (open === st.doorOpen[L.g]) continue;
    st.doorOpen[L.g] = open;
    if (open) st.events.push({ e: 'door', g: L.g });
    else if (passed) { st.events.push({ e: 'lockshut', g: L.g }); lightCrystal(st, lv.checkpoints.findIndex(c => c.y < L.top && c.y > L.top - 2 * CELL)); }
  }
  if (dusk) st.dim = ship.y < dusk.below && ship.y > dusk.above;
}
