/* The smallest game the engine can carry: two phones, two dots. Copy this folder to start another game.
   The host runs the rules and sends snapshots; the guest sends its thumb and draws what it is told. */
import { device, isRemote } from '../../engine/device.js';
import { $, keepAwake } from '../../engine/dom.js';
import { TAU, clamp } from '../../engine/math.js';
import { net } from '../../engine/net.js';
import { ctx, canvas, glow, qualityTick, resize, screen } from '../../engine/screen.js';
import { readPush, watchThumb } from '../../engine/stick.js';

// content
const SPEED = 240, COLORS = ['255,179,71', '95,227,217'];

// rules: state in, state out. No page, no network
const newState = () => ({ dots: [{ x: -60, y: 0 }, { x: 60, y: 0 }] });
function step(st, inputs, dt) { st.dots.forEach((d, i) => { d.x = clamp(d.x + inputs[i].x * SPEED * dt, -300, 300); d.y = clamp(d.y + inputs[i].y * SPEED * dt, -300, 300); }); }

// graphics
function render(st) {
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0); ctx.clearRect(0, 0, screen.cssW, screen.cssH);
  ctx.translate(screen.cssW / 2, screen.cssH / 2); ctx.scale(screen.scale, screen.scale);
  st.dots.forEach((d, i) => { glow(ctx, d.x, d.y, 70, COLORS[i], .6); ctx.fillStyle = `rgb(${COLORS[i]})`; ctx.beginPath(); ctx.arc(d.x, d.y, 16, 0, TAU); ctx.fill(); });
}

// app
let state = newState(), guestPush = { x: 0, y: 0 }, last = 0;
function start(mode) { device.mode = mode; device.me = mode === 'guest' ? 1 : 0; $('menu').hidden = true; keepAwake(); requestAnimationFrame(frame); }
function frame(now) {
  requestAnimationFrame(frame); const gap = now - last, dt = Math.min(.05, gap / 1000), work = performance.now(); last = now;
  if (isRemote()) net.send({ t: 'in', push: readPush() }); else { step(state, [readPush(), guestPush], dt); net.send({ t: 's', state }); }
  render(state); qualityTick(gap, performance.now() - work);
}

net.prefix = 'two-dots-v1-';
net.on = {
  status(text) { $('word').textContent = text; }, light() {}, code(c) { $('code').value = c; }, open() {}, left() {}, ended() {},
  joined() { if (!device.mode) start(net.role); },
  message(m) { if (m.t === 'in') guestPush = m.push; else if (m.t === 's') state = m.state; },
};
$('host').onclick = () => net.host(); $('join').onclick = () => net.join($('code').value.toUpperCase());
watchThumb(canvas, { ready: () => !!device.mode, down() {} });
resize();
window.__dots = { get state() { return state; } };   // for its test
