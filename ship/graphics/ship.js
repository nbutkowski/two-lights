/* The lantern ship, its light, its shield and its shots. */
import { device } from '../../engine/device.js';
import { TAU, clamp, lerp } from '../../engine/math.js';
import { ctx, glow } from '../../engine/screen.js';
import { GEMS, gTier, shieldOf } from '../content/gems.js';
import { CREW_COLORS, LANTERN_ARC, SHIELD_ARC, SHIELD_R, SHIP_MAX, STATION, ST_POS, WALK_T } from '../content/tuning.js';
import { blobPath } from './brushes.js';
import { eyes } from './shadows.js';

export const burner = { prime: 0 };   // how close the helm finger is to a ready dash

export function drawShip(g, v, t) {
  const s = v.ship;
  g.save(); g.translate(s.x, s.y); g.rotate(s.a);
  // the ship is an acorn: a lacquered nut for a bow, a scaled cap astern, and the burner out of its stalk
  const nut = () => { g.beginPath(); g.moveTo(39, 0); g.bezierCurveTo(35, -19, 18, -27, -2, -27); g.lineTo(-12, -27); g.lineTo(-12, 27); g.lineTo(-2, 27); g.bezierCurveTo(18, 27, 35, 19, 39, 0); g.closePath(); };
  const cap = () => { g.beginPath(); g.moveTo(-10, -30); g.bezierCurveTo(-25, -30, -35, -19, -35, 0); g.bezierCurveTo(-35, 19, -25, 30, -10, 30); g.quadraticCurveTo(-6, 0, -10, -30); g.closePath(); };
  const stalk = () => { g.beginPath(); g.moveTo(-33, -4.5); g.lineTo(-41, -3.5); g.quadraticCurveTo(-43, 0, -41, 3.5); g.lineTo(-33, 4.5); g.closePath(); };
  if (s.inv > 0 && Math.floor(t * 12) % 2 === 0) g.globalAlpha = .55;
  // the burner: a pilot flame at rest, a long tongue of fire under way, a blaze on a dash, in the helm gem's colour
  {
    const hg = v.gems && v.gems[STATION.HELM], G = hg ? GEMS[hg.k] : null, rgb = G ? G.rgb : '255,180,90', core = G ? G.col : '#ffe6a8';
    const spd = Math.hypot(s.vx, s.vy), thr = clamp(spd / SHIP_MAX, 0, 1.3), dash = s.dash > 0;
    const prime = v.crew[device.me] && v.crew[device.me].station === STATION.HELM ? burner.prime : 0;
    const flick = .8 + .2 * Math.sin(t * 43) * Math.sin(t * 29 + 1.7) + .25 * prime * Math.sin(t * 90), L = (15 + 30 * thr + (dash ? 26 : 0) + 22 * prime) * flick, Wd = 8 + 4 * thr + (dash ? 3 : 0) + 3 * prime;
    g.globalCompositeOperation = 'lighter'; glow(g, -43 - L * .35, 0, 20 + L * .7, rgb, .4 + .35 * thr + (dash ? .3 : 0)); g.globalCompositeOperation = 'source-over';
    const tongue = (len, wd, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(-38, -wd); g.quadraticCurveTo(-42 - len * .45, -wd * .9, -42 - len, 0); g.quadraticCurveTo(-42 - len * .45, wd * .9, -38, wd); g.closePath(); g.fill(); };
    g.globalAlpha *= .9; tongue(L, Wd, `rgba(${rgb},0.75)`); tongue(L * .55, Wd * .55, prime > .5 ? '#ffffff' : core); g.globalAlpha = s.inv > 0 && Math.floor(t * 12) % 2 === 0 ? .55 : 1;
    if (thr > .25) for (let k = 0; k < 3; k++) { const u = ((t * 6 + k * .37) % 1); g.fillStyle = `rgba(${rgb},${(1 - u) * .7})`; g.beginPath(); g.arc(-41 - u * (L + 18), Math.sin(t * 17 + k * 2.1) * Wd * .6, 1.6 + (1 - u) * 1.4, 0, TAU); g.fill(); }
  }
  // the stalk, then the nut: chestnut lacquer lit from the bow, with a glint
  stalk(); g.fillStyle = '#2a1a0e'; g.fill(); g.strokeStyle = '#d6ba7c'; g.lineWidth = 1.6; g.stroke();
  { const gr = g.createRadialGradient(12, -10, 3, 6, 0, 42); gr.addColorStop(0, '#a8743a'); gr.addColorStop(.45, '#6a4220'); gr.addColorStop(1, '#2c1a0c'); nut(); g.fillStyle = gr; g.fill(); }
  g.save(); nut(); g.clip(); g.strokeStyle = 'rgba(255,230,180,.16)'; g.lineWidth = 2; g.beginPath(); g.ellipse(14, -11, 14, 5, -.35, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.beginPath(); g.ellipse(4, 6, 30, 18, 0, .2, 1.3); g.stroke(); g.restore();
  nut(); g.strokeStyle = '#d6ba7c'; g.lineWidth = 2; g.stroke();
  // the cap: dark, scaled, with a brass rim where it meets the nut
  { const gr = g.createLinearGradient(0, -30, 0, 30); gr.addColorStop(0, '#4a3018'); gr.addColorStop(.5, '#2e1d0e'); gr.addColorStop(1, '#1a1008'); cap(); g.fillStyle = gr; g.fill(); }
  g.save(); cap(); g.clip(); g.lineWidth = 1.2;
  for (let r = 0; r < 4; r++) for (let k = -3; k <= 3; k++) { const cx = -14 - r * 6.5, cy = k * 9 + (r % 2 ? 4.5 : 0); g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx, cy, 4.6, -Math.PI / 2, Math.PI / 2); g.stroke(); g.strokeStyle = 'rgba(214,186,124,.16)'; g.beginPath(); g.arc(cx - 1, cy, 4.6, -Math.PI / 2, Math.PI / 2); g.stroke(); }
  g.restore();
  cap(); g.strokeStyle = '#d6ba7c'; g.lineWidth = 2; g.stroke();
  if (v.hurtT > .38) { g.globalAlpha = (v.hurtT - .38) / .12; g.fillStyle = '#ffffff'; nut(); g.fill(); cap(); g.fill(); g.globalAlpha = s.inv > 0 && Math.floor(t * 12) % 2 === 0 ? .55 : 1; }
  // the lantern at the heart: small and steady
  g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
  // station sockets, ringed in the colour of the gem fitted there
  ST_POS.forEach(([x, y], i) => {
    const gm = v.gems && v.gems[i];
    g.fillStyle = 'rgba(8,6,20,0.9)'; g.beginPath(); g.arc(x, y, 9.5, 0, TAU); g.fill();
    g.strokeStyle = gm ? GEMS[gm.k].col : 'rgba(255,255,255,0.3)'; g.lineWidth = gm ? 2.2 : 1.2; g.beginPath(); g.arc(x, y, 9.5, 0, TAU); g.stroke();
  });
  // crew: who is where
  const at = [];
  v.crew.forEach((cm, i) => {
    if (cm.station < 0) return;
    let [x, y] = ST_POS[cm.station], sq = 0, walkA = 0;
    if (cm.travel > 0 && cm.from >= 0 && cm.from !== undefined) {
      // scurry through the hull: a curve past the lantern, a bob in the step, faint ghosts behind
      const [fx, fy] = ST_POS[cm.from], tx = x, ty = y, u0 = clamp(1 - cm.travel / WALK_T, 0, 1);
      const at_ = u => { const w = 1 - u, cx = -4 + (fy + ty) * .15, cy = (fy + ty) * .5 * .3; return [w * w * fx + 2 * w * u * cx + u * u * tx, w * w * fy + 2 * w * u * cy + u * u * ty]; };
      for (let k = 3; k >= 1; k--) { const uu = u0 - k * .09; if (uu <= 0) continue; const [gx, gy] = at_(uu); g.globalAlpha *= .22; g.fillStyle = CREW_COLORS[i]; g.beginPath(); g.arc(gx, gy, 6, 0, TAU); g.fill(); g.globalAlpha /= .22; }
      [x, y] = at_(u0); const [nx, ny] = at_(Math.min(1, u0 + .05)); walkA = Math.atan2(ny - y, nx - x);
      sq = Math.sin(u0 * Math.PI * 5); y += sq * 1.4;
      // where they are headed
      g.strokeStyle = `rgba(255,255,255,${.35 + .35 * Math.sin(t * 14)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(tx, ty, 12 + 2 * Math.sin(t * 14), 0, TAU); g.stroke();
    } else at[cm.station] = i;
    // a little bird head in the crew colour. The beak points where their station is aimed: ahead at the helm, along the beam at a light, where the shield faces; or the way they are walking
    const walking = cm.travel > 0 && cm.from >= 0 && cm.from !== undefined;
    const ba = walking ? walkA : cm.station === STATION.HELM ? 0 : cm.station === STATION.SHIELD ? s.shieldA - s.a : v.ship.lan[cm.station - 1] - s.a;
    const hr = 7.5 * (1 - .1 * Math.abs(sq));
    g.save(); g.translate(x, y); g.rotate(ba);
    g.fillStyle = CREW_COLORS[i]; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(hr - 1.5, -3.4); g.lineTo(hr + 7, 0); g.lineTo(hr - 1.5, 3.4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#0d0419'; g.beginPath(); g.arc(hr * .32, -hr * .3, 2, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(hr * .32 + .8, -hr * .3 - .8, .8, 0, TAU); g.fill();
    g.restore();
  });
  // station icons, drawn over whoever stands there: wheel, lantern beams, shield arc
  ST_POS.forEach(([x, y], i) => {
    const occ = at[i] !== undefined; g.strokeStyle = occ ? 'rgba(8,6,20,0.9)' : 'rgba(255,255,255,0.6)'; g.fillStyle = g.strokeStyle; g.lineWidth = 1.4;
    if (i === 0) { g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.stroke(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x + Math.cos(a) * 4.2, y + Math.sin(a) * 4.2); g.lineTo(x - Math.cos(a) * 4.2, y - Math.sin(a) * 4.2); g.stroke(); } }
    else if (i === 3) { g.lineWidth = 2; g.beginPath(); g.arc(x + 4, y, 6.5, Math.PI * .62, Math.PI * 1.38); g.stroke(); }
    else { const la = v.ship.lan[i - 1] - s.a; g.beginPath(); g.arc(x, y, 2.4, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,230,168,0.95)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + Math.cos(la) * 5, y + Math.sin(la) * 5); g.lineTo(x + Math.cos(la) * 15, y + Math.sin(la) * 15); g.stroke(); }
  });
  g.restore();
}

export function drawLightArcs({ v, s }) {
  // lantern arc hints
  v.crew.forEach((cm, i) => {
    if ((cm.station === STATION.FRONT_LIGHT || cm.station === STATION.BACK_LIGHT) && cm.travel <= 0) {
      const centre = cm.station === STATION.FRONT_LIGHT ? s.a : s.a + Math.PI;
      ctx.fillStyle = i ? 'rgba(95,227,217,0.045)' : 'rgba(255,179,71,0.045)';
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.arc(s.x, s.y, 150, centre - LANTERN_ARC / 2, centre + LANTERN_ARC / 2); ctx.closePath(); ctx.fill();
    }
  });
}

// a light's shot, by its gem; any other is a plain streak
const SHOTS = {
  ice(b) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 16, '168,220,255', .7); ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(0, 3.2); ctx.lineTo(-7, 0); ctx.lineTo(0, -3.2); ctx.closePath(); ctx.fill(); ctx.restore(); },
  metal(b) { ctx.fillStyle = '#e6ebf7'; ctx.beginPath(); ctx.arc(b.x, b.y, 2.6, 0, TAU); ctx.fill(); },
  shard(b) { ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - Math.cos(b.a) * 9, b.y - Math.sin(b.a) * 9); ctx.stroke(); },
  flak(b, t) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 28, '255,170,80', .9); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#d6dcea'; for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + t * 8; ctx.beginPath(); ctx.arc(b.x + Math.cos(an) * 7, b.y + Math.sin(an) * 7, 1.8, 0, TAU); ctx.fill(); } },
  flare(b, t) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 40, '255,224,138', .9); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff8dc'; blobPath(ctx, b.x, b.y, 6, t * 3, b.x, 3); ctx.fill(); },
  net(b, t) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 14, '168,240,208', .6); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#c8f5de'; blobPath(ctx, b.x, b.y, 5, t * 3, b.x, 4); ctx.fill(); },
  ember(b) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 26, '255,154,60', .9); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, TAU); ctx.fill(); },
  mire(b, t) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 14, '141,255,106', .7); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#c6ffb0'; blobPath(ctx, b.x, b.y, 4.5, t * 3, b.x, 3); ctx.fill(); },
};

export function drawBullets({ v, t, seen }) {
  ctx.lineCap = 'round';
  v.bullets.forEach(b => {
    if (!seen(b.x, b.y, 44)) return;
    const look = SHOTS[b.k]; if (look) { look(b, t); return; }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, b.x, b.y, 12, '255,210,122', .7); ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#fff2b8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - Math.cos(b.a) * 16, b.y - Math.sin(b.a) * 16); ctx.stroke();
  });
}

export function drawBramble({ s, t }) {
  if (s.drone) {
    const d = s.drone, z = d.z || 60;
    ctx.strokeStyle = `rgba(184,240,200,${.25 + .1 * Math.sin(t * 4)})`; ctx.lineWidth = 1.5; ctx.setLineDash([4, 8]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(d.x, d.y, z, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(141,255,106,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x + (d.x - s.x) * .45, s.y + (d.y - s.y) * .45); ctx.quadraticCurveTo((s.x + d.x) / 2 + Math.sin(t * 5) * 6, (s.y + d.y) / 2, d.x, d.y); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, d.x, d.y, 34, '141,255,106', .5); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e6ebf7'; for (let i = 0; i < 8; i++) { const an = i / 8 * TAU + t * 1.2; ctx.beginPath(); ctx.moveTo(d.x + Math.cos(an - .18) * 12, d.y + Math.sin(an - .18) * 12); ctx.lineTo(d.x + Math.cos(an) * 22, d.y + Math.sin(an) * 22); ctx.lineTo(d.x + Math.cos(an + .18) * 12, d.y + Math.sin(an + .18) * 12); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = 'rgba(120,230,90,.9)'; blobPath(ctx, d.x, d.y, 13 + 3 * (s.mass || 0), t * 2, 7, 5); ctx.fill(); ctx.strokeStyle = 'rgba(220,255,200,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    eyes(ctx, d.x, d.y - 2, 4, 0, 2, '#10300a');
  }
}

export function drawShield({ v, s, t }) {
  {
    const manned = v.crew.some(cm => cm.station === STATION.SHIELD && cm.travel <= 0), gm = v.gems && v.gems[STATION.SHIELD], gk = gm ? gm.k : '', arc = s.arc || SHIELD_ARC;
    const { skin, hot: isHot } = shieldOf(gk), k = skin || '', hot = !!isHot, gtier = gTier(gm);
    const a0 = s.shieldA - arc / 2, a1 = s.shieldA + arc / 2;
    if (k === 'mire') {
      // the flytrap: a fleshy green lip hugging the shield arc, fatter with each meal
      const thick = 14 + 10 * (s.mass || 0) + 3 * gtier;
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = hot ? `rgba(255,196,106,${manned ? .4 : .22})` : `rgba(141,255,106,${manned ? .35 : .2})`; ctx.lineWidth = thick + 10; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(s.x, s.y, SHIELD_R, a0, a1); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = hot ? (manned ? 'rgba(230,170,70,.85)' : 'rgba(230,170,70,.55)') : manned ? 'rgba(120,230,90,.85)' : 'rgba(120,230,90,.55)'; ctx.beginPath();
      const N = 22; for (let i = 0; i <= N; i++) { const a = a0 + (a1 - a0) * i / N, rr = SHIELD_R + thick / 2 + Math.sin(a * 7 + t * 6) * 3 * (1 + s.mass); ctx.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr); }
      for (let i = N; i >= 0; i--) { const a = a0 + (a1 - a0) * i / N, rr = SHIELD_R - thick / 2 + Math.sin(a * 5 - t * 4) * 2; ctx.lineTo(s.x + Math.cos(a) * rr, s.y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(220,255,200,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
      // the trap's lining and its trigger hairs: pink inside, fine spines along the outer lip
      ctx.strokeStyle = hot ? 'rgba(255,120,90,.55)' : 'rgba(255,120,150,.55)'; ctx.lineWidth = Math.max(2, thick * .35); ctx.beginPath(); ctx.arc(s.x, s.y, SHIELD_R - 1, a0 + .08, a1 - .08); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,255,200,.75)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 9; i++) { const a = a0 + (a1 - a0) * (i + .5) / 9, r0 = SHIELD_R + thick / 2 + 1, len = 6 + 3 * gtier + Math.sin(t * 5 + i * 1.7) * 1.5; ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0); ctx.lineTo(s.x + Math.cos(a + .04) * (r0 + len), s.y + Math.sin(a + .04) * (r0 + len)); ctx.stroke(); }
      if (s.podLen > 0.01) {
        // the pseudopod: a tapering tongue from the shield ring to a bulb at the tip
        const L = SHIELD_R + s.podLen * (s.reach || 100), pa = s.podA, cx = Math.cos(pa), cy = Math.sin(pa), nx = -cy, ny = cx;
        const w0 = thick * .9, w1 = 7 + 4 * (s.mass || 0);
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x + cx * L, s.y + cy * L, 36, '141,255,106', .5); ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = manned ? 'rgba(120,230,90,.85)' : 'rgba(120,230,90,.6)'; ctx.beginPath();
        const N = 10; for (let i = 0; i <= N; i++) { const u = i / N, r = SHIELD_R - 6 + (L - SHIELD_R + 6) * u, w = lerp(w0, w1, u) + Math.sin(u * 9 + t * 8) * 2; ctx.lineTo(s.x + cx * r + nx * w, s.y + cy * r + ny * w); }
        for (let i = N; i >= 0; i--) { const u = i / N, r = SHIELD_R - 6 + (L - SHIELD_R + 6) * u, w = lerp(w0, w1, u) + Math.sin(u * 7 - t * 6) * 2; ctx.lineTo(s.x + cx * r - nx * w, s.y + cy * r - ny * w); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(220,255,200,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
        // the jaws at the tip: open on the way out, snapping shut as it drags a meal back
        const jr = w1 + 5, gape = .25 + .75 * clamp(s.podLen, 0, 1) * (s.mass > 0 ? .35 : 1), hx = s.x + cx * L, hy = s.y + cy * L;
        ctx.fillStyle = 'rgba(255,120,150,.8)'; ctx.beginPath(); ctx.arc(hx, hy, jr * .8, 0, TAU); ctx.fill();
        ctx.fillStyle = manned ? 'rgba(120,230,90,.95)' : 'rgba(120,230,90,.7)'; ctx.strokeStyle = 'rgba(220,255,200,.9)'; ctx.lineWidth = 1.2;
        for (const sgn of [1, -1]) { ctx.save(); ctx.translate(hx, hy); ctx.rotate(pa + sgn * gape); ctx.beginPath(); ctx.ellipse(jr * .35, 0, jr * .95, jr * .5, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(240,255,220,.9)'; for (let k = 0; k < 4; k++) { const ax = jr * .35 + jr * .9 * Math.cos(-.9 + k * .6), ay = jr * .5 * Math.sin(-.9 + k * .6); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax * 1.18, ay * 1.5); ctx.stroke(); } ctx.restore(); }
      }
    } else {
      const rgb = k === 'metal' ? '201,194,178' : k === 'ember' ? '255,154,60' : '159,243,236';
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(${rgb},${manned ? .35 : .18})`; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(s.x, s.y, SHIELD_R, a0, a1); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = manned ? (k === 'metal' ? '#ece6d8' : k === 'ember' ? '#ffd9a8' : '#c9fffa') : `rgba(${rgb},0.6)`; ctx.lineWidth = k === 'ember' ? 5 : 4; ctx.beginPath(); ctx.arc(s.x, s.y, SHIELD_R, a0, a1); ctx.stroke();
      if (hot) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x + Math.cos(s.shieldA) * SHIELD_R, s.y + Math.sin(s.shieldA) * SHIELD_R, 60, '255,120,50', .35 + .15 * Math.sin(t * 11)); ctx.globalCompositeOperation = 'source-over'; }
      if (k === 'metal') { const n = 4 + 2 * gtier; ctx.fillStyle = hot ? '#ffb08a' : '#e6ebf7'; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n, L = 10 + 3 * gtier; ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a - .06) * SHIELD_R, s.y + Math.sin(a - .06) * SHIELD_R); ctx.lineTo(s.x + Math.cos(a) * (SHIELD_R + L), s.y + Math.sin(a) * (SHIELD_R + L)); ctx.lineTo(s.x + Math.cos(a + .06) * SHIELD_R, s.y + Math.sin(a + .06) * SHIELD_R); ctx.closePath(); ctx.fill(); } }
      if (k === 'ember') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,220,160,${.3 + .2 * Math.sin(t * 9)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, SHIELD_R + 7, a0, a1); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    }
  }
}
