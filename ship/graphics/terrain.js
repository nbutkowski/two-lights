/* Banks and bark, painted once per tile and kept. */
import { TAU, clamp, dist, hash } from '../../engine/math.js';
import { cam, canvas, ctx, glow, quality, screen } from '../../engine/screen.js';
import { CELL, CS } from '../content/tuning.js';
import { blobPath } from './brushes.js';

/* the banks: knotted root and bark bulging into the water, roots reaching out of it, grain and knots through the body, moss along the top.
   None of it moves, so it is painted once per tile of TILE_CELLS cells and kept. Each tile is kept twice: dim, as bark looks far from the lantern,
   and lit, as it looks beside it. Every frame the dim tiles in view are stamped, then the lit ones near the ship through a soft round mask */
const TILE_CELLS = 4, TILE = TILE_CELLS * CELL;

export const terrain = { lv: null, res: 0, pal: null, dim: new Map(), lit: new Map(), budget: 0, inView: 0, layer: document.createElement('canvas') };

function paintBanks(g, lv, P, c0, r0, c1, r1, f) {
  const C64 = 64; g.save(); g.scale(CS, CS);   // the brushwork was made for 64-unit squares: paint in those and let the canvas scale it
  const rock = (c, r) => c < 0 || r < 0 || c >= lv.cols || r >= lv.rows || lv.grid[r][c] === '#';
  const edgeCell = (c, r) => !(rock(c - 1, r) && rock(c + 1, r) && rock(c, r - 1) && rock(c, r + 1) && rock(c - 1, r - 1) && rock(c + 1, r - 1) && rock(c - 1, r + 1) && rock(c + 1, r + 1));
  const bark = (k, a) => `rgba(${Math.round(P.bark[0] + (P.lit[0] - P.bark[0]) * k)},${Math.round(P.bark[1] + (P.lit[1] - P.bark[1]) * k)},${Math.round(P.bark[2] + (P.lit[2] - P.bark[2]) * k)},${a})`;
  c0 = Math.max(0, c0); r0 = Math.max(0, r0); c1 = Math.min(lv.cols - 1, c1); r1 = Math.min(lv.rows - 1, r1);
  let any = false; g.lineCap = 'round';
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (lv.grid[r][c] !== '#' || !edgeCell(c, r)) continue; any = true;
    const x = (c + .5) * C64, y = (r + .5) * C64, hb = hash(c, r), hc = hash(r, c);
    const bx = x + (hb - .5) * 8, by = y + (hc - .5) * 8, br = C64 * (.6 + hb * .08);
    g.fillStyle = bark(.25 + .75 * f, .6 + .4 * f); blobPath(g, bx, by, br, 0, hb * 9, 5); g.fill();
    g.strokeStyle = `rgba(${P.rim},${.05 + .3 * f})`; g.lineWidth = 1.5; g.stroke();
    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([dc, dr]) => !rock(c + dc, r + dr));
    if (dirs.length && hb > .3) {
      const [dc, dr] = dirs[Math.floor(hc * dirs.length)], px = -dr, py = dc; g.strokeStyle = bark(.3 + .5 * f, .8);
      for (let k = 0; k < 2; k++) {
        const hk = hash(c * 7 + k, r * 3 + k), sx = bx + dc * br * .7 + px * (hk - .5) * 30, sy = by + dr * br * .7 + py * (hk - .5) * 30, L = 16 + 22 * hk, sw = (hk - .5) * 36;
        g.lineWidth = 3 - 1.2 * k; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + dc * L * .6 + px * sw * .5, sy + dr * L * .6 + py * sw * .5, sx + dc * L + px * sw, sy + dr * L + py * sw); g.stroke();
      }
    }
  }
  g.fillStyle = bark(.45 * f, 1);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { if (lv.grid[r][c] !== '#') continue; any = true; g.fillRect(c * C64 - 2, r * C64 - 2, C64 + 4, C64 + 4); }
  if (!any) { g.restore(); return false; }
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (lv.grid[r][c] !== '#') continue;
    const h = hash(c * 3, r * 7), h2 = hash(r * 5, c * 13), x = c * C64 + 6 + h * 52, y = r * C64 + 6 + h2 * 52;
    g.strokeStyle = `rgba(${P.lit.join(',')},${.07 + .05 * h2})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 10 - h * 16); g.quadraticCurveTo(x + (h2 - .5) * 10, y, x + (h - .5) * 4, y + 10 + h2 * 16); g.stroke();
    if (h > .82) { g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 5 + h2 * 5, 3 + h * 4, h * 3, 0, TAU); g.stroke(); }
    if (edgeCell(c, r) && !rock(c, r - 1)) {
      g.fillStyle = `rgba(${P.moss},${.3 + .6 * f})`;
      for (let k = 0; k < 4; k++) { const hk = hash(c * 5 + k, r * 11 - k); g.beginPath(); g.ellipse(c * C64 + 8 + k * 16 + (hk - .5) * 6, r * C64 - 2 + hk * 5, 9 + hk * 5, 4 + hk * 3, 0, 0, TAU); g.fill(); }
    }
  }
  g.restore(); return true;
}

// one tile, painted on first need (a few per frame at most, all of them on the first frame of a sea) and dropped oldest-first past the cap. null: not painted yet; false: nothing but water there
function terrainTile(lv, P, tc, tr, lit) {
  const M = lit ? terrain.lit : terrain.dim, key = tc + ',' + tr; let e = M.get(key);
  if (e !== undefined) { M.delete(key); M.set(key, e); return e; }
  if (terrain.budget <= 0) return null;
  const px = Math.max(8, Math.round(TILE * terrain.res)), cv = document.createElement('canvas'); cv.width = cv.height = px;
  const g = cv.getContext('2d'); g.setTransform(px / TILE, 0, 0, px / TILE, -tc * TILE * px / TILE, -tr * TILE * px / TILE);
  const any = paintBanks(g, lv, P, tc * TILE_CELLS - 1, tr * TILE_CELLS - 1, (tc + 1) * TILE_CELLS, (tr + 1) * TILE_CELLS, lit ? 1 : 0);
  if (any) terrain.budget--; else cv.width = cv.height = 0;
  e = any ? cv : false; M.set(key, e);
  // keep what is in view and a few more; fewer, and they are repainted every frame. The lit disc can touch 16 at once
  const cap = lit ? 20 : Math.max(30, terrain.inView + 8); let live = 0;
  M.forEach(x => { if (x) live++; });
  if (live > cap) for (const [k, x] of M) { if (x) { x.width = x.height = 0; M.delete(k); if (--live <= cap) break; } }
  return e;
}

function drawTerrain(lv, P, s, x0, y0, x1, y1, S, offx, offy) {
  const res = screen.baseScale * quality.base;
  if (terrain.lv !== lv || terrain.pal !== P || Math.abs(terrain.res - res) > .01) {
    terrain.dim.forEach(x => { if (x) x.width = x.height = 0; }); terrain.lit.forEach(x => { if (x) x.width = x.height = 0; });
    terrain.dim.clear(); terrain.lit.clear(); terrain.lv = lv; terrain.pal = P; terrain.res = res; terrain.budget = 999;
  } else terrain.budget = 2;
  const tc0 = Math.max(0, Math.floor(x0 / TILE)), tc1 = Math.min(Math.ceil(lv.cols / TILE_CELLS) - 1, Math.floor(x1 / TILE)), tr0 = Math.max(0, Math.floor(y0 / TILE)), tr1 = Math.min(Math.ceil(lv.rows / TILE_CELLS) - 1, Math.floor(y1 / TILE));
  terrain.inView = (tc1 - tc0 + 1) * (tr1 - tr0 + 1);
  const stamp = (g, tc, tr, lit) => {
    const e = terrainTile(lv, P, tc, tr, lit);
    if (e) g.drawImage(e, tc * TILE, tr * TILE, TILE + .7, TILE + .7);
    else if (e === null && !lit) { g.fillStyle = `rgb(${P.bark})`; for (let r = tr * TILE_CELLS; r < Math.min(lv.rows, (tr + 1) * TILE_CELLS); r++) for (let c = tc * TILE_CELLS; c < Math.min(lv.cols, (tc + 1) * TILE_CELLS); c++) if (lv.grid[r][c] === '#') g.fillRect(c * CELL - 1, r * CELL - 1, CELL + 2, CELL + 2); }
  };
  for (let tr = tr0; tr <= tr1; tr++) for (let tc = tc0; tc <= tc1; tc++) stamp(ctx, tc, tr, false);
  if (quality.level >= 2) return;
  // the lit bark near the lantern: the lit tiles, cut to a soft disc around the ship on a layer of their own, laid over the dim ones
  const R = 560, L = terrain.layer, g = L.getContext('2d');
  if (L.width !== canvas.width || L.height !== canvas.height) { L.width = canvas.width; L.height = canvas.height; }
  const dx0 = Math.max(0, Math.floor((s.x - R) * S + offx)), dy0 = Math.max(0, Math.floor((s.y - R) * S + offy)), dx1 = Math.min(L.width, Math.ceil((s.x + R) * S + offx)), dy1 = Math.min(L.height, Math.ceil((s.y + R) * S + offy));
  if (dx1 <= dx0 || dy1 <= dy0) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
  g.save(); g.beginPath(); g.rect(dx0, dy0, dx1 - dx0, dy1 - dy0); g.clip(); g.setTransform(S, 0, 0, S, offx, offy);
  const lc0 = Math.max(tc0, Math.floor((s.x - R) / TILE)), lc1 = Math.min(tc1, Math.floor((s.x + R) / TILE)), lr0 = Math.max(tr0, Math.floor((s.y - R) / TILE)), lr1 = Math.min(tr1, Math.floor((s.y + R) / TILE));
  for (let tr = lr0; tr <= lr1; tr++) for (let tc = lc0; tc <= lc1; tc++) stamp(g, tc, tr, true);
  g.globalCompositeOperation = 'destination-in'; glow(g, s.x, s.y, R, '0,0,0', 1); g.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, dx0, dy0, dx1 - dx0, dy1 - dy0, dx0, dy0, dx1 - dx0, dy1 - dy0); ctx.restore();
}

export function drawBanks({ lv, s, t, halfW, halfH, P, S, offx, offy, c0, c1, r0, r1 }) {
  // the banks of the Hollow, from the kept tiles (see drawTerrain); then the two things on them that move: ripples on the water and the moss catching the lantern
  drawTerrain(lv, P, s, cam.x - halfW, cam.y - halfH, cam.x + halfW, cam.y + halfH, S, offx, offy);
  ctx.lineCap = 'round'; ctx.lineWidth = 1;
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (lv.grid[r][c] === '#') continue;
    const h = hash(c * 3, r * 7); if (h <= .86) continue; const h2 = hash(r * 5, c * 13);
    ctx.strokeStyle = `rgba(${P.water},${(.05 + .04 * Math.sin(t * 1.3 + h2 * 9)).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(c * CELL + (10 + h2 * 44) * CS, r * CELL + (10 + h * 44) * CS, (12 + 10 * h2) * CS, (4 + 3 * h) * CS, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  if (quality.level < 2) {
    const sc = Math.floor(s.x / CELL), sr = Math.floor(s.y / CELL); ctx.globalCompositeOperation = 'lighter';
    for (let r = Math.max(1, sr - 6); r <= Math.min(lv.rows - 1, sr + 6); r++) for (let c = Math.max(0, sc - 6); c <= Math.min(lv.cols - 1, sc + 6); c++) {
      if (lv.grid[r][c] !== '#' || lv.grid[r - 1][c] === '#') continue;
      const f = clamp(1 - dist((c + .5) * CELL, r * CELL, s.x, s.y) / 560, 0, 1); if (f > .4) glow(ctx, (c + .5) * CELL, r * CELL, 44, P.moss, (f - .4) * .3);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
