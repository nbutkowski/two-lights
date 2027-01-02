/* The three cold things the last Big Dark wears, and what shows of it as they come off. shadows.js draws the Big Dark itself, and these over it.
   Each is the mark of a guardian met on the way here: the Shell King's shell, the Siren Mother's maw, the bars the first Big Dark kept a light behind.
   Every tell is its own picture: the shell lifts and lays a lane the way it will charge, the maw fattens and then the water streams into it, the bars shake. */
import { TAU, clamp } from '../../engine/math.js';
import { glow } from '../../engine/screen.js';
import { leafPath } from './brushes.js';

const BONE = 'rgba(201,194,178,0.9)', PINK = '#ff9ac0', IRON = 'rgba(176,190,216,0.95)', UNDER = 'rgba(8,4,18,0.9)';
const lit = (g, draw) => { g.globalCompositeOperation = 'lighter'; draw(); g.globalCompositeOperation = 'source-over'; };

// one wing case, on the side `s`: from the top of the hood round the shoulder to the hem, up the seam, and round the face
function wingCase(g, r, s) {
  g.beginPath(); g.moveTo(s * r * .1, -r * .95);
  g.quadraticCurveTo(s * r * 1.05, -r * .8, s * r, r * .05);
  g.quadraticCurveTo(s * r * .95, r * .85, s * r * .08, r);
  g.lineTo(s * r * .08, r * .38);
  g.quadraticCurveTo(s * r * .62, r * .3, s * r * .5, -r * .3);
  g.quadraticCurveTo(s * r * .42, -r * .75, s * r * .1, -r * .95);
  g.closePath();
}

// the shell: a stag beetle's wing cases shut round it, and the horns over its hood. Reared, the cases lift and a lane shows the way it will go; cracked, they stand apart
function drawShell(g, e, t, r) {
  const open = e.mode === 'sing', rear = clamp(e.mouth || 0, 0, 1), hurt = Math.round((1 - clamp(e.hpf, 0, 1)) * 5);
  if (rear > 0) {
    // the way it will charge: a lane laid on the water, and marks running down it
    g.save(); g.rotate(e.face || 0);
    g.fillStyle = `rgba(255,120,160,${(.06 + .16 * rear).toFixed(3)})`; g.beginPath(); g.moveTo(r * .5, -r * .62); g.lineTo(r * 4.2, -r * .4); g.lineTo(r * 4.2, r * .4); g.lineTo(r * .5, r * .62); g.closePath(); g.fill();
    g.strokeStyle = `rgba(255,150,190,${(.3 + .6 * rear).toFixed(3)})`; g.lineWidth = 3; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const x = r * (1.3 + ((t * 1.6 + k / 3) % 1) * 2.6); g.beginPath(); g.moveTo(x - 12, -16); g.lineTo(x, 0); g.lineTo(x - 12, 16); g.stroke(); }
    g.lineCap = 'butt'; g.restore();
  }
  if (open) lit(g, () => glow(g, 0, r * .1, r * 1.1, '255,120,170', .5 + .25 * Math.sin(t * 10)));
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * r * (open ? .14 : .05 * rear), -r * .06 * rear); g.rotate(s * (open ? .1 : .05 * rear));
    wingCase(g, r, s); g.fillStyle = '#1b1430'; g.fill();
    g.strokeStyle = open ? PINK : rear > 0 ? `rgba(255,150,190,${(.6 + .4 * Math.sin(t * 25)).toFixed(3)})` : BONE; g.lineWidth = 2.5; g.stroke();
    g.strokeStyle = 'rgba(201,194,178,0.3)'; g.lineWidth = 1.5;
    for (const u of [.82, .66]) { g.beginPath(); g.moveTo(s * r * .5 * u + s * r * .12, -r * .62); g.quadraticCurveTo(s * r * u, r * .1, s * r * .5 * u, r * .8); g.stroke(); }
    if (open) { g.strokeStyle = PINK; g.lineWidth = 3; g.beginPath(); g.moveTo(s * r * .72, -r * .45); g.lineTo(s * r * .6, -r * .1); g.lineTo(s * r * .78, r * .15); g.lineTo(s * r * .58, r * .55); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5;
    for (let k = s > 0 ? 0 : 1; k < hurt; k += 2) { const y = -r * .4 + k * r * .24; g.beginPath(); g.moveTo(s * r * .62, y); g.lineTo(s * r * .84, y + r * .16); g.stroke(); }
    g.restore();
  }
  // the horns
  g.fillStyle = '#e6ebf7'; g.strokeStyle = 'rgba(64,52,84,0.9)'; g.lineWidth = 1.5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * .14, -r * .92); g.quadraticCurveTo(s * r * .62, -r * 1.5, s * r * .16, -r * 1.62); g.quadraticCurveTo(s * r * .4, -r * 1.4, s * r * .3, -r * .9); g.closePath(); g.fill(); g.stroke(); }
}

// the maw: a pitcher plant's mouth round its middle, lips folded shut over it. It fattens before it drags; dragging, the water streams in; for a ship it has nearly got the lips part
function drawMaw(g, e, t, r) {
  const open = clamp(e.mawOpen || 0, 0, 1), swell = e.mode === 'swell' ? clamp(e.mouth || 0, 0, 1) : 0, drags = e.mode === 'drag' || e.mode === 'sing', fat = 1 + .16 * swell + .08 * open;
  const cy = r * .3, rx = r * .9 * fat, ry = r * .5 * fat;
  if (drags) {
    // the water going in
    g.lineCap = 'round'; g.lineWidth = 2.5;
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + t * .35, u = (t * 1.1 + k * .37) % 1, far = r * (3.3 - 2.2 * u); g.strokeStyle = `rgba(159,243,236,${(Math.sin(Math.PI * u) * .6).toFixed(3)})`; g.beginPath(); g.moveTo(Math.cos(a) * far, cy + Math.sin(a) * far); g.lineTo(Math.cos(a + .06) * (far - 30), cy + Math.sin(a + .06) * (far - 30)); g.stroke(); }
    g.lineCap = 'butt';
  }
  // the vines it hangs by
  g.strokeStyle = 'rgba(90,160,90,0.75)'; g.lineWidth = 4; g.lineCap = 'round';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * rx * .9, cy); g.quadraticCurveTo(s * r * 1.15, -r * .3 + Math.sin(t * 2 + s) * 5, s * r * .55, -r * .8); g.stroke(); g.fillStyle = 'rgba(70,140,80,0.85)'; leafPath(g, s * r * 1.02, -r * .2, 18, 6, s > 0 ? -.5 : Math.PI + .5); g.fill(); }
  g.lineCap = 'butt';
  // the throat
  g.beginPath(); g.ellipse(0, cy, rx, ry, 0, 0, TAU); g.fillStyle = '#241040'; g.fill(); g.strokeStyle = 'rgba(150,210,150,0.85)'; g.lineWidth = 3; g.stroke();
  if (open > .02) { lit(g, () => glow(g, 0, cy, r * 1.5 * open, '255,150,200', .8 * open)); g.fillStyle = `rgba(255,170,210,${(.5 + .5 * open).toFixed(3)})`; g.beginPath(); g.ellipse(0, cy, rx * .62 * open, ry * .62 * open, 0, 0, TAU); g.fill(); }
  // the lips: folded in over the throat when it is shut, standing out from it when it gapes
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * TAU + .3, px = Math.cos(a) * rx, py = cy + Math.sin(a) * ry, turn = (1 - open) * 2.5 * (k % 2 ? 1 : -1) + Math.sin(t * 3 + k) * .06 * (1 + 3 * swell);
    leafPath(g, px, py, r * (.46 + .1 * swell), r * .15, a + turn); g.fillStyle = '#2c1650'; g.fill(); g.strokeStyle = open > .5 ? PINK : 'rgba(150,210,150,0.85)'; g.lineWidth = 2; g.stroke();
  }
  if (e.hpf < 1) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; for (let k = 0; k < Math.round((1 - clamp(e.hpf, 0, 1)) * 5); k++) { const x = -rx * .6 + k * rx * .3; g.beginPath(); g.moveTo(x, cy + ry * .55); g.lineTo(x + rx * .16, cy + ry * .9); g.stroke(); } }
}

// the bars: an arched frame over its chest and five bars down it, with the ember behind. Rattled they shake; with its guards down the two halves hang apart. Half shot away, two of them are stumps
function drawBars(g, e, t, r) {
  const open = e.mode === 'sing', shakes = e.mode === 'rattle', half = e.hpf <= .55, w = r * .62, top = -r * .05, foot = r * .95;
  const shake = k => shakes ? Math.sin(t * 55 + k * 2.1) * 3.5 : 0;
  if (open) lit(g, () => glow(g, 0, r * .36, r * .9, '255,150,120', .45 + .2 * Math.sin(t * 9)));
  for (const [col, lw] of [[UNDER, 7], [open ? PINK : IRON, 3.5]]) {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    g.beginPath(); g.arc(shake(9), top, w, Math.PI, TAU); g.stroke();
    g.beginPath(); g.moveTo(-w * 1.12, foot); g.lineTo(w * 1.12, foot); g.stroke();
    for (let k = -2; k <= 2; k++) {
      if (open && k === 0) continue;   // the middle one is out of the way
      const x = k * w / 2 + shake(k) + (open ? Math.sign(k) * w * (.5 - Math.abs(k) * .18) : 0), y0 = top - Math.sqrt(Math.max(0, 1 - (k / 2) ** 2)) * w, stump = half && Math.abs(k) === 1;
      g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (open ? Math.sign(k) * 6 : 0), stump ? top + r * .25 : foot); g.stroke();
    }
    g.lineCap = 'butt';
  }
  if (shakes) { g.strokeStyle = 'rgba(214,220,234,0.7)'; g.lineWidth = 2; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const y = top + k * r * .45; g.beginPath(); g.moveTo(s * (w + 10), y); g.lineTo(s * (w + 22), y - 6); g.stroke(); } }
}

const COLD = { shell: drawShell, maw: drawMaw, bars: drawBars };

// a cold thing, over the Big Dark that wears it. While the Big Dark waits in the nest it lies as low as the Big Dark does
export function drawCold(g, e, t, { r }) {
  const draw = COLD[e.job]; if (!draw) return;
  g.save(); g.translate(e.x, e.y);
  if (e.lurk) { g.globalAlpha *= .4; g.scale(.9, .55); }
  draw(g, e, t, r);
  g.restore();
}

// what shows of the Big Dark itself: its ember, larger for every cold thing it has lost; and, bare, the five ways a fan is about to go
export function drawBared(g, e, t, enemies) {
  if (e.lurk || e.sink > .3 || e.mode === 'heart') return;
  const r = e.r, lost = clamp(3 - enemies.filter(z => z.type === 'cold').length, 0, 3), m = clamp(e.mouth || 0, 0, 1);
  if (lost > 0) {
    lit(g, () => glow(g, e.x, e.y + r * .42, r * (.32 + .2 * lost), '255,180,90', .2 + .14 * lost + .06 * Math.sin(t * 3)));
    g.fillStyle = `rgba(255,214,150,${(.6 + .13 * lost).toFixed(3)})`; g.beginPath(); g.arc(e.x, e.y + r * .42, 3.5 + 1.6 * lost, 0, TAU); g.fill();
  }
  if (lost === 3 && m > 0 && e.mode !== 'stun' && e.mode !== 'blink') {
    g.strokeStyle = `rgba(226,170,255,${(.2 + .6 * m).toFixed(3)})`; g.lineWidth = 2.5; g.lineCap = 'round'; g.setLineDash([3, 9]); g.lineDashOffset = -t * 50;
    for (let k = -2; k <= 2; k++) { const a = (e.face || 0) + k * .3; g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * .9, e.y + Math.sin(a) * r * .9); g.lineTo(e.x + Math.cos(a) * (r * .9 + 40 + 130 * m), e.y + Math.sin(a) * (r * .9 + 40 + 130 * m)); g.stroke(); }
    g.setLineDash([]); g.lineCap = 'butt';
  }
}
