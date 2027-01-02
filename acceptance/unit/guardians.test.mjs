/* The few words every guardian's rules share. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { guardianOf, isGuardian, kindOf } from '../../ship/content/shadows.js';
import { riseBoss, still } from '../../ship/rules/combat.js';
import { hostView } from '../../ship/rules/snapshot.js';
import { calmSea } from './sea.mjs';

test('a sea has no guardian until it rises, and then the rules and what a player sees both find the same one', () => {
  const st = calmSea('undertow'); assert.equal(guardianOf(st), undefined);
  const e = riseBoss(st); assert.equal(guardianOf(st), e); assert.ok(isGuardian(e)); assert.equal(guardianOf(hostView(st)).id, e.id);
  assert.ok(st.enemies.filter(z => z.of === e.id).every(z => !isGuardian(z)), 'its limbs are not guardians');
});

test('a guardian can be asked for by what is true of it', () => {
  const st = calmSea('undertow'), e = riseBoss(st); assert.equal(guardianOf(st, z => kindOf(z).turns), e); assert.equal(guardianOf(st, z => !z.lurk), undefined);
});

test('a shadow told to be still wants to go nowhere, and stops at once', () => {
  const go = { tx: 1, ty: -1, lock: false }; still(go); assert.deepEqual(go, { tx: 0, ty: 0, lock: true });
});
