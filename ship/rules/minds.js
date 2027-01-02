/* What each shadow does with itself.
   A mind is given the sea, the shadow, `go` (where the ship is from here, and where this shadow wants to go) and `near` (what everyone needs to know this step). */
import { TAU, adiff, dist, lerp, lerpAngle, rnd } from '../../engine/math.js';
import { ETYPES, isGuardian } from '../content/shadows.js';
import { CELL, FIREFLY } from '../content/tuning.js';
import { bossPhase, hurtShip, inLight, lightNear, seek, spawnEnemy } from './combat.js';
import { GUARDIAN_MINDS, guardianAsleep, guardianBlink, guardianHeart, guardianRoar } from './guardians.js';
import { sacMind } from './hollow-mother.js';
import { isSolid, los, rockAdj } from './sea.js';
import { shellbackMind } from './shellback.js';
import { coldMind } from './last-dark.js';
import { trumpetMind } from './siren-mother.js';
import { flurryMind } from './winter-mother.js';

function wispMind(st, e, go, { ship }) {
  const w = Math.sin(e.wob * 1.6) * .5; const s = seek(st, e, ship.x, ship.y); go.tx = s.x - s.y * w; go.ty = s.y + s.x * w;
}

function hunterMind(st, e, go, { dt, ship, openSide, hunters }) {
  // pack: each takes a slot on the unshielded side, circles there, then dives when ready
  const k = hunters.indexOf(e), n = hunters.length;
  const slot = openSide + (k - (n - 1) / 2) * .8;
  if (e.mode === 'dive') {
    e.diveT -= dt; go.tx = e.dvx; go.ty = e.dvy; go.speed = 340; go.lock = true;
    if (e.diveT <= 0) { e.mode = 'circle'; e.cool = rnd(2.8, 4.5); }
  } else {
    e.mode = 'circle'; e.cool -= dt;
    // swing round the ship toward the slot rather than through it
    const cur = Math.atan2(e.y - ship.y, e.x - ship.x), off = adiff(slot, cur);
    const next = Math.abs(off) > .35 ? cur + Math.sign(off) * .7 : slot;
    const px = ship.x + Math.cos(next) * 230, py = ship.y + Math.sin(next) * 230;
    const s = seek(st, e, px, py); const pd = dist(e.x, e.y, ship.x + Math.cos(slot) * 230, ship.y + Math.sin(slot) * 230);
    go.tx = s.x * Math.min(1, pd / 80); go.ty = s.y * Math.min(1, pd / 80);
    e.tele = pd < 120 && e.cool > 0 && e.cool < .5 ? 1 - e.cool / .5 : 0;
    if (e.cool <= 0 && pd < 90) { e.mode = 'dive'; e.diveT = .75; e.dvx = go.ux; e.dvy = go.uy; e.tele = 0; st.events.push({ e: 'dive', x: e.x, y: e.y }); }
  }
}

// a shade hunts as a hunter does, in a pack of those of its own kind that are about the ship. One that has lost the ship goes back into the dark
const SHADE = { pack: 700, lost: 900, fades: 6, rises: 1.2 };
function shadeMind(st, e, go, near) {
  // it comes up out of the dark as the Big Dark does: a shape in the water for a second before it is whole, and until then it touches nothing and nothing touches it
  if (e.up === undefined) e.up = SHADE.rises;
  if (e.up > 0) { e.up -= near.dt; e.sink = e.up > 0 ? .52 + .48 * e.up / SHADE.rises : 0; go.tx = go.ty = 0; return; }
  e.lostT = go.d > SHADE.lost ? (e.lostT || 0) + near.dt : 0; if (e.lostT > SHADE.fades) { e.hp = 0; e.faded = true; return; }
  hunterMind(st, e, go, { ...near, hunters: st.enemies.filter(z => z.type === e.type && (z === e || dist(z.x, z.y, near.ship.x, near.ship.y) < SHADE.pack)) });
}

function spitterMind(st, e, go, { dt, ship, openSide }) {
  // keep a middle distance on the open side; lead the shot
  const side = (e.id % 2) ? .7 : -.7, want = openSide + side;
  const cur = Math.atan2(e.y - ship.y, e.x - ship.x), off = adiff(want, cur);
  const next = Math.abs(off) > .35 ? cur + Math.sign(off) * .6 : want;
  const px = ship.x + Math.cos(next) * 290, py = ship.y + Math.sin(next) * 290;
  const s = seek(st, e, px, py); const pd = dist(e.x, e.y, px, py);
  go.tx = s.x * Math.min(1, pd / 60); go.ty = s.y * Math.min(1, pd / 60);
  e.cool -= dt; e.tele = go.d < 560 && e.cool > 0 && e.cool < .5 ? 1 - e.cool / .5 : 0;
  if (e.cool <= 0 && go.d < 560) {
    e.cool = 2.4; e.mouth = .5;
    const tt = go.d / 175, lx = ship.x + ship.vx * tt * .8, ly = ship.y + ship.vy * tt * .8;
    const la = Math.atan2(ly - e.y, lx - e.x);
    st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(la) * e.r, y: e.y + Math.sin(la) * e.r, vx: Math.cos(la) * 175, vy: Math.sin(la) * 175, life: 4.5 });
    st.events.push({ e: 'spit', x: e.x, y: e.y });
  }
}

function magpieMind(st, e, go, { dt, ship, openSide, followers }) {
  const carrying = st.ff.some(f => f.status === FIREFLY.STOLEN && f.by === e.id);
  if (e.mode === 'flee') {
    e.fleeT -= dt;
    if (!e.far || dist(e.x, e.y, e.far[0], e.far[1]) < 70) { if (carrying) { e.mode = 'hover'; } else if (e.fleeT <= 0) e.mode = ''; }
    else { const s = seek(st, e, e.far[0], e.far[1]); go.tx = s.x; go.ty = s.y; }
    if (e.fleeT <= 0 && !carrying) e.mode = '';
  } else if (e.mode === 'hover') {
    const w = Math.sin(e.wob * 2); go.tx = Math.cos(e.wob) * .3 * w; go.ty = Math.sin(e.wob * .7) * .3; go.speed = 60;
    if (!carrying) e.mode = '';
  } else if (followers.length && !carrying) {
    // sneak in from the open side
    const px = ship.x + Math.cos(openSide) * 20, py = ship.y + Math.sin(openSide) * 20;
    const s = seek(st, e, px, py); go.tx = s.x; go.ty = s.y;
  } else {
    const ang = e.wob * .8, px = ship.x + Math.cos(ang) * 260, py = ship.y + Math.sin(ang) * 260;
    const s = seek(st, e, px, py); go.tx = s.x * .8; go.ty = s.y * .8;
  }
}

function lurkerMind(st, e, go, { dt }) {
  if (e.mode === 'hide' && inLight(st, e.x, e.y)) e.mode = 'return';   // nothing hides in a light
  if (e.mode === 'hide') {
    e.cool -= dt;
    if (e.cool <= 0 && go.d < 230) { e.mode = 'lunge'; e.modeT = .55; e.dvx = go.ux; e.dvy = go.uy; st.events.push({ e: 'lunge', x: e.x, y: e.y }); }
  } else if (e.mode === 'lunge') {
    e.modeT -= dt; go.tx = e.dvx; go.ty = e.dvy; go.lock = true;
    if (e.modeT <= 0) e.mode = 'return';
  } else {
    const hd = dist(e.x, e.y, e.sx, e.sy);
    if (hd < 12 && inLight(st, e.sx, e.sy)) { go.tx = go.ty = 0; e.cool -= dt; if (e.cool <= 0 && go.d < 230) { e.mode = 'lunge'; e.modeT = .55; e.dvx = go.ux; e.dvy = go.uy; e.cool = 2.6; st.events.push({ e: 'lunge', x: e.x, y: e.y }); } }   // caught out in a light: it lunges from where it sits, in plain sight
    else if (hd < 12) { e.mode = 'hide'; e.cool = 2.6; e.x = e.sx; e.y = e.sy; e.vx = e.vy = 0; }
    else { const s = seek(st, e, e.sx, e.sy); go.tx = s.x; go.ty = s.y; go.speed = 170; }
  }
}

function barnacleMind(st, e, go, { dt, ship }) {
  // clings to rock, crawls along it toward the ship, shoots down clear lines
  go.tx = go.ty = 0;
  if (go.d < 640) {
    e.cool -= dt;
    if (e.cool <= 0 && go.d < 470 && los(st, e.x, e.y, ship.x, ship.y)) { e.cool = 2.3; e.mouth = .4; const a = Math.atan2(go.uy, go.ux); st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 185, vy: Math.sin(a) * 185, life: 4 }); st.events.push({ e: 'spit', x: e.x, y: e.y }); }
    e.crawlT = (e.crawlT || 0) - dt;
    if (e.crawlT <= 0) {
      e.crawlT = 1.3; const c0 = Math.floor(e.x / CELL), r0 = Math.floor(e.y / CELL); let best = null;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const c = c0 + dc, r = r0 + dr; if ((dr || dc) && !isSolid(st, c, r) && rockAdj(st, c, r)) { const px = (c + .5) * CELL, py = (r + .5) * CELL, dd = dist(px, py, ship.x, ship.y); if (dd < go.d - 20 && (!best || dd < best.dd)) best = { px, py, dd }; } }
      if (best) { e.tx = best.px; e.ty = best.py; }
    }
    if (e.tx !== undefined) { const k2 = Math.min(1, dt * 1.6); e.x = lerp(e.x, e.tx, k2); e.y = lerp(e.y, e.ty, k2); }
  }
}

function huskMind(st, e, go, { dt }) {
  go.tx = go.ty = 0; e.cool -= dt;
  if (e.cool <= 0) { e.type = 'barnacle'; e.hp = ETYPES.barnacle.hp; e.flash = .3; e.cool = 1; st.events.push({ e: 'wake', x: e.x, y: e.y }); }
}

function carapaceMind(st, e, go, { dt, ship }) {
  e.crack = Math.max(0, e.crack - dt);
  if (e.mode === 'sleep') { go.tx = go.ty = 0; if (go.d < 520) e.mode = 'stalk'; }
  else if (e.mode === 'stalk') {
    e.face = lerpAngle(e.face, Math.atan2(go.uy, go.ux), Math.min(1, dt * 4));
    const px = ship.x - go.ux * 250, py = ship.y - go.uy * 250; const sk = seek(st, e, px, py); const pd = dist(e.x, e.y, px, py); go.tx = sk.x * Math.min(1, pd / 80); go.ty = sk.y * Math.min(1, pd / 80);
    e.cool -= dt; if (e.cool <= 0 && go.d < 340 && los(st, e.x, e.y, ship.x, ship.y)) { e.mode = 'windup'; e.modeT = .85; st.events.push({ e: 'rear', x: e.x, y: e.y }); }
  } else if (e.mode === 'windup') { e.face = Math.atan2(go.uy, go.ux); go.tx = -go.ux * .4; go.ty = -go.uy * .4; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = .6; e.dvx = Math.cos(e.face); e.dvy = Math.sin(e.face); st.events.push({ e: 'lunge', x: e.x, y: e.y }); } }
  else if (e.mode === 'charge') { go.tx = e.dvx; go.ty = e.dvy; go.speed = 560; go.lock = true; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'stalk'; e.cool = 2.6; } }
  else if (e.mode === 'stun') { go.tx = go.ty = 0; e.modeT -= dt; if (e.modeT <= 0) { e.mode = 'stalk'; e.cool = 1.5; } }
}

function siphonMind(st, e, go, { dt, ship }) {
  e.cool -= dt;
  if (e.mode === 'closed') { e.mawOpen = Math.max(0, (e.mawOpen || 0) - dt * 2); if (e.cool <= 0 && go.d < 620) { e.mode = 'open'; e.cool = 4.2; e.modeT = 0; st.events.push({ e: 'maw', x: e.x, y: e.y }); } }
  else { e.mawOpen = Math.min(1, (e.mawOpen || 0) + dt * 3); e.modeT -= dt; if (e.modeT <= 0) { e.modeT = 1; if (st.enemies.filter(z => z.type === 'mine').length < 8) { const a = Math.random() * TAU; const m = spawnEnemy(st, 'mine', e.x + Math.cos(a) * (e.r + 40), e.y + Math.sin(a) * (e.r + 40)); m.cool = 0; } } if (e.cool <= 0) { e.mode = 'closed'; e.cool = 5; } }
  if (go.d > 240 && go.d < 700) { const sk = seek(st, e, ship.x, ship.y); go.tx = sk.x; go.ty = sk.y; } else go.tx = go.ty = 0;
}

function broodMind(st, e, go, { dt }) {
  if (e.mode === 'sleep') { go.tx = go.ty = 0; if (go.d < 540) e.mode = ''; }
  else {
    const want = go.d < 300 ? -1 : go.d > 400 ? 1 : 0; if (want) { go.tx = go.ux * want; go.ty = go.uy * want; }
    const w = Math.sin(e.wob * .9) * .5; const ox = go.tx; go.tx = go.tx - go.ty * w; go.ty = go.ty + ox * w;
    e.cool -= dt; e.tele = go.d < 560 && e.cool > 0 && e.cool < .6 ? 1 - e.cool / .6 : 0;
    if (e.cool <= 0 && go.d < 560) { e.cool = 4.4; e.mouth = .6; const a = Math.atan2(go.uy, go.ux); st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, life: 3.4, goo: 1 }); st.events.push({ e: 'spit', x: e.x, y: e.y }); }
  }
}

function sporeMind(st, e, go, { dt, ship }) {
  go.tx = go.ty = 0;
  if (e.mode === 'beep') { e.cool -= dt; if (e.cool <= 0) { e.mode = 'bloom'; e.modeT = 0; e.bloomR = 0; e.drain = 1.2; st.events.push({ e: 'bloom', x: e.x, y: e.y }); } }
  else if (e.mode === 'bloom') {
    e.modeT += dt; e.bloomR = e.modeT < 10 ? 420 * (e.modeT / 10) : e.modeT < 16 ? 420 : Math.max(0, 420 * (1 - (e.modeT - 16) / 3));
    if (e.modeT > 19) { e.hp = 0; e.faded = true; }
    if (go.d < e.bloomR && !lightNear(st, ship.x, ship.y, 230) && !inLight(st, ship.x, ship.y)) { e.drain = (e.drain || 0) - dt; if (e.drain <= 0) { e.drain = 2.4; hurtShip(st, go.ux, go.uy, 0); } }
  }
}

function skaterMind(st, e, go, { dt, ship }) {
  // stands, marks where the ship will be, and crosses the ice to it in one straight line. Once it is off it cannot turn
  e.modeT = (e.modeT ?? rnd(.6, 1.2)) - dt;
  if (e.mode === 'glide') { go.tx = e.dvx; go.ty = e.dvy; go.speed = 390; go.lock = true; if (e.modeT <= 0) { e.mode = ''; e.modeT = rnd(1.1, 1.8); } return; }
  if (go.d > 420 || !los(st, e.x, e.y, ship.x, ship.y)) { const s = seek(st, e, ship.x, ship.y); go.tx = s.x; go.ty = s.y; go.speed = 130; e.modeT = Math.max(e.modeT, .7); e.tele = 0; return; }
  go.tx = go.ty = 0; e.tele = e.modeT < .7 ? 1 - Math.max(0, e.modeT) / .7 : 0;
  if (e.modeT > 0) return;
  const ahead = go.d / 390 * .6, a = Math.atan2(ship.y + ship.vy * ahead - e.y, ship.x + ship.vx * ahead - e.x);
  e.mode = 'glide'; e.modeT = 1.2; e.dvx = Math.cos(a); e.dvy = Math.sin(a); e.tele = 0; st.events.push({ e: 'dive', x: e.x, y: e.y });
}

export function drawnToLight(st, e, go, lure) {
  // drawn to the light like a moth: circle it, forget the ship
  const ld = dist(lure.x, lure.y, e.x, e.y), s = seek(st, e, lure.x, lure.y), w = ld < 60 ? 1 : .35;
  go.tx = s.x * (ld < 40 ? 0 : 1) - s.y * w; go.ty = s.y * (ld < 40 ? 0 : 1) + s.x * w; go.speed = Math.min(go.speed, 200);
  if (e.mode === 'dive') e.mode = 'circle';
}

// what each shadow does with itself, by type. A new shadow needs a line here, one in ETYPES and one in PORTRAITS
const MINDS = { wisp: wispMind, hunter: hunterMind, shade: shadeMind, spitter: spitterMind, magpie: magpieMind, lurker: lurkerMind, barnacle: barnacleMind, husk: huskMind, carapace: carapaceMind, shellback: shellbackMind, siphon: siphonMind, trumpet: trumpetMind, cold: coldMind, brood: broodMind, spore: sporeMind, skater: skaterMind, flurry: flurryMind, sac: sacMind };

export function mindOf(st, e) {
  if (!isGuardian(e)) return MINDS[e.type];
  if (e.lurk) return guardianAsleep;
  if (e.heart) return guardianHeart;
  if (e.roar > 0 || bossPhase(st, e)) return guardianRoar;
  if (e.mode === 'blink') return guardianBlink;
  return GUARDIAN_MINDS[e.variant];
}
