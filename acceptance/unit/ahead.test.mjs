/* The guest's own hand, answered at once: a host and a guest with a slow link between them, both in Node. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { adiff } from '../../engine/math.js';
import { handAhead } from '../../ship/app/ahead.js';
import { guestView, snapshot } from '../../ship/rules/snapshot.js';
import { parseLevel } from '../../ship/rules/sea.js';
import { step } from '../../ship/rules/step.js';
import { dice, quietSea, still } from './sea.mjs';

const MS = 1000 / 60, WAY = 60;   // the link: 60 ms each way
// sail for a while. thumb(t) is the guest's. Gives, for every picture, what the guest saw, what it would have been shown, and the host's ship once it had heard the push of that moment
function together(station, seconds, thumb, { start, each } = {}) {
  Math.random = dice(3); const st = quietSea(); st.waves.fill(true); st.ambientT = 1e6; st.ship.inv = 1e6; st.crew[0].station = -1; st.crew[1] = { station, travel: 0 }; if (start) Object.assign(st.ship, start);
  const hand = handAhead(), remote = { lv: parseLevel('shallows'), sea: 'shallows', lap: 1, snaps: [] }, toHost = [], toGuest = [], truth = [], seen = []; let held = { ...still, n: 0, at: 0 }, n = 0;
  for (let f = 0; f < seconds * 60; f++) {
    const now = f * MS; while (toHost.length && toHost[0].due <= now) held = { ...toHost.shift().push, at: now };
    st.cues.length = st.scene.length = st.queue.length = 0; if (each) each(st, now); step(st, [still, held], 1 / 60); st.events.length = 0;
    truth.push({ t: now, x: st.ship.x, y: st.ship.y, a: st.ship.a, shieldA: st.ship.shieldA, lan: st.ship.lan.map(l => l.a) });
    if (f % 3 === 0) toGuest.push({ due: now + WAY, s: { ...JSON.parse(JSON.stringify(snapshot(st, 0, 0))), ak: [held.n, now - held.at] } });
    while (toGuest.length && toGuest[0].due <= now) { const { s } = toGuest.shift(); remote.snaps.push({ t: now, at: now, s }); if (remote.snaps.length > 6) remote.snaps.shift(); hand.heard(s.ak, now); }
    const push = thumb(now); if (f % 2 === 0) { toHost.push({ due: now + WAY, push: { ...push, n: ++n } }); hand.said(n, now); }
    const told = guestView(remote, now - 80); if (!told) continue; const view = hand.look(guestView(remote, now - 80), remote, { station, push, now, dt: 1 / 60 }); seen.push({ t: now, told: told.ship, ship: view.ship, view, st });
  }
  return seen.filter(s => s.t > 600).map(s => ({ ...s, host: truth.find(h => h.t >= s.t + WAY) })).filter(s => s.host);
}
const off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), mean = v => v.reduce((a, b) => a + b, 0) / v.length, wander = t => ({ x: Math.cos(t / 400), y: Math.sin(t / 700), h: 1, d: 0 });

test('at the helm the guest sees the ship where the host will have it, not where it was', () => {
  const seen = together(0, 8, wander), now = mean(seen.map(s => off(s.ship, s.host))), before = mean(seen.map(s => off(s.told, s.host)));
  assert.ok(now < 4, `${now.toFixed(1)} away`); assert.ok(before > 25, `${before.toFixed(1)} away without it`);
});

test('a push shows on the very next picture, and the ship does not jump when it starts or stops', () => {
  const seen = together(0, 4, t => t > 1500 && t < 2500 ? { x: 1, y: 0, h: 1, d: 0 } : still), i = seen.findIndex(s => s.t > 1500);
  assert.ok(seen[i + 3].ship.vx > 10, 'moving within three pictures'); assert.ok(Math.abs(seen[i + 3].told.vx) < 1, 'the host has not even heard it');
  for (let k = 1; k < seen.length; k++) assert.ok(off(seen[k].ship, seen[k - 1].ship) < 9, `a jump of ${off(seen[k].ship, seen[k - 1].ship).toFixed(1)}`);
});

test('a light and the shield turn under the guest’s thumb at once', () => {
  const round = t => ({ x: Math.cos(t / 500), y: Math.sin(t / 500), h: 1, d: 0 });
  // in radians. A light swings fast from one end of its arc to the other, so a picture sooner or later is worth a few degrees
  const shield = together(3, 5, round), light = together(1, 5, round), wrong = (seen, whose, of) => mean(seen.map(s => Math.abs(adiff(of(s[whose]), of(s.host)))));
  for (const [name, seen, of] of [['shield', shield, s => s.shieldA], ['light', light, s => s.lan[0]]]) {
    const now = wrong(seen, 'ship', of), before = wrong(seen, 'told', of); assert.ok(now < .1 && now < before / 5, `${name}: off by ${now.toFixed(3)}, and ${before.toFixed(3)} without it`);
  }
  assert.ok(light.every(s => off(s.ship, s.told) < .01), 'who is not at the helm does not move the ship');
});

test('pushed against rock, the guest’s ship stays out of it', () => {
  const seen = together(0, 5, () => ({ x: -1, y: 0, h: 1, d: 0 })); assert.ok(mean(seen.slice(-60).map(s => off(s.ship, s.host))) < 8);
});

test('thrown far by the host, the ship is there at once and does not fly across the sea', () => {
  const at = together(0, .1, () => still, {}).length; assert.equal(at, 0);
  let home; const seen = together(0, 4, () => still, { each: (st, t) => { home = home || { ...st.cp }; if (Math.abs(t - 2000) < MS / 2) { st.ship.x += 900; } } });
  const moved = seen.map((s, i) => i ? off(s.ship, seen[i - 1].ship) : 0).filter(d => d > 1); assert.ok(moved.length <= 5, `${moved.length} pictures on the way`); assert.ok(home);
});

test('a sea that is held does not move for the guest either', () => {
  const view = { phase: 'play', talk: null, ship: { x: 5, y: 5, vx: 0, vy: 0, a: 0, shieldA: 0, lan: [0, 0] }, ff: [], bullets: [] }, hand = handAhead(), s = { tm: 4 };
  hand.said(1, 0); hand.heard([1, 0], 100); hand.look(view, { lap: 1, snaps: [{ t: 100, s }, { t: 150, s }] }, { station: 0, push: { x: 1, y: 0, h: 1, d: 0 }, now: 200, dt: 1 / 60 }); assert.equal(view.ship.x, 5);
});
