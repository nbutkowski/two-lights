/* What a gem or an action does is its own entry in content and rules. So a new one is an entry, and a sea says which it has. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, actionAt, actionRest } from '../../ship/content/actions.js';
import { COMBOS, GEMS } from '../../ship/content/gems.js';
import { seaDef } from '../../ship/content/journey.js';
import { STATION } from '../../ship/content/tuning.js';
import { ACTS } from '../../ship/rules/actions.js';
import { HELMS, LIGHTS, SHIELDS } from '../../ship/rules/gems.js';
import { crewWork } from '../../ship/rules/ship.js';
import { fitGem, setStation } from '../../ship/rules/stations.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, heard, quietSea, still } from './sea.mjs';

const tap = { ...still, d: 1 };
function withEntry(where, name, entry, body) { where[name] = entry; try { body(); } finally { delete where[name]; } }

test('every gem and action in the rules is one that content knows', () => {
  for (const [at, moves] of Object.entries({ helm: HELMS, light: LIGHTS, shield: SHIELDS })) for (const k of Object.keys(moves)) assert.ok(GEMS[k] && GEMS[k][at], `${k} at the ${at}`);
  assert.deepEqual(Object.keys(ACTS).sort(), Object.keys(ACTIONS).sort());
  for (const [k, c] of Object.entries(COMBOS)) assert.ok(c[c.at], `${k} does nothing at its ${c.at}`);
});

test('a sea can give a station an action of its own, which then has to rest', () => withEntry(ACTIONS, 'wave', { word: 'Wave', hint: 'wave', every: 2, col: '#fff', rgb: '255,255,255' }, () => withEntry(ACTS, 'wave', st => { st.events.push({ e: 'wave' }); return true; }, () => {
  const st = quietSea(); st.crew[1].station = STATION.SHIELD;
  crewWork(st, [still, tap], DT); assert.deepEqual(heard(st), []);
  st.lv.actions = { shield: 'wave' }; assert.equal(actionAt(st.lv, st.gems, STATION.SHIELD).word, 'Wave');
  crewWork(st, [still, tap], DT); crewWork(st, [still, tap], DT); assert.deepEqual(heard(st), ['wave']); assert.equal(actionRest(st.ship, STATION.SHIELD), 2);
  step(st, [still, still], DT); assert.ok(actionRest(st.ship, STATION.SHIELD) < 2);
})));

test('a gem’s own action comes before the sea’s', () => {
  const st = quietSea(); st.lv.actions = { helm: 'dash' }; st.gems[STATION.HELM] = { k: 'phoenix', tier: 2, mix: { ember: 1, mire: 1 } };
  assert.equal(actionAt(st.lv, st.gems, STATION.HELM).id, 'blaze');
});

test('nobody can stand at a station the sea does not have, or fit a gem there', () => {
  const st = quietSea(); st.lv.stations = [STATION.HELM, STATION.FRONT_LIGHT]; st.hold = ['ember'];
  setStation(st, 1, STATION.SHIELD); assert.equal(st.crew[1].station, STATION.FRONT_LIGHT);
  assert.equal(fitGem(st, 'ember', STATION.SHIELD), false); assert.deepEqual(st.hold, ['ember']);
});

test('the crew starts where the sea has stations, and keeps its places where it can', () => {
  const where = crew => newState('shallows', crew).crew.map(c => c.station), at = (...s) => s.map(station => ({ station, travel: 0 }));
  assert.deepEqual(where(), [0, 1]); assert.deepEqual(where(at(3, 0)), [3, 0]); assert.deepEqual(where(at(2, -1)), [2, -1]);
  const def = seaDef('shallows'); def.stations = [STATION.HELM, STATION.SHIELD]; try { assert.deepEqual(where(), [0, 3]); assert.deepEqual(where(at(1, 0)), [3, 0]); } finally { delete def.stations; }
});

test('two kinds that make nothing together leave the station and the hold as they were', () => withEntry(GEMS, 'salt', { name: 'Salt', col: '#fff', rgb: '255,255,255' }, () => {
  const st = quietSea(); st.gems[STATION.HELM] = { k: 'ember', tier: 1 }; st.hold = ['salt'];
  assert.equal(fitGem(st, 'salt', STATION.HELM), false); assert.deepEqual(st.hold, ['salt']); assert.deepEqual(st.gems[STATION.HELM], { k: 'ember', tier: 1 }); assert.deepEqual(heard(st), ['toast']);
}));
