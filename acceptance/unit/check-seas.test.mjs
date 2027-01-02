import test from 'node:test';
import assert from 'node:assert/strict';
import { sharedNames, wrongWithMap, wrongWithSea } from '../check-seas.mjs';
import shallows from '../../ship/content/seas/shallows/sea.js';
import warrens from '../../ship/content/seas/warrens/sea.js';

const broken = more => wrongWithSea({ ...shallows, ...more }).join();
test('a whole sea has nothing wrong with it', () => { assert.deepEqual(wrongWithSea(shallows), []); assert.deepEqual(sharedNames([shallows, warrens]), []); });

test('a name that leads nowhere is found', () => {
  assert.match(broken({ guardian: 'kraken' }), /kraken/); assert.match(broken({ id: 'The Sea' }), /id/); assert.match(broken({ palette: {} }), /sky/);
  assert.match(broken({ map: { ...shallows.map, caves: [{ cave: 'attic', side: 'L', at: .5 }] } }), /attic/);
  assert.match(broken({ story: { ...shallows.story, start: [[1, ['nobody-wrote-this']]] } }), /nobody-wrote-this/); assert.match(broken({ story: { ...shallows.story, after: 'nest9' } }), /nest9/);
  assert.match(broken({ story: { ...shallows.story, wno: [] } }), /wno/); assert.match(broken({ lines: { x: ['parrot', 'Hello.'] } }), /parrot/);
});

test('a gem, a station or an action that does not exist is found', () => {
  assert.match(broken({ gemKinds: ['salt'] }), /salt/); assert.match(broken({ gemKinds: ['comet'] }), /comet/); assert.match(broken({ stations: [0] }), /two or more/); assert.match(broken({ stations: [0, 7] }), /two or more/);
  assert.match(broken({ actions: { shield: 'sneeze' } }), /sneeze/); assert.match(broken({ stations: [0, 1], actions: { shield: 'dash' } }), /does not have/);
});

test('a firefly behind rock, a door with no beacon and a sea with no nest are found', () => {
  assert.deepEqual(wrongWithMap(['#######', '#NB.fS#', '#######']), []);
  assert.match(wrongWithMap(['#######', '#NBS#f#', '#######']).join(), /no way to the firefly at 5,1/);
  assert.match(wrongWithMap(['#######', '#NBfSU#', '#######']).join(), /'u' and door 'U'/);
  assert.match(wrongWithMap(['#######', '#.BfS?#', '#######']).join(), /means nothing.*no nest/);
});

test('a door whose beacon is behind it is found, and one behind another door is not', () => {
  assert.match(wrongWithMap(['########', '#NBfSUu#', '########']).join(), /door 'U' can never be opened/);
  assert.deepEqual(wrongWithMap(['##########', '#NBfSvVuU#', '##########']), []);
});

test('two seas may not share a line', () => { assert.match(sharedNames([shallows, { ...warrens, lines: shallows.lines }]).join(), /both have the line/); });
