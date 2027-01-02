/* The game over a bad link: two real browsers through a relay that drops and delays packets. The other tests' link can be slow, but never loses anything.
   node bench/lossy-link.js [loss %] [one-way ms] [seed] [folder of another version]. Headless Chromium on one computer: compare versions with it, not phones */
/* global RTCPeerConnection, __ls */
const path = require('path'), [loss = 3, delay = 40, dice = 5] = process.argv.slice(2), tree = path.resolve(process.argv[5] || path.join(__dirname, '../..')), dgram = require('dgram'); const { chromium, devices } = require(tree + '/acceptance/node_modules/@playwright/test'), { startWorld } = require(tree + '/acceptance/server');
const { QUIET_BROWSER, noLoudspeaker } = require('../silence');
let seed = +dice; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; let sent = 0, dropped = 0, live = false;
const sock = () => new Promise(ok => { const s = dgram.createSocket('udp4'); s.bind(0, '127.0.0.1', () => ok(s)); });
const q = (a, p) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) * p)]; };
(async () => {
  const asHost = await sock(), asGuest = await sock(), at = {};   // asHost: what the guest talks to in place of the host
  const wire = (inn, out, me, you) => inn.on('message', (m, from) => { at[me] = from.port; sent++; if (live && rnd() * 100 < +loss) { dropped++; return; } setTimeout(() => { if (at[you]) out.send(m, at[you], '127.0.0.1'); }, +delay); });
  wire(asHost, asGuest, 'guest', 'host'); wire(asGuest, asHost, 'host', 'guest');
  const w = await startWorld(), b = await chromium.launch({ args: ['--disable-features=WebRtcHideLocalIpsWithMdns', ...QUIET_BROWSER] });
  const open = async port => { const c = await b.newContext(devices['Pixel 7']), p = await c.newPage(); await p.addInitScript(noLoudspeaker); p.on('pageerror', e => console.log('ERR', e.message));
    await p.addInitScript(port => { const P = RTCPeerConnection.prototype, add = P.addIceCandidate, strip = P.setRemoteDescription;
      P.addIceCandidate = function (c) { if (!c || !/ udp /i.test(c.candidate)) return Promise.resolve(); const f = c.candidate.split(' '); f[4] = '127.0.0.1'; f[5] = String(port); return add.call(this, { candidate: f.join(' '), sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex }); };
      P.setRemoteDescription = function (d) { return strip.call(this, { type: d.type, sdp: d.sdp.replace(/a=candidate.*\r\n/g, '') }); }; }, port); await p.goto(w.url); return p; };
  // each page believes the other lives at the relay; the relay learns where a page really is from its first packet, so tell it both
  const host = await open(asGuest.address().port), guest = await open(asHost.address().port);
  await host.evaluate(s => localStorage.setItem('ls-save-v2-0', JSON.stringify(s)), { sea: 'heartwood', lay: 2, gems: [{ k: 'ember', tier: 3 }, { k: 'metal', tier: 3 }, null, null], hold: [], log: {}, when: 1 }); await host.reload();
  await host.tap('#btn-host'); await host.waitForFunction(() => /Waiting/.test(document.querySelector('#host-status').textContent)); const code = await host.textContent('#host-code');
  await guest.tap('#btn-join'); await guest.fill('#join-code', code); await guest.tap('#btn-join-go'); await guest.tap('#btn-howto-skip', { timeout: 20000 }); await host.tap('#btn-howto-skip');
  await host.waitForFunction(() => __ls.state && document.querySelector('#s-howto').hidden);
  await host.evaluate(() => { const s = __ls.state; s.cues.length = 0; s.scene.length = 0; s.introT = 0; s.waves.fill(true); setInterval(() => { s.ship.inv = 99; s.scene.length = 0; for (let n = s.enemies.length + s.queue.length; n < 12; n++) s.queue.push({ type: ['wisp', 'hunter', 'spitter'][n % 3], t: 0 }); }, 100); __ls.station(0, 3); __ls.station(1, 0); });
  await guest.waitForTimeout(1500); live = true;
  const r = await guest.evaluate(async () => {
    const net = __ls.net, was = net.on.message, gaps = [], lags = [], own = []; let last = 0, waiting = null, frozen = 0, frames = 0, run = 0, worst = 0, on = true;
    net.on.message = (d, i) => { if (d.t === 's') { const t = performance.now(); if (last) gaps.push(t - last); last = t; if (waiting && d.sh && waiting.ok(d.sh)) { waiting.done(t); waiting = null; } } return was(d, i); };
    (function tick() { const t = performance.now(); frames++; if (last && t - 80 > last) { frozen++; run = t - 80 - last; worst = Math.max(worst, run); } if (on) requestAnimationFrame(tick); })();
    const until = (ok, ms = 4000) => new Promise(done => { waiting = { ok, done }; setTimeout(() => done(null), ms); });
    const end = performance.now() + 40000; let i = 0;
    while (performance.now() < end) { __ls.setInput(1, 0, 0, 0, 0); await until(sh => Math.hypot(sh[3], sh[4]) < 15, 1500); await new Promise(r => setTimeout(r, 300 + 37 * (i % 5))); const dir = i++ % 2 ? 1 : -1, t = performance.now(); __ls.setInput(1, 0, dir, 1, 0); if (__ls.view) (function look() { if (__ls.view.ship.vy * dir > 20) own.push(performance.now() - t); else if (performance.now() - t < 1500) requestAnimationFrame(look); })(); const at = await until(sh => sh[4] * dir > 20, 1500); if (at) lags.push(at - t); }
    on = false; return { gaps, lags, own, frozen: frozen / frames, worst };
  });
  console.log(`${path.basename(tree).padEnd(10)} loss ${String(loss).padStart(2)}% one-way ${delay}ms | gap p50 ${q(r.gaps, .5).toFixed(0)} p95 ${q(r.gaps, .95).toFixed(0)} p99 ${q(r.gaps, .99).toFixed(0)} max ${q(r.gaps, 1).toFixed(0)} ms | picture frozen ${(100 * r.frozen).toFixed(1)}% longest ${r.worst.toFixed(0)} ms | push answered p50 ${q(r.lags, .5).toFixed(0)} p95 ${q(r.lags, .95).toFixed(0)} ms (${r.lags.length}) | on the guest's own screen p50 ${r.own.length ? q(r.own, .5).toFixed(0) : '?'} ms | relay ${sent} sent ${dropped} dropped`); process.exit(0);
})().catch(e => { console.log(e.message); process.exit(1); });
