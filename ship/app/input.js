/* What this player is asking for. */
import { device, isRemote } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { canvas, screen, shipScreen } from '../../engine/screen.js';
import { keys, readPush, requestDash, steering, watchThumb } from '../../engine/stick.js';
import { copilot } from '../rules/copilot.js';
import { fitGem, setStation } from '../rules/stations.js';
import { audio } from './audio.js';
import { session } from './session.js';
import { talk, talkSkip, talkTap } from './talk.js';

watchThumb(canvas, {
  ready() { if (!device.mode) return false; audio.ensure(); return true; },
  down(at) { const db = $('btn-dash'); if (db) db.classList.toggle('left', at.ax > screen.cssW / 2); },   // the Dash button sits on the side the steering thumb is not
});

window.addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys[k] = true; if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if ((k === ' ' || k === 'enter' || k === 'escape') && session.running && talk.id) { if (!e.repeat) { if (k === 'escape') talkSkip(); else talkTap(); } return; } if ((k === ' ' || k === 'shift') && session.running && !e.repeat) requestDash(); if (/^[1-4]$/.test(k) && session.running) requestStation(+k - 1); });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
export const myInput = () => readPush(steering.mode === 'stick' || device.mode === 'ctrl' ? null : shipScreen);
export const forced = [null, null];

export function requestStation(s) {
  if (!session.running) return; audio.ensure();
  if (session.armed) { const k = session.armed; session.armed = null; session.hudCache = ''; if (isRemote()) net.send({ t: 'cmd', c: 'fit', k, s }); else fitGem(session.state, k, s); return; }
  if (isRemote()) net.send({ t: 'cmd', c: 'st', s }); else { if ((device.mode === 'solo' || (device.mode === 'tv' && !net.has(1))) && session.state && session.state.crew[1].station === s) { session.state.crew[1].station = -1; copilot.think = .6; } setStation(session.state, device.me, s); }
}
