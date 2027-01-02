/* The Frozen Mere's own pictures: the pillars of ice, the Winter Mother and her cold lamps, the marks she leaves on the ice, and the spring that comes after her. */
import { TAU, clamp, hash } from '../../engine/math.js';
import { ctx, glow } from '../../engine/screen.js';
import { BOSS_DEF } from '../content/shadows.js';
import { FLURRIES, ringPlaces } from '../content/winter.js';

const ICE = '214,238,255', WARM = '255,214,140';

// a shard of ice standing on the water with its foot at x, y: `k` times the usual size, and less of it the more it has thawed
function shard(g, x, y, k, heat, lit, t, i) {
  const h = 58 * k * (1 - .45 * heat), w = 17 * k * (1 - .2 * heat), foot = y + 6 * k;
  // the water it has given up
  g.fillStyle = `rgba(${ICE},.16)`; g.beginPath(); g.ellipse(x, y + 4 * k, w * (1.5 + 1.2 * heat), w * (.55 + .4 * heat), 0, 0, TAU); g.fill();
  // two faces, one in the light and one out of it
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .7, y - h * .72); g.lineTo(x, y - h); g.lineTo(x, foot); g.closePath();
  g.fillStyle = lit ? `rgba(255,236,200,${(.5 + .2 * heat).toFixed(3)})` : 'rgba(168,214,246,.62)'; g.fill();
  g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w * .8, y - h * .6); g.lineTo(x, y - h); g.lineTo(x, foot); g.closePath();
  g.fillStyle = lit ? `rgba(255,214,140,${(.42 + .2 * heat).toFixed(3)})` : 'rgba(110,160,214,.6)'; g.fill();
  g.strokeStyle = `rgba(${ICE},.85)`; g.lineWidth = 1.4; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .7, y - h * .72); g.lineTo(x, y - h); g.lineTo(x + w * .8, y - h * .6); g.lineTo(x + w, y); g.lineTo(x, foot); g.closePath(); g.moveTo(x, y - h); g.lineTo(x, foot); g.stroke();
  g.lineJoin = 'miter';
  // and while it thaws, it drips
  if (lit) for (let d = 0; d < 3; d++) { const u = (t * (.7 + d * .23) + i * .37 + d * .31) % 1; g.fillStyle = `rgba(${ICE},${(.8 * (1 - u)).toFixed(3)})`; g.beginPath(); g.arc(x + (d - 1) * w * .8, y - h * .3 + u * h * .5, 1.8, 0, TAU); g.fill(); }
}

/* a pillar: the firefly in it is drawn by drawFly(), in the middle of the shard. Woken, it has its warmth round it, which is where the ship has to be:
   gold and turning while the ship is inside, pale and still while it is not. The arc round the shard is how far it has thawed */
export function drawPillars({ v, s, t, seen }) {
  (v.pillars || []).forEach((p, i) => {
    if (!seen(p.x, p.y, p.warmth + 24)) return;
    const big = p.great ? 1.5 : 1, inside = Math.hypot(s.x - p.x, s.y - p.y) < p.warmth;
    if (p.free) { ctx.strokeStyle = `rgba(${ICE},.22)`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 26 * big, 11 * big, 0, 0, TAU); ctx.stroke(); return; }   // meltwater, where it stood
    if (p.lit) {
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y, p.warmth, WARM, inside ? .16 : .07); glow(ctx, p.x, p.y, 70 * big, WARM, .5 + .2 * Math.sin(t * 5 + i)); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = inside ? `rgba(${WARM},.75)` : `rgba(${ICE},${(.4 + .25 * Math.sin(t * 6)).toFixed(3)})`; ctx.lineWidth = inside ? 2.5 : 2; ctx.setLineDash([12, 10]); ctx.lineDashOffset = inside ? -t * 26 : 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.warmth, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    if (p.great !== 2) {   // the last pillar is the Winter Mother, and she is drawn as herself
      ctx.globalAlpha = p.asleep ? .55 : 1; shard(ctx, p.x, p.y + 22 * big, big, p.heat, p.lit, t, i); ctx.globalAlpha = 1;
      if (p.great) { const b = p.lit ? 1 : p.asleep ? .35 : .6; ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - 4, 30, WARM, .55 * b); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(255,243,207,${b})`; ctx.beginPath(); ctx.arc(p.x, p.y - 4, 4.5, 0, TAU); ctx.fill(); }   // a keeper's light, in a great one
    }
    if (p.lit) {
      const rr = p.great === 2 ? 92 : 46 * big;
      ctx.strokeStyle = 'rgba(8,14,30,.55)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = inside ? '#fff3cf' : `rgb(${ICE})`; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(p.x, p.y, rr, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(p.heat, .004, 1)); ctx.stroke(); ctx.lineCap = 'butt';
    }
  });
}

/* what the Winter Mother leaves on the ice before a move lands. Each is its own shape, so no two moves warn alike:
   a line from her, as wide as she is, where she will glide; a small ring where a skater will come up; and a wide circle of rings where flurries will */
export function drawMarks({ v, t, seen }) {
  (v.marks || []).forEach(m => {
    const u = clamp(m.u, 0, 1);
    if (m.k === 'line') {
      const reach = Math.min(1, u * 2.4), ex = m.x + Math.cos(m.a) * m.len * reach, ey = m.y + Math.sin(m.a) * m.len * reach;
      ctx.lineCap = 'butt'; ctx.strokeStyle = `rgba(${ICE},${(.05 + .1 * u).toFixed(3)})`; ctx.lineWidth = 112; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = u > .7 ? `rgba(255,255,255,${(.65 + .35 * Math.sin(t * 40)).toFixed(3)})` : `rgba(${ICE},${(.45 + .4 * u).toFixed(3)})`; ctx.lineWidth = 2 + 2 * u; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 90;
      ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
    } else if (m.k === 'rise') {
      if (!seen(m.x, m.y, 40)) return;
      ctx.strokeStyle = `rgba(${ICE},${(.35 + .55 * u).toFixed(3)})`; ctx.lineWidth = 1.5 + 2 * u; ctx.beginPath(); ctx.arc(m.x, m.y, 32 - 14 * u, 0, TAU); ctx.stroke();
      for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + .5; ctx.beginPath(); ctx.moveTo(m.x + Math.cos(a) * 4, m.y + Math.sin(a) * 4); ctx.lineTo(m.x + Math.cos(a) * (8 + 12 * u), m.y + Math.sin(a) * (8 + 12 * u)); ctx.stroke(); }
    } else if (m.k === 'snow') {
      // the circle, or as much of it as lies in the hall, and a ring on it at each place a flurry will come up: ringPlaces() is where the rules put them
      const whole = !m.sw || m.sw > TAU * (FLURRIES - 1) / FLURRIES - .01;
      ctx.strokeStyle = `rgba(255,255,255,${(.25 + .35 * u).toFixed(3)})`; ctx.lineWidth = 2; ctx.setLineDash([5, 12]); ctx.lineDashOffset = t * 40; ctx.beginPath(); ctx.arc(m.x, m.y, m.len, whole ? 0 : m.a, whole ? TAU : m.a + m.sw); ctx.stroke(); ctx.setLineDash([]);
      for (const [x, y] of ringPlaces(m)) { ctx.strokeStyle = `rgba(255,255,255,${(.4 + .6 * u).toFixed(3)})`; ctx.lineWidth = 2 + 2 * u; ctx.beginPath(); ctx.arc(x, y, 26 - 12 * u, 0, TAU); ctx.stroke(); }
    }
  });
}

// a flurry: a burr of ice that spins as it comes, with the Dark's pale eyes in the middle of it
export function drawFlurry(g, e, t) {
  g.save(); g.translate(e.x, e.y); g.rotate(t * 5 + e.id); g.strokeStyle = 'rgba(232,244,255,.9)'; g.lineWidth = 1.6; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6, c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(c * 3, s * 3); g.lineTo(c * 12, s * 12); g.moveTo(c * 8 - s * 3, s * 8 + c * 3); g.lineTo(c * 8, s * 8); g.lineTo(c * 8 + s * 3, s * 8 - c * 3); g.stroke(); }
  g.lineCap = 'butt'; g.restore();
  g.fillStyle = '#120722'; g.strokeStyle = 'rgba(196,150,255,.75)'; g.lineWidth = 1.2; g.beginPath(); g.arc(e.x, e.y, 4.5, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#efe6ff'; g.beginPath(); g.arc(e.x - 1.8, e.y - .5, 1, 0, TAU); g.arc(e.x + 1.8, e.y - .5, 1, 0, TAU); g.fill();
}

/* The Winter Mother: a great shadow bird that kept the Mere's lamp, mantled in her own wings and rimed white all over, with a crown of icicles
   and a yoke of three arms of ice. A cold lamp hangs from each arm until it is shot off, and then the arm is bare.
   Rimed, her edge is white and frost glints on her. Reeling, the rime is off her: her edge is the Dark's violet, her eyes are shut, and her breast is cracked and warm.
   Marking a line she mantles; gliding she sweeps her wings back and scores the ice behind her; drawing breath for shards her beak opens on a cold light.
   At the last she is in the ice herself, wings folded, and the ice goes clear and gold from the inside as it thaws. */
const JOBS = BOSS_DEF.winter.limbs.jobs, NIGHT = '#141a33', LAMP_HUE = { call: '150,200,255', shard: '206,196,255', snow: '236,248,255' };
const bearing = job => Math.PI / 2 + Math.max(0, JOBS.indexOf(job)) * TAU / JOBS.length;

export function drawWinterMother(g, e, t, { r }) {
  const x = e.x, y = e.y, kept = e.mode === 'hide', reel = !kept && (e.crack > 0 || e.mode === 'reel'), glide = e.mode === 'glide', mark = e.mode === 'mark', tele = e.tele || 0;
  const thawed = kept ? clamp(1 - (e.hpf ?? 1) / BOSS_DEF.winter.floor, 0, 1) : 0, breath = Math.sin(t * 1.6 + e.id);
  const spread = kept ? .6 : glide ? 1.22 : mark ? .82 : reel ? 1.08 + .04 * Math.sin(t * 19) : 1 + .035 * breath;
  const rim = reel ? 'rgba(196,150,255,.85)' : `rgba(${ICE},.92)`, hx = x, hy = y - r * .55;
  g.save(); if (e.lurk) g.globalAlpha *= .6;
  // gliding, she scores the ice: two scratches behind her wingtips
  if (glide && (e.vx || e.vy)) {
    const a = Math.atan2(e.vy, e.vx), c = Math.cos(a), s = Math.sin(a);
    g.strokeStyle = `rgba(${ICE},.5)`; g.lineWidth = 2.5; g.lineCap = 'round';
    for (const w of [-1, 1]) { g.beginPath(); g.moveTo(x - s * w * r * .9, y + c * w * r * .9); g.lineTo(x - s * w * r * .9 - c * 170, y + c * w * r * .9 - s * 170); g.stroke(); }
    g.lineCap = 'butt';
  }
  // her wings, worn as a mantle
  g.lineWidth = 2.2; g.lineJoin = 'round';
  for (const w of [-1, 1]) {
    g.beginPath(); g.moveTo(x, y - r * .5);
    g.quadraticCurveTo(x + w * r * 1.15 * spread, y - r * 1.0, x + w * r * 1.45 * spread, y - r * .05);
    g.quadraticCurveTo(x + w * r * 1.1 * spread, y + r * .3, x + w * r * .78 * spread, y + r * .95);
    g.quadraticCurveTo(x + w * r * .3, y + r * .7, x, y + r * .45); g.closePath();
    g.fillStyle = NIGHT; g.fill(); g.strokeStyle = rim; g.stroke();
    g.strokeStyle = `rgba(${ICE},.22)`; g.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + w * r * .18, y - r * .3); g.quadraticCurveTo(x + w * r * (.7 + .18 * k) * spread, y - r * (.45 - .3 * k), x + w * r * (1.2 - .2 * k) * spread, y + r * (.05 + .34 * k)); g.stroke(); }
    g.lineWidth = 2.2;
  }
  // her body, and her breast: the one warm place in her, which shows when the rime is off
  g.fillStyle = '#1b1440'; g.strokeStyle = rim; g.beginPath(); g.ellipse(x, y + r * .1, r * .36, r * .62, 0, 0, TAU); g.fill(); g.stroke();
  if (reel) {
    g.globalCompositeOperation = 'lighter'; glow(g, x, y + r * .05, r * .95, WARM, .5 + .2 * Math.sin(t * 9)); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,243,207,.9)'; g.lineWidth = 1.6;
    for (let k = 0; k < 5; k++) { const a = hash(e.id, k) * TAU, l = r * (.2 + .22 * hash(e.id, k + 9)); g.beginPath(); g.moveTo(x, y + r * .05); g.lineTo(x + Math.cos(a) * l * .5 + Math.sin(a) * 4, y + r * .05 + Math.sin(a) * l * .5); g.lineTo(x + Math.cos(a) * l, y + r * .05 + Math.sin(a) * l); g.stroke(); }
  } else if (!kept) {
    // frost glints on her while she is rimed
    g.fillStyle = '#ffffff';
    for (let k = 0; k < 7; k++) { const tw = Math.sin(t * 2.3 + k * 1.9 + e.id); if (tw < .35) continue; const gx = x + (hash(e.id, 20 + k) - .5) * r * 2.1, gy = y + (hash(e.id, 40 + k) - .5) * r * 1.5, q = 1.2 + 2.2 * (tw - .35); g.globalAlpha *= .85; g.beginPath(); g.moveTo(gx - q * 2, gy); g.lineTo(gx, gy - q * .5); g.lineTo(gx + q * 2, gy); g.lineTo(gx, gy + q * .5); g.closePath(); g.moveTo(gx, gy - q * 2); g.lineTo(gx + q * .5, gy); g.lineTo(gx, gy + q * 2); g.lineTo(gx - q * .5, gy); g.closePath(); g.fill(); g.globalAlpha /= .85; }
  }
  // the yoke: three arms of ice, and a hook at the end of each
  g.lineCap = 'round';
  for (const job of JOBS) {
    const a = bearing(job), c = Math.cos(a), s = Math.sin(a);
    g.strokeStyle = NIGHT; g.lineWidth = 8; g.beginPath(); g.moveTo(x + c * r * .3, y + s * r * .3); g.lineTo(x + c * r * .96, y + s * r * .96); g.stroke();
    g.strokeStyle = `rgba(${ICE},.8)`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + c * r * .3, y + s * r * .3); g.lineTo(x + c * r * .96, y + s * r * .96); g.stroke();
    g.beginPath(); g.arc(x + c * r * .96 - s * 4, y + s * r * .96 + c * 4, 4, a - Math.PI / 2, a + Math.PI / 2); g.stroke();
  }
  g.lineCap = 'butt';
  // her head: the crown, the eyes, the beak
  g.fillStyle = NIGHT; g.strokeStyle = rim; g.lineWidth = 2.2; g.beginPath(); g.arc(hx, hy, r * .3, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = `rgba(${ICE},${reel ? .45 : .9})`;
  for (let k = -2; k <= 2; k++) { const bx = hx + k * r * .12, by = hy - r * .27 + Math.abs(k) * r * .035, tall = r * (.42 - .09 * Math.abs(k)); g.beginPath(); g.moveTo(bx - r * .05, by); g.lineTo(bx + (reel ? k * 2.5 : 0), by - tall); g.lineTo(bx + r * .05, by); g.closePath(); g.fill(); }
  if (reel || kept) { g.strokeStyle = '#efe6ff'; g.lineWidth = 1.8; for (const w of [-1, 1]) { g.beginPath(); g.arc(hx + w * r * .12, hy - r * .04, r * .06, .15 * Math.PI, .85 * Math.PI); g.stroke(); } }   // eyes shut
  else { const big = mark || glide ? 1.35 : 1; g.fillStyle = mark || glide ? '#ffffff' : '#efe6ff'; for (const w of [-1, 1]) { g.beginPath(); g.arc(hx + w * r * .12, hy - r * .02, r * .055 * big, 0, TAU); g.fill(); } }
  g.fillStyle = `rgba(${ICE},.85)`; g.beginPath(); g.moveTo(hx - r * .07, hy + r * .1); g.lineTo(hx, hy + r * (.3 + .1 * tele)); g.lineTo(hx + r * .07, hy + r * .1); g.closePath(); g.fill();
  if (tele > 0) { g.globalCompositeOperation = 'lighter'; glow(g, hx, hy + r * .3, r * (.25 + .7 * tele), LAMP_HUE.shard, .35 + .6 * tele); g.globalCompositeOperation = 'source-over'; }
  // at the last: the ice she has made of herself, going clear and gold from the inside
  if (kept) {
    g.globalCompositeOperation = 'lighter'; glow(g, x, y, r * (1 + 1.1 * thawed), WARM, .12 + .5 * thawed); g.globalCompositeOperation = 'source-over';
    const face = () => { g.beginPath(); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + k * TAU / 7, q = r * (1.28 + .22 * hash(e.id, 60 + k)) * (1 - .12 * thawed); if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.08); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 1.08); } g.closePath(); };
    face(); g.fillStyle = `rgba(168,214,246,${(.5 - .34 * thawed).toFixed(3)})`; g.fill(); g.strokeStyle = `rgba(${ICE},${(.95 - .4 * thawed).toFixed(3)})`; g.lineWidth = 2.4; g.stroke();
    g.strokeStyle = `rgba(${ICE},.4)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y - r * 1.4); g.lineTo(x - r * .2, y + r * 1.2); g.moveTo(x, y - r * 1.4); g.lineTo(x + r * .55, y + r * 1.05); g.stroke();
    g.strokeStyle = 'rgba(255,236,190,.9)'; g.lineWidth = 1.8;
    for (let k = 0; k < Math.floor(thawed * 9); k++) { const a = hash(e.id, 70 + k) * TAU, l = r * (.5 + .7 * hash(e.id, 90 + k)); g.beginPath(); g.moveTo(x + Math.cos(a) * r * .2, y + Math.sin(a) * r * .2); g.lineTo(x + Math.cos(a + .25) * l * .6, y + Math.sin(a + .25) * l * .6); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }
  g.lineJoin = 'miter'; g.restore();
}

/* one of her cold lamps, hung from its arm of the yoke. Rimed it is a six-sided lantern sealed with frost, with a small cold flame in the colour of its job;
   it flares, and rings go out of it, while it is doing that job. Soft it is another thing altogether: the frost is off it, the light in it is a firefly's gold,
   it drips, and the turning ring of every weak point in the game is round it. */
export function drawColdLamp(g, e, t, { r }) {
  const a = bearing(e.job), c = Math.cos(a), s = Math.sin(a), soft = e.mode === 'soft', m = clamp(e.mouth || 0, 0, 1), hue = soft ? WARM : LAMP_HUE[e.job] || ICE;
  const sway = Math.sin(t * 2.2 + e.id) * 2.5, x = e.x - s * sway, y = e.y + c * sway, q = r * .82;
  g.save(); if (e.lurk) g.globalAlpha *= .55;
  g.strokeStyle = `rgba(${ICE},.75)`; g.lineWidth = 2; g.beginPath(); g.moveTo(e.x - c * (r + 5), e.y - s * (r + 5)); g.lineTo(x - c * q, y - s * q); g.stroke();   // the chain
  g.globalCompositeOperation = 'lighter'; glow(g, x, y, r * (soft ? 3.2 : 1.8 + 1.8 * m), hue, soft ? .5 + .15 * Math.sin(t * 7) : .22 + .5 * m); g.globalCompositeOperation = 'source-over';
  const corner = k => [x + Math.cos(Math.PI / 6 + k * TAU / 6) * q, y + Math.sin(Math.PI / 6 + k * TAU / 6) * q];
  g.beginPath(); for (let k = 0; k < 6; k++) { const [px, py] = corner(k); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath();
  g.fillStyle = soft ? 'rgba(74,46,18,.92)' : 'rgba(16,24,48,.94)'; g.fill(); g.strokeStyle = soft ? `rgba(${WARM},.95)` : `rgba(${ICE},.92)`; g.lineWidth = soft ? 2 : 3.2; g.lineJoin = 'round'; g.stroke(); g.lineJoin = 'miter';
  if (!soft) { g.strokeStyle = `rgba(${ICE},.45)`; g.lineWidth = 1.2; g.beginPath(); for (let k = 0; k < 3; k++) { const [px, py] = corner(k), [ox, oy] = corner(k + 3); g.moveTo(px, py); g.lineTo(ox, oy); } g.stroke(); }   // sealed with frost
  const flick = 1 + .12 * Math.sin(t * 11 + e.id);
  g.fillStyle = `rgba(${hue},${(soft ? .95 : .6 + .4 * m).toFixed(3)})`; g.beginPath(); g.ellipse(x, y + 1, r * .2 * (1 + .7 * m) * flick, r * .34 * (1 + .5 * m) * flick, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x, y + 2, r * .09, 0, TAU); g.fill();
  if (soft) {
    const rr = r + 9 + 2 * Math.sin(t * 8); g.strokeStyle = `rgba(255,154,192,${(.6 + .3 * Math.sin(t * 8)).toFixed(3)})`; g.lineWidth = 2.5; g.setLineDash([9, 7]); g.lineDashOffset = -t * 50; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.stroke(); g.setLineDash([]);
    for (let d = 0; d < 3; d++) { const u = (t * (.9 + d * .21) + d * .37 + e.id * .13) % 1; g.fillStyle = `rgba(${ICE},${(.85 * (1 - u)).toFixed(3)})`; g.beginPath(); g.arc(x + (d - 1) * r * .45, y + q + u * 16, 1.8, 0, TAU); g.fill(); }
  } else if (m > .2) {
    g.lineWidth = 2; for (let k = 0; k < 2; k++) { const u = (t * 1.6 + k / 2) % 1; g.strokeStyle = `rgba(${hue},${((1 - u) * m).toFixed(3)})`; g.beginPath(); g.arc(x, y, r * (1 + u * 1.7), 0, TAU); g.stroke(); }
  }
  g.restore();
}

// the spring: lights rise out of the ice all round, and a small white bird keeps to the lantern
export function drawSpring({ v, s, t }) {
  if (!v.spring) return;
  const on = clamp(v.spring / 2.5, 0, 1);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const u = (t * (.06 + .05 * hash(i, 3)) + hash(i, 4)) % 1, x = s.x + (hash(i, 1) - .5) * 1500 + Math.sin(t * .8 + i) * 14, y = s.y + (hash(i, 2) - .5) * 1100 - u * 260;
    glow(ctx, x, y, 9 + 6 * hash(i, 5), WARM, on * .8 * Math.sin(u * Math.PI));
  }
  ctx.globalCompositeOperation = 'source-over';
  // the bird: who the Winter Mother was. She comes up out of the meltwater and keeps to the lantern, round and round it
  const come = clamp((v.spring - 1.2) / 2, 0, 1); if (come <= 0) return;
  const a = t * 1.25, bx = s.x + Math.cos(a) * 66, by = s.y + Math.sin(a * 1.31) * 44 - 8, beat = Math.sin(t * 15), tip = -2 - 11 * beat, face = Math.sin(a) < 0 ? 1 : -1;
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by, 26, '255,250,235', .35 * come); ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.translate(bx, by); ctx.scale(face, 1); ctx.globalAlpha = come; ctx.fillStyle = '#fbfdff'; ctx.strokeStyle = 'rgba(150,180,214,.85)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-13, -3); ctx.lineTo(-12, 1.5); ctx.lineTo(-6, 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();   // tail
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 4.4, -.12, 0, TAU); ctx.fill(); ctx.stroke();   // body
  ctx.beginPath(); ctx.arc(6, -3, 3.2, 0, TAU); ctx.fill(); ctx.stroke();   // head
  ctx.beginPath(); ctx.moveTo(3, -1); ctx.quadraticCurveTo(0, tip * .6, -5, tip); ctx.quadraticCurveTo(-4, tip * .3, -3, 0); ctx.closePath(); ctx.fill(); ctx.stroke();   // wing
  ctx.fillStyle = '#e0a94a'; ctx.beginPath(); ctx.moveTo(8.8, -3.6); ctx.lineTo(12.6, -2.7); ctx.lineTo(8.8, -1.8); ctx.closePath(); ctx.fill();   // beak
  ctx.fillStyle = '#101a26'; ctx.beginPath(); ctx.arc(6.9, -3.6, .8, 0, TAU); ctx.fill();   // eye
  ctx.restore();
}
