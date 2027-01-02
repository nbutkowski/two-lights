/* What the Hollow Mother looks like, and her sacs, and the moth she is when she wakes.
   Her wings say how she is: shut, they hang over her and her sacs like a cloak; as she warms they lift, and a ring round her fills; open, they are
   spread up and out and the sacs are bare. They are the Dark's violet to begin with, and warmer with every sac that is shot off her.
   A sac that swells shows what is coming by its outline, not only its colour: a long drop, three motes flung wide, or two slit eyes.
   With the sacs gone, the hollow in her is drawn as big as what is left of it. */
import { TAU, clamp, lerp } from '../../engine/math.js';
import { glow } from '../../engine/screen.js';
import { BOSS_DEF } from '../content/shadows.js';

const WINGS = ['#1a0b2c', '#3b1d3f', '#64383a', '#8f6230'], RIMS = ['160,110,255', '200,140,230', '240,170,170', '255,214,150'];   // her wings, by sacs lost
const AWAKE = { wing: '#d9a14a', rim: 'rgba(255,240,200,.95)', spot: '#fff3cf', body: '#8a5a2c' };
const SAC_HUE = { spit: '255,150,200', wisps: '200,170,255', hunters: '255,120,90' };   // what each sac has in it: her spit, wisps, hunters
// a wing is six points, counted in her own size from her middle: shut, a cloak that hangs over her; open, spread up and out
const SHUT = [[0, -.55], [1.25, -.75], [1.2, .1], [1.1, 1.1], [.1, 1.35], [0, .6]], OPEN = [[.2, -.3], [1.5, -1.7], [2.1, -.9], [2, -.1], [1.1, .15], [.6, .1]];

// the outline of one wing, so far open (0 to 1), on the left (-1) or the right (1)
function wingPath(g, x, y, r, side, open) {
  const p = SHUT.map(([u, v], i) => [x + side * r * lerp(u, OPEN[i][0], open), y + r * lerp(v, OPEN[i][1], open)]);
  g.beginPath(); g.moveTo(p[0][0], p[0][1]); g.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]); g.quadraticCurveTo(p[3][0], p[3][1], p[4][0], p[4][1]); g.quadraticCurveTo(p[5][0], p[5][1], p[0][0], p[0][1]); g.closePath();
}

// a moth, seen from above: wings so far open, in these colours
function drawMoth(g, x, y, r, open, look, t, seed) {
  const beat = 1 + .05 * Math.sin(t * (open > .6 ? 2.2 : 9) + seed);
  const wings = () => {
    for (const side of [-1, 1]) {
      wingPath(g, x, y, r * beat, side, open); g.fillStyle = look.wing; g.fill(); g.strokeStyle = look.rim; g.lineWidth = 2; g.stroke();
      const ex = x + side * r * lerp(.62, 1.45, open), ey = y + r * lerp(-.1, -.85, open);   // the eyespot
      g.fillStyle = look.spot; g.beginPath(); g.ellipse(ex, ey, r * .2, r * .26, side * .4, 0, TAU); g.fill();
      g.fillStyle = look.wing; g.beginPath(); g.ellipse(ex, ey, r * .09, r * .13, side * .4, 0, TAU); g.fill();
    }
  };
  const body = () => {
    g.fillStyle = look.body; g.strokeStyle = look.rim; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(x, y + r * .45, r * .26, r * .6, 0, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x, y - r * .15, r * .3, r * .34, 0, 0, TAU); g.fill(); g.stroke();
  };
  if (open >= .5) { wings(); body(); } else { body(); wings(); }
  // her head is never under her wings: the feathered antennae, and two eyes
  g.fillStyle = look.body; g.strokeStyle = look.rim; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y - r * .6, r * .17, 0, TAU); g.fill(); g.stroke();
  g.lineWidth = 1.4; for (const side of [-1, 1]) { g.beginPath(); g.moveTo(x + side * r * .06, y - r * .74); g.quadraticCurveTo(x + side * r * .4, y - r * 1.05, x + side * r * .55, y - r * 1.3 + Math.sin(t * 3 + side + seed) * 3); g.stroke(); }
  g.fillStyle = look.spot; for (const side of [-1, 1]) { g.beginPath(); g.arc(x + side * r * .07, y - r * .62, r * .04, 0, TAU); g.fill(); }
}

export function drawHollowMother(g, e, t, { r }) {
  const D = BOSS_DEF.queen, n = D.limbs.jobs.length, lost = clamp(Math.round((1 - (e.hpf ?? 1)) / ((1 - D.floor) / n) - .01), 0, n), warm = clamp(e.mawOpen || 0, 0, 1);
  const isOpen = e.mode === 'bask' || e.mode === 'stun', rears = e.mode === 'windup';
  const open = isOpen ? 1 : rears ? .5 + .1 * Math.sin(t * 30) : e.mode === 'charge' ? .12 : warm * .3;
  // how warm she is: a glow that grows, and a ring round her that fills
  if (warm > 0 || isOpen) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, r * (1.4 + warm), '255,190,110', isOpen ? .5 : .1 + .35 * warm); g.globalCompositeOperation = 'source-over'; }
  const rim = rears ? `rgba(255,120,160,${(.6 + .4 * Math.sin(t * 25)).toFixed(3)})` : `rgba(${RIMS[lost]},.9)`;
  drawMoth(g, e.x, e.y, r, open, { wing: WINGS[lost], rim, spot: lost ? '#ffe9b8' : 'rgba(239,230,255,.75)', body: '#231038' }, t, e.id || 0);
  if (!isOpen && warm > 0 && warm < 1) { g.strokeStyle = 'rgba(255,214,150,.9)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(e.x, e.y, r + 14, -Math.PI / 2, -Math.PI / 2 + TAU * warm); g.stroke(); g.lineCap = 'butt'; }
  // the hollow in her, where the Dark sits: it shows when her wings are open, and it is all there is to hit once her sacs are gone
  // (with the sacs gone it is burnt out a share at a time, and is drawn as big as what is left of it)
  if (isOpen) {
    const size = lost === n ? .45 + .55 * clamp((e.hpf ?? 1) / D.floor, 0, 1) : 1;
    g.fillStyle = '#050208'; g.beginPath(); g.ellipse(e.x, e.y - r * .15, r * .13 * size, r * .2 * size, 0, 0, TAU); g.fill();
    if (lost === n) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y - r * .15, r * .9 * size, '255,120,170', .5 + .3 * Math.sin(t * 9)); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#ff9ac0'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(e.x, e.y - r * .15, r * .13 * size, r * .2 * size, 0, 0, TAU); g.stroke(); }
  }
}

export function drawSac(g, e, t, { r }) {
  // a sac of the Dark's brood: under her wings a dim lump; swelling, it fattens and what is in it shines through; bare, it is bright and beating
  const hue = SAC_HUE[e.job] || SAC_HUE.spit, bare = e.mode === 'bare', swell = clamp(e.tele || 0, 0, 1), was = g.globalAlpha;
  const R = r * (.8 + .35 * swell + (bare ? .14 + .05 * Math.sin(t * 7 + e.id) : 0));
  g.globalAlpha = was * (e.lurk ? .3 : bare ? 1 : .5 + .5 * swell);
  if (bare || swell > 0) { g.globalCompositeOperation = 'lighter'; glow(g, e.x, e.y, R * (bare ? 2.6 : 1.6 + swell), hue, bare ? .5 + .2 * Math.sin(t * 9 + e.id) : .6 * swell); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = '#120622'; g.beginPath(); g.arc(e.x, e.y, R, 0, TAU); g.fill(); g.strokeStyle = `rgba(${hue},${bare ? 1 : .6})`; g.lineWidth = bare ? 3 : 2; g.stroke();
  // what is in it: one drop of spit, three wisps, or the two eyes of a hunter
  g.fillStyle = `rgba(${hue},${(.6 + .3 * Math.sin(t * 4 + e.id)).toFixed(3)})`;
  if (e.job === 'wisps') for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + t * 1.2; g.beginPath(); g.arc(e.x + Math.cos(a) * R * .42, e.y + Math.sin(a) * R * .42, R * .2, 0, TAU); g.fill(); }
  else if (e.job === 'hunters') for (const side of [-1, 1]) { g.beginPath(); g.ellipse(e.x + side * R * .36, e.y - R * .05, R * .26, R * .11, side * .5, 0, TAU); g.fill(); }
  else { g.beginPath(); g.arc(e.x, e.y + R * .1, R * .42, 0, TAU); g.fill(); }
  // swelling, what is in it pushes out of it, and each has its own outline: spit a long drop pointing away from her, wisps three motes flung wide, hunters two slit eyes opening
  if (swell > 0 && !bare) {
    const out = Math.PI / 2 + Math.max(0, BOSS_DEF.queen.limbs.jobs.indexOf(e.job)) * TAU / BOSS_DEF.queen.limbs.jobs.length, ox = Math.cos(out), oy = Math.sin(out);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${hue},${(.35 + .55 * swell).toFixed(3)})`;
    if (e.job === 'wisps') for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + t * 1.2, far = R * (.42 + 1.2 * swell); g.beginPath(); g.arc(e.x + Math.cos(a) * far, e.y + Math.sin(a) * far, R * (.2 + .12 * swell), 0, TAU); g.fill(); }
    else if (e.job === 'hunters') for (const side of [-1, 1]) { g.beginPath(); g.ellipse(e.x + side * R * (.36 + .6 * swell), e.y - R * (.05 + .5 * swell), R * (.26 + .5 * swell), R * (.11 + .1 * swell), side * .5, 0, TAU); g.fill(); }
    else { const far = R * (1 + 1.7 * swell), wide = R * .42; g.beginPath(); g.moveTo(e.x + ox * far, e.y + oy * far); g.quadraticCurveTo(e.x - oy * wide * 1.3, e.y + ox * wide * 1.3, e.x - ox * wide, e.y - oy * wide); g.quadraticCurveTo(e.x + oy * wide * 1.3, e.y - ox * wide * 1.3, e.x + ox * far, e.y + oy * far); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }
  // and how much of it is left
  if (e.hpf < 1) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; for (let k = 0; k < Math.round((1 - e.hpf) * 4); k++) { const a = e.id + k * 1.9; g.beginPath(); g.moveTo(e.x + Math.cos(a) * R * .2, e.y + Math.sin(a) * R * .2); g.lineTo(e.x + Math.cos(a + .5) * R * .95, e.y + Math.sin(a + .5) * R * .95); g.stroke(); } }
  g.globalAlpha = was;
}

// the moth she is once she is awake: from where she fell she flies a closing round to the nest, and rests on it, opening and shutting her wings
export function drawWoken(g, v, t) {
  const w = v.woken, nest = v.lv && v.lv.nestC; if (!w || !nest) return;
  const since = Math.max(0, (v.time || 0) - w.at), way = clamp(since / 6, 0, 1), ease = way * way * (3 - 2 * way), round = 90 * (1 - ease);
  const x = lerp(w.x, nest.x, ease) + Math.cos(since * 2.6) * round, y = lerp(w.y, nest.y, ease) + Math.sin(since * 2.6) * round * .7;
  const open = way < 1 ? .75 + .25 * Math.sin(since * 14) : .55 + .45 * Math.sin(since * 1.6);
  g.globalCompositeOperation = 'lighter'; glow(g, x, y, 150, '255,200,120', .35 + .1 * Math.sin(since * 3)); g.globalCompositeOperation = 'source-over';
  drawMoth(g, x, y, 40, open, AWAKE, t, 0);
}
