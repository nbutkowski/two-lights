/* When in the host's time the guest's picture is. Snapshots leave evenly and come unevenly; what moves evenly there should move evenly here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../engine/math.js';
import { playoutClock } from '../../ship/app/playout.js';

// a host whose clock is `ahead` ms from the guest's sends a snapshot every `every` ms; way(t, roll) is how long that one takes, or null when it is lost. Gives each picture: the guest's time, and the host's time it shows
function watch({ every = 50, seconds = 20, ahead = 5000, way }) {
  const roll = dice(3), clock = playoutClock(), coming = [], seen = []; let newest = -1;
  for (let t = 0; t < seconds * 1000; t += every) { const w = way(t, roll); if (w !== null) coming.push({ at: t + ahead, comes: t + w }); }
  coming.sort((a, b) => a.comes - b.comes);
  for (let now = 0; now < seconds * 1000; now += 1000 / 60) {
    while (coming.length && coming[0].comes <= now) { const c = coming.shift(); if (c.at > newest) { newest = c.at; clock.came(c.at, now); } }
    if (newest >= 0) seen.push({ now, shows: Math.min(clock.when(now), newest), behind: now + ahead - clock.when(now) });   // past the newest there is nothing to show
  }
  return seen;
}
const after = (seen, ms) => seen.filter(s => s.now > ms), paces = seen => seen.slice(1).map((s, i) => (s.shows - seen[i].shows) / (1000 / 60)), mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const uneven = seen => Math.sqrt(mean(paces(seen).map(p => (p - 1) ** 2))), behind = seen => mean(seen.map(s => s.behind));

test('on an even link the picture moves evenly, and is no further behind than it was', () => { const seen = after(watch({ way: () => 40 }), 3000); assert.ok(uneven(seen) < .01); assert.ok(behind(seen) < 40 + 80, `${behind(seen).toFixed(0)} ms`); });

test('when snapshots come unevenly, the picture still moves evenly', () => {
  for (const jitter of [20, 50, 100]) { const seen = after(watch({ way: (t, roll) => 40 + roll() * jitter }), 3000); assert.ok(uneven(seen) < .12, `0 to ${jitter} ms: uneven by ${(100 * uneven(seen)).toFixed(0)}%`); assert.ok(behind(seen) < 40 + jitter + 75, `${behind(seen).toFixed(0)} ms behind`); }
});

test('the picture never goes back', () => { const seen = watch({ way: (t, roll) => roll() < .1 ? null : 40 + roll() * 150 }); assert.ok(paces(seen).every(p => p > -1e-6)); });

test('a link that turns slow, and quick again, is followed: the picture is not left far behind', () => {
  const seen = watch({ seconds: 30, way: t => t > 8000 && t < 16000 ? 240 : 40 });
  const pace = paces(after(seen, 9000).filter(s => s.now < 15000)); assert.ok(pace.every(p => p > .8), 'it moves on while the link is slow'); assert.ok(behind(after(seen, 25000)) < 120, `${behind(after(seen, 25000)).toFixed(0)} ms`);
});

test('one burst of loss is a short stop, and not a jump', () => {
  const seen = after(watch({ way: t => t > 8000 && t < 8300 ? null : 40 }), 3000), p = paces(seen); assert.ok(Math.max(...p) < 3, `${Math.max(...p).toFixed(1)} times as fast`);
});

test('a TV sends half as often, and that is even too', () => { assert.ok(uneven(after(watch({ every: 100, way: () => 20 }), 3000)) < .01); });

test('a host that was away for a minute, or is another one, is followed at once', () => {
  const clock = playoutClock(); for (let t = 0; t < 2000; t += 50) { clock.came(t, t + 40); clock.when(t + 45); }
  for (let t = 62_000; t < 62_400; t += 50) { clock.came(t, t + 40); clock.when(t + 45); } assert.ok(62_390 - clock.when(62_435) < 200);
  for (let t = 62_500; t < 63_000; t += 50) { clock.came(t - 60_000, t + 40); clock.when(t + 45); } const late = 2950 - clock.when(63_000); assert.ok(late > -60 && late < 200, `${late}`);
});
