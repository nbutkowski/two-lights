/* The small map, and the fog that hides where this ship has not been. */
import { TV } from '../../engine/device.js';
import { TAU, dist } from '../../engine/math.js';

import { GEMS } from '../content/gems.js';
import { isGuardian } from '../content/shadows.js';
import { CELL, DOOR_CH, DOOR_GROUPS, FIREFLY, FREED_R } from '../content/tuning.js';
import { $ } from '../../engine/dom.js';
import { guide, pingGuide } from './guide.js';
import { smallMap } from './small-map.js';

export const mini = $('mini'), mctx = mini.getContext('2d');

let miniStatic = null, miniKey = '';   // dashPrime: how close the helm finger is to a ready dash, for the burner
// fog of war: the minimap only shows where this ship has been. Cells near the ship are revealed as it flies; the host keeps the fog in the save
export const fog = { sea: '', cols: 0, rows: 0, seen: null, mask: null, dirty: true, pending: null, lit: '' };   // lit: which lighthouses the fog has already been lifted for

function fogReset(lv) {
  fog.sea = lv.sea; fog.cols = lv.cols; fog.rows = lv.rows; fog.seen = new Uint8Array(lv.cols * lv.rows); fog.dirty = true; fog.lit = '';
  if (fog.pending && fog.pending.sea === lv.sea) { try { const b = atob(fog.pending.s); for (let i = 0; i < fog.seen.length; i++) fog.seen[i] = (b.charCodeAt(i >> 3) >> (i & 7)) & 1; } catch (e) {} }
  fog.pending = null;
}

export function fogPack() {
  if (!fog.seen) return undefined; const out = new Uint8Array((fog.seen.length + 7) >> 3);
  for (let i = 0; i < fog.seen.length; i++) if (fog.seen[i]) out[i >> 3] |= 1 << (i & 7);
  let str = ''; for (let i = 0; i < out.length; i++) str += String.fromCharCode(out[i]); return { sea: fog.sea, s: btoa(str) };
}

function fogReveal(lv, x, y) {
  if (fog.sea !== lv.sea || fog.cols !== lv.cols || fog.rows !== lv.rows) fogReset(lv);
  const R = Math.max(4, Math.round(470 / CELL)), cc = x / CELL, cr = y / CELL;
  for (let r = Math.max(0, Math.floor(cr - R)); r <= Math.min(lv.rows - 1, Math.ceil(cr + R)); r++) for (let c = Math.max(0, Math.floor(cc - R)); c <= Math.min(lv.cols - 1, Math.ceil(cc + R)); c++) {
    const i = r * lv.cols + c; if (fog.seen[i]) continue;
    const dx = c + .5 - cc, dy = r + .5 - cr; if (dx * dx + dy * dy <= R * R) { fog.seen[i] = 1; fog.dirty = true; }
  }
}

// a lit lighthouse is sight: the fog lifts from its light, from the way to each lighthouse it shows, and from round those two
function fogLighthouses(v, lv) {
  const lit = lv.sea + ':' + lv.beacons.map((b, i) => b.lighthouse && v.beacon[i] >= 1 ? 1 : 0).join(''); if (lit === fog.lit || !fog.seen) return; fog.lit = lit;
  const lift = (x, y, R) => { const cc = x / CELL, cr = y / CELL; for (let r = Math.max(0, Math.floor(cr - R)); r <= Math.min(lv.rows - 1, Math.ceil(cr + R)); r++) for (let c = Math.max(0, Math.floor(cc - R)); c <= Math.min(lv.cols - 1, Math.ceil(cc + R)); c++) { const dx = c + .5 - cc, dy = r + .5 - cr; if (dx * dx + dy * dy <= R * R && !fog.seen[r * lv.cols + c]) { fog.seen[r * lv.cols + c] = 1; fog.dirty = true; } } };
  lv.beacons.forEach((b, i) => {
    if (!b.lighthouse || !(v.beacon[i] >= 1)) return; lift(b.x, b.y, 4.5);
    for (const j of b.shows || []) { const o = lv.beacons[j]; if (!o) continue; const n = Math.ceil(dist(b.x, b.y, o.x, o.y) / CELL); for (let k = 0; k <= n; k++) lift(b.x + (o.x - b.x) * k / n, b.y + (o.y - b.y) * k / n, 1.6); lift(o.x, o.y, 2.5); }
  });
}

// on the small map: the light of each lighthouse that burns, and a line along each way it shows
function miniLighthouses(g, v, lv, px) {
  lv.beacons.forEach((b, i) => {
    if (!b.lighthouse || !(v.beacon[i] >= 1)) return; const out = v.lighthouses && v.lighthouses[i] && v.lighthouses[i].out > 0;
    g.strokeStyle = 'rgba(255,210,122,0.4)'; g.lineWidth = .7;
    for (const j of b.shows || []) { const o = lv.beacons[j]; if (!o || (v.beacon[j] >= 1 && j < i && (o.shows || []).includes(i))) continue; g.beginPath(); g.moveTo(b.x / CELL * px, b.y / CELL * px); g.lineTo(o.x / CELL * px, o.y / CELL * px); g.stroke(); }
    if (!out) { g.fillStyle = 'rgba(255,210,122,0.2)'; g.beginPath(); g.arc(b.x / CELL * px, b.y / CELL * px, FREED_R / CELL * px, 0, TAU); g.fill(); }
  });
}

function fogSeenAt(x, y) { if (!fog.seen) return true; const c = Math.floor(x / CELL), r = Math.floor(y / CELL); return c >= 0 && r >= 0 && c < fog.cols && r < fog.rows && !!fog.seen[r * fog.cols + c]; }
let miniT = 0;

export function drawMini(v) {
  // its own small canvas, so it need not be repainted with every frame
  if (smallMap.away) { fogReveal(v.lv, v.ship.x, v.ship.y); return; }   // nobody sees it, but it goes on learning
  const nowM = performance.now(); if (nowM - miniT < (guide.on ? 80 : 120) && miniKey && miniKey.startsWith(v.lv.sea + ':')) { fogReveal(v.lv, v.ship.x, v.ship.y); return; } miniT = nowM;
  const lv = v.lv, M = TV ? 2.2 : 1, px = Math.min(150 * M / lv.cols, 110 * M / lv.rows), w = Math.ceil(lv.cols * px), h = Math.ceil(lv.rows * px);
  if (mini.width !== w * 2 || mini.height !== h * 2) { mini.width = w * 2; mini.height = h * 2; mini.style.width = w + 'px'; mini.style.height = h + 'px'; }
  const key = lv.sea + ':' + w + ':' + DOOR_GROUPS.map(g => v.doorOpen[g] ? 1 : 0).join('');
  if (key !== miniKey) {
    miniKey = key; miniStatic = document.createElement('canvas'); miniStatic.width = w * 2; miniStatic.height = h * 2;
    const g = miniStatic.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
    for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) {
      const ch = lv.grid[r][c];
      if (ch === '#') continue;
      if (DOOR_CH.includes(ch)) { if (!v.doorOpen[ch.toLowerCase()]) { g.fillStyle = '#c496ff'; g.fillRect(c * px, r * px, px + .3, px + .3); continue; } }
      g.fillStyle = '<>^_'.includes(ch) ? 'rgba(159,243,236,0.4)' : 'rgba(120,130,200,0.3)'; g.fillRect(c * px, r * px, px + .3, px + .3);
    }
  }
  // what this ship has seen: reveal around it, then mask the map to the seen cells (soft-edged)
  fogReveal(lv, v.ship.x, v.ship.y); fogLighthouses(v, lv);
  if (fog.dirty || !fog.mask || fog.mask.width !== w * 2) {
    fog.dirty = false; fog.mask = fog.mask && fog.mask.width === w * 2 && fog.mask.height === h * 2 ? fog.mask : Object.assign(document.createElement('canvas'), { width: w * 2, height: h * 2 });
    const m = fog.mask.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, w * 2, h * 2); m.setTransform(2, 0, 0, 2, 0, 0); m.fillStyle = '#fff';
    for (let r = 0; r < lv.rows; r++) for (let c = 0; c < lv.cols; c++) if (fog.seen[r * lv.cols + c]) m.fillRect(c * px - .5, r * px - .5, px + 1, px + 1);
  }
  const g = mctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, mini.width, mini.height); g.drawImage(miniStatic, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.filter = 'blur(2px)'; g.drawImage(fog.mask, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'source-over'; g.setTransform(2, 0, 0, 2, 0, 0);
  const dot = (x, y, col, rad) => { if (!fogSeenAt(x, y)) return; g.fillStyle = col; g.beginPath(); g.arc(x / CELL * px, y / CELL * px, rad, 0, TAU); g.fill(); };
  (v.pillars || []).forEach(p => { if (!p.free && p.great !== 2) dot(p.x, p.y, p.lit ? '#ffd27a' : '#a8dcff', 2.1); });
  v.ff.forEach(f => { if (f.status !== FIREFLY.ABOARD) dot(f.x, f.y, f.heart ? '#ffffff' : '#d8ff7a', f.heart ? 1.8 : 1.3); });
  miniLighthouses(g, v, lv, px);
  lv.beacons.forEach((b, i) => dot(b.x, b.y, v.beacon[i] >= 1 ? '#ffd27a' : '#8a6cff', 1.6));
  lv.gems.forEach((gm, i) => { if (!v.gemTaken || !v.gemTaken[i]) dot(gm.x, gm.y, GEMS[gm.k].col, 1.6); });
  lv.checkpoints.forEach((c, i) => dot(c.x, c.y, v.cps[i] ? '#8ad7ff' : '#4a6090', 1.3));
  dot(lv.nestC.x, lv.nestC.y, v.nestOpen ? '#ffe4aa' : 'rgba(255,228,170,0.45)', 2.2);
  v.enemies.forEach(e => { if (e.mode !== 'hide' && (isGuardian(e) || dist(e.x, e.y, v.ship.x, v.ship.y) < 900)) dot(e.x, e.y, 'rgba(220,120,255,0.8)', isGuardian(e) ? 3 : 1); });
  fog.seen[Math.floor(v.ship.y / CELL) * lv.cols + Math.floor(v.ship.x / CELL)] = 1;
  dot(v.ship.x, v.ship.y, '#ffffff', 2.4);
  pingGuide(g, v, px, nowM);
}
