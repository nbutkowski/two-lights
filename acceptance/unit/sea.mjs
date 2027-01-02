/* What the tests of the rules share: a sea with nothing going on in it, a way to let it run, and small questions about what came of it. */
import { LIGHT_MAX, FIREFLY, STATION } from '../../ship/content/tuning.js';
import { copilot } from '../../ship/rules/copilot.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';

export const DT = 1 / 60, still = { x: 0, y: 0, h: 0, d: 0 };

/* ---- seas ---- */

// a sea with nothing in the water and nobody about to speak
function emptySea(id) { const st = newState(id); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0; return st; }
// the first one, to test one rule in
export function quietSea() { const st = emptySea('shallows'); st.ship.inv = 0; return st; }
// any sea, and nothing will come into it by itself either, however long it runs
export function calmSea(id) { const st = emptySea(id); st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; return st; }
// a sea ready for its guardian: every firefly aboard unless they are left where they are, a hand at the helm, and a ship that cannot be hurt. riseBoss() brings the guardian
export function fightSea(id, { gathered = true } = {}) {
  const st = calmSea(id); st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true; if (gathered) st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); return st;
}

/* ---- letting it run ---- */

/* The sea runs on for so many seconds, and every event heard is given back. Nobody is at a station, unless `helm` pushes: a push, or a function that gives one.
     drift    the ship goes where the water and the blows take it. Without, it is held where it is, or where `each` puts it
     talk     a scene stops the sea, as it does in the game. Without, nobody stops to talk
     bright   the lantern of a held ship does not go out
     before   called with the sea before every step        each     called with what was heard, and the seconds gone, after every step. false: stop here */
export function run(st, seconds = .1, { drift, talk, bright, helm = still, before, each } = {}) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) {
    if (before) before(st);
    step(st, [typeof helm === 'function' ? helm() : helm, still], DT);
    if (!drift) { Object.assign(st.ship, at, { vx: 0, vy: 0 }); if (bright) st.ship.light = LIGHT_MAX; }
    if (!talk) st.scene.length = 0;
    const stop = each && each(st.events, i / 60) === false; heard.push(...st.events); st.events.length = 0;
    if (stop) break;
    at.x = st.ship.x; at.y = st.ship.y;
  }
  return heard;
}

/* ---- small questions ---- */

export const names = events => events.map(e => e.e), heard = st => names(st.events);
export const ofKind = (st, type) => st.enemies.filter(e => e.type === type);
export const apart = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
// the ship is put somewhere, and lies still there
export const sail = (st, to) => Object.assign(st.ship, to, { vx: 0, vy: 0 });
// where the copilot points the front light after a second, with the ship turned to a place
export function copilotAims(st, at) {
  st.ship.a = Math.atan2(at.y - st.ship.y, at.x - st.ship.x); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
  let aim = null; for (let i = 0; i < 60; i++) aim = copilot.update(st, DT);
  return aim;
}
// how near an aim is to pointing at something: 1 straight at it, 0 a quarter turn off
export const towards = (st, aim, e) => (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / (apart(e, st.ship) * (Math.hypot(aim.x, aim.y) || 1));
export const aimsAt = (st, aim, e) => towards(st, aim, e) > .98;
