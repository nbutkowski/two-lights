/* Horace, once the Dark is out of him: what is left where the Shell King fell.
   He sits among the bits of his shell and blinks at the ship. Then he goes under the ground one more time, home to his den, and lights his lamp. */
import { TAU, clamp, lerp } from '../../engine/math.js';
import { glow } from '../../engine/screen.js';
import { homeOf } from '../rules/shell-king.js';

const SITS = 3.2, SINKS = .6, DIGS = 330;   // how long he sits where he fell, how long he takes to go under or come up, how fast he goes home under the ground
const SHARDS = [[-58, -22, .4], [44, -40, 1.9], [66, 18, 3.1], [-30, 48, 4.4], [12, 62, 5.6], [-72, 20, 2.5]];   // the bits of his shell, from where he fell: across, down, turned

// a small beetle with no shell: soft, pale, two big eyes that blink. `up` is how far out of the ground he is
function drawBeetle(g, x, y, face, up, t) {
  g.save(); g.translate(x, y); g.scale(.6 + .4 * up, .3 + .7 * up); g.globalAlpha *= clamp(up * 1.4, 0, 1); g.rotate(face);
  g.strokeStyle = 'rgba(214,186,124,0.75)'; g.lineWidth = 1.6;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const bx = 8 - i * 10, k = Math.sin(t * 5 + i) * 1.5; g.beginPath(); g.moveTo(bx, s * 12); g.lineTo(bx + 5 + k, s * 22); g.stroke(); }
  g.fillStyle = '#c9a877'; g.strokeStyle = 'rgba(255,236,200,0.9)'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(-4, 0, 20, 15, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#b08a5a'; g.beginPath(); g.arc(17, 0, 10, 0, TAU); g.fill(); g.stroke();
  const shut = (t * .4) % 1 > .93;   // a blink, now and then
  for (const s of [-1, 1]) {
    if (shut) { g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(19, s * 5 - 2.5); g.lineTo(19, s * 5 + 2.5); g.stroke(); continue; }
    g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(20, s * 5, 3.6, 0, TAU); g.fill(); g.fillStyle = '#2a1c10'; g.beginPath(); g.arc(21.2, s * 5, 1.7, 0, TAU); g.fill();
  }
  g.restore();
}

// the ground heaped over him as he goes
function drawMound(g, x, y, t) {
  g.fillStyle = 'rgba(46,32,20,.9)'; g.beginPath(); g.ellipse(x, y + 3, 30, 18, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(96,70,44,.95)'; for (let j = 0; j < 5; j++) { const a = j * 2.4 + Math.floor(t * 9 + j) * 1.3; g.beginPath(); g.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 9, 4 + (j % 3) * 2, 0, TAU); g.fill(); }
}

export function drawHorace(g, v, t) {
  const w = v.woken; if (!w) return;
  const since = Math.max(0, (v.time || 0) - w.at), home = homeOf(v.lv), far = home ? Math.hypot(home.x - w.x, home.y - w.y) : 0, digs = far / DIGS;
  // his shell, in bits on the floor where he fell
  g.save(); g.fillStyle = '#2c2440'; g.strokeStyle = 'rgba(214,200,170,0.8)'; g.lineWidth = 1.6;
  for (const [dx, dy, turn] of SHARDS) { g.save(); g.translate(w.x + dx, w.y + dy); g.rotate(turn); g.beginPath(); g.moveTo(-13, -5); g.lineTo(6, -9); g.lineTo(14, 2); g.lineTo(-4, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  g.restore();
  const ship = v.ship || w, toShip = Math.atan2(ship.y - w.y, ship.x - w.x);
  if (!home || since < SITS) {   // where he fell, looking at the ship
    g.globalCompositeOperation = 'lighter'; glow(g, w.x, w.y, 90, '255,210,140', .25 + .08 * Math.sin(since * 3)); g.globalCompositeOperation = 'source-over';
    drawBeetle(g, w.x, w.y, toShip, 1, t); return;
  }
  const going = since - SITS;
  if (going < SINKS) { drawBeetle(g, w.x, w.y, toShip, 1 - going / SINKS, t); return; }
  if (going < SINKS + digs) { const u = (going - SINKS) / (digs || 1); drawMound(g, lerp(w.x, home.x, u), lerp(w.y, home.y, u), t); return; }
  const up = clamp((going - SINKS - digs) / SINKS, 0, 1), lit = clamp((going - SINKS * 2 - digs) / 1.2, 0, 1);
  // home, looking out of his den, and his lamp alight beside him
  const lx = home.x - home.uy * 44, ly = home.y + home.ux * 44;
  if (lit > 0) { g.globalCompositeOperation = 'lighter'; glow(g, lx, ly, 110 * lit, '255,200,120', (.45 + .1 * Math.sin(t * 2.2)) * lit); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = lit > 0 ? '#ffe2a0' : '#5a4a3a'; g.strokeStyle = 'rgba(214,186,124,0.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly, 7, 0, TAU); g.fill(); g.stroke();
  drawBeetle(g, home.x, home.y, home.out, up, t);
}
