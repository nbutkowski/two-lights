import test from 'node:test';
import assert from 'node:assert/strict';
import { wrongWithMap } from '../check-seas.mjs';
import { CAVES } from '../../ship/content/caves.js';
import { composePicture } from '../../ship/content/picture.js';

const PICTURES = Object.fromEntries(Object.entries(CAVES).map(([id, cave]) => [id, cave.map.map(r => r.replace(/[^#]/g, '.'))]));
const sea = more => composePicture({ seed: 1, use: 'style', picture: PICTURES.shallows, across: 26, down: 32, fireflies: 12, crystals: 4, moss: 3, waves: 'wwwbwbbpbp', gems: 'ME', ...more });
const count = (map, ch) => map.join('').split(ch).length - 1;

test('a sea made from any picture can be crossed, whatever the dice', () => {
  for (const use of ['style', 'shape']) for (const [id, picture] of Object.entries(PICTURES)) for (let seed = 1; seed <= 15; seed++) {
    const map = sea({ use, picture, seed }); assert.deepEqual(wrongWithMap(map), [], `${use} ${id} ${seed}`); assert.ok(count(map, 'f') >= 8, `${use} ${id} ${seed}: only ${count(map, 'f')} fireflies`);
  }
});

test('the same picture and dice give the same sea, and other dice another', () => { assert.deepEqual(sea(), sea()); assert.notDeepEqual(sea(), sea({ seed: 2 })); });

test('a picture with no water, or no rock, is still a sea', () => {
  for (const use of ['style', 'shape']) for (const ch of '#.') assert.deepEqual(wrongWithMap(sea({ use, picture: Array(12).fill(ch.repeat(12)) })), [], use + ch);
});
