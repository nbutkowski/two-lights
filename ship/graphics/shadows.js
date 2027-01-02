/* What every shadow looks like. A new kind needs a line in PORTRAITS. */
import { TAU, clamp, dist, hash } from '../../engine/math.js';
import { ctx, glow } from '../../engine/screen.js';
import { BOSS_DEF, ETYPES, kindOf } from '../content/shadows.js';
import { sideOf, wearsPlates } from '../rules/shell-king.js';
import { SERIF, blobPath, leafPath } from './brushes.js';
import { drawColdLamp, drawFlurry, drawWinterMother } from './mere.js';
import { drawHollowMother, drawSac, drawWoken } from './hollow-mother.js';
import { drawBared, drawCold } from './last-dark.js';
import { drawHorace } from './shell-king.js';

export function eyes(g, x, y, dx, dy, r, col = '#efe6ff') { g.fillStyle = col; g.beginPath(); g.arc(x - dx, y + dy, r, 0, TAU); g.fill(); g.beginPath(); g.arc(x + dx, y + dy, r, 0, TAU); g.fill(); }

/* the creatures of the Hollow. Every one is something of the forest the Dark has hollowed out: moths, an owl, a magpie, a toadstool,
   a bark gall, a stag beetle, a pitcher plant, a pike, a leaf eddy, a puffball, a thistle burr, and the Dark itself, a cowl of smoke and root.
   Pale eyes and a violet rim mark them all as its. The telegraphs are unchanged: pink for a dive, a windup or a crack, a glowing mouth before a spit */
const RIM = 'rgba(196,150,255,0.75)', INK = '#120722', PALE = '#efe6ff';
const PLATE_OUT = 34;   // how far from the Shell King's middle each plate rides (ship/rules/shell-king.js puts it there)

function drawWisp(g, e, t) {
  // a shadow moth: two pairs of soft wings, a pale eyespot on each, feathered antennae
  const a = Math.atan2(e.vy, e.vx) || 0, flap = .4 + .6 * Math.abs(Math.sin(t * 9 + e.id));
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.fillStyle = INK; g.lineWidth = 1.2;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(2, 0); g.quadraticCurveTo(7, s * 15 * flap, -4, s * 17 * flap); g.quadraticCurveTo(-6, s * 6, -1, s * 2); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-1, s * 2); g.quadraticCurveTo(-9, s * 13 * flap, -15, s * 9 * flap); g.quadraticCurveTo(-9, s * 3, -3, s); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(239,230,255,.7)'; g.beginPath(); g.arc(0, s * 9.5 * flap, 2, 0, TAU); g.fill(); g.fillStyle = INK;
  }
  g.beginPath(); g.ellipse(-2, 0, 7, 2.6, 0, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(239,230,255,.5)'; g.beginPath(); g.moveTo(4, -1); g.quadraticCurveTo(8, -3, 11, -6); g.moveTo(4, 1); g.quadraticCurveTo(8, 3, 11, 6); g.stroke();
  g.fillStyle = PALE; g.beginPath(); g.arc(4, 0, 1.6, 0, TAU); g.fill();
  g.restore();
}

function drawHunter(g, e, t) {
  // a shadow owl: round head with ear tufts and two great pale eyes; wings wide while it circles, swept back on the dive
  const a = Math.atan2(e.vy, e.vx), dive = e.mode === 'dive', flap = Math.sin(t * (dive ? 22 : 11) + e.id) * (dive ? .25 : .6);
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.fillStyle = INK;
  for (const s of [-1, 1]) {
    const sw = dive ? -14 : 2, span = dive ? 22 : 30;
    g.beginPath(); g.moveTo(-2, s * 5); g.quadraticCurveTo(sw - 8, s * (16 + flap * 8), sw - span, s * (12 + flap * 12)); g.lineTo(sw - span + 6, s * (6 + flap * 6)); g.lineTo(sw - span + 11, s * (9 + flap * 8)); g.quadraticCurveTo(sw - 10, s * 6, -6, s * 1.5); g.closePath(); g.fill(); g.stroke();
  }
  g.beginPath(); g.moveTo(8, 0); g.quadraticCurveTo(4, -9, -8, -7); g.lineTo(-18, -4); g.lineTo(-15, 0); g.lineTo(-18, 4); g.lineTo(-8, 7); g.quadraticCurveTo(4, 9, 8, 0); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(7, 0, 8.5, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(9, -7); g.lineTo(15, -12); g.lineTo(12.5, -4.5); g.closePath(); g.fill(); g.beginPath(); g.moveTo(9, 7); g.lineTo(15, 12); g.lineTo(12.5, 4.5); g.closePath(); g.fill();
  if (dive) { g.strokeStyle = 'rgba(255,120,160,0.9)'; g.beginPath(); g.arc(7, 0, 10.5, 0, TAU); g.stroke(); }
  g.fillStyle = PALE; g.beginPath(); g.arc(9, -3.6, 2.9, 0, TAU); g.fill(); g.beginPath(); g.arc(9, 3.6, 2.9, 0, TAU); g.fill();
  g.fillStyle = '#0d0419'; g.beginPath(); g.arc(10, -3.6, 1.1, 0, TAU); g.fill(); g.beginPath(); g.arc(10, 3.6, 1.1, 0, TAU); g.fill();
  g.fillStyle = '#d6ba7c'; g.beginPath(); g.moveTo(14.5, 0); g.lineTo(10.5, -1.6); g.lineTo(10.5, 1.6); g.closePath(); g.fill();
  g.restore();
}

function drawShade(g, e, t) {
  // a shade: a scrap torn from the Big Dark's cloak. A small cowl with two slit eyes, and tatters that trail behind it. Its cloak is drawn over it
  const a = Math.atan2(e.vy, e.vx) || 0, dive = e.mode === 'dive', flap = Math.sin(t * (dive ? 20 : 8) + e.id);
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.fillStyle = '#0a0416';
  g.beginPath(); g.moveTo(13, 0); g.quadraticCurveTo(8, -12, -4, -10); g.lineTo(-22, -7 + flap * 3); g.lineTo(-13, -2); g.lineTo(-26, flap * 4); g.lineTo(-13, 2); g.lineTo(-22, 7 + flap * 3); g.lineTo(-4, 10); g.quadraticCurveTo(8, 12, 13, 0); g.closePath(); g.fill(); g.stroke();
  if (dive) { g.strokeStyle = 'rgba(255,120,160,0.9)'; g.beginPath(); g.arc(3, 0, 13, 0, TAU); g.stroke(); }
  g.fillStyle = PALE; for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(6, sg * 4, 3, 1.3, sg * .5, 0, TAU); g.fill(); }
  g.restore();
}

function drawMagpie(g, e, t) {
  // a magpie, as a magpie is: long tail, white shoulders and belly, a glint in the eye, and a gold beak for the thieving
  const a = Math.atan2(e.vy, e.vx), flap = Math.sin(t * 20 + e.id) * .8;
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.fillStyle = '#1a1030';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(0, s * 4); g.quadraticCurveTo(-6, s * (16 + flap * 8), -20, s * (14 + flap * 10)); g.lineTo(-14, s * (9 + flap * 6)); g.quadraticCurveTo(-8, s * 6, -4, s * 2); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(239,230,255,.85)'; g.beginPath(); g.moveTo(-3, s * 4); g.quadraticCurveTo(-7, s * 9, -12, s * 9.5); g.quadraticCurveTo(-8, s * 5, -5, s * 2.5); g.closePath(); g.fill(); g.fillStyle = '#1a1030';
  }
  g.beginPath(); g.moveTo(14, 0); g.quadraticCurveTo(6, -8, -8, -5); g.lineTo(-30, -2.5); g.lineTo(-33, 0); g.lineTo(-30, 2.5); g.lineTo(-8, 5); g.quadraticCurveTo(6, 8, 14, 0); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(239,230,255,.9)'; g.beginPath(); g.ellipse(-2, 0, 7, 3.2, 0, 0, TAU); g.fill();
  g.fillStyle = '#d6ba7c'; g.beginPath(); g.moveTo(18, 0); g.lineTo(11, -2.5); g.lineTo(11, 2.5); g.closePath(); g.fill();
  g.fillStyle = PALE; g.beginPath(); g.arc(8, -2.5, 1.8, 0, TAU); g.fill();
  g.restore();
}

function drawBarnacle(g, e, t, { r }) {
  // a bark gall: a knot grown on the bank with growth rings and rootlets, and a hole with something green looking out of it. A husk is the dead one
  const husk = e.type === 'husk';
  g.fillStyle = husk ? '#231d2c' : '#2a1a0f'; g.strokeStyle = husk ? 'rgba(170,165,190,0.6)' : 'rgba(214,186,124,0.55)'; g.lineWidth = 1.6;
  blobPath(g, e.x, e.y, r, 0, e.id, 5); g.fill(); g.stroke();
  g.strokeStyle = husk ? 'rgba(170,165,190,0.22)' : 'rgba(214,186,124,0.22)'; g.lineWidth = 1; for (let i = 1; i <= 2; i++) { blobPath(g, e.x, e.y, r * (1 - i * .28), 0, e.id, 5); g.stroke(); }
  g.strokeStyle = husk ? 'rgba(170,165,190,0.4)' : 'rgba(214,186,124,0.4)'; g.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) { const a = Math.PI * .55 + i * .3 + hash(e.id, i) * .2; g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * .9, e.y + Math.sin(a) * r * .9); g.quadraticCurveTo(e.x + Math.cos(a) * r * 1.3, e.y + Math.sin(a) * r * 1.3 + 4, e.x + Math.cos(a + .25) * r * 1.6, e.y + Math.sin(a + .25) * r * 1.6 + 6); g.stroke(); }
  g.fillStyle = '#07030d'; g.beginPath(); g.ellipse(e.x, e.y - 3, 7, 5.5, 0, 0, TAU); g.fill();
  if (husk) { g.strokeStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(e.x - 6, e.y - 10); g.lineTo(e.x + 2, e.y); g.lineTo(e.x - 3, e.y + 8); g.stroke(); g.globalAlpha = .5 + .5 * Math.sin(t * 6); eyes(g, e.x, e.y - 3, 3, 0, 1.3, '#c9b8ff'); g.globalAlpha = 1; }
  else { const m = e.mouth > 0; g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - 3, 14, '141,255,106', m ? .8 : .4); g.globalCompositeOperation = 'source-over'; g.fillStyle = m ? '#d8ff7a' : '#8dff6a'; g.beginPath(); g.arc(e.x, e.y - 3, 3.6, 0, TAU); g.fill(); g.fillStyle = '#10200a'; g.beginPath(); g.ellipse(e.x, e.y - 3, 1.2, 2.4, 0, 0, TAU); g.fill(); }
}

function drawCarapace(g, e, t) {
  // a stag beetle: wing cases with a seam, a thorax plate, six legs that scrabble on the charge, and a pair of pale mandibles. The crack opens along the seam
  g.save(); g.translate(e.x, e.y); g.rotate((e.face || 0) + (e.mode === 'reel' ? Math.sin(t * 38) * .12 : 0));
  const cracked = e.crack, run = e.mode === 'charge' ? Math.sin(t * 30) * 3 : Math.sin(t * 4 + e.id);
  g.lineWidth = 1.4; g.strokeStyle = 'rgba(214,186,124,0.5)';
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const bx = 8 - i * 11, k = (i % 2 ? 1 : -1) * run; g.beginPath(); g.moveTo(bx, s * 12); g.lineTo(bx + 6 + k, s * 24); g.lineTo(bx + 2 + k, s * 32); g.stroke(); }
  g.fillStyle = '#1b1430'; g.strokeStyle = cracked ? 'rgba(255,150,190,0.9)' : 'rgba(201,194,178,0.85)'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(-4, 0, 24, 19, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-4, -17); g.lineTo(-4, 17); g.stroke();
  g.beginPath(); g.ellipse(16, 0, 9, 11, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#2a2140'; g.beginPath(); g.arc(26, 0, 7, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#e6ebf7'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(30, s * 3); g.quadraticCurveTo(44, s * 4, 46, s * 14); g.lineTo(42, s * 13); g.quadraticCurveTo(40, s * 7, 30, s * 7); g.closePath(); g.fill(); g.stroke(); }
  if (cracked) { g.globalCompositeOperation = 'lighter'; glow(g, -4, 0, 22, '255,120,170', .6 + .3 * Math.sin(t * 10)); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#ff9ac0'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, -16); g.lineTo(-7, -6); g.lineTo(-1, 2); g.lineTo(-5, 16); g.stroke(); }
  if (e.mode === 'windup') { g.strokeStyle = `rgba(255,120,160,${.5 + .5 * Math.sin(t * 25)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(2, 0, 34, 24, 0, 0, TAU); g.stroke(); }
  g.fillStyle = PALE; g.beginPath(); g.arc(28, -4, 1.8, 0, TAU); g.fill(); g.beginPath(); g.arc(28, 4, 1.8, 0, TAU); g.fill();
  g.restore();
}

function drawPlate(g, e, t) {
  // a plate of the Shell King's shell: a curved slab of horn over a third of him, ridged. Loose, it rattles and glows along a crack
  const loose = e.crack, face = e.face || 0, out = PLATE_OUT;
  g.save(); g.translate(e.x - Math.cos(face) * out, e.y - Math.sin(face) * out);   // his middle: the plate rides so far out from it
  if (e.lurk) { g.globalAlpha *= .4; g.scale(.9, .55); }                         // sunk in the nest with him
  g.rotate(face + (loose ? Math.sin(t * 34 + e.id) * .05 : 0));
  g.fillStyle = loose ? '#4a2a44' : '#2c2440'; g.strokeStyle = loose ? 'rgba(255,150,190,0.95)' : 'rgba(214,200,170,0.9)'; g.lineWidth = 2.2;
  g.beginPath(); g.arc(0, 0, 54, -.92, .92); g.arc(0, 0, 38, .8, -.8, true); g.closePath(); g.fill(); g.stroke();
  g.lineWidth = 1.2; g.strokeStyle = loose ? 'rgba(255,150,190,0.7)' : 'rgba(214,200,170,0.45)';
  for (const k of [-.5, 0, .5]) { g.beginPath(); g.moveTo(Math.cos(k) * 40, Math.sin(k) * 40); g.lineTo(Math.cos(k) * 52, Math.sin(k) * 52); g.stroke(); }
  if (loose) {
    g.globalCompositeOperation = 'lighter'; glow(g, 46, 0, 26, '255,120,170', .55 + .3 * Math.sin(t * 10)); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#ff9ac0'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(40, -8); g.lineTo(46, -2); g.lineTo(43, 5); g.lineTo(51, 10); g.stroke();
  }
  g.restore();
}

// where a plate is gone the Shell King is bare: a raw patch over that third of him
function drawBareSides(g, e, t, plates) {
  const { jobs } = kindOf(e).limbs;
  g.save(); g.translate(e.x, e.y); g.lineCap = 'round';
  for (const job of jobs) {
    if (plates.some(p => p.job === job)) continue;
    const at = (e.face || 0) + sideOf(job);
    g.strokeStyle = `rgba(255,170,195,${(.42 + .12 * Math.sin(t * 5 + at)).toFixed(3)})`; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, e.r * .84, at - .8, at + .8); g.stroke();
    g.strokeStyle = 'rgba(120,40,70,0.7)'; g.lineWidth = 1.5; for (const k of [-.45, 0, .45]) { g.beginPath(); g.arc(0, 0, e.r * .84, at + k - .09, at + k + .09); g.stroke(); }
  }
  g.restore();
}

// the Shell King scooping up clods to throw: earth lifts off the ground round him and gathers before his brow, and the dust of it spreads. Earth-brown, and nothing like the pink of a charge
function drawScoop(g, e, t) {
  const u = clamp(e.mouth || 0, 0, 1), face = e.face || 0, fx = e.x + Math.cos(face) * e.r * .9, fy = e.y + Math.sin(face) * e.r * .9;
  g.save();
  g.strokeStyle = `rgba(150,112,66,${(.7 * (1 - u * .6)).toFixed(3)})`; g.lineWidth = 3; g.setLineDash([5, 9]); g.beginPath(); g.arc(e.x, e.y, e.r + 10 + 26 * u, 0, TAU); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(122,92,58,0.95)'; g.strokeStyle = 'rgba(214,186,124,0.85)'; g.lineWidth = 1.2;
  for (let k = 0; k < 5; k++) {
    const a = t * 3 + k * TAU / 5, rr = e.r * 1.25 * (1 - u), x = fx * u + (e.x + Math.cos(a) * rr) * (1 - u), y = fy * u + (e.y + Math.sin(a) * rr) * (1 - u) + Math.sin(a * 2) * 6 * u;
    g.beginPath(); g.arc(x + Math.cos(a) * 9 * u, y + Math.sin(a) * 9 * u, 4 + 6 * u, 0, TAU); g.fill(); g.stroke();
  }
  g.restore();
}

function drawSiphon(g, e, t, { r }) {
  // a pitcher plant rooted in the bank: vines with leaves swaying around it, a veined pitcher, and a lid that lifts as the throat opens to pull
  const open = e.mawOpen || 0;
  g.strokeStyle = 'rgba(90,160,90,0.6)'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * .15 + i * Math.PI * .14 + Math.sin(t * 2 + i) * .15, x1 = e.x + Math.cos(a) * r * .8, y1 = e.y + Math.sin(a) * r * .8, cx = e.x + Math.cos(a) * r * 1.5 + Math.sin(t * 3 + i) * 10, cy = e.y + Math.sin(a) * r * 1.5, x2 = e.x + Math.cos(a) * r * 2.1, y2 = e.y + Math.sin(a) * r * 2.1 + Math.sin(t * 2.5 + i) * 8;
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
    g.fillStyle = 'rgba(70,140,80,0.8)'; leafPath(g, x2, y2, 16, 5, a + Math.sin(t + i) * .3); g.fill(); leafPath(g, cx, cy, 12, 4, a + 1.2); g.fill();
  }
  g.lineCap = 'butt';
  g.beginPath(); g.moveTo(e.x - r * .55, e.y - r * .6); g.bezierCurveTo(e.x - r * 1.05, e.y + r * .2, e.x - r * .7, e.y + r * 1.05, e.x, e.y + r * 1.05); g.bezierCurveTo(e.x + r * .7, e.y + r * 1.05, e.x + r * 1.05, e.y + r * .2, e.x + r * .55, e.y - r * .6); g.closePath();
  g.fillStyle = '#241040'; g.fill(); g.strokeStyle = 'rgba(196,150,255,0.8)'; g.lineWidth = 2.5; g.stroke();
  g.strokeStyle = 'rgba(255,150,200,0.25)'; g.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(e.x + i * r * .2, e.y - r * .5); g.quadraticCurveTo(e.x + i * r * .34, e.y + r * .3, e.x + i * r * .16, e.y + r * .95); g.stroke(); }
  if (open > 0.02) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - r * .3, r * 1.6 * open, '255,150,200', .9 * open); g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(255,170,210,${.6 + .4 * open})`; g.beginPath(); g.ellipse(e.x, e.y - r * .3, r * .5 * open, r * .36 * open, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,220,240,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .5; g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * .2 * open, e.y - r * .3 + Math.sin(a) * r * .15 * open); g.lineTo(e.x + Math.cos(a) * r * .5 * open, e.y - r * .3 + Math.sin(a) * r * .36 * open); g.stroke(); } }
  g.fillStyle = '#0d0419'; g.beginPath(); g.ellipse(e.x, e.y - r * .62 - open * 16, r * .7, r * .28, -open * .25, 0, TAU); g.fill(); g.strokeStyle = 'rgba(196,150,255,0.8)'; g.lineWidth = 2; g.stroke();
  eyes(g, e.x, e.y + r * .3, 11, 0, 3, PALE);
}

const TRUMPET_HUE = { pull: '159,243,236', seed: '255,190,120', spit: '255,150,200' };   // the colour of each trumpet's voice: the current's, a mine's, her own

function drawTrumpet(g, e, t, { r, shipx, shipy }) {
  /* one of the Siren Mother's trumpets: a stalk out of the water and a bell on it, and each of the three has its own bell and its own way of swelling.
     The one that pulls is a wide horn, and rings of water close in on it. The one that seeds is a round pod, and its seeds light one after another.
     The one that spits is a long pipe that turns to the ship, with a bead growing at its lip. Shut, each is dim; singing, it glows and rings */
  const hue = TRUMPET_HUE[e.job] || TRUMPET_HUE.spit, sings = e.mode === 'sing', tele = sings ? 1 : e.tele || 0, wide = sings ? 1 : tele * .6, sway = Math.sin(t * 2 + e.id) * 3;
  g.save(); if (e.lurk) g.globalAlpha *= .45;
  const dim = g.globalAlpha;
  g.strokeStyle = 'rgba(90,160,90,0.8)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(e.x, e.y + r); g.quadraticCurveTo(e.x + sway * 2, e.y + r * .4, e.x + sway, e.y - r * .1); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = 'rgba(70,140,80,0.8)'; leafPath(g, e.x - r * .7, e.y + r * .8, 14, 5, Math.PI + .4); g.fill(); leafPath(g, e.x + r * .7, e.y + r * .8, 14, 5, -.4); g.fill();
  const bx = e.x + sway, by = e.y - r * .2;
  if (e.job === 'seed') {
    // the pod, and five seeds in it
    const pr = r * (.62 + .16 * wide), py = by - r * .3, lit = sings ? 5 : Math.ceil(tele * 5 - .001);
    g.beginPath(); g.arc(bx, py, pr, 0, TAU); g.fillStyle = '#241040'; g.fill(); g.strokeStyle = `rgba(${hue},${sings ? 1 : .55})`; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .95, on = i < lit; g.fillStyle = `rgba(${hue},${on ? (sings ? .75 + .25 * Math.sin(t * 16 + i) : 1) : .16})`; g.beginPath(); g.arc(bx + Math.cos(a) * pr * .52, py + Math.sin(a) * pr * .52, on ? 3.6 : 2.6, 0, TAU); g.fill(); }
    if (sings) { g.globalCompositeOperation = 'lighter'; glow(g, bx, py, r * 2.2, hue, .45 + .2 * Math.sin(t * 14)); g.globalCompositeOperation = 'source-over'; }
  } else {
    // the horn, and the pipe: one bell, drawn wide and low or narrow and long. The pipe leans to where the ship is
    const pipe = e.job === 'spit', w = pipe ? r * (.3 + .16 * wide) : r * (.8 + .55 * wide), h = pipe ? r * (1.15 + .1 * wide) : r * (.7 + .1 * wide);
    const lean = pipe && Number.isFinite(shipx) && Number.isFinite(shipy) ? Math.atan2(shipy - by, shipx - bx) + Math.PI / 2 : 0;
    g.translate(bx, by); g.rotate(lean);
    g.beginPath(); g.moveTo(-r * .22, h * .6); g.quadraticCurveTo(-w * .6, 0, -w, -h * .7); g.quadraticCurveTo(0, -h * (1 - .45 * wide), w, -h * .7); g.quadraticCurveTo(w * .6, 0, r * .22, h * .6); g.closePath();
    g.fillStyle = '#241040'; g.fill(); g.strokeStyle = `rgba(${hue},${sings ? 1 : .55})`; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = `rgba(${hue},${.25 + .65 * wide})`; g.beginPath(); g.ellipse(0, -h * .62, w * .72, pipe ? w * .5 : h * (.1 + .2 * wide), 0, 0, TAU); g.fill();
    if (sings) { g.globalCompositeOperation = 'lighter'; glow(g, 0, -h * .6, r * 2.2, hue, .5 + .2 * Math.sin(t * 14)); g.globalCompositeOperation = 'source-over'; }
    if (pipe && tele > 0) {
      // the bead at its lip, and the line it sights along
      g.fillStyle = `rgba(255,230,240,${.5 + .5 * tele})`; g.beginPath(); g.arc(0, -h * .78, 2.5 + 6 * tele, 0, TAU); g.fill();
      if (!sings) { g.strokeStyle = `rgba(${hue},${.55 * tele})`; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(0, -h * .9); g.lineTo(0, -h * .9 - 40 - 90 * tele); g.stroke(); g.setLineDash([]); }
    }
    if (tele > 0) {
      // the rings: into the horn, closing; out of the pipe, opening
      g.strokeStyle = `rgba(${hue},.7)`; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const u = (t * 1.4 + k / 3) % 1, rr = pipe ? r * (.8 + u * 2.2) : r * (3 - u * 2.2); if (pipe && !sings) continue; g.globalAlpha = dim * tele * (pipe ? 1 - u : u); g.beginPath(); g.arc(0, -h * .6, rr, -Math.PI * .85, -Math.PI * .15); g.stroke(); }
      g.globalAlpha = dim;
    }
  }
  g.restore();
}

function drawStump(g, e, t, { r }) {
  /* what a trumpet leaves where it stood: its stalk, cut short, and the cup of it. Dark while she has a voice left. When it hums, a ring round the cup fills
     as light is shot into it. Lit, it burns steady */
  const hue = TRUMPET_HUE[e.job] || TRUMPET_HUE.spit, hums = e.mode === 'sing', lit = e.mode === 'lit', full = lit ? 1 : hums ? clamp(1 - (e.hpf ?? 1), 0, 1) : 0;
  g.save();
  g.strokeStyle = 'rgba(90,160,90,0.7)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(e.x, e.y + r); g.lineTo(e.x, e.y + r * .2); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = 'rgba(70,140,80,0.7)'; leafPath(g, e.x - r * .8, e.y + r * .9, 12, 4, Math.PI + .4); g.fill(); leafPath(g, e.x + r * .8, e.y + r * .9, 12, 4, -.4); g.fill();
  g.beginPath(); g.ellipse(e.x, e.y, r * .8, r * .5, 0, 0, TAU); g.fillStyle = lit ? 'rgba(255,224,150,.9)' : '#1a0b2e'; g.fill();
  g.strokeStyle = lit ? 'rgba(255,243,207,1)' : hums ? `rgba(${hue},${(.55 + .3 * Math.sin(t * 5 + e.id)).toFixed(3)})` : 'rgba(150,140,170,.4)'; g.lineWidth = 2.5; g.stroke();
  // the torn rim
  g.lineWidth = 2; g.beginPath(); g.moveTo(e.x - r * .55, e.y - r * .3); g.lineTo(e.x - r * .35, e.y - r * .75); g.lineTo(e.x - r * .1, e.y - r * .4); g.lineTo(e.x + r * .2, e.y - r * .8); g.lineTo(e.x + r * .5, e.y - r * .32); g.stroke();
  if (hums) {
    g.strokeStyle = `rgba(${hue},.45)`; g.lineWidth = 2; g.setLineDash([5, 7]); g.lineDashOffset = -t * 18; g.beginPath(); g.arc(e.x, e.y, r + 8, 0, TAU); g.stroke(); g.setLineDash([]);
    if (full > 0) { g.strokeStyle = '#fff3cf'; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * full); g.stroke(); }
  }
  if (lit) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * 2.6, '255,224,150', .55 + .15 * Math.sin(t * 9 + e.id)); g.globalCompositeOperation = 'source-over'; }
  g.restore();
}

function drawLightCage(g, e, t, { r }) {
  // one of the lantern's lights, caged: a domed cage on a foot, and inside it a flame that beats against the bars. It is the only warm thing in the lair
  const beat = .8 + .2 * Math.sin(t * 7 + e.id), fx = e.x + Math.sin(t * 5 + e.id) * r * .22, fy = e.y + r * .1 + Math.cos(t * 6.3 + e.id) * r * .12;
  if (e.lurk) g.globalAlpha *= .6;
  g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * 3.4, '255,140,40', .3 * beat); glow(g, fx, fy, r * .8, '255,150,50', .45 * beat); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#ffc060'; g.beginPath(); g.moveTo(fx, fy - r * .42 * beat); g.quadraticCurveTo(fx + r * .3, fy, fx, fy + r * .3); g.quadraticCurveTo(fx - r * .3, fy, fx, fy - r * .42 * beat); g.fill();
  g.strokeStyle = 'rgba(64,44,30,0.95)'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.arc(e.x, e.y - r * .35, r, Math.PI, TAU); g.stroke();
  for (let k = -2; k <= 2; k++) { const x = e.x + k * r / 2.1, top = e.y - r * .35 - Math.sqrt(Math.max(0, 1 - (k / 2.1) ** 2)) * r; g.beginPath(); g.moveTo(x, top); g.lineTo(x, e.y + r); g.stroke(); }
  g.lineWidth = 4; g.beginPath(); g.moveTo(e.x - r * 1.1, e.y + r); g.lineTo(e.x + r * 1.1, e.y + r); g.stroke();
  g.beginPath(); g.arc(e.x, e.y - r * 1.35, r * .16, 0, TAU); g.stroke(); g.lineCap = 'butt';
  if (e.hpf < 1) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; for (let k = 0; k < Math.round((1 - e.hpf) * 5); k++) { g.beginPath(); g.moveTo(e.x - r * .7 + k * r * .34, e.y - r * .1); g.lineTo(e.x - r * .45 + k * r * .34, e.y + r * .45); g.stroke(); } }
  if (e.lurk) g.globalAlpha /= .6;
}

// how many of the lantern's lights the Big Dark still keeps caged. It wears a small lantern at its hem for each. Counted once a frame, in drawShadows
let kept = 0;

/* A cloak, over whatever wears one: smoke that shuts everything in but the eyes. In a light it is burnt off, and what is left of it streams away.
   The Big Dark's grows thinner with each light it loses. Through it show the only warnings it gives in the dark: its mouth, alight while it gathers its spit,
   and the smoke it blows at a light it means to put out. When a light has done all it can, it draws the cloak about it and shuts its eyes to slits */
function drawCloak(g, e, t, r, shipx, shipy) {
  const big = e.type === 'boss', K = kindOf(e), cy = e.y - r * .15, m = e.mouth || 0, alpha = g.globalAlpha;
  const spent = big && !!K.limbs && kept > 0 && kept < K.limbs.jobs.length && e.hpf <= K.floor + (1 - K.floor) * kept / K.limbs.jobs.length + .006;   // a guest is told its strength to two places
  if (e.cloak) {
    const breath = big && e.mode === 'breath', R = r * 1.32 * (big ? .85 + .05 * kept : 1) * (breath ? 1.12 + .06 * Math.sin(t * 14) : 1);
    g.fillStyle = 'rgba(5,2,12,.78)'; blobPath(g, e.x, cy, R, t * .7, e.id + 3, 9); g.fill();
    g.strokeStyle = 'rgba(120,60,200,.55)'; g.lineWidth = 2; blobPath(g, e.x, cy, R, t * .7, e.id + 3, 9); g.stroke();
    g.fillStyle = 'rgba(5,2,12,.5)'; blobPath(g, e.x, cy, R * 1.17, -t * .5, e.id + 7, 11); g.fill();
    for (const sg of [-1, 1]) { g.fillStyle = PALE; g.beginPath(); g.ellipse(e.x + sg * r * .2, e.y - r * .36, r * .15, r * (spent ? .018 : .05), -sg * .4, 0, TAU); g.fill(); }
    if (spent) { g.strokeStyle = 'rgba(120,60,200,.7)'; g.lineWidth = 3; for (const sg of [-1, 1]) { g.beginPath(); g.arc(e.x + sg * R * .55, cy, R * .95, sg > 0 ? Math.PI * .75 : -Math.PI * .25, sg > 0 ? Math.PI * 1.25 : Math.PI * .25); g.stroke(); } }   // drawn about it, fold over fold
    if (big && m > .2 && !breath) {
      // its mouth, alight through the smoke, and what it gathers drawn in to it
      g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y + r * .02, r * (.45 + .55 * m), '200,140,255', .3 + .6 * m); g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(236,200,255,${.5 + .5 * m})`; g.beginPath(); g.ellipse(e.x, e.y + r * .02, r * (.04 + .1 * m), r * (.16 + .12 * m), 0, 0, TAU); g.fill();
      g.fillStyle = '#e6c8ff'; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + e.id, u = 1 - ((t * 1.6 + k * .21) % 1); g.globalAlpha = alpha * (1 - u) * m; g.beginPath(); g.arc(e.x + Math.cos(a) * r * (.3 + u * 1.1), e.y + r * .02 + Math.sin(a) * r * (.3 + u * 1.1), 2.5, 0, TAU); g.fill(); }
      g.globalAlpha = alpha;
    }
    if (breath) {
      // it breathes on the light the ship is in: smoke pours from it that way
      const bx = shipx - e.x, by = shipy - cy, bd = Math.hypot(bx, by) || 1, far = Math.min(bd, 320);
      for (let k = 0; k < 7; k++) { const u = (t * 1.3 + k / 7) % 1; g.globalAlpha = alpha * (1 - u) * .7; g.fillStyle = '#0a0416'; blobPath(g, e.x + bx / bd * (r + u * far), cy + by / bd * (r + u * far), 12 + u * 30, t * 2, k + e.id, 6); g.fill(); g.strokeStyle = 'rgba(120,60,200,.6)'; g.lineWidth = 1.5; g.stroke(); }
      g.globalAlpha = alpha;
    }
  } else if (!e.lurk) {
    // bare: the light is on it, warm down one side, and its smoke burns off
    g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - r * .2, r * 1.7, '255,170,80', .4); glow(g, e.x, cy, r * 1.15, '255,236,190', .18 + .14 * Math.sin(t * 12)); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,200,130,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(e.x, e.y - r * .15, r * 1.05, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(255,214,150,.6)'; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + e.id, u = (t * .9 + k * .37) % 1; g.globalAlpha = alpha * (1 - u); g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * (1 + u * .2), e.y + Math.sin(a) * r * (1 + u * .2)); g.lineTo(e.x + Math.cos(a) * r * (1.2 + u * .7), e.y + Math.sin(a) * r * (1.2 + u * .7) - u * r * .4); g.stroke(); }
    g.globalAlpha = alpha; g.lineCap = 'butt';
  }
  // the lights it keeps, worn at its hem: a lantern for each cage that still stands, and an empty chain for each that was shot open
  if (big && K.limbs && ETYPES[K.limbs.type].cage) for (let k = 0; k < K.limbs.jobs.length; k++) {
    const lx = e.x + (k - (K.limbs.jobs.length - 1) / 2) * r * .5, ly = e.y + r * (k % 2 ? .78 : .66), has = k < kept, beat = .8 + .2 * Math.sin(t * 7 + k * 2);
    g.strokeStyle = 'rgba(150,128,170,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx, ly - r * .3); g.lineTo(lx, ly - r * (has ? .13 : .2)); g.stroke();
    if (!has) continue;
    g.globalCompositeOperation = 'lighter'; glow(g, lx, ly, r * .34, '255,150,50', .55 * beat); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffc060'; g.beginPath(); g.arc(lx, ly, r * .06 * (.8 + .4 * beat), 0, TAU); g.fill();
    g.strokeStyle = 'rgba(64,44,30,.95)'; g.lineWidth = 1.5; g.beginPath(); g.arc(lx, ly - r * .02, r * .11, Math.PI, TAU); g.moveTo(lx - r * .11, ly - r * .02); g.lineTo(lx - r * .11, ly + r * .12); g.lineTo(lx + r * .11, ly + r * .12); g.lineTo(lx + r * .11, ly - r * .02); g.moveTo(lx, ly - r * .13); g.lineTo(lx, ly + r * .12); g.stroke();
  }
}

function drawBrood(g, e, t, { r }) {
  // a great shadow moth: broad wings with hollow eyespots, a furred thorax, an abdomen swollen with glowing eggs, feathered antennae
  const m = e.mouth || 0, flap = .72 + .28 * Math.sin(t * 5 + e.id);
  g.fillStyle = '#1a0b2c'; g.lineWidth = 2;
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(e.x, e.y - r * .4); g.quadraticCurveTo(e.x + s * r * 1.3 * flap, e.y - r * 1.2, e.x + s * r * 1.6 * flap, e.y - r * .2); g.quadraticCurveTo(e.x + s * r * 1.25 * flap, e.y + r * .3, e.x + s * r * .9 * flap, e.y + r * .9); g.quadraticCurveTo(e.x + s * r * .4, e.y + r * .7, e.x, e.y + r * .3); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(239,230,255,.75)'; g.beginPath(); g.ellipse(e.x + s * r * .95 * flap, e.y - r * .35, r * .22, r * .3, s * .4, 0, TAU); g.fill();
    g.fillStyle = '#1a0b2c'; g.beginPath(); g.ellipse(e.x + s * r * .95 * flap, e.y - r * .35, r * .1, r * .15, s * .4, 0, TAU); g.fill();
  }
  g.fillStyle = '#231038'; g.beginPath(); g.ellipse(e.x, e.y + r * .35, r * .32, r * .62, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(e.x, e.y - r * .25, r * .3, r * .32, 0, 0, TAU); g.fill(); g.stroke();
  for (let i = 0; i < 5; i++) { const yy = e.y + r * .05 + i * r * .17, sx = (i % 2 ? 1 : -1) * r * .12; g.fillStyle = `rgba(141,255,106,${.5 + .3 * Math.sin(t * 3 + i)})`; g.beginPath(); g.arc(e.x + sx, yy, 4, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(239,230,255,.6)'; g.lineWidth = 1.2; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(e.x + s * 3, e.y - r * .5); g.quadraticCurveTo(e.x + s * r * .5, e.y - r * .9, e.x + s * r * .7, e.y - r * 1.1 + Math.sin(t * 3 + s) * 3); g.stroke(); }
  eyes(g, e.x, e.y - r * .3, 5, 0, 2.6, PALE);
  g.strokeStyle = `rgba(200,255,160,${.5 + m})`; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y + r * .9, 6 + m * 8, Math.PI * .1, Math.PI * .9); g.stroke();
}

function drawWhirl(g, e, t, { r }) {
  // a leaf eddy: three spiral arms of pull with dead leaves riding them inward, and a dark eye of water at the centre
  g.strokeStyle = 'rgba(159,243,236,0.12)'; g.lineWidth = 2;
  for (let i = 0; i < 3; i++) { g.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, a = u * TAU * 1.5 + t * 1.4 + i * TAU / 3, rr = 30 + u * 215; g.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); } g.stroke(); }
  for (let i = 0; i < 15; i++) { const u = ((hash(e.id, i) - t * .07) % 1 + 1) % 1, a = u * TAU * 1.5 + t * 1.4 + (i % 3) * TAU / 3, rr = 30 + u * 215; g.fillStyle = i % 3 ? 'rgba(120,160,70,.55)' : 'rgba(214,186,124,.5)'; leafPath(g, e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr, 11, 3.5, a + Math.PI / 2); g.fill(); }
  const puff = 1 + .1 * Math.sin(t * 2), gr = g.createRadialGradient(e.x, e.y, 2, e.x, e.y, r * puff); gr.addColorStop(0, '#05080f'); gr.addColorStop(1, '#1d2b3f');
  g.fillStyle = gr; g.strokeStyle = '#9ff3ec'; g.lineWidth = 2; g.beginPath(); g.arc(e.x, e.y, r * puff, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(159,243,236,.5)'; g.lineWidth = 1.2; g.beginPath(); for (let k = 0; k <= 30; k++) { const u = k / 30, a = u * TAU * 2 - t * 3, rr = r * puff * (1 - u); g.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); } g.stroke();
}

function drawSpore(g, e, t, { r }) {
  // a puffball on a short stalk, split at the crown and leaking spores; the bloom is the cloud it lets go
  if (e.mode === 'bloom') {
    const R = e.bloomR || 0; g.globalAlpha = .55; g.fillStyle = '#1a0530'; g.beginPath(); g.arc(e.x, e.y, R, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = `rgba(200,120,255,${.5 + .3 * Math.sin(t * 5)})`; g.lineWidth = 3; g.setLineDash([8, 10]); g.lineDashOffset = -t * 40; g.beginPath(); g.arc(e.x, e.y, R, 0, TAU); g.stroke(); g.setLineDash([]);
  }
  const beep = e.mode === 'beep' ? (Math.sin(t * 14) > 0 ? 1 : .3) : .6;
  g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, 40, '255,80,120', .6 * beep); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#2a0a28'; g.strokeStyle = `rgba(255,120,160,${beep})`; g.lineWidth = 2;
  g.beginPath(); g.moveTo(e.x - 5, e.y + r + 4); g.lineTo(e.x - 4, e.y + r * .6); g.lineTo(e.x + 4, e.y + r * .6); g.lineTo(e.x + 5, e.y + r + 4); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(e.x, e.y, r, r * .9, 0, 0, TAU); g.fill(); g.stroke();
  g.strokeStyle = `rgba(255,120,160,${.5 * beep})`; g.lineWidth = 1; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * .5; g.beginPath(); g.moveTo(e.x + Math.cos(a) * r * .35, e.y + Math.sin(a) * r * .3); g.lineTo(e.x + Math.cos(a) * r * .95, e.y + Math.sin(a) * r * .85); g.stroke(); }
  g.fillStyle = `rgba(255,120,160,${beep})`; g.beginPath(); g.arc(e.x, e.y - r * .15, 4.5, 0, TAU); g.fill();
  for (let i = 0; i < 4; i++) { const u = (t * .5 + i * .25) % 1; g.globalAlpha = (1 - u) * .7 * beep; g.beginPath(); g.arc(e.x + Math.sin(t * 2 + i) * 6, e.y - r * .4 - u * 26, 1.6, 0, TAU); g.fill(); } g.globalAlpha = 1;
}

function drawMine(g, e, t, { r }) {
  // a thistle burr adrift: long hooked thorns around a seed that glows like a coal
  g.fillStyle = '#231a3a'; g.strokeStyle = `rgba(255,120,160,${.6 + .4 * Math.sin(t * 8 + e.id)})`; g.lineWidth = 1.3;
  g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * .3, rr = i % 2 ? r * 1.25 : r * .55; g.lineTo(e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#3a2a52'; g.beginPath(); g.arc(e.x, e.y, r * .5, 0, TAU); g.fill();
  g.fillStyle = Math.sin(t * 8 + e.id) > 0 ? '#ff6a9a' : '#5a2040'; g.beginPath(); g.arc(e.x, e.y, 3, 0, TAU); g.fill();
}

function drawLurker(g, e, t) {
  // a pike out of the dark water: a long body swinging behind a toothy snout, fins out
  const a = Math.atan2(e.vy, e.vx) || 0, wig = Math.sin(t * 18 + e.id);
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.fillStyle = '#0f0620'; g.strokeStyle = 'rgba(255,120,160,0.8)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(18, 0); g.quadraticCurveTo(10, -10, -6, -8); g.quadraticCurveTo(-22, -5 + wig * 3, -34, -9 + wig * 5); g.lineTo(-28, wig * 2); g.lineTo(-34, 9 + wig * 5); g.quadraticCurveTo(-22, 5 + wig * 3, -6, 8); g.quadraticCurveTo(10, 10, 18, 0); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-2, -8); g.lineTo(-10, -16 + wig * 2); g.lineTo(-14, -7); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-2, 8); g.lineTo(-10, 16 - wig * 2); g.lineTo(-14, 7); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,120,160,0.5)'; g.beginPath(); g.moveTo(16, 0); g.lineTo(-4, 0); g.stroke();
  g.fillStyle = PALE; for (let k = 0; k < 5; k++) { const x = 13 - k * 4.5; g.beginPath(); g.moveTo(x - 1.4, -1); g.lineTo(x, 3.5); g.lineTo(x + 1.4, -1); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x - 1.4, 1); g.lineTo(x, -3.5); g.lineTo(x + 1.4, 1); g.closePath(); g.fill(); }
  g.fillStyle = '#d9c6ff'; g.beginPath(); g.arc(6, -5.5, 2.4, 0, TAU); g.fill(); g.beginPath(); g.arc(6, 5.5, 2.4, 0, TAU); g.fill();
  g.restore();
}

function drawSpitter(g, e, t) {
  // a toadstool that walks: a dark cap with pale spots and gills, a stout stalk on root toes. The cap lifts and the gap beneath glows before it spits
  const m = e.mouth || 0, lift = m * 6, wob = Math.sin(t * 3 + e.id) * 2;
  g.fillStyle = '#1c1030'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(e.x - 9, e.y + 2); g.lineTo(e.x - 7, e.y + 16); g.lineTo(e.x + 7, e.y + 16); g.lineTo(e.x + 9, e.y + 2); g.closePath(); g.fill(); g.stroke();
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(e.x + i * 6, e.y + 16); g.lineTo(e.x + i * 9 + wob * i, e.y + 21); g.stroke(); }
  if (m > 0) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y + 2, 18, '200,140,255', m); g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(220,160,255,${.4 + .5 * m})`; g.beginPath(); g.ellipse(e.x, e.y + 1 - lift / 2, 9, 2 + lift * .6, 0, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(196,150,255,0.4)'; g.lineWidth = 1; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(e.x + i * 5, e.y - 1 - lift); g.lineTo(e.x + i * 6.5, e.y + 3 - lift); g.stroke(); }
  g.fillStyle = '#2b0f3a'; g.strokeStyle = RIM; g.lineWidth = 1.6; g.beginPath(); g.moveTo(e.x - 22, e.y - lift); g.quadraticCurveTo(e.x - 20, e.y - 22 - lift, e.x, e.y - 24 - lift); g.quadraticCurveTo(e.x + 20, e.y - 22 - lift, e.x + 22, e.y - lift); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(239,230,255,.55)'; for (const [dx, dy, rr] of [[-9, -12, 2.6], [3, -17, 3], [12, -9, 2.2], [-2, -8, 1.6]]) { g.beginPath(); g.arc(e.x + dx, e.y + dy - lift, rr, 0, TAU); g.fill(); }
  eyes(g, e.x, e.y + 7, 4, 0, 1.6, PALE);
}

function drawBigDark(g, e, t, { r }) {
  // the Big Dark: a tattered cowl of smoke, roots trailing from its hem, a hollow where a face should be with two slit eyes and a tear of a mouth, and one ember where a heart would be
  const heart = e.mode === 'heart', m = e.mouth || 0, sway = Math.sin(t * 1.3 + e.id) * r * .04;
  const hem = []; for (let k = 0; k <= 10; k++) { const u = k / 10, h = hash(e.id, 60 + k); hem.push([e.x - r * .95 + u * r * 1.9 + sway * (1 - u), e.y + r * .72 + (k % 2 ? r * .22 : 0) + h * r * .12 + Math.sin(t * 2 + k) * r * .03]); }
  g.strokeStyle = 'rgba(28,10,48,.95)'; g.lineWidth = 4.5; g.lineCap = 'round';
  hem.forEach(([hx, hy], k) => { if (k % 2) return; const h = hash(e.id, 80 + k); g.beginPath(); g.moveTo(hx, hy - 6); g.quadraticCurveTo(hx + Math.sin(t * 1.4 + k) * 14, hy + r * .3, hx + (h - .5) * 34 + Math.sin(t + k) * 9, hy + r * (.35 + h * .45)); g.stroke(); });
  g.lineCap = 'butt';
  const cowl = () => {
    g.beginPath(); g.moveTo(hem[0][0], hem[0][1]);
    g.quadraticCurveTo(e.x - r * 1.08, e.y - r * .15, e.x - r * .5 + sway, e.y - r * .85);
    g.quadraticCurveTo(e.x - r * .12 + sway, e.y - r * 1.3, e.x + r * .12 + sway * 1.5, e.y - r * 1.45);
    g.quadraticCurveTo(e.x + r * .32 + sway, e.y - r * 1.05, e.x + r * .56 + sway, e.y - r * .8);
    g.quadraticCurveTo(e.x + r * 1.1, e.y - r * .1, hem[10][0], hem[10][1]);
    for (let k = 9; k >= 0; k--) g.lineTo(hem[k][0], hem[k][1]);
    g.closePath();
  };
  { const gr = g.createLinearGradient(0, e.y - r * 1.4, 0, e.y + r); gr.addColorStop(0, '#07020e'); gr.addColorStop(1, '#1a0a2e'); cowl(); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = RIM; g.stroke(); }
  // smoke off the shoulders
  g.strokeStyle = 'rgba(120,60,200,.35)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const sg = i % 2 ? 1 : -1, u = (t * .4 + i * .3) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(e.x + sg * r * .6, e.y - r * .3); g.quadraticCurveTo(e.x + sg * r * (.9 + u * .4), e.y - r * (.6 + u), e.x + sg * r * (.7 + u * .6), e.y - r * (1 + u * 1.2)); g.stroke(); } g.globalAlpha = 1;
  // the hollow of the hood, and the face in it
  g.fillStyle = '#030108'; g.beginPath(); g.ellipse(e.x + sway * .5, e.y - r * .2, r * .46, r * .62, 0, 0, TAU); g.fill();
  for (const sg of [-1, 1]) { g.fillStyle = PALE; g.beginPath(); g.ellipse(e.x + sway * .5 + sg * r * .2, e.y - r * .36, r * .15, r * .055, -sg * .4, 0, TAU); g.fill(); g.fillStyle = '#07020e'; g.beginPath(); g.arc(e.x + sway * .5 + sg * r * .19, e.y - r * .36, r * .028, 0, TAU); g.fill(); }
  for (let i = 0; i < 3; i++) { const h1 = hash(e.id, 20 + i), h2 = hash(e.id, 40 + i), bl = Math.sin(t * 1.7 + i * 2) > .9 ? .2 : 1, sg = i % 2 ? 1 : -1; g.globalAlpha = .55 * bl; eyes(g, e.x + sg * r * (.55 + h1 * .3), e.y + (h2 - .3) * r * .8, r * .05, 0, r * .03, '#d9c6ff'); } g.globalAlpha = 1;
  // the mouth: a vertical tear that opens to spit
  g.fillStyle = m > 0 ? `rgba(220,160,255,${.5 + .5 * m})` : '#1a0a2e'; g.beginPath(); g.ellipse(e.x + sway * .5, e.y + r * .02, r * (.03 + .09 * m), r * (.16 + .1 * m), 0, 0, TAU); g.fill();
  if (m > 0) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y + r * .02, r * .6, '200,140,255', m); g.globalCompositeOperation = 'source-over'; }
  // the ember at the heart: faint until the heart is open
  g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y + r * .42, heart ? r * .9 : r * .32, '255,180,90', heart ? .9 : .22 + .08 * Math.sin(t * 2)); g.globalCompositeOperation = 'source-over';
  g.fillStyle = heart ? '#fff3cf' : 'rgba(255,200,122,.6)'; g.beginPath(); g.arc(e.x, e.y + r * .42, heart ? 7 : 3.5, 0, TAU); g.fill();
  if (e.type === 'boss' && e.exposed) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * 1.3, '255,120,170', .5 + .3 * Math.sin(t * 9)); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ff9ac0'; g.beginPath(); g.arc(e.x, e.y + 20, 9, 0, TAU); g.fill(); }
  if (e.mode === 'flee') { g.globalAlpha = clamp(e.modeT / 3, 0, 1); }
  if (e.type === 'boss' && e.mode === 'windup') { g.strokeStyle = `rgba(255,120,160,${.5 + .5 * Math.sin(t * 25)})`; g.lineWidth = 4; cowl(); g.stroke(); }
}

function drawSkater(g, e, t) {
  // a shadow water-strider: a slim body on four long legs, each with its dimple in the ice, and a scratch behind it at speed
  const a = Math.atan2(e.vy, e.vx) || 0, fast = Math.hypot(e.vx, e.vy) > 200, push = fast ? 1 : .6 + .1 * Math.sin(t * 3 + e.id);
  g.save(); g.translate(e.x, e.y); g.rotate(a); g.lineWidth = 1.6;
  for (const s of [-1, 1]) for (const b of [-1, 1]) {
    g.strokeStyle = RIM; g.beginPath(); g.moveTo(b * 3, 0); g.quadraticCurveTo(b * 8, s * 15, b * 19 * push, s * 17); g.stroke();
    g.strokeStyle = 'rgba(214,238,255,.45)'; g.beginPath(); g.ellipse(b * 19 * push, s * 17, 4, 2, 0, 0, TAU); g.stroke();
    if (fast) { g.beginPath(); g.moveTo(b * 19 - 6, s * 17); g.lineTo(b * 19 - 34, s * 17); g.stroke(); }
  }
  g.strokeStyle = RIM; g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 14, 4.5, 0, 0, TAU); g.fill(); g.stroke(); eyes(g, 11, 0, 0, 2.4, 1.5);
  g.restore();
}

// how each shadow looks, by type
const PORTRAITS = { plate: drawPlate, wisp: drawWisp, skater: drawSkater, flurry: drawFlurry, hunter: drawHunter, shade: drawShade, magpie: drawMagpie, barnacle: drawBarnacle, husk: drawBarnacle, carapace: drawCarapace, shellback: drawCarapace, siphon: drawSiphon, lightcage: drawLightCage, trumpet: drawTrumpet, stump: drawStump, brood: drawBrood, whirl: drawWhirl, spore: drawSpore, mine: drawMine, lurker: drawLurker, spitter: drawSpitter, coldlamp: drawColdLamp, winter: drawWinterMother, sac: drawSac, queen: drawHollowMother, cold: drawCold };   // a guardian with a look of its own goes by its name

function drawEnemy(g, e, t, shipx, shipy) {
  const r = e.r;
  if (e.type === 'lurker' && e.mode === 'hide') {
    // only a pair of eyes in the dark water, brighter as the ship comes near
    const d = dist(e.x, e.y, shipx, shipy), a = clamp(1 - (d - 120) / 260, 0, .9);
    if (a <= 0) return;
    const blink = Math.sin(t * 1.3 + e.id) > .92 ? .1 : 1;
    g.globalAlpha = a * blink; eyes(g, e.x, e.y, 6, -2, 2.4, '#d9c6ff'); g.globalAlpha = 1;
    return;
  }
  if (e.sink > .02) {
    // going under, or gone: the King leaves a travelling mound, the others just thin into the dark
    const k = 1 - e.sink;
    if (kindOf(e).unstuck === 'burrow' && e.sink > .4) {
      const a = clamp((e.sink - .4) / .6, 0, 1), rr = r * .85, rum = e.mode === 'rumble';
      g.save(); g.globalAlpha *= a;
      g.fillStyle = 'rgba(46,32,20,.9)'; g.beginPath(); g.ellipse(e.x, e.y + 4, rr, rr * .6, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(96,70,44,.95)'; for (let j = 0; j < 7; j++) { const an = j * 2.4 + Math.floor(t * (rum ? 22 : 9) + j) * 1.3, dd = rr * (.25 + .6 * ((j * 37 % 10) / 10)); g.beginPath(); g.arc(e.x + Math.cos(an) * dd, e.y + Math.sin(an) * dd * .6, 5 + (j % 3) * 3, 0, TAU); g.fill(); }
      g.lineWidth = 2; for (let j = 0; j < 3; j++) { const ph = (t * (rum ? 2.6 : 1.3) + j / 3) % 1; g.strokeStyle = `rgba(214,186,124,${(.55 * (1 - ph)).toFixed(3)})`; g.beginPath(); g.ellipse(e.x, e.y + 4, rr * (1 + ph), rr * .6 * (1 + ph), 0, 0, TAU); g.stroke(); }
      if (rum) { g.strokeStyle = `rgba(255,120,90,${(.55 + .35 * Math.sin(t * 28)).toFixed(3)})`; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.arc(e.x, e.y, 112, 0, TAU); g.stroke(); g.setLineDash([]); }
      g.restore();
    }
    if (k < .04) return;
    g.save(); g.globalAlpha *= k; g.translate(e.x, e.y); g.scale(.6 + .4 * k, .3 + .7 * k); g.translate(-e.x, -e.y);
    drawEnemy(g, Object.assign({}, e, { sink: 0 }), t, shipx, shipy); g.restore(); return;
  }
  if (e.type === 'boss' && e.variant && e.lurk) {
    // a guardian still sunk in the nest: low, dim, waiting
    const D = BOSS_DEF[e.variant], look = D.look, big = look === 'boss', k = big ? 1 : D.r / ETYPES[look].r;
    g.save(); g.globalAlpha *= .4; g.translate(e.x, e.y); g.scale(k * .9, k * .55); g.translate(-e.x, -e.y);
    drawEnemy(g, Object.assign({}, e, { type: big ? 'boss' : look, variant: big ? e.variant : undefined, r: big ? e.r : ETYPES[look].r, lurk: false }), t, shipx, shipy);
    g.restore(); glow(g, e.x, e.y, r * 1.4, '120,60,200', .2); return;
  }
  if (e.type === 'boss' && e.variant && BOSS_DEF[e.variant].look !== 'boss') {
    const D = BOSS_DEF[e.variant], look = D.look, k = D.r / ETYPES[look].r;
    g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * 2.2, '120,60,200', .45); g.globalCompositeOperation = 'source-over';
    g.save(); g.translate(e.x, e.y); g.scale(k, k); g.translate(-e.x, -e.y);
    drawEnemy(g, Object.assign({}, e, { type: look, variant: undefined, r: ETYPES[look].r }), t, shipx, shipy);
    g.restore();
    g.strokeStyle = `rgba(255,210,122,${.3 + .2 * Math.sin(t * 3)})`; g.lineWidth = 2; g.setLineDash([6, 9]); g.lineDashOffset = -t * 30; g.beginPath(); g.arc(e.x, e.y, r + 12, 0, TAU); g.stroke(); g.setLineDash([]);
    return;
  }
  if (!kindOf(e).cage && e.type !== 'cold') { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * 2.4, '120,60,200', e.type === 'boss' ? .5 : .7); g.globalCompositeOperation = 'source-over'; }   // a shadow's own violet; a caged light is no shadow
  g.strokeStyle = RIM; g.lineWidth = 1.6;
  (PORTRAITS[e.variant] || PORTRAITS[e.type] || drawBigDark)(g, e, t, { r, shipx, shipy });
  if (kindOf(e).cloak) drawCloak(g, e, t, r, shipx, shipy);
  if (e.slow) { g.globalAlpha = .45; g.fillStyle = e.slow === 2 ? '#a8dcff' : '#8dff6a'; blobPath(g, e.x, e.y, r * .9, t, e.id); g.fill(); g.globalAlpha = 1; }
  if (e.burn) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - r * .3, r * 1.6, '255,154,60', .35 + .25 * Math.sin(t * 30)); g.globalCompositeOperation = 'source-over'; }
  if (e.swallowed > 0) { g.globalAlpha = .55 + .35 * e.swallowed; g.fillStyle = '#8dff6a'; blobPath(g, e.x, e.y, r * (1.1 - .7 * e.swallowed), t * 2, e.id, 5); g.fill(); g.globalAlpha = 1; }
  if (e.flash > 0) { g.globalAlpha = .7; g.fillStyle = '#fff'; blobPath(g, e.x, e.y, r, t, e.id); g.fill(); g.globalAlpha = 1; }
}

// limbs that grow out of a guardian are hers: a root runs under the water from each to her. A cage is only kept
function drawRoots(v, t) {
  const of = v.enemies.find(e => e.type === 'boss' && kindOf(e).limbs && !kindOf(e).limbs.layered && !ETYPES[kindOf(e).limbs.type].cage && !ETYPES[kindOf(e).limbs.type].worn); if (!of) return;
  ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.setLineDash([2, 12]);
  v.enemies.forEach(e => {
    // the root of a stump is dead and grey, until the stump is lit: then light runs down it to her
    const stump = !!ETYPES[e.type].lit, lit = stump && e.mode === 'lit'; if (e.type !== kindOf(of).limbs.type && !stump) return;
    const mx = (e.x + of.x) / 2 + Math.sin(t * 1.3 + e.id) * 14, my = (e.y + of.y) / 2 + Math.cos(t * 1.1 + e.id) * 14;
    ctx.strokeStyle = lit ? 'rgba(255,224,150,0.85)' : stump ? 'rgba(130,120,140,0.28)' : 'rgba(70,130,80,0.35)'; ctx.lineDashOffset = lit ? t * 45 : 0;
    ctx.beginPath(); ctx.moveTo(of.x, of.y); ctx.quadraticCurveTo(mx, my, e.x, e.y + e.r); ctx.stroke();
  });
  ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.lineCap = 'butt';
}

// what the Siren Mother has lost shows on her: a wound in her side for each trumpet shot off, on the side it stood, and the wound burns when its stump is lit
function drawWounds(v, t) {
  const m = v.enemies.find(e => e.type === 'boss' && kindOf(e).limbs && kindOf(e).turns && !e.lurk); if (!m || m.sink > .3) return;
  v.enemies.forEach(e => {
    if (!ETYPES[e.type].lit) return;
    const a = Math.atan2(e.y - m.y, e.x - m.x), x = m.x + Math.cos(a) * m.r * .8, y = m.y + Math.sin(a) * m.r * .8, lit = e.mode === 'lit';
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
    ctx.beginPath(); ctx.ellipse(0, 0, 11, 6.5, 0, 0, TAU); ctx.fillStyle = lit ? 'rgba(255,224,150,.95)' : '#0d0419'; ctx.fill(); ctx.strokeStyle = lit ? '#fff3cf' : 'rgba(255,150,200,.75)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    if (lit) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 34, '255,224,150', .5 + .2 * Math.sin(t * 9 + e.id)); ctx.globalCompositeOperation = 'source-over'; }
  });
}

// the weak point is open: a turning reticle and a word
function drawReticle(x, y, size, t) {
  const rr = size + 3 * Math.sin(t * 8); ctx.strokeStyle = `rgba(255,154,192,${.6 + .3 * Math.sin(t * 8)})`; ctx.lineWidth = 2.5; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 60; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + t * 1.5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (rr - 6), y + Math.sin(a) * (rr - 6)); ctx.lineTo(x + Math.cos(a) * (rr + 8), y + Math.sin(a) * (rr + 8)); ctx.stroke(); }
  ctx.fillStyle = '#ffd3e4'; ctx.font = '800 13px -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HIT IT', x, y - rr - 12);
}

export function drawShadows({ v, s, t, seen }) {
  drawRoots(v, t);
  kept = 0; for (const e of v.enemies) if (kindOf(e).cage) kept++;
  ((BOSS_DEF[v.lv.bossKind] || {}).den ? drawHorace : drawWoken)(ctx, v, t);   // what is left of a guardian that woke: a moth, or one with a den to go home to
  v.enemies.forEach(e => {
    if (!seen(e.x, e.y, e.r * 2.6 + (e.type === 'whirl' ? 260 : e.type === 'boss' ? 240 : e.type === 'siphon' || e.type === 'lightcage' || e.flare > 0 ? 130 : 40))) return;
    if (e.flare > 0) { const fl = .8 + .2 * Math.sin(t * 15); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, e.y, 120 * fl, '255,224,138', .6); ctx.globalCompositeOperation = 'source-over'; }
    drawEnemy(ctx, e, t, s.x, s.y);
    const plated = wearsPlates(e) ? v.enemies.filter(p => p.type === kindOf(e).limbs.type) : null;   // the plates a guardian in plates still has on
    if (plated && !e.lurk && !(e.sink > .3)) { drawBareSides(ctx, e, t, plated); if (e.mode === 'scoop') drawScoop(ctx, e, t); }
    if (e.type === 'boss' && kindOf(e).limbs && kindOf(e).limbs.layered) drawBared(ctx, e, t, v.enemies);
    if (e.tele > 0) {
      // about to strike: a ring closes in on it and its glow turns hot
      const u = e.tele; ctx.strokeStyle = `rgba(255,120,160,${.25 + .65 * u})`; ctx.lineWidth = 1.5 + 2.5 * u; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 18 - 13 * u, 0, TAU); ctx.stroke();
      if (u > .55) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, e.y, e.r * 1.8, '255,120,160', (u - .55) * 1.3); ctx.globalCompositeOperation = 'source-over'; }
    }
    if (e.type === 'boss' && e.roar > 0) {
      const u = 1 - e.roar / 1.1; ctx.strokeStyle = `rgba(230,200,255,${(1 - u) * .8})`; ctx.lineWidth = 4 * (1 - u) + 1;
      for (let k = 0; k < 3; k++) { const uu = (u + k * .33) % 1; ctx.globalAlpha = 1 - uu; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + uu * 220, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
    }
    if (e.type === 'boss' && e.mode === 'heart') {
      // the heart: warm, and warmer the longer the lantern sits in it; a ring to sit inside, a ring that fills
      const pr = clamp((e.heartT || 0) / 3.5, 0, 1), rr = e.r * .6;
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, e.y, e.r * (.5 + pr * 1.3), '255,210,122', .35 + .5 * pr); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `rgba(255,224,170,${.5 + .3 * Math.sin(t * 6)})`; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); ctx.arc(e.x, e.y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (pr > 0) { ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(e.x, e.y, rr + 9, -Math.PI / 2, -Math.PI / 2 + TAU * pr); ctx.stroke(); }
      ctx.fillStyle = '#fff3cf'; ctx.font = `700 13px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(pr > 0 ? 'HOLD' : 'FLY IN', e.x, e.y - rr - 18);
    }
    if (e.type === 'boss' && !(plated && plated.some(p => p.crack)) && !(e.roar > 0) && !(e.sink > .3) && !e.lurk && (e.exposed || e.crack || (kindOf(e).maw && e.mawOpen > .5) || (kindOf(e).cloak && !e.cloak && e.mode !== 'flee'))) {
      drawReticle(e.x, e.y, e.r + 22, t);   // the weak point is open. On a guardian in plates that still has one on, it is the loose plate: see below
    }
    if (kindOf(e).loosens && e.crack && !e.lurk && !(e.sink > .3)) drawReticle(e.x, e.y, 30, t);
    if (e.flare > 0) { ctx.fillStyle = `rgba(255,240,190,${.7 + .3 * Math.sin(t * 15)})`; ctx.beginPath(); ctx.arc(e.x, e.y - e.r - 6, 4, 0, TAU); ctx.fill(); if (e.flare < 1) { ctx.strokeStyle = `rgba(255,120,60,${.5 + .5 * Math.sin(t * 30)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 8, 0, TAU); ctx.stroke(); } }
    if (e.barb) { ctx.strokeStyle = '#d6dcea'; ctx.lineWidth = 2; for (let k = 0; k < 3; k++) { const an = k * 2.1 + e.id; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(an) * e.r * .6, e.y + Math.sin(an) * e.r * .6); ctx.lineTo(e.x + Math.cos(an) * (e.r + 7), e.y + Math.sin(an) * (e.r + 7)); ctx.stroke(); } }
    if (e.stuck) { ctx.strokeStyle = 'rgba(200,255,225,0.6)'; ctx.lineWidth = 1; for (let k = 0; k < 5; k++) { const an = k / 5 * TAU + t * .5; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(an) * e.r * .8, e.y + Math.sin(an) * e.r * .8); ctx.lineTo(e.x + Math.cos(an + .4) * (e.r + 16), e.y + Math.sin(an + .4) * (e.r + 16)); ctx.stroke(); } }
  });
  drawWounds(v, t);
}
