/* Journeys that players already have on their phones. fixtures/saves-v6.json was written by the game as published on 31 December 2026, one save in each
   of the five seas. Never write it again with newer code: it is there to stay old. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readSave } from '../../ship/app/save-data.js';
import { JOURNEY, layoutOf } from '../../ship/content/journey.js';
import { LAYOUT } from '../../ship/content/tuning.js';
import { logLine } from '../../ship/rules/log.js';
import { newState } from '../../ship/rules/state.js';

const SAVES = JSON.parse(readFileSync(new URL('fixtures/saves-v6.json', import.meta.url), 'utf8'));
const NAMES = ['The Shallows', 'The Warrens', 'Undertow', 'The Night Sea', 'The Heart of the Dark'];
const ABOARD = 1, resumed = text => { const sv = readSave(text); return newState(sv.sea, null, { gems: sv.gems, hold: sv.hold, resume: sv, log: sv.log }); };

// Undertow was laid out anew (layout 3), the Night Sea was given a lair (layout 3) then made open water with islands in it (layout 4), and its lair was opened out into a round hall and two of its islands changed places (layout 5), the Shallows became a river mouth (layout 3), the Warrens were made a honeycomb (layout 3) and then given a shellback where a carapace was (layout 4), and the Heart of the Dark became a climb (layout 3), so a save made in the old ones cannot say where its ship was
const RELAID = ['The Shallows', 'The Warrens', 'Undertow', 'The Night Sea', 'The Heart of the Dark'];

SAVES.forEach((old, i) => RELAID.includes(NAMES[i]) || test(`a journey saved in ${NAMES[i]} goes on from where it was`, () => {
  const st = resumed(JSON.stringify(old)), crystal = st.lv.checkpoints[1];
  assert.equal(st.lv.name, NAMES[i]);
  assert.deepEqual([st.ship.x, st.ship.y], [crystal.x, crystal.y], 'it wakes at its last crystal');
  assert.deepEqual(st.ff.map(f => f.status === ABOARD ? 1 : 0), old.ff, 'with its fireflies aboard');
  assert.deepEqual(JSON.parse(JSON.stringify(st.gems)), old.gems); assert.deepEqual(st.hold, old.hold);
  assert.deepEqual(st.waves.map(Number), old.waves); assert.equal(st.doorOpen.u, true);
  assert.equal(logLine(st.log), logLine(old.log), 'and its log');
}));

RELAID.forEach(name => test(`a journey saved in ${name}, which has since been laid out anew, starts that sea again, and keeps its gems, its hold and its log`, () => {
  const old = SAVES[NAMES.indexOf(name)], st = resumed(JSON.stringify(old));
  assert.equal(st.lv.name, name); assert.deepEqual([st.ship.x, st.ship.y], [st.lv.start.x, st.lv.start.y], 'it starts where the sea starts');
  assert.ok(st.ff.every(f => f.status !== ABOARD), 'with no fireflies aboard'); assert.ok(st.waves.every(w => !w)); assert.equal(st.doorOpen.u, false);
  assert.deepEqual(JSON.parse(JSON.stringify(st.gems)), old.gems); assert.deepEqual(st.hold, old.hold); assert.equal(logLine(st.log), logLine(old.log));
}));

// a save says "the second crystal", so a map that moves one cell puts an old ship somewhere else. Meant to change a sea? Then give its map.js a new `layout`, and put its new shape here
test('the seas have the shape that saves were made in', () => {
  const shape = sea => createHash('sha256').update(sea.map.join('\n')).digest('hex').slice(0, 12);
  assert.equal(LAYOUT, 2); assert.deepEqual(JOURNEY.slice(0, 5).map(sea => layoutOf(sea.id)), [3, 4, 4, 5, 3]);
  assert.deepEqual(JOURNEY.slice(0, 5).map(shape), ['ff07ce0ba542', '4baf26bc4de3', '093426a6a4da', 'd35457f19af1', '2dbd1907dc48']);
});

/* the Frozen Mere came out as a field with caves (layout 2), became one round lake (layout 3), and then the stands in the Winter Mother's hall were turned
   so that none is by its mouth (layout 4). No save of it is in the fixtures, which are older than it is */
for (const lay of [2, 3]) test(`a journey saved in the Frozen Mere as it was laid out before (layout ${lay}) starts that sea again, and keeps its gems, its hold and its log`, () => {
  const old = { sea: 'frozen-mere', lay, gems: [{ k: 'ice', tier: 2 }, null, { k: 'ember', tier: 1 }, null], hold: ['metal'], log: { heartwood: { t: 500, h: 2, d: 1, s: 3, k: 30, x: 1, f: 9, n: 9, when: 1 } }, cps: [1, 1], ff: Array(32).fill(1), waves: [1, 1, 1], cages: [], when: 1 };
  const st = resumed(JSON.stringify(old));
  assert.equal(layoutOf('frozen-mere'), 4); assert.equal(st.lv.name, 'The Frozen Mere'); assert.deepEqual([st.ship.x, st.ship.y], [st.lv.start.x, st.lv.start.y], 'it starts where the sea starts');
  assert.ok(st.ff.every(f => f.status !== ABOARD), 'with no fireflies aboard'); assert.ok(st.waves.every(w => !w)); assert.ok(st.pillars.every(p => !p.free));
  assert.deepEqual(JSON.parse(JSON.stringify(st.gems)), old.gems); assert.deepEqual(st.hold, old.hold); assert.equal(logLine(st.log), logLine(old.log));
});
