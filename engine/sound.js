/* The sound card: keeps a phone willing to make noise, and plays tones and bursts of noise. A game spreads it into its own audio object and adds its sounds. */

export const soundCard = {
  ctx: null, muted: false, quiet: false,
  started(again) {}, inCall: () => false,   // a game fills these in: the context is new (again: it replaces a lost one), and whether the mic is open
  /* Sound has to survive a phone. Three things a phone does to it:
     - the ring/silent switch mutes Web Audio on an iPhone unless the page says it is playing media. It says so (the audio session, where the browser
       has one; a silent looping clip everywhere else on iOS, which has the same effect). With the mic open the session is a call instead.
     - a call, Siri, a notification, the other app, the mic opening: the audio context is stopped ("suspended", or "interrupted" on iOS). Any state
       that is not running is resumed: on every tap, when the page comes back, when the state changes, and once a second from the frame loop.
     - a context the browser closed outright is replaced, and the music rebuilt on the new one. (music.js has its own watchdog for the graph.) */
  ensure() {
    if (this.quiet) return;
    if (this.ctx && this.ctx.state === 'closed') this.ctx = null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const fresh = !this.made; this.ctx = new AC(); this.made = true;
      this.started(!fresh);
      this.ctx.onstatechange = () => this.wake();
      this.session(this.inCall());
    }
    this.unmute();
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  wake() { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && document.visibilityState === 'visible') this.ctx.resume().catch(() => {}); },
  // out of sight the game stands still, and so does its sound: a forgotten tab must not play to nobody for hours
  rest() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); if (this.sil) this.sil.pause(); },
  session(call) { try { if (navigator.audioSession) navigator.audioSession.type = call ? 'play-and-record' : 'playback'; } catch (e) {} },
  unmute() {
    if (this.unmuted) return;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios) { this.unmuted = true; return; }
    try {
      if (!this.sil) {
        const n = 4000, b = new Uint8Array(44 + n), dv = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
        w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true); b.fill(128, 44);
        this.sil = document.createElement('audio'); this.sil.loop = true; this.sil.setAttribute('playsinline', ''); this.sil.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
      }
      const p = this.sil.play(); if (p && p.then) p.then(() => { this.unmuted = true; }).catch(() => {});
    } catch (e) {}
  },
  tone(freq, dur, type = 'sine', gain = .08, when = 0, slide) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05); o.onended = () => g.disconnect();
  },
  noise(dur = .3, gain = .06, freq = 900) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .9; g.gain.value = gain;
    s.connect(f).connect(g).connect(c.destination); s.start(); s.onended = () => g.disconnect();
  },
};
