/* What floats in the sea: fireflies, moss, cages, doors, beacons, lighthouses, crystals, slime, webs, and the dark itself. */
import { TAU, clamp, dist, hash, lerp, lerpAngle } from '../../engine/math.js';
import { DARK_RES, ctx, dark, dctx, glow, particles, quality, rings } from '../../engine/screen.js';
import { lightOf } from '../content/gems.js';
import { kindOf } from '../content/shadows.js';
import { CELL, FIREFLY, FREED_R } from '../content/tuning.js';
import { los, solidAt } from '../rules/sea.js';
import { eyeTurn } from '../rules/siren-mother.js';
import { blobPath, drawGem } from './brushes.js';

/* the fireflies: little beetles with a lit tail and a blur of wings. One that is waiting hovers about its spot in a lazy figure of eight with quick
   darts in it, and leans toward the lantern and flashes faster when the ship comes near; one aboard faces the way it flies and draws a thread of
   light behind it; a stolen one flashes in a panic and a caged one beats about its cage. Where each was last frame is kept here, for facing and trail */
export const flies = [];

export function drawFly(g, f, i, t, dt, v) {
  const p = i * 2.399, heart = !!(v.lv.fireflies[i] && v.lv.fireflies[i].heart), aboard = f.status === FIREFLY.ABOARD;
  let x = f.x, y = f.y, near = 0;
  if (f.status === FIREFLY.LOOSE) {
    const dx = v.ship.x - f.x, dy = v.ship.y - f.y, d = Math.hypot(dx, dy) || 1, dart = Math.pow(Math.max(0, Math.sin(t * .7 + p * 3)), 8);
    near = clamp(1 - (d - 110) / 200, 0, 1);
    x += Math.sin(t * .9 + p) * 11 + Math.sin(t * 2.7 + p * 2) * 4 + Math.cos(t * 6 + p) * 8 * dart + dx / d * 13 * near;
    y += Math.sin(t * 1.8 + p * 2) * 6 + Math.cos(t * 2.1 + p) * 3 + Math.sin(t * 6 + p) * 8 * dart + dy / d * 13 * near;
  } else if (f.status === FIREFLY.CAGED) { x += Math.cos(t * 5 + p) * 5; y += Math.sin(t * 6.5 + p) * 4; }
  let fx = flies[i];
  if (!fx || Math.hypot(x - fx.x, y - fx.y) > 240) fx = flies[i] = { x, y, a: -Math.PI / 2, sp: 0, tt: 0, tr: [x, y, x, y, x, y] };
  const step = Math.max(dt, .004), vx = (x - fx.x) / step, vy = (y - fx.y) / step, sp = Math.hypot(vx, vy);
  fx.sp = lerp(fx.sp, sp, Math.min(1, dt * 8));
  if (sp > 5) fx.a = lerpAngle(fx.a, Math.atan2(vy, vx), Math.min(1, dt * (aboard ? 12 : 7)));
  fx.tt += dt; if (fx.tt > .04) { fx.tt = 0; fx.tr.unshift(fx.x, fx.y); fx.tr.length = 6; }
  fx.x = x; fx.y = y;
  // the flash: a slow swell and a quick fade, each to its own beat; never quite out, so one can always be found
  const fl = Math.pow(.5 + .5 * Math.sin(t * (f.status === FIREFLY.STOLEN ? 11 : f.status === FIREFLY.CAGED ? 2.4 : 1.7 + near * 2.2) + p * 1.9), 3);
  const b = (f.status === FIREFLY.CAGED ? .55 : 1) * (heart ? .78 + .22 * fl : .5 + .5 * fl), big = aboard ? 1.1 : heart ? 2.1 : 1.7, rgb = heart ? '255,226,150' : '216,255,122';
  const ca = Math.cos(fx.a), sa = Math.sin(fx.a), tx = x - ca * 2.6 * big, ty = y - sa * 2.6 * big;
  g.globalCompositeOperation = 'lighter';
  if (fx.sp > 45 && quality.level < 2) {   // a thread of light behind one that is moving
    g.lineCap = 'round'; let px = tx, py = ty;
    for (let k = 0; k < 3; k++) { g.strokeStyle = `rgba(${rgb},${(.34 - k * .1) * b})`; g.lineWidth = (3.2 - k * .9) * big; g.beginPath(); g.moveTo(px, py); px = fx.tr[k * 2]; py = fx.tr[k * 2 + 1]; g.lineTo(px, py); g.stroke(); }
    g.lineCap = 'butt';
  }
  glow(g, tx, ty, (aboard ? 11 : 13) * big + 10 * fl, rgb, (aboard ? .5 : .6) * b);
  g.globalCompositeOperation = 'source-over';
  g.save(); g.translate(x, y); g.rotate(fx.a); g.scale(big, big);
  // wings: two pale blades, beating too fast to follow
  const beat = Math.sin(t * 47 + p * 5);
  g.fillStyle = `rgba(214,240,255,${.2 + .16 * Math.abs(beat)})`;
  for (let sgn = -1; sgn <= 1; sgn += 2) { const wa = sgn * (1.85 + .5 * beat); g.beginPath(); g.ellipse(.8 + Math.cos(wa) * 4.6, Math.sin(wa) * 4.6, 4.9, 1.8, wa, 0, TAU); g.fill(); }
  // the beetle: head and wing case, dark with a warm rim so it reads against its own light
  g.fillStyle = '#2b2314'; g.strokeStyle = 'rgba(255,214,150,.55)'; g.lineWidth = .7;
  g.beginPath(); g.ellipse(1.9, 0, 2.7, 2.1, 0, 0, TAU); g.fill(); g.stroke();
  g.beginPath(); g.arc(4.7, 0, 1.3, 0, TAU); g.fill(); g.stroke();
  // the tail: the lantern itself
  g.fillStyle = heart ? `rgba(255,240,196,${.6 + .4 * b})` : `rgba(240,255,184,${.6 + .4 * b})`;
  g.beginPath(); g.ellipse(-2.7, 0, 3.7, 2.5, 0, 0, TAU); g.fill();
  g.fillStyle = `rgba(255,255,255,${.25 + .75 * fl})`; g.beginPath(); g.arc(-3.1, 0, .9 + .8 * fl, 0, TAU); g.fill();
  g.restore();
}

export function drawCurrents({ lv, t, c0, c1, r0, r1 }) {
  // every arrow on the screen in one path: in a sea that is all stream there are hundreds of them
  const ph = (t * 1.1) % 1; ctx.strokeStyle = 'rgba(159,243,236,0.22)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
  lv.curCells.forEach(cc => {
    if (cc.r < r0 || cc.r > r1 || cc.c < c0 || cc.c > c1) return;
    const x = cc.c * CELL, y = cc.r * CELL, [dx, dy] = cc.d, px = -dy, py = dx;
    for (let i = 0; i < 3; i++) {
      const u = ((i / 3 + ph) % 1), cx = x + CELL / 2 + dx * (u - .5) * CELL, cy = y + CELL / 2 + dy * (u - .5) * CELL;
      ctx.moveTo(cx - dx * 7 + px * 12, cy - dy * 7 + py * 12); ctx.lineTo(cx + dx * 5, cy + dy * 5); ctx.lineTo(cx - dx * 7 - px * 12, cy - dy * 7 - py * 12);
    }
  });
  ctx.stroke();
}

// the eye of Undertow, once the Siren Mother has set it turning: the same arrows as a current, going round her. Faint and slow while it only stirs.
// None in rock, and none where she cannot see: behind a pillar the water is still
export function drawTurningEye({ v, t, seen }) {
  const turn = eyeTurn(v.enemies); if (!turn || !v.arena) return;
  const m = v.enemies.find(e => e.type === 'boss'), speed = kindOf(m).turns * turn, A = v.arena;
  ctx.strokeStyle = `rgba(159,243,236,${(.1 + .14 * turn).toFixed(3)})`; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath();
  for (let R = 150; R < A.r * 2; R += 96) {
    const n = Math.floor(TAU * R / 110);
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU + t * speed / R, x = m.x + Math.cos(a) * R, y = m.y + Math.sin(a) * R, dx = -Math.sin(a), dy = Math.cos(a), px = -dy, py = dx;
      if (!seen(x, y, 20) || dist(x, y, A.x, A.y) > A.r - 10 || solidAt(v, x, y) || !los(v, m.x, m.y, x, y)) continue;
      ctx.moveTo(x - dx * 7 + px * 12, y - dy * 7 + py * 12); ctx.lineTo(x + dx * 5, y + dy * 5); ctx.lineTo(x - dx * 7 - px * 12, y - dy * 7 - py * 12);
    }
  }
  ctx.stroke(); ctx.lineCap = 'butt';
}

export function drawMoss({ v, lv, t, seen }) {
  // glow moss
  lv.moss.forEach((m, i) => {
    if (!seen(m.x, m.y, 80)) return;
    const ready = v.moss && v.moss[i], b = ready ? 1 : .25, pulse = 1 + Math.sin(t * 2 + i) * .08;
    if (ready) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y, 60 * pulse, '216,255,122', .45); ctx.globalCompositeOperation = 'source-over'; }
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + i, rr = 10 + (k % 2) * 6; ctx.fillStyle = `rgba(${ready ? '190,255,140' : '70,90,70'},${.9 * b + .1})`; ctx.beginPath(); ctx.arc(m.x + Math.cos(a) * rr, m.y + Math.sin(a) * rr * .6 + 6, 6 + (k % 2) * 2, 0, TAU); ctx.fill(); }
  });
}

// the lights the crew has let out of the Big Dark's cages: each burns where its cage stood and lights its room. Under a pall it is a coal, with smoke shut over it
export function drawFreedLights({ v, t, seen }) {
  (v.freed || []).forEach((f, i) => {
    if (!seen(f.x, f.y, FREED_R)) return;
    const out = f.out > 0, torn = !out && f.torn > 0, beat = torn ? .35 + .65 * Math.abs(Math.sin(t * 23 + i)) : .85 + .15 * Math.sin(t * 5 + i * 2);   // torn: the Big Dark is breathing on it
    ctx.globalCompositeOperation = 'lighter';
    if (out) glow(ctx, f.x, f.y, 46, '255,150,80', .35 * beat);
    else { glow(ctx, f.x, f.y, FREED_R, '255,210,140', .2 * beat); glow(ctx, f.x, f.y, 90, '255,236,190', .8 * beat); }
    ctx.globalCompositeOperation = 'source-over';
    // the edge of its light: what is inside this is safe from spit, and bare
    ctx.strokeStyle = out ? 'rgba(120,60,200,.45)' : torn ? `rgba(170,110,255,${.3 + .5 * beat})` : 'rgba(255,224,170,.4)'; ctx.lineWidth = torn ? 3 : 2; ctx.setLineDash([3, 13]); ctx.lineDashOffset = (out ? 1 : -1) * t * (torn ? 90 : 14); ctx.beginPath(); ctx.arc(f.x, f.y, FREED_R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (out) { ctx.fillStyle = 'rgba(5,2,12,.7)'; blobPath(ctx, f.x, f.y, 40, t * .8, i + 5, 7); ctx.fill(); ctx.fillStyle = '#ff9a50'; ctx.beginPath(); ctx.arc(f.x, f.y, 4, 0, TAU); ctx.fill(); return; }
    ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.moveTo(f.x, f.y - 20 * beat); ctx.quadraticCurveTo(f.x + 13, f.y, f.x, f.y + 13); ctx.quadraticCurveTo(f.x - 13, f.y, f.x, f.y - 20 * beat); ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,190,.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + t * .3; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * 30, f.y + Math.sin(a) * 30); ctx.lineTo(f.x + Math.cos(a) * (42 + 6 * Math.sin(t * 4 + k)), f.y + Math.sin(a) * (42 + 6 * Math.sin(t * 4 + k))); ctx.stroke(); }
    ctx.lineCap = 'butt';
  });
}

export function drawCages({ v, lv, seen }) {
  // cages
  lv.cages.forEach((cg, i) => {
    const c = v.cages && v.cages[i]; if (!c || !seen(cg.x, cg.y, 60)) return;
    const open = c.open, R = 24;
    ctx.strokeStyle = open ? 'rgba(214,220,234,0.25)' : 'rgba(214,220,234,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cg.x, cg.y - R, R, Math.PI, TAU); ctx.stroke();
    for (let k = -2; k <= 2; k++) { const x = cg.x + k * R / 2.2; if (open && (k === 0 || k === 1)) continue; ctx.beginPath(); ctx.moveTo(x, cg.y - R + (k === 0 ? 0 : 3)); ctx.lineTo(x, cg.y + R * .9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cg.x - R, cg.y + R * .9); ctx.lineTo(cg.x + R, cg.y + R * .9); ctx.stroke();
    if (!open && c.hpf < 1) { ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1; for (let k = 0; k < Math.round((1 - c.hpf) * 4); k++) { ctx.beginPath(); ctx.moveTo(cg.x - 10 + k * 7, cg.y - 5); ctx.lineTo(cg.x - 4 + k * 7, cg.y + 6); ctx.stroke(); } }
  });
}

export function drawDoors({ v, lv, t, c0, c1, r0, r1, rock }) {
  // doors
  lv.doors.forEach(d => {
    if (d.r < r0 || d.r > r1 || d.c < c0 || d.c > c1) return;
    const x = d.c * CELL, y = d.r * CELL, open = v.doorOpen[d.g];
    const horiz = rock(d.c - 1, d.r) || rock(d.c + 1, d.r);  // bar runs along the wall gap
    if (open) { ctx.strokeStyle = 'rgba(196,150,255,0.18)'; ctx.setLineDash([4, 10]); ctx.lineWidth = 2; ctx.beginPath(); if (horiz) { ctx.moveTo(x + CELL / 2, y); ctx.lineTo(x + CELL / 2, y + CELL); } else { ctx.moveTo(x, y + CELL / 2); ctx.lineTo(x + CELL, y + CELL / 2); } ctx.stroke(); ctx.setLineDash([]); return; }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + CELL / 2, y + CELL / 2, CELL * .9, '140,80,255', .35); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = `rgba(196,150,255,${.55 + .25 * Math.sin(t * 4 + d.r)})`; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const o = (i + .5) * CELL / 3; ctx.beginPath(); if (horiz) { ctx.moveTo(x + o, y + 4); ctx.lineTo(x + o, y + CELL - 4); } else { ctx.moveTo(x + 4, y + o); ctx.lineTo(x + CELL - 4, y + o); } ctx.stroke(); }
  });
}

export function drawBeacons({ v, lv, t, seen }) {
  // beacons
  lv.beacons.forEach((b, i) => {
    if (b.lighthouse || !seen(b.x, b.y, 110)) return;   // a lighthouse has its own look: drawLighthouses
    const ch = v.beacon[i], lit = b.timed ? ch >= .6 : ch >= 1, pulse = 1 + Math.sin(t * 3 + i) * .06;
    const litRgb = b.timed ? '159,243,236' : '255,210,122';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, (lit ? 90 : 40 + ch * 40) * pulse, lit ? litRgb : '138,108,255', lit ? .55 : .35); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = lit ? (b.timed ? '#dafffb' : '#fff0c8') : '#2f2a5e'; ctx.strokeStyle = lit ? (b.timed ? '#9ff3ec' : '#ffd27a') : '#8a6cff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x, b.y - 24 * pulse); ctx.lineTo(b.x + 13, b.y); ctx.lineTo(b.x, b.y + 24 * pulse); ctx.lineTo(b.x - 13, b.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, 34, 0, TAU); ctx.stroke();
    if (!lit || b.timed) { ctx.strokeStyle = b.timed && lit ? '#9ff3ec' : '#c9b8ff'; ctx.beginPath(); ctx.arc(b.x, b.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * ch); ctx.stroke(); }
    if (b.timed) { ctx.strokeStyle = 'rgba(159,243,236,0.5)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.arc(b.x, b.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * .6); ctx.stroke(); ctx.setLineDash([]); }
  });
}

// how a lighthouse stands, for a view of the sea: 0 dark, 1 burning, 2 under a pall. k: its place among the beacons
const lighthouseIs = (v, k) => !(v.beacon[k] >= 1) ? 0 : v.lighthouses && v.lighthouses[k] && v.lighthouses[k].out > 0 ? 2 : 1;

/* The lighthouses of the Night Sea. Dark, each is a cold lamp on a stone foot, with a ring that fills as it is shot. Lit, it burns as a freed light does,
   with the same dotted edge to its light, and throws a beam over the water to each of the two lighthouses it shows. One within the Big Dark's breath
   never burns still; while it gutters its flame is torn at and the edge of its light turns violet; under a pall it is a coal with smoke shut over it */
export function drawLighthouses({ v, lv, t, seen }) {
  lv.beacons.forEach((b, i) => {
    if (!b.lighthouse) return;
    const is = lighthouseIs(v, i), burning = is === 1, out = is === 2, torn = burning && !!v.lighthouses && !!v.lighthouses[i] && v.lighthouses[i].breath > 0;
    // its beams come first: a beam is followed across water from which the lamp itself cannot be seen
    if (burning) for (const j of b.shows || []) {
      const o = lv.beacons[j], both = !!o && lighthouseIs(v, j) === 1; if (!o || (both && j < i && (o.shows || []).includes(i))) continue;   // between two that burn and show each other, one steady beam, not two
      const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; if (d < 140 || !seen((b.x + o.x) / 2, (b.y + o.y) / 2, d / 2)) continue;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,214,150,.05)'; ctx.lineWidth = 60; ctx.beginPath(); ctx.moveTo(b.x + ux * 60, b.y + uy * 60); ctx.lineTo(o.x - ux * 60, o.y - uy * 60); ctx.stroke();
      ctx.strokeStyle = both ? 'rgba(255,226,170,.16)' : 'rgba(255,226,170,.3)'; ctx.lineWidth = 3;
      if (!both) { ctx.setLineDash([22, 34]); ctx.lineDashOffset = -t * 60; }   // towards one that is dark, the beam runs
      ctx.beginPath(); ctx.moveTo(b.x + ux * 60, b.y + uy * 60); ctx.lineTo(o.x - ux * 60, o.y - uy * 60); ctx.stroke();
      ctx.setLineDash([]); ctx.lineCap = 'butt'; ctx.globalCompositeOperation = 'source-over';
    }
    if (!seen(b.x, b.y, FREED_R)) return;
    const ch = v.beacon[i], fy = b.y - 6, beat = torn ? .35 + .65 * Math.abs(Math.sin(t * 23 + i)) : b.gutters ? .7 + .3 * Math.sin(t * 9 + i) : .85 + .15 * Math.sin(t * 5 + i * 2);
    ctx.globalCompositeOperation = 'lighter';
    if (burning) { glow(ctx, b.x, fy, FREED_R, '255,210,140', .18 * beat); glow(ctx, b.x, fy, 90, '255,236,190', .75 * beat); }
    else if (out) glow(ctx, b.x, fy, 46, '255,150,80', .35 * beat);
    else glow(ctx, b.x, fy, 40 + ch * 40, '138,108,255', .35);
    ctx.globalCompositeOperation = 'source-over';
    // the edge of its light: what is inside this is safe from spit, and bare
    if (burning || out) { ctx.strokeStyle = out ? 'rgba(120,60,200,.45)' : torn ? `rgba(170,110,255,${.3 + .5 * beat})` : 'rgba(255,224,170,.4)'; ctx.lineWidth = torn ? 3 : 2; ctx.setLineDash([3, 13]); ctx.lineDashOffset = (out ? 1 : -1) * t * (torn ? 90 : 14); ctx.beginPath(); ctx.arc(b.x, b.y, FREED_R, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    // the lamp: a stone foot, a glass, a cap
    ctx.fillStyle = '#2b2644'; ctx.strokeStyle = burning ? '#ffd27a' : out ? '#7a4bd0' : '#8a6cff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x - 16, b.y + 28); ctx.lineTo(b.x - 9, b.y + 6); ctx.lineTo(b.x + 9, b.y + 6); ctx.lineTo(b.x + 16, b.y + 28); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x - 15, b.y - 18); ctx.lineTo(b.x, b.y - 32); ctx.lineTo(b.x + 15, b.y - 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = burning ? '#fff0c8' : out ? '#2a1830' : '#2f2a5e'; ctx.beginPath(); ctx.rect(b.x - 11, b.y - 18, 22, 24); ctx.fill(); ctx.stroke();
    if (burning) { ctx.fillStyle = '#ffb43c'; ctx.beginPath(); ctx.moveTo(b.x, fy - 10 * beat); ctx.quadraticCurveTo(b.x + 7, fy + 2, b.x, fy + 8); ctx.quadraticCurveTo(b.x - 7, fy + 2, b.x, fy - 10 * beat); ctx.fill(); }
    if (out) { ctx.fillStyle = 'rgba(5,2,12,.7)'; blobPath(ctx, b.x, fy, 40, t * .8, i + 5, 7); ctx.fill(); ctx.fillStyle = '#ff9a50'; ctx.beginPath(); ctx.arc(b.x, fy, 4, 0, TAU); ctx.fill(); }
    if (torn) for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + t * 1.1, rr = 64 - 22 * ((t * .8 + k * .2) % 1); ctx.fillStyle = 'rgba(5,2,12,.6)'; blobPath(ctx, b.x + Math.cos(a) * rr, fy + Math.sin(a) * rr, 15, t, k + i, 6); ctx.fill(); }   // smoke closes on it
    // dark: the ring about it fills as it is shot
    if (!burning && !out) { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y - 2, 40, 0, TAU); ctx.stroke(); if (ch > 0) { ctx.strokeStyle = '#c9b8ff'; ctx.beginPath(); ctx.arc(b.x, b.y - 2, 40, -Math.PI / 2, -Math.PI / 2 + TAU * ch); ctx.stroke(); } }
  });
}

export function drawRing({ v, t, P, seen }) {
  // nest
  if (v.arena && !v.bossDead && seen(v.arena.x, v.arena.y, v.arena.r + 70)) {
    // the ring: a circle of roots around the nest clearing, loose and faint while open, knotted shut and glowing once the guardian wakes
    const A = v.arena, closed = v.arenaClosed, N = 72, spin = closed ? t * .06 : 0;
    // roots grow across water only: where a lair's own walls stand on the ring, they are the ring
    const wet = a => !solidAt(v, A.x + Math.cos(a) * A.r, A.y + Math.sin(a) * A.r), arcs = (draw) => { for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU; if (wet(a0) && wet(a1)) { ctx.beginPath(); ctx.arc(A.x, A.y, A.r, a0, a1 + .002); draw(); } } };
    if (closed) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(140,70,220,.35)'; ctx.lineWidth = 14; arcs(() => ctx.stroke()); ctx.globalCompositeOperation = 'source-over'; }
    ctx.strokeStyle = closed ? `rgba(${P.bark[0]},.95)` : `rgba(${P.bark[0]},.45)`; ctx.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU + spin, h1 = hash(i, 5), h2 = hash(i, 9), len = (closed ? 26 : 14) + 26 * h1, wob = Math.sin(t * 2 + i) * (closed ? 4 : 2);
      if (!wet(a)) continue;
      const r0 = A.r + 10 + wob, r1 = A.r - len + wob, bend = (h2 - .5) * .12;
      ctx.lineWidth = closed ? 3 + 2.5 * h2 : 1.5 + h2; ctx.beginPath(); ctx.moveTo(A.x + Math.cos(a) * r0, A.y + Math.sin(a) * r0); ctx.quadraticCurveTo(A.x + Math.cos(a + bend) * (r0 + r1) / 2, A.y + Math.sin(a + bend) * (r0 + r1) / 2, A.x + Math.cos(a) * r1, A.y + Math.sin(a) * r1); ctx.stroke();
      if (closed && i % 3 === 0) { ctx.fillStyle = 'rgba(196,150,255,.8)'; ctx.beginPath(); ctx.arc(A.x + Math.cos(a) * (r1 + 6), A.y + Math.sin(a) * (r1 + 6), 1.8, 0, TAU); ctx.fill(); }
    }
    if (!closed) { ctx.setLineDash([4, 14]); ctx.lineDashOffset = -t * 12; ctx.strokeStyle = 'rgba(196,150,255,.35)'; ctx.lineWidth = 1.5; arcs(() => ctx.stroke()); ctx.setLineDash([]); }
    ctx.lineCap = 'butt';
  }
}

export function drawNest({ v, lv, t, seen }) {
  if (seen(lv.nestC.x, lv.nestC.y, lv.nestC.r * 2.4 + 20)) {
    const n = lv.nestC, open = v.nestOpen, pulse = 1 + Math.sin(t * 2.5) * .05;
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, n.x, n.y, n.r * (open ? 2.2 : 1.3) * pulse, '255,214,150', open ? .5 : .12); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = open ? 'rgba(255,224,170,0.9)' : 'rgba(255,224,170,0.3)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(n.x, n.y, n.r * .9, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(n.x, n.y + 8 + i * 5, n.r * .55 - i * 6, n.r * .22 - i * 2, 0, Math.PI * .1, Math.PI * .9); ctx.stroke(); }
    if (!open) { ctx.fillStyle = 'rgba(255,224,170,0.6)'; ctx.font = '600 13px -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.bossDead ? 'gather every firefly' : 'something waits here', n.x, n.y - n.r * .9 - 14); }
  }
}

export function drawCrystals({ v, lv, t, seen }) {
  // checkpoints
  lv.checkpoints.forEach((c, i) => {
    if (!seen(c.x, c.y, 70)) return;
    const lit = v.cps[i], pulse = 1 + Math.sin(t * 3 + i) * .08;
    if (lit) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, c.y, 60 * pulse, '138,215,255', .5); ctx.globalCompositeOperation = 'source-over'; }
    ctx.fillStyle = lit ? '#e6f7ff' : '#3a4f7a'; ctx.strokeStyle = lit ? '#8ad7ff' : '#5a7ab0'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 16 * pulse); ctx.lineTo(c.x + 9, c.y); ctx.lineTo(c.x, c.y + 16 * pulse); ctx.lineTo(c.x - 9, c.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  });
}

export function drawSlime({ v, t, seen }) {
  (v.slime || []).forEach(z => {
    if (!seen(z.x, z.y, 90)) return;
    const a = clamp(z.life, 0, 1), rr = z.r * (.5 + .5 * a);
    if (z.lit || z.hot) {
      const fl = .8 + .2 * Math.sin(t * 23 + z.id);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y, rr * 2.2, '255,140,50', .55 * a * fl); ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a * .8; ctx.fillStyle = z.hot ? '#ff6a30' : '#ff9a3c'; blobPath(ctx, z.x, z.y, rr, t * 2.5, z.id, 5); ctx.fill();
      ctx.globalAlpha = a * .9; ctx.fillStyle = '#fff1c0'; blobPath(ctx, z.x, z.y - 4 * fl, rr * .45, t * 4, z.id, 3); ctx.fill(); ctx.globalAlpha = 1; return;
    }
    ctx.globalAlpha = a * .55; ctx.fillStyle = z.nap ? '#9ab83a' : '#5ad94a'; blobPath(ctx, z.x, z.y, rr, t * .3, z.id, 4); ctx.fill();
    ctx.globalAlpha = a * .7; ctx.fillStyle = '#e8ffe0'; ctx.beginPath(); ctx.arc(z.x - rr * .3, z.y - rr * .3, Math.max(1, rr * .18), 0, TAU); ctx.fill();
    ctx.globalAlpha = a * .25; ctx.fillStyle = z.nap ? '#e8ff9a' : '#c6ffb0'; ctx.beginPath(); ctx.arc(z.x - z.r * .3, z.y - z.r * .3, z.r * .3, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  });
}

export function drawWebs({ v, t, seen }) {
  (v.webs || []).forEach((w, i) => {
    if (!seen(w.x, w.y, 140)) return;
    const a = .4 + .6 * clamp(w.life, 0, 1);
    for (let j = i + 1; j < v.webs.length; j++) { const o = v.webs[j]; if (dist(w.x, w.y, o.x, o.y) > 130) continue; ctx.strokeStyle = `rgba(200,255,225,${.4 * a})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.quadraticCurveTo((w.x + o.x) / 2 + Math.sin(t * 2 + i) * 4, (w.y + o.y) / 2 + 6, o.x, o.y); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, w.x, w.y, 26, '168,240,208', .25 * a); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(170,240,200,${.75 * a})`; blobPath(ctx, w.x, w.y, 9, t * 1.5, w.id, 4); ctx.fill();
    for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + w.id; ctx.strokeStyle = `rgba(200,255,225,${.5 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(w.x + Math.cos(an) * 9, w.y + Math.sin(an) * 9); ctx.lineTo(w.x + Math.cos(an) * 22, w.y + Math.sin(an) * 22); ctx.stroke(); }
  });
}

export function drawTorches({ v, t, seen }) {
  (v.torches || []).forEach(z => {
    if (!seen(z.x, z.y, 120)) return;
    const a = clamp(z.life * 3, 0, 1), fl = .85 + .15 * Math.sin(t * 17 + z.id);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, z.x, z.y, 110 * fl, '255,210,110', .55 * a); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(255,236,170,${a})`; blobPath(ctx, z.x, z.y - 5 * fl, 9, t * 5, z.id, 3); ctx.fill();
    ctx.fillStyle = `rgba(255,180,80,${.8 * a})`; ctx.beginPath(); ctx.arc(z.x, z.y + 3, 5, 0, TAU); ctx.fill();
  });
}

export function drawGems({ v, lv, t, seen }) {
  lv.gems.forEach((gm, i) => { if ((!v.gemTaken || !v.gemTaken[i]) && seen(gm.x, gm.y, 70)) drawGem(ctx, gm.x, gm.y, gm.k, t, true); });
  (v.drops || []).forEach(d => { if (seen(d.x, d.y, 60)) drawGem(ctx, d.x, d.y, d.k, t, false); });
}

export function drawChunks({ v, t, seen }) {
  (v.chunks || []).forEach(c => {
    if (!seen(c.x, c.y, 30)) return;
    if (c.hot) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, c.y, 22, '255,150,60', .6 + .2 * Math.sin(t * 20 + c.id)); ctx.globalCompositeOperation = 'source-over'; }
    if (c.barb) { ctx.globalAlpha = .35; ctx.fillStyle = '#5ad94a'; blobPath(ctx, c.x, c.y, 11, t * .5, c.id, 4); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = c.hot ? '#ffb070' : c.barb ? '#9fe0b0' : '#a39b8b'; ctx.strokeStyle = c.hot ? '#fff1d0' : '#e6dfd0'; ctx.lineWidth = 1; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.id * 1.3 + t * 2);
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(5, -6); ctx.lineTo(7, 3); ctx.lineTo(-2, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  });
}

export function drawBlobs({ v, t, seen }) {
  v.blobs.forEach(b => {
    if (!seen(b.x, b.y, 34)) return;
    const rgb = b.goo ? '141,255,106' : b.ref ? '255,154,60' : '160,90,255';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, b.goo ? 30 : 18, rgb, .6); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = b.goo ? '#1d3a12' : b.ref ? '#5a2a10' : '#2a1050'; ctx.strokeStyle = b.goo ? 'rgba(200,255,160,0.9)' : b.ref ? 'rgba(255,200,120,0.9)' : 'rgba(196,150,255,0.8)'; ctx.lineWidth = 1.5;
    if (b.goo) { blobPath(ctx, b.x, b.y, 13, t * 2, b.x, 4); ctx.fill(); ctx.stroke(); for (let k = 0; k < 3; k++) { ctx.fillStyle = '#0d0419'; ctx.beginPath(); ctx.arc(b.x + Math.cos(t * 3 + k * 2.1) * 6, b.y + Math.sin(t * 3 + k * 2.1) * 6, 2.5, 0, TAU); ctx.fill(); } }
    else { ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, TAU); ctx.fill(); ctx.stroke(); }
  });
}

export function drawSparks({ dt }) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt * p.decay; if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .95; p.vy *= .95;
    ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, TAU); ctx.fill();
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const q = rings[i]; q.life -= dt; if (q.life <= 0) { rings.splice(i, 1); continue; }
    const u = 1 - q.life / q.life0, e = 1 - (1 - u) * (1 - u);
    ctx.globalAlpha = (1 - u) * .9; ctx.strokeStyle = q.col; ctx.lineWidth = q.w * (1 - u * .6); ctx.beginPath(); ctx.arc(q.x, q.y, lerp(q.r0, q.r1, e), 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawDarkness({ v, lv, s, P, S, offx, offy, hole }) {
  // darkness with holes of light
  dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = `rgba(${P.dark},0.52)`; dctx.fillRect(0, 0, dark.width, dark.height);
  dctx.globalCompositeOperation = 'destination-out';
  dctx.setTransform(S * DARK_RES, 0, 0, S * DARK_RES, offx * DARK_RES, offy * DARK_RES);
  hole(s.x, s.y, v.dim ? 290 : 430, 1);
  lv.checkpoints.forEach((c, i) => { if (v.cps[i]) hole(c.x, c.y, 160, .9); });
  lv.beacons.forEach((b, i) => { if (!b.lighthouse) hole(b.x, b.y, v.beacon[i] >= 1 ? 220 : 110, .9); });
  // a lighthouse that burns lights its water as a freed light does, and a lane of it towards each lighthouse it shows
  lv.beacons.forEach((b, i) => {
    if (!b.lighthouse) return; const is = lighthouseIs(v, i); hole(b.x, b.y, is === 1 ? FREED_R + 40 : is === 2 ? 60 : 110, is === 2 ? .6 : is === 1 ? .95 : .9); if (is !== 1) return;
    for (const j of b.shows || []) { const o = lv.beacons[j]; if (!o || (lighthouseIs(v, j) === 1 && j < i && (o.shows || []).includes(i))) continue; const d = dist(b.x, b.y, o.x, o.y) || 1; for (let u = FREED_R; u < d - 100; u += 130) hole(b.x + (o.x - b.x) / d * u, b.y + (o.y - b.y) / d * u, 84, .5); }
  });
  lv.doors.forEach(d => { if (!v.doorOpen[d.g]) hole((d.c + .5) * CELL, (d.r + .5) * CELL, 90, .7); });
  lv.moss.forEach((m, i) => { if (v.moss && v.moss[i]) hole(m.x, m.y, 100, .8); });
  (v.freed || []).forEach(f => hole(f.x, f.y, f.out > 0 ? 60 : FREED_R + 40, f.out > 0 ? .6 : .95));
  (v.pillars || []).forEach(p => { if (!p.free) hole(p.x, p.y, p.lit ? p.warmth + 50 : 110, p.lit ? .9 : .7); });
  v.enemies.forEach(e => { if (e.type === 'lightcage') hole(e.x, e.y, 120, .85); });
  v.enemies.forEach(e => { if (e.mode === 'heart') hole(e.x, e.y, 380, .9); if (kindOf(e).maw && e.mawOpen > .3) hole(e.x, e.y, 200 * e.mawOpen, .8); if (e.type === 'spore') hole(e.x, e.y, 80, .7); });
  hole(lv.nestC.x, lv.nestC.y, v.nestOpen ? 300 : 170, .9);
  v.ff.forEach(f => { if (f.status !== FIREFLY.ABOARD) hole(f.x, f.y, 70, .8); });
  v.bullets.forEach(b => hole(b.x, b.y, lightOf(b.k).lamp, .8));
  (v.torches || []).forEach(z => hole(z.x, z.y, 240, .85));
  v.enemies.forEach(e => { if (e.flare > 0) hole(e.x, e.y, 240, .85); });
  (v.slime || []).forEach(z => { if (z.lit || z.hot) hole(z.x, z.y, 70, .7); });
  if (s.drone) hole(s.drone.x, s.drone.y, 70, .6);
  lv.gems.forEach((gm, i) => { if (!v.gemTaken || !v.gemTaken[i]) hole(gm.x, gm.y, 110, .85); });
  (v.drops || []).forEach(d => hole(d.x, d.y, 80, .8));
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(dark, 0, 0, dark.width / DARK_RES, dark.height / DARK_RES);
}
