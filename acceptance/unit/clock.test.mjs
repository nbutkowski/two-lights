/* The time each picture stands for. Safari tells the time in whole milliseconds, and a sixtieth of a second is not one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../engine/math.js';
import { evenClock } from '../../engine/clock.js';

// pictures on a screen of so many a second, as the frame loop sees them: how many sixtieths of a second the sea moves on in each
function sail(hz, seconds, { rounded = true, wobble = .3 } = {}) {
  const roll = dice(4), even = evenClock(), steps = []; let last = 0, left = 0;
  for (let i = 1; i < hz * seconds; i++) {
    const at = i * 1000 / hz + (roll() - .5) * 2 * wobble, now = rounded ? Math.round(at) : at, gap = now - last; if (gap < 14) continue;
    last = now; left += even(gap) / 1000; let n = 0; while (left >= 1 / 60 - 1e-6) { left -= 1 / 60; n++; } steps.push(n);
  }
  return { steps, odd: steps.filter(n => n !== 1).length / steps.length, played: steps.reduce((a, b) => a + b, 0) / 60 };
}

test('in Safari the sea moves on by the same amount in every picture', () => {
  assert.equal(sail(60, 60).odd, 0); assert.equal(sail(120, 60).odd, 0); assert.equal(sail(60, 60, { rounded: false, wobble: 1 }).odd, 0);
});

test('a minute is a minute, whatever the screen', () => { for (const hz of [30, 50, 59, 60, 61, 70, 75, 90, 120, 144]) { const { played } = sail(hz, 60); assert.ok(Math.abs(played - 60) < .1, `${hz} a second: ${played.toFixed(2)} s`); } });

test('a slow picture is as long as it was', () => { const even = evenClock(); assert.equal(even(25), 25); assert.equal(even(42), 42); assert.ok(Math.abs(even(33) - 1000 / 30) < .01); });
