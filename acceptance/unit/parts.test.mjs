/* Snapshots cut down for the trip: the other device ends up with the whole of them, whatever was lost. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../engine/math.js';
import { makeWhole, missedAPart, snapshotCutter } from '../../ship/app/parts.js';
import { newState } from '../../ship/rules/state.js';
import { snapshot } from '../../ship/rules/snapshot.js';
import { step } from '../../ship/rules/step.js';
import { sceneSkip } from '../../ship/rules/story.js';

const overTheWire = d => JSON.parse(JSON.stringify(d)), take = (last, d) => makeWhole(last, overTheWire(d)) || last;
// what guests are told, without what the trip itself adds, and with a shadow's empty fields all written the same way
const told = snap => { const d = overTheWire(snap); for (const k of ['lap', 'all', 't']) delete d[k]; return { ...d, en: d.en.map(row => row.map(v => v || 0)) }; };
const sail = (st, frames) => { for (let f = 0; f < frames; f++) { sceneSkip(st); step(st, [{ x: 1, y: .2, h: 1, d: 0 }, { x: 0, y: -1, h: 1, d: 0 }], 1 / 60); } };

test('the other device has the same sea after every snapshot', () => {
  Math.random = dice(5); const st = newState('undertow'), cutter = snapshotCutter(); let got = null;
  for (let i = 0; i < 300; i++) { sail(st, 3); const snap = snapshot(st, 0, 0); got = take(got, cutter.cut(snap, st)); assert.deepEqual(told(got), told(snap)); }
});

test('with one in three lost, it has the same sea again once one with everything gets through', () => {
  const lost = dice(7), cutter = snapshotCutter(); Math.random = dice(6); const st = newState('warrens'); let got = null, wholes = 0;
  for (let i = 0; i < 600; i++) { sail(st, 3); const snap = snapshot(st, 0, 0), d = cutter.cut(snap, st); if (lost() < .33) continue; got = take(got, d); if (d.all) { wholes++; assert.deepEqual(told(got), told(snap)); } }
  assert.ok(wholes > 30);
});

test('a part that changed is sent three times, and then only with everything', () => {
  const cutter = snapshotCutter(), of = {}, snap = { t: 's', en: [], hd: [] }; for (let i = 0; i < 3; i++) assert.ok(cutter.cut(snap, of).all);
  const sent = Array.from({ length: 6 }, () => cutter.cut({ ...snap, hd: ['ember'] }, of)).map(d => 'hd' in d); assert.deepEqual(sent, [true, true, true, false, false, false]);
});

test('a part that went away goes away for the others too', () => {
  const cutter = snapshotCutter(), of = {}; let got = null; for (let i = 0; i < 4; i++) got = take(got, cutter.cut({ t: 's', en: [], jl: 'log' }, of));
  assert.equal(got.jl, 'log'); got = take(got, cutter.cut({ t: 's', en: [] }, of)); assert.ok(!('jl' in got));
});

test('the same sea again is never mixed with the one before, and nothing is drawn until all of it is there', () => {
  const cutter = snapshotCutter(), snap = { t: 's', en: [], hd: [] }, first = {}, again = {}; let got = null;
  for (let i = 0; i < 4; i++) got = take(got, cutter.cut(snap, first));
  for (let i = 0; i < 3; i++) cutter.cut(snap, again);   // lost
  const d = cutter.cut({ ...snap, hd: ['mire'] }, again); assert.equal(makeWhole(got, d), null); assert.equal(makeWhole(null, d), null);
  cutter.wholeNext(); assert.deepEqual(makeWhole(got, cutter.cut({ ...snap, hd: ['mire'] }, again)).hd, ['mire']);
});

test('a guest asks for everything once it may have missed all three tellings of a change, and not for one lost snapshot', () => {
  assert.equal(missedAPart(10, 11), false); assert.equal(missedAPart(10, 13), false); assert.equal(missedAPart(10, 14), true); assert.equal(missedAPart(10, 30), true);
  assert.equal(missedAPart(0, 30), false, 'the first of all'); assert.equal(missedAPart(900, 2), false, 'another host');
});
