/* Two Lights — a two-phone co-op game.
   Host phone runs the simulation; guest phone sends its joystick and draws what the host sends.
   Networking is a direct WebRTC data channel via PeerJS (public signaling, no server of our own). */
(() => {
'use strict';

/* ------------------------------------------------------------------ constants */
const COLS = 11, ROWS = 18, CELL = 32;
const W = COLS * CELL, H = ROWS * CELL;
const ORB_R = 10, ORB_SPEED = 150;
const TETHER = 150, TAUT = 0.9 * TETHER;
const SHADOW_R = 13, SHADOW_SPEED = 42, SHADOW_RESPAWN = 9, SHADOW_FADE = 1.6;
const PLATE_R = 17, LANTERN_R = 15, DUAL_R = 44;
const SNAP_MS = 50, INPUT_MS = 33;
const PEER_PREFIX = 'two-lights-v1-';
const ORB_COLORS = ['#ffb347', '#5fe3d9'];
const GROUP_COLORS = ['#b79cff', '#ff8fc8'];
const LEVELS = window.LEVELS;

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/* ------------------------------------------------------------------ level parsing */
function parseLevel(idx) {
  const def = LEVELS[idx];
  const grid = def.map.map(r => [...r]);
  const lanterns = [], plates = [], gates = [], nestDoors = [], shadowSpawns = [], exits = [];
  const starts = [null, null];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = grid[r][c], x = (c + .5) * CELL, y = (r + .5) * CELL;
    switch (ch) {
      case '*': lanterns.push({ c, r, x, y, dual: false }); break;
      case '2': lanterns.push({ c, r, x, y, dual: true }); break;
      case 'p': plates.push({ c, r, x, y, g: 0 }); break;
      case 'q': plates.push({ c, r, x, y, g: 1 }); break;
      case 'g': gates.push({ c, r, g: 0 }); break;
      case 'h': gates.push({ c, r, g: 1 }); break;
      case 'N': nestDoors.push({ c, r }); break;
      case 's': shadowSpawns.push({ x, y }); break;
      case 'E': exits.push({ c, r }); break;
      case 'A': starts[0] = { x, y }; break;
      case 'B': starts[1] = { x, y }; break;
    }
  }
  return { idx, name: def.name, hint: def.hint, grid, lanterns, plates, gates, nestDoors, shadowSpawns, exits, starts };
}

/* ------------------------------------------------------------------ simulation (host) */
function newState(idx) {
  const lv = parseLevel(idx);
  return {
    lv, idx,
    phase: 'play',          // play | complete | end
    time: 0, completeT: 0, fadeIn: 1,
    orbs: lv.starts.map(s => ({ x: s.x, y: s.y, vx: 0, vy: 0 })),
    shadows: lv.shadowSpawns.map(s => ({ x: s.x, y: s.y, vx: 0, vy: 0, sx: s.x, sy: s.y, alive: true, fade: SHADOW_FADE, respawnT: 0, wob: Math.random() * 6 })),
    lit: lv.lanterns.map(() => false),
    gateOpen: [false, false], pressed: [false, false],
    allLit: lv.lanterns.length === 0,
    events: [],
  };
}

// who: 0 Sun, 1 Moon, 2 shadow
function isSolid(st, c, r, who) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const ch = st.lv.grid[r][c];
  switch (ch) {
    case '#': return true;
    case 'a': return who !== 0;
    case 'b': return who !== 1;
    case 'g': return !st.gateOpen[0];
    case 'h': return !st.gateOpen[1];
    case 'N': return !st.allLit;
    default: return false;
  }
}

// Push a circle out of any solid cells around it. Returns the net push vector (or null).
function collide(st, ent, radius, who) {
  let nx = 0, ny = 0, hit = false;
  for (let pass = 0; pass < 2; pass++) {
    const c0 = Math.floor(ent.x / CELL), r0 = Math.floor(ent.y / CELL);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const cc = c0 + dc, rr = r0 + dr;
      if (!isSolid(st, cc, rr, who)) continue;
      const rx = cc * CELL, ry = rr * CELL;
      const px = clamp(ent.x, rx, rx + CELL), py = clamp(ent.y, ry, ry + CELL);
      let dx = ent.x - px, dy = ent.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 >= radius * radius) continue;
      hit = true;
      if (d2 < 1e-6) {
        // centre is inside the cell: leave by the nearest face
        const l = ent.x - rx, rgt = rx + CELL - ent.x, t = ent.y - ry, b = ry + CELL - ent.y;
        const m = Math.min(l, rgt, t, b);
        if (m === l) { ent.x = rx - radius; nx -= 1; }
        else if (m === rgt) { ent.x = rx + CELL + radius; nx += 1; }
        else if (m === t) { ent.y = ry - radius; ny -= 1; }
        else { ent.y = ry + CELL + radius; ny += 1; }
      } else {
        const d = Math.sqrt(d2), push = radius - d;
        dx /= d; dy /= d;
        ent.x += dx * push; ent.y += dy * push; nx += dx; ny += dy;
      }
    }
  }
  return hit ? { nx, ny } : null;
}

function cellOf(x, y) { return [Math.floor(x / CELL), Math.floor(y / CELL)]; }

function segCircleDist(ax, ay, bx, by, px, py) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
  return dist(ax + vx * t, ay + vy * t, px, py);
}

function resetPositions(st) {
  st.orbs.forEach((o, i) => { o.x = st.lv.starts[i].x; o.y = st.lv.starts[i].y; o.vx = o.vy = 0; });
  st.shadows.forEach(s => { s.x = s.sx; s.y = s.sy; s.vx = s.vy = 0; s.alive = true; s.fade = SHADOW_FADE; });
}

function step(st, inputs, dt) {
  st.time += dt;
  st.fadeIn = Math.max(0, st.fadeIn - dt / .7);
  if (st.phase === 'complete') {
    st.completeT -= dt;
    if (st.completeT <= 0) return 'next';
    return null;
  }
  if (st.phase !== 'play') return null;

  // orbs
  st.orbs.forEach((o, i) => {
    const inp = inputs[i] || { x: 0, y: 0 };
    const k = Math.min(1, dt * 14);
    o.vx = lerp(o.vx, inp.x * ORB_SPEED, k);
    o.vy = lerp(o.vy, inp.y * ORB_SPEED, k);
    o.x += o.vx * dt; o.y += o.vy * dt;
    collide(st, o, ORB_R, i);
  });

  // tether: a soft rope of fixed maximum length
  {
    const [a, b] = st.orbs;
    const d = dist(a.x, a.y, b.x, b.y);
    if (d > TETHER) {
      const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, ex = (d - TETHER) / 2;
      a.x += ux * ex; a.y += uy * ex; b.x -= ux * ex; b.y -= uy * ex;
      collide(st, a, ORB_R, 0); collide(st, b, ORB_R, 1);
    }
  }

  // plates and gates (a gate never closes on someone standing in it)
  for (let g = 0; g < 2; g++) {
    const pressed = st.lv.plates.some(p => p.g === g && st.orbs.some(o => dist(o.x, o.y, p.x, p.y) < PLATE_R));
    const occupied = st.lv.gates.some(gt => gt.g === g && st.orbs.some(o => {
      const [c, r] = cellOf(o.x, o.y); return Math.abs(c - gt.c) + Math.abs(r - gt.r) <= 1 && dist(o.x, o.y, (gt.c + .5) * CELL, (gt.r + .5) * CELL) < CELL * .75;
    }));
    st.pressed[g] = pressed;
    st.gateOpen[g] = pressed || (st.gateOpen[g] && occupied);
  }

  // lanterns
  st.lv.lanterns.forEach((l, i) => {
    if (st.lit[i]) return;
    if (l.dual) {
      if (st.orbs.every(o => dist(o.x, o.y, l.x, l.y) < DUAL_R)) { st.lit[i] = true; st.events.push({ e: 'dual', x: l.x, y: l.y, n: st.lit.filter(Boolean).length }); }
    } else if (st.orbs.some(o => dist(o.x, o.y, l.x, l.y) < ORB_R + LANTERN_R)) {
      st.lit[i] = true; st.events.push({ e: 'lit', x: l.x, y: l.y, n: st.lit.filter(Boolean).length });
    }
  });
  st.allLit = st.lit.every(Boolean);

  // shadows
  const [oa, ob] = st.orbs;
  const taut = dist(oa.x, oa.y, ob.x, ob.y) > TAUT;
  let caught = false;
  st.shadows.forEach(s => {
    if (!s.alive) {
      s.respawnT -= dt;
      if (s.respawnT <= 0) { s.alive = true; s.x = s.sx; s.y = s.sy; s.vx = s.vy = 0; s.fade = SHADOW_FADE; }
      return;
    }
    if (s.fade > 0) { s.fade = Math.max(0, s.fade - dt); return; }  // appearing: harmless, still
    s.wob += dt;
    // chase the nearest light, with a lazy wobble
    let tgt = oa; if (dist(ob.x, ob.y, s.x, s.y) < dist(oa.x, oa.y, s.x, s.y)) tgt = ob;
    const d = dist(s.x, s.y, tgt.x, tgt.y) || 1;
    let ux = (tgt.x - s.x) / d, uy = (tgt.y - s.y) / d;
    const w = Math.sin(s.wob * 1.7) * .45;
    const wx = ux - uy * w, wy = uy + ux * w;
    const k = Math.min(1, dt * 2.2);
    s.vx = lerp(s.vx, wx * SHADOW_SPEED, k); s.vy = lerp(s.vy, wy * SHADOW_SPEED, k);
    s.x += s.vx * dt; s.y += s.vy * dt;
    const hit = collide(st, s, SHADOW_R, 2);
    if (hit) { // slide along, with a nudge sideways so it does not sit in corners
      const n = Math.hypot(hit.nx, hit.ny) || 1, nx = hit.nx / n, ny = hit.ny / n;
      const dot = s.vx * nx + s.vy * ny;
      if (dot < 0) { s.vx -= dot * nx; s.vy -= dot * ny; }
      s.vx += -ny * 12 * Math.sign(w || 1); s.vy += nx * 12 * Math.sign(w || 1);
    }
    // dispelled by a taut thread
    if (taut && segCircleDist(oa.x, oa.y, ob.x, ob.y, s.x, s.y) < SHADOW_R + 3) {
      s.alive = false; s.respawnT = SHADOW_RESPAWN; st.events.push({ e: 'dispel', x: s.x, y: s.y });
      return;
    }
    // touching a light
    if (st.orbs.some(o => dist(o.x, o.y, s.x, s.y) < ORB_R + SHADOW_R - 4)) caught = true;
  });
  if (caught) { st.events.push({ e: 'caught' }); resetPositions(st); st.fadeIn = .6; }

  // exit
  if (st.allLit && st.lv.exits.length) {
    const inNest = st.orbs.every(o => { const [c, r] = cellOf(o.x, o.y); return st.lv.exits.some(e => e.c === c && e.r === r); });
    if (inNest) { st.phase = 'complete'; st.completeT = 2.6; st.events.push({ e: 'complete' }); }
  }
  return null;
}

function snapshot(st) {
  const r1 = v => Math.round(v * 10) / 10;
  return {
    t: 's', idx: st.idx, ph: st.phase, ct: r1(st.completeT), fi: r1(st.fadeIn),
    o: st.orbs.map(o => [r1(o.x), r1(o.y)]),
    sh: st.shadows.map(s => [r1(s.x), r1(s.y), s.alive ? 1 : 0, r1(s.fade)]),
    li: st.lit.map(b => b ? 1 : 0).join(''),
    go: st.gateOpen.map(b => b ? 1 : 0), pr: st.pressed.map(b => b ? 1 : 0),
    al: st.allLit ? 1 : 0, pz: $('s-menu').hidden ? 0 : 1,
    ev: st.events.splice(0),
  };
}

/* ------------------------------------------------------------------ audio */
const audio = {
  ctx: null, muted: false,
  init() { try { this.muted = localStorage.getItem('tl-muted') === '1'; } catch (e) {} this.updateBtn(); },
  ensure() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  toggle() { this.muted = !this.muted; try { localStorage.setItem('tl-muted', this.muted ? '1' : '0'); } catch (e) {} this.updateBtn(); if (!this.muted) { this.ensure(); this.tone(660, .15, 'sine', .05); } },
  updateBtn() { $('btn-sound').textContent = this.muted ? '🔇' : '🔊'; },
  tone(freq, dur, type = 'sine', gain = .08, when = 0) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .01); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
  },
  noise(dur = .3, gain = .06) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; g.gain.value = gain;
    s.connect(f).connect(g).connect(c.destination); s.start();
  },
  scale: [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5],
  lit(n) { const f = this.scale[(n - 1) % this.scale.length]; this.tone(f, .5, 'sine', .07); this.tone(f * 2, .3, 'triangle', .02); },
  dual() { this.tone(523.25, .7, 'sine', .06); this.tone(659.25, .7, 'sine', .06, .05); this.tone(783.99, .8, 'sine', .06, .1); },
  dispel() { this.noise(.35, .05); this.tone(220, .25, 'triangle', .03); },
  caught() { this.tone(110, .4, 'sine', .08); this.tone(82, .5, 'triangle', .05, .05); },
  complete() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, .6, 'sine', .06, i * .12)); },
};

/* ------------------------------------------------------------------ rendering */
const canvas = $('c'), ctx = canvas.getContext('2d');
let dpr = 1, scale = 1, ox = 0, oy = 0, cssW = 0, cssH = 0;
let staticLayer = null, staticFor = null;
const particles = [];

function resize() {
  const rect = $('stage').getBoundingClientRect();
  cssW = Math.max(1, rect.width); cssH = Math.max(1, rect.height);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
  scale = Math.min(cssW / W, cssH / H);
  ox = (cssW - W * scale) / 2; oy = (cssH - H * scale) / 2;
  staticFor = null;
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 100));

function buildStatic(lv) {
  const S = scale * dpr;
  const off = document.createElement('canvas');
  off.width = Math.ceil(W * S); off.height = Math.ceil(H * S);
  const g = off.getContext('2d');
  g.setTransform(S, 0, 0, S, 0, 0);
  // floor
  g.fillStyle = '#121833'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = lv.grid[r][c];
    if (ch === '#') continue;
    if ((r + c) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.018)'; g.fillRect(c * CELL, r * CELL, CELL, CELL); }
  }
  // walls
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (lv.grid[r][c] !== '#') continue;
    g.fillStyle = '#272e59'; g.fillRect(c * CELL - .5, r * CELL - .5, CELL + 1, CELL + 1);
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (lv.grid[r][c] !== '#') continue;
    const up = r > 0 && lv.grid[r - 1][c] !== '#', down = r < ROWS - 1 && lv.grid[r + 1][c] !== '#';
    const left = c > 0 && lv.grid[r][c - 1] !== '#', right = c < COLS - 1 && lv.grid[r][c + 1] !== '#';
    g.fillStyle = 'rgba(255,255,255,0.10)';
    if (up) g.fillRect(c * CELL, r * CELL, CELL, 2);
    if (left) g.fillRect(c * CELL, r * CELL, 2, CELL);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    if (down) g.fillRect(c * CELL, r * CELL + CELL - 3, CELL, 3);
    if (right) g.fillRect(c * CELL + CELL - 2, r * CELL, 2, CELL);
  }
  // coloured doors
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = lv.grid[r][c];
    if (ch !== 'a' && ch !== 'b') continue;
    const col = ch === 'a' ? ORB_COLORS[0] : ORB_COLORS[1];
    const x = c * CELL, y = r * CELL;
    g.save(); g.beginPath(); g.rect(x, y, CELL, CELL); g.clip();
    g.globalAlpha = .16; g.fillStyle = col; g.fillRect(x, y, CELL, CELL);
    g.globalAlpha = .5; g.strokeStyle = col; g.lineWidth = 1.5;
    for (let i = -CELL; i < CELL * 2; i += 8) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + CELL, y + CELL); g.stroke(); }
    g.restore();
    g.globalAlpha = 1;
    // emblem: sun ring or crescent
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
    if (ch === 'a') { g.arc(x + CELL / 2, y + CELL / 2, 6, 0, Math.PI * 2); g.stroke(); }
    else { g.arc(x + CELL / 2, y + CELL / 2, 6, Math.PI * .25, Math.PI * 1.75); g.stroke(); }
  }
  // exit nest
  if (lv.exits.length) {
    const xs = lv.exits.map(e => e.c), ys = lv.exits.map(e => e.r);
    const cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2 * CELL, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2 * CELL;
    const rad = Math.max(Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1) * CELL * .9;
    const grd = g.createRadialGradient(cx, cy, 4, cx, cy, rad);
    grd.addColorStop(0, 'rgba(255,214,150,0.22)'); grd.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = grd; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    g.setLineDash([4, 5]); g.strokeStyle = 'rgba(255,214,150,0.55)'; g.lineWidth = 1.5;
    lv.exits.forEach(e => {
      const x = e.c * CELL, y = e.r * CELL;
      // draw only outer edges of the exit region
      const has = (c, r) => lv.exits.some(q => q.c === c && q.r === r);
      g.beginPath();
      if (!has(e.c, e.r - 1)) { g.moveTo(x + 3, y + 3); g.lineTo(x + CELL - 3, y + 3); }
      if (!has(e.c, e.r + 1)) { g.moveTo(x + 3, y + CELL - 3); g.lineTo(x + CELL - 3, y + CELL - 3); }
      if (!has(e.c - 1, e.r)) { g.moveTo(x + 3, y + 3); g.lineTo(x + 3, y + CELL - 3); }
      if (!has(e.c + 1, e.r)) { g.moveTo(x + CELL - 3, y + 3); g.lineTo(x + CELL - 3, y + CELL - 3); }
      g.stroke();
    });
    g.setLineDash([]);
    // little nest twigs
    g.strokeStyle = 'rgba(255,214,150,0.35)'; g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(cx, cy + 4 + i * 2, 14 - i * 2, 6 - i, 0, Math.PI * .1, Math.PI * .9); g.stroke(); }
  }
  // plate rings (base)
  lv.plates.forEach(p => {
    g.strokeStyle = GROUP_COLORS[p.g]; g.globalAlpha = .55; g.lineWidth = 2;
    g.beginPath(); g.arc(p.x, p.y, 11, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  });
  // vignette
  const v = g.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  return off;
}

function star(g, x, y, r, points, inner) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / points, rr = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function glow(g, x, y, r, color, a0) {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, color.replace('A', a0)); grd.addColorStop(1, color.replace('A', 0));
  g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
}
const AMBER_G = 'rgba(255,179,71,A)', TEAL_G = 'rgba(95,227,217,A)', GOLD_G = 'rgba(255,236,170,A)', SHADOW_G = 'rgba(120,60,200,A)';

function spawnParticles(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (.3 + Math.random());
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, decay: .8 + Math.random() * .8, color, size: 1.5 + Math.random() * 2 });
  }
}

/* view: { lv, orbs:[{x,y}], shadows:[{x,y,alive,fade}], lit:[], gateOpen:[], pressed:[], allLit, phase, completeT, fadeIn, time } */
function render(view, now, dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!view || !view.lv) return;
  const lv = view.lv;
  if (!staticLayer || staticFor !== lv) { staticLayer = buildStatic(lv); staticFor = lv; }
  ctx.drawImage(staticLayer, Math.round(ox * dpr), Math.round(oy * dpr));
  const S = scale * dpr;
  ctx.setTransform(S, 0, 0, S, ox * dpr, oy * dpr);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  const t = now / 1000;

  // floor light from the orbs
  ctx.globalCompositeOperation = 'lighter';
  view.orbs.forEach((o, i) => glow(ctx, o.x, o.y, 95, i ? TEAL_G : AMBER_G, .16));
  ctx.globalCompositeOperation = 'source-over';

  // gates
  lv.gates.forEach(gt => {
    const open = view.gateOpen[gt.g], col = GROUP_COLORS[gt.g];
    const x = gt.c * CELL, y = gt.r * CELL;
    const horiz = lv.grid[gt.r][gt.c - 1] === '#' && lv.grid[gt.r][gt.c + 1] === '#'; // bar spans left-right
    ctx.lineCap = 'round';
    if (open) {
      ctx.strokeStyle = col; ctx.globalAlpha = .35; ctx.lineWidth = 3; ctx.setLineDash([3, 6]);
      ctx.beginPath();
      if (horiz) { ctx.moveTo(x + 4, y + CELL / 2); ctx.lineTo(x + CELL - 4, y + CELL / 2); } else { ctx.moveTo(x + CELL / 2, y + 4); ctx.lineTo(x + CELL / 2, y + CELL - 4); }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.beginPath();
      if (horiz) { ctx.moveTo(x + 3, y + CELL / 2); ctx.lineTo(x + CELL - 3, y + CELL / 2); } else { ctx.moveTo(x + CELL / 2, y + 3); ctx.lineTo(x + CELL / 2, y + CELL - 3); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    }
  });
  // nest doors
  lv.nestDoors.forEach(nd => {
    const x = nd.c * CELL, y = nd.r * CELL;
    if (view.allLit) {
      ctx.strokeStyle = 'rgba(255,214,150,0.4)'; ctx.setLineDash([3, 6]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 4, y + CELL / 2); ctx.lineTo(x + CELL - 4, y + CELL / 2); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#e8c889'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 3, y + CELL / 2); ctx.lineTo(x + CELL - 3, y + CELL / 2); ctx.stroke();
      ctx.fillStyle = '#fff3cf'; star(ctx, x + CELL / 2, y + CELL / 2, 5, 5, .45); ctx.fill();
    }
  });
  // plates
  lv.plates.forEach(p => {
    const on = view.pressed[p.g] && view.orbs.some(o => dist(o.x, o.y, p.x, p.y) < PLATE_R);
    ctx.fillStyle = GROUP_COLORS[p.g]; ctx.globalAlpha = on ? .9 : .25;
    ctx.beginPath(); ctx.arc(p.x, p.y, on ? 9 : 6, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    if (on) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y, 30, GROUP_COLORS[p.g] === GROUP_COLORS[0] ? 'rgba(183,156,255,A)' : 'rgba(255,143,200,A)', .35); ctx.globalCompositeOperation = 'source-over'; }
  });
  // lanterns
  lv.lanterns.forEach((l, i) => {
    const lit = view.lit[i];
    const pulse = 1 + Math.sin(t * 3 + i) * .06;
    if (lit) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, l.x, l.y, (l.dual ? 52 : 40) * pulse, GOLD_G, .5); ctx.globalCompositeOperation = 'source-over'; }
    if (l.dual) {
      ctx.fillStyle = lit ? '#fff6d6' : '#2f3660'; ctx.strokeStyle = lit ? '#ffe9a8' : '#6a72a6'; ctx.lineWidth = 1.5;
      star(ctx, l.x, l.y, 13 * (lit ? pulse : 1), 6, .5); ctx.fill(); ctx.stroke();
      if (!lit) { ctx.fillStyle = ORB_COLORS[0]; ctx.beginPath(); ctx.arc(l.x - 4, l.y, 2.5, 0, 7); ctx.fill(); ctx.fillStyle = ORB_COLORS[1]; ctx.beginPath(); ctx.arc(l.x + 4, l.y, 2.5, 0, 7); ctx.fill(); }
    } else {
      ctx.fillStyle = lit ? '#fff0b8' : '#343b68'; ctx.strokeStyle = lit ? '#ffe28a' : '#6a72a6'; ctx.lineWidth = 1.5;
      star(ctx, l.x, l.y, 9 * (lit ? pulse : 1), 5, .48); ctx.fill(); ctx.stroke();
    }
  });
  // shadows
  view.shadows.forEach((s, i) => {
    if (!s.alive) return;
    const a = s.fade > 0 ? 1 - s.fade / SHADOW_FADE : 1;
    const r = SHADOW_R * (0.5 + 0.5 * a);
    ctx.globalAlpha = .95 * a;
    glow(ctx, s.x, s.y, r * 2.6, SHADOW_G, .85);
    ctx.fillStyle = '#120722';
    ctx.beginPath();
    for (let k = 0; k <= 24; k++) { const an = k / 24 * Math.PI * 2, rr = r * (1 + .12 * Math.sin(an * 3 + t * 4 + i)); ctx.lineTo(s.x + Math.cos(an) * rr, s.y + Math.sin(an) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(196,150,255,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#efe6ff';
    ctx.beginPath(); ctx.arc(s.x - 4.5, s.y - 2, 2.2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(s.x + 4.5, s.y - 2, 2.2, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  });
  // thread
  {
    const [a, b] = view.orbs;
    const d = dist(a.x, a.y, b.x, b.y), taut = d > TAUT;
    const sag = Math.min(42, Math.max(0, TETHER - d) * .32);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + sag;
    const grd = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    grd.addColorStop(0, ORB_COLORS[0]); grd.addColorStop(1, ORB_COLORS[1]);
    if (taut) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
    ctx.strokeStyle = taut ? '#ffffff' : grd; ctx.lineWidth = taut ? 2.6 : 2.2; ctx.lineCap = 'round';
    ctx.globalAlpha = taut ? 1 : .85;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // orbs
  view.orbs.forEach((o, i) => {
    const col = ORB_COLORS[i];
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, o.x, o.y, 30, i ? TEAL_G : AMBER_G, .55); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(o.x, o.y, ORB_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(o.x - 3, o.y - 3.5, 4, 0, Math.PI * 2); ctx.fill();
  });
  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt * p.decay; if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy *= .96;
    ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // level fade-in / completion banner
  if (view.fadeIn > 0) { ctx.fillStyle = `rgba(11,16,32,${view.fadeIn})`; ctx.fillRect(0, 0, W, H); }
  if (view.phase === 'complete') {
    const a = clamp((2.6 - view.completeT) * 2, 0, 1);
    ctx.fillStyle = `rgba(11,16,32,${a * .55})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a; ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('✦  Lanterns lit  ✦', W / 2, H / 2 - 12);
    ctx.font = '15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillStyle = '#c9c2ff';
    ctx.fillText(view.idx + 1 < LEVELS.length ? 'Next: ' + LEVELS[view.idx + 1].name : 'That was the last one', W / 2, H / 2 + 18);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // joysticks (screen space)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const j of Object.values(sticks)) {
    ctx.globalAlpha = .9;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(j.bx, j.by, 46, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.fillStyle = (j.orb === 1 ? 'rgba(95,227,217,' : 'rgba(255,179,71,') + '0.75)';
    ctx.beginPath(); ctx.arc(j.bx + j.dx * 46, j.by + j.dy * 46, 20, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/* ------------------------------------------------------------------ input */
const sticks = {};     // pointerId -> {bx,by,dx,dy,orb}
const keys = {};
let mode = null;       // 'host' | 'guest' | 'solo'
let myOrb = 0;

function stickOrbFor(x) {
  if (mode === 'solo') return x < cssW / 2 ? 0 : 1;
  return myOrb;
}
canvas.addEventListener('pointerdown', e => {
  if (!mode) return;
  audio.ensure();
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const orb = stickOrbFor(x);
  if (Object.values(sticks).some(s => s.orb === orb)) return;
  sticks[e.pointerId] = { bx: x, by: y, dx: 0, dy: 0, orb };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  const j = sticks[e.pointerId]; if (!j) return;
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  let dx = x - j.bx, dy = y - j.by; const d = Math.hypot(dx, dy), max = 46;
  if (d > max) { // drag the base along so long swipes keep steering
    j.bx = x - dx / d * max; j.by = y - dy / d * max; dx = dx / d * max; dy = dy / d * max;
  }
  j.dx = dx / max; j.dy = dy / max;
  e.preventDefault();
});
const endStick = e => { delete sticks[e.pointerId]; };
canvas.addEventListener('pointerup', endStick); canvas.addEventListener('pointercancel', endStick);
window.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault(); });
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

function inputFor(orb) {
  let x = 0, y = 0;
  for (const j of Object.values(sticks)) if (j.orb === orb) { x += j.dx; y += j.dy; }
  const wasd = orb === 0 || mode !== 'solo', arrows = orb === 1 || mode !== 'solo';
  if (wasd) { if (keys['a']) x -= 1; if (keys['d']) x += 1; if (keys['w']) y -= 1; if (keys['s']) y += 1; }
  if (arrows) { if (keys['arrowleft']) x -= 1; if (keys['arrowright']) x += 1; if (keys['arrowup']) y -= 1; if (keys['arrowdown']) y += 1; }
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  return { x, y };
}
// debug hook for automated testing
window.__tl = { setInput(orb, x, y) { forcedInputs[orb] = (x === null) ? null : { x, y }; }, get state() { return state; }, get mode() { return mode; } };
const forcedInputs = [null, null];

/* ------------------------------------------------------------------ networking */
const net = {
  peer: null, conn: null, code: null, role: null, wantReconnect: false, retryT: null,
  status(s, isErr) { const el = this.role === 'host' ? $('host-status') : $('join-status'); if (el) { el.textContent = s; el.classList.toggle('err', !!isErr); } },
  genCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 4; i++) s += A[Math.floor(Math.random() * A.length)]; return s; },
  peerOpts() { return { debug: 1 }; },

  host() {
    this.role = 'host'; this.code = this.genCode(); this.wantReconnect = true;
    $('host-code').textContent = this.code; $('wait-code').textContent = this.code;
    this.status('Connecting to the matchmaking service…');
    this.destroyPeer();
    const p = this.peer = new Peer(PEER_PREFIX + this.code, this.peerOpts());
    p.on('open', () => { if (this.peer !== p) return; this.status('Waiting for your partner…'); setConn('warn'); });
    p.on('connection', c => {
      if (this.peer !== p) return;
      if (this.conn && this.conn.open) { c.close(); return; }
      this.attach(c);
    });
    p.on('disconnected', () => { if (this.peer === p && this.wantReconnect) setTimeout(() => { try { if (this.peer === p && !p.destroyed) p.reconnect(); } catch (e) {} }, 800); });
    p.on('error', err => {
      if (this.peer !== p) return;
      if (err.type === 'unavailable-id') { this.host(); return; }  // code taken: roll another
      this.status(friendlyError(err), true); setConn('warn');
    });
  },

  join(code) {
    this.role = 'guest'; this.code = code; this.wantReconnect = true;
    $('wait-code').textContent = code;
    this.status('Connecting to the matchmaking service…');
    this.destroyPeer();
    const p = this.peer = new Peer(this.peerOpts());
    p.on('open', () => { if (this.peer === p) this.dial(); });
    p.on('disconnected', () => { if (this.peer === p && this.wantReconnect) setTimeout(() => { try { if (this.peer === p && !p.destroyed) p.reconnect(); } catch (e) {} }, 800); });
    p.on('error', err => {
      if (this.peer !== p) return;
      if (err.type === 'peer-unavailable') { this.status('No game with that code yet. Is your partner on the "Your code" screen? Trying again…', true); this.scheduleDial(2500); return; }
      this.status(friendlyError(err), true); setConn('warn');
    });
  },
  dial() {
    if (!this.peer || this.peer.destroyed || this.role !== 'guest') return;
    this.status('Looking for ' + this.code + '…');
    const c = this.peer.connect(PEER_PREFIX + this.code, { serialization: 'json', reliable: true });
    if (c) this.attach(c);
  },
  scheduleDial(ms) { clearTimeout(this.retryT); if (this.wantReconnect) this.retryT = setTimeout(() => this.dial(), ms); },

  attach(c) {
    this.conn = c;
    c.on('open', () => { if (this.conn !== c) return; setConn('ok'); this.status('Connected'); onConnected(); });
    c.on('data', d => { if (this.conn === c) onMessage(d); });
    c.on('close', () => { if (this.conn !== c) return; this.conn = null; setConn('warn'); onDisconnected(); if (this.role === 'guest') this.scheduleDial(1200); });
    c.on('error', () => { if (this.conn !== c) return; setConn('warn'); if (this.role === 'guest') this.scheduleDial(2000); });
  },
  send(msg) { const c = this.conn; if (c && c.open) { try { c.send(msg); } catch (e) {} } },
  get connected() { return !!(this.conn && this.conn.open); },
  destroyPeer() { clearTimeout(this.retryT); if (this.peer) { try { this.peer.destroy(); } catch (e) {} } this.peer = null; this.conn = null; },
  leave() { this.wantReconnect = false; this.destroyPeer(); this.role = null; },
};
function friendlyError(err) {
  switch (err.type) {
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed': return 'Could not reach the matchmaking service. Check the connection and try again.';
    case 'browser-incompatible': return 'This browser cannot make direct connections. Try Safari or Chrome.';
    default: return 'Connection problem: ' + (err.type || err.message || 'unknown');
  }
}
function setConn(s) { const d = $('conn-dot'); d.className = s; }

// Page was hidden (phone locked) and is back: poke the connection.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !net.role) return;
  try { if (net.peer && net.peer.disconnected && !net.peer.destroyed) net.peer.reconnect(); } catch (e) {}
  if (net.role === 'guest' && !net.connected) net.scheduleDial(500);
  requestWakeLock();
});

/* ------------------------------------------------------------------ game flow */
let state = null;          // host/solo simulation
let remote = null;         // guest: {snaps:[{t, s}], lv, idx}
let lastFrame = 0, acc = 0, lastSnapSent = 0, lastInputSent = 0, lastInput = null;
let running = false;
let hintTimer = null;

const screens = ['s-title', 's-host', 's-join', 's-menu', 's-wait', 's-end'];
function show(id) { screens.forEach(s => { $(s).hidden = s !== id; }); }
function hideScreens() { screens.forEach(s => { $(s).hidden = true; }); }

function showHint(text) {
  const h = $('hint'); h.textContent = text; h.classList.add('show');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.remove('show'), 5500);
}

let hudCache = '';
function updateHud(view) {
  if (!view || !view.lv) return;
  const n = view.lit.filter(Boolean).length;
  const key = `${view.idx}|${n}|${view.lit.length}`;
  if (key === hudCache) return;
  hudCache = key;
  $('hud-level').querySelector('.name').textContent = `${view.idx + 1} · ${view.lv.name}`;
  $('hud-lanterns').textContent = `✦ ${n}/${view.lit.length}`;
}

let wakeLock = null;
async function requestWakeLock() {
  try { if ('wakeLock' in navigator && running && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
}

function startGame(asMode) {
  mode = asMode; myOrb = asMode === 'guest' ? 1 : 0;
  hideScreens(); $('hud').hidden = false;
  if (mode !== 'guest') { state = newState(0); showHint(state.lv.hint); updateHud(state); }
  else { remote = { snaps: [], lv: null, idx: -1 }; }
  running = true; lastFrame = performance.now(); acc = 0;
  resize(); requestWakeLock();
  if (mode === 'solo') setConn('ok');
  requestAnimationFrame(frame);
}

function loadLevel(idx) {
  if (idx >= LEVELS.length) { state.phase = 'end'; return; }
  state = newState(idx);
  state.events.push({ e: 'level', idx });
  updateHud(state);
}

function endGame() {
  running = false; partnerPaused = false; mode = null; state = null; remote = null;
  for (const k in sticks) delete sticks[k];
  net.leave(); setConn('');
  $('hud').hidden = true; $('hint').classList.remove('show');
  if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
  show('s-title');
}

function handleEvents(evs, lvForEvents) {
  evs.forEach(ev => {
    switch (ev.e) {
      case 'lit': audio.lit(ev.n); spawnParticles(ev.x, ev.y, '#ffe9a8', 14, 70); break;
      case 'dual': audio.dual(); spawnParticles(ev.x, ev.y, '#fff6d6', 26, 90); break;
      case 'dispel': audio.dispel(); spawnParticles(ev.x, ev.y, '#b79cff', 18, 60); break;
      case 'caught': audio.caught(); break;
      case 'complete': audio.complete(); break;
      case 'level': if (lvForEvents) showHint(lvForEvents.hint); break;
    }
  });
}

function onConnected() {
  partnerPaused = false;
  if (net.role === 'host') {
    if (!running) startGame('host');
    else hideScreens();
    net.send({ t: 'hello', v: 1 });
  } else {
    if (!running) startGame('guest'); else hideScreens();
    net.send({ t: 'hello', v: 1 });
  }
}
function onDisconnected() {
  if (!running) return;
  $('wait-title').textContent = net.role === 'host' ? 'Your partner\'s light flickered…' : 'Reconnecting to your partner…';
  $('wait-sub').textContent = net.role === 'host' ? 'Waiting for them to come back. The code is still' : 'Hold on, trying to find them again.';
  $('wait-code').style.display = net.role === 'host' ? '' : 'none';
  show('s-wait');
}

function onMessage(d) {
  if (!d || typeof d !== 'object') return;
  if (mode === 'host' || net.role === 'host') {
    if (d.t === 'in') { forcedInputs[1] = null; guestInput = { x: clamp(+d.x || 0, -1, 1), y: clamp(+d.y || 0, -1, 1) }; }
    else if (d.t === 'cmd' && d.c === 'pause') setPartnerPaused(true);
    else if (d.t === 'cmd' && d.c === 'resume') setPartnerPaused(false);
    else if (d.t === 'cmd' && state) applyCommand(d.c);
  } else if (d.t === 's' && remote) {
    if (!!d.pz !== partnerPaused && $('s-menu').hidden) setPartnerPaused(!!d.pz);
    remote.snaps.push({ t: performance.now(), s: d });
    if (remote.snaps.length > 6) remote.snaps.shift();
    if (d.idx !== remote.idx) { remote.idx = d.idx; remote.lv = parseLevel(d.idx); showHint(remote.lv.hint); }
    if (d.ev && d.ev.length) handleEvents(d.ev.filter(e => e.e !== 'level'), remote.lv);
    if (d.ph === 'end') { show('s-end'); } else if (!$('s-end').hidden) hideScreens();
  }
}
let guestInput = { x: 0, y: 0 };
let partnerPaused = false;

function setPartnerPaused(on) {
  partnerPaused = on;
  if (!running) return;
  if (on) {
    $('wait-title').textContent = 'Your partner paused the game';
    $('wait-sub').textContent = 'It carries on as soon as they tap Keep playing.';
    $('wait-code').style.display = 'none';
    show('s-wait');
  } else if (!$('s-wait').hidden && net.connected) hideScreens();
}

function applyCommand(c) {
  if (!state) return;
  if (c === 'restart') loadLevel(state.idx);
  else if (c === 'skip') loadLevel(Math.min(LEVELS.length - 1, state.idx + 1));
  else if (c === 'again') { loadLevel(0); hideScreens(); }
  if (state.phase === 'end') show('s-end');
}

function guestView(now) {
  const sn = remote.snaps; if (!sn.length || !remote.lv) return null;
  const rt = now - SNAP_MS * 1.6;
  let a = sn[0], b = sn[0];
  for (let i = 0; i < sn.length; i++) { if (sn[i].t <= rt) a = sn[i]; if (sn[i].t >= rt) { b = sn[i]; break; } b = sn[i]; }
  const u = b.t > a.t ? clamp((rt - a.t) / (b.t - a.t), 0, 1) : 1;
  const A = a.s, B = b.s;
  const latest = sn[sn.length - 1].s;
  return {
    lv: remote.lv, idx: latest.idx, phase: latest.ph, completeT: latest.ct, fadeIn: latest.fi, time: now / 1000,
    orbs: B.o.map((p, i) => ({ x: lerp(A.o[i] ? A.o[i][0] : p[0], p[0], u), y: lerp(A.o[i] ? A.o[i][1] : p[1], p[1], u) })),
    shadows: B.sh.map((s, i) => ({ x: A.sh[i] && A.sh[i][2] ? lerp(A.sh[i][0], s[0], u) : s[0], y: A.sh[i] && A.sh[i][2] ? lerp(A.sh[i][1], s[1], u) : s[1], alive: !!s[2], fade: s[3] })),
    lit: [...latest.li].map(c => c === '1'), gateOpen: latest.go.map(Boolean), pressed: latest.pr.map(Boolean), allLit: !!latest.al,
  };
}

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  let dt = Math.min(.1, (now - lastFrame) / 1000); lastFrame = now;
  let view = null;

  if (mode === 'host' || mode === 'solo') {
    const paused = (mode === 'host' && (!net.connected || partnerPaused)) || !$('s-menu').hidden;
    if (!paused && state && state.phase !== 'end') {
      const inputs = [forcedInputs[0] || inputFor(0), mode === 'solo' ? (forcedInputs[1] || inputFor(1)) : guestInput];
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const r = step(state, inputs, 1 / 60);
        if (r === 'next') { loadLevel(state.idx + 1); if (state.phase === 'end') { show('s-end'); break; } }
      }
      if (state.events.length) { handleEvents(state.events, state.lv); if (mode === 'solo') state.events.length = 0; }
      updateHud(state);
    }
    view = state;
    if (mode === 'host' && net.connected && now - lastSnapSent >= SNAP_MS) { lastSnapSent = now; net.send(snapshot(state)); }
  } else if (mode === 'guest') {
    const inp = forcedInputs[1] || inputFor(1);
    if (now - lastInputSent >= INPUT_MS && (!lastInput || inp.x !== lastInput.x || inp.y !== lastInput.y || now - lastInputSent > 400)) {
      lastInputSent = now; lastInput = inp; net.send({ t: 'in', x: Math.round(inp.x * 100) / 100, y: Math.round(inp.y * 100) / 100 });
    }
    view = guestView(now);
    if (view) updateHud(view);
  }
  render(view, now, dt);
}

/* ------------------------------------------------------------------ UI wiring */
audio.init();
$('btn-host').onclick = () => { audio.ensure(); show('s-host'); net.host(); };
$('btn-join').onclick = () => { audio.ensure(); show('s-join'); $('join-status').textContent = ''; setTimeout(() => $('join-code').focus(), 50); };
$('btn-solo').onclick = () => { audio.ensure(); startGame('solo'); showHint('Left thumb moves Sun, right thumb moves Moon. ' + LEVELS[0].hint); };
$('btn-host-cancel').onclick = () => { net.leave(); setConn(''); show('s-title'); };
$('btn-join-cancel').onclick = () => { net.leave(); setConn(''); show('s-title'); };
$('btn-join-go').onclick = () => {
  const code = $('join-code').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length !== 4) { $('join-status').textContent = 'The code is 4 letters.'; return; }
  $('join-code').value = code; $('join-code').blur(); audio.ensure(); net.join(code);
};
$('join-code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join-go').click(); });
$('join-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('btn-sound').onclick = () => audio.toggle();
$('btn-menu').onclick = () => { if (!running) return; show('s-menu'); if (mode === 'guest') net.send({ t: 'cmd', c: 'pause' }); };
$('btn-resume').onclick = () => { hideScreens(); if (mode === 'guest') net.send({ t: 'cmd', c: 'resume' }); };
$('btn-restart').onclick = () => { hideScreens(); if (mode === 'guest') { net.send({ t: 'cmd', c: 'restart' }); net.send({ t: 'cmd', c: 'resume' }); } else applyCommand('restart'); };
$('btn-skip').onclick = () => { hideScreens(); if (mode === 'guest') { net.send({ t: 'cmd', c: 'skip' }); net.send({ t: 'cmd', c: 'resume' }); } else applyCommand('skip'); };
$('btn-leave').onclick = endGame;
$('btn-wait-leave').onclick = endGame;
$('btn-end-leave').onclick = endGame;
$('btn-again').onclick = () => { if (mode === 'guest') net.send({ t: 'cmd', c: 'again' }); else applyCommand('again'); };

resize();
render(null, 0, 0);
})();
