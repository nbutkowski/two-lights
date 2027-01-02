/* Phone to phone, or phones to a TV, over WebRTC. PeerJS introduces them; nothing passes through a server of ours.
   This knows seats and messages, not what the messages mean: a game sets net.prefix and fills in net.on. */

import { readLink } from './link-report.js';
import { BEAT_MS, QUIET_MS, placeFor } from './seats.js';

// A flat battery or a lost signal says no goodbye: the link turns "disconnected", and PeerJS waits for "failed", which can take minutes. A link that has
// not come back by itself in LOST_MS is closed here, and everyone is told as if the phone had hung up
const LOST_MS = 2500;
function closeWhenLost(c) {
  const pc = c.peerConnection; if (!pc) return; let timer = 0;
  pc.addEventListener('iceconnectionstatechange', () => { clearTimeout(timer); if (/disconnected|failed/.test(pc.iceConnectionState)) timer = setTimeout(() => { try { c.close(); } catch (e) {} }, LOST_MS); });
}
// A guest's call that has not been answered in RING_MS is hung up and made again. A TV keeps a seat for a call for 10 s, and has let go of it by then
const RING_MS = 12000;
/* A link has two lanes. The one it opens with is complete and in order: a lost packet is sent again, and everything behind it waits. Beside it runs one that never waits, for what is
   worth having only while it is new: nothing is sent twice, and `n`, which only grows, tells the other side what is older than what it has. */
const NEWEST = { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }, BACKED_UP = 4096;   // with more bytes than BACKED_UP still to leave, another would be old before it left
function openNewest(c, hear) {
  try { c.newest = c.peerConnection.createDataChannel('newest', NEWEST); } catch (e) { return; }   // without it, all goes down the first
  c.newest.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch (err) { return; } hear(d); };
}
// a caller waits this long for a place, which a dead link may still have. Then there is none
const PLACE_MS = 3500;
const BEAT = { t: 'beat' };   // says only: I am here. Goes no further than this file
function isOld(c, d) { if (!d || !(d.n > 0)) return false; if (d.n <= (c.heard || 0)) return true; c.heard = d.n; return false; }
// a caller that had to wait for its place may have its link by then
function whenOpen(c, f) { if (c.open) f(); else c.on('open', f); }
function say(c, msg) { if (c && c.open) { try { c.send(msg); } catch (e) {} } }
function sayNewest(c, msg) {
  if (!c || !c.open) return; const lane = c.newest;
  if (!lane || lane.readyState !== 'open') { say(c, msg); return; }
  if (lane.bufferedAmount < BACKED_UP) { try { lane.send(JSON.stringify(msg)); } catch (e) {} }
}
export const net = {
  peer: null, conn: null, conns: [null, null], code: null, role: null, wantReconnect: false, retryT: null, rangAt: 0, unanswered: false, count: 0, beatT: null, beatAt: 0,
  prefix: '',   // goes before every code, so games and versions that cannot talk never meet
  pass: () => '',   // given a code, what this phone calls itself in that game: the same when it comes back. It goes with the call, through the matchmaker, so it must say nothing about the player
  inFront: () => true,   // whether this page is on the screen. One that is not keeps its link, but nobody is playing there
  // what a game hears: status(text, isError), light('ok' | 'warn'), code(letters), open(), joined(), left(), message(data, seat), call(mediaCall), ended(), and for a TV padJoined(seat), padLeft(seat)
  on: {},
  status(s, isErr) { this.on.status(s, isErr); },
  genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; },
  host(asTv) {
    this.role = asTv ? 'tv' : 'host'; this.code = this.genCode(); this.wantReconnect = true;
    this.on.code(this.code);
    this.status('Connecting to the matchmaking service…'); this.destroyPeer(); this.startBeat();
    const p = this.peer = new Peer(this.prefix + this.code, { debug: 1 });
    p.on('open', () => { if (this.peer !== p) return; this.status(asTv ? '' : 'Waiting for your partner…'); this.on.light('warn'); this.on.open(); });
    p.on('connection', c => { if (this.peer === p) this.seat(c, Date.now() + PLACE_MS); });
    p.on('call', mc => { if (this.peer === p && this.role !== 'tv') this.on.call(mc); });
    p.on('disconnected', () => { if (this.peer === p && this.wantReconnect) setTimeout(() => { try { if (this.peer === p && !p.destroyed) p.reconnect(); } catch (e) {} }, 800); });
    p.on('error', err => { if (this.peer !== p) return; if (err.type === 'unavailable-id') { this.host(asTv); return; } this.status(friendlyError(err), true); this.on.light('warn'); });
  },
  // a phone calls: give it the place it had, or a free one, or that of a phone long quiet. While there is none, ask again until `until`
  seat(c, until) {
    const p = this.peer, now = Date.now(), tv = this.role === 'tv', pass = (c.metadata && c.metadata.pass) || '', links = (tv ? this.conns : [this.conn && this.conn.open ? this.conn : null]).map(l => l && { pass: l.pass, heardAt: l.heardAt });
    const i = placeFor(links, pass, now, now >= until);
    if (i < 0) { if (now >= until) c.close(); else setTimeout(() => { if (this.peer === p && p) this.seat(c, until); }, 250); return; }
    const was = tv ? this.conns[i] : this.conn; c.pass = pass; c.heardAt = now;
    if (tv) this.attachCtrl(c, i); else this.attach(c);
    if (was) { try { was.close(); } catch (e) {} }   // no longer listened to, so nobody is told that it left
  },
  // the TV: up to two phones, each the controller for one player
  attachCtrl(c, i) {
    this.conns[i] = c; const hear = d => { if (this.conns[i] === c && this.isNews(c, d)) this.on.message(d, i); };
    whenOpen(c, () => { if (this.conns[i] !== c) return; c.heardAt = Date.now(); closeWhenLost(c); openNewest(c, hear); this.on.light('ok'); this.on.padJoined(i); });
    c.on('data', hear);
    const gone = () => { if (this.conns[i] !== c) return; this.conns[i] = null; if (!this.connected) this.on.light('warn'); this.on.padLeft(i); };
    c.on('close', gone); c.on('error', gone);
    setTimeout(() => { if (this.conns[i] === c && !c.open) { try { c.close(); } catch (e) {} this.conns[i] = null; } }, 10000);   // a phone that never finished connecting frees its seat
  },
  has(i) { const c = this.conns[i]; return !!(c && c.open); },
  sendTo(i, msg) { say(this.conns[i], msg); },
  join(code) {
    this.role = 'guest'; this.unanswered = false; this.code = code; this.wantReconnect = true; this.on.code(code);
    this.status('Connecting to the matchmaking service…'); this.destroyPeer(); this.startBeat();
    const p = this.peer = new Peer({ debug: 1 });
    p.on('open', () => { if (this.peer === p) { this.dial(); this.on.open(); } });
    p.on('call', mc => { if (this.peer === p) this.on.call(mc); });
    p.on('disconnected', () => { if (this.peer === p && this.wantReconnect) setTimeout(() => { try { if (this.peer === p && !p.destroyed) p.reconnect(); } catch (e) {} }, 800); });
    p.on('error', err => {
      if (this.peer !== p) return;
      if (err.type === 'peer-unavailable') { this.status('No game with that code yet. Is your partner on the "Your code" screen? If it is, reload both phones: one may have an older version. Trying again…', true); this.unanswered = false; this.hangUp(); this.scheduleDial(2500); return; }
      this.status(friendlyError(err), true); this.on.light('warn');
    });
  },
  // A guest makes one call at a time, however often it is asked to: by the matchmaker coming back, the page coming to the front, a retry. A second call
  // takes a second seat at a TV or is refused by a host, and this side would listen to it and no longer to the link that works
  dial() {
    if (!this.peer || this.peer.destroyed || this.role !== 'guest' || this.connected) return;
    if (this.conn) { const left = RING_MS - (Date.now() - this.rangAt); if (left > 0) { this.scheduleDial(left); return; } this.hangUp(); this.unanswered = true; }
    // the matchmaker knows the code, or it would have said so, and still no link: most likely the two networks will not let the phones through to each other
    if (this.unanswered) this.status('The other phone does not answer. If its code is still on its screen, the two cannot reach each other: put both on the same Wi-Fi. Trying again…', true); else this.status('Looking for ' + this.code + '…');
    this.rangAt = Date.now();
    const c = this.peer.connect(this.prefix + this.code, { serialization: 'json', reliable: true, metadata: { pass: this.pass(this.code) } }); if (c) this.attach(c);
    this.scheduleDial(RING_MS);
  },
  scheduleDial(ms) { clearTimeout(this.retryT); if (this.wantReconnect) this.retryT = setTimeout(() => this.dial(), ms); },
  // give up a call that was never answered, and hear no more of it. A link that is up is left alone
  hangUp() { const c = this.conn; if (!c || c.open) return; this.conn = null; try { c.close(); } catch (e) {} },
  attach(c) {
    this.conn = c; const hear = d => { if (this.conn === c && this.isNews(c, d)) this.on.message(d); };
    whenOpen(c, () => { if (this.conn !== c) return; c.heardAt = Date.now(); closeWhenLost(c); openNewest(c, hear); this.unanswered = false; this.on.light('ok'); this.status('Connected'); this.on.joined(); });
    c.on('data', hear);
    c.on('close', () => { if (this.conn !== c) return; this.conn = null; this.on.light('warn'); this.on.left(); if (this.role === 'guest') this.scheduleDial(1200); });
    c.on('error', () => { if (this.conn !== c) return; this.on.light('warn'); if (this.role === 'guest') { this.hangUp(); this.scheduleDial(2000); } });
  },
  // heard from c, whatever it was. Gives whether the game should hear it
  isNews(c, d) { c.heardAt = Date.now(); return !(d && d.t === 'beat') && !isOld(c, d); },
  startBeat() { this.beatAt = Date.now(); this.beatT = setInterval(() => this.beat(), BEAT_MS); },
  beat() {
    // this page itself was asleep: what it did not hear meanwhile says nothing about the others
    const now = Date.now(); if (now - this.beatAt > 2 * BEAT_MS) this.links().forEach(c => { if (c) c.heardAt = now; });
    this.beatAt = now; if (this.inFront()) this.links().forEach(c => sayNewest(c, BEAT));
  },
  // the link is up, and for a while nothing has come: the other page is not in front, its phone is asleep or dead, or the network is stuck
  quiet(i = 0) { const c = this.links()[i], now = Date.now(); return !!(c && c.open) && now - this.beatAt <= 2 * BEAT_MS && now - c.heardAt > QUIET_MS; },
  // how the link at place i is doing, or null while there is none
  async report(i = 0) { const c = this.links()[i], pc = c && c.open && c.peerConnection; return pc ? readLink(await pc.getStats()) : null; },
  links() { return this.role === 'tv' ? this.conns : [this.conn]; },
  send(msg) { this.links().forEach(c => say(c, msg)); },   // arrives, and in order
  sendNewest(msg) { const d = { ...msg, n: ++this.count }; this.links().forEach(c => sayNewest(c, d)); return d.n; },   // arrives soon or not at all: say it again if it matters. Gives its number
  get connected() { return this.role === 'tv' ? this.conns.some(c => c && c.open) : !!(this.conn && this.conn.open); },
  destroyPeer() { clearTimeout(this.retryT); clearInterval(this.beatT); if (this.peer) { try { this.peer.destroy(); } catch (e) {} } this.peer = null; this.conn = null; this.conns = [null, null]; },
  leave() { this.wantReconnect = false; this.on.ended(); this.destroyPeer(); this.role = null; },
};

function friendlyError(err) {
  switch (err.type) {
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed': return 'Could not reach the matchmaking service. Check the connection and try again.';
    case 'browser-incompatible': return 'This browser cannot make direct connections. Try Safari or Chrome.';
    default: return 'Connection problem: ' + (err.type || err.message || 'unknown');
  }
}
