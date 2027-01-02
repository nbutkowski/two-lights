/* The Winter Mother, in her hall beyond the Frozen Mere, and her brood.
   She was the keeper of the Mere's lamp. Hollowed, she keeps the Dark's door, and keeps lights for it in ice until it comes home; nobody has told her it will not.
   She is rimed: nothing hurts her. She wears three cold lamps, each with a job, and three great pillars stand in her hall, one for each lamp.
   A great pillar is thawed as any pillar is, by holding ground beside it, while she does what she can about that: she glides down a line she has
   laid on the ice, and her lamps call skaters, throw shards, and raise flurries all round the ship. The light out of a thawed pillar goes to its lamp,
   which goes soft. Shot off, that lamp takes its move with it, and she reels: open, until she has her breath back or the crew has taken that lamp's share of her.
   With no lamp left she goes to the middle of the hall and makes the last pillar of herself. Shots only wake it. She thaws as the ship holds its
   ground beside her, and her brood comes for her from all sides. Thawed, she is let go, and spring comes. Her numbers: ship/content/winter.js. */
import { TAU, adiff, clamp, dist } from '../../engine/math.js';
import { GREAT, LAST, LAST_SIEGE } from '../content/pillars.js';
import { BOSS_DEF, kindOf } from '../content/shadows.js';
import { FLURRIES, LAMP_AT, WINTER, lampBearing as bearing, ringPlaces } from '../content/winter.js';
import { floorOf, limbsOf, spawnEnemy } from './combat.js';
import { newPillar } from './pillars.js';
import { solidAt } from './sea.js';
import { say } from './story.js';

const ROUND = ['call', 'glide', 'shard', 'glide', 'snow', 'glide'];   // what she does, in turn. A move whose lamp is gone is passed over, and she does not glide twice running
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
  for (const p of st.pillars) {
    if (p.of !== m.id) continue;
    p.asleep = !!m.lurk;
    if (p.great !== 1 || !p.free || p.told) continue;
    p.told = true; const l = limbsOf(st, m).find(z => z.job === p.job);   // thawed: its light goes to the lamp it was kept for
    if (l) { l.mode = 'soft'; st.events.push({ e: 'lampsoft', x: l.x, y: l.y, fx: p.x, fy: p.y, job: p.job }); }
  }
  for (const l of st.enemies) if (l.of === m.id) { const a = bearing(jobs, l.job); l.x = m.x + Math.cos(a) * LAMP_AT; l.y = m.y + Math.sin(a) * LAMP_AT; l.vx = m.vx; l.vy = m.vy; }
  for (const mk of st.marks) mk.t = Math.min(mk.T, mk.t + dt);
}

function spring(st) {
  st.spring = st.time || 1e-3; st.marks.length = 0; st.blobs.length = 0; st.queue.length = 0;
  st.enemies.forEach(e => { e.hp = 0; e.faded = true; });   // every shadow left goes quietly
  st.events.push({ e: 'spring', x: st.ship.x, y: st.ship.y });
}

// a lamp is gone: she reels, open, and what that lamp did she will not do again
function reel(st, e, left) {
  const D = kindOf(e), lost = D.limbs.jobs.filter(j => !left.some(l => l.job === j) && !e.gone.includes(j));
  e.gone.push(...lost); e.lamps = left.length; e.open = WINTER.reel; e.crack = WINTER.reel; e.rimed = 0; e.mode = 'reel'; e.tele = 0; e.legs = 0; e.vx = e.vy = 0; st.marks.length = 0;
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left.length, x: e.x, y: e.y });
  lost.forEach(job => st.events.push({ e: 'lampoff', x: e.x, y: e.y, job }));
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

// a lamp flares, and what it will do is marked on the ice: rings where skaters will come up, or a circle of them round the ship for flurries. Shards are not marked: she draws breath
function lampStarts(st, e, job, ship) {
  e.mode = 'call'; e.job = job; e.modeT = WINTER[job];
  if (job === 'call') for (const [x, y] of ringPlaces(roundAbout(st, e, ship.x, ship.y, WINTER.rise, WINTER.skaters), WINTER.skaters)) st.marks.push({ k: 'rise', x, y, t: 0, T: WINTER.call });
  if (job === 'snow') st.marks.push({ k: 'snow', ...roundAbout(st, e, ship.x, ship.y, WINTER.snowR, FLURRIES), t: 0, T: WINTER.snow });
  st.events.push({ e: 'lampcall', x: e.x, y: e.y, job });
}

// and now it does it
function lampLands(st, e, job, go) {
  const mine = st.marks.filter(m => m.k === (job === 'call' ? 'rise' : 'snow'));
  if (job === 'call' && st.enemies.filter(z => z.type === 'skater').length < 6) mine.forEach(m => spawnEnemy(st, 'skater', m.x, m.y));
  if (job === 'snow' && st.enemies.filter(z => z.type === 'flurry').length < 12) mine.forEach(m => { for (const [x, y] of ringPlaces(m)) spawnEnemy(st, 'flurry', x, y); });
  if (job === 'shard') {
    const base = Math.atan2(go.uy, go.ux);
    for (let k = 0; k < WINTER.shards; k++) { const a = base + (k - (WINTER.shards - 1) / 2) * WINTER.fan; st.blobs.push({ id: st.nextId++, x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * WINTER.speed, vy: Math.sin(a) * WINTER.speed, life: 4.5 }); }
    e.mouth = .5; st.events.push({ e: 'spit', x: e.x, y: e.y });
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
  if (e.lamps === undefined) { e.lamps = left.length; e.gone = []; e.beat = e.beat ?? 2; e.turn = e.turn ?? 1; }
  if (e.kept) {   // her strength is what is left of her ice. When it has all gone she is not struck down: she goes as her brood does, quietly
    const p = herLast(st, e); e.mode = 'hide'; e.vx = e.vy = 0;
    if (p && p.free) { e.hp = 0; e.faded = true; } else if (p) e.hp = Math.max(.01, e.base * (1 - p.heat));
    return;
  }
  if (left.length < e.lamps) reel(st, e, left);
  e.mild = e.mode === 'reel' || e.mode === 'home';   // reeling, or going home with nothing left to fight with, she has no bite: she and the ship only push apart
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
    if (e.legs > 0 && !stopped) layLine(st, e, go, WINTER.again); else e.beat = WINTER.beat[left.length] || 1.5;
    return;
  }
  if (e.mode === 'call') {
    const lamp = left.find(l => l.job === e.job), T = WINTER[e.job];
    if (!lamp) { e.mode = ''; e.tele = 0; return; }
    e.modeT -= dt; lamp.mouth = .25 + .75 * clamp(1 - e.modeT / T, 0, 1); e.tele = e.job === 'shard' ? clamp(1 - e.modeT / T, 0, 1) : 0;
    if (e.modeT > 0) return;
    lampLands(st, e, e.job, go); e.mode = ''; e.tele = 0; e.beat = WINTER.beat[left.length] || 1.5;
    return;
  }
  // between moves she goes back to her post before the Door, unless the ship is standing on it
  const px = e.sx - e.x, py = e.sy - e.y, pd = Math.hypot(px, py); e.face = Math.atan2(go.uy, go.ux);
  if (go.d < 230) { go.tx = -go.ux; go.ty = -go.uy; go.speed = 70; } else if (pd > 30) { go.tx = px / pd; go.ty = py / pd; go.speed = Math.min(WINTER.post, pd * 2); }
  if (!left.length) { e.mode = 'home'; return; }
  e.beat -= dt; if (e.beat > 0 || go.d > 1200) return;
  for (let k = 0; k < ROUND.length; k++) {
    const move = ROUND[e.turn++ % ROUND.length]; if (move === 'glide' ? e.last === 'glide' : !left.some(l => l.job === move)) continue;
    e.last = move; go.tx = go.ty = 0;
    if (move === 'glide') { e.legs = WINTER.legs[left.length] || 1; layLine(st, e, go, WINTER.mark); } else lampStarts(st, e, move, ship);
    return;
  }
  e.last = '';   // nothing she could do this time round but glide again
}

// where a ship should be, in her hall: beside her at the last; out from the lamp that has gone soft; near her while she can be hurt; and otherwise beside a great pillar, one that is lit before one that is not
export function holdAgainst(st, m) {
  const { ship } = st, far = p => dist(p.x, p.y, ship.x, ship.y), beside = (p, by) => { const d = far(p) || 1; return { x: p.x + (ship.x - p.x) / d * by, y: p.y + (ship.y - p.y) / d * by }; };
  const last = herLast(st, m); if (last) return beside(last, 130);
  const soft = limbsOf(st, m).find(l => l.mode === 'soft');
  if (soft) {   // round her, not through her, to the side that lamp hangs on
    const to = Math.atan2(soft.y - m.y, soft.x - m.x), at = Math.atan2(ship.y - m.y, ship.x - m.x), a = at + clamp(adiff(to, at), -.8, .8);
    return { x: m.x + Math.cos(a) * 270, y: m.y + Math.sin(a) * 270 };
  }
  if (m.hp > floorOf(st, m) + .01) return beside(m, 280);
  const greats = st.pillars.filter(p => p.great === 1 && !p.free && p.of === m.id), p = greats.find(z => z.lit) || greats.reduce((a, z) => !a || far(z) < far(a) ? z : a, null);
  return p ? beside(p, 110) : { x: ship.x, y: ship.y };
}
