/* Shared ways to paint: palettes, brass, wood, plaques, leaves, gems, wrapped text. */
import { TAU, hash } from '../../engine/math.js';
import { glow } from '../../engine/screen.js';
import { FIRST_SEA, seaDef } from '../content/journey.js';
import { GEMS } from '../content/gems.js';

/* the Hollow: a flooded night forest, one palette per sea. sky top and bottom; bark body and its lit face; the rim light; moss; the far haze and the near canopy; the light shafts; the motes in the air; the darkness between lights; the water */
export const palFor = sea => (seaDef(sea) || seaDef(FIRST_SEA)).palette;
export const SERIF = 'ui-rounded, "SF Pro Rounded", "Nunito", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';   // the name is older than the choice: it is a rounded sans now, the same as the page
export const BRASS = '214,186,124';

// a brass frame: two hairlines and a small flourish at each corner, the way a lacquer panel is edged
// brass that catches the light: a gradient across the panel, so each corner sits in a different tone
function brassGrad(g, x, y, w, h, bright) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  const c = bright ? ['#fff3c8', '#d2ad5e', '#fff0bd', '#a98538', '#f3dc9c'] : ['#f3dc9c', '#a8853f', '#ecd08a', '#7a5c24', '#d9b86a'];
  [0, .26, .5, .74, 1].forEach((o, i) => gr.addColorStop(o, c[i])); return gr;
}

function brassFrame(g, x, y, w, h, a = 1, bright) {
  g.save(); g.globalAlpha *= a; g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 1; g.strokeRect(x - .5, y - .5, w + 1, h + 1);   // the dark seat the brass sits in
  const gr = brassGrad(g, x, y, w, h, bright);
  g.strokeStyle = gr; g.lineWidth = 1.5; g.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5);
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  g.strokeStyle = `rgba(${BRASS},.3)`; g.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
  // the corners: a double bracket, two curls meeting at a bead, a leaf, a highlight
  [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
    g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(cx + sx * 2.5, cy + sy * 20); g.lineTo(cx + sx * 2.5, cy + sy * 2.5); g.lineTo(cx + sx * 20, cy + sy * 2.5); g.stroke();
    g.strokeStyle = gr; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx + sx * 2.5, cy + sy * 20); g.lineTo(cx + sx * 2.5, cy + sy * 2.5); g.lineTo(cx + sx * 20, cy + sy * 2.5); g.stroke();
    g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx + sx * 8.5, cy + sy * 8.5); g.quadraticCurveTo(cx + sx * 14, cy + sy * 8.5, cx + sx * 16.5, cy + sy * 15.5); g.stroke();
    g.beginPath(); g.moveTo(cx + sx * 8.5, cy + sy * 8.5); g.quadraticCurveTo(cx + sx * 8.5, cy + sy * 14, cx + sx * 15.5, cy + sy * 16.5); g.stroke();
    g.lineWidth = 1; g.beginPath(); g.moveTo(cx + sx * 12.5, cy + sy * 12.5); g.quadraticCurveTo(cx + sx * 14.5, cy + sy * 10.5, cx + sx * 17.5, cy + sy * 13.5); g.stroke();
    g.fillStyle = gr; g.beginPath(); g.arc(cx + sx * 8.5, cy + sy * 8.5, 2.1, 0, TAU); g.fill();
    g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(cx + sx * 16.1, cy + sy * 15.9, 1.2, 0, TAU); g.fill();
    g.beginPath(); g.arc(cx + sx * 7.7, cy + sy * 7.7, .8, 0, TAU); g.fill();
  });
  g.restore();
}

// the wood under the brass: a tile of warm wavy streaks, drawn once
let woodPat = null;

function woodPattern(g) {
  if (woodPat) return woodPat;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const w = c.getContext('2d'); w.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const h1 = hash(i * 13, 7), h2 = hash(i * 29, 3), h3 = hash(i, 11), y = h1 * 128, amp = 1.5 + 5 * h2, ph = h3 * TAU;
    w.strokeStyle = `rgba(255,200,130,${.015 + .045 * h3 * h3})`; w.lineWidth = .6 + 2.4 * h2;
    w.beginPath(); for (let x = 0; x <= 256; x += 6) w.lineTo(x, y + Math.sin(x / 256 * TAU + ph) * amp + Math.sin(x / 256 * TAU * 6 + ph * 3) * 1.3); w.stroke();
  }
  for (let i = 0; i < 5; i++) { const h = hash(i * 3, 29); w.strokeStyle = 'rgba(0,0,0,.12)'; w.lineWidth = 1.2; w.beginPath(); for (let x = 0; x <= 256; x += 6) w.lineTo(x, h * 128 + Math.sin(x / 256 * TAU + h * 9) * 4); w.stroke(); }
  return woodPat = g.createPattern(c, 'repeat');
}

// a lacquer plaque: dark wood, a sheen across the top, grain, and its brass frame
export function plaque(g, x, y, w, h, a = 1) {
  g.save(); g.globalAlpha *= a;
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(28,19,11,.975)'); gr.addColorStop(1, 'rgba(9,6,4,.985)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = woodPattern(g); g.fillRect(x, y, w, h);
  const sh = g.createLinearGradient(0, y, 0, y + h * .5); sh.addColorStop(0, 'rgba(255,220,160,.045)'); sh.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = sh; g.fillRect(x, y, w, h * .5);
  g.restore(); brassFrame(g, x, y, w, h, a);
}

// a title rule: a hairline either side of a brass diamond
export function rule(g, cx, y, w, a = 1) {
  g.save(); g.globalAlpha *= a; const gr = brassGrad(g, cx - w / 2, y - 6, w, 12);
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - w / 2, y + 2); g.lineTo(cx - 14, y + 2); g.moveTo(cx + 14, y + 2); g.lineTo(cx + w / 2, y + 2); g.stroke();
  g.strokeStyle = gr; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - w / 2, y + .5); g.lineTo(cx - 14, y + .5); g.moveTo(cx + 14, y + .5); g.lineTo(cx + w / 2, y + .5); g.stroke();
  g.fillStyle = gr; g.beginPath(); g.moveTo(cx, y - 4.5); g.lineTo(cx + 5, y + .5); g.lineTo(cx, y + 5.5); g.lineTo(cx - 5, y + .5); g.closePath(); g.fill();
  g.fillStyle = '#fff0c0'; g.beginPath(); g.moveTo(cx, y - 2); g.lineTo(cx + 2.5, y + .5); g.lineTo(cx, y + 3); g.lineTo(cx - 2.5, y + .5); g.closePath(); g.fill();
  g.fillStyle = gr; g.beginPath(); g.arc(cx - 9.5, y + .5, 1.7, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + 9.5, y + .5, 1.7, 0, TAU); g.fill();
  g.restore();
}

export function blobPath(g, x, y, r, t, seed, k = 3) {
  g.beginPath();
  for (let i = 0; i <= 26; i++) { const an = i / 26 * TAU, rr = r * (1 + .1 * Math.sin(an * k + t * 4 + seed)); g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
  g.closePath();
}

// a leaf: a pointed oval with its stem at (x, y), pointing along ang
export function leafPath(g, x, y, len, w, ang) { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -w, len, 0); g.quadraticCurveTo(len * .5, w, 0, 0); g.closePath(); g.restore(); }
function gemPath(g, x, y, r) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TAU / 6; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }

export function drawGem(g, x, y, k, t, big) {
  const G = GEMS[k], r = big ? 15 : 12, bob = Math.sin(t * 2 + x) * 3;
  g.globalCompositeOperation = 'lighter'; glow(g, x, y + bob, 46, G.rgb, .5 + .15 * Math.sin(t * 4)); g.globalCompositeOperation = 'source-over';
  g.fillStyle = G.col; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; gemPath(g, x, y + bob, r); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(x - r * .35, y + bob - r * .45); g.lineTo(x + r * .1, y + bob - r * .7); g.lineTo(x - r * .1, y + bob - r * .1); g.closePath(); g.fill();
}

export function wrapText(g, text, x, y, maxW, lh) { let line = ''; for (const w of text.split(' ')) { const test = line ? line + ' ' + w : w; if (line && g.measureText(test).width > maxW) { g.fillText(line, x, y); y += lh; line = w; } else line = test; } if (line) g.fillText(line, x, y); }
