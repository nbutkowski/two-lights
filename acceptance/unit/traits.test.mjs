/* The rules ask what is true of a shadow, never for one by name. So a new kind is whatever its line in content says it is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { damageEnemy, spawnEnemy } from '../../ship/rules/combat.js';
import { moveShadows } from '../../ship/rules/shadows.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, heard, quietSea, still } from './sea.mjs';

// a kind nobody has met, for as long as one test
function withKind(traits, body) { ETYPES.stranger = { r: 20, hp: 10, speed: 0, ...traits }; try { body(); } finally { delete ETYPES.stranger; } }
const near = st => { const e = spawnEnemy(st, 'stranger', st.ship.x + 200, st.ship.y); e.hp = 10; return e; };

test('a new shadow with a shell shrugs off shots until it is cracked', () => withKind({ shell: true }, () => {
  const st = quietSea(), e = near(st); damageEnemy(st, e, 1); assert.ok(Math.abs(e.hp - 9.88) < 1e-9); e.crack = 1; damageEnemy(st, e, 1); assert.ok(Math.abs(e.hp - 8.88) < 1e-9);
}));

test('a new shadow with a maw drags the ship in while it is open', () => withKind({ maw: { pull: 300, reach: 500 } }, () => {
  const st = quietSea(), e = near(st); e.mode = 'closed'; step(st, [still, still], DT); assert.ok(Math.abs(st.ship.vx) < 1e-6); e.mode = 'open'; step(st, [still, still], DT); assert.ok(st.ship.vx > 1);
}));

test('a new shadow goes with a bang if it is big, and without one if it is not', () => { for (const big of [true, undefined]) withKind({ big }, () => {
  const st = quietSea(), e = near(st); e.hp = 0; moveShadows(st, { dt: DT, ship: st.ship, followers: [] }); assert.deepEqual(heard(st), ['pop']); assert.equal(st.events[0].big, !!big);
}); });

test('what a guardian’s fall brings is its own business, whichever sea it is in', () => {
  const fall = (sea, kind) => { const st = newState(sea); st.enemies.length = 0; const e = spawnEnemy(st, 'boss', st.ship.x + 400, st.ship.y); e.variant = kind; e.hp = 0; if (BOSS_DEF[kind].heart) e.heart = 1; for (let t = 0; t <= (BOSS_DEF[kind].falls || 0) + .1 && st.phase === 'play'; t += DT) moveShadows(st, { dt: DT, ship: st.ship, followers: [] }); return st.phase; };   // one that goes under slowly is given the time
  for (const [kind, { ending }] of Object.entries(BOSS_DEF)) assert.equal(fall('warrens', kind), ending ? ending.phase : 'play', kind);
});
