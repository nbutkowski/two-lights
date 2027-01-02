/* The words and buttons round the sea. */
import { device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { voice } from '../../engine/voice.js';
import { GEMS } from '../content/gems.js';
import { seaNumber } from '../content/journey.js';
import { CREW_COLORS, FIREFLY, LIGHT_MAX } from '../content/tuning.js';
import { audio } from './audio.js';
import { jettison, renderRefit } from './refit.js';
import { session } from './session.js';

export function voiceButton() { const b = $('btn-voice'); b.classList.toggle('on', voice.on); b.classList.toggle('hear', !!voice.remoteStream && voice.partnerOn); b.textContent = voice.on ? '🎙️' : '🎤'; b.setAttribute('aria-label', voice.on ? 'Mic on. Tap to turn off' : 'Share microphone'); }
export function setConn(s) { $('conn-dot').className = s; }
export function applyCrewColors() { document.documentElement.style.setProperty('--me', CREW_COLORS[device.me]); document.documentElement.style.setProperty('--partner', CREW_COLORS[1 - device.me]); }

export function updateHud(v) {
  if (!v || !v.lv) return;
  const got = v.ff.filter(f => f.status === FIREFLY.ABOARD).length;
  const key = `${v.sea}|${got}|${v.ff.length}|${v.ship.light}|${v.crew.map(c => c.station + ':' + (c.travel > 0 ? 1 : 0)).join(',')}|${(v.hold || []).join(',')}|${(v.gems || []).map(g => g ? g.k + g.tier + (g.mix ? JSON.stringify(g.mix) : '') : '-').join(',')}|${session.armed}|${$('s-refit').hidden ? 0 : 1}`;
  if (key === session.hudCache) return; session.hudCache = key;
  renderRefit(v);
  if (session.armed && !(v.hold || []).includes(session.armed)) session.armed = null;
  const hold = $('hold'); hold.classList.toggle('on', !!(v.hold && v.hold.length));
  hold.querySelectorAll('.gem,.hint,.drop').forEach(el => el.remove());
  (v.hold || []).forEach((k, i) => {
    const el = document.createElement('div'); el.className = 'gem' + (session.armed === k && v.hold.indexOf(k) === i ? ' armed' : ''); el.style.setProperty('--g', GEMS[k].col); el.title = GEMS[k].name;
    el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/></svg>';
    el.addEventListener('pointerdown', e => { e.preventDefault(); audio.ensure(); session.armed = session.armed === k ? null : k; session.hudCache = ''; });
    hold.appendChild(el);
  });
  if (session.armed) {
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = `Tap a station to fit ${GEMS[session.armed].name}`; hold.appendChild(h);
    const x = document.createElement('button'); x.className = 'drop'; x.textContent = '✕'; x.title = 'Jettison'; x.setAttribute('aria-label', 'Jettison this gem');
    x.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.ensure(); jettison(session.armed); session.armed = null; session.hudCache = ''; }); hold.appendChild(x);
  }
  $('hud-level').querySelector('.name').textContent = `${seaNumber(v.sea)} · ${v.lv.name}`;
  $('hud-ff').textContent = `✦ ${got}/${v.ff.length}`;
  const pips = $('pips'); if (pips.children.length !== LIGHT_MAX) { pips.innerHTML = ''; for (let i = 0; i < LIGHT_MAX; i++) { const d = document.createElement('span'); d.className = 'pip'; pips.appendChild(d); } }
  [...pips.children].forEach((p, i) => p.classList.toggle('on', i < v.ship.light));
  document.querySelectorAll('.st').forEach(b => {
    const station = +b.dataset.st; const mine = v.crew[device.me] && v.crew[device.me].station === station, partner = v.crew[1 - device.me] && v.crew[1 - device.me].station === station;
    b.hidden = !v.lv.stations.includes(station); b.classList.toggle('mine', mine); b.classList.toggle('partner', partner); b.classList.toggle('travel', mine && v.crew[device.me].travel > 0);
    b.classList.toggle('fit', !!session.armed);
    const gm = v.gems && v.gems[station], dot = b.querySelector('.gemdot');
    if (dot) { dot.classList.toggle('on', !!gm); if (gm) { dot.style.setProperty('--g', GEMS[gm.k].col); dot.dataset.t = gm.mix ? GEMS[gm.k].name + (gm.tier > 2 ? ' II' : '') : gm.tier > 1 ? '×' + gm.tier : ''; } }
  });
}
