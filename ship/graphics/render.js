/* One picture, back to front. */
import { TV, device } from '../../engine/device.js';
import { clamp, dist, lerp } from '../../engine/math.js';
import { cam, canvas, ctx, dctx, glow, screen, shipScreen } from '../../engine/screen.js';
import { guardianOf } from '../content/shadows.js';
import { CELL, FIREFLY, SHIP_MAX } from '../content/tuning.js';
import { palFor } from './brushes.js';
import { renderCtrl } from './controller.js';
import { drawCanopy, drawForest } from './forest.js';
import { drawGuide } from './guide.js';
import { drawMini } from './map.js';
import { drawMarks, drawPillars, drawSpring } from './mere.js';
import { drawGuardianBar, drawHurt, drawStick, drawTally, drawTheft, drawTitleCard, drawVictory, drawVignette } from './overlay.js';
import { drawBeacons, drawBlobs, drawCages, drawChunks, drawCrystals, drawCurrents, drawDarkness, drawDoors, drawFly, drawFreedLights, drawGems, drawLighthouses, drawMoss, drawNest, drawRing, drawSlime, drawTurningEye, drawSparks, drawTorches, drawWebs } from './sea.js';
import { drawShadows } from './shadows.js';
import { burner, drawBramble, drawBullets, drawLightArcs, drawShield, drawShip } from './ship.js';
import { drawBanks } from './terrain.js';

export function render(v, now, dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070a18'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (device.mode === 'ctrl') { renderCtrl(v && v.lv ? v : null, now, dt); return; }
  if (!v || !v.lv) return;
  const lv = v.lv, s = v.ship, t = v.time;
  // the camera breathes: pulls back as the ship speeds up or a guardian is near, punches in on a hit
  {
    const spd = clamp(Math.hypot(s.vx, s.vy) / SHIP_MAX, 0, 1.3), bossNear = !!guardianOf(v, e => e.mode !== 'flee' && dist(e.x, e.y, s.x, s.y) < 760);
    const want = (1 - .09 * spd) * (bossNear ? .9 : 1);
    screen.zoom = lerp(screen.zoom, want, 1 - Math.exp(-dt * 2.2)); screen.kick = Math.max(0, screen.kick - dt * 3.5);
    screen.scale = screen.baseScale * screen.zoom * (1 + screen.kick * .35);
  }
  const tx = s.x + s.vx * .35, ty = s.y + s.vy * .35 + (TV ? 0 : screen.cssH * .055 / screen.scale);
  if (!cam.init || cam.lv !== lv) { cam.x = tx; cam.y = ty; cam.init = true; cam.lv = lv; }
  const k = 1 - Math.exp(-dt * 3.5); cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, k);
  const halfW = screen.cssW / 2 / screen.scale, halfH = screen.cssH / 2 / screen.scale;
  cam.x = clamp(cam.x, halfW, lv.W - halfW); cam.y = clamp(cam.y, halfH, lv.H - halfH);
  const shx = (Math.random() - .5) * v.shake * 16, shy = (Math.random() - .5) * v.shake * 16;
  shipScreen.x = (s.x - cam.x) * screen.scale + screen.cssW / 2; shipScreen.y = (s.y - cam.y) * screen.scale + screen.cssH / 2;

  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  const P = palFor(lv.sea);
  drawForest(ctx, P, cam.x, cam.y, t, lv.dim);

  const S = screen.scale * screen.dpr;
  const offx = (screen.cssW / 2 - cam.x * screen.scale + shx) * screen.dpr, offy = (screen.cssH / 2 - cam.y * screen.scale + shy) * screen.dpr;
  ctx.setTransform(S, 0, 0, S, offx, offy);
  const c0 = Math.max(0, Math.floor((cam.x - halfW) / CELL) - 1), c1 = Math.min(lv.cols - 1, Math.floor((cam.x + halfW) / CELL) + 1);
  const r0 = Math.max(0, Math.floor((cam.y - halfH) / CELL) - 1), r1 = Math.min(lv.rows - 1, Math.floor((cam.y + halfH) / CELL) + 1);
  const rock = (c, r) => c < 0 || r < 0 || c >= lv.cols || r >= lv.rows || lv.grid[r][c] === '#';
  // nothing outside the frame is drawn: a sea holds far more than the screen does
  const vx0 = cam.x - halfW - 20, vx1 = cam.x + halfW + 20, vy0 = cam.y - halfH - 20, vy1 = cam.y + halfH + 20;
  const seen = (x, y, r) => x + r > vx0 && x - r < vx1 && y + r > vy0 && y - r < vy1;
  const hole = (x, y, r, a) => { if (seen(x, y, r)) glow(dctx, x, y, r, '0,0,0', a); };
  const f = { v, lv, s, t, now, dt, P, S, offx, offy, c0, c1, r0, r1, halfW, halfH, rock, seen, hole };   // this frame, for everything that draws in it

  drawBanks(f);
  drawCurrents(f);
  drawMarks(f);
  drawTurningEye(f);
  drawMoss(f);
  drawCages(f);
  drawFreedLights(f);
  drawDoors(f);
  drawBeacons(f);
  drawLighthouses(f);
  drawRing(f);
  drawNest(f);
  drawCrystals(f);
  drawPillars(f);
  // idle / stolen fireflies
  v.ff.forEach((f, i) => { if (f.status !== FIREFLY.ABOARD && seen(f.x, f.y, 60)) drawFly(ctx, f, i, t, dt, v); });
  drawLightArcs(f);
  drawSlime(f);
  drawWebs(f);
  drawTorches(f);
  drawGems(f);
  drawChunks(f);
  drawBlobs(f);
  drawShadows(f);
  drawBullets(f);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x, s.y, 230, '255,200,120', v.dim ? .07 : .11); ctx.globalCompositeOperation = 'source-over';
  drawBramble(f);
  drawShield(f);
  drawShip(ctx, v, t);
  v.ff.forEach((f, i) => { if (f.status === FIREFLY.ABOARD) drawFly(ctx, f, i, t, dt, v); });
  drawSpring(f);
  drawSparks(f);
  drawDarkness(f);

  // screen-space overlays
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  drawVignette();
  drawCanopy(ctx, P, cam.x, cam.y, t);
  drawHurt(f);
  drawGuide(f);
  drawGuardianBar(f);
  drawTitleCard(f);
  drawTheft(f);
  drawVictory(f);
  drawTally(f);
  // the thumbstick under the thumb, and the same push shown at the ship, where the eyes are
  burner.prime = 0;
  drawStick(f);
  drawMini(v);
}
