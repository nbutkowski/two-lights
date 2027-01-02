/* Picking a sea, finishing a journey, and two phones that are not on the same release: what is kept and what is said. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { endCard } from '../../ship/app/endings.js';
import { finishedSave, readSave, sailsTo, saveSummary, slotHtml } from '../../ship/app/save-data.js';
import { releaseCard } from '../../ship/app/waiting.js';
import { JOURNEY, SEA_COUNT } from '../../ship/content/journey.js';
import { RELEASES } from '../../ship/content/releases.js';
import { kitGems } from '../../ship/rules/stations.js';
import { quietSea } from './sea.mjs';

const last = JOURNEY.at(-1).id, row = sv => slotHtml(0, saveSummary(sv), { sure: false, empty: 'New game', now: 1 });

test('a finished journey keeps its gems and log, and waits for the next sea', () => {
  const st = quietSea(); st.sea = last; st.hold = ['mire']; st.log = { [last]: { t: 60 } }; const save = readSave(JSON.stringify(finishedSave(st, 1)));
  assert.equal(sailsTo(save), null); assert.deepEqual(save.hold, ['mire']); assert.ok(save.log[last]); assert.match(row(save), /Every sea crossed.*more to come/);
  assert.equal(sailsTo({ ...save, sea: 'shallows' }), 'warrens'); assert.match(row({ ...save, sea: 'shallows' }), /New! Sea 2 · The Warrens/); assert.equal(sailsTo({ sea: 'shallows' }), 'shallows');
});

test('the last screen knows a visit from a journey', () => {
  assert.equal(endCard({ visit: true, sea: 'undertow' }).title, 'Undertow'); assert.match(endCard({ visit: false, sea: last }).sub, /More seas are on the way/); assert.ok(SEA_COUNT < 13);
});

test('whichever phone is older is the one told to reload', () => {
  assert.equal(releaseCard({ mine: 2, theirs: 3 }).reload, true); assert.equal(releaseCard({ mine: 3, theirs: 2, isHost: true }).code, true); assert.match(releaseCard({ mine: 3, theirs: 2, tv: true }).title, /TV/);
});

test('releases are numbered downwards, one at a time', () => { assert.deepEqual(RELEASES.map(r => r.n), RELEASES.map((_, i) => RELEASES.length - i)); });

test('a kit fits like gems fit by hand', () => assert.deepEqual(kitGems([['ember', 'ember'], ['metal', 'mire'], []]), [{ k: 'ember', tier: 2 }, { k: 'net', tier: 2, mix: { metal: 1, mire: 1 } }, null, null]));
