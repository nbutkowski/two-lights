/* A generative soundtrack, synthesized live in WebAudio. No audio files: driving drums, a growling detuned bass, plucked modal leads over a dark pad.
   It listens to the game. The mood says what is happening (calm, explore, combat, boss, theft, victory) and the world picks the tune. makeMusic(tunes), with a tune for
   each world by name, gives a band that plays them; the shape of a tune is in ship/content/tunes.js. */

export function makeMusic(W) {
  const MODES = {
    phrygian: [0, 1, 3, 5, 7, 8, 10], phrygDom: [0, 1, 4, 5, 7, 8, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], harmMinor: [0, 2, 3, 5, 7, 8, 11],
  };
  const PAT = {
    kickL: 'x.......x.......', kickF: 'x..x..x...x.x...', kickB: 'x..x..x.x..x..x.',
    snareF: '....x.......x...', snareB: '....x.......x.x.', hatL: 'x.x.x.x.x.x.x.x.', hatF: 'xxxxxxxxxxxxxxxx',
  };
  // layer mix per mood
  const MIX = {
    calm:    { pad: 1, bass: 0, drums: 0, hats: 0, lead: .55, arp: 0, riff: 0, heart: 0 },
    explore: { pad: .8, bass: .7, drums: .5, hats: .35, lead: .8, arp: 0, riff: 0, heart: 0 },
    combat:  { pad: .55, bass: 1, drums: 1, hats: 1, lead: 1, arp: .7, riff: 0, heart: 0 },
    boss:    { pad: .5, bass: 1, drums: 1, hats: 1, lead: 1, arp: .85, riff: 1, heart: 0 },
    theft:   { pad: 1, bass: 0, drums: 0, hats: 0, lead: 0, arp: 0, riff: 0, heart: 1 },
    victory: { pad: 1, bass: .6, drums: .6, hats: .4, lead: 1, arp: .6, riff: 0, heart: 0 },
  };
  const LEVEL = .19;  // the whole soundtrack sits under the sound effects
  let ctx = null, master, duckG, outG, comp, rev, revG, dly, dlyG, noiseBuf, layers = {}, timer = null;
  let step = 0, nextT = 0, world = Object.keys(W)[0], mood = 'calm', wantMood = 'calm', dim = false, muted = false, enabled = true, barMood = 'calm';
  const w = () => W[world];
  const freq = (deg, oct = 0) => { const m = MODES[w().mode]; const o = Math.floor(deg / 7) + oct, d = ((deg % 7) + 7) % 7; return w().root * Math.pow(2, o + m[d] / 12); };
  const stepDur = () => 60 / w().bpm / 4;

  /* init builds the whole graph; called again with force it builds a fresh one and lets the old one fall silent. That is the cure for the two ways
     a long session can lose its music for good: a filter or the echo loop going unstable (after which every sample through it is NaN, forever),
     and a browser that quietly drops the graph after an interruption. The watchdog below listens for both */
  let ana = null, abuf = null, wd = 0, silentT = 0, rebuilds = 0;
  function init(c, force) {
    if (ctx && !force) return;
    if (timer) { clearInterval(timer); timer = null; }
    try { if (outG) outG.disconnect(); if (master) master.disconnect(); if (dlyG) dlyG.disconnect(); if (revG) revG.disconnect(); } catch (e) {}
    ctx = c; layers = {};
    master = c.createGain(); duckG = c.createGain(); comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = .01; comp.release.value = .2;
    outG = c.createGain(); outG.gain.value = muted || !enabled ? 0 : LEVEL; duckG.gain.value = 1; master.gain.value = 1;
    master.connect(comp).connect(duckG).connect(outG).connect(c.destination);   // the level control sits after the compressor's make-up gain
    try { ana = c.createAnalyser(); ana.fftSize = 256; duckG.connect(ana); abuf = ana.getFloatTimeDomainData ? new Float32Array(ana.fftSize) : new Uint8Array(ana.fftSize); } catch (e) { ana = null; }
    // reverb: a generated stereo impulse
    const n = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    rev = c.createConvolver(); rev.buffer = ir; revG = c.createGain(); revG.gain.value = .5; rev.connect(revG).connect(master);
    dly = c.createDelay(1); dlyG = c.createGain(); dlyG.gain.value = .28; dly.connect(dlyG).connect(dly); dlyG.connect(master);
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    for (const k of Object.keys(MIX.calm)) { layers[k] = c.createGain(); layers[k].gain.value = MIX.calm[k]; layers[k].connect(master); }
    step = 0; nextT = c.currentTime + .1;
    timer = setInterval(tick, 40);
    setMood(wantMood, true);
  }
  // ---- instruments
  // when its last source ends, a note is unplugged. Left to the browser, finished notes stay in the works until it tidies up, and it may not for a long time
  function unplug(last, ...nodes) { last.onended = () => { for (const n of nodes) n.disconnect(); }; }
  function env(g, t, a, peak, d, sus, len, r) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0005, peak * sus), t + a + d); g.gain.setValueAtTime(Math.max(.0005, peak * sus), t + len); g.gain.exponentialRampToValueAtTime(.0004, t + len + r); }
  function noise(t, len, type, f, q, g, out) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = ctx.createGain(); env(gn, t, .002, g, len, .001, len, .02); s.connect(fl).connect(gn).connect(out); s.start(t); s.stop(t + len + .1); unplug(s, gn); }
  function kick(t, g) { const o = ctx.createOscillator(), gn = ctx.createGain(); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(44, t + .11); env(gn, t, .002, g, .28, .001, .28, .05); o.connect(gn).connect(layers.drums); o.start(t); o.stop(t + .4); unplug(o, gn); noise(t, .02, 'lowpass', 2500, .5, g * .5, layers.drums); }
  function snare(t, g) { noise(t, .16, 'bandpass', 1900, .7, g, layers.drums); const o = ctx.createOscillator(), gn = ctx.createGain(); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(140, t + .08); env(gn, t, .002, g * .7, .09, .001, .09, .03); o.connect(gn).connect(layers.drums); o.start(t); o.stop(t + .2); unplug(o, gn); }
  function hat(t, g, open) { noise(t, open ? .22 : .035, 'highpass', 7800, .6, g, layers.hats); }
  function tom(t, f, g, out) { const o = ctx.createOscillator(), gn = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .28); env(gn, t, .003, g, .3, .001, .3, .08); o.connect(gn).connect(out || layers.drums); o.start(t); o.stop(t + .5); unplug(o, gn); }
  // one per note: a shared one would go on feeding every note since the start
  const GRIT = new Float32Array(1024).map((_, i) => Math.tanh((i / 512 - 1) * 2.2));
  function drive() { const shaper = ctx.createWaveShaper(); shaper.curve = GRIT; shaper.oversample = '2x'; return shaper; }
  function bass(t, f, len, g, out, bright) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), gn = ctx.createGain(), pre = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'sine'; o1.frequency.value = f; o2.frequency.value = f; o2.detune.value = 9; o3.frequency.value = f / 2;
    fl.type = 'lowpass'; fl.Q.value = 3; fl.frequency.setValueAtTime(bright ? 400 : 180, t); fl.frequency.exponentialRampToValueAtTime(bright ? 2600 : 1500, t + .03); fl.frequency.exponentialRampToValueAtTime(bright ? 500 : 260, t + Math.max(.12, len * .8));
    env(gn, t, .006, g, .08, .75, len, .06); pre.gain.value = .5;
    o1.connect(pre); o2.connect(pre); o3.connect(pre); pre.connect(fl).connect(drive()).connect(gn).connect(out); o1.start(t); o2.start(t); o3.start(t); o1.stop(t + len + .15); o2.stop(t + len + .15); o3.stop(t + len + .15); unplug(o3, gn);
  }
  function pluck(t, f, len, g, out, send) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f * 2; o1.detune.value = -4;
    fl.type = 'lowpass'; fl.Q.value = 1.5; fl.frequency.setValueAtTime(5200, t); fl.frequency.exponentialRampToValueAtTime(750, t + .16);
    const s = send ? ctx.createGain() : null;
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(g, t + .004); gn.gain.exponentialRampToValueAtTime(g * .3, t + .22); gn.gain.exponentialRampToValueAtTime(.0005, t + len + .15);
    o1.connect(fl); o2.connect(fl); fl.connect(gn).connect(out); if (s) { s.gain.value = .35; gn.connect(s); s.connect(rev); s.connect(dly); }
    o1.start(t); o2.start(t); o1.stop(t + len + .3); o2.stop(t + len + .3); unplug(o2, gn, ...(s ? [s] : []));
  }
  function arpNote(t, f, g) { const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), gn = ctx.createGain(); o.type = 'square'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 2200; env(gn, t, .003, g, .09, .001, .09, .03); o.connect(fl).connect(gn).connect(layers.arp); const s = ctx.createGain(); s.gain.value = .25; gn.connect(s).connect(rev); o.start(t); o.stop(t + .25); unplug(o, gn, s); }
  function pad(t, degs, len) {
    const gn = ctx.createGain(), fl = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    fl.type = 'lowpass'; fl.frequency.value = dim ? 380 : 620; fl.Q.value = .8; lfo.frequency.value = .18; lg.gain.value = dim ? 90 : 180; lfo.connect(lg).connect(fl.frequency);
    gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(1, t + 1.3); gn.gain.setValueAtTime(1, t + len - .4); gn.gain.linearRampToValueAtTime(0, t + len + 1.2);
    degs.forEach((d, i) => { for (const det of [-7, 7]) { const o = ctx.createOscillator(); o.type = i === 0 ? 'sawtooth' : 'sawtooth'; o.frequency.value = freq(d, dim ? 0 : 1); o.detune.value = det; const v = ctx.createGain(); v.gain.value = .07; o.connect(v).connect(fl); o.start(t); o.stop(t + len + 1.4); } });
    const s = ctx.createGain(); s.gain.value = .7; fl.connect(gn); gn.connect(layers.pad); gn.connect(s).connect(rev); lfo.start(t); lfo.stop(t + len + 1.5); unplug(lfo, gn, s);
  }
  // ---- the sequencer
  function tick() {
    if (!ctx) return;
    if (ctx.state !== 'running' || muted || !enabled) { nextT = ctx.currentTime + .1; silentT = 0; return; }
    if (nextT < ctx.currentTime - .4) nextT = ctx.currentTime + .05;    // the timer was held up (a busy phone, a hidden tab): pick up from now, not in a burst
    let n = 0; while (nextT < ctx.currentTime + .16 && n++ < 8) { try { schedule(step, nextT); } catch (e) {} nextT += stepDur(); step++; }
    if (++wd >= 25) { wd = 0; watchdog(); }
  }
  // once a second: is anything coming out? Not-a-number anywhere, or eight seconds of nothing while music is meant to be playing, and the graph is rebuilt
  function watchdog() {
    if (!ana || muted || !enabled || !MIX[mood] || !Object.keys(MIX[mood]).some(k => MIX[mood][k] > 0)) { silentT = 0; return; }
    let peak = 0, bad = false;
    if (abuf instanceof Float32Array) { ana.getFloatTimeDomainData(abuf); for (let i = 0; i < abuf.length; i++) { const x = abuf[i]; if (x !== x || x === Infinity || x === -Infinity) { bad = true; break; } const a = x < 0 ? -x : x; if (a > peak) peak = a; } }
    else { ana.getByteTimeDomainData(abuf); for (let i = 0; i < abuf.length; i++) { const a = Math.abs(abuf[i] - 128) / 128; if (a > peak) peak = a; } }
    silentT = peak < 1e-4 ? silentT + 1 : 0;
    if (bad || silentT >= 8) { silentT = 0; rebuilds++; init(ctx, true); }
  }
  function schedule(s, t) {
    const d = stepDur(), i = s % 16, bar = Math.floor(s / 16), ph = bar % 8, cfg = w();
    if (i === 0) { barMood = mood; }
    const mx = MIX[barMood] || MIX.calm;
    const chordDeg = cfg.prog[bar % 4];
    if (i === 0 && mx.pad > 0) pad(t, [chordDeg, chordDeg + 2, chordDeg + 4, chordDeg + 7], d * 16);
    // drums
    if (mx.drums > 0) {
      const full = barMood === 'combat' || barMood === 'boss' || barMood === 'victory', bossy = barMood === 'boss';
      const kp = bossy ? PAT.kickB : full ? PAT.kickF : PAT.kickL, sp = bossy ? PAT.snareB : full ? PAT.snareF : null;
      if (kp[i] === 'x' && !(barMood === 'victory' && i % 8)) kick(t, dim ? .45 : .6);
      if (sp && sp[i] === 'x') snare(t, i === 14 ? .18 : .4);
      if (ph === 7 && i >= 12 && full) snare(t + (i % 2) * d * .5, .16);
      if (ph === 3 && i === 15 && full) { tom(t, 140, .5); }
    }
    if (mx.hats > 0) { const full = barMood === 'combat' || barMood === 'boss'; const hp = full ? PAT.hatF : PAT.hatL; if (hp[i] === 'x') hat(t, i % 4 === 0 ? .11 : i % 2 ? .035 : .07, full && ph % 2 && i === 14); }
    if (mx.heart > 0 && (i === 0 || i === 6)) tom(t, 62, i ? .3 : .45, layers.heart);
    // bass riff
    if (mx.bass > 0) for (const [st, off, len] of cfg.riff) if (st === i) bass(t, freq(chordDeg + off, -1), d * len * .9, .55, layers.bass, false);
    // boss riff: the same figure an octave up, brighter and doubled, on every 16th it has
    if (mx.riff > 0) for (const [st, off] of cfg.riff) if (st === i || (st + 1) % 16 === i) bass(t, freq(chordDeg + off, 0), d * .8, .3, layers.riff, true);
    // lead: motif A on phrase bars 0-1, B on 4-5 (always in a fight; sparse when exploring)
    if (mx.lead > 0) {
      const inA = ph === 0 || ph === 1, inB = ph === 4 || ph === 5, inA2 = ph === 2 || ph === 3, inB2 = ph === 6 || ph === 7;
      const busy = barMood !== 'explore' && barMood !== 'calm';
      let mot = null; if (inA || (busy && inA2)) mot = cfg.A; else if (inB || (busy && inB2)) mot = cfg.B;
      if (mot && !(barMood === 'calm' && (ph === 1 || ph === 5))) {
        const pos = (ph % 2) * 16 + i;
        for (const [st, deg, oct, len] of mot) {
          if (st !== pos) continue;
          const f = freq(deg, oct + 1 + (dim ? -1 : 0) + (barMood === 'boss' ? 1 : 0)), L = d * len;
          pluck(t, f, L, .22, layers.lead, true);
          if (barMood === 'boss' && len >= 3) for (let k = 1; k < len; k++) pluck(t + k * d, f, d, .11, layers.lead, false);  // tremolo
        }
      }
    }
    // arpeggio: chord tones up and down in 16ths
    if (mx.arp > 0) { const tones = [0, 2, 4, 7, 9, 7, 4, 2]; arpNote(t, freq(chordDeg + tones[i % 8], 2), i % 4 === 0 ? .07 : .045); }
  }
  // ---- control
  function setMood(m, now) {
    if (!MIX[m]) m = 'calm'; wantMood = m; if (!ctx) return; mood = m;
    const t = ctx.currentTime; for (const k of Object.keys(layers)) layers[k].gain.setTargetAtTime(MIX[m][k], t, now ? .05 : .9);
  }
  function setWorld(name, isDim) { const next = Object.hasOwn(W, name) ? name : Object.keys(W)[0], changed = next !== world; world = next; dim = !!isDim; if (changed && ctx) { step = 0; nextT = ctx.currentTime + .05; } }
  function duck(on) { if (ctx) duckG.gain.setTargetAtTime(on ? .35 : 1, ctx.currentTime, .4); }
  function setMute(m) { muted = m; if (ctx) outG.gain.setTargetAtTime(muted || !enabled ? 0 : LEVEL, ctx.currentTime, .1); }
  function setEnabled(e) { enabled = e; setMute(muted); }
  function stinger(name) {
    if (!ctx || muted || !enabled) return; const t = ctx.currentTime + .02, d = stepDur();
    if (name === 'boss') { for (let k = 0; k < 8; k++) tom(t + k * d * .5, 110 + k * 12, .25 + k * .05); noise(t + d * 4, 1.6, 'lowpass', 3000, .3, .5, layers.drums); kick(t + d * 4, .9); }
    else if (name === 'dark') { duckG.gain.setTargetAtTime(.15, t, .05); duckG.gain.setTargetAtTime(1, t + 2.2, .8); }
    else if (name === 'theft') { const o = ctx.createOscillator(), gn = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(27, t + 6); env(gn, t, 1.5, .5, 2, .8, 6, 2.5); o.connect(gn).connect(layers.heart); gn.connect(rev); o.start(t); o.stop(t + 9); unplug(o, gn); }
    else if (name === 'victory') { const run = [0, 2, 4, 7, 9, 11, 14]; run.forEach((dg, k) => pluck(t + k * .11, freq(dg, 1), .9, .3, layers.lead, true)); kick(t + .8, .8); }
  }
  function state() { return { mood, world, dim, running: !!ctx, step, bpm: w().bpm, rebuilds, silentT }; }
  function nodes() { return { master, comp, outG, layers }; }
  return { init, rebuild() { if (ctx) init(ctx, true); }, setMood, setWorld, duck, setMute, setEnabled, stinger, state, nodes, get enabled() { return enabled; } };
}
