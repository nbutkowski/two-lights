/* What the guardians do. They take the same four things as the minds of other shadows. */
import { dist } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { bossSpot } from './combat.js';
import { hollowMotherMind } from './hollow-mother.js';
import { heartMind, lastDarkMind } from './last-dark.js';
import { los } from './sea.js';
import { nightDarkMind } from './night-dark.js';
import { shellKingMind } from './shell-king.js';
import { motherMind } from './siren-mother.js';
import { winterMind } from './winter-mother.js';

export function guardianAsleep(st, e, go) {
  go.tx = go.ty = 0; go.lock = true; e.tele = 0; e.vx = e.vy = 0; e.mouth = .1 + .05 * Math.sin(st.time * 1.5);
}

export const guardianHeart = heartMind;   // the heart is the last Big Dark's own, and is kept with it

export function guardianRoar(st, e, go, { dt }) {
  e.roar = Math.max(0, e.roar - dt); go.tx = go.ty = 0; go.lock = true; e.mouth = .6;
}

export function guardianBlink(st, e, go, { dt, openSide }) {
  // gone into the dark, and out of it again somewhere better
  go.tx = go.ty = 0; go.lock = true; e.tele = 0; e.modeT -= dt;
  if (e.modeT > .5) e.sink = Math.min(1, (e.sink || 0) + dt * 2.6);
  else {
    if (!e.blinked) { e.blinked = true; const p = e.spot || bossSpot(st, e, openSide, kindOf(e).blinkTo); e.spot = null; if (p) { e.x = p[0]; e.y = p[1]; } e.vx = e.vy = 0; st.events.push({ e: 'blink', x: e.x, y: e.y }); }
    e.sink = Math.max(0, (e.sink || 0) - dt * 2.6);
  }
  if (e.modeT <= 0) { e.mode = ''; e.sink = 0; e.cool = Math.max(e.cool, .9); }
}

export const GUARDIAN_MINDS = { queen: hollowMotherMind, winter: winterMind, king: shellKingMind, mother: motherMind, dark: nightDarkMind, dark2: lastDarkMind };

export function guardianFindsAWay(st, e, go, { dt, ship }) {
  // one that slips: held against the bark by the shield, or held still by anything else, it cannot so much as think, and after a second of that it is gone into the dark.
  // Not while the crew has it open: that was earned
  if (e.type === 'boss' && kindOf(e).slips && !e.lurk && !e.heart) {
    e.pinT = e.stun > 0 && !(e.reel > 0) && !(e.crack > 0) ? (e.pinT || 0) + dt : 0;
    if (e.pinT > 1) Object.assign(e, { pinT: 0, stun: 0, mode: 'blink', modeT: 1, blinked: false, sink: .6, exposed: 0, charged: false });
  }
  /* a guardian that cannot get at the ship does something about it. Out of sight for a few seconds, pushing at the bark and getting nowhere,
     or left far behind: one goes under the ground and comes up at the ship; the others melt into the dark and step out of it close by */
  if (e.type === 'boss' && !e.lurk && !e.heart && kindOf(e).unstuck && e.mode !== 'flee' && !(e.roar > 0)) {
    e.blind = los(st, e.x, e.y, ship.x, ship.y) ? Math.max(0, (e.blind || 0) - dt * 2) : (e.blind || 0) + dt;
    e.farT = go.d > 640 ? (e.farT || 0) + dt : 0;
    e.chk = (e.chk || 0) + dt;
    if (e.chk >= 1.5) { e.jam = !e.mode && go.d > 400 && dist(e.x, e.y, e.jx === undefined ? e.x + 99 : e.jx, e.jy === undefined ? e.y : e.jy) < 26 ? (e.jam || 0) + 1 : 0; e.jx = e.x; e.jy = e.y; e.chk = 0; }
    if (!e.mode && e.stun <= 0 && (e.blind > 2.4 || e.jam >= 2 || e.farT > 2.5)) {
      e.blind = 0; e.jam = 0; e.farT = 0;
      if (kindOf(e).unstuck === 'burrow') { e.mode = 'sink'; e.sink = 0; e.last = 'sink'; }
      else { e.mode = 'blink'; e.modeT = 1; e.blinked = false; }
    }
  }
}
