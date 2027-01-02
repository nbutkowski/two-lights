/* What the Siren Mother looks like: she herself, the three trumpets she sings through, the stumps they leave, the wounds where they stood, and the
   ring of her scream.
   Her face says how she is. While her trumpets sing for her, her eyes are half shut and her own mouth is sewn to a seam. When a trumpet is shot off
   she reels: eyes wide, mouth open, her throat bare and lit. Before she screams she draws breath: she swells, her eyes widen, her mouth rounds,
   and the water runs in to her. Screaming, her eyes are slits, her mouth is as wide as her face and her hair stands out from her. */
import { TAU, clamp } from '../../engine/math.js';
import { glow } from '../../engine/screen.js';
import { ETYPES, kindOf } from '../content/shadows.js';
import { los } from '../rules/sea.js';
import { CRY, screamLasts, screamRing } from '../rules/siren-mother.js';
import { leafPath } from './brushes.js';

const HUE = { pull: '159,243,236', seed: '255,190,120', spit: '255,150,200' };   // the colour of each trumpet's voice: the current's, a mine's, her own
const GOLD = '255,224,150', PINK = '255,150,200', RIM = '196,150,255', CHOIR = '159,243,236', FLESH = '#241040', DEEP = '#3a1c5e', INK = '#0d0419', PALE = '#efe6ff';
const STALK = 'rgba(90,160,90,0.8)', LEAF = 'rgba(70,140,80,0.8)';

/* How she is, from what every picture is told of her. Asleep in her nest and as she rises her mouth is moved for her, a little, so a breath is only
   a breath once it is deeper than that */
function mood(e) {
  const cries = e.mode === 'open' && e.mouth > 0, shut = e.mode === 'closed' && !(e.roar > 0), breath = shut ? clamp(((e.mouth || 0) - .15) / .85, 0, 1) : 0;
  return { cries, breath, reels: e.mode === 'open' && !cries, falls: e.mode === 'fall', sleeps: shut && e.mouth > 0 && !breath, roars: e.roar > 0, open: e.mawOpen || 0 };
}

export function drawSirenMother(g, e, t, { r, shipx, shipy }) {
  const M = mood(e), shake = M.cries ? 2.5 : M.reels ? 1 : 0, x = e.x + Math.sin(t * 61) * shake, y = e.y + Math.cos(t * 53) * shake;
  const R = r * (1 + .12 * M.breath + (M.cries ? .04 * Math.sin(t * 40) : .02 * Math.sin(t * 1.6))), weak = clamp(1 - (e.hpf ?? 1), 0, 1), A = g.globalAlpha;
  g.save(); g.lineCap = 'round';
  // the water runs in to her as she draws breath
  if (M.breath > 0) {
    g.strokeStyle = PALE; g.lineWidth = 2.5;
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + .2 * Math.sin(i * 7), u = (t * 1.6 + i * .37) % 1, far = R * (3.2 - 1.9 * u), near = far - R * (.25 + .4 * M.breath); g.globalAlpha = A * (.2 + .6 * M.breath) * (1 - .5 * u); g.beginPath(); g.moveTo(x + Math.cos(a) * far, y + Math.sin(a) * far); g.lineTo(x + Math.cos(a) * near, y + Math.sin(a) * near); g.stroke(); }
    g.globalAlpha = A;
  }
  // her hair: three fronds of weed each side. It hangs and sways; it is drawn in on a breath; it stands straight out in a scream
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + side * Math.PI * (.3 + i * .13), len = R * (M.cries ? 1.2 : .8 - .35 * M.breath), sway = M.cries ? Math.sin(t * 30 + i * 2) * .07 : Math.sin(t * 1.4 + i + side) * .2, hang = M.cries ? 0 : len * .4;
    const x1 = x + Math.cos(a) * R * .85, y1 = y + Math.sin(a) * R * .85, cx = x + Math.cos(a - sway) * (R * .85 + len * .6), cy = y + Math.sin(a - sway) * (R * .85 + len * .6), x2 = x + Math.cos(a + sway) * (R * .85 + len), y2 = y + Math.sin(a + sway) * (R * .85 + len) + hang;
    g.strokeStyle = STALK; g.lineWidth = 7 - i * 1.5; g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
    g.fillStyle = LEAF; leafPath(g, x2, y2, 16, 5, Math.atan2(y2 - cy, x2 - cx)); g.fill();
  }
  // the ruff of pipes under her chin: the choir she is. Each has a note in it, and the notes go dim as her strength goes
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (.2 + i * .1), x1 = x + Math.cos(a) * R * .8, y1 = y + Math.sin(a) * R * .8, x2 = x + Math.cos(a) * R * (1.16 + .08 * (i % 2)), y2 = y + Math.sin(a) * R * (1.16 + .08 * (i % 2));
    g.strokeStyle = `rgba(${RIM},.8)`; g.lineWidth = 12; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = DEEP; g.lineWidth = 9; g.stroke();
    g.fillStyle = `rgba(${PINK},${((1 - .8 * weak) * (M.falls ? .1 : .45 + .3 * Math.sin(t * 3 + i * .9))).toFixed(3)})`; g.beginPath(); g.arc(x2, y2, 3.2, 0, TAU); g.fill();
  }
  g.lineCap = 'butt';
  // her crown: three buds, one for each voice
  for (let i = -1; i <= 1; i++) {
    const a = -Math.PI / 2 + i * .42, bx = x + Math.cos(a) * R * .9, by = y + Math.sin(a) * R * .9, tx = x + Math.cos(a) * R * (1.3 + (i ? 0 : .1)), ty = y + Math.sin(a) * R * (1.3 + (i ? 0 : .1)), px = -Math.sin(a) * R * .13, py = Math.cos(a) * R * .13;
    g.beginPath(); g.moveTo(bx - px, by - py); g.quadraticCurveTo(tx - px * 1.4, ty - py * 1.4, tx, ty); g.quadraticCurveTo(tx + px * 1.4, ty + py * 1.4, bx + px, by + py); g.closePath(); g.fillStyle = DEEP; g.fill(); g.strokeStyle = `rgba(${RIM},.8)`; g.lineWidth = 2; g.stroke();
  }
  // her head
  g.beginPath(); g.ellipse(x, y, R * .96, R, 0, 0, TAU); g.fillStyle = FLESH; g.fill(); g.strokeStyle = `rgba(${RIM},.85)`; g.lineWidth = 2.5; g.stroke();
  // what the crew has taken from her shows as cracks with light in them
  if (weak > .05) {
    g.strokeStyle = `rgba(${PINK},${(.25 + .6 * weak).toFixed(3)})`; g.lineWidth = 1.6;
    for (let i = 0; i < 4 && weak > .2 * i; i++) { const a = -2.5 + i * 1.45; g.beginPath(); g.moveTo(x + Math.cos(a) * R * .55, y + Math.sin(a) * R * .55); g.lineTo(x + Math.cos(a + .13) * R * .72, y + Math.sin(a + .13) * R * .72); g.lineTo(x + Math.cos(a - .04) * R * .93, y + Math.sin(a - .04) * R * .93); g.stroke(); }
  }
  // her eyes follow the ship
  const ey = y - R * .18, lid = M.falls || M.sleeps ? 0 : M.cries ? .3 : M.reels || M.roars ? 1 : .42 + .58 * M.breath, sees = Number.isFinite(shipx) && Number.isFinite(shipy);
  for (const side of [-1, 1]) {
    const cx = x + side * R * .4, tilt = M.cries ? side * .45 : M.reels ? 0 : -side * .12, look = sees ? Math.atan2(shipy - ey, shipx - cx) - tilt : Math.PI / 2;
    g.save(); g.translate(cx, ey); g.rotate(tilt);
    if (lid <= 0) { g.strokeStyle = PALE; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-R * .2, 0); g.quadraticCurveTo(0, R * .1, R * .2, 0); g.stroke(); }
    else {
      g.fillStyle = M.cries ? '#ffd3e4' : PALE; g.beginPath(); g.ellipse(0, 0, R * .21, R * .2 * lid, 0, 0, TAU); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(Math.cos(look) * R * .09, Math.sin(look) * R * .09 * lid, R * (M.reels ? .05 : .085) * Math.min(1, lid + .35), 0, TAU); g.fill();
    }
    g.restore();
  }
  // her mouth: a seam, sewn; a small round mouth as she draws breath; open when she reels, when she sings as she rises, and as she goes under; as wide
  // as her face when she screams
  const my = y + R * .4, gape = M.cries ? 1 : M.roars ? .6 : M.reels || M.falls ? M.open : 0;
  if (M.breath > 0) {
    const o = R * (.07 + .15 * M.breath);
    g.fillStyle = INK; g.beginPath(); g.arc(x, my, o, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,220,240,.85)'; g.lineWidth = 2; g.stroke();
  } else if (gape < .05) {
    g.strokeStyle = 'rgba(255,220,240,.8)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x - R * .36, my - R * .04); g.quadraticCurveTo(x, my + R * .12, x + R * .36, my - R * .04); g.stroke();
    if (!M.falls) { g.lineWidth = 1.4; for (let i = -2; i <= 2; i++) { const sx = x + i * R * .13, sy = my + R * (.08 - .024 * i * i) * .9; g.beginPath(); g.moveTo(sx - 2, sy - 5); g.lineTo(sx + 2, sy + 5); g.stroke(); } }
  } else {
    const rx = R * (.2 + .36 * gape), ry = R * (.05 + .36 * gape), hot = M.cries ? .75 + .25 * Math.sin(t * 34) : gape;
    g.fillStyle = INK; g.beginPath(); g.ellipse(x, my, rx, ry, 0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter'; glow(g, x, my, R * 1.5 * gape, M.cries ? '255,230,240' : PINK, .85 * hot); g.globalCompositeOperation = 'source-over';
    g.fillStyle = M.cries ? `rgba(255,243,248,${hot.toFixed(3)})` : `rgba(255,170,210,${(.55 + .45 * gape).toFixed(3)})`; g.beginPath(); g.ellipse(x, my + ry * .12, rx * .62, ry * .62, 0, 0, TAU); g.fill();
    // her teeth
    g.fillStyle = PALE; for (let i = 0; i < 6; i++) for (const up of [-1, 1]) { const u = (i + .5) / 6 * 2 - 1, tx = x + u * rx * .86, ty = my + up * ry * Math.sqrt(1 - u * u * .74); g.beginPath(); g.moveTo(tx - rx * .09, ty); g.lineTo(tx + rx * .09, ty); g.lineTo(tx, ty - up * ry * .3); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(255,220,240,.85)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, my, rx, ry, 0, 0, TAU); g.stroke();
  }
  g.restore();
}

/* One of her trumpets: a stalk out of the water and a bell on it, and each of the three has its own bell and its own way of swelling. The one that
   pulls is a wide horn, and rings of water close in on it. The one that seeds is a round pod: it fattens, and its five seeds light one after another,
   each as big as a mine's eye. The one that spits is a long pipe that turns to the ship, with a bead growing at its lip and a line it sights along.
   Shut, each is dim; singing, it glows and rings. How far it has swollen is its mouth */
export function drawTrumpet(g, e, t, { r, shipx, shipy }) {
  const hue = HUE[e.job] || HUE.spit, sings = e.mode === 'sing', swell = sings ? 1 : e.mode === 'swell' ? e.mouth || 0 : 0, wide = sings ? 1 : swell * .6, sway = Math.sin(t * 2 + e.id) * 3;
  g.save(); if (e.lurk) g.globalAlpha *= .45;
  const dim = g.globalAlpha;
  g.strokeStyle = STALK; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(e.x, e.y + r); g.quadraticCurveTo(e.x + sway * 2, e.y + r * .4, e.x + sway, e.y - r * .1); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = LEAF; leafPath(g, e.x - r * .7, e.y + r * .8, 14, 5, Math.PI + .4); g.fill(); leafPath(g, e.x + r * .7, e.y + r * .8, 14, 5, -.4); g.fill();
  const bx = e.x + sway, by = e.y - r * .2;
  if (e.job === 'seed') {
    const pr = r * (.66 + .4 * wide), py = by - r * .3, lit = sings ? 5 : Math.ceil(swell * 5 - .001);
    g.beginPath(); g.arc(bx, py, pr, 0, TAU); g.fillStyle = FLESH; g.fill(); g.strokeStyle = `rgba(${hue},${sings ? 1 : .55})`; g.lineWidth = 2.5; g.stroke();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 1.05, on = i < lit, sx = bx + Math.cos(a) * pr * .58, sy = py + Math.sin(a) * pr * .58;
      if (on) { g.globalCompositeOperation = 'lighter'; glow(g, sx, sy, 16, hue, .7); g.globalCompositeOperation = 'source-over'; }
      g.fillStyle = `rgba(${hue},${on ? (sings ? .75 + .25 * Math.sin(t * 16 + i) : 1) : .18})`; g.beginPath(); g.arc(sx, sy, on ? 6.5 : 3.4, 0, TAU); g.fill();
    }
    if (sings) { g.globalCompositeOperation = 'lighter'; glow(g, bx, py, r * 2.4, hue, .45 + .2 * Math.sin(t * 14)); g.globalCompositeOperation = 'source-over'; }
  } else {
    // the horn, and the pipe: one bell, drawn wide and low or narrow and long. The pipe leans to where the ship is
    const pipe = e.job === 'spit', w = pipe ? r * (.3 + .16 * wide) : r * (.8 + .55 * wide), h = pipe ? r * (1.15 + .1 * wide) : r * (.7 + .1 * wide);
    const lean = pipe && Number.isFinite(shipx) && Number.isFinite(shipy) ? Math.atan2(shipy - by, shipx - bx) + Math.PI / 2 : 0;
    g.translate(bx, by); g.rotate(lean);
    g.beginPath(); g.moveTo(-r * .22, h * .6); g.quadraticCurveTo(-w * .6, 0, -w, -h * .7); g.quadraticCurveTo(0, -h * (1 - .45 * wide), w, -h * .7); g.quadraticCurveTo(w * .6, 0, r * .22, h * .6); g.closePath();
    g.fillStyle = FLESH; g.fill(); g.strokeStyle = `rgba(${hue},${sings ? 1 : .55})`; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = `rgba(${hue},${.25 + .65 * wide})`; g.beginPath(); g.ellipse(0, -h * .62, w * .72, pipe ? w * .5 : h * (.1 + .2 * wide), 0, 0, TAU); g.fill();
    if (sings) { g.globalCompositeOperation = 'lighter'; glow(g, 0, -h * .6, r * 2.2, hue, .5 + .2 * Math.sin(t * 14)); g.globalCompositeOperation = 'source-over'; }
    if (pipe && swell > 0) {
      // the bead at its lip, and the line it sights along
      g.fillStyle = `rgba(255,230,240,${.5 + .5 * swell})`; g.beginPath(); g.arc(0, -h * .78, 2.5 + 6 * swell, 0, TAU); g.fill();
      if (!sings) { g.strokeStyle = `rgba(${hue},${.55 * swell})`; g.lineWidth = 2; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(0, -h * .9); g.lineTo(0, -h * .9 - 40 - 90 * swell); g.stroke(); g.setLineDash([]); }
    }
    if (swell > 0) {
      // the rings: into the horn, closing; out of the pipe, opening
      g.strokeStyle = `rgba(${hue},.7)`; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const u = (t * 1.4 + k / 3) % 1, rr = pipe ? r * (.8 + u * 2.2) : r * (3 - u * 2.2); if (pipe && !sings) continue; g.globalAlpha = dim * swell * (pipe ? 1 - u : u); g.beginPath(); g.arc(0, -h * .6, rr, -Math.PI * .85, -Math.PI * .15); g.stroke(); }
      g.globalAlpha = dim;
    }
  }
  g.restore();
}

/* What a trumpet leaves where it stood: its stalk, cut short, and the cup of it. Dark while she has a voice left. When it hums, a ring round the cup
   fills as light is shot into it. Lit, it burns, and the ring round it runs down as it burns: near the end the flame gutters */
export function drawStump(g, e, t, { r }) {
  const hue = HUE[e.job] || HUE.spit, hums = e.mode === 'sing', lit = e.mode === 'lit', has = clamp(e.hpf ?? 1, 0, 1), low = lit && has < .3, burn = lit ? (low ? .55 + .45 * Math.sin(t * 24 + e.id) : 1) : 0;
  g.save();
  g.strokeStyle = 'rgba(90,160,90,0.7)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(e.x, e.y + r); g.lineTo(e.x, e.y + r * .2); g.stroke(); g.lineCap = 'butt';
  g.fillStyle = 'rgba(70,140,80,0.7)'; leafPath(g, e.x - r * .8, e.y + r * .9, 12, 4, Math.PI + .4); g.fill(); leafPath(g, e.x + r * .8, e.y + r * .9, 12, 4, -.4); g.fill();
  g.beginPath(); g.ellipse(e.x, e.y, r * .8, r * .5, 0, 0, TAU); g.fillStyle = lit ? `rgba(${GOLD},${(.9 * burn).toFixed(3)})` : '#1a0b2e'; g.fill();
  g.strokeStyle = lit ? 'rgba(255,243,207,1)' : hums ? `rgba(${hue},${(.55 + .3 * Math.sin(t * 5 + e.id)).toFixed(3)})` : 'rgba(150,140,170,.4)'; g.lineWidth = 2.5; g.stroke();
  // the torn rim
  g.lineWidth = 2; g.beginPath(); g.moveTo(e.x - r * .55, e.y - r * .3); g.lineTo(e.x - r * .35, e.y - r * .75); g.lineTo(e.x - r * .1, e.y - r * .4); g.lineTo(e.x + r * .2, e.y - r * .8); g.lineTo(e.x + r * .5, e.y - r * .32); g.stroke();
  if (hums) {
    g.strokeStyle = `rgba(${hue},.45)`; g.lineWidth = 2; g.setLineDash([5, 7]); g.lineDashOffset = -t * 18; g.beginPath(); g.arc(e.x, e.y, r + 8, 0, TAU); g.stroke(); g.setLineDash([]);
    if (has < 1) { g.strokeStyle = '#fff3cf'; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - has)); g.stroke(); }
  }
  if (lit) {
    g.strokeStyle = `rgba(${GOLD},.3)`; g.lineWidth = 4; g.beginPath(); g.arc(e.x, e.y, r + 8, 0, TAU); g.stroke();
    g.strokeStyle = low ? '#ffb27a' : '#fff3cf'; g.beginPath(); g.arc(e.x, e.y, r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * has); g.stroke();
    g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * (1.6 + has), GOLD, burn * (.45 + .15 * Math.sin(t * 9 + e.id))); g.globalCompositeOperation = 'source-over';
  }
  g.restore();
}

// where along a ring of hers she can see: behind a pillar there is no ring. And the ring drawn there
const SPOKES = 96;
const clearAt = (v, m, R) => Array.from({ length: SPOKES + 1 }, (_, k) => los(v, m.x, m.y, m.x + Math.cos(k / SPOKES * TAU) * R, m.y + Math.sin(k / SPOKES * TAU) * R));
function ringPath(g, m, R, clear) {
  g.beginPath();
  for (let k = 0; k <= SPOKES; k++) { const a = k / SPOKES * TAU, x = m.x + Math.cos(a) * R, y = m.y + Math.sin(a) * R; if (clear[k] && clear[k - 1]) g.lineTo(x, y); else if (clear[k]) g.moveTo(x, y); }
}

/* How far into her scream she is. A crew member's picture is told in steps, so between one telling and the next the ring is carried on by the clock */
const told = { u: -1, at: 0 };
function into(m, t) {
  if (m.mouth !== told.u) { told.u = m.mouth; told.at = t; }
  return Math.min(1, m.mouth + clamp(t - told.at, 0, .1) / screamLasts(m.r));
}

/* What is drawn over her and over the water once the shadows are drawn. Her wounds: a torn socket in her side for each trumpet shot off, on the side
   it stood; it weeps while its stump is dark, and burns when its stump is lit. And her scream: a bright ring going out from her, with barbs that
   point the way it is going; the wall of the choir, where it turns; and the echo coming back, broken and in the choir's colour */
export function drawSirenMarks(g, v, t) {
  const m = v.enemies.find(e => e.type === 'boss' && kindOf(e).turns && !e.lurk); if (!m || m.sink > .3) return;
  g.save();
  for (const e of v.enemies) {
    if (!ETYPES[e.type].lit) continue;
    const a = Math.atan2(e.y - m.y, e.x - m.x), x = m.x + Math.cos(a) * m.r * .98, y = m.y + Math.sin(a) * m.r * .98, lit = e.mode === 'lit', hums = e.mode === 'sing', w = m.r * .34, h = m.r * .19;
    if (!lit) { g.fillStyle = `rgba(${PINK},.8)`; for (let k = 0; k < 2; k++) { const u = (t * .5 + k / 2 + e.id * .37) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.arc(x + Math.cos(a) * (h + u * 26), y + Math.sin(a) * (h + u * 26), 3 - u * 1.5, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
    g.beginPath(); for (let k = 0; k < 14; k++) { const b = k / 14 * TAU, j = k % 2 ? 1 : .72; if (k) g.lineTo(Math.cos(b) * w * j, Math.sin(b) * h * j); else g.moveTo(w * j, 0); } g.closePath();
    g.fillStyle = lit ? `rgba(${GOLD},.95)` : INK; g.fill(); g.strokeStyle = lit ? '#fff3cf' : hums ? `rgba(${HUE[e.job] || PINK},${(.6 + .35 * Math.sin(t * 5 + e.id)).toFixed(3)})` : `rgba(${PINK},.8)`; g.lineWidth = 2.5; g.stroke();
    g.restore();
    if (lit) { g.globalCompositeOperation = 'lighter'; glow(g, x, y, m.r * .8, GOLD, .5 + .2 * Math.sin(t * 9 + e.id)); g.globalCompositeOperation = 'source-over'; }
  }
  if (m.mode === 'open' && m.mouth > 0) {
    const ring = screamRing(into(m, t), m.r);
    g.strokeStyle = `rgba(${CHOIR},.16)`; g.lineWidth = 2; g.setLineDash([4, 14]); g.beginPath(); g.arc(m.x, m.y, CRY.wall, 0, TAU); g.stroke(); g.setLineDash([]);
    if (ring) {
      const hue = ring.back ? CHOIR : '255,214,232', way = ring.back ? -1 : 1, clear = clearAt(v, m, ring.r);
      g.lineCap = 'round'; ringPath(g, m, ring.r - way * 12, clear); g.strokeStyle = `rgba(${hue},.18)`; g.lineWidth = 24; g.stroke();   // what trails behind it
      if (ring.back) g.setLineDash([22, 14]);
      ringPath(g, m, ring.r, clear); g.strokeStyle = `rgba(${hue},.45)`; g.lineWidth = 11; g.stroke(); g.strokeStyle = `rgba(${ring.back ? '235,255,252' : '255,246,250'},.95)`; g.lineWidth = 4; g.stroke(); g.setLineDash([]);
      // the barbs
      g.lineWidth = 3;
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU + .2, x = m.x + Math.cos(a) * ring.r, y = m.y + Math.sin(a) * ring.r; if (!los(v, m.x, m.y, x, y)) continue;
        const tx = x + Math.cos(a) * way * 16, ty = y + Math.sin(a) * way * 16, px = -Math.sin(a) * 9, py = Math.cos(a) * 9;
        g.beginPath(); g.moveTo(x + px, y + py); g.lineTo(tx, ty); g.lineTo(x - px, y - py); g.stroke();
      }
      g.lineCap = 'butt';
    }
  }
  g.restore();
}
