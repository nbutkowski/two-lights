/* The drowned forest behind and in front of the sea. */
import { TAU, hash } from '../../engine/math.js';
import { glow, quality, screen } from '../../engine/screen.js';

// a layer of trunks: tapering columns with a bend and a branch or two, seeded by their chunk, sliding with the camera
export function drawTrunks(g, camx, camy, factor, chunk, count, wScale, rgb, alpha, t) {
  const ox = camx * factor, oy = camy * factor * .3;
  const c0 = Math.floor((ox - screen.cssW / 2) / chunk) - 1, c1 = Math.floor((ox + screen.cssW / 2) / chunk) + 1;
  g.fillStyle = `rgba(${rgb},${alpha})`; g.strokeStyle = g.fillStyle; g.lineCap = 'round';
  for (let cx = c0; cx <= c1; cx++) for (let i = 0; i < count; i++) {
    const h1 = hash(cx * 11 + i * 131, i * 17 + 3), h2 = hash(cx * 5 + i * 29, 101 + i), h3 = hash(cx + i * 7, 9 - i);
    const x = cx * chunk + h1 * chunk - ox + screen.cssW / 2, w = wScale * (.6 + h2 * .9), bend = (h2 - .5) * w * 1.6, sway = Math.sin(t * .25 + h3 * 6) * 2, top = -40 - oy * .5, base = screen.cssH + 40 - oy * .5;
    g.beginPath(); g.moveTo(x - w * .5 + sway, top); g.quadraticCurveTo(x - w * .8 + bend, (top + base) / 2, x - w * 1.15, base); g.lineTo(x + w * 1.15, base); g.quadraticCurveTo(x + w * .8 + bend, (top + base) / 2, x + w * .5 + sway, top); g.closePath(); g.fill();
    g.lineWidth = w * .22;
    for (let b = 0; b < 2; b++) {
      const hy = hash(cx * 3 + b, i * 13 + b), dir = hash(b, cx * 7 + i) > .5 ? 1 : -1, y = top + (base - top) * (.1 + hy * .4), L = chunk * (.22 + .28 * hash(b + 5, cx * 3 + i + 1));
      g.beginPath(); g.moveTo(x + dir * w * .5, y); g.quadraticCurveTo(x + dir * L * .5, y - L * .2, x + dir * L, y - L * .5); g.stroke();
    }
  }
}

// the motes: pollen and spore drifting in the air, rising slowly, each on its own slow breath
export function drawMotes(g, camx, camy, factor, chunk, count, size, rgb, alpha, t) {
  const ox = camx * factor, oy = camy * factor;
  const c0 = Math.floor((ox - screen.cssW / 2) / chunk) - 1, c1 = Math.floor((ox + screen.cssW / 2) / chunk) + 1;
  const r0 = Math.floor((oy - screen.cssH / 2) / chunk) - 1, r1 = Math.floor((oy + screen.cssH / 2) / chunk) + 1;
  g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgb(${rgb})`; if (quality.level >= 2) count = Math.ceil(count / 2);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) for (let i = 0; i < count; i++) {
    const h1 = hash(cx * 7 + i * 131, cy * 13 + i * 17), h2 = hash(cx * 3 + i * 29, cy * 5 + i * 101), h3 = hash(cx + i, cy - i);
    const u = ((t * (5 + 8 * h3) / chunk + h2) % 1 + 1) % 1, dx = Math.sin(t * (.25 + h3 * .3) + h1 * 9) * 14;
    const sx = cx * chunk + h1 * chunk - ox + screen.cssW / 2 + dx, sy = cy * chunk + (1 - u) * chunk - oy + screen.cssH / 2;
    const a = alpha * Math.sin(u * Math.PI) * (.4 + .6 * (.5 + .5 * Math.sin(t * (1 + h3 * 2) + h1 * 20)));
    if (a < .02) continue;
    g.globalAlpha = a; g.beginPath(); g.arc(sx, sy, size * (.6 + h3), 0, TAU); g.fill();
    if (h3 > .72) { g.globalAlpha = a * .22; g.beginPath(); g.arc(sx, sy, size * 3.6, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

// light through gaps in the canopy: a few slanting shafts that breathe
function drawShafts(g, rgb, strength, t, camx) {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const h = hash(i * 7, 3), x0 = screen.cssW * (.05 + h * .9) - camx * .03 + Math.sin(t * .11 + i) * 30, w = 30 + 60 * hash(i, 11), a = strength * (.55 + .45 * Math.sin(t * .23 + i * 2)), run = screen.cssH * .32;
    const gr = g.createLinearGradient(x0, 0, x0 + run, screen.cssH); gr.addColorStop(0, `rgba(${rgb},${a * .22})`); gr.addColorStop(.6, `rgba(${rgb},${a * .06})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0 - w, 0); g.lineTo(x0 + w, 0); g.lineTo(x0 + w * 1.4 + run, screen.cssH); g.lineTo(x0 - w * 1.8 + run, screen.cssH); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
}

// everything behind the water: sky, the gap in the canopy, far trunks in the haze, nearer trunks dark, light, motes
export function drawForest(g, P, camx, camy, t, dim) {
  const sky = g.createLinearGradient(0, 0, 0, screen.cssH); sky.addColorStop(0, P.sky[0]); sky.addColorStop(1, P.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, screen.cssW, screen.cssH);
  g.globalCompositeOperation = 'lighter'; glow(g, screen.cssW * .78 - camx * .015, screen.cssH * .04 - camy * .015, screen.cssH * .6, P.shaft, dim ? .05 : .1); g.globalCompositeOperation = 'source-over';
  drawTrunks(g, camx, camy, .08, 140, 1, 13, P.haze, .13, t);
  drawTrunks(g, camx, camy, .16, 230, 1, 22, P.canopy, .55, t);
  drawMotes(g, camx, camy, .2, 260, 3, 1.1, P.mote, .42, t);
  drawTrunks(g, camx, camy, .3, 420, 1, 44, P.canopy, .85, t);
  if (quality.level < 2) drawShafts(g, P.shaft, dim ? .35 : 1, t, camx);
  drawMotes(g, camx, camy, .42, 320, 2, 1.7, P.mote, .6, t);
}

// leaves hanging into the top of the frame, nearer than anything: the Hollow closing over you
export function drawCanopy(g, P, camx, camy, t) {
  const factor = 1.3, chunk = 230, ox = camx * factor, c0 = Math.floor((ox - screen.cssW / 2) / chunk) - 1, c1 = Math.floor((ox + screen.cssW / 2) / chunk) + 1;
  g.fillStyle = `rgba(${P.fg},.9)`; g.strokeStyle = g.fillStyle; g.lineCap = 'round';
  for (let cx = c0; cx <= c1; cx++) {
    const h1 = hash(cx * 17, 5), h2 = hash(cx * 3, 77), h3 = hash(cx, 31); if (h3 < .3) continue;
    const x = cx * chunk + h1 * chunk - ox + screen.cssW / 2, L = 36 + 60 * h2, sway = Math.sin(t * .5 + h1 * 7) * 4;
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, -10); g.quadraticCurveTo(x + sway * 2, L * .5, x + sway, L); g.stroke();
    for (let k = 0; k < 5; k++) {
      const u = .2 + k * .19, lx = x + sway * 2 * u, ly = L * u, side = k % 2 ? 1 : -1, ls = 8 + 8 * hash(cx + k, 9);
      g.save(); g.translate(lx, ly); g.rotate(side * (.8 + .4 * h2)); g.beginPath(); g.ellipse(side * ls, 0, ls, ls * .4, 0, 0, TAU); g.fill(); g.restore();
    }
  }
}
