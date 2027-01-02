/* What each action does when it is asked for and ready. Says whether it happened: then it has to rest. Names and times are in ship/content/actions.js. */
import { dist } from '../../engine/math.js';
import { actionAt, actionRest } from '../content/actions.js';
import { ETYPES, isGuardian, kindOf } from '../content/shadows.js';
import { DASH_SPEED, DASH_T, STATION } from '../content/tuning.js';

// in the direction of the push, or dead ahead with the stick at rest
function dash(st, inp, mag) {
  const { ship } = st; if (ship.dash > 0) return false;
  const m0 = Math.hypot(inp.x, inp.y), ux = mag > .2 ? inp.x / m0 : Math.cos(ship.a), uy = mag > .2 ? inp.y / m0 : Math.sin(ship.a);
  ship.dash = DASH_T; ship.vx = ux * DASH_SPEED; ship.vy = uy * DASH_SPEED; ship.inv = Math.max(ship.inv, DASH_T + .1);
  st.stats.dashes++; st.events.push({ e: 'dash', x: ship.x, y: ship.y }); return true;
}

// throws back every shadow and blob near the ship, whichever side it is on
const BRACE_R = 210;
function brace(st) {
  const { ship } = st, away = (o, speed) => { const d = dist(o.x, o.y, ship.x, ship.y); if (d > BRACE_R + (o.r || 0)) return false; o.vx = (o.x - ship.x) / (d || 1) * speed; o.vy = (o.y - ship.y) / (d || 1) * speed; return true; };
  st.enemies.forEach(e => { if (e.mode !== 'hide' && !(e.swallowed > 0) && !kindOf(e).rooted && away(e, kindOf(e).heavy || isGuardian(e) ? 160 : 460)) { e.stun = Math.max(e.stun, isGuardian(e) ? 0 : .5); if (ETYPES[e.type].brittle) e.hp = 0; } });   // what is brittle does not come back
  st.blobs.forEach(b => away(b, 260));
  st.events.push({ e: 'brace', x: ship.x, y: ship.y, r: BRACE_R }); return true;
}

export const ACTS = { dash, blaze: dash, brace };

// asked for with a tap of its own, never by reaching
export function act(st, s, inp, mag) {
  const A = actionAt(st.lv, st.gems, s), { ship } = st; if (!A || actionRest(ship, s) > 0 || !ACTS[A.id](st, inp, mag, s)) return;
  if (s === STATION.HELM) ship.dashCool = A.every; else { ship.rests = ship.rests || [0, 0, 0, 0]; ship.rests[s] = A.every; }
}
export function restActions(ship, dt) { ship.dashCool = Math.max(0, ship.dashCool - dt); if (ship.rests) ship.rests = ship.rests.map(t => Math.max(0, t - dt)); }
