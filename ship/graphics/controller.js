/* What a phone shows while the TV shows the sea. */
import { device } from '../../engine/device.js';
import { TAU, clamp, dist } from '../../engine/math.js';
import { ctx, glow, pad, screen } from '../../engine/screen.js';
import { STICK_R, stickKnob, touch } from '../../engine/stick.js';
import { actionAt, actionRest } from '../content/actions.js';
import { GEMS } from '../content/gems.js';
import { ETYPES, kindOf } from '../content/shadows.js';
import { CREW_COLORS, FIREFLY, SHIP_MAX, STATION, STATIONS } from '../content/tuning.js';
import { BRASS, SERIF, palFor, plaque, wrapText } from './brushes.js';
import { drawMotes, drawTrunks } from './forest.js';
import { actionButton } from './overlay.js';

const ST_HINT = ['Thumb down anywhere, push to steer. Eyes on the TV.', 'Thumb down anywhere, push to aim. It fires while you hold.', 'Thumb down anywhere, push to aim. It fires while you hold.', 'Thumb down anywhere, push to turn the shield.'];
const CTRL_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Rounded", "Segoe UI", Roboto, sans-serif';
function gemLabel(g) { return g ? (g.mix ? `${GEMS[g.k].name}${g.tier > 2 ? ' II' : ''}` : `${GEMS[g.k].name} ${['', 'I', 'II', 'III'][g.tier]}`) : ''; }

// the guardian's tell, in words, for the lookout's phone
function bossTell(b) {
  const D = kindOf(b), name = D.name.replace(/^the /, 'The ');
  if (b.lurk) return 'the guardian waits in the nest ring';
  if (b.mode === 'heart') return 'the heart is open';
  if (b.roar > 0) return `${name} roars`;
  if (b.exposed || b.crack) return `${name} is open`;
  if (b.mode === 'sink' || b.mode === 'burrow') return `${name} has gone under`;
  if (b.mode === 'rumble') return 'the ground shakes';
  if (b.mode === 'reel') return `${name} reels`;
  if (b.mode === 'scoop') return `${name} scoops up the ground`;
  if (b.mode === 'bolt' || b.mode === 'den') return `${name} has gone to his den`;
  if (b.mode === 'skitter') return `${name} sidesteps`;
  if (b.mode === 'throw') return `${name} throws`;
  if (b.mode === 'blink') return `${name} slips into the dark`;
  if (b.mode === 'gape') return `${name} drags you in`;
  if (b.mode === 'windup') return `${name} winds up`;
  if (b.mode === 'charge') return `${name} is charging!`;
  if (b.mode === 'stun' || b.mode === 'stunned') return `${name} reels`;
  if (b.mode === 'fall') return `${name} goes under`;
  if (D.maw && D.limbs) return b.mode === 'open' ? `${name}\u2019s maw is open` : `${name}\u2019s maw is shut`;   // hers opens when the crew opens it, not on a clock
  if (D.rime) return b.mode === 'mark' ? `${name} scores the ice` : b.mode === 'glide' ? `${name} glides` : b.mode === 'call' ? `${name} lifts a lamp` : b.mode === 'hide' ? `${name} is in the ice` : `${name} keeps her door`;
  if (D.basks) return b.mode === 'bask' ? `${name} opens her wings` : `${name} circles the lantern`;
  if (D.maw) return b.mode === 'open' ? `maw open — ${b.cool.toFixed(1)} s` : `maw opens in ${b.cool.toFixed(1)} s`;
  if (D.shell) return b.cool > 0 ? `${name} prowls` : `${name} is about to move`;
  return b.cool > 0 ? `${name} gathers itself` : `${name} spits`;
}

function drawNameplate({ myCol, station, g }) {
  // who you are, where you are
  plaque(ctx, 10, 10, screen.cssW - 20, 108);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = myCol; ctx.font = `700 11px ${SERIF}`; try { ctx.letterSpacing = '3px'; } catch (e) {} ctx.fillText(`PLAYER ${device.me + 1}`, 26, 36); try { ctx.letterSpacing = '0px'; } catch (e) {}
  ctx.fillStyle = '#f1e6cf'; ctx.font = `600 28px ${SERIF}`; ctx.fillText(station >= 0 ? STATIONS[station] : 'Between stations', 26, 68);
  ctx.fillStyle = '#a79d86'; ctx.font = `500 13px ${CTRL_FONT}`;
  wrapText(ctx, (g ? gemLabel(g) + ' · ' : '') + (station >= 0 ? ST_HINT[station] : 'Tap a station below to take it.'), 26, 90, screen.cssW - 52, 18);
}

function drawDial({ t, R, px, py, aRgb }) {
  // the pad
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py, R * 1.7, aRgb, .09 + .03 * Math.sin(t * 1.4)); ctx.globalCompositeOperation = 'source-over';
  const disc = ctx.createRadialGradient(px, py - R * .3, R * .1, px, py, R); disc.addColorStop(0, 'rgba(44,31,18,.97)'); disc.addColorStop(1, 'rgba(12,8,5,.97)');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(${BRASS},.6)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = `rgba(${BRASS},.2)`; ctx.beginPath(); ctx.arc(px, py, R - 5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(px, py, R * .5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${BRASS},.4)`; ctx.lineWidth = 1.2;
  for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, L = k % 9 === 0 ? 9 : 4; ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * (R - 3), py + Math.sin(a) * (R - 3)); ctx.lineTo(px + Math.cos(a) * (R - 3 - L), py + Math.sin(a) * (R - 3 - L)); ctx.stroke(); }
}

function drawSonar({ v, t, R, px, py, s, station, walking }) {
  // what only this phone can see. Player 1 carries the sonar: fireflies, gems, the nest. Player 2 is the lookout: every shadow, and the guardian's tells.
  if (station >= 0 || walking) {
    const BR = Math.min(R * 1.18 + 30, screen.cssW / 2 - 10);
    ctx.strokeStyle = `rgba(${BRASS},.18)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, BR, 0, TAU); ctx.stroke();
    const mark = (wx, wy, col, size, hot) => {
      const dx = wx - s.x, dy = wy - s.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), near = clamp(1 - d / 1500, .2, 1);
      const x = px + Math.cos(a) * BR, y = py + Math.sin(a) * BR;
      if (hot) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 24, hot, .45 + .35 * Math.sin(t * 12)); ctx.globalCompositeOperation = 'source-over'; }
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, size * (.45 + .55 * near), 0, TAU); ctx.fill(); return d;
    };
    let label, labelCol = '#9aa1c4';
    if (device.me === 0) {
      let best = 1e9;
      v.ff.forEach(f => { if (f.status === FIREFLY.ABOARD) return; const caged = f.status === FIREFLY.CAGED, stolen = f.status === FIREFLY.STOLEN; const d = mark(f.x, f.y, caged ? 'rgba(214,220,234,.6)' : stolen ? '#ffb8d0' : '#d8ff7a', caged ? 4 : 5.5, stolen ? '255,150,190' : null); if (!caged && d < best) best = d; });
      (v.lv.gems || []).forEach((gm, i) => { if (!v.gemTaken || !v.gemTaken[i]) mark(gm.x, gm.y, GEMS[gm.k].col, 4); });
      (v.drops || []).forEach(d => mark(d.x, d.y, GEMS[d.k].col, 4));
      if (v.nestOpen) { mark(v.lv.nestC.x, v.lv.nestC.y, '#ffd27a', 7, '255,210,122'); label = 'sonar · the nest is open · fly home'; labelCol = '#ffd27a'; }
      else if (best < 1e9) { label = `sonar · nearest firefly ${Math.round(best / 64)} lengths off`; labelCol = '#d8ff7a'; }
      else label = 'sonar · nothing left to find here';
    } else {
      let threats = 0;
      v.enemies.forEach(e => {
        if (e.mode === 'hide' || ETYPES[e.type].rooted || e.mode === 'flee') return;
        const d = dist(e.x, e.y, s.x, s.y); if (d > 1200) return; threats++;
        const hot = e.mode === 'dive' || e.mode === 'charge' || e.mode === 'windup' || e.tele > .3;
        mark(e.x, e.y, e.type === 'boss' ? '#ece0ff' : hot ? '#ff8fb0' : '#c496ff', e.type === 'boss' ? 9 : (e.type === 'mine' || e.type === 'spore') ? 3.5 : 5.5, hot ? '255,120,160' : e.type === 'boss' ? '196,150,255' : null);
      });
      if (v.boss) { label = bossTell(v.boss); labelCol = '#ffd3e4'; }
      else label = threats ? `lookout · ${threats} shadow${threats === 1 ? '' : 's'} near` : 'lookout · the water is quiet';
    }
    ctx.fillStyle = labelCol; ctx.font = `600 12px ${CTRL_FONT}`; ctx.textAlign = 'center'; ctx.fillText(label, px, py - BR - 12); ctx.textAlign = 'left';
  }
}

function drawReadout({ R, px, py, s, station, walking, aRgb }) {
  // what the ship is actually doing, fed back from the sea
  if (walking) { ctx.fillStyle = 'rgba(243,236,216,.7)'; ctx.font = `600 14px ${CTRL_FONT}`; ctx.textAlign = 'center'; ctx.fillText('walking over…', px, py + 5); ctx.textAlign = 'left'; }
  else if (station === STATION.HELM) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(s.a);
    const sp = clamp(Math.hypot(s.vx, s.vy) / SHIP_MAX, 0, 1.4);
    ctx.strokeStyle = `rgba(${aRgb},.45)`; ctx.lineWidth = 2; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(R * .7, 0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(${aRgb},.95)`; ctx.beginPath(); ctx.moveTo(R * .7 + 7, 0); ctx.lineTo(R * .7 - 5, -5.5); ctx.lineTo(R * .7 - 5, 5.5); ctx.closePath(); ctx.fill();
    if (sp > .02) { ctx.fillStyle = `rgba(${aRgb},.85)`; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-20 - 28 * sp, 0); ctx.lineTo(-12, 4); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#1a1727'; ctx.strokeStyle = 'rgba(214,186,124,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, 13, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(2, 0, 3, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (station === STATION.FRONT_LIGHT || station === STATION.BACK_LIGHT) {
    ctx.save(); ctx.translate(px, py); ctx.rotate(s.lan[station - 1]);
    const beam = ctx.createLinearGradient(0, 0, R * .9, 0); beam.addColorStop(0, `rgba(${aRgb},.5)`); beam.addColorStop(1, `rgba(${aRgb},0)`);
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * .9, -.24, .24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(${aRgb},.95)`; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.restore();
  } else if (station === STATION.SHIELD) {
    ctx.strokeStyle = `rgba(${aRgb},.9)`; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(px, py, R * .86, s.shieldA - s.arc / 2, s.shieldA + s.arc / 2); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#1a1727'; ctx.strokeStyle = 'rgba(214,186,124,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(px, py, 13, 9, s.a, 0, TAU); ctx.fill(); ctx.stroke();
  }
}

function drawDashRing({ v, R, px, py, s, station, walking }) {
  // this station's action, if it has one: a ring round the dial that fills as it comes back
  const A = station >= 0 && !walking ? actionAt(v.lv, v.gems, station) : null, rest = A ? actionRest(s, station) : 0;
  if (A) {
    const DR = 10 + R * 1.18, ready = rest <= 0, frac = ready ? 1 : clamp(1 - rest / A.every, 0, 1);
    ctx.strokeStyle = `rgba(${A.rgb},${ready ? .6 : .2})`; ctx.lineWidth = ready ? 2.5 : 1.5; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(px, py, DR, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    if (!ready) { ctx.strokeStyle = `rgba(${A.rgb},.85)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, DR, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke(); }
    ctx.fillStyle = `rgba(${A.rgb},.9)`; ctx.font = `600 12px ${CTRL_FONT}`; ctx.textAlign = 'center';
    ctx.fillText(!ready ? `${A.hint} in ${rest.toFixed(1)}` : 'tap a second finger to ' + A.hint, px, py + DR + 22); ctx.textAlign = 'left';
  }
  actionButton(A, rest);
}

function drawThumb({ station, walking, aRgb }) {
  // the thumb: the stick is wherever it came down
  if (touch.active && !walking && station >= 0) {
    ctx.strokeStyle = `rgba(${aRgb},.4)`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(touch.ax, touch.ay, STICK_R, 0, TAU); ctx.stroke(); ctx.fillStyle = `rgba(${aRgb},.08)`; ctx.fill();
    const [kx, ky] = stickKnob();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, kx, ky, 44, aRgb, .22); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${aRgb},.7)`; ctx.beginPath(); ctx.arc(kx, ky, 20, 0, TAU); ctx.fill();
  }
}

export function renderCtrl(v, now, dt) {
  const t = now / 1000, R = pad.r, px = pad.x, py = pad.y;
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  const P = palFor(v ? v.lv.sea : '');
  const bg = ctx.createLinearGradient(0, 0, 0, screen.cssH); bg.addColorStop(0, P.sky[0]); bg.addColorStop(1, P.sky[1]); ctx.fillStyle = bg; ctx.fillRect(0, 0, screen.cssW, screen.cssH);
  drawTrunks(ctx, t * 6, 0, .16, 230, 1, 20, P.canopy, .5, t);
  drawMotes(ctx, t * 6, t * 2.5, .2, 260, 3, 1.1, P.mote, .38, t);
  const myCol = CREW_COLORS[device.me], myRgb = device.me ? '95,227,217' : '255,179,71';
  if (!v) { ctx.fillStyle = '#9aa1c4'; ctx.font = `500 15px ${CTRL_FONT}`; ctx.textAlign = 'center'; ctx.fillText('Waiting for the TV…', px, py); ctx.textAlign = 'left'; return; }
  const s = v.ship, me = v.crew[device.me], station = me ? me.station : -1, walking = !!(me && me.travel > 0), g = station >= 0 ? v.gems[station] : null;
  const aRgb = g ? GEMS[g.k].rgb : myRgb;
  const f = { v, s, t, R, px, py, station, walking, g, myCol, aRgb };
  // a wash of red when the lantern takes a hit
  if (v.hurtT > 0) { ctx.fillStyle = `rgba(255,96,120,${.28 * clamp(v.hurtT / .5, 0, 1)})`; ctx.fillRect(0, 0, screen.cssW, screen.cssH); }
  drawNameplate(f);
  drawDial(f);
  drawSonar(f);
  drawReadout(f);
  drawDashRing(f);
  drawThumb(f);
}
