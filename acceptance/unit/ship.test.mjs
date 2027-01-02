import test from 'node:test';
import assert from 'node:assert/strict';
import { crewWork, moveShip } from '../../ship/rules/ship.js';
import { adiff } from '../../engine/math.js';
import { SHIP_MAX, STATION } from '../../ship/content/tuning.js';
import { DT, heard, quietSea, still } from './sea.mjs';

const right = { ...still, x: 1 }, gem = (k, tier = 1) => ({ k, tier });

test('the helm flies the ship the way it is pushed, and says it is held', () => {
  const st = quietSea(); st.crew[0].station = STATION.HELM;
  assert.equal(crewWork(st, [right, still], DT).helm, true); assert.ok(st.ship.vx > 0); assert.equal(st.ship.vy, 0);
  assert.equal(crewWork(st, [still, still], DT).helm, false);
});

test('a hand still walking to its station does nothing', () => {
  const st = quietSea(); st.crew[0] = { station: STATION.HELM, travel: .5 };
  assert.equal(crewWork(st, [right, still], DT).helm, false); assert.equal(st.ship.vx, 0);
});

test('only a helm with an ember in it dashes, and not twice in a row', () => {
  const st = quietSea(), dash = { ...right, d: 1 };
  crewWork(st, [dash, still], DT); assert.equal(st.stats.dashes, 0);
  st.gems[0] = gem('ember'); crewWork(st, [dash, still], DT); crewWork(st, [dash, still], DT); assert.equal(st.stats.dashes, 1); assert.ok(st.ship.dashCool > 0);
});

test('a light fires while held and rests between shots', () => {
  const st = quietSea(), held = { ...still, h: 1 };
  crewWork(st, [still, still], DT); assert.equal(st.bullets.length, 0);
  crewWork(st, [still, held], DT); crewWork(st, [still, held], DT); assert.equal(st.bullets.length, 1); assert.deepEqual(heard(st), ['shoot']);
});

test('a stone in a light fires a spread, wider with each tier', () => {
  for (const tier of [1, 2, 3]) { const st = quietSea(); st.gems[1] = gem('metal', tier); crewWork(st, [still, { ...still, h: 1 }], DT); assert.equal(st.bullets.length, 3 + tier); }
});

test('the shield turns toward the push no faster than it can', () => {
  const st = quietSea(); st.crew[1].station = STATION.SHIELD; const was = st.ship.shieldA;
  assert.equal(crewWork(st, [still, right], DT).shield, true); assert.ok(st.ship.shieldA > was && st.ship.shieldA - was < .1);
  assert.equal(crewWork(st, [still, still], DT).shield, false);
});

// the ship heads right and is pushed down, so it comes round; a second of that
const comeRound = (st, hands) => { st.ship.a = 0; for (let i = 0; i < 60; i++) { st.ship.vx = 0; st.ship.vy = 200; moveShip(st, DT, hands); } };

test('a shield left alone comes round with the ship, on whichever side it was put', () => {
  for (const side of [0, 1.2, Math.PI]) {
    const st = quietSea(); st.ship.shieldA = side; comeRound(st, { helm: true, shield: false });
    assert.ok(adiff(st.ship.a, 0) > 1, 'the ship came round'); assert.ok(Math.abs(adiff(st.ship.shieldA, st.ship.a + side)) < 1e-6, `a shield put ${side} from the bow is still there`);
  }
});

test('a shield a hand is turning stays where the hand points it while the ship comes round', () => {
  const st = quietSea(); st.ship.shieldA = 0; comeRound(st, { helm: true, shield: true });
  assert.ok(adiff(st.ship.a, 0) > 1); assert.equal(st.ship.shieldA, 0);
});

test('a ship nobody steers coasts to a stop, and one going too fast is slowed', () => {
  const st = quietSea(); st.ship.vx = 100; moveShip(st, DT, { helm: false }); assert.ok(st.ship.vx < 100 && st.ship.vx > 90);
  st.ship.vx = 5000; moveShip(st, DT, { helm: true }); assert.ok(st.ship.vx <= SHIP_MAX * 1.35 + 1e-6);
});

test('a flytrap at the helm leaves dew behind a moving ship', () => {
  const st = quietSea(); st.gems[0] = gem('mire'); st.ship.vx = 100; moveShip(st, DT, { helm: true }); assert.equal(st.slime.length, 1);
});
