/* What is rooted stays where it is, and is not pushed by what hits it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnEnemy } from '../../ship/rules/combat.js';
import { flyBullets } from '../../ship/rules/shots.js';
import { DT, quietSea } from './sea.mjs';

test('shots do not push a rooted shadow: its speed would pile up, and a copilot that leads its target would aim further off with every hit', () => {
  const st = quietSea(), e = spawnEnemy(st, 'barnacle', st.ship.x + 200, st.ship.y); e.hp = 1e6;
  for (let i = 0; i < 40; i++) { st.bullets.push({ id: st.nextId++, x: e.x - 5, y: e.y, vx: 580, vy: 0, a: 0, life: 1, k: '' }); flyBullets(st, DT); }
  assert.equal(e.vx, 0); assert.ok(e.hp < 1e6, 'the shots did not land');
  const loose = spawnEnemy(st, 'spitter', st.ship.x - 200, st.ship.y); loose.hp = 1e6; st.bullets.push({ id: st.nextId++, x: loose.x - 5, y: loose.y, vx: 580, vy: 0, a: 0, life: 1, k: '' }); flyBullets(st, DT);
  assert.ok(loose.vx > 0, 'a shadow that is not rooted is still pushed');
});
