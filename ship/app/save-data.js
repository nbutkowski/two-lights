/* What a save holds, and how one reads in a list. Needs no page, so it is tested on its own. */
import { isSea, layoutOf, nextSea, seaDef, seaNumber } from '../content/journey.js';
import { FIREFLY } from '../content/tuning.js';
import { logLine } from '../rules/log.js';

const bits = list => list.map(b => b ? 1 : 0);

export function saveData(st, fog, when) {
  return { sea: st.sea, lay: layoutOf(st.sea), gems: st.gems, hold: st.hold, log: st.log, cps: bits(st.cps), ff: st.ff.map(f => f.status === FIREFLY.ABOARD ? 1 : 0), waves: bits(st.waves), beacon: st.beacon, latch: st.latch, doorOpen: st.doorOpen, gemTaken: bits(st.gemTaken), cages: st.cages.map(c => c.open ? 1 : 0), fog, when };
}

// a journey that has crossed every sea there was. It keeps what it carried, for the day there is another
export function finishedSave(st, when) { return { sea: st.sea, lay: layoutOf(st.sea), done: true, gems: st.gems, hold: st.hold, log: st.log, when }; }
// the sea a save goes on from, or null if it has crossed them all
export const sailsTo = sv => sv.done ? nextSea(sv.sea) : sv.sea;

// until the end of 2026 a save had its sea's number, in this order. The order is part of those saves: it stays as it is, whatever the journey becomes
const NUMBERED = ['shallows', 'warrens', 'undertow', 'night-sea', 'heartwood'];
function nameSeas(d) {
  if (typeof d.idx !== 'number') return;
  d.sea = NUMBERED[d.idx]; delete d.idx;
  if (d.log) d.log = Object.fromEntries(Object.entries(d.log).map(([n, tally]) => [NUMBERED[n] || n, tally]));
  if (d.fog && typeof d.fog.idx === 'number') { d.fog.sea = NUMBERED[d.fog.idx]; delete d.fog.idx; }
}

// a save as text turned back into one, or null if it is not one this version can play
export function readSave(text) {
  try {
    const d = JSON.parse(text || 'null');
    if (d && d.gems) d.gems.forEach(g => { if (g && g.k === 'napalm') g.k = 'phoenix'; });   // its name in old saves
    if (d) nameSeas(d);
    return d && isSea(d.sea) ? d : null;
  } catch (e) { return null; }
}

// the little a list needs to know; the TV sends these to its controllers
export function saveSummary(sv) { return sv ? { sea: sv.sea, done: sv.done, ff: (sv.ff || []).filter(Boolean).length, gems: (sv.gems || []).filter(Boolean).length + (sv.hold || []).length, when: sv.when || 0, lg: logLine(sv.log) } : null; }

export function ago(t, now) { const m = Math.max(0, Math.round((now - t) / 60000)); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; }

function progress({ ff, gems, when }, now) { return `${ff ? `${ff} firefl${ff === 1 ? 'y' : 'ies'} · ` : ''}${gems ? `${gems} gem${gems === 1 ? '' : 's'} · ` : ''}${when ? ago(when, now) : 'saved'}`; }

// one row of the list. `sure`: Clear has been tapped once; `empty`: what an unused slot is called
export function slotHtml(i, summary, { sure, empty, now }) {
  const to = summary && sailsTo(summary), name = !summary ? empty : to ? `${summary.done ? 'New! ' : ''}Sea ${seaNumber(to)} · ${seaDef(to).name}` : 'Every sea crossed', sub = summary ? (to ? '' : 'more to come · ') + progress(summary, now) : 'empty slot — starts at the Shallows';
  const log = summary && summary.lg ? `<small class="log">${summary.lg}</small>` : '', clear = summary ? `<button class="x${sure ? ' sure' : ''}" data-i="${i}">${sure ? 'Sure?' : 'Clear'}</button>` : '';
  return `<span class="n">${i + 1}</span><div class="d">${name}<small>${sub}</small>${log}</div>${clear}`;
}
