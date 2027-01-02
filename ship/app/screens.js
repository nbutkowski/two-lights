/* The screens over the sea, and short words to the player. */
import { $ } from '../../engine/dom.js';
import { GEMS } from '../content/gems.js';
import { SEA_COUNT, seaDef, seaNumber } from '../content/journey.js';
import { STATIONS } from '../content/tuning.js';
import { endCard } from './endings.js';
import { fittedWords, gemTitle } from './gem-words.js';
import { session } from './session.js';
import { MUSIC } from './audio.js';

let toastT = null;
const screens = ['s-title', 's-howto', 's-host', 's-join', 's-menu', 's-wait', 's-end', 's-refit', 's-tv-start', 's-tv', 's-ctrl', 's-cut', 's-seas', 's-news'];
export const screenChanged = [];   // called with the screen that opened ('' for none) and the how-to if that is what closed
export function show(id) { const wasHowto = !$('s-howto').hidden; screens.forEach(s => { $(s).hidden = s !== id; }); screenChanged.forEach(f => f(id, wasHowto ? 's-howto' : '')); document.body.classList.add('screen-open'); document.body.classList.toggle('screen-refit', id === 's-refit'); MUSIC.duck(session.running && (id === 's-menu' || id === 's-refit' || id === 's-wait')); }
export function hideScreens() { const wasHowto = !$('s-howto').hidden; screens.forEach(s => { $(s).hidden = true; }); screenChanged.forEach(f => f('', wasHowto ? 's-howto' : '')); document.body.classList.remove('screen-open', 'screen-refit'); MUSIC.duck(false); }
// the card over a held sea; see waiting.js for what it says
export function showWait({ title, sub, code, reload }) { $('btn-wait-reload').hidden = !reload; $('wait-title').textContent = title; $('wait-sub').textContent = sub; $('wait-code').style.display = code ? '' : 'none'; show('s-wait'); }

export function showEnd(which, log) { const { title, sub, again } = endCard(which); $('end-title').textContent = title; $('end-sub').textContent = sub; $('btn-again').textContent = again; $('end-log').textContent = log; show('s-end'); }

export function toast(text, ms = 2200) { const el = $('toast'); el.classList.remove('gem'); el.textContent = text; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms); }

// a gem was just fitted at station s: what it is and what it does, for as long as that takes to read with a hand on the helm
export function gemNotice(g, s) {
  const { pair } = GEMS[g.k], made = pair ? pair.split('+').map(k => GEMS[k].name).join(' + ') + '. ' : '', says = document.createElement('span'); says.textContent = made + fittedWords(g, s);
  toast(`${gemTitle(g)} on the ${STATIONS[s].toLowerCase()}`, Math.max(6000, 3000 + says.textContent.length * 75)); $('toast').append(says); $('toast').classList.add('gem'); $('toast').style.setProperty('--g', GEMS[g.k].col);
}

export function showIntro(sea) {
  if (session.introShownFor === sea) return; session.introShownFor = sea; const def = seaDef(sea);
  const el = $('intro'); el.querySelector('.n').textContent = def.act || `World ${seaNumber(sea)} of ${SEA_COUNT}`; el.querySelector('.t').textContent = def.name; el.querySelector('.h').textContent = def.hint;
  el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 5200);
}
