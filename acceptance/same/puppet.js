/* Runs in the page before the game. It takes over everything the game cannot decide for itself (the clock, the dice, the sound card, the network) and
   keeps a fingerprint, for every frame, of everything the game does with them. Two versions of the game that behave alike leave the same fingerprints. */
module.exports = function puppet() {
  /* the dice */
  let a = 12345; const dice = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = dice;

  /* the clock: nothing happens until tick() */
  let now = 0, ids = 1, painters = []; const timers = new Map(), START = 1.7e12;
  performance.now = () => now; Date.now = () => START + now;
  window.requestAnimationFrame = f => { painters.push(f); return ids++; };
  window.setTimeout = (f, ms = 0) => { timers.set(ids, { f, at: now + ms }); return ids++; };
  window.setInterval = (f, ms) => { timers.set(ids, { f, at: now + ms, every: ms }); return ids++; };
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };

  /* fingerprints */
  const seen = { canvas: 0, sound: 0, sent: 0 }, frames = [], watch = { frame: -1, log: [] };
  const mix = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; };
  const word = x => typeof x === 'number' ? String(Math.round(x * 1e6) / 1e6) : typeof x === 'string' ? x : x && x.__name ? x.__name : Array.isArray(x) ? '[' + x.map(word) + ']' : x && x.constructor ? x.constructor.name : String(x);
  /* seas were numbers until they had ids. Both versions are written down in numbers, so that an id for a number is not a difference */
  const SEAS = ['shallows', 'warrens', 'undertow', 'night-sea', 'heartwood'];
  const byNumbers = text => text.replace(/(\\*)"sea\1":\1"([\w-]*)\1"/g, (_, q, id) => `${q}"idx${q}":${SEAS.indexOf(id)}`).replace(/(\\*)"(shallows|warrens|undertow|night-sea|heartwood)\1":/g, (_, q, id) => `${q}"${SEAS.indexOf(id)}${q}":`);
  const note = (what, text) => { seen[what] = mix(seen[what], text); if (watch.frame === frames.length) watch.log.push(what + ' ' + text); };

  /* the canvas: calls are written down and mostly not carried out, which is also much faster */
  const C = CanvasRenderingContext2D.prototype, REAL = new Set(['measureText', 'createLinearGradient', 'createRadialGradient', 'createPattern', 'getImageData', 'createImageData', 'getTransform', 'getLineDash']);
  for (const k of Object.getOwnPropertyNames(C)) {
    const d = Object.getOwnPropertyDescriptor(C, k);
    if (typeof d.value === 'function' && k !== 'constructor') C[k] = function (...args) { note('canvas', k + '(' + args.map(word) + ')'); return REAL.has(k) ? d.value.apply(this, args) : undefined; };
    else if (d.set) Object.defineProperty(C, k, { get: d.get, set(v) { note('canvas', k + '=' + word(v)); d.set.call(this, v); } });
  }
  const stop = CanvasGradient.prototype.addColorStop; CanvasGradient.prototype.addColorStop = function (o, c) { note('canvas', `stop(${word(o)},${c})`); stop.call(this, o, c); };

  /* the sound card */
  const param = name => new Proxy({ value: 0 }, { get: (t, k) => k === 'value' ? t.value : (...args) => { note('sound', `${name}.${String(k)}(${args.map(word)})`); }, set: (t, k, v) => { note('sound', `${name}.${String(k)}=${word(v)}`); t[k] = v; return true; } });
  const node = kind => { const own = { __name: kind }; return new Proxy(own, {
    get: (t, k) => k in t ? t[k] : /^(gain|frequency|detune|Q|threshold|knee|ratio|attack|release|delayTime|playbackRate)$/.test(k) ? (t[k] = param(kind + '.' + k)) : k === 'getFloatTimeDomainData' ? b => b.fill(.5) : typeof k === 'symbol' ? undefined : (...args) => { note('sound', `${kind}.${k}(${args.map(word)})`); return args[0]; },
    set: (t, k, v) => { note('sound', `${kind}.${String(k)}=${word(v)}`); t[k] = v; return true; } }); };
  window.AudioContext = window.webkitAudioContext = function () { return new Proxy({ state: 'running', sampleRate: 8000, destination: node('out'), resume: async () => {}, close: async () => {}, createBuffer: (n, len) => { const ch = Array.from({ length: n }, () => new Float32Array(len)); return { __name: 'buffer' + len, getChannelData: i => ch[i] }; } },
    { get: (t, k) => k === 'currentTime' ? now / 1000 : k in t ? t[k] : /^create/.test(String(k)) ? () => node(String(k).slice(6)) : undefined }); };
  Object.defineProperty(navigator, 'wakeLock', { value: undefined }); Object.defineProperty(navigator, 'vibrate', { value: p => { note('sound', 'buzz ' + p); } });

  /* the network: a Peer whose other end is the test */
  const listeners = () => { const on = {}; return { on(e, f) { (on[e] = on[e] || []).push(f); }, fire(e, x) { (on[e] || []).forEach(f => f(x)); } }; };
  const outbox = []; let peer = null;
  const connection = () => { const c = Object.assign(listeners(), { open: true, peer: 'other', send(m) { const s = JSON.stringify(m); note('sent', byNumbers(s)); outbox.push({ frame: frames.length, m: JSON.parse(s) }); }, close() { c.open = false; c.fire('close'); } }); return c; };
  Object.defineProperty(window, 'Peer', { set() {}, get: () => function () { peer = Object.assign(listeners(), { open: true, destroyed: false, disconnected: false, connect() { peer.last = connection(); window.setTimeout(() => peer.last.fire('open'), 5); return peer.last; }, destroy() { this.destroyed = true; }, reconnect() {}, call: () => null }); const p = peer; window.setTimeout(() => p.fire('open'), 5); return peer; } });

  /* the state, by the names it had before: a new name for the same thing is not a difference. Renamed something in the state? Add it here */
  const OLD_NAMES = { modeT: 'lungeT', swallowed: 'eng', swallowAngle: 'engA', station: 'st', status: 'st' }, WAS_V = ['mawOpen', 'bloomR', 'crawlT', 'chargeT', 'chargesAgain'];
  const byOldNames = (key, x) => {
    if (key === 'lv') return undefined; if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
    const old = {}; for (const k of Object.keys(x)) if (!WAS_V.includes(k)) { if (k === 'sea') old.idx = SEAS.indexOf(x[k]); else old[SEAS.includes(k) ? SEAS.indexOf(k) : OLD_NAMES[k] || k] = x[k]; }
    if ('wob' in x && !('v' in x)) old.v = Number(x[WAS_V.find(k => x[k] !== undefined)] || 0);   // a shadow: these were all one number, called v
    return Object.fromEntries(Object.entries(old).sort(([p], [q]) => p < q ? -1 : 1));
  };

  /* one sixtieth of a second */
  async function tick(n = 1) {
    while (n-- > 0) {
      now += 1000 / 60;
      for (const [id, t] of [...timers].sort((x, y) => x[1].at - y[1].at || x[0] - y[0])) if (t.at <= now && timers.has(id)) { if (t.every) t.at += t.every; else timers.delete(id); t.f(); }
      const due = painters; painters = []; due.forEach(f => f(now));
      await null;
      const st = window.__ls.state, state = st ? JSON.stringify(st, byOldNames) : '', page = frames.length % 10 ? '' : document.getElementById('app').innerHTML + document.body.className;
      if (watch.frame === frames.length) watch.log.push('state ' + state, 'page ' + page);
      frames.push([seen.canvas, seen.sound, seen.sent, mix(0, state), mix(0, page)]);
    }
  }
  window.puppet = { tick, frames, watch, outbox, connection, get peer() { return peer; } };
};
