/* The shellbacks of the Warrens: Horace's kin, small, and what a crew learns from one before it meets him.
   A shellback charges like a carapace, and a charge met with the shield cracks it. Two things more are its own, and the Shell King's.
   When it cannot see the ship it goes under the ground after it: the ground shakes where it will come up, a ship still there is thrown,
   and a ship that is gone leaves it on its back, cracked. And a charge that ends in the bark cracks it too. */
import { lerpAngle } from '../../engine/math.js';
import { hurtShip, seek } from './combat.js';
import { los, solidAt } from './sea.js';

const REAR = .9, CHARGE = { speed: 560, lasts: .6 };           // as a carapace, with a little longer to see it coming
const BLIND = 2;                                               // this long without seeing the ship, and it goes under after it
const UNDER = { speed: 250, lasts: 2.6, warns: 1.2, reach: 112, from: 760 };   // under the ground: how fast, how long at most, how long the ground shakes, how near the ship is thrown, and from how far off it will set out
const DAZE = { bark: 2.2, miss: 2.8 };                         // on its back, cracked: after the bark, and after coming up under nothing. (The shield's is the longest: the sea's own rule.)

const cracks = (st, e, lasts) => { e.mode = 'stunned'; e.modeT = lasts; e.crack = lasts + .4; e.ran = false; st.events.push({ e: 'crack', x: e.x, y: e.y }); };

export function shellbackMind(st, e, go, { dt, ship }) {
  e.crack = Math.max(0, e.crack - dt);
  const sees = los(st, e.x, e.y, ship.x, ship.y);
  if (e.mode === 'sleep') { go.tx = go.ty = 0; e.sink = 0; if (go.d < 520) e.mode = 'stalk'; }
  else if (e.mode === 'stalk') {
    e.sink = 0; e.face = lerpAngle(e.face, Math.atan2(go.uy, go.ux), Math.min(1, dt * 4));
    const px = ship.x - go.ux * 250, py = ship.y - go.uy * 250, sk = seek(st, e, px, py), pd = Math.hypot(e.x - px, e.y - py); go.tx = sk.x * Math.min(1, pd / 80); go.ty = sk.y * Math.min(1, pd / 80);
    e.blind = sees ? 0 : (e.blind || 0) + dt; e.cool -= dt;
    if (e.blind > BLIND && go.d < UNDER.from) { e.blind = 0; e.mode = 'sink'; }   // the ship is hiding from it: it digs
    else if (e.cool <= 0 && go.d < 340 && sees) { e.mode = 'windup'; e.modeT = REAR; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  } else if (e.mode === 'windup') {
    e.face = Math.atan2(go.uy, go.ux); go.tx = -go.ux * .4; go.ty = -go.uy * .4; e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = CHARGE.lasts; e.dvx = Math.cos(e.face); e.dvy = Math.sin(e.face); st.events.push({ e: 'lunge', x: e.x, y: e.y }); }
  } else if (e.mode === 'charge') { go.tx = e.dvx; go.ty = e.dvy; go.speed = CHARGE.speed; go.lock = true; e.ran = true; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'stalk'; e.cool = 2.6; e.ran = false; } }
  else if (e.mode === 'stunned') {
    go.tx = go.ty = 0;
    if (e.ran && !(e.crack > 0)) cracks(st, e, DAZE.bark);   // its charge ended in the bark, which stuns anything in a shell: a shellback it cracks as well
    e.ran = false; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'stalk'; e.cool = 1.5; }
  } else if (e.mode === 'sink') {
    go.tx = go.ty = 0; go.lock = true; e.sink = Math.min(1, (e.sink || 0) + dt * 2.6);
    if (e.sink >= 1) { e.mode = 'burrow'; e.modeT = UNDER.lasts; st.events.push({ e: 'burrow', x: e.x, y: e.y }); }
  } else if (e.mode === 'burrow') {   // under the ground and after the ship: the mound shows where
    go.tx = go.ty = 0; go.lock = true; e.sink = 1; e.vx = e.vy = 0; e.modeT -= dt;
    const sp = Math.min(go.d, UNDER.speed * dt); e.x += go.ux * sp; e.y += go.uy * sp;
    if ((go.d < 40 || e.modeT <= 0) && (!solidAt(st, e.x, e.y) || e.modeT < -1.5)) { e.aimed = go.d < 130; e.mode = 'rumble'; e.modeT = UNDER.warns; st.events.push({ e: 'rumble', x: e.x, y: e.y }); }
  } else if (e.mode === 'rumble') {   // the ground shakes where it will come up
    go.tx = go.ty = 0; go.lock = true; e.sink = 1; e.vx = e.vy = 0; e.modeT -= dt; if (e.modeT > 0) return;
    e.sink = 0; e.face = Math.atan2(go.uy, go.ux); st.events.push({ e: 'erupt', x: e.x, y: e.y });
    if (go.d < UNDER.reach) { hurtShip(st, -go.ux, -go.uy, 320); e.mode = 'stalk'; e.cool = 2.2; }
    else if (e.aimed) cracks(st, e, DAZE.miss);
    else { e.mode = 'stalk'; e.cool = 1.2; }
  } else e.mode = 'stalk';
}
