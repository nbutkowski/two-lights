import test from 'node:test';
import assert from 'node:assert/strict';
import { FIRST_SEA, SEA_COUNT, isSea, nextSea, seaDef, seaNumber } from '../../ship/content/journey.js';

test('a crew crosses the seas one after another, and after the last there is none', () => {
  const crossed = []; for (let sea = FIRST_SEA; sea; sea = nextSea(sea)) { crossed.push(sea); assert.equal(seaNumber(sea), crossed.length); assert.equal(seaDef(sea).id, sea); }
  assert.equal(crossed.length, SEA_COUNT); assert.deepEqual(crossed.slice(0, 5), ['shallows', 'warrens', 'undertow', 'night-sea', 'heartwood']);
});

test('a name that is no sea is no sea', () => { for (const id of ['', 'nowhere', 0, undefined, null, 'constructor']) assert.equal(isSea(id), false, String(id)); });
