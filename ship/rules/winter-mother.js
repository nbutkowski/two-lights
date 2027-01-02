/* The Winter Mother, in her hall beyond the Frozen Mere, and her brood.
   She was the keeper of the Mere's lamp. Hollowed, she keeps the Dark's door, and keeps lights for it in ice until it comes home; nobody has told her it will not.
   She is rimed: nothing hurts her. She wears three cold lamps, each with a job, and three great pillars stand in her hall, one for each lamp.
   A great pillar is thawed as any pillar is, by holding ground beside it, and she does what she can about that. She glides down a line she has
   laid on the ice. The lamp that pillar is kept for answers first, and then her others in turn: one calls skaters, one throws a fan of shards,
   one raises flurries all round the ship. With a lamp gone the cold itself comes back to a thawing pillar: teeth of ice stand in a ring round it and
   fly in, and each that reaches it takes back some of the thaw. With two gone she lets the Door's wind into the hall while a pillar thaws, and it carries
   the ship as the Race does. The light out of a thawed pillar goes to its lamp, which goes soft for a while. Shot off, that lamp takes its move with it,
   and she reels: open, until she has her breath back or the crew has taken that lamp's share of her. Then the rime closes over her again.
   With no lamp left she goes to the middle of the hall and makes the last pillar of herself. Shots only wake it. She thaws as the ship holds its
   ground beside her, with the rime and the wind against it and her brood coming from all sides. Thawed, she is let go, and spring comes.
   Her numbers: ship/content/winter.js. */
import { TAU, adiff, clamp, dist } from '../../engine/math.js';
import { GREAT, LAST, LAST_SIEGE } from '../content/pillars.js';
import { BOSS_DEF, ETYPES, kindOf } from '../content/shadows.js';
import { LIGHT_MAX, SHIELD_R } from '../content/tuning.js';
import { FLURRIES, LAMP_AT, RIME, WIND, WINTER, lampBearing as bearing, ringPlaces } from '../content/winter.js';
import { floorOf, limbsOf, spawnEnemy } from './combat.js';
import { newPillar } from './pillars.js';
import { solidAt } from './sea.js';
import { shieldArc } from './stations.js';
import { say } from './story.js';

const FOREVER = 1e9;   // how long she reels, as floorOf() asks it: her last share is never to be had by shooting
const HOME_BY = 7;      // at the last she is at the middle of her hall by so long, or stops where she is

const mother = st => st.enemies.find(e => e.type === 'boss' && kindOf(e).rime);
const hallOf = (st, e) => st.arena || { x: e.sx, y: e.sy, r: 720 };
const herLast = (st, e) => st.pillars.find(p => p.great === 2 && p.of === e.id);

// a flurry: straight at the ship, with nothing clever in it. They come in a circle, so the cleverness is in the circle
export function flurryMind(st, e, go) { go.tx = go.ux; go.ty = go.uy; }

/* Every step, whether she is awake or not: her great pillars stand while she does, her lamps hang at her sides, the marks she has laid grow old.
   And when she is gone, what was hers goes with her, and spring comes. */
export function winterKeeps(st, { dt }) {
  const m = mother(st);
  if (!m) {
    if (st.pillars.some(p => p.great)) st.pillars = st.pillars.filter(p => !p.great);
    if (st.marks.length) st.marks.length = 0;
    if (st.bossDead && st.bossSpawned && !st.spring && (BOSS_DEF[st.lv.bossKind] || {}).rime) spring(st);
    return;
  }
  const { jobs } = kindOf(m).limbs, A = hallOf(st, m), out = dist(m.x, m.y, A.x, A.y), most = A.r - m.r - 6; m.reel = FOREVER;
  if (out > most) { m.x = A.x + (m.x - A.x) / out * most; m.y = A.y + (m.y - A.y) / out * most; m.vx *= .5; m.vy *= .5; }   // her hall is hers, and she does not leave it
  if (!st.pillars.some(p => p.of === m.id)) {   // she has just risen, or risen again: three great pillars, frozen, where the hall has stands for them
    st.pillars = st.pillars.filter(p => !p.great); st.marks.length = 0;
    jobs.forEach((job, k) => { const a = bearing(jobs, job), at = st.lv.limbs[k] || { x: m.sx + Math.cos(a) * GREAT.out, y: m.sy - 90 + Math.sin(a) * GREAT.out }; st.pillars.push(newPillar(at.x, at.y, { great: 1, job, of: m.id, warmth: GREAT.warmth, thaw: GREAT.thaw, cools: GREAT.cools })); });
  }
  const left = limbsOf(st, m);
  for (const p of st.pillars) {
    if (p.of !== m.id) continue;
    p.asleep = !!m.lurk;
    if (p.great === 1 && p.lit && !p.free && !p.met) { p.met = true; m.next = p.job; }   // woken: the lamp it is kept for answers, before anything else she had in mind
    if (p.great !== 1 || !p.free || p.told) continue;
    p.told = true; const l = left.find(z => z.job === p.job);   // thawed: its light goes to the lamp it was kept for, and what cold was still coming for it lets go
    st.blobs = st.blobs.filter(b => !(b.rime && b.px === p.x && b.py === p.y));
    if (l) { l.mode = 'soft'; l.softT = 0; st.events.push({ e: 'lampsoft', x: l.x, y: l.y, fx: p.x, fy: p.y, job: p.job }); }
  }
  for (const l of left) {
    const a = bearing(jobs, l.job); l.x = m.x + Math.cos(a) * LAMP_AT; l.y = m.y + Math.sin(a) * LAMP_AT; l.vx = m.vx; l.vy = m.vy;
    if (l.mode !== 'soft') { l.hp = ETYPES[l.type].hp; l.burn = 0; l.barb = 0; continue; }   // hard, it is ice all through: fire and barbs get no further into it than shots do
    l.softT += dt; l.mouth = clamp(1 - l.softT / WINTER.soft, 0, 1);   // how much of the light is still in it, for the picture
    if (l.softT >= WINTER.soft) lightGoesBack(st, m, l);
  }
  for (const mk of st.marks) mk.t = Math.min(mk.T, mk.t + dt);
  rimeComes(st, m, left.length); doorBlows(st, m, left.length, dt);
}

// a lamp left soft too long goes hard again, and the light in it goes back into the ice it came from: that pillar is awake, and half thawed
function lightGoesBack(st, m, l) {
  const p = st.pillars.find(z => z.of === m.id && z.great === 1 && z.job === l.job); l.mode = ''; l.softT = 0; l.mouth = 0;
  if (p) Object.assign(p, { free: false, lit: true, heat: WINTER.back, told: false, met: false, t: 0, away: 0 });
  st.events.push({ e: 'lamphard', x: l.x, y: l.y, tx: p ? p.x : l.x, ty: p ? p.y : l.y, job: l.job });
}

/* The rime: the cold comes back to a pillar of hers that is thawing. Teeth of ice stand in a ring round it, then fly in. One that meets the ship hurts it,
   unless the shield is turned out to it or a Brace throws it back; each that reaches the pillar takes back some of the thaw. Not while she reels */
function rimeComes(st, m, lamps) {
  const at = m.lurk || m.mode === 'reel' || m.roar > 0 ? null : RIME.at[lamps];
  if (at && !st.marks.some(k => k.k === 'rime')) for (const p of st.pillars) {
    if (p.of !== m.id || p.free || !p.lit || !(p.heat >= at[p.rimes || 0])) continue;
    p.rimes = (p.rimes || 0) + 1; st.marks.push({ k: 'rime', x: p.x, y: p.y, a: Math.random() * TAU, len: RIME.out, t: 0, T: RIME.tell }); st.events.push({ e: 'rimecall', x: p.x, y: p.y }); break;
  }
  for (const mk of st.marks) {
    if (mk.k !== 'rime' || mk.t < mk.T) continue;
    const from = ringPlaces(mk, RIME.shards).sort((p, q) => dist(p[0], p[1], st.ship.x, st.ship.y) - dist(q[0], q[1], st.ship.x, st.ship.y));   // the one nearest the ship first
    for (const [x, y] of from) st.blobs.push({ id: st.nextId++, x, y, vx: (mk.x - x) / mk.len * RIME.speed, vy: (mk.y - y) / mk.len * RIME.speed, life: mk.len / RIME.speed + .3, rime: 1, px: mk.x, py: mk.y });
    mk.k = ''; st.events.push({ e: 'rime', x: mk.x, y: mk.y });
  }
  if (st.marks.some(k => !k.k)) st.marks = st.marks.filter(k => k.k);
  const { ship } = st, arc = shieldArc(st);
  for (const b of st.blobs) {
    if (!b.rime) continue;
    // a shield turned to where a tooth comes from stops it, though it would only have grazed the ship's side
    if (dist(b.x, b.y, ship.x, ship.y) < SHIELD_R + 12 && Math.abs(adiff(Math.atan2(-b.vy, -b.vx), ship.shieldA)) < arc / 2) { b.life = 0; st.events.push({ e: 'block', x: b.x, y: b.y }); continue; }
    if (dist(b.x, b.y, b.px, b.py) > 30 || (b.px - b.x) * b.vx + (b.py - b.y) * b.vy < 0) continue;   // thrown back, it is on its way out and not in
    b.life = 0; const p = st.pillars.find(z => z.x === b.px && z.y === b.py && z.lit && !z.free);
    if (p) { p.heat = Math.max(0, p.heat - RIME.chill); st.events.push({ e: 'chip', x: b.x, y: b.y }); }
  }
}

/* The Door's wind: while a pillar of hers thaws and she has few enough lamps left, the cold behind the Door blows through the hall in gusts, due south.
   Streaks lie on the ice first. Then it carries the ship, as a current does, and a helm that leans into it holds its ground */
function doorBlows(st, m, lamps, dt) {
  const A = hallOf(st, m), w = st.marks.find(k => k.k === 'wind');
  const on = st.arenaClosed && !m.lurk && lamps <= WIND.from && m.mode !== 'reel' && m.mode !== 'home' && !(m.roar > 0) && st.pillars.some(p => p.of === m.id && p.lit && !p.free);
  if (!on) { if (w) st.marks = st.marks.filter(k => k !== w); m.lull = WIND.first; return; }
  if (!w) { m.lull -= dt; if (m.lull <= 0) { st.marks.push({ k: 'wind', x: A.x, y: A.y, a: Math.PI / 2, len: A.r, t: 0, T: WIND.tell + WIND.blows }); st.events.push({ e: 'windcall', x: A.x, y: A.y - A.r }); } return; }
  if (w.t >= w.T) { st.marks = st.marks.filter(k => k !== w); m.lull = WIND.lull; return; }
  const k = clamp((w.t - WIND.tell) / .5, 0, 1) * clamp((w.T - w.t) / .5, 0, 1);   // it comes up and dies away over half a second
  st.ship.x += Math.cos(w.a) * WIND.speed * k * dt; st.ship.y += Math.sin(w.a) * WIND.speed * k * dt;
}

function spring(st) {
  st.spring = st.time || 1e-3; st.marks.length = 0; st.blobs.length = 0; st.queue.length = 0;
  st.enemies.forEach(e => { e.hp = 0; e.faded = true; });   // every shadow left goes quietly
  st.events.push({ e: 'spring', x: st.ship.x, y: st.ship.y });
}

// a lamp is gone: she reels, open, and what that lamp did she will not do again
function reel(st, e, left) {
  const D = kindOf(e), lost = D.limbs.jobs.filter(j => !left.some(l => l.job === j) && !e.gone.includes(j));
  e.gone.push(...lost); e.job = e.gone.join(' '); e.lamps = left.length;   // `job` is what both phones are told of her: the lamps she has lost
  e.open = WINTER.reel; e.crack = WINTER.reel; e.rimed = 0; e.mode = 'reel'; e.tele = 0; e.legs = 0; e.vx = e.vy = 0; st.marks.length = 0;
  st.enemies.forEach(z => { if (z.type === 'skater' || z.type === 'flurry') { z.hp = 0; z.faded = true; } }); st.blobs.length = 0;   // and what her lamps had called up falls with it: the crew has her to itself while she reels
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left.length, x: e.x, y: e.y });
  lost.forEach(job => { st.events.push({ e: 'lampoff', x: e.x, y: e.y, job }); if (st.ship.light < LIGHT_MAX) { st.ship.light++; st.ship.regen = 0; st.events.push({ e: 'regen' }); } });   // the light that lamp was keeping comes to the lantern
  say(st, left.length ? D.lines.first : D.lines.last);
}

// a line on the ice from her through the ship, and on past it as far as her hall lets her go. She will glide down it, and cannot turn
function layLine(st, e, go, lasts) {
  const A = hallOf(st, e), a = Math.atan2(go.uy, go.ux), c = Math.cos(a), s = Math.sin(a); let len = clamp(go.d + WINTER.past, 420, 1150);
  while (len > 200 && (dist(e.x + c * len, e.y + s * len, A.x, A.y) > A.r - e.r - 10 || solidAt(st, e.x + c * len, e.y + s * len))) len -= 20;
  e.mode = 'mark'; e.modeT = lasts; e.dvx = c; e.dvy = s; e.len = len; e.glid = 0; e.face = a;
  st.marks.push({ k: 'line', x: e.x, y: e.y, a, len, t: 0, T: lasts });
  st.events.push({ e: 'score', x: e.x, y: e.y });
}

/* n places round a middle, each `len` from it: all the way round where the whole circle lies inside her hall, and where it does not, spread along
   the part of it that does, which is the side toward the middle of the hall. Never nearer than `len`: what is drawn is where they come up */
function roundAbout(st, e, x, y, len, n) {
  const A = hallOf(st, e), R = A.r - 40, d = dist(x, y, A.x, A.y), whole = TAU * (n - 1) / n;
  if (d + len < R) return { x, y, len, a: Math.random() * TAU, sw: whole };
  const half = Math.min(whole / 2, Math.PI - Math.acos(clamp((R * R - d * d - len * len) / (2 * d * len), -1, 1)) - .03);
  return { x, y, len, a: Math.atan2(A.y - y, A.x - x) - half, sw: 2 * half };
}

// the fan she will throw, as it lies on the ice: from her, toward the ship
const fanFrom = (e, go) => ({ x: e.x, y: e.y, a: Math.atan2(go.uy, go.ux) - (WINTER.shards - 1) * WINTER.fan / 2 });

// a lamp flares, and what it will do is marked on the ice: rings where skaters will come up, a circle of them round the ship for flurries, or the rays her shards will fly down
function lampStarts(st, e, job, ship, go) {
  e.mode = 'call'; e.doing = job; e.modeT = WINTER[job];
  if (job === 'shard') st.marks.push({ k: 'fan', ...fanFrom(e, go), len: WINTER.reach, sw: (WINTER.shards - 1) * WINTER.fan, t: 0, T: WINTER.shard });
  if (job === 'call') for (const [x, y] of ringPlaces(roundAbout(st, e, ship.x, ship.y, WINTER.rise, WINTER.skaters), WINTER.skaters)) st.marks.push({ k: 'rise', x, y, t: 0, T: WINTER.call });
  if (job === 'snow') st.marks.push({ k: 'snow', ...roundAbout(st, e, ship.x, ship.y, WINTER.snowR, FLURRIES), t: 0, T: WINTER.snow });
  st.events.push({ e: 'lampcall', x: e.x, y: e.y, job });
}

// and now it does it
function lampLands(st, e, job, go) {
  const mine = st.marks.filter(m => m.k === (job === 'call' ? 'rise' : job));
  if (job === 'call') mine.slice(0, Math.max(0, WINTER.most - st.enemies.filter(z => z.type === 'skater').length)).forEach(m => spawnEnemy(st, 'skater', m.x, m.y));   // up to as many as she keeps about at once
  if (job === 'snow' && st.enemies.filter(z => z.type === 'flurry').length < 12) mine.forEach(m => { for (const [x, y] of ringPlaces(m)) spawnEnemy(st, 'flurry', x, y); });
  if (job === 'shard') {   // down the rays that were drawn, and nowhere else
    const fan = st.marks.find(m => m.k === 'fan') || { ...fanFrom(e, go), len: WINTER.reach, sw: (WINTER.shards - 1) * WINTER.fan };
    for (const [x, y] of ringPlaces(fan, WINTER.shards)) { const c = (x - fan.x) / fan.len, s = (y - fan.y) / fan.len; st.blobs.push({ id: st.nextId++, x: e.x + c * e.r, y: e.y + s * e.r, vx: c * WINTER.speed, vy: s * WINTER.speed, life: 4.5 }); }
    st.marks = st.marks.filter(m => m.k !== 'fan'); e.mouth = .5; st.events.push({ e: 'spit', x: e.x, y: e.y });
  }
  if (job !== 'shard') { st.marks = st.marks.filter(m => !mine.includes(m)); st.events.push({ e: 'rise', x: e.x, y: e.y, job }); }
}

// the last pillar is herself: in the middle of her hall, with her brood coming for her while she thaws
function keepsHerself(st, e) {
  e.kept = true; e.mode = 'hide'; e.vx = e.vy = 0; e.tele = 0; e.base = e.hp;
  st.pillars.push(newPillar(e.x, e.y, { great: 2, of: e.id, warmth: LAST.warmth, thaw: LAST.thaw, out: LAST.out, cools: LAST.cools, siege: LAST_SIEGE }));
  st.shake = Math.max(st.shake, .6); st.events.push({ e: 'keep', x: e.x, y: e.y });
}

export function winterMind(st, e, go, { dt, ship }) {
  const left = limbsOf(st, e), A = hallOf(st, e);
  go.tx = go.ty = 0;
  if (e.lamps === undefined) { e.lamps = left.length; e.gone = []; e.beat = e.beat ?? 2; e.turn = e.turn ?? 1; e.job = ''; }
  if (e.kept) {   // her strength is what is left of her ice. When it has all gone she is not struck down: she goes as her brood does, quietly
    const p = herLast(st, e); e.mode = 'hide'; e.vx = e.vy = 0;
    if (p && p.free) { e.hp = 0; e.faded = true; } else if (p) e.hp = Math.max(.01, e.base * (1 - p.heat));
    return;
  }
  if (left.length < e.lamps) reel(st, e, left);
  if (e.mode !== 'call') e.mouth = Math.max(0, (e.mouth || 0) - dt * 2);
  e.mild = e.mode !== 'glide';   // she has no bite but her glide: reeling, going home, or between moves, she and the ship only push apart
  e.hp = Math.max(e.hp, floorOf(st, e));   // fire and barbs get no further under her rime than shots do
  if (e.mode === 'reel') {
    e.open -= dt; e.crack = Math.max(0, e.open); e.vx = e.vy = 0;
    if (e.open > 0 && e.hp > floorOf(st, e) + .01) return;
    // up again, and the rime closes over whatever was not taken. With a lamp left she roars and goes on; with none she goes home
    e.crack = 0; e.rimed = e.hp; e.roar = 1.1; e.beat = 1; e.mode = left.length ? '' : 'home'; e.homeT = 0;
    return;
  }
  if (e.mode === 'home') {
    const d = dist(e.x, e.y, A.x, A.y); e.homeT += dt;
    if (d < 24 || e.homeT > HOME_BY) { keepsHerself(st, e); return; }   // there, or as near as a ship in her way lets her come
    go.tx = (A.x - e.x) / d; go.ty = (A.y - e.y) / d; go.speed = Math.min(WINTER.home, d * 4 + 40); go.lock = true; return;
  }
  if (e.mode === 'mark') {
    e.modeT -= dt; if (e.modeT > 0) return;
    e.mode = 'glide'; e.modeT = e.len / WINTER.glide; e.glid = 0; st.marks = st.marks.filter(m => m.k !== 'line'); st.events.push({ e: 'lunge', x: e.x, y: e.y });
  }
  if (e.mode === 'glide') {
    go.tx = e.dvx; go.ty = e.dvy; go.speed = WINTER.glide; go.lock = true; e.modeT -= dt; e.glid += dt;
    const stopped = e.glid > .25 && Math.hypot(e.vx, e.vy) < 160, ax = e.x + e.dvx * 40, ay = e.y + e.dvy * 40;   // she ran into the shield, or the ship
    if (e.modeT > 0 && !stopped && dist(ax, ay, A.x, A.y) < A.r - e.r && !solidAt(st, ax, ay)) return;
    go.tx = go.ty = 0; go.lock = false; e.mode = ''; e.legs--; e.vx *= .25; e.vy *= .25;
    if (e.legs > 0 && !stopped && !left.some(l => l.mode === 'soft')) layLine(st, e, go, WINTER.again); else e.beat = WINTER.beat[left.length] || 1.5;
    return;
  }
  if (e.mode === 'call') {
    const lamp = left.find(l => l.job === e.doing), T = WINTER[e.doing], fan = st.marks.find(m => m.k === 'fan');
    if (!lamp) { e.mode = ''; st.marks = st.marks.filter(m => m.k !== 'fan'); return; }
    e.modeT -= dt; if (lamp.mode !== 'soft') lamp.mouth = .25 + .75 * clamp(1 - e.modeT / T, 0, 1);
    if (fan) { e.mouth = clamp(1 - e.modeT / T, 0, 1); e.face = Math.atan2(go.uy, go.ux); if (e.modeT > WINTER.aims) Object.assign(fan, fanFrom(e, go)); }   // her aim follows the ship until just before she throws
    if (e.modeT > 0) return;
    lampLands(st, e, e.doing, go); e.mode = ''; e.beat = WINTER.beat[left.length] || 1.5;
    return;
  }
  // between moves she goes back to her post in the middle of her hall, where each lamp hangs on the side its pillar stands
  const px = e.sx - e.x, py = e.sy - e.y, pd = Math.hypot(px, py); e.face = Math.atan2(go.uy, go.ux);
  /* with a lamp gone soft she hurries there and stands over it: she does not glide, and that lamp does nothing, until it is shot off or goes hard again.
     So the crew has a clear shot at it from the side it was earned on, with only her other lamps to mind */
  const soft = left.some(l => l.mode === 'soft');
  if (pd > 30) { go.tx = px / pd; go.ty = py / pd; go.speed = Math.min(soft ? WINTER.hurry : WINTER.post, pd * 3); }
  if (soft && pd > 60) e.beat = Math.max(e.beat, WINTER.settle);
  if (!left.length) { e.mode = 'home'; return; }
  e.beat -= dt; if (e.beat > 0 || go.d > 1200) return;
  /* what she does next. A pillar just woken is answered by the lamp it is kept for (`next`), and the round goes on from there. Otherwise it is the round:
     a lamp does its job, she glides, the next lamp, she glides. A move whose lamp is gone is passed over, and she does not glide twice running */
  const { jobs } = kindOf(e).limbs, worn = job => left.some(l => l.job === job && l.mode !== 'soft'), round = jobs.length * 2; let move = worn(e.next) ? e.next : ''; e.next = '';
  if (move) e.turn = jobs.indexOf(move) * 2 + 1;
  for (let k = 0; k < round && !move; k++) { const slot = e.turn++ % round, m = slot % 2 ? 'glide' : jobs[slot / 2]; if (m === 'glide' ? e.last !== 'glide' && !soft : worn(m)) move = m; }
  e.last = move; go.tx = go.ty = 0; if (!move) e.beat = .5;   // with nothing she can do this time round, she waits
  if (move === 'glide') { e.legs = WINTER.legs[left.length] || 1; layLine(st, e, go, WINTER.mark); } else if (move) lampStarts(st, e, move, ship, go);
}

/* where a ship should be, in her hall: beside her at the last; out from the lamp that has gone soft; near her while she can be hurt; and otherwise beside a
   great pillar, one that is lit before one that is not. While the Door's wind is on the ice it is a little upwind of that, and held closely. And never on a
   line that she or a skater is coming down: then it is the nearest place clear of the line, on the side the ship already is */
export function holdAgainst(st, m) {
  const { ship } = st, far = p => dist(p.x, p.y, ship.x, ship.y), wind = st.marks.find(k => k.k === 'wind');
  const beside = (p, by) => { const d = far(p) || 1, at = { x: p.x + (ship.x - p.x) / d * by, y: p.y + (ship.y - p.y) / d * by }; return wind ? { x: at.x - Math.cos(wind.a) * 50, y: at.y - Math.sin(wind.a) * 50, hold: 14 } : at; };
  const clear = at => {
    for (const e of st.enemies) {
      const hers = e === m && (e.mode === 'mark' || e.mode === 'glide') && e.len > 0; if (!hers && !(e.type === 'skater' && e.mode === 'glide')) continue;
      const wide = e.r + 30 + (hers ? 30 : 25), reach = hers ? e.len + 80 : 440, side = p => (p.y - e.y) * e.dvx - (p.x - e.x) * e.dvy, along = (at.x - e.x) * e.dvx + (at.y - e.y) * e.dvy;
      if (along < -60 || along > reach || Math.abs(side(at)) >= wide) continue;
      const to = (Math.abs(side(ship)) > 12 ? side(ship) : side(at)) >= 0 ? 1 : -1, by = to * wide - side(at);   // to the side the ship is on, as far as clears it
      return { ...at, x: at.x - e.dvy * by, y: at.y + e.dvx * by, hold: 14 };
    }
    return at;
  };
  const last = herLast(st, m); if (last) return clear(beside(last, 130));
  const soft = limbsOf(st, m).find(l => l.mode === 'soft');
  if (soft) {   // round her, not through her, to the side that lamp hangs on
    const to = Math.atan2(soft.y - m.y, soft.x - m.x), at = Math.atan2(ship.y - m.y, ship.x - m.x), a = at + clamp(adiff(to, at), -.8, .8);
    return clear({ x: m.x + Math.cos(a) * 270, y: m.y + Math.sin(a) * 270 });
  }
  if (m.hp > floorOf(st, m) + .01) return beside(m, 280);
  const greats = st.pillars.filter(p => p.great === 1 && !p.free && p.of === m.id), p = greats.find(z => z.lit) || greats.reduce((a, z) => !a || far(z) < far(a) ? z : a, null);
  return p ? clear(beside(p, 110)) : { x: ship.x, y: ship.y };
}
