/* The rules on their own, without a browser: thousands of seconds of careless play in a few real ones. `npm run test:rules`, and RULES_SEED=7 for other dice */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOURNEY } from '../ship/content/journey.js';
import { COMBOS, GEM_KINDS } from '../ship/content/gems.js';
import { newState } from '../ship/rules/state.js';
import { step } from '../ship/rules/step.js';
import { riseBoss } from '../ship/rules/combat.js';
import { fitGem, setStation, unfitGem } from '../ship/rules/stations.js';
import { sceneSkip } from '../ship/rules/story.js';
import { isSolid } from '../ship/rules/sea.js';
import { snapshot, guestView, hostView } from '../ship/rules/snapshot.js';
import { copilot } from '../ship/rules/copilot.js';
import { parseLevel } from '../ship/rules/sea.js';
import { CELL } from '../ship/content/tuning.js';

const SEED = +(process.env.RULES_SEED || 1), dice = seed => { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// every number in the sea is a number
function badNumber(x, path = 'state', seen = new Set()) {
  if (typeof x === 'number') return Number.isNaN(x) ? path : ''; if (!x || typeof x !== 'object' || seen.has(x) || path === 'state.lv') return ''; seen.add(x);
  for (const k in x) { const bad = badNumber(x[k], `${path}.${k}`, seen); if (bad) return bad; } return '';
}
const inRock = (st, o) => isSolid(st, Math.floor(o.x / CELL), Math.floor(o.y / CELL));

for (let idx = 0; idx < JOURNEY.length; idx++) test(`sea ${idx + 1} survives careless play`, () => {
  for (let run = 0; run < 6; run++) {
    const r = Math.random = dice(SEED * 1000 + idx * 100 + run), pick = xs => xs[Math.floor(r() * xs.length)], st = newState(JOURNEY[idx].id), kinds = ['wisp', 'hunter', 'spitter', 'magpie'], push = [{ x: 0, y: 0, h: 0, d: 0 }, { x: 0, y: 0, h: 0, d: 0 }]; let stuck = 0;
    copilot.reset();
    for (let f = 0; f < 60 * 60; f++) {
      if (st.scene.length) sceneSkip(st);
      if (f % 40 === 0) { const a = r() * 7, m = r(); push[0] = { x: Math.cos(a) * m, y: Math.sin(a) * m, h: r() < .7 ? 1 : 0, d: r() < .3 ? 1 : 0 }; }
      if (f % 90 === 0) setStation(st, 0, Math.floor(r() * 4));
      if (f % 150 === 0) { while (st.hold.length < 3) st.hold.push(pick(GEM_KINDS)); fitGem(st, pick(st.hold), Math.floor(r() * 4)); if (r() < .2 && st.gems[0]) unfitGem(st, 0, st.gems[0].mix ? Object.keys(st.gems[0].mix)[0] : st.gems[0].k); }
      if (f % 60 === 0) st.queue.push({ type: pick(kinds), t: 0 });
      if (f % 400 === 399 && !st.arenaClosed) { const to = pick([...st.ff, ...st.lv.gems, ...st.lv.checkpoints, ...st.lv.beacons].filter(p => !inRock(st, p))); st.ship.x = to.x; st.ship.y = to.y; }   // carried to open water somewhere else. Not out of a closed ring: the roots would haul it back, into whatever is there
      if (run % 2 && f === 1200) { st.bossSpawned = true; riseBoss(st); }
      if (run % 2 && f > 1200 && f % 600 === 0) { const b = st.enemies.find(e => e.type === 'boss'); if (b) { b.lurk = false; b.hp *= .4; } }
      step(st, [push[0], copilot.update(st, 1 / 60)], 1 / 60);
      if (f % 20 === 0) {
        assert.equal(badNumber(st), '', `run ${run}, second ${(f / 60).toFixed(1)}`);
        stuck = inRock(st, st.ship) ? stuck + 1 : 0; assert.ok(stuck < 6, `run ${run}, second ${(f / 60).toFixed(1)}: the ship is inside the rock at ${st.ship.x.toFixed()},${st.ship.y.toFixed()}`);
        for (const e of st.enemies) assert.ok(e.x > -500 && e.y > -500 && e.x < st.lv.W + 500 && e.y < st.lv.H + 500, `run ${run}, second ${(f / 60).toFixed(1)}: a ${e.type} left the sea`);
        for (const k of ['enemies', 'bullets', 'blobs', 'chunks', 'slime', 'webs', 'torches', 'drops']) assert.ok(st[k].length < 200, `${k} pile up: ${st[k].length}`);
      }
      st.events.length = 0; if (st.phase !== 'play') break;
    }
  }
});

test('a guest draws the same sea as the host', () => {
  Math.random = dice(SEED); const st = newState('undertow'); for (let f = 0; f < 600; f++) { sceneSkip(st); step(st, [{ x: 1, y: .2, h: 1, d: 0 }, { x: 0, y: -1, h: 1, d: 0 }], 1 / 60); }
  const wire = JSON.parse(JSON.stringify(snapshot(st, 0, 0))), host = hostView(st), guest = guestView({ lv: parseLevel('undertow'), sea: 'undertow', snaps: [{ t: 0, at: 0, s: wire }] }, 1000);
  assert.deepEqual(Object.keys(host).filter(k => k !== 'boss' && !(k in guest)), [], 'the host draws something a guest is never told');
  for (const k of ['sea', 'phase', 'nestOpen', 'bossDead', 'dim']) assert.equal(guest[k] ?? null, host[k] ?? null, k);
  assert.ok(Math.abs(guest.ship.x - host.ship.x) < .1); assert.equal(guest.enemies.length, host.enemies.length); assert.equal(guest.ff.length, host.ff.length);
  assert.deepEqual(Object.keys(host.ship).filter(k => !(k in guest.ship)), []);
});

test('every pair of gems makes its combo, at every station', () => {
  assert.ok(Object.keys(COMBOS).length); for (let s = 0; s < 4; s++) for (const a of GEM_KINDS) for (const b of GEM_KINDS) {
    const st = newState('shallows'); st.hold = [a, b]; fitGem(st, a, s); fitGem(st, b, s); assert.ok(st.gems[s], `${a} + ${b} at station ${s}`); assert.equal(st.hold.length, 0); assert.equal(!!st.gems[s].mix, a !== b);
  }
});
