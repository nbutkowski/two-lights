/* The canvas, how hard it works, and the soft light everything glows with.
   The page provides <canvas id="c"> inside <div id="stage">. */
import { TV } from './device.js';
import { $ } from './dom.js';
import { TAU } from './math.js';

// viewW is how much of the world fits across the canvas; a game sets its own. hitStop holds the world still for a blow, kick punches the camera in
export const screen = { viewW: 640, dpr: 1, scale: 1, cssW: 0, cssH: 0, hitStop: 0, zoom: 1, baseScale: 1, kick: 0 };
export const canvas = $('c'), ctx = canvas.getContext('2d');
// a second canvas for the dark. It holds only soft light, so half the resolution does, at a quarter of the work
export const DARK_RES = .5;
export const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
export const cam = { x: 0, y: 0, init: false };
export const shipScreen = { x: 0, y: 0 };
export const particles = [], rings = [];
export function ring(x, y, r0, r1, life, col, w = 2) { rings.push({ x, y, r0, r1, life, life0: life, col, w }); if (rings.length > 24) rings.shift(); }

/* how hard the picture works. The canvas keeps its place in the layout but its own resolution is dpr, and dpr is the screen's (2 at most, 1 on a TV,
   and never more than a sensible width) times a step the frame loop lowers when frames run long and raises again when there is room. A phone that is
   struggling gets a softer picture instead of a slow, hot one; steps 2 and 3 also drop the light shafts, half the motes and the lit bark */
export const quality = { level: 0, base: 1, slowT: 0, fastT: 0, ema: 16.7, work: 4, cool: false };

const Q_STEPS = [1, .82, .66, .5];

export function resize() {
  const rect = $('stage').getBoundingClientRect();
  screen.cssW = Math.max(1, rect.width); screen.cssH = Math.max(1, rect.height);
  const screenDpr = TV ? 1 : Math.min(2, window.devicePixelRatio || 1);
  quality.base = screenDpr * Math.min(1, (TV ? 1280 : 1600) / (Math.max(screen.cssW, screen.cssH * .6) * screenDpr));
  screen.dpr = quality.base * Q_STEPS[quality.level];
  pad.x = screen.cssW / 2; pad.y = screen.cssH * .56; pad.r = Math.round(Math.min(screen.cssW * .33, screen.cssH * .24));
  canvas.width = Math.round(screen.cssW * screen.dpr); canvas.height = Math.round(screen.cssH * screen.dpr);
  dark.width = Math.ceil(canvas.width * DARK_RES); dark.height = Math.ceil(canvas.height * DARK_RES);
  screen.baseScale = Math.min(screen.cssW / screen.viewW, screen.cssH / (screen.viewW * 1.3)); screen.scale = screen.baseScale * screen.zoom;
}

export function qualityTick(gap, work) {
  if (gap > 120) return;                       // a tab coming back, not a slow frame
  const Q = quality, target = Q.cool ? 33.4 : 16.7;
  Q.ema += (gap - Q.ema) * .06; Q.work += (work - Q.work) * .06;
  if (Q.ema > target * 1.3) { Q.slowT += gap; Q.fastT = 0; }
  else { Q.slowT = Math.max(0, Q.slowT - gap * 2); Q.fastT = Q.work < target * .28 ? Q.fastT + gap : 0; }
  if (Q.slowT > 2500 && Q.level < Q_STEPS.length - 1) { Q.level++; Q.slowT = 0; Q.fastT = 0; resize(); }
  else if (Q.fastT > 30000 && Q.level > 0) { Q.level--; Q.fastT = 0; Q.slowT = 0; resize(); }
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 100));

export function spawnParticles(x, y, color, n, speed, size = 2, life = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * (.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: (.8 + Math.random() * .8) / life, color, size: size * (.6 + Math.random() * .8) });
  }
}

// a soft round light. Each colour is painted once into a small sprite and stamped from then on: a fresh radial gradient per glow was a large part of every frame
const glowSprites = new Map();

export function glow(g, x, y, r, rgb, a0) {
  if (!(a0 > 0) || !(r > 0)) return;
  const key = String(rgb); let sp = glowSprites.get(key);
  if (!sp) {
    if (glowSprites.size > 96) { const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, `rgba(${rgb},${a0})`); grd.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); return; }
    sp = document.createElement('canvas'); sp.width = sp.height = 192; const c = sp.getContext('2d'), grd = c.createRadialGradient(96, 96, 0, 96, 96, 96);
    grd.addColorStop(0, `rgba(${key},1)`); grd.addColorStop(1, `rgba(${key},0)`); c.fillStyle = grd; c.fillRect(0, 0, 192, 192); glowSprites.set(key, sp);
  }
  const ga = g.globalAlpha; g.globalAlpha = ga * Math.min(1, a0); g.drawImage(sp, x - r, y - r, r * 2, r * 2); g.globalAlpha = ga;
}

export const pad = { x: 0, y: 0, r: 120 };                        // the controller's pad: centre, and the radius that means full speed
