/* The thumbstick and the keys.
   Wherever a thumb comes down becomes the centre of a stick, and the drag from there is the push: a little for slow, STICK_R for full. The centre stays
   where the thumb came down until it lifts. Nothing has to be reached for and nothing near the ship is covered. A second finger anywhere is the dash. */
import { clamp } from './math.js';

export const touch = { active: false, id: null, x: 0, y: 0, ax: 0, ay: 0 };
export const keys = {};

/* the thumbstick. Wherever a thumb comes down on the sea becomes the centre of a stick, and the drag from there is the push: a little for slow,
   STICK_R for full. The centre stays where the thumb came down until it lifts; lift and put it down again to move the stick. Nothing has to be reached for and nothing
   near the ship is covered: the thumb can live in a bottom corner. A second finger anywhere (or the Dash button, or space) is the dash.
   The older way, where the ship flies toward the finger itself, is still in the menu as Steering: follow finger */
export const STICK_R = 54;

export function stickKnob() { const dx = touch.x - touch.ax, dy = touch.y - touch.ay, d = Math.hypot(dx, dy) || 1, k = Math.min(1, STICK_R / d); return [touch.ax + dx * k, touch.ay + dy * k]; }
export const steering = { mode: 'stick', dashUntil: 0, push: null };   // mode: stick or point; push: this player's last input, for drawing
export function requestDash() { steering.dashUntil = performance.now() + 220; }

// watch an element for thumbs. ready() says whether a touch counts just now; down() hears where a new thumb landed
export function watchThumb(el, { ready, down }) {
  el.addEventListener('pointerdown', e => {
    if (!ready()) return;
    if (touch.active) { requestDash(); e.preventDefault(); return; }
    const r = el.getBoundingClientRect();
    touch.active = true; touch.id = e.pointerId; touch.x = touch.ax = e.clientX - r.left; touch.y = touch.ay = e.clientY - r.top;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    down(touch);
    e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (!touch.active || e.pointerId !== touch.id) return;
    const r = el.getBoundingClientRect(); touch.x = e.clientX - r.left; touch.y = e.clientY - r.top;
    e.preventDefault();
  });
  const end = e => { if (e.pointerId === touch.id) { touch.active = false; touch.id = null; } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

// what this player is asking for: x, y the push (length 0 to 1); h a finger or key is down (a light keeps firing where it points); d a dash was asked for
// `toward` is a point to fly to when the finger leads; without it the thumbstick does
export function readPush(toward) {
  let x = 0, y = 0, h = 0;
  if (touch.active) {
    h = 1;
    if (!toward) {
      const dx = touch.x - touch.ax, dy = touch.y - touch.ay, d = Math.hypot(dx, dy);
      if (d > 7) { const mag = clamp((d - 7) / (STICK_R - 7), 0, 1); x = dx / d * mag; y = dy / d * mag; }
    } else {
      const dx = touch.x - toward.x, dy = touch.y - toward.y, d = Math.hypot(dx, dy);
      if (d > 6) { const mag = clamp((d - 24) / 170, 0.08, 1); x = dx / d * mag; y = dy / d * mag; }
    }
  }
  let kx = 0, ky = 0;
  if (keys['a'] || keys['arrowleft']) kx -= 1; if (keys['d'] || keys['arrowright']) kx += 1; if (keys['w'] || keys['arrowup']) ky -= 1; if (keys['s'] || keys['arrowdown']) ky += 1;
  if (kx || ky) { h = 1; x += kx; y += ky; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  return { x, y, h, d: performance.now() < steering.dashUntil ? 1 : 0 };
}
