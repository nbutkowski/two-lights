/* The way to what just changed: a door that opened, or the next beacon to light. An arrow at the edge of the screen, rings on the spot, and a ping on the small map. */
import { TV } from '../../engine/device.js';
import { TAU, clamp, dist } from '../../engine/math.js';
import { cam, ctx, screen, shipScreen } from '../../engine/screen.js';
import { CELL } from '../content/tuning.js';
import { smallMap } from './small-map.js';

const GUIDE_MS = 45000, REACHED = CELL * 1.4, GOLD = '255,214,130';
export const guide = { on: false, kind: '', x: 0, y: 0, lv: null, since: 0 };

// kind: 'door' or 'beacon'. lv: the sea it is in, so that it ends with that sea
export function pointTo(lv, x, y, kind) { Object.assign(guide, { on: true, kind, x, y, lv, since: performance.now() }); }
export function stopGuide() { guide.on = false; }

// still wanted? Not in another sea, not after the ship has got there, and not for ever
function guideLasts(v, now) {
  if (guide.on && (guide.lv !== v.lv || now - guide.since > GUIDE_MS || dist(v.ship.x, v.ship.y, guide.x, guide.y) < REACHED)) guide.on = false;
  return guide.on;
}

// a beat every 1.2 s: 0 at the start of each, 1 at its end
const beat = (now, offset = 0) => ((now - guide.since) / 1200 + offset) % 1;

// in the picture: rings on the spot while it is in view, and an arrow at the edge of the screen while it is not
export function drawGuide({ v, now }) {
  if (!guideLasts(v, now)) return;
  const UI = TV ? 1.8 : 1, sx = (guide.x - cam.x) * screen.scale + screen.cssW / 2, sy = (guide.y - cam.y) * screen.scale + screen.cssH / 2;
  const x0 = 30 * UI, x1 = screen.cssW - 30 * UI, y0 = 62 * UI, y1 = screen.cssH - 30 * UI;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (sx > x0 && sx < x1 && sy > y0 && sy < y1) {
    for (const off of [0, .5]) { const u = beat(now, off); ctx.strokeStyle = `rgba(${GOLD},${(1 - u) * .8})`; ctx.lineWidth = 2.5 * UI; ctx.beginPath(); ctx.arc(sx, sy, (16 + u * 44) * UI * screen.zoom, 0, TAU); ctx.stroke(); }
  } else {
    // from the ship toward the place, as far as the edge; and clear of the small map in the top corner
    const dx = sx - shipScreen.x, dy = sy - shipScreen.y, a = Math.atan2(dy, dx);
    const reach = Math.min(dx > 0 ? (x1 - shipScreen.x) / dx : dx < 0 ? (x0 - shipScreen.x) / dx : 1, dy > 0 ? (y1 - shipScreen.y) / dy : dy < 0 ? (y0 - shipScreen.y) / dy : 1);
    let ax = clamp(shipScreen.x + dx * reach, x0, x1), ay = clamp(shipScreen.y + dy * reach, y0, y1);
    if (!smallMap.away && ax > screen.cssW - 176 * UI && ay < 136 * UI) ay = 136 * UI;
    const u = beat(now), push = Math.sin(u * Math.PI) * 7 * UI, s = 13 * UI;
    ctx.translate(ax + Math.cos(a) * push, ay + Math.sin(a) * push); ctx.rotate(a);
    ctx.shadowColor = `rgba(${GOLD},.9)`; ctx.shadowBlur = 14 * UI;
    ctx.fillStyle = `rgba(${GOLD},.95)`; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * .7, -s * .85); ctx.lineTo(-s * .25, 0); ctx.lineTo(-s * .7, s * .85); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(${GOLD},${.55 * (1 - u)})`; ctx.lineWidth = 3 * UI;
    ctx.beginPath(); ctx.moveTo(-s * 1.5, -s * .85); ctx.lineTo(-s * 1.05, 0); ctx.lineTo(-s * 1.5, s * .85); ctx.stroke();
  }
  ctx.restore();
}

// on the small map: the same place, ringing, whether or not the ship has been there. px: the size of a square on that map
export function pingGuide(g, v, px, now) {
  if (!guideLasts(v, now)) return;
  const x = guide.x / CELL * px, y = guide.y / CELL * px;
  for (const off of [0, .5]) { const u = beat(now, off); g.strokeStyle = `rgba(${GOLD},${1 - u})`; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, 2.5 + u * 8, 0, TAU); g.stroke(); }
  g.fillStyle = `rgb(${GOLD})`; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill();
}
