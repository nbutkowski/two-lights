/* What a phone keeps, and what becomes of it when the browser will not keep anything. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { keep, readKept, renameKept } from '../../engine/kept.js';

// a browser that keeps things, and may be full or closed altogether
function browser(t, { full = false, shut = false, holds = {} } = {}) {
  const kept = new Map(Object.entries(holds)), no = () => { throw new Error('not here'); };
  const storage = { getItem: k => kept.has(k) ? kept.get(k) : null, setItem: (k, v) => { if (full) no(); kept.set(k, v); }, removeItem: k => { kept.delete(k); } };
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: () => shut ? no() : storage });
  t.after(() => { if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage; }); return kept;
}

test('what was kept is there the next time, until it is forgotten', t => {
  browser(t); assert.equal(readKept('map'), null); assert.equal(keep('map', 'away'), true); assert.equal(readKept('map'), 'away'); keep('map', null); assert.equal(readKept('map'), null);
});

test('in a browser that keeps nothing the game goes on, and knows that nothing was kept', t => {
  browser(t, { shut: true }); assert.equal(readKept('map'), null); assert.equal(keep('map', 'away'), false); renameKept('save', 'save-0');
});

test('a save under its old name moves to the new one', t => { const kept = browser(t, { holds: { save: 'a journey' } }); renameKept('save', 'save-0'); assert.deepEqual([...kept], [['save-0', 'a journey']]); });

test('a save under its old name is not put over a newer one', t => { const kept = browser(t, { holds: { save: 'old', 'save-0': 'new' } }); renameKept('save', 'save-0'); assert.deepEqual([...kept], [['save-0', 'new']]); });

test('a save is not lost when the phone is too full to move it', t => { const kept = browser(t, { full: true, holds: { save: 'a journey' } }); renameKept('save', 'save-0'); assert.equal(kept.get('save'), 'a journey'); });
