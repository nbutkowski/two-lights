/* The Hollow Mother, in the lagoon of the Shallows: a moth the Dark hollowed out, with three sacs of its brood hung on her.
   She circles the lantern the way a moth circles a lamp, her wings shut round the sacs, and shut nothing gets at her or them: a shot only warms
   her (damageEnemy() in combat.js), and fire and barbs go out. A light held on her warms her through, and then she opens her wings to it and
   basks, and the sacs are bare. Left out of the light as she goes idly round, she cools, so it is a light kept on her and not a count of shots.
   Each sac does one thing, after it has swollen: one spits, one hatches wisps, one hatches a hunter that dives once. Shoot a sac off and that
   thing is gone, and a share of her strength with it.
   With a sac gone she swoops as well. She comes round to the side the shield is not turned to, rears there, and comes straight through where the
   ship was: a shield left where it was never meets her, and a hand on it can turn it to her in the second she rears. What the swoop gives the
   crew depends on two of them at once. Met on the shield, or flown into the rock, with a light on her as she strikes, she is dazzled and reels
   with her wings open; with no light on her the shield only throws her back and the rock only stops her for a moment. A swoop that meets nothing
   leaves her spent for a second, wings open. One that lands knocks half the warmth out of her. Down to her last sac she swoops in twos, unless
   the first of the two landed. And she is a moth: a lantern down to its last two lights draws her less, and she and her sacs are slower to come again.
   With no sac left there is only the hollow in her, and it is burnt out a share at a time: each opening takes one share and no more, and she
   cries out, shuts her wings and comes again. When the last of the Dark is burnt out of her she does not die: she wakes.
   Her warmth is sent to other devices as her gauge, `mawOpen` (snapshot.js): how far she is from opening. */
import { TAU, adiff, clamp, rnd } from '../../engine/math.js';
import { kindOf } from '../content/shadows.js';
import { LIGHT_MAX, STATION } from '../content/tuning.js';
import { floorOf, limbsOf, seek, spawnEnemy, wingsOpen } from './combat.js';
import { solidAt } from './sea.js';
import { say } from './story.js';

const HITS = 28, COOLS = { after: .5, by: .12 };    // so many shots warm her through; out of the light for so long she starts to cool, by so much a second: it is a light held on her, not a count
const LANDED = .5;                                    // how much of her warmth she keeps when a swoop of hers lands
const BASKS = 5, BASKS_AT = 140, STILL_WARM = .3;    // how long she basks, and how near the lantern she comes to do it; and how warm she still is when she shuts her wings with every sac she had
const CIRCLE = { out: 210, sway: 70, drawn: 60, ahead: .45, speed: [165, 135, 115, 95], comes: 520 };   // how far from the lantern, in and out of that, and how much nearer warm through; how fast, by sacs left; farther off than `comes` she comes straight back
const SWELL = 1.1, EVERY = [0, 4.2, 4.4, 4.6];     // how long a sac swells before it does its thing; and from one sac's thing to the next one's, by sacs left
const BROOD = { spit: 170, fan: .45, wisps: [0, 2, 2, 2], swarm: [0, 3, 3, 3], hunters: [0, 1, 1, 1], pack: [0, 2, 1, 1] };   // how fast she spits; how many hatch at once, and how many may be about, by sacs left
const REAR = 1.2, SET = .35;                         // how long she rears before a swoop; and for how long at the end of that her mind is made up
const DAZZLE = .7, REEL = { shield: 2, rock: 2.7, thrown: 0 };   // dazzled: a light was on her this short a time before she struck. Dazzled, she reels so long after the shield has thrown her back, or the rock has stopped her; not dazzled, the shield only throws her back
const OPEN_SIDE = { past: .45, waits: 5, hurries: 1.7, close: 160 };   // she rears on the side the shield is not turned to: so far past its edge, in radians. She will wait so long to get there, going round so much faster, and then rears where she is.
                                                          // A shield with no hand on it that has swung round to her by the end of her rear makes her break off and come round again, until she has waited that long
const SWOOP = { speed: 430, lasts: .85, spent: 1.1, every: [7, 7.5, 10.5], twos: 1, again: .3, first: 4, within: 480 };   // spent: how long a swoop that met nothing leaves her hanging, wings open. every: how long she leaves the crew alone between swoops, by sacs left. twos: with so few sacs left she swoops twice, the second so soon (`again`) after whatever became of the first. first: how soon after a sac has gone. within: only at a ship so near
const DIM = { below: 3, pace: .5 };                    // a moth comes to a bright lamp: with fewer lights than this left in the lantern, the time to her next swoop and to her sacs' next turn runs at this pace

const HOLLOW = 3;                                    // in how many goes the hollow is burnt out: one opening takes one share of it and no more
const still = go => { go.tx = go.ty = 0; go.lock = true; };
const strength = (D, left) => D.hp * (D.floor + (1 - D.floor) * left / D.limbs.jobs.length);   // what she has while so many sacs are left
const hollowLeft = (D, burnt) => strength(D, 0) * (HOLLOW - burnt) / HOLLOW;   // what is left of the hollow when so many shares of it are burnt out

// a sac goes where she goes: it has its place on her, and it is bare while her wings are open. Under her wings nothing reaches it
export function sacMind(st, s, go) {
  go.tx = go.ty = 0; const e = st.enemies.find(z => z.id === s.of); if (!e) return;
  const { jobs, out } = kindOf(e).limbs, a = Math.PI / 2 + jobs.indexOf(s.job) * TAU / jobs.length; s.x = e.x + Math.cos(a) * out; s.y = e.y + Math.sin(a) * out;
  if (wingsOpen(e)) { s.mode = 'bare'; s.tele = 0; s.kept = s.hp; } else { if (s.mode === 'bare') s.mode = ''; s.burn = 0; s.barb = 0; s.hp = s.kept = Math.max(s.hp, s.kept || 0); }   // (not fire, not barbs, not slime: what it had when her wings shut, it keeps)
}

// a sac has swollen, and does its thing
function sacDoes(st, s, left, ship) {
  const about = type => st.enemies.filter(z => z.type === type).length;
  if (s.job === 'spit') {
    const n = left === 1 ? 2 : 1, at = Math.atan2(ship.y - s.y, ship.x - s.x);
    for (let k = 0; k < n; k++) { const a = at + (k - (n - 1) / 2) * BROOD.fan; st.blobs.push({ id: st.nextId++, x: s.x + Math.cos(a) * s.r, y: s.y + Math.sin(a) * s.r, vx: Math.cos(a) * BROOD.spit, vy: Math.sin(a) * BROOD.spit, life: 4.5 }); }
    st.events.push({ e: 'spit', x: s.x, y: s.y });
  } else if (s.job === 'wisps') {
    for (let k = 0, n = about('wisp'); k < BROOD.wisps[left] && n + k < BROOD.swarm[left]; k++) spawnEnemy(st, 'wisp', s.x + rnd(-14, 14), s.y + rnd(-14, 14));
    st.events.push({ e: 'hatch', x: s.x, y: s.y });
  } else {
    for (let k = 0, n = about('hunter'); k < BROOD.hunters[left] && n + k < BROOD.pack[left]; k++) Object.assign(spawnEnemy(st, 'hunter', s.x + rnd(-14, 14), s.y + rnd(-14, 14)), { mode: 'circle', cool: rnd(2, 3.2), brood: s.of });
    st.events.push({ e: 'hatch', x: s.x, y: s.y });
  }
  s.mouth = .5;
}

// a hunter of her brood has one dive in it: when that is over, whether it landed, missed or was met, the hunter bursts.
// And it never dives unannounced: it is not ready until it has shown, from its place, the half second of warning a hunter gives (hunterMind() in minds.js)
const WARNS = .49;
function broodIsSpent(st, e) {
  for (const z of st.enemies) if (z.brood === e.id) { if (z.mode === 'dive') z.dived = true; else if (z.dived) z.hp = 0; else if (!(z.tele > 0) && z.cool < WARNS) z.cool = WARNS; }
}

// how much the lantern draws her: less when it is dim
const drawn = ship => ship.light < DIM.below ? DIM.pace : 1;

// the sacs take turns: one swells, does its thing, and after a while the next one swells
function sacsTakeTurns(st, e, go, sacs, { dt, ship }) {
  const busy = sacs.find(s => s.mode === 'swell');   // (a sac's own mind takes the swelling off it if her wings open first)
  if (busy) {
    busy.modeT -= dt; busy.tele = clamp(1 - busy.modeT / SWELL, .05, 1);
    if (busy.modeT <= 0) { busy.mode = ''; busy.tele = 0; sacDoes(st, busy, sacs.length, ship); e.cool = EVERY[sacs.length] - SWELL; }
    return;
  }
  e.cool -= dt * drawn(ship); if (e.cool > 0 || !sacs.length || go.d > 700 || e.swoopT <= 0) return;   // nor does one start while she is coming round to swoop
  const { jobs } = kindOf(e).limbs; let next = null;
  for (let k = 0; k < jobs.length && !next; k++) { next = sacs.find(s => s.job === jobs[(e.next + k) % jobs.length]); if (next) e.next = (e.next + k + 1) % jobs.length; }
  next.mode = 'swell'; next.modeT = SWELL; next.tele = .05; st.events.push({ e: 'sacswells', x: next.x, y: next.y, job: next.job });
}

// a sac has been shot off: its share of her strength goes with it, she cries out, and whatever she was about is forgotten
function sacBursts(st, e, sacs) {
  const D = kindOf(e), left = sacs.length;
  e.burn = 0; e.barb = 0; e.sacs = left; e.hp = e.kept = Math.min(e.hp, strength(D, left)); e.mawOpen = 0; e.lit = 0; e.unlit = 0;
  e.mode = ''; e.exposed = 0; e.tele = 0; e.swooped = false; e.nth = 0; e.riled = true; e.roar = 1.1; e.cool = 2.6; e.swoopT = SWOOP.first; sacs.forEach(s => { s.mode = ''; s.tele = 0; });
  if (!left) { e.burnt = 0; e.least = hollowLeft(D, 1); }   // and now the hollow, a share at a time
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length - left, x: e.x, y: e.y });
  say(st, left ? D.lines.first : D.lines.last);
}

// a share of the hollow is burnt out: she cries out, shuts her wings and keeps off for a while. The light can start on the next share when they open again
function hollowBurns(st, e) {
  const D = kindOf(e); e.burn = 0; e.barb = 0; e.burnt++; e.hp = e.kept = hollowLeft(D, e.burnt); e.least = hollowLeft(D, e.burnt + 1);
  e.mode = ''; e.exposed = 0; e.tele = 0; e.swooped = false; e.nth = 0; e.riled = true; e.mawOpen = 0; e.lit = 0; e.unlit = 0; e.roar = 1.1; e.cool = 2.6; e.swoopT = SWOOP.first;
  st.shake = Math.max(st.shake, .9); st.events.push({ e: 'phase', variant: e.variant, p: 1 + D.limbs.jobs.length + e.burnt, x: e.x, y: e.y });
}

// her wings shut again
function shuts(e, left, warm) { e.mode = ''; e.mawOpen = warm; e.unlit = 0; e.exposed = 0; e.cool = Math.max(e.cool, 1.2); e.swoopT = Math.max(e.swoopT, (SWOOP.every[left] || 0) * .5); }   // (with every sac on her she does not swoop at all)
// a swoop is over, whatever became of it: she leaves the crew alone for a while, or, if it was the first of two, comes round to swoop again at once.
// `nth`: how many swoops of this two she has made. `riled`: a sac or a share of the hollow has gone, and she will not bask until she has swooped
function swoopIsOver(e, left) { const first = !e.nth && left <= SWOOP.twos; e.swooped = e.riled = false; e.nth = first ? 1 : 0; e.swoopT = first ? SWOOP.again : SWOOP.every[left]; }

// round the lantern, in and out, the way a moth goes round a lamp; the other way round when the rock is in her way
function circles(st, e, go, sacs, near) {
  const { dt, ship } = near, left = sacs.length, at = Math.atan2(e.y - ship.y, e.x - ship.x), off = adiff(at, ship.shieldA);
  const comes = e.swoopT <= 0, open = Math.abs(off) > near.arc / 2 + OPEN_SIDE.past;   // she means to swoop; and she is where the shield is not
  if (go.d > CIRCLE.comes) { const s = seek(st, e, ship.x, ship.y); go.tx = s.x; go.ty = s.y; go.speed = 200; }
  else {
    e.turnT = Math.max(0, (e.turnT || 0) - dt); if (comes && !open && !e.turnT) e.dir = off < 0 ? -1 : 1;   // round to the side the shield is not on, the shorter way
    const wide = CIRCLE.out - CIRCLE.drawn * e.mawOpen + CIRCLE.sway * (1 - .5 * e.mawOpen) * Math.sin(e.wob * .45), out = comes && !open ? Math.min(wide, OPEN_SIDE.close) : wide, a = at + e.dir * CIRCLE.ahead;   // and close in, where the stones of the lagoon are not in her way
    const px = ship.x + Math.cos(a) * out, py = ship.y + Math.sin(a) * out, s = seek(st, e, px, py);
    if (!e.turnT && (solidAt(st, px, py) || solidAt(st, e.x + s.x * (e.r + 44), e.y + s.y * (e.r + 44)))) { e.dir = -e.dir; e.turnT = 2.5; }
    go.tx = s.x; go.ty = s.y; go.speed = CIRCLE.speed[left] * (comes && !open ? OPEN_SIDE.hurries : 1);
  }
  sacsTakeTurns(st, e, go, sacs, near);
  if (left === kindOf(e).limbs.jobs.length) return;
  e.swoopT -= comes ? dt : dt * drawn(ship); if (!comes) { e.waits = e.far = 0; return; }
  // she means to swoop and cannot get within reach of the lantern (a ship in a neck of the rock, say): after a while she gives the swoop up for now, and may bask
  if (go.d > SWOOP.within) { e.far = (e.far || 0) + dt; if (e.far > OPEN_SIDE.waits) { e.riled = false; e.nth = 0; e.far = 0; e.swoopT = SWOOP.every[left]; } return; }
  if (sacs.some(s => s.mode === 'swell')) return;
  e.waits = (e.waits || 0) + dt; if (!open && e.waits < OPEN_SIDE.waits) return;   // a shield that follows her round makes her wait, and then she rears all the same
  e.mode = 'windup'; e.modeT = REAR; e.tele = .05; e.dvx = go.ux; e.dvy = go.uy; st.events.push({ e: 'rear', x: e.x, y: e.y });
}

export function hollowMotherMind(st, e, go, near) {
  const { dt } = near, sacs = limbsOf(st, e), left = sacs.length;
  if (e.sacs === undefined) { e.sacs = left; e.cool = 2; e.next = 0; e.swoopT = SWOOP.first; e.dir = e.id % 2 ? 1 : -1; e.mawOpen = 0; e.unlit = 0; }
  if (left < e.sacs) { sacBursts(st, e, sacs); return still(go); }
  if (!left && e.least > 0 && e.hp <= e.least + .001) { hollowBurns(st, e); return still(go); }
  e.hp = Math.max(e.hp, floorOf(st, e)); e.exposed = Math.max(0, e.exposed - dt); e.tele = 0; broodIsSpent(st, e);
  // the light warms her, and out of it she cools
  if (e.lit > 0) { e.mawOpen = Math.min(1, e.mawOpen + e.lit / HITS); e.lit = 0; e.unlit = 0; }
  else if ((e.unlit += dt) > COOLS.after && e.mode === '' && e.swoopT > 0 && !e.nth) e.mawOpen = Math.max(0, e.mawOpen - COOLS.by * dt);   // (not while she basks or reels, nor from when she sets her mind on a swoop until it is over: only as she goes idly round)
  if (e.mode === 'stun') {
    // the first her mind knows of a swoop that ended on the shield or in the rock: with the light in her eyes as she struck she reels, and without it she is soon herself again
    if (e.swooped && e.unlit < DAZZLE) e.modeT = e.exposed > 0 ? REEL.shield : REEL.rock; else if (e.swooped && e.exposed > 0) e.modeT = REEL.thrown;
    still(go); e.swooped = false; e.modeT -= dt; if (e.modeT <= 0) { shuts(e, left, e.mawOpen); swoopIsOver(e, left); }
  }
  else if (e.mode === 'bask') {
    // she comes to the lantern, slowly, with her wings wide
    const s = seek(st, e, near.ship.x, near.ship.y), close = go.d < BASKS_AT; go.tx = close ? 0 : s.x; go.ty = close ? 0 : s.y; go.speed = 45; e.mawOpen = 1;
    e.modeT -= dt; if (e.modeT <= 0) shuts(e, left, STILL_WARM);
  }
  else if (e.mode === 'windup') {
    still(go); e.modeT -= dt; e.tele = clamp(1 - e.modeT / REAR, .05, 1); if (e.modeT > SET) { e.dvx = go.ux; e.dvy = go.uy; }
    e.waits = (e.waits || 0) + dt;
    // a shield nobody is holding has swung round to her while she reared: she breaks off, and comes round to where it is not
    if (e.modeT <= 0 && e.waits < OPEN_SIDE.waits && !st.crew.some(c => c.station === STATION.SHIELD) && Math.abs(adiff(Math.atan2(e.y - near.ship.y, e.x - near.ship.x), near.ship.shieldA)) < near.arc / 2) { e.mode = ''; e.tele = 0; }
    else if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = SWOOP.lasts; e.tele = 0; e.swooped = true; e.waits = 0; st.events.push({ e: 'lunge', x: e.x, y: e.y }); }
  }
  else if (e.mode === 'charge') {
    go.tx = e.dvx; go.ty = e.dvy; go.speed = SWOOP.speed; go.lock = true; e.modeT -= dt;
    if (e.modeT <= 0) { e.swooped = false; e.mode = 'stun'; e.modeT = SWOOP.spent; }   // it met nothing: she hangs there, spent
  }
  else if (e.swooped) { shuts(e, left, e.mawOpen * LANDED); e.nth = 1; swoopIsOver(e, left); circles(st, e, go, sacs, near); }   // her swoop landed: it knocks half the warmth out of her, and she goes round again, with no second swoop on its heels
  else if (e.mawOpen >= 1 && !e.riled && !e.nth && e.swoopT > 0) { still(go); e.mode = 'bask'; e.modeT = BASKS; sacs.forEach(z => { z.mode = 'bare'; z.tele = 0; }); st.events.push({ e: 'bask', x: e.x, y: e.y }); }
  else circles(st, e, go, sacs, near);
  if (wingsOpen(e)) e.kept = e.hp; else { e.hp = e.kept = Math.max(e.hp, e.kept || 0); e.burn = 0; e.barb = 0; }   // and shut, nothing gets at her: what was eating at her goes out, and takes nothing with it
}

// for the copilot: she has reared at the ship, or is on her way, and only a shield turned to her will meet her
export const swoopsAt = st => st.enemies.find(e => e.type === 'boss' && !!kindOf(e).basks && (e.mode === 'windup' || e.mode === 'charge')) || null;

// the last of the Dark is burnt out of her: every shadow it made bursts, the lantern is full again, and where she fell there is a moth, awake
export function motherWakes(st, e) {
  st.woken = { x: e.x, y: e.y, at: st.time };
  st.enemies.forEach(z => { if (z !== e) z.hp = 0; }); st.blobs.length = 0; st.queue.length = 0; st.ship.light = LIGHT_MAX; st.ship.regen = 0;
}
