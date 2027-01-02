import test from 'node:test';
import assert from 'node:assert/strict';
import { COMBOS, GEMS, stationKind } from '../../ship/content/gems.js';
import { fittedWords, gemTitle, offerWords } from '../../ship/app/gem-words.js';

test('every gem says in one short line what it does wherever it can go', () => {
  for (const [k, g] of Object.entries(GEMS)) for (const at of COMBOS[k] ? [COMBOS[k].at] : ['helm', 'light', 'shield']) {
    assert.ok(g[at].says, `${k} at the ${at} says nothing`); assert.ok(g[at].says.length <= 64, `${k} at the ${at} takes more than a line: ${g[at].says.length}`);
  }
});

test('a station says what is in it, and how strong', () => {
  assert.equal(gemTitle({ k: 'ember', tier: 2 }), 'Ember II'); assert.equal(gemTitle({ k: 'phoenix', tier: 2, mix: { ember: 1, mire: 1 } }), 'Phoenix'); assert.equal(gemTitle({ k: 'phoenix', tier: 3, mix: { ember: 2, mire: 1 } }), 'Phoenix II');
  assert.equal(fittedWords({ k: 'ember', tier: 1 }, 3), GEMS.ember.shield.says); assert.equal(fittedWords(null, 3), '');
});

test('a gem in the hand says what it would make at each station', () => {
  assert.equal(offerWords(null, 'ember', 0), `Ember I: ${GEMS.ember.helm.says}`);
  assert.equal(offerWords({ k: 'mire', tier: 1 }, 'ember', 0), `Phoenix: ${GEMS.phoenix.helm.says}`);
  assert.equal(offerWords({ k: 'ember', tier: 3 }, 'ember', 1), 'Ember is already at full strength there');
  assert.equal(offerWords({ k: 'ice', tier: 1 }, 'ember', 3), 'Ice and Ember make nothing together there');
  assert.equal(stationKind(3), 'shield');
});
