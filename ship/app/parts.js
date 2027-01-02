/* A snapshot, cut down to fit in one packet, and made whole again. Needs no page, so it is tested on its own.
   Most of a snapshot is the same as the one before. A part that has changed goes in the next TIMES snapshots, since any of them may be lost; every WHOLE_EVERY-th snapshot has everything,
   for a device that lost all of those or has only just come. */
import { ETYPES } from '../content/shadows.js';

const TIMES = 3, WHOLE_EVERY = 10;
const SHADOW = 27;   // the fields of a shadow in snapshot(). Those at the end are mostly 0, and are left off

// a shadow's kind goes as its place in the list: both devices are on one release, so they have the same list
const KINDS = Object.keys(ETYPES);
const trimmed = ([id, kind, ...rest]) => { let n = rest.length; while (n && !rest[n - 1]) n--; return [id, KINDS.indexOf(kind), ...rest.slice(0, n)]; };
const filled = row => Array.from({ length: SHADOW }, (_, i) => i === 1 ? KINDS[row[1]] : row[i] ?? 0);

// for the device that runs the sea. cut() takes a snapshot and the state it is of: another state is another lap, and nothing from before belongs to it
export function snapshotCutter() {
  let sea = null, lap = 0, count = 0, whole = 0, was = {}, left = {};
  return {
    wholeNext() { whole = TIMES; },   // someone has come, or come back
    cut(snap, state) {
      if (state !== sea) { sea = state; lap++; whole = TIMES; }
      const all = whole > 0 || ++count % WHOLE_EVERY === 0, out = { t: 's', lap }; if (whole > 0) whole--; if (all) out.all = 1;
      for (const k of new Set([...Object.keys(was), ...Object.keys(snap)])) {
        if (k === 't') continue;
        const part = k === 'en' ? snap.en.map(trimmed) : snap[k], text = JSON.stringify(part);
        if (text !== was[k]) { was[k] = text; left[k] = TIMES; }
        if (!all && !left[k]) continue;
        if (left[k]) left[k]--;
        if (part !== undefined) out[k] = part; else if (!all) out[k] = null;   // gone since
      }
      return out;
    },
  };
}

// for the others: between the snapshot numbered `last` and number n, so many were lost that a change may have been in all of them. Ask for everything, and do not wait for the next whole one
export const missedAPart = (last, n) => last > 0 && n - last > TIMES;

// for the others: what has just come, on top of the last whole snapshot they made. Null when that is of another lap, or there is none: a whole one is on its way
export function makeWhole(last, d) {
  if (!d.all && (!last || last.lap !== d.lap)) return null;
  const snap = d.all ? { ...d } : { ...last, ...d };
  for (const k in snap) if (snap[k] === null) delete snap[k];
  if (d.en) snap.en = d.en.map(filled);
  return snap;
}
