/* The refit screen: move gems between the hold and the stations. */
import { isRemote } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { stats } from '../../engine/stats.js';
import { GEMS } from '../content/gems.js';
import { dropGem, unfitGem } from '../rules/stations.js';
import { audio } from './audio.js';
import { fittedWords, gemTitle, offerWords } from './gem-words.js';
import { show } from './screens.js';
import { session } from './session.js';

export function jettison(k) { if (isRemote()) net.send({ t: 'cmd', c: 'drop', k }); else if (session.state) dropGem(session.state, k); }
export function openRefit() { session.refitArmed = null; show('s-refit'); session.hudCache = ''; stats.send('/refit'); }

export function renderRefit(v) {
  if ($('s-refit').hidden || !v) return;
  const chip = (k, cls) => { const el = document.createElement('span'); el.className = 'chip' + (cls || ''); el.style.setProperty('--g', GEMS[k].col); el.innerHTML = `<i></i>${GEMS[k].name}`; return el; };
  document.querySelectorAll('#s-refit .rrow').forEach(row => {
    const sI = +row.dataset.s; row.hidden = !v.lv.stations.includes(sI); const g = v.gems && v.gems[sI], box = row.querySelector('.rchips'), what = row.querySelector('.rname small'), says = row.querySelector('.rsays'), inHand = session.refitArmed;
    box.innerHTML = ''; row.classList.toggle('fit', !!session.refitArmed);
    what.textContent = g ? gemTitle(g) : '';
    says.textContent = inHand ? offerWords(g, inHand.k, sI) : fittedWords(g, sI); says.hidden = !says.textContent;
    if (!g) { const e = document.createElement('span'); e.className = 'empty'; e.textContent = 'nothing fitted'; box.appendChild(e); }
    else { const kinds = g.mix ? Object.keys(g.mix).flatMap(k => Array(g.mix[k]).fill(k)) : Array(g.tier).fill(g.k); kinds.forEach(k => { const c = chip(k); c.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.ensure(); session.refitArmed = null; if (isRemote()) net.send({ t: 'cmd', c: 'unfit', k, s: sI }); else if (session.state) unfitGem(session.state, sI, k); session.hudCache = ''; }); box.appendChild(c); }); }
  });
  const hold = $('refit-hold'); hold.innerHTML = '';
  if (!(v.hold || []).length) { const e = document.createElement('span'); e.className = 'empty'; e.style.cssText = 'font-size:11px;color:var(--muted)'; e.textContent = 'empty'; hold.appendChild(e); }
  (v.hold || []).forEach((k, i) => { const c = chip(k, session.refitArmed && session.refitArmed.k === k && session.refitArmed.i === i ? ' armed' : ''); c.addEventListener('pointerdown', e => { e.preventDefault(); audio.ensure(); session.refitArmed = session.refitArmed && session.refitArmed.i === i ? null : { k, i }; session.hudCache = ''; }); hold.appendChild(c); });
  $('refit-hint').textContent = session.refitArmed ? `Tap a station to fit ${GEMS[session.refitArmed.k].name}, or jettison it` : (v.hold || []).length ? 'Tap a gem in the hold to pick it up' : '';
  $('btn-refit-drop').hidden = !session.refitArmed;
}
