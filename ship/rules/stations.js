/* The four stations: who stands where, and which gems are fitted. */
import { rnd } from '../../engine/math.js';
import { GEMS, comboFor, gTier, lightOf, shieldOf, upTo } from '../content/gems.js';
import { HOLD_MAX, SHIELD_ARC, STATION, WALK_T } from '../content/tuning.js';

// what a sea starts a visitor with: for each station, the kinds of gem in it
export function kitGems(kit = []) {
  return [0, 1, 2, 3].map(s => {
    const kinds = kit[s] || [], [a, b] = new Set(kinds); if (!a) return null; if (!b) return { k: a, tier: kinds.length };
    return { k: comboFor(s, a, b), tier: kinds.length, mix: { [a]: kinds.filter(k => k === a).length, [b]: kinds.filter(k => k === b).length } };
  });
}

export function shieldArc(st) {
  const g = st.gems[STATION.SHIELD];
  if (!g || !shieldOf(g.k).traps) return SHIELD_ARC;
  const base = Math.min(SHIELD_ARC * 1.3, SHIELD_ARC * (.82 + .1 * (gTier(g) - 1)) + st.ship.mass * SHIELD_ARC * .4);
  const pod = st.ship.pod; return base * (1 - .25 * (pod ? pod.len : 0));
}

// how far a shot carries from the light that carries least: Stone falls short long before a plain light does
export const lightsReach = st => Math.min(...[STATION.FRONT_LIGHT, STATION.BACK_LIGHT].map(s => { const g = st.gems[s], L = lightOf(g ? g.k : ''); return L.speed * upTo(L.life, gTier(g)); }));
export function podReach(st) { const g = st.gems[STATION.SHIELD]; return g ? 80 + 30 * gTier(g) + st.ship.mass * 50 : 0; }
// a gem that comes back out of a station goes to the hold, or into the water beside the ship if the hold is full
export function dropGem(st, k) { const i = st.hold.indexOf(k); if (i < 0) return false; st.hold.splice(i, 1); st.events.push({ e: 'drop', k }); return true; }
function giveBack(st, k) { if (st.hold.length < HOLD_MAX) st.hold.push(k); else st.drops.push({ id: st.nextId++, x: st.ship.x + rnd(-30, 30), y: st.ship.y + rnd(-30, 30), k, t: 0 }); }

const full = name => ({ why: `${name} is already at full strength there` });
// what fitting gem k at station s would give, with cur there now: { next, out: the gems that come back out }, or { why } not. Changes nothing, so a screen may ask too
export function fitting(cur, k, s) {
  if (!cur) return { next: { k, tier: 1 }, out: [] };
  // two kinds that make nothing together stay apart
  const mixed = (a, n, out) => { const cid = comboFor(s, a, k); return cid ? { next: { k: cid, tier: n + 1, mix: { [a]: n, [k]: 1 } }, out } : { why: `${GEMS[a].name} and ${GEMS[k].name} make nothing together there` }; };
  if (!cur.mix) {
    if (cur.k === k) return cur.tier >= 3 ? full(GEMS[k].name) : { next: { k, tier: cur.tier + 1 }, out: [] };
    return mixed(cur.k, Math.min(cur.tier, 2), cur.tier >= 3 ? [cur.k] : []);   // one of the three makes room
  }
  if (cur.mix[k]) return cur.tier >= 3 ? full(`The ${GEMS[cur.k].name}`) : { next: { k: cur.k, tier: cur.tier + 1, mix: { ...cur.mix, [k]: cur.mix[k] + 1 } }, out: [] };
  // a third kind: the kind with more gems in the station comes out to make way
  const [a, b] = Object.keys(cur.mix), out = cur.mix[a] >= cur.mix[b] ? a : b, keep = out === a ? b : a;
  return mixed(keep, cur.mix[keep], Array(cur.mix[out]).fill(out));
}

export function fitGem(st, k, s) {
  const i = st.hold.indexOf(k); if (i < 0 || !st.lv.stations.includes(s)) return false;
  const { next, out, why } = fitting(st.gems[s], k, s); if (why) { st.events.push({ e: 'toast', m: why }); return false; }
  st.hold.splice(i, 1); out.forEach(o => giveBack(st, o)); st.gems[s] = next;
  if (s === STATION.SHIELD) st.ship.mass = 0;
  st.events.push({ e: 'fit', k: next.k, s, tier: next.tier, combo: !!next.mix, x: st.ship.x, y: st.ship.y });
  return true;
}

export function unfitGem(st, s, k) {
  const g = st.gems[s]; if (!g || s < 0 || s > 3) return false;
  if (st.hold.length >= HOLD_MAX) { st.events.push({ e: 'toast', m: 'The hold is full — fit something first' }); return false; }
  if (!g.mix) { if (g.k !== k) return false; g.tier--; if (g.tier <= 0) st.gems[s] = null; }
  else {
    if (!g.mix[k]) return false; g.mix[k]--; g.tier--;
    if (g.mix[k] <= 0) { const other = Object.keys(g.mix).find(z => z !== k); st.gems[s] = { k: other, tier: g.mix[other] }; }
  }
  st.hold.push(k); if (s === STATION.SHIELD) st.ship.mass = 0;
  st.events.push({ e: 'unfit', k, s }); return true;
}

export function setStation(st, i, s) {
  if (!st) return;
  const cm = st.crew[i]; if (!cm || cm.station === s || !st.lv.stations.includes(s)) return;
  if (st.crew.some((o, j) => j !== i && o.station === s)) return;
  cm.from = cm.station; cm.station = s; cm.travel = WALK_T; if (st.stats) st.stats.swaps++;
}
