import test from 'node:test';
import assert from 'node:assert/strict';
import { pushIsDue, pushMessage, readPushMessage, stillHeld, timesTold } from '../../ship/app/push.js';

const push = { x: .5, y: 0, h: 1, d: 0 };

test('a push survives the trip to the other device', () => { assert.deepEqual(readPushMessage(pushMessage({ x: 1 / 3, y: -1, h: 1, d: 0 }), 7), { x: .33, y: -1, h: 1, d: 0, at: 7 }); });

test('nonsense from another device becomes a push the rules can take', () => {
  assert.deepEqual(readPushMessage({ x: 900, y: 'left', h: 'yes' }, 0), { x: 1, y: 0, h: 1, d: 0, at: 0 }); assert.equal(readPushMessage({ x: NaN }, 0).x, 0);
});

test('a push not repeated for 1.2 seconds has been let go', () => {
  const held = { ...push, at: 1000 }; assert.equal(stillHeld(held, 2199), held); assert.equal(stillHeld(held, 2200).x, 0); assert.equal(stillHeld(null, 0).x, 0);
});

test('a changed push goes out at once, but not in a flood; an unchanged one is repeated', () => {
  const moved = { ...push, x: 1 };
  assert.equal(pushIsDue(push, null, 1000, 0), true); assert.equal(pushIsDue(moved, push, 40, 3), true); assert.equal(pushIsDue(moved, push, 20, 3), false);
  assert.equal(pushIsDue({ ...push }, push, 300, 3), false); assert.equal(pushIsDue({ ...push }, push, 401, 3), true);
});

test('a changed push is said three times, since one may be lost', () => {
  let told = 3, last = push, sent = 0; const moved = { ...push, x: 1 };
  for (let i = 0; i < 8; i++) if (pushIsDue(moved, last, 40, told)) { told = timesTold(moved, last, told); last = moved; sent++; }
  assert.equal(sent, 3);
});

test('a dash is said for as long as it is asked for, so a short gap in the link does not swallow it', () => {
  const dash = { x: 1, y: 0, h: 1, d: 1 }; assert.equal(pushIsDue(dash, dash, 40, 9), true); assert.equal(pushIsDue(dash, dash, 10, 9), false, 'no more often than any other');
  assert.equal(pushIsDue({ ...dash, d: 0 }, { ...dash, d: 0 }, 40, 9), false);
});
