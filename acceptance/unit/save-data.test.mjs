import test from 'node:test';
import assert from 'node:assert/strict';
import { ago, readSave, saveData, saveSummary, slotHtml } from '../../ship/app/save-data.js';
import { newState } from '../../ship/rules/state.js';
import { quietSea } from './sea.mjs';

test('a sea comes back from its save with its fireflies, gems and crystal', () => {
  const st = quietSea(); st.ff[0].status = 1; st.cps[0] = true; st.gems[0] = { k: 'ember', tier: 2 }; st.hold.push('mire');
  const save = readSave(JSON.stringify(saveData(st, undefined, 5))), back = newState(save.sea, null, { gems: save.gems, hold: save.hold, resume: save, log: save.log });
  assert.equal(back.ff[0].status, 1); assert.equal(back.cps[0], true); assert.equal(back.gems[0].tier, 2); assert.deepEqual(back.hold, ['mire']); assert.equal(back.ship.x, st.lv.checkpoints[0].x);
});

test('what is not a save is no save, and an old gem gets its new name', () => {
  for (const text of [null, '', 'null', '{', '{}', '{"idx":99}', '{"idx":-1}', '{"sea":"nowhere"}', '{"sea":1}']) assert.equal(readSave(text), null, String(text));
  assert.equal(readSave('{"sea":"shallows","gems":[{"k":"napalm"}]}').gems[0].k, 'phoenix');
});

test('a slot says how far it got, and an empty one says so', () => {
  const row = (sv, more) => slotHtml(0, saveSummary(sv), { sure: false, empty: 'New game', now: 3600e3, ...more });
  const html = row({ sea: 'shallows', ff: [1, 0], gems: [{ k: 'ember' }, null], hold: ['mire'], when: 1 }); for (const words of ['Sea 1', '1 firefly', '2 gems', '1 h ago', 'Clear']) assert.ok(html.includes(words), words);
  assert.ok(row({ sea: 'shallows' }, { sure: true }).includes('Sure?')); assert.ok(row(null).includes('New game')); assert.ok(!row(null).includes('button'));
});

test('ago counts in minutes, hours and days', () => { const min = 60000; assert.deepEqual([0, 5, 120, 2880].map(m => ago(0, m * min)), ['just now', '5 min ago', '2 h ago', '2 d ago']); });

test('a save names its sea and the seas behind it, so a new sea in between moves nobody', () => {
  const st = newState('undertow'); st.log = { shallows: { t: 60, f: 3 }, warrens: { t: 60, f: 4 } };
  const save = JSON.parse(JSON.stringify(saveData(st, undefined, 5)));
  assert.equal(save.sea, 'undertow'); assert.equal(save.idx, undefined); assert.deepEqual(Object.keys(save.log), ['shallows', 'warrens']);
});

test('a save from when seas were numbers keeps its sea, its log and its map', () => {
  const save = readSave('{"idx":3,"log":{"0":{"t":1},"2":{"t":2}},"fog":{"idx":3,"s":"AAAA"}}');
  assert.equal(save.sea, 'night-sea'); assert.deepEqual(save.log, { shallows: { t: 1 }, undertow: { t: 2 } }); assert.deepEqual(save.fog, { sea: 'night-sea', s: 'AAAA' });
});
