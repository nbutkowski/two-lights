/* Two phones that cannot reach each other directly talk through a relay. This asks whether the relays the game relies on answer, and how quick they are.
   node bench/relay.js. It reaches the internet, unlike everything else here, and says nothing but hello. The servers are read from vendor/peerjs.min.js */
/* global RTCPeerConnection */
const fs = require('fs'), path = require('path'), { chromium } = require('@playwright/test');
const lib = fs.readFileSync(path.join(__dirname, '../../vendor/peerjs.min.js'), 'utf8');
const [, urls, username, credential] = lib.match(/urls:(\["turn:[^\]]+\]),username:"([^"]+)",credential:"([^"]+)"/), relays = JSON.parse(urls);
const ways = relays.flatMap(u => [u, u + '?transport=tcp']).map(u => [u, [{ urls: u, username, credential }]]);
ways.push(['as the game has them', [{ urls: relays, username, credential }]]);

// both ends in one page, allowed to use nothing but the relay: there and back for 100 small messages on a lane that loses what is lost
const tryIt = async iceServers => {
  const a = new RTCPeerConnection({ iceServers, iceTransportPolicy: 'relay' }), b = new RTCPeerConnection({ iceServers, iceTransportPolicy: 'relay' }), errors = new Set(), t0 = performance.now();
  a.onicecandidate = e => e.candidate && b.addIceCandidate(e.candidate); b.onicecandidate = e => e.candidate && a.addIceCandidate(e.candidate);
  a.onicecandidateerror = e => errors.add(`${e.errorCode} ${e.errorText}`);
  const lane = a.createDataChannel('x', { ordered: false, maxRetransmits: 0 }); b.ondatachannel = e => { e.channel.onmessage = m => e.channel.send(m.data); };
  await a.setLocalDescription(); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(); await a.setRemoteDescription(b.localDescription);
  const up = await new Promise(ok => { lane.onopen = () => ok(true); setTimeout(() => ok(false), 12000); });
  if (!up) return { up, errors: [...errors] };
  const opened = performance.now() - t0, trips = []; lane.onmessage = m => trips.push(performance.now() - +m.data);
  for (let i = 0; i < 100; i++) { lane.send(String(performance.now())); await new Promise(r => setTimeout(r, 50)); }
  await new Promise(r => setTimeout(r, 1000)); trips.sort((x, y) => x - y);
  return { up, opened, back: trips.length, p50: trips[trips.length >> 1], p95: trips[Math.floor(trips.length * .95)] };
};
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  const found = await Promise.all(ways.map(async ([name, servers]) => [name, await page.evaluate(tryIt, servers)]));
  for (const [name, r] of found) console.log(name.padEnd(48), r.up ? `opened in ${r.opened.toFixed(0)} ms, there and back p50 ${r.p50.toFixed(0)} p95 ${r.p95.toFixed(0)} ms, ${100 - r.back} of 100 lost` : `no answer in 12 s ${r.errors.join('; ')}`);
  await browser.close();
})();
