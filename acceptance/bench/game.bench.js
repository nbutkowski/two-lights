const os = require('os'), { test, expect } = require('../harness');

/* Four questions, each with a budget.
   frame    what one picture costs at full quality: script and drawing, 95th percentile. 60 a second leaves 16.7 ms
   slow     pictures a second on a processor four times slower, once the game has had ten seconds to lower its own resolution
   lag      from the guest's push to the first snapshot in which the ship answers. The guest's screen adds 80 ms of smoothing after that
   upload   what the host sends the guest
   Headless browsers draw without a graphics card, so these compare one version of the game with another on one computer. They do not predict a phone.
   Budgets are the first measurements with room to spare: on 2026-12-30, an Apple laptop gave frame 6, slow 47, lag 68, upload 38.
   Other programs at work are in the numbers: on 14 processors, `slow` was 44 to 49 with some 8 jobs running and 36 to 40 with some 15. How busy the computer was is printed with a miss */
const BUDGET = { frame: 12, slow: 40, lag: 150, upload: 60 };

const at = (xs, q) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) * q)];
function report(what, value, unit, limit, atLeast) {
  console.log(`BENCH ${what.padEnd(24)} ${value.toFixed(1).padStart(6)} ${unit.padEnd(5)} (${atLeast ? 'at least' : 'under'} ${limit})`);
  if (atLeast ? value <= limit : value >= limit) console.log(`      over budget, with ${os.loadavg()[0].toFixed(1)} jobs running on ${os.cpus().length} processors${os.loadavg()[0] > os.cpus().length / 2 ? ': this computer is busy, so try again when it is not' : ''}`);
  if (atLeast) expect.soft(value, what).toBeGreaterThan(limit); else expect.soft(value, what).toBeLessThan(limit);
}
const slower = async (d, rate) => { const cdp = await d.page.context().newCDPSession(d.page); await cdp.send('Emulation.setCPUThrottlingRate', { rate }); };
// a busy moment in the last sea: fifteen shadows kept around the ship, a full set of gems, both lights firing
const LAST_SEA = { sea: 'heartwood', lay: 2, gems: [{ k: 'ember', tier: 3 }, { k: 'flak', tier: 3, mix: { ember: 2, metal: 1 } }, { k: 'metal', tier: 3 }, { k: 'mire', tier: 3 }], hold: [], log: {}, when: 1 };
const crowd = d => d.sim(ls => {
  const s = ls.state; s.cues.length = 0; s.scene.length = 0; s.introT = 0; s.ship.inv = 1e6;
  setInterval(() => { for (let n = s.enemies.length + s.queue.length; n < 15; n++) s.queue.push({ type: ['wisp', 'hunter', 'spitter'][n % 3], t: 0 }); }, 200);
  ls.station(0, 1); ls.station(1, 2); ls.setInput(0, 1, 0, 1, 0); ls.setInput(1, -1, 0, 1, 0);
});
async function measure(d, settle, seconds = 6) {
  await d.page.waitForTimeout(settle); await d.page.evaluate(() => { window.__frames.length = 0; window.__link.bytes = 0; }); await d.page.waitForTimeout(seconds * 1000);
  // a frame the game skipped, to keep to 60 a second, costs next to nothing and is not a picture
  const { work, bytes } = await d.page.evaluate(() => ({ work: window.__frames.filter(ms => ms > .2), bytes: window.__link.bytes }));
  return { frame: at(work, .95), rate: work.length / seconds, upload: bytes / 1024 / seconds };
}

test('host phone in a crowd', async ({ crew }) => {
  const { host } = await crew.pair(LAST_SEA); await crowd(host);
  const full = await measure(host, 2000); report('phone frame', full.frame, 'ms', BUDGET.frame); report('host upload', full.upload, 'KB/s', BUDGET.upload);
  await slower(host, 4); report('slow phone', (await measure(host, 10_000)).rate, 'fps', BUDGET.slow, true);
});

test('TV in a crowd', async ({ crew }) => {
  const { tv } = await crew.tvSail(2); await crowd(tv);
  report('TV frame', (await measure(tv, 2000)).frame, 'ms', BUDGET.frame);
  await slower(tv, 4); report('slow TV', (await measure(tv, 10_000)).rate, 'fps', BUDGET.slow, true);
});

test('guest push to ship moving', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea(); await host.sim(ls => { ls.station(0, 3); ls.station(1, 0); }); await host.until(ls => ls.state.crew[1].travel === 0);
  const lags = await guest.page.evaluate(async () => {
    const ls = window.__ls, out = []; let heard = () => {}; const was = ls.net.on.message; ls.net.on.message = (d, i) => { if (d.t === 's' && d.sh) heard(d.sh); return was(d, i); };
    const when = ok => new Promise(done => { heard = sh => { if (ok(sh)) done(performance.now()); }; });
    for (let i = 0; i < 12; i++) {
      ls.setInput(1, 0, 0, 0, 0); await when(sh => Math.hypot(sh[3], sh[4]) < 5); await new Promise(r => setTimeout(r, 37 * (i % 5)));
      const dir = i % 2 ? 1 : -1, t = performance.now(); ls.setInput(1, dir, 0, 1, 0); out.push(await when(sh => sh[3] * dir > 10) - t);
    }
    return out;
  });
  report('guest lag', at(lags, .95), 'ms', BUDGET.lag);
});
