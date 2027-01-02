/* Who gets which place at a TV, or with a host, when a phone calls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeFor } from '../../engine/seats.js';

const NOW = 100_000, link = (pass, silent) => ({ pass, heardAt: NOW - silent }), place = (links, pass, last) => placeFor(links, pass, NOW, last);

test('a new phone gets the first free place', () => { assert.equal(place([null, null], 'a'), 0); assert.equal(place([link('a', 100), null], 'b'), 1); });
test('a phone that comes back gets its own place, not the free one', () => { assert.equal(place([link('a', 1500), null], 'a'), 0); assert.equal(place([null, link('b', 1500)], 'b'), 1); });
test('a phone back so soon that its old link may still be good waits a moment', () => { assert.equal(place([link('a', 300), null], 'a'), -1); });
test('two pages on one phone are two players', () => { assert.equal(place([link('a', 300), null], 'a', true), 1); });
test('a phone put away keeps its place while there is another', () => { assert.equal(place([link('a', 60_000), null], 'b'), 1); });
test('with no place free, a new phone gets that of a quiet one, and never that of one who is playing', () => {
  assert.equal(place([link('a', 100), link('b', 2500)], 'c'), 1); assert.equal(place([link('a', 100), link('b', 1500)], 'c'), -1); assert.equal(place([link('a', 100)], 'c', true), -1);
});
test('a phone that does not say who it is is a new one', () => { assert.equal(place([link('', 1500), null], ''), 1); });
