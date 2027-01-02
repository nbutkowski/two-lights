/* Talk over the same connection as the game.
   Tap the mic to share it. The microphone travels over the WebRTC session PeerJS already made, phone to phone, so nothing is stored or relayed by a server.
   Either of you can turn yours on or off at any time; you hear your partner whenever theirs is on. */
import { $ } from './dom.js';
import { net } from './net.js';

// Tap the mic to share it. The microphone travels over the WebRTC session PeerJS already made, phone to phone, so nothing
// is stored or relayed by a server. Either of you can turn yours on or off at any time; you hear your partner whenever theirs is on.
export const voice = {
  say(text, ms) {}, session(inCall) {}, wake() {}, changed() {},   // a game fills these in: a word to the player, the sound card, the mic button
  stream: null, call: null, on: false, partnerOn: false, remoteStream: null,
  async toggle() {
    if (this.on) { this.stop(); this.say('Your mic is off', 1600); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.say('This browser cannot share the microphone', 2600); return; }
    this.session(true);
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) { this.session(false); this.say(e && e.name === 'NotAllowedError' ? 'Microphone permission was refused' : 'Could not open the microphone', 2800); return; }
    this.on = true; this.changed(); net.send({ t: 'voice', on: true }); setTimeout(() => this.wake(), 400);
    this.say(net.connected ? 'Your mic is on' : 'Your mic is on. You can talk once you are connected', 2000);
    if (net.connected) this.place();
  },
  // the caller: send our stream; the other side answers with theirs if it has one
  place(retry = 0) {
    if (!this.on || !net.conn || !this.stream) return;
    const p = net.peer; if (!p || p.destroyed) return;
    // a call needs the matchmaking service for its handshake; if that link dropped, bring it back and try again shortly
    if (p.disconnected || !p.open) { try { p.reconnect(); } catch (e) {} if (retry < 8) setTimeout(() => this.place(retry + 1), 1500); return; }
    this.closeCall();
    let mc = null; try { mc = p.call(net.conn.peer, this.stream); } catch (e) {}
    if (!mc) { if (retry < 8) setTimeout(() => this.place(retry + 1), 1500); return; }
    this.attach(mc);
  },
  incoming(mc) {
    this.closeCall();
    try { mc.answer(this.stream || undefined); } catch (e) { return; }
    this.attach(mc);
  },
  attach(mc) {
    this.call = mc;
    mc.on('stream', s => { if (this.call !== mc) return; this.remoteStream = s; const a = $('voice-out'); a.srcObject = s; a.muted = false; this.play(); this.changed(); });
    mc.on('close', () => { if (this.call === mc) { this.call = null; this.remoteStream = null; this.changed(); } });
    mc.on('error', () => { if (this.call === mc) { this.call = null; this.remoteStream = null; this.changed(); } });
  },
  // browsers may refuse to start audio without a tap; if so, start it on the next one
  play() { const a = $('voice-out'); a.play().catch(() => { const go = () => { a.play().catch(() => {}); }; document.addEventListener('pointerdown', go, { once: true }); }); },
  closeCall() { if (this.call) { try { this.call.close(); } catch (e) {} this.call = null; } this.remoteStream = null; const a = $('voice-out'); if (a.srcObject) a.srcObject = null; },
  // after a reconnect, whoever has a mic on calls again (the host first, the guest a moment later if nobody did)
  reconnected() {
    if (!this.on) return;
    setTimeout(() => { if (this.on && net.connected && (net.role === 'host' || !this.call)) this.place(); }, net.role === 'host' ? 300 : 1800);
  },
  stop(quiet) {
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    const was = this.on; this.on = false; this.closeCall(); if (was) { this.session(false); setTimeout(() => this.wake(), 400); }
    if (was && !quiet) net.send({ t: 'voice', on: false });
    if (quiet) this.partnerOn = false;
    this.changed();
  },
};
