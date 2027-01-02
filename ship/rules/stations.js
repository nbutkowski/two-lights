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

// two kinds that make nothing together stay apart
function noCombo(st, a, b) { st.events.push({ e: 'toast', m: `${GEMS[a].name} and ${GEMS[b].name} make nothing together there` }); return false; }

export function fitGem(st, k, s) {
  const i = st.hold.indexOf(k); if (i < 0 || !st.lv.stations.includes(s)) return false;
  const cur = st.gems[s]; let next;
  if (!cur) next = { k, tier: 1 };
  else if (!cur.mix) {
    if (cur.k === k) { if (cur.tier >= 3) { st.events.push({ e: 'toast', m: `${GEMS[k].name} is already at full strength there` }); return false; } next = { k, tier: cur.tier + 1 }; }
    else {
      const cid = comboFor(s, cur.k, k); if (!cid) return noCombo(st, cur.k, k); st.hold.splice(i, 1);
      if (cur.tier >= 3) { giveBack(st, cur.k); next = { k: cid, tier: 3, mix: { [cur.k]: 2, [k]: 1 } }; }   // one of the three makes room
      else next = { k: cid, tier: cur.tier + 1, mix: { [cur.k]: cur.tier, [k]: 1 } };
      st.gems[s] = next; if (s === STATION.SHIELD) st.ship.mass = 0;
      st.events.push({ e: 'fit', k: cid, s, tier: next.tier, combo: true, x: st.ship.x, y: st.ship.y }); return true;
    }
  } else {
    if (cur.mix[k]) { if (cur.tier >= 3) { st.events.push({ e: 'toast', m: `The ${GEMS[cur.k].name} is already at full strength there` }); return false; } const mix = Object.assign({}, cur.mix); mix[k]++; next = { k: cur.k, tier: cur.tier + 1, mix }; }
    else {
      // a third kind: the kind with more gems in the station comes out to make way
      const ks = Object.keys(cur.mix), out = cur.mix[ks[0]] >= cur.mix[ks[1]] ? ks[0] : ks[1], keep = out === ks[0] ? ks[1] : ks[0], cid = comboFor(s, keep, k); if (!cid) return noCombo(st, keep, k);
      st.hold.splice(i, 1); for (let z = 0; z < cur.mix[out]; z++) giveBack(st, out);
      next = { k: cid, tier: cur.mix[keep] + 1, mix: { [keep]: cur.mix[keep], [k]: 1 } };
      st.gems[s] = next; if (s === STATION.SHIELD) st.ship.mass = 0;
      st.events.push({ e: 'fit', k: cid, s, tier: next.tier, combo: true, x: st.ship.x, y: st.ship.y }); return true;
    }
  }
  st.hold.splice(i, 1); st.gems[s] = next;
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
