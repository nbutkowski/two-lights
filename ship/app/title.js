/* What the title offers besides a journey: any sea that is out, and what each release brought. */
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { FIRST_SEA, JOURNEY, seaNumber } from '../content/journey.js';
import { RELEASE, RELEASES } from '../content/releases.js';
import { show } from './screens.js';

export const picked = { sea: FIRST_SEA };
const isController = () => net.role === 'guest';

function row(html, cls = '') { const el = document.createElement('div'); el.className = 'slot' + cls; el.innerHTML = html; return el; }

function renderSeas() {
  $('sea-list').replaceChildren(...JOURNEY.map(({ id, name, hint }) => {
    const el = row(`<span class="n">${seaNumber(id)}</span><div class="d">${name}<small>${hint}</small></div>`, id === picked.sea ? ' sel' : '');
    el.addEventListener('click', () => { picked.sea = id; renderSeas(); }); return el;
  }));
}

export function openSeas() { const pad = isController(); $('btn-seas-host').hidden = $('btn-seas-solo').hidden = pad; $('btn-seas-ctrl').hidden = !pad; renderSeas(); show('s-seas'); }
export function closeSeas() { show(isController() ? 's-ctrl' : 's-title'); }

export function openNews() {
  $('news-list').replaceChildren(...RELEASES.map(({ n, name, news }) => row(`<span class="n">${n}</span><div class="d">${name}${news.map(line => `<small>${line}</small>`).join('')}</div>`))); show('s-news');
}
$('btn-news').textContent = `Release ${RELEASE} · What’s new`;
