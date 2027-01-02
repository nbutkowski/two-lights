/* The lighthouses of the Night Sea. Each stands dark until it is shot, as a beacon is. Lit, it burns as a freed light does: spit dies in its
   light, a cloak comes off there, and nothing hides. It gives the lantern a light back, shows the way to the two lighthouses nearest it,
   and is where a ship that goes dark wakes.
   Those behind the lair are within the Big Dark's breath: with a ship in its light, one of them gutters, and a pall puts it out for a while. */
import { dist } from '../../engine/math.js';
import { FREED_R, LIGHT_MAX, PALL } from '../content/tuning.js';
import { solidAt } from './sea.js';

const WAKES = 80;          // how far below a lighthouse a ship that went dark wakes
const GUTTERS_AFTER = 8;   // how long a ship can stand in the light of a lighthouse in its breath before the pall comes

// is this lighthouse burning? Takes the rules' sea or a view of it. k: its place among the beacons
export const burns = (st, k) => !!st.lv.beacons[k].lighthouse && st.beacon[k] >= 1 && !((st.lighthouses[k] || {}).out > 0);
// is this place in the light of a lighthouse that is burning?
export const inLighthouseLight = (st, x, y, pad = 0) => st.lv.beacons.some((b, k) => b.lighthouse && dist(b.x, b.y, x, y) < FREED_R + pad && burns(st, k));

// the shot that lit it: the lantern has a light back, and a ship that goes dark from now on wakes beside it
export function lightLighthouse(st, k) {
  const { ship } = st, b = st.lv.beacons[k];
  if (ship.light < LIGHT_MAX) { ship.light++; ship.regen = 0; }
  st.cp = solidAt(st, b.x, b.y + WAKES) ? { x: b.x, y: b.y } : { x: b.x, y: b.y + WAKES };
  st.events.push({ e: 'lighthouse', x: b.x, y: b.y });
}

// the Big Dark has run: every lighthouse in its sea burns, and none of them gutters again
export function lightEveryLighthouse(st) {
  st.lv.beacons.forEach((b, k) => { if (!b.lighthouse) return; st.beacon[k] = 1; Object.assign(st.lighthouses[k], { out: 0, breath: 0, since: 0 }); });
}

// a pall comes back off by itself. While the Big Dark is in its lair, a lighthouse in its breath gutters for a ship that stands in its light
export function lighthousesBurn(st, { dt, ship }) {
  st.lv.beacons.forEach((b, k) => {
    if (!b.lighthouse) return;
    const h = st.lighthouses[k]; h.out = Math.max(0, h.out - dt);
    if (!b.gutters || st.bossDead || !burns(st, k)) return;
    if (h.breath > 0) { h.breath -= dt; if (h.breath <= 0) { h.breath = 0; h.since = 0; h.out = PALL.lasts; st.events.push({ e: 'pall', x: b.x, y: b.y }); } return; }
    if (dist(b.x, b.y, ship.x, ship.y) < FREED_R) h.since += dt;
    if (h.since >= GUTTERS_AFTER) { h.breath = PALL.breath; st.events.push({ e: 'breath', x: b.x, y: b.y }); }
  });
}
