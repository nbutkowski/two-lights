/* Three journeys, kept on this device. */
import { device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { clamp } from '../../engine/math.js';
import { net } from '../../engine/net.js';
import { SAVE_KEY, SLOTS } from '../content/tuning.js';
import { fog, fogPack } from '../graphics/map.js';
import { finishedSave, readSave, saveData, saveSummary, slotHtml } from './save-data.js';
import { session } from './session.js';

export let slot = 0;
try { slot = clamp(parseInt(localStorage.getItem('ls-slot') || '0', 10) || 0, 0, SLOTS - 1); const legacy = localStorage.getItem(SAVE_KEY); if (legacy) { if (!localStorage.getItem(SAVE_KEY + '-0')) localStorage.setItem(SAVE_KEY + '-0', legacy); localStorage.removeItem(SAVE_KEY); } } catch (e) {}
function slotKey(i) { return `${SAVE_KEY}-${i === undefined ? slot : i}`; }
export function loadSave(i) { try { return readSave(localStorage.getItem(slotKey(i))); } catch (e) { return null; } }
export function writeSave(d, i) { try { if (d) localStorage.setItem(slotKey(i), typeof d === 'string' ? d : JSON.stringify(d)); else localStorage.removeItem(slotKey(i)); } catch (e) {} refreshSaveRow(); }
export function selectSlot(i) { slot = clamp(i, 0, SLOTS - 1); try { localStorage.setItem('ls-slot', String(slot)); } catch (e) {} refreshSaveRow(); }
export function persistSave(force) {
  if (!session.state || session.state.phase === 'end' || session.state.visit) return;   // a visit to one sea leaves the journey as it was
  const d = saveData(session.state, fog.sea === session.state.sea ? fogPack() : undefined, Date.now()), was = JSON.stringify({ ...d, when: 0 }), j = JSON.stringify(d);   // the time alone is not news
  if (was === session.lastSaveJson && !force) return; session.lastSaveJson = was;
  writeSave(j); if (device.mode === 'host') net.send({ t: 'save', d: j });
}

export function keepFinished() { const d = JSON.stringify(finishedSave(session.state, Date.now())); writeSave(d); if (device.mode === 'host') net.send({ t: 'save', d }); }

// what this phone calls itself to the host or the TV with this code, so that it gets its own place back. Made up anew for every code, and it says nothing about the player
export function passFor(code) {
  const KEY = 'ls-pass'; try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && p.code === code && p.pass) return p.pass; } catch (e) {}
  const pass = Math.random().toString(36).slice(2, 12); try { localStorage.setItem(KEY, JSON.stringify({ code, pass })); } catch (e) {} return pass;
}

let clearArmed = -1;

export function refreshSaveRow() {
  const box = $('slots'); box.innerHTML = '';
  for (let i = 0; i < SLOTS; i++) {
    const el = document.createElement('div'); el.className = 'slot' + (i === slot ? ' sel' : '');
    el.innerHTML = slotHtml(i, saveSummary(loadSave(i)), { sure: clearArmed === i, empty: 'New game', now: Date.now() });
    el.addEventListener('click', e => { const x = e.target.closest('.x'); if (x) { e.stopPropagation(); if (clearArmed === i) { clearArmed = -1; writeSave(null, i); } else { clearArmed = i; refreshSaveRow(); } return; } clearArmed = -1; selectSlot(i); });
    box.appendChild(el);
  }
}
