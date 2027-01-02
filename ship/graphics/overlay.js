/* What lies over the sea: a guardian's strength, title cards, the tally, the thumbstick. */
import { TV, device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { TAU, clamp } from '../../engine/math.js';
import { ctx, screen, shipScreen } from '../../engine/screen.js';
import { STICK_R, steering, stickKnob, touch } from '../../engine/stick.js';
import { actionAt, actionRest } from '../content/actions.js';
import { nextSea, seaDef } from '../content/journey.js';
import { BOSS_DEF } from '../content/shadows.js';
import { FIREFLY, SHIELD_R, STATION } from '../content/tuning.js';
import { fmtT } from '../rules/log.js';
import { BRASS, SERIF, plaque, rule } from './brushes.js';
import { burner } from './ship.js';

export const titles = { guardian: null, phase: null };   // the title cards: { t, variant, p }, when it came up, for whom, and which phase

// the button for this station's action, if it has one; it drains and refills with the cooldown
let dashBtnKey = '';

export function actionButton(A, rest) {
  const b = $('btn-dash'); if (!b) return;
  const frac = A ? (rest <= 0 ? 1 : clamp(1 - rest / A.every, 0, 1)) : 0, key = A ? A.id + A.col + ':' + Math.round(frac * 40) : '';
  if (key === dashBtnKey) return; dashBtnKey = key;
  b.hidden = !A; if (!A) return;
  b.style.setProperty('--g', A.col); b.style.setProperty('--f', (frac * 100).toFixed(1) + '%'); b.classList.toggle('ready', frac >= 1);
  b.firstElementChild.textContent = A.word;
}

export function drawVignette() {
  const vg = ctx.createRadialGradient(screen.cssW / 2, screen.cssH / 2, screen.cssH * .3, screen.cssW / 2, screen.cssH / 2, screen.cssH * .8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, screen.cssW, screen.cssH);
}

export function drawHurt({ v }) {
  if (v.hurtT > 0) { const hg = ctx.createRadialGradient(screen.cssW / 2, screen.cssH / 2, screen.cssH * .25, screen.cssW / 2, screen.cssH / 2, screen.cssH * .75); hg.addColorStop(0, 'rgba(255,70,90,0)'); hg.addColorStop(1, `rgba(255,70,90,${v.hurtT * .9})`); ctx.fillStyle = hg; ctx.fillRect(0, 0, screen.cssW, screen.cssH); }
}

export function drawGuardianBar({ v }) {
  const boss = v.enemies.find(e => e.type === 'boss' && !e.lurk);
  if (boss) {
    const UI = TV ? 1.8 : 1, w = Math.min(300 * UI, screen.cssW - 40), x = (screen.cssW - w) / 2, y = 10 + 4 * UI;
    plaque(ctx, x - 12, y - 8, w + 24, 36 * UI);
    const heart = boss.mode === 'heart';
    ctx.fillStyle = '#2a1538'; ctx.fillRect(x, y, w, 6 * UI);
    ctx.fillStyle = heart ? '#ffd27a' : '#c496ff'; ctx.fillRect(x, y, w * clamp(heart ? (boss.heartT || 0) / 3.5 : boss.hpf, 0, 1), 6 * UI);
    ctx.strokeStyle = `rgba(${BRASS},.5)`; ctx.lineWidth = 1; ctx.strokeRect(x - .5, y - .5, w + 1, 6 * UI + 1);
    ctx.fillStyle = 'rgba(241,230,207,0.9)'; ctx.font = `italic ${Math.round(12 * UI)}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const BD = BOSS_DEF[boss.variant]; ctx.fillText(heart ? 'Carry the lantern in' : (BD ? BD.name : 'the Big Dark').replace(/^the /, 'The '), screen.cssW / 2, y + 10 * UI);
  }
}

export function drawTitleCard({ now }) {
  {
    // a title card when a guardian rises or changes phase: letterbox bars, its name, a line about what comes next
    const card = titles.phase && now - titles.phase.t < 2800 ? titles.phase : titles.guardian && now - titles.guardian.t < 3400 ? titles.guardian : null;
    if (card) {
      const age = (now - card.t) / 1000, life = card.p ? 2.8 : 3.4, a = clamp(age * 4, 0, 1) * clamp((life - age) * 2.5, 0, 1), BD = BOSS_DEF[card.variant] || BOSS_DEF.dark, UI = TV ? 1.9 : 1;
      const name = card.p === 'heart' ? 'The Heart' : BD.name.replace(/^the /, 'The '), sub = card.p === 'heart' ? 'One flies the lantern in. One keeps the wind off.' : card.p ? (BD.ph && BD.ph[card.p]) || '' : BD.ep || '';
      const bar = screen.cssH * .07 * clamp(age * 5, 0, 1) * clamp((life - age) * 3, 0, 1);
      ctx.fillStyle = 'rgba(3,4,12,.92)'; ctx.fillRect(0, 0, screen.cssW, bar); ctx.fillRect(0, screen.cssH - bar, screen.cssW, bar);
      const y = screen.cssH * .42;
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const pw = Math.min(screen.cssW - 28, 440 * UI); plaque(ctx, screen.cssW / 2 - pw / 2, y - 46 * UI, pw, 94 * UI, a); rule(ctx, screen.cssW / 2, y + 15 * UI, 120 * UI, a);
      ctx.fillStyle = card.p ? 'rgba(255,154,192,.9)' : `rgba(${BRASS},.95)`; ctx.font = `700 ${Math.round(11 * UI)}px ${SERIF}`; try { ctx.letterSpacing = '4px'; } catch (e) {} ctx.fillText(card.p === 'heart' ? 'NOT A SHOT MORE' : card.p ? `PHASE ${card.p}` : 'GUARDIAN', screen.cssW / 2, y - 28 * UI); try { ctx.letterSpacing = '0px'; } catch (e) {}
      ctx.fillStyle = card.p ? '#ffd3e4' : '#f6ecd6'; ctx.font = `600 ${Math.round(30 * UI)}px ${SERIF}`; ctx.fillText(name, screen.cssW / 2, y - 2 * UI);
      ctx.fillStyle = 'rgba(241,230,207,.85)'; ctx.font = `italic ${Math.round(14 * UI)}px ${SERIF}`; ctx.fillText(sub, screen.cssW / 2, y + 31 * UI);
      ctx.globalAlpha = 1;
    }
  }
}

export function drawTheft({ v }) {
  if (v.phase === 'theft') {
    const a = clamp((16 - v.completeT) / 3, 0, 1), blow = v.completeT < 12 ? clamp((12 - v.completeT) / 1.5, 0, 1) : 0;
    ctx.fillStyle = `rgba(20,4,40,${a * .35 + blow * .3})`; ctx.fillRect(0, 0, screen.cssW, screen.cssH);
    if (blow > 0) { ctx.globalAlpha = blow; ctx.fillStyle = '#e0c8ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 26px ${SERIF}`; ctx.fillText('The Dark takes them', screen.cssW / 2, screen.cssH / 2 - 10); ctx.font = '14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillStyle = '#c9c2ff'; ctx.fillText('Every firefly. And most of your light.', screen.cssW / 2, screen.cssH / 2 + 18); ctx.globalAlpha = 1; }
  }
}

export function drawVictory({ v }) {
  if (v.phase === 'victory') {
    const a = clamp((14 - v.completeT) / 6, 0, 1);
    ctx.fillStyle = `rgba(255,236,190,${a * .35})`; ctx.fillRect(0, 0, screen.cssW, screen.cssH);
    if (v.completeT < 9) { ctx.globalAlpha = clamp((9 - v.completeT) / 2, 0, 1); ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 28px ${SERIF}`; ctx.fillText('The Dark is lit', screen.cssW / 2, screen.cssH / 2 - 12); ctx.font = '15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillStyle = '#5a4a2a'; ctx.fillText('The Hollow remembers itself, one lamp at a time', screen.cssW / 2, screen.cssH / 2 + 18); ctx.globalAlpha = 1; }
  }
}

export function drawTally({ v, P }) {
  if (v.phase === 'complete') {
    // the tally: what this sea cost and what it gave, one line at a time
    const age = 7 - v.completeT, a = clamp(age * 2, 0, 1), UI = TV ? 1.8 : 1, F = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', S = v.stats;
    ctx.fillStyle = `rgba(${P.dark},${a * .6})`; ctx.fillRect(0, 0, screen.cssW, screen.cssH);
    const top = screen.cssH / 2 - 118 * UI, pw = Math.min(380 * UI, screen.cssW - 20);
    plaque(ctx, screen.cssW / 2 - pw / 2, top - 36 * UI, pw, 340 * UI, a);
    ctx.globalAlpha = a; ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(28 * UI)}px ${SERIF}`; ctx.fillText('Safe in the nest', screen.cssW / 2, top);
    ctx.font = `italic ${Math.round(14 * UI)}px ${SERIF}`; ctx.fillStyle = 'rgba(241,230,207,.75)'; ctx.fillText(seaDef(v.sea).name + ' is behind you', screen.cssW / 2, top + 28 * UI);
    rule(ctx, screen.cssW / 2, top + 47 * UI, 150 * UI, a);
    if (S) {
      const got = v.ff.filter(f => f.status === FIREFLY.ABOARD).length;
      const rows = [['Time at sea', fmtT(S.time)], ['Fireflies', `${got} of ${v.ff.length}`], ['Lights lost', String(S.hurt)], ['Went dark', S.dark ? `${S.dark} time${S.dark === 1 ? '' : 's'}` : 'never'], ['Station swaps', String(S.swaps)], ['Shadows put out', String(S.kills)]];
      const w = Math.min(320 * UI, screen.cssW - 48), x0 = screen.cssW / 2 - w / 2, x1 = screen.cssW / 2 + w / 2;
      rows.forEach(([k, val], i) => {
        const ra = clamp((age - .6 - i * .28) * 3, 0, 1); if (ra <= 0) return;
        const y = top + (66 + i * 27) * UI; ctx.globalAlpha = a * ra;
        ctx.font = `500 ${Math.round(14 * UI)}px ${F}`; ctx.fillStyle = 'rgba(241,230,207,.72)'; ctx.textAlign = 'left'; ctx.fillText(k, x0 + (1 - ra) * 14, y);
        ctx.font = `700 ${Math.round(15 * UI)}px ${F}`; ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'right'; ctx.fillText(val, x1 - (1 - ra) * 14, y);
        ctx.strokeStyle = `rgba(${BRASS},.16)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y + 13 * UI); ctx.lineTo(x1, y + 13 * UI); ctx.stroke();
      });
      const verdict = S.dark === 0 && S.hurt <= 2 ? 'Not a flicker. The Keeper will hear of this.' : S.dark === 0 ? 'The lantern never went out.' : S.swaps >= 12 ? 'You two never stopped moving.' : S.hurt >= 14 ? 'A rough crossing. The nest is warm anyway.' : 'Another sea, together.';
      const va = clamp((age - 2.6) * 2.5, 0, 1); ctx.globalAlpha = a * va; ctx.textAlign = 'center'; ctx.font = `italic ${Math.round(14 * UI)}px ${SERIF}`; ctx.fillStyle = '#e9c67c'; ctx.fillText(verdict, screen.cssW / 2, top + (66 + rows.length * 27 + 12) * UI);
    }
    const oa = clamp((age - 3.4) * 2, 0, 1); ctx.globalAlpha = a * oa; ctx.textAlign = 'center'; ctx.font = `600 ${Math.round(13 * UI)}px ${SERIF}`; ctx.fillStyle = `rgba(${BRASS},.95)`;
    ctx.fillText(v.visit ? 'Well sailed' : nextSea(v.sea) ? 'Onward: ' + seaDef(nextSea(v.sea)).name : 'That was the last of it', screen.cssW / 2, top + (66 + 6 * 27 + 44) * UI);
    ctx.globalAlpha = 1;
  }
}

export function drawStick({ v, s, t }) {
  {
    const col = device.me ? '95,227,217' : '255,179,71', me = v.crew[device.me], station = me ? me.station : -1, inp = steering.push;
    const A = station >= 0 ? actionAt(v.lv, v.gems, station) : null, rest = A ? actionRest(s, station) : 0;
    if (touch.active && steering.mode === 'stick') {
      ctx.strokeStyle = `rgba(${col},.28)`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(touch.ax, touch.ay, STICK_R, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(${col},.1)`; ctx.fill();
      { const [kx, ky] = stickKnob(); ctx.fillStyle = `rgba(${col},.55)`; ctx.beginPath(); ctx.arc(kx, ky, 20, 0, TAU); ctx.fill(); }
    } else if (touch.active) {
      ctx.strokeStyle = `rgba(${col},0.35)`; ctx.lineWidth = 1.5; ctx.setLineDash([3, 7]); ctx.beginPath(); ctx.moveTo(shipScreen.x, shipScreen.y); ctx.lineTo(touch.x, touch.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(${col},0.9)`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(touch.x, touch.y, station === STATION.HELM ? 14 : 10, 0, TAU); ctx.stroke();
    }
    const m = inp ? Math.hypot(inp.x, inp.y) : 0;
    if (m > .12 && station >= 0 && me.travel <= 0 && device.mode !== 'tv') {
      // a chevron out from the ship in the direction pushed, longer for harder
      const a = Math.atan2(inp.y, inp.x), R0 = (station === STATION.SHIELD ? SHIELD_R + 22 : 62) * screen.scale, R1 = R0 + (8 + 16 * m) * screen.scale;
      ctx.save(); ctx.translate(shipScreen.x, shipScreen.y); ctx.rotate(a); ctx.strokeStyle = `rgba(${col},.75)`; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(R0, -7); ctx.lineTo(R1, 0); ctx.lineTo(R0, 7); ctx.stroke(); ctx.restore();
    }
    if (A) {
      // the action: a thin ring round the ship that fills as it comes back
      const ready = rest <= 0, frac = ready ? 1 : clamp(1 - rest / A.every, 0, 1), R = 50 * screen.scale;
      if (ready && station === STATION.HELM) burner.prime = m > .5 ? .5 : .2;
      ctx.strokeStyle = `rgba(${A.rgb},${ready ? .5 + .2 * Math.sin(t * 5) : .22})`; ctx.lineWidth = ready ? 2 : 1.5; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(shipScreen.x, shipScreen.y, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      if (!ready) { ctx.strokeStyle = `rgba(${A.rgb},.9)`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(shipScreen.x, shipScreen.y, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke(); }
    }
    actionButton(A, rest);
  }
}
