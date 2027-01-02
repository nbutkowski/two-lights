/* The TV and its controllers. The big screen runs the sea, the phones steer. */
import { device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { seaDef, seaNumber } from '../content/journey.js';
import { RELEASE } from '../content/releases.js';
import { CREW_COLORS, SLOTS } from '../content/tuning.js';
import { copilot } from '../rules/copilot.js';
import { ask } from './ask.js';
import { MUSIC, audio } from './audio.js';
import { logging } from './debug-log.js';
import { setSail, startGame, teardown } from './flow.js';
import { applyCrewColors } from './hud.js';
import { sailsTo, saveSummary, slotHtml } from './save-data.js';
import { loadSave, refreshSaveRow, slot } from './saves.js';
import { openCut } from './scenes.js';
import { hideScreens, show, showWait, toast } from './screens.js';
import { ctl, session } from './session.js';
import { tvWaitCard } from './waiting.js';

// the TV address shown in the menu follows wherever the game is served from
try { $('tv-url').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, '') + '/tv'; } catch (e) {}
let ctrlLobby = null, ctrlClear = -1;

export function tvBegin() {
  if (net.role === 'tv') return;
  audio.ensure(); try { const el = document.documentElement; if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) {}
  show('s-tv'); net.host(true);
}

const seats = () => [net.has(0), net.has(1)];
export const controllers = () => ({ seats: seats(), quiet: [net.quiet(0), net.quiet(1)], ready: ctl.ready, paused: ctl.paused });

function joinLink() { return location.origin + location.pathname.replace(/[^/]*$/, '') + '?join=' + net.code + (logging() ? '&debug' : ''); }

export function tvLobbyRender() {
  if (net.role !== 'tv') return;
  const code = net.code || '····'; $('tv-code').textContent = code;
  const link = joinLink(); $('tv-url').textContent = link.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
  if ($('tv-qr').dataset.code !== code && typeof qrcode === 'function') { try { const q = qrcode(0, 'M'); q.addData(link); q.make(); $('tv-qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); $('tv-qr').dataset.code = code; } catch (e) {} }
  [0, 1].forEach(i => { const el = $('tvp' + i); el.classList.toggle('on', net.has(i)); el.querySelector('span').textContent = net.has(i) ? 'aboard ✦' : 'waiting…'; });
  const sv = loadSave(); $('tv-save').textContent = sv ? (sailsTo(sv) ? `Continuing from Sea ${seaNumber(sailsTo(sv))} · ${seaDef(sailsTo(sv)).name}` : 'Every sea crossed, and more to come') : 'A new journey, from the Shallows';
  $('tv-hint').textContent = !net.has(0) ? 'Scan the code with a phone camera, or open the address and tap Join with a code.' : net.has(1) ? 'Both aboard. Tap Set sail on a phone.' : 'One aboard. Set sail with a copilot, or wait for the second phone.';
}

function lobbyMsg() { return { t: 'lobby', slot, players: seats(), slots: Array.from({ length: SLOTS }, (_, i) => saveSummary(loadSave(i))) }; }
export function sendLobby() { if (net.role === 'tv' && !session.running) net.send(lobbyMsg()); }
// visit: a sea a controller picked from the list, or '' for the journey in the chosen slot
export function tvStart(visit = '') { if (session.running || !net.has(0)) return; ctl.in = [null, null]; ctl.ready = [false, false]; ctl.paused = [false, false]; ctl.holdKey = null; setSail('tv', visit); net.send({ t: 'go' }); if (session.opening) { const scene = session.opening; session.opening = ''; openCut(scene); } }
export function tvLobby() { teardown(); ctl.holdKey = null; ctl.hold = false; refreshSaveRow(); show('s-tv'); tvLobbyRender(); net.send(lobbyMsg()); }

// a controller said hello: tell it its seat and whether the sea is under way, and show it the lobby if that is where everyone is
export function greetCtrl(i) { net.sendTo(i, { t: 'hello', r: RELEASE, tv: true, p: i, go: session.running }); if (!session.running) net.sendTo(i, lobbyMsg()); }

export function onCtrlConnected(i) {
  if (session.running) { ctl.ready[i] = true; ctl.paused[i] = false; ctl.in[i] = null; if (i === 1) toast('Player 2 is aboard', 2200); }
  else { tvLobbyRender(); sendLobby(); }
}

export function onCtrlDisconnected(i) {
  ctl.in[i] = null; ctl.ready[i] = false; ctl.paused[i] = false;
  if (session.running) { if (i === 1) { copilot.reset(); toast('Player 2 left. The copilot has their station', 2600); } }
  else { tvLobbyRender(); sendLobby(); }
}

// what the TV is waiting on, if anything: shown on the big screen, and the sea holds still meanwhile
export function tvSync() {
  if (session.state && session.state.phase === 'end') { ctl.hold = false; return; }
  const card = tvWaitCard(controllers()); ctl.hold = !!card;
  const key = card ? card.title + '|' + card.sub : ''; if (key === ctl.holdKey) return; ctl.holdKey = key;
  if (card) showWait(card); else if (!$('s-wait').hidden) hideScreens();
}

// the phone side: a controller for one player
export function ctrlHello(d) {
  session.ctrlMe = d.p | 0; audio.quiet = true; audio.muted = true; MUSIC.setMute(true);
  if (session.running) { if (device.mode === 'ctrl') { device.me = session.ctrlMe; applyCrewColors(); session.hudCache = ''; } return; }
  device.me = session.ctrlMe; applyCrewColors(); document.body.classList.add('ctrl');
  if (d.go) { startGame('ctrl'); show('s-howto'); } else show('s-ctrl');
}

export function ctrlLobbyRender(d) {
  if (!d) return; ctrlLobby = d;
  $('ctrl-badge').textContent = `Player ${device.me + 1}`; $('ctrl-badge').style.setProperty('--c', CREW_COLORS[device.me]);
  const other = 1 - device.me; $('ctrl-partner').textContent = d.players[other] ? `Player ${other + 1} is aboard ✦` : `Player ${other + 1} hasn\u2019t joined yet. They can scan the TV, or join with the code.`;
  $('btn-ctrl-start').textContent = d.players[0] && d.players[1] ? 'Set sail together' : 'Set sail with a copilot';
  const box = $('ctrl-slots'); box.innerHTML = '';
  d.slots.forEach((sv, i) => {
    const el = document.createElement('div'); el.className = 'slot' + (i === d.slot ? ' sel' : '');
    el.innerHTML = slotHtml(i, sv, { sure: ctrlClear === i, empty: 'New journey', now: Date.now() });
    el.addEventListener('click', e => { const x = e.target.closest('.x'); if (x) { e.stopPropagation(); if (ctrlClear === i) { ctrlClear = -1; ask('clear', { i }); } else { ctrlClear = i; ctrlLobbyRender(ctrlLobby); } return; } ctrlClear = -1; ask('slot', { i }); });
    box.appendChild(el);
  });
}

export function ctrlToLobby(d) { teardown(); document.body.classList.add('ctrl'); show('s-ctrl'); ctrlLobbyRender(d); }
