/* A guest's own hand, answered at once. The host is half a trip away and the guest draws a little behind, so a push used to show on the guest's screen about a sixth of a second later.
   Here the guest plays its own last pushes on from the newest snapshot, with the host's own rules, to where the host will have its ship, light or shield once it has heard them.
   It is a guess: nothing happens by it, the host still decides, and where the two differ the picture eases over to what the host says. Needs no page, so it is tested on its own. */
import { adiff, clamp, lerp } from '../../engine/math.js';
import { FIREFLY, STATION } from '../content/tuning.js';
import { handsAhead } from '../rules/ship.js';
import { newestShip } from '../rules/snapshot.js';

const FARTHEST = 300;    // ms. On a slower link than this the guess would be wild, so the rest is waited for
const TOO_FAR = 160;     // the guess was this far off: the ship went dark, or was thrown. Go there, do not glide
const EASE = 12;         // how fast a wrong guess is forgotten: most of it in a tenth of a second
const STEP = 1000 / 60;

export function handAhead() {
  let sent = [], pushes = [], trip = null, source = null, shown = null, off = null;
  return {
    get trip() { return trip; },
    // push number n left here now
    said(n, now) { sent.push({ n, at: now }); if (sent.length > 60) sent.shift(); },
    // a snapshot that came now says: push number n had reached the host `age` ms before it was sent. The rest of the time since is the trip there and back
    heard([n, age], now) {
      const s = sent.find(p => p.n === n); if (!s) return; const t = clamp(now - s.at - age, 0, 2000);
      trip = trip === null ? t : lerp(trip, t, .2);
    },
    // changes view, what guestView() gives, to what this player should see. station: where they stand, or -1
    look(view, remote, { station, push, now, dt }) {
      pushes.push({ at: now, push }); while (pushes.length > 2 && pushes[1].at < now - 2 * FARTHEST) pushes.shift();
      const told = flat(view.ship), works = trip !== null && station >= 0 && seaMoves(view, remote), newest = works ? newestShip(remote) : null;
      const target = works ? { ...told, ...guess(view, newest, station, pushes, trip, now) } : told, from = works ? `${newest.at}|${station}` : 'told';
      if (!shown || remote.lap !== shown.lap) off = null;
      else if (from !== source) off = difference(shown, target, dt);
      source = from;
      if (off) { const k = Math.exp(-dt * EASE); for (const p in off) { off[p] *= k; target[p] += off[p]; } }
      shown = { ...target, lap: remote.lap }; wear(view, told, target);
      return view;
    },
  };
}

const flat = s => ({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, a: s.a, shieldA: s.shieldA, light1: s.lan[0], light2: s.lan[1] });

// a sea that is held, or in a conversation, does not answer to anyone
function seaMoves(view, remote) {
  const sn = remote.snaps, n = sn.length; return view.phase === 'play' && !view.talk && n > 1 && sn[n - 1].s.tm > sn[n - 2].s.tm;
}

// how far what was on the screen is from the new guess. The ship has gone on a little since
function difference(was, target, dt) {
  const x = was.x + was.vx * dt - target.x, y = was.y + was.vy * dt - target.y, far = Math.hypot(x, y) > TOO_FAR;
  return { x: far ? 0 : x, y: far ? 0 : y, a: adiff(was.a, target.a), shieldA: adiff(was.shieldA, target.shieldA), light1: adiff(was.light1, target.light1), light2: adiff(was.light2, target.light2) };
}

// the newest snapshot has what this player did up to a trip before it came. Play what they did since on top of it
function guess(view, newest, station, pushes, trip, now) {
  const st = { lv: view.lv, doorOpen: view.doorOpen, gems: view.gems, arena: view.arena, arenaClosed: view.arenaClosed, bossDead: view.bossDead, shake: 0, enemies: [], blobs: [], events: [], stats: { dashes: 0 }, ship: newest.ship };
  const start = newest.at - trip, end = start + Math.min(FARTHEST, now - start); let i = 0;
  for (let t = start; t < end; t += STEP) {
    while (i + 1 < pushes.length && pushes[i + 1].at <= t + STEP) i++;
    handsAhead(st, station, pushes[i].push, Math.min(STEP, end - t) / 1000);
  }
  const { x, y, vx, vy, a, shieldA, light1, light2 } = flat({ ...st.ship, lan: st.ship.lan.map(l => l.a) });
  return station === STATION.HELM ? { x, y, vx, vy, a, shieldA } : station === STATION.SHIELD ? { shieldA } : station === STATION.FRONT_LIGHT ? { light1 } : { light2 };
}

// the ship as it will be drawn, and with it what goes where it goes: the fireflies aboard, and shots that have only just left it
function wear(view, told, s) {
  Object.assign(view.ship, { x: s.x, y: s.y, vx: s.vx, vy: s.vy, a: s.a, shieldA: s.shieldA, lan: [s.light1, s.light2] });
  const dx = s.x - told.x, dy = s.y - told.y; if (!dx && !dy) return;
  view.ff.forEach(f => { if (f.status === FIREFLY.ABOARD) { f.x += dx; f.y += dy; } });
  view.bullets.forEach(b => { const k = Math.max(0, 1 - Math.hypot(b.x - told.x, b.y - told.y) / 300); b.x += dx * k; b.y += dy * k; });
}
