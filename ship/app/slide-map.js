/* The small map slides off to the right with a finger and leaves a tab. Every player decides for their own phone, and the phone remembers. */
import { $ } from '../../engine/dom.js';
import { TV } from '../../engine/device.js';
import { smallMap } from '../graphics/small-map.js';

const KEY = 'ls-map', FAR = 45, NEAR = 12;   // px. Let go past FAR it goes; a tab pulled by NEAR, or tapped, brings it back
const map = $('mini'), tab = $('btn-map');

function put(away) {
  smallMap.away = away; map.classList.toggle('away', away); try { localStorage.setItem(KEY, away ? 'away' : ''); } catch (e) {}
}

// a finger on el: moved(dx) while it is down, done(dx) when it lifts. None of it reaches the sea behind, so it steers nothing
function slide(el, moved, done) {
  let from = null;
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (from) return; from = { id: e.pointerId, x: e.clientX }; try { el.setPointerCapture(e.pointerId); } catch (err) {} });
  el.addEventListener('pointermove', e => { if (from && e.pointerId === from.id) moved(e.clientX - from.x); });
  const end = lifted => e => { if (!from || e.pointerId !== from.id) return; const dx = e.clientX - from.x; from = null; done(lifted ? dx : 0); };
  el.addEventListener('pointerup', end(true)); el.addEventListener('pointercancel', end(false));
}

if (!TV) {
  slide(map, dx => { map.classList.add('held'); map.style.transform = `translateX(${Math.max(0, dx)}px)`; }, dx => { map.classList.remove('held'); map.style.transform = ''; if (dx > FAR) put(true); });
  slide(tab, () => {}, dx => { if (Math.abs(dx) < NEAR || dx < 0) put(false); });
  tab.addEventListener('click', () => put(false));   // a keyboard, or a screen reader
  try { if (localStorage.getItem(KEY) === 'away') put(true); } catch (e) {}
}
