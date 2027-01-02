/* The Siren Mother: three trumpets that sing in turn, a maw that only a fallen trumpet opens, stumps that open it at the last, an eye that turns, and how she goes under. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { lightOf, upTo } from '../../ship/content/gems.js';
import { FIREFLY, HOLD_MAX, SHIP_MAX, STATION } from '../../ship/content/tuning.js';
import { damageEnemy, riseBoss, spawnEnemy } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { flyBullets } from '../../ship/rules/shots.js';
import { los, solidAt } from '../../ship/rules/sea.js';
import { CRY, byHerSide, eyeTurn, eyeTurns, meetsRing, screamLasts, screamRing } from '../../ship/rules/siren-mother.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { newState } from '../../ship/rules/state.js';
import { kitGems } from '../../ship/rules/stations.js';
import { step } from '../../ship/rules/step.js';
import { DT, still } from './sea.mjs';

const D = BOSS_DEF.mother, JOBS = ['pull', 'seed', 'spit'];
const trumpets = st => st.enemies.filter(e => e.type === 'trumpet'), trumpet = (st, job) => trumpets(st).find(e => e.job === job);
const mines = st => st.enemies.filter(e => e.type === 'mine'), stumps = st => st.enemies.filter(e => e.type === 'stump'), stump = (st, job) => stumps(st).find(e => e.job === job);
// Undertow with every firefly aboard and nothing in the water but her: the ship below her, inside the ring or still outside it
function nest({ closed = true, below = 420 } = {}) {
  const st = newState('undertow'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true;
  const mother = riseBoss(st); Object.assign(st.ship, { x: mother.x, y: mother.y + (closed ? below : 900), vx: 0, vy: 0 });
  if (closed) { run(st, .1); assert.equal(st.arenaClosed, true); }
  return { st, mother };
}
// the sea runs on with nobody at a station, or with the ship held where it is. Gives every event heard
function run(st, seconds, { hold } = {}) {
  const heard = [], at = hold && { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) { step(st, [still], DT); if (at) Object.assign(st.ship, at, { vx: 0, vy: 0 }); heard.push(...st.events); st.events.length = 0; }
  return heard;
}
const fell = (st, t) => { t.hp = 0; run(st, .05); };
const round = (st, m) => Math.atan2(st.ship.y - m.y, st.ship.x - m.x);
// her last stage: every trumpet shot off, and her breath back after the last of them
function voiceless() { const made = nest(), { st, mother } = made; run(st, 1.5); for (const job of JOBS) fell(st, trumpet(st, job)); damageEnemy(st, mother, 500, mother.x, mother.y); run(st, .2, { hold: true }); assert.equal(mother.mode, 'closed'); st.events.length = 0; return made; }
// all three stumps lit, and her breath drawn: she screams. The ship is where it was put, and nothing else is in the water
function screaming(at = { x: 0, y: 300 }) {
  const made = voiceless(), { st, mother } = made; run(st, .2, { hold: true }); for (const job of JOBS) light(st, stump(st, job));
  Object.assign(st.ship, { x: mother.x + at.x, y: mother.y + at.y, vx: 0, vy: 0, inv: 0, light: 5 }); run(st, CRY.gasp + .02, { hold: true }); assert.equal(mother.mode, 'open'); st.events.length = 0; return made;
}
// a stump shot until it is lit, as a light would
const light = (st, s) => { const heard = []; for (let i = 0; i < 40 && s.mode !== 'lit'; i++) { damageEnemy(st, s, 1, s.x, s.y); heard.push(...run(st, .05, { hold: true })); } return heard; };

test('she rises with three trumpets round her, in open water, and nothing hurts her or them until the ring closes', () => {
  const { st, mother } = nest({ closed: false });
  assert.deepEqual(trumpets(st).map(e => e.job), JOBS);
  for (const t of trumpets(st)) { const d = Math.hypot(t.x - mother.x, t.y - mother.y); assert.ok(d > mother.r + t.r + 60 && d < 320, `a trumpet is ${d.toFixed(0)} from her`); damageEnemy(st, t, 5); assert.equal(t.hp, ETYPES.trumpet.hp); }
  run(st, 6); assert.ok(trumpets(st).every(t => !t.mode), 'a trumpet sang to nobody'); assert.equal(mines(st).length, 0);
});

test('while a trumpet stands her maw is shut, and shots glance off her', () => {
  const { st, mother } = nest(); run(st, 1.5);
  damageEnemy(st, mother, 5, mother.x, mother.y); assert.equal(mother.hp, D.hp); assert.ok(st.events.some(e => e.e === 'clank'));
  run(st, 20, { hold: true }); assert.equal(mother.mode, 'closed'); assert.equal(mother.hp, D.hp);
});

test('the trumpets sing one at a time, each after a swell of its own that the crew can see, and the first to sing is the one that pulls', () => {
  const { st, mother } = nest(); const sang = [], swelled = new Map(); let most = 0;
  for (let i = 0; i < 24 * 60; i++) {
    step(st, [still], DT); Object.assign(st.ship, { vx: 0, vy: 0 }); st.events.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0;
    const singing = trumpets(st).filter(t => t.mode === 'sing'); most = Math.max(most, singing.length);
    for (const t of trumpets(st)) {
      assert.ok(!(t.tele > 0) && !(mother.tele > 0), 'the ring that every shadow wears before it strikes is on hers too');
      if (t.mode === 'swell') { swelled.set(t.job, (swelled.get(t.job) || 0) + DT); assert.ok(t.mouth > 0 && t.mouth <= 1); }
      if (t.mode === 'sing' && sang.at(-1) !== t.job) { sang.push(t.job); assert.ok(swelled.get(t.job) >= 1, `${t.job} sang after ${(swelled.get(t.job) || 0).toFixed(2)}s of warning`); swelled.set(t.job, 0); }
    }
  }
  assert.equal(most, 1); assert.deepEqual(sang.slice(0, 4), ['pull', 'seed', 'spit', 'pull']);
});

test('next to nothing gets through a trumpet until it sings: shut or swelling, a shot takes a fiftieth of what it would', () => {
  const { st } = nest(), t = trumpet(st, 'spit'); run(st, 1.5);
  for (const mode of ['', 'swell']) { t.mode = mode; t.modeT = 1; t.hp = ETYPES.trumpet.hp; damageEnemy(st, t, 10); assert.ok(Math.abs(ETYPES.trumpet.hp - t.hp - .2) < 1e-9, `${mode || 'shut'}, ten took ${ETYPES.trumpet.hp - t.hp}`); }
  t.hp = ETYPES.trumpet.hp; t.mode = 'sing'; t.modeT = 2; damageEnemy(st, t, 4); assert.equal(ETYPES.trumpet.hp - t.hp, 4);
});

test('a crew that shoots at shut trumpets all the while takes one off hardly sooner than a crew that waits for it to sing', () => {
  const shoots = always => { const { st } = nest(); let at = 0; for (let i = 0; i < 60 * 60 && trumpets(st).length === 3; i++) { step(st, [still], DT); Object.assign(st.ship, { vx: 0, vy: 0 }); st.events.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0; at += DT; const t = trumpet(st, 'pull'); if (t && i % 10 === 0 && (always || t.mode === 'sing')) damageEnemy(st, t, 1, t.x, t.y); } return at; };
  const waits = shoots(false), chips = shoots(true); assert.ok(waits < 40, `the crew that waits took ${waits.toFixed(1)}s`); assert.ok(chips <= waits && waits - chips < 1, `shooting all the while took ${chips.toFixed(1)}s, waiting ${waits.toFixed(1)}s`);
});

test('one trumpet drags the ship to her, one sows mines in the ship’s way, one spits at it', () => {
  const pull = nest(), was = pull.st.ship.y - pull.mother.y; Object.assign(trumpet(pull.st, 'pull'), { mode: 'sing', modeT: 3 }); run(pull.st, 2);
  assert.ok(pull.st.ship.y - pull.mother.y < was - 100, 'the ship was not dragged in'); assert.equal(mines(pull.st).length, 0); assert.equal(pull.st.blobs.length, 0);
  const seed = nest(); seed.st.ship.vx = 200; Object.assign(trumpet(seed.st, 'seed'), { mode: 'sing', modeT: 3 }); run(seed.st, .5);
  assert.ok(mines(seed.st).length >= 1); for (const m of mines(seed.st)) assert.ok(m.x > seed.st.ship.x + 40 && Math.hypot(m.x - seed.st.ship.x, m.y - seed.st.ship.y) < 400, 'a mine is not ahead of the ship');
  const spit = nest(); Object.assign(spit.st.ship, { x: spit.mother.x + 240, y: spit.mother.y + 180 }); Object.assign(trumpet(spit.st, 'spit'), { mode: 'sing', modeT: 3 }); run(spit.st, .05, { hold: true });
  const b = spit.st.blobs[0], t = trumpet(spit.st, 'spit'); assert.ok(b, 'nothing was spat');
  assert.ok(b.vx * (spit.st.ship.x - t.x) + b.vy * (spit.st.ship.y - t.y) > 0, 'it was not spat at the ship');
  // a ship that sits still is hit, unless its shield is to the trumpet
  spit.st.ship.inv = 0; spit.st.ship.shieldA = -Math.PI / 2; const lights = spit.st.ship.light, blocked = run(spit.st, 1.6, { hold: true }); assert.equal(spit.st.ship.light, lights, 'the shield did not stop it'); assert.ok(blocked.some(e => e.e === 'block'));
  spit.st.ship.shieldA = Math.PI / 2; run(spit.st, 1.6, { hold: true }); assert.ok(spit.st.ship.light < lights, 'a ship that sat still was not hit');
});

test('a mine is sown where a ship will be in more than a second, even at full speed, and none is sown on a ship that sits still', () => {
  for (const speed of [0, 120, SHIP_MAX]) {
    const { st } = nest(); run(st, 1.5); Object.assign(trumpet(st, 'seed'), { mode: 'sing', modeT: 3, cool: 0 }); const at = { x: st.ship.x, y: st.ship.y };
    for (let i = 0; i < 170 && !mines(st).length; i++) { Object.assign(st.ship, at, { vx: speed, vy: 0 }); step(st, [still], DT); }   // a still ship at the edge of the ring: it may take her more than one try to find water
    const m = mines(st)[0]; assert.ok(m, 'nothing was sown'); const off = Math.hypot(m.x - at.x, m.y - at.y);
    assert.ok(off >= 250, `it was sown ${off.toFixed(0)} from the ship`); if (speed) assert.ok(off / speed >= 1.1, `a ship at ${speed} is on it in ${(off / speed).toFixed(2)}s`);
  }
});

test('a mine does not last: ten seconds after it was sown it bursts by itself', () => {
  const { st, mother } = nest(); run(st, 1.5); mother.songT = 99; st.ship.vx = 150; Object.assign(trumpet(st, 'seed'), { mode: 'sing', modeT: .1, cool: 0 }); run(st, .3, { hold: true }); assert.equal(mines(st).length, 1);
  run(st, 9, { hold: true }); assert.equal(mines(st).length, 1, 'it burst early'); const heard = run(st, 1.2, { hold: true }); assert.equal(mines(st).length, 0, 'it is still there'); assert.ok(heard.some(e => e.e === 'pop'));
});

test('a trumpet shot off takes its song with it for good: the mines it sowed burst, the spit in the air is gone, and nothing of hers does its work again', () => {
  const seed = nest(); run(seed.st, 1.5); seed.mother.songT = 99; Object.assign(trumpet(seed.st, 'seed'), { mode: 'sing', modeT: 2, cool: 0 }); for (let i = 0; i < 108; i++) { seed.st.ship.vx = 150; step(seed.st, [still], DT); seed.st.events.length = 0; } assert.ok(mines(seed.st).length >= 2);
  fell(seed.st, trumpet(seed.st, 'seed')); run(seed.st, .1, { hold: true }); assert.equal(mines(seed.st).length, 0, 'its mines outlasted it');
  const spit = nest(); run(spit.st, 1.5); spit.mother.songT = 99; Object.assign(trumpet(spit.st, 'spit'), { mode: 'sing', modeT: 2, cool: 0 }); run(spit.st, 1, { hold: true }); assert.ok(spit.st.blobs.length >= 2);
  fell(spit.st, trumpet(spit.st, 'spit')); assert.equal(spit.st.blobs.length, 0, 'its spit outlasted it');
  // and with none left, half a minute of her: she is shut, the ship is not dragged, and there is not a mine or a drop of spit in the water
  const { st, mother } = voiceless(); const modes = new Set();
  for (let i = 0; i < 30 * 60; i++) { step(st, [still], DT); modes.add(mother.mode); assert.equal(mines(st).length, 0, 'she sowed a mine herself'); assert.equal(st.blobs.length, 0, 'she spat herself'); assert.ok(Math.hypot(st.ship.vx, st.ship.vy) < 1, 'she dragged the ship herself'); Object.assign(st.ship, { x: mother.x, y: mother.y + 420, vx: 0, vy: 0 }); st.events.length = 0; }
  assert.deepEqual([...modes], ['closed']); assert.equal(mother.hp, D.hp * D.floor); damageEnemy(st, mother, 50, mother.x, mother.y); assert.equal(mother.hp, D.hp * D.floor, 'her shut maw was hurt');
});

test('when a voice falls the others draw breath with her: what was taken from them is given back', () => {
  const { st } = nest(); run(st, 1.5); const t = trumpet(st, 'spit'); t.mode = 'sing'; t.modeT = 2; damageEnemy(st, t, 9, t.x, t.y); assert.equal(t.hp, ETYPES.trumpet.hp - 9);
  fell(st, trumpet(st, 'pull')); assert.equal(t.hp, ETYPES.trumpet.hp); assert.equal(t.mode, '');
});

test('a ship dragged into her shut maw is bitten and thrown back out', () => {
  const { st, mother } = nest(); run(st, 1.5, { hold: true }); st.ship.inv = 0; const light = st.ship.light;   // she has roared, and is awake
  st.ship.y = mother.y + mother.r; const heard = run(st, .2);
  assert.equal(st.ship.light, light - 1); assert.ok(heard.some(e => e.e === 'hurt')); assert.ok(st.ship.vy > 100, 'it was not thrown out');
});

test('shooting a trumpet off throws her maw open: now she can be hurt, and nothing sings while she reels', () => {
  const { st, mother } = nest(); run(st, 1.5); fell(st, trumpet(st, 'seed'));
  assert.equal(trumpets(st).length, 2); assert.equal(mother.mode, 'open');
  const heard = run(st, 3, { hold: true }); assert.ok(trumpets(st).every(t => !t.mode), 'a trumpet sang over her scream');
  assert.ok(!heard.some(e => e.e === 'phase' && e.p !== 2)); damageEnemy(st, mother, 5, mother.x, mother.y); assert.equal(mother.hp, D.hp - 5 * D.maw.soft);   // her open throat is soft
  run(st, 4, { hold: true }); assert.equal(mother.mode, 'closed'); damageEnemy(st, mother, 5, mother.x, mother.y); assert.equal(mother.hp, D.hp - 5 * D.maw.soft);
});

test('losing a trumpet is told once, as a new phase of the fight', () => {
  const { st } = nest(); run(st, 1.5); const t = trumpet(st, 'pull'); t.hp = 0;
  assert.deepEqual(run(st, 2).filter(e => e.e === 'phase').map(e => e.p), [2]);
});

test('each trumpet is worth a share of her strength and no more: once it is taken she shuts, and the song goes on', () => {
  const { st, mother } = nest(), share = D.hp * (1 - D.floor) / 3; run(st, 1.5);
  for (const [k, job] of JOBS.entries()) {
    fell(st, trumpet(st, job)); damageEnemy(st, mother, 500, mother.x, mother.y); run(st, .1, { hold: true });
    assert.ok(Math.abs(mother.hp - (D.hp - share * (k + 1))) < .001, `with ${2 - k} left she has ${mother.hp}`); assert.equal(st.bossDead, false); assert.equal(mother.mode, 'closed'); assert.ok(!(mother.reel > 0));
    if (k < 2) { run(st, 2.2, { hold: true }); assert.ok(trumpets(st).some(t => t.mode), 'nothing sang after she shut'); }
  }
});

test('with two trumpets left they sing together, each after its swell, and then both rest', () => {
  const { st } = nest(); run(st, 1.5); fell(st, trumpet(st, 'seed')); run(st, 6, { hold: true }); st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0; let both = 0, one = 0, rest = 0, swelled = 0;
  for (let i = 0; i < 24 * 60; i++) {
    step(st, [still], DT); Object.assign(st.ship, { vx: 0, vy: 0 }); st.events.length = 0; st.blobs.length = 0; const at = trumpets(st).filter(t => t.mode === 'sing').length;
    if (at === 2) both += DT; else if (at === 1) one += DT; else if (trumpets(st).every(t => !t.mode)) rest += DT; else swelled += DT;
  }
  assert.ok(both > 6, `they sang together for ${both.toFixed(1)}s of 24`); assert.ok(one < both / 2, `one sang alone for ${one.toFixed(1)}s`); assert.ok(rest > 5, `they rested for ${rest.toFixed(1)}s`); assert.ok(swelled > 3);
});

test('with two trumpets left the eye stirs, and with one it turns in earnest: a ship nobody steers drifts round her, and faster then', () => {
  const { st, mother } = nest(); run(st, 1.5); assert.equal(eyeTurn(st.enemies), 0);
  const drifted = seconds => { const was = round(st, mother); for (let i = 0; i < seconds * 60; i++) { step(st, [still], DT); st.events.length = 0; st.blobs.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine' && e.type !== 'hunter'); st.ship.vx = st.ship.vy = 0; } let d = round(st, mother) - was; if (d < -Math.PI) d += 2 * Math.PI; return d / seconds; };
  mother.songT = 99; assert.ok(Math.abs(drifted(2)) < .001, 'the water moves while she has all three');
  fell(st, trumpet(st, 'pull')); run(st, 7, { hold: true }); const stir = eyeTurn(st.enemies); assert.ok(stir > 0 && stir < 1, `with two voices left it turns ${stir}`); assert.equal(eyeTurns(st.enemies), true);
  for (const t of trumpets(st)) t.mode = ''; mother.songT = 99; const slow = drifted(2); assert.ok(slow > .03, `it drifts ${slow.toFixed(3)} a second`);
  fell(st, trumpet(st, 'seed')); run(st, 7, { hold: true }); assert.equal(eyeTurn(st.enemies), 1); trumpet(st, 'spit').mode = ''; mother.songT = 99; const fast = drifted(1.5); assert.ok(fast > slow * 1.8, `${fast.toFixed(3)} a second with one, ${slow.toFixed(3)} with two`);
  fell(st, trumpet(st, 'spit')); run(st, 5, { hold: true }); assert.equal(eyeTurn(st.enemies), 1);
});

test('with one voice left she calls her brood as she shuts: two hunters come up beside her, once', () => {
  const { st, mother } = nest(); run(st, 1.5); const hunters = () => st.enemies.filter(e => e.type === 'hunter');
  fell(st, trumpet(st, 'pull')); run(st, 7, { hold: true }); assert.equal(hunters().length, 0, 'she called them with two voices left');
  fell(st, trumpet(st, 'seed')); run(st, 2, { hold: true }); assert.equal(hunters().length, 0, 'she called them while she reeled');
  const heard = run(st, 4, { hold: true }); assert.equal(hunters().length, 2); assert.ok(heard.some(e => e.e === 'brood'));
  st.enemies = st.enemies.filter(e => e.type !== 'hunter'); mother.songT = 99; run(st, 4, { hold: true }); assert.equal(hunters().length, 0, 'she called them again');
});

test('when the last trumpet falls the eye begins to turn, and carries a ship nobody steers round her', () => {
  const { st, mother } = nest(); run(st, 1.5); assert.equal(eyeTurns(st.enemies), false);
  for (const job of JOBS) { fell(st, trumpet(st, job)); if (trumpets(st).length) run(st, 7, { hold: true }); }
  assert.equal(eyeTurns(st.enemies), true); assert.equal(mother.mode, 'open');
  let turned = 0, back = 0, was = round(st, mother);
  for (let i = 0; i < 5 * 60; i++) { step(st, [still], DT); st.events.length = 0; let d = round(st, mother) - was; if (d < -Math.PI) d += 2 * Math.PI; turned += d; back = Math.min(back, d); was = round(st, mother); }
  assert.ok(turned > .6, `it was carried ${turned.toFixed(2)} of a turn's radians`); assert.ok(back > -.001, 'it went backwards');
});

test('a trumpet shot off leaves its stump where it stood, and nothing lights a stump while a voice is left', () => {
  const { st, mother } = nest(); run(st, 1.5); const t = trumpet(st, 'seed'), at = { x: t.x, y: t.y }; fell(st, t);
  assert.deepEqual(stumps(st).map(e => [e.job, e.x, e.y, e.of]), [['seed', at.x, at.y, mother.id]]); assert.equal(trumpets(st).length, 2);
  const s = stump(st, 'seed'), heard = []; for (let i = 0; i < 30; i++) { damageEnemy(st, s, 1, s.x, s.y); heard.push(...run(st, .05, { hold: true })); }
  assert.notEqual(s.mode, 'lit'); assert.equal(s.hp, ETYPES.stump.hp); assert.ok(heard.some(e => e.e === 'clank'));
});



test('the stumps hum once her last voice is gone, and shots light one as they light a beacon', () => {
  const { st } = voiceless(); run(st, .2, { hold: true }); assert.deepEqual(stumps(st).map(e => e.mode), ['sing', 'sing', 'sing']);
  const s = stump(st, 'pull'); damageEnemy(st, s, 1, s.x, s.y); assert.ok(s.hp < ETYPES.stump.hp, 'a shot did nothing to a stump that hums');
  const heard = []; for (let i = 0; i < 40 && s.mode !== 'lit'; i++) { damageEnemy(st, s, 1, s.x, s.y); heard.push(...run(st, .05, { hold: true })); }
  assert.equal(s.mode, 'lit'); assert.ok(heard.some(e => e.e === 'lit' && e.job === 'pull')); assert.equal(stumps(st).length, 3);
});

test('a lit stump burns down and hums again, and what light a humming one was given leaks away: all three have to be alight at once', () => {
  const { st, mother } = voiceless(); run(st, .2, { hold: true }); const s = stump(st, 'pull'); light(st, s);
  run(st, CRY.burns / 2, { hold: true }); assert.equal(s.mode, 'lit'); assert.ok(Math.abs(s.hp / ETYPES.stump.hp - .5) < .05, `half burnt, it shows ${s.hp}`);
  const heard = run(st, CRY.burns / 2 + .2, { hold: true }); assert.equal(s.mode, 'sing', 'it burns for ever'); assert.ok(heard.some(e => e.e === 'dim' && e.job === 'pull')); assert.equal(s.hp, ETYPES.stump.hp);
  const half = stump(st, 'seed'); for (let i = 0; i < 5; i++) damageEnemy(st, half, 1, half.x, half.y); const had = half.hp; run(st, 3, { hold: true }); assert.ok(half.hp > had + 1 && half.mode === 'sing', 'its light does not leak away');
  // two lit, the first gone out before the third is lit: she does not scream
  light(st, stump(st, 'pull')); run(st, CRY.burns - 2, { hold: true }); light(st, stump(st, 'seed')); run(st, 2.5, { hold: true }); light(st, stump(st, 'spit'));
  run(st, 2, { hold: true }); assert.equal(mother.mode, 'closed'); assert.ok(!(mother.gasp > 0), 'she drew breath with one of them out');
});

test('lighting all three stumps is what opens her maw: she draws breath where the crew can see it, then screams until her scream is spent, and her bare throat is soft', () => {
  const { st, mother } = voiceless(); run(st, .2, { hold: true });
  light(st, stump(st, 'pull')); light(st, stump(st, 'seed')); run(st, 3, { hold: true }); assert.equal(mother.mode, 'closed', 'two were enough');
  const heard = light(st, stump(st, 'spit')).map(e => e.e); st.ship.inv = 1e6;
  let breath = 0, open = 0, grew = 0;
  for (let i = 0; i < 14 * 60; i++) {
    const was = mother.mode, mouth = mother.mouth; step(st, [still], DT); heard.push(...st.events.map(e => e.e)); st.events.length = 0;
    if (mother.mode === 'closed' && was === 'closed' && !open) { breath += DT; assert.ok(mother.mouth > 0 && mother.mouth <= 1 && !(mother.tele > 0), 'she gave no sign of her breath, or the sign every shadow gives'); if (mother.mouth > mouth) grew++; assert.ok(stumps(st).every(s => s.mode === 'lit'), 'a stump went out as she drew breath'); }
    if (mother.mode === 'open') { open += DT; assert.ok(mother.mouth > 0, 'nothing tells her scream from a reel'); assert.equal(st.blobs.length, 0, 'she spits'); assert.equal(mines(st).length, 0, 'she sows'); }
    if (open && mother.mode === 'closed') break;
    Object.assign(st.ship, { x: mother.x, y: mother.y + 420, vx: 0, vy: 0 });
  }
  assert.ok(breath >= 1 && breath < 1.6, `she drew breath for ${breath.toFixed(2)}s`); assert.ok(grew > 50, 'her breath does not grow'); assert.ok(heard.includes('gasp') && heard.includes('bossmaw'));
  assert.ok(Math.abs(open - screamLasts(mother.r)) < .1 && open > 6 && open < 9, `her maw was open for ${open.toFixed(1)}s`);
  assert.equal(mother.mode, 'closed'); assert.equal(mother.mouth, 0); run(st, .2, { hold: true }); assert.deepEqual(stumps(st).map(e => e.mode), ['sing', 'sing', 'sing'], 'the stumps did not go dark when she shut');
  for (const job of JOBS) light(st, stump(st, job)); run(st, 1.6, { hold: true }); assert.equal(mother.mode, 'open');
  const had = mother.hp; damageEnemy(st, mother, 5, mother.x, mother.y); run(st, .05, { hold: true }); assert.equal(mother.hp, had - 5 * D.maw.soft, 'her throat is not as soft as when she reels');
});

test('her scream pays as a reel does, shot for shot, and lasts longer: a light that is on her all through it takes all she has left', () => {
  const { st, mother } = screaming({ x: 6 * 96, y: 2.1 * 96 }); assert.equal(mother.hp, D.hp * D.floor); let shots = 0;   // from behind a pillar, so that this is the lights' work alone
  for (let i = 0; i < screamLasts(mother.r) * 60 && !mother.fell; i++) { if (i % 10 === 0) { damageEnemy(st, mother, 1, mother.x, mother.y); shots++; } step(st, [still], DT); Object.assign(st.ship, { vx: 0, vy: 0 }); st.events.length = 0; }
  assert.ok(mother.fell, `after her whole scream she has ${mother.hp.toFixed(0)}`); assert.ok(Math.abs(shots - D.hp * D.floor / D.maw.soft) <= 1, `it took ${shots} shots`);
});

test('her scream goes out from her as a ring, the choir throws it back, and it goes out again', () => {
  const { st, mother } = screaming(); st.ship.inv = 1e6; const lasts = screamLasts(mother.r), seen = [], heard = [];
  for (let i = 0; i < lasts * 60 + 5; i++) { const ring = screamRing(mother.mouth, mother.r); if (mother.mode === 'open' && ring) seen.push(ring); step(st, [still], DT); heard.push(...st.events.map(e => e.e)); st.events.length = 0; Object.assign(st.ship, { vx: 0, vy: 0 }); }
  const turns = seen.filter((ring, i) => i && ring.back !== seen[i - 1].back).length; assert.equal(turns, 2 * CRY.rings - 1, `it turned ${turns} times`);
  assert.equal(heard.filter(e => e === 'cry').length, CRY.rings); assert.ok(heard.includes('hush'));
  for (const [i, ring] of seen.entries()) { assert.ok(ring.r >= mother.r - 5 && ring.r <= CRY.wall + 5); if (i && ring.back === seen[i - 1].back) assert.ok(ring.back ? ring.r < seen[i - 1].r : ring.r > seen[i - 1].r, 'it does not travel'); }
  // a ship 300 from her has a second to see the first ring coming, and more for the echo
  const first = CRY.first + (300 - mother.r) / CRY.speed; assert.ok(first + CRY.gasp >= 1.5 && first >= .9, `the first ring is on a ship at 300 after ${first.toFixed(2)}s`);
});

test('the ring of her scream hurts a ship it passes and throws it the way the ring is going, and a ring that has struck the ship does not strike it again on its way back', () => {
  // the ship is below her. Its shield is to the east and meets nothing; or it is turned to her, meets each ring as it goes out, and is struck from behind by each echo
  const felt = shieldA => {
    const { st, mother } = screaming(), hurts = []; st.ship.shieldA = shieldA;
    for (let i = 0; i < screamLasts(mother.r) * 60; i++) {
      mother.hp = D.hp * D.floor; mother.had = mother.hp; step(st, [still], DT); const ring = screamRing(mother.mouth, mother.r);
      if (st.events.some(e => e.e === 'hurt')) hurts.push({ back: ring.back, vy: st.ship.vy, safe: st.ship.inv });
      st.events.length = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 300, vx: 0, vy: 0, light: 5 });
    }
    return hurts;
  };
  const open = felt(0), echo = 2 * (CRY.wall - 300) / CRY.speed;
  assert.deepEqual(open.map(h => h.back), [false, false], 'a ship with no shield up is not struck once by each ring, as it goes out');
  for (const h of open) { assert.ok(h.vy > 100, `it was thrown ${h.vy.toFixed(0)} as the ring went out`); assert.ok(h.safe > echo && h.safe < echo + .5, `it is safe for ${h.safe.toFixed(2)}s and the echo is back in ${echo.toFixed(2)}s`); }
  const behind = felt(-Math.PI / 2);
  assert.deepEqual(behind.map(h => h.back), [true, true], 'a ship whose shield met each ring is not struck by each echo'); for (const h of behind) assert.ok(h.vy < -100, `it was thrown ${h.vy.toFixed(0)} as the ring came back`);
});

test('a shield turned to her stops the ring as it goes out, and one turned away from her stops it as it comes back: left where it was, it stops only the one', () => {
  const felt = turn => {
    const { st, mother } = screaming(), got = [];
    for (let i = 0; i < screamLasts(mother.r) * 60 && !mother.fell; i++) {
      const next = screamRing(Math.min(1, mother.mouth + .02), mother.r); st.ship.shieldA = turn(next); mother.hp = D.hp * D.floor; mother.had = mother.hp; step(st, [still], DT);
      for (const e of st.events) if (e.e === 'hurt' || e.e === 'block') got.push(e.e);
      st.events.length = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 300, vx: 0, vy: 0, light: 5 });
    }
    return got.join();
  };
  const toHer = -Math.PI / 2, away = Math.PI / 2;
  assert.equal(felt(() => toHer), 'block,hurt,block,hurt'); assert.equal(felt(() => away), 'hurt,block,hurt,block');   // turned away, it is struck by each ring and throws each echo back all the same
  assert.equal(felt(ring => ring && ring.back ? away : toHer), 'block,block,block,block', 'a shield turned each time in time does not stop them all');
});

test('the rules can say which way a shield has to face to meet her ring: a hand that turns it there, no faster than a shield turns, meets every pass from anywhere in her water', () => {
  for (const at of [{ x: 0, y: 300 }, { x: 150, y: 90 }, { x: -380, y: -150 }]) {
    const { st, mother } = screaming(at), got = []; st.crew[1].station = STATION.SHIELD; st.crew[1].travel = 0; st.ship.shieldA = 2;
    assert.equal(meetsRing(st, { ...mother, cry: -1 }), null, 'there is a ring to meet when she is not screaming');
    for (let i = 0; i < screamLasts(mother.r) * 60 && !mother.fell; i++) {
      const a = meetsRing(st, mother); mother.hp = D.hp * D.floor; mother.had = mother.hp; step(st, [still, a === null ? still : { x: Math.cos(a), y: Math.sin(a), h: 1, d: 0 }], DT);
      for (const e of st.events) if (e.e === 'hurt' || e.e === 'block') got.push(e.e);
      st.events.length = 0; Object.assign(st.ship, { x: mother.x + at.x, y: mother.y + at.y, vx: 0, vy: 0, light: 5 });
    }
    assert.equal(got.join(), 'block,block,block,block', `from ${at.x},${at.y}`);
  }
  const hidden = screaming({ x: 6 * 96, y: 2.1 * 96 }); assert.equal(meetsRing(hidden.st, hidden.mother), null, 'there is a ring to meet behind a pillar');
});

test('a ring met on the shield is thrown back at her and takes a share of her strength: a shield that meets all four finishes her with no shot fired', () => {
  const { st, mother } = screaming(), had = mother.hp; let thrown = 0;
  for (let i = 0; i < screamLasts(mother.r) * 60 && !mother.fell; i++) {
    const next = screamRing(Math.min(1, mother.mouth + .02), mother.r); st.ship.shieldA = next && next.back ? Math.PI / 2 : -Math.PI / 2; const was = mother.hp; step(st, [still], DT);
    const now = st.events.filter(e => e.e === 'thrown').length; thrown += now; if (now && !mother.fell) assert.equal(was - mother.hp, CRY.thrown); st.events.length = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 300, vx: 0, vy: 0 });
  }
  assert.equal(thrown, 2 * CRY.rings); assert.ok(3 * CRY.thrown < had && 4 * CRY.thrown >= had, 'three are enough, or four are not'); assert.ok(mother.fell, `she has ${mother.hp} of ${had}`); assert.equal(st.ship.light, 5);
});

test('when her strength is gone she goes under slowly: her scream dies in the air, her stumps wither, the eye comes to rest, and only then does the Dark come', () => {
  const { st, mother } = screaming(); st.ship.inv = 1e6; run(st, .5, { hold: true }); assert.ok(screamRing(mother.mouth, mother.r), 'no ring is in the air');
  damageEnemy(st, mother, 500, mother.x, mother.y); const heard = run(st, .1);
  assert.equal(st.bossDead, false, 'she was gone at once'); assert.equal(st.phase, 'play'); assert.ok(heard.some(e => e.e === 'motherfall')); assert.equal(screamRing(mother.mouth, mother.r), null);
  st.ship.inv = 0; const lights = st.ship.light; damageEnemy(st, mother, 500, mother.x, mother.y); mother.hp = 0; const more = run(st, 1.6); assert.equal(st.bossDead, false, 'a second blow hurried her'); assert.equal(st.ship.light, lights, 'her dead scream hurt the ship');
  assert.equal(stumps(st).length, 0); assert.ok([...heard, ...more].filter(e => e.e === 'pop').length >= 3, 'nothing burst');
  assert.ok(mother.sink > .3, 'she is not going under'); assert.equal(eyeTurns(st.enemies), false);
  const { x, y } = st.ship; run(st, .5); assert.ok(Math.hypot(st.ship.x - x, st.ship.y - y) < 12, 'the eye still carries the ship');
  const last = run(st, 2); assert.equal(st.bossDead, true); assert.equal(st.phase, 'theft'); assert.ok(last.some(e => e.e === 'bossdead')); assert.deepEqual(st.enemies, []);
});

test('the gem she kept comes aboard as she falls, if there is room for it in the hold', () => {
  const full = voiceless(); full.st.hold = ['ember', 'ember', 'ember'].slice(0, HOLD_MAX); full.mother.hp = 0; run(full.st, 4); assert.equal(full.st.hold.length, HOLD_MAX);
  const { st, mother } = voiceless(); st.hold = ['ember']; mother.hp = 0; const heard = run(st, 4);
  assert.equal(st.hold.length, 2); assert.ok(heard.some(e => e.e === 'gem' && e.k === st.hold[1])); assert.equal(st.drops.length, 0, 'a second gem lies in water nobody can sail');
});

test('a trumpet that falls while she still roars throws her maw open all the same', () => {
  const { st, mother } = nest(); assert.ok(mother.roar > 0); trumpet(st, 'pull').hp = 0;
  const heard = run(st, 2, { hold: true }); assert.equal(mother.mode, 'open'); assert.ok(mother.reel > 0); assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [2]);
  // and one that falls in the very step her roar ends
  const late = nest(); while (late.mother.roar > 0) run(late.st, DT); trumpet(late.st, 'seed').hp = 0; run(late.st, .1, { hold: true }); assert.equal(late.mother.mode, 'open');
});

test('one rule for a pillar: what sings at the ship has to see it. Behind one the trumpet that pulls does not drag it, the eye does not carry it, and her scream does not reach it', () => {
  const HID = [6, 2.1], OPEN = [3, 3.5];
  const carried = ([dx, dy]) => { const { st, mother } = voiceless(); run(st, 5, { hold: true }); Object.assign(st.ship, { x: mother.x + dx * 96, y: mother.y + dy * 96, vx: 0, vy: 0 }); const { x, y } = st.ship; step(st, [still], DT); return Math.hypot(st.ship.x - x, st.ship.y - y) / DT; };
  assert.ok(carried(OPEN) > 100, 'in the open it is not carried'); assert.ok(carried(HID) < 5, `behind a pillar it is carried at ${carried(HID).toFixed(0)}`);
  const pulled = ([dx, dy]) => { const { st, mother } = nest(); run(st, 1.5); trumpet(st, 'pull').mode = 'sing'; trumpet(st, 'pull').modeT = 3; Object.assign(st.ship, { x: mother.x + dx * 96, y: mother.y + dy * 96, vx: 0, vy: 0 }); assert.equal(los(st, trumpet(st, 'pull').x, trumpet(st, 'pull').y, st.ship.x, st.ship.y), dx === OPEN[0]); step(st, [still], DT); return Math.hypot(st.ship.vx, st.ship.vy); };
  assert.ok(pulled(OPEN) > 5, 'in the open it is not dragged'); assert.ok(pulled(HID) < .01, `behind a pillar it is dragged at ${pulled(HID).toFixed(1)}`);
  const screamed = ([dx, dy]) => { const { st, mother } = screaming({ x: dx * 96, y: dy * 96 }), at = { x: st.ship.x, y: st.ship.y }; let hurt = 0, moved = 0; for (let i = 0; i < screamLasts(mother.r) * 60; i++) { step(st, [still], DT); hurt += st.events.filter(e => e.e === 'hurt').length; moved = Math.max(moved, Math.hypot(st.ship.vx, st.ship.vy)); st.events.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'hunter'); Object.assign(st.ship, at, { vx: 0, vy: 0, inv: 0, light: 5 }); } return { hurt, moved }; };
  assert.ok(screamed(OPEN).hurt >= 2, 'in the open her scream does not reach the ship'); assert.deepEqual(screamed(HID), { hurt: 0, moved: 0 }, 'behind a pillar her scream hurt the ship or moved it');
});

test('a trumpet that can be shot can see the ship: from water she herself cannot see, the one that pulls still drags what shoots at it', () => {
  const { st, mother } = nest(); run(st, 1.5); const t = trumpet(st, 'pull'); let hidden = 0;
  for (let gx = -7; gx <= 7; gx += .25) for (let gy = -7; gy <= 7; gy += .25) {
    const x = mother.x + gx * 96, y = mother.y + gy * 96; if (Math.hypot(x - st.arena.x, y - st.arena.y) > st.arena.r - 40 || [[0, 0], [55, 0], [-55, 0], [0, 55], [0, -55], [40, 40], [-40, 40], [40, -40], [-40, -40]].some(([p, q]) => solidAt(st, x + p, y + q))) continue;
    if (los(st, mother.x, mother.y, x, y) || !los(st, x, y, t.x, t.y)) continue;
    hidden++; Object.assign(st.ship, { x, y, vx: 0, vy: 0 }); Object.assign(t, { mode: 'sing', modeT: 3 }); step(st, [still], DT); assert.ok(Math.hypot(st.ship.vx, st.ship.vy) > 5, `from ${gx},${gy} it can be shot and does not drag`);
    t.mode = '';
  }
  assert.ok(hidden > 10, `only ${hidden} such places were tried`);
});

test('her brood goes with her last voice: the hunters she called burst when her last trumpet is shot off, a hunter of the sea does not, and with no voice she calls no more', () => {
  const { st, mother } = nest(); run(st, 1.5); const hunters = () => st.enemies.filter(e => e.type === 'hunter');
  for (const job of ['pull', 'seed']) { fell(st, trumpet(st, job)); run(st, 7, { hold: true }); }
  assert.equal(hunters().length, 2, 'she did not call her brood'); const kills = st.stats.kills;
  const wild = spawnEnemy(st, 'hunter', st.ship.x + 900, st.ship.y); Object.assign(wild, { mode: 'circle', cool: 99 });
  hunters().forEach(h => { if (h !== wild) Object.assign(h, { x: mother.x - 300, y: mother.y, cool: 99 }); });
  trumpet(st, 'spit').hp = 0; const heard = run(st, .2, { hold: true });
  assert.deepEqual(hunters(), [wild], 'her brood outlived her last voice, or a hunter of the sea went with it');
  assert.equal(heard.filter(e => e.e === 'pop' && !e.big).length, 2, 'they went without a sound, or something else burst with them'); assert.equal(st.stats.kills, kills + 1, 'a hunter nobody shot was counted as shot');
  // no voice, no call: a ship that hides from her last stand is left alone
  st.enemies = st.enemies.filter(e => e !== wild); mother.reel = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 2400, vx: 0, vy: 0 });
  const after = run(st, 12, { hold: true }); assert.equal(hunters().length, 0, 'she called with no voice'); assert.ok(!after.some(e => e.e === 'brood'));
});

test('a ship that hides from her behind a pillar is sent for: hunters come out from her side', () => {
  const { st, mother } = nest(); run(st, 1.5); Object.assign(st.ship, { x: mother.x + 6 * 96, y: mother.y + 2.1 * 96 }); assert.equal(los(st, mother.x, mother.y, st.ship.x, st.ship.y), false, 'she can see behind the pillar');
  run(st, 6.5, { hold: true }); const hunters = st.enemies.filter(e => e.type === 'hunter'); assert.ok(hunters.length >= 2, `${hunters.length} hunters came`);
  const sent = nest(); run(sent.st, 1.5); Object.assign(sent.st.ship, { x: sent.mother.x + 6 * 96, y: sent.mother.y + 2.1 * 96 });
  let from = -1; for (let i = 0; i < 5.2 * 60 && from < 0; i++) { step(sent.st, [still], DT); const h = sent.st.enemies.find(e => e.type === 'hunter'); if (h) from = Math.hypot(h.x - sent.mother.x, h.y - sent.mother.y); }
  assert.ok(from >= 0 && from < 200, `the first hunter came up ${from.toFixed(0)} from her`);
  const seen = nest(); run(seen.st, 12, { hold: true }); assert.equal(seen.st.enemies.filter(e => e.type === 'hunter').length, 0, 'she sent for a ship she could see');
});

test('a lantern that goes dark in her ring finds her back in the nest, whole, with three trumpets', () => {
  const { st } = nest(); run(st, 1.5); fell(st, trumpet(st, 'pull')); fell(st, trumpet(st, 'spit'));
  st.ship.inv = 0; st.ship.light = 0; run(st, .1);
  const mother = st.enemies.find(e => e.type === 'boss'); assert.equal(mother.lurk, true); assert.equal(mother.hp, D.hp); assert.deepEqual(trumpets(st).map(e => e.job), JOBS);
  assert.equal(st.enemies.filter(e => e.type === 'boss').length, 1); assert.equal(stumps(st).length, 0, 'a stump of the fight before still stands');
});

test('the other phone sees which trumpet is which, whether it swells or sings, and that the eye turns', () => {
  const { st } = nest(); run(st, 1.5); Object.assign(trumpet(st, 'spit'), { mode: 'swell', modeT: 1, tele: .5 });
  const seen = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st, 0, 0))), at: 0, t: 0 }] }, 0);
  for (const view of [seen, hostView(st)]) {
    assert.deepEqual(view.enemies.filter(e => e.type === 'trumpet').map(e => e.job), JOBS);
    const t = view.enemies.find(e => e.job === 'spit'); assert.equal(t.mode, 'swell'); assert.equal(t.tele, .5); assert.equal(eyeTurns(view.enemies), false);
  }
  for (const job of JOBS) fell(st, trumpet(st, job));
  const after = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st, 0, 0))), at: 0, t: 0 }] }, 0);
  assert.equal(eyeTurns(after.enemies), true); assert.equal(eyeTurns(hostView(st).enemies), true);
});

test('the other phone sees her stumps: which hums, how far one is lit, which burns, and her going under', () => {
  const { st, mother } = voiceless(); run(st, .2, { hold: true }); light(st, stump(st, 'pull')); const s = stump(st, 'seed'); for (let i = 0; i < 4; i++) damageEnemy(st, s, 1, s.x, s.y);
  const views = () => [guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st, 0, 0))), at: 0, t: 0 }] }, 0), hostView(st)];
  for (const view of views()) {
    const by = Object.fromEntries(view.enemies.filter(e => e.type === 'stump').map(e => [e.job, e])); assert.deepEqual(Object.keys(by).sort(), [...JOBS].sort());
    assert.equal(by.pull.mode, 'lit'); assert.equal(by.seed.mode, 'sing'); assert.ok(Math.abs(by.seed.hpf - .6) < .011, `the stump half lit shows ${by.seed.hpf}`); assert.equal(by.spit.hpf, 1);
  }
  mother.hp = 0; run(st, 1.5); for (const view of views()) { const m = view.enemies.find(e => e.type === 'boss'); assert.equal(m.mode, 'fall'); assert.ok(m.sink > .3 && m.sink < 1); assert.equal(eyeTurn(view.enemies), 0); }
});

test('the other phone sees her draw breath, and where the ring of her scream is and which way it is going, and no swell or breath of hers wears the ring every shadow wears before it strikes', () => {
  const { st, mother } = voiceless(); run(st, .2, { hold: true }); st.ship.inv = 1e6;
  const views = () => [guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st, 0, 0))), at: 0, t: 0 }] }, 0), hostView(st)], her = view => view.enemies.find(e => e.type === 'boss');
  for (const job of JOBS) light(st, stump(st, job));
  run(st, CRY.gasp * .6, { hold: true }); for (const view of views()) { const m = her(view); assert.equal(m.mode, 'closed'); assert.ok(m.mouth > .4 && m.mouth < .8, `her breath shows as ${m.mouth}`); assert.ok(!(m.tele > 0)); assert.ok(!(m.mawOpen > .5), 'she looks open before she is'); }
  run(st, CRY.gasp * .4 + .1, { hold: true }); const lasts = screamLasts(mother.r); let told = 0;
  for (let k = 0; k < 30 && mother.cry >= 0; k++) {
    run(st, .25, { hold: true }); const ring = mother.cry >= 0 && screamRing(mother.cry / lasts, mother.r); if (!ring) continue;
    for (const view of views()) { const m = her(view), shown = screamRing(m.mouth, m.r); if (!shown) continue; assert.equal(m.mode, 'open'); assert.equal(shown.back, ring.back, 'it is shown going the other way'); assert.ok(Math.abs(shown.r - ring.r) < 25, `the ring is at ${ring.r.toFixed(0)} and shown at ${shown.r.toFixed(0)}`); told++; }
  }
  assert.ok(told > 40, `the ring was shown ${told} times`);
});

// the copilot, alone at the front light of a ship that points at her, a second from now: where it is aiming
function copilotAims(st, mother) {
  st.ship.a = Math.atan2(mother.y - st.ship.y, mother.x - st.ship.x); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
  let aim = null; for (let i = 0; i < 60; i++) aim = copilot.update(st, DT);
  return aim;
}
const towards = (st, aim, e) => { const d = Math.hypot(e.x - st.ship.x, e.y - st.ship.y); return (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / d > .98; };

test('a copilot at a light goes to the shield for the ring of her scream, and meets every pass of it', () => {
  const { st, mother } = screaming(), got = []; st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[0].travel = st.crew[1].travel = 0; copilot.reset();
  for (let i = 0; i < screamLasts(mother.r) * 60 && !mother.fell; i++) {
    mother.hp = D.hp * D.floor; mother.had = mother.hp; step(st, [still, copilot.update(st, DT)], DT);
    for (const e of st.events) if (e.e === 'hurt' || e.e === 'block') got.push(e.e);
    st.events.length = 0; st.scene.length = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 300, vx: 0, vy: 0, light: 5 });
  }
  assert.equal(got.join(), 'block,block,block,block');
});

test('a copilot at a light shoots the trumpet that sings, then her when she reels, and never her shut maw', () => {
  const { st, mother } = nest(); run(st, 1.5); Object.assign(st.ship, { x: mother.x + 150, y: mother.y + 250 });
  Object.assign(trumpet(st, 'spit'), { mode: 'sing', modeT: 9 }); assert.ok(towards(st, copilotAims(st, mother), trumpet(st, 'spit')), 'not at the one that sings');
  trumpet(st, 'spit').mode = ''; assert.ok(!towards(st, copilotAims(st, mother), mother), 'at her shut maw');
  mother.mode = 'open'; mother.reel = 5; assert.ok(towards(st, copilotAims(st, mother), mother), 'not at her open maw');
});

test('a copilot at the helm waits for her well clear of her trumpets', () => {
  const { st, mother } = nest({ closed: false }); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
  const goal = copilot.objective(st); for (const t of trumpets(st)) assert.ok(Math.hypot(goal.x - t.x, goal.y - t.y) > 150, `it waits ${Math.hypot(goal.x - t.x, goal.y - t.y).toFixed(0)} from a trumpet`);
  assert.ok(Math.hypot(goal.x - mother.x, goal.y - mother.y) < 500);
});

// the ship put a little way out beyond one of her trumpets or stumps, on the side away from her, with no choice made yet of where to wait
const beyond = (st, mother, what, out = 200) => { const d = Math.hypot(what.x - mother.x, what.y - mother.y); Object.assign(st.ship, { x: what.x + (what.x - mother.x) / d * out, y: what.y + (what.y - mother.y) / d * out, vx: 0, vy: 0 }); mother.camp = mother.stand = undefined; };

test('a copilot at the helm takes the trumpet that spits first, then the one that seeds, and the one that pulls last, and does not chase the song round her; a helm that can step aside is sent to the nearest; then her open maw; then the nearest stump that hums', () => {
  const { st, mother } = nest(); run(st, 1.5); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
  const by = (goal, what) => { const d = Math.hypot(goal.x - what.x, goal.y - what.y); assert.ok(d < 380, `it stands ${d.toFixed(0)} from what is to be shot`); assert.ok(los(st, goal.x, goal.y, what.x, what.y), 'rock is in its way'); assert.ok(Math.hypot(goal.x - mother.x, goal.y - mother.y) >= 250, 'it stands in her mouth'); };
  const goalFor = what => by(copilot.objective(st), what), apart = (goal, what) => Math.hypot(goal.x - what.x, goal.y - what.y);
  // the copilot sits where it is put and cannot step out of the way of spit: wherever the ship is, it goes for the one that spits, so that the horn's drag never has spit in it
  for (const job of JOBS) { beyond(st, mother, trumpet(st, job)); goalFor(trumpet(st, 'spit')); }
  // a helm that can step aside is sent to the nearest, but not to the one that pulls while there is another
  for (const job of ['seed', 'spit']) { beyond(st, mother, trumpet(st, job)); by(byHerSide(st, mother), trumpet(st, job)); }
  beyond(st, mother, trumpet(st, 'pull')); assert.ok(apart(byHerSide(st, mother), trumpet(st, 'pull')) > 380, 'it went for the one that pulls while it had another to go for');
  // it keeps to the one it chose, and to its place there, though the ship is dragged nearer another and that one sings
  beyond(st, mother, trumpet(st, 'spit')); const chosen = copilot.objective(st); Object.assign(st.ship, { x: trumpet(st, 'seed').x, y: trumpet(st, 'seed').y - 150 }); Object.assign(trumpet(st, 'seed'), { mode: 'sing', modeT: 2 });
  const still = copilot.objective(st); assert.deepEqual([still.x, still.y], [chosen.x, chosen.y], 'it chased the song');
  const gone = job => { fell(st, trumpet(st, job)); mother.reel = 0; run(st, .3, { hold: true }); st.enemies = st.enemies.filter(e => e.type !== 'hunter'); };
  gone('spit'); beyond(st, mother, trumpet(st, 'pull')); goalFor(trumpet(st, 'seed'));
  gone('seed'); beyond(st, mother, trumpet(st, 'pull')); goalFor(trumpet(st, 'pull'));
  fell(st, trumpet(st, 'pull')); goalFor(mother);
  mother.reel = 0; run(st, .3, { hold: true }); assert.equal(mother.mode, 'closed');
  for (const job of JOBS) { beyond(st, mother, stump(st, job)); goalFor(stump(st, job)); }
  const lit = stump(st, 'pull'); beyond(st, mother, lit); light(st, lit); const goal = copilot.objective(st); assert.ok(Math.hypot(goal.x - lit.x, goal.y - lit.y) > 380, 'it waits by a stump that is already lit');
  for (const job of ['seed', 'spit']) light(st, stump(st, job)); assert.ok(mother.gasp > 0); goalFor(mother);
});

test('a copilot at the helm of a ship with short lights stands where those lights reach: Stone throws a third as far as a bare lantern', () => {
  for (const n of [1, 3]) {
    const { st, mother } = nest(); run(st, 1.5); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
    st.gems = kitGems([[], Array(n).fill('metal'), Array(n).fill('metal'), []]);
    const { speed, life } = lightOf('metal'), reach = speed * upTo(life, n);
    // from the middle of the ship to the edge of what is shot, with room for the light that sits at the far end of the deck
    const inReach = what => { const goal = copilot.objective(st), d = Math.hypot(goal.x - what.x, goal.y - what.y) - what.r; assert.ok(d < reach - 25, `with ${n} Stone it stands ${d.toFixed(0)} from the edge of a ${what.type}, and its lights throw ${reach.toFixed(0)}`); assert.ok(d > 60, `it stands ${d.toFixed(0)} from the edge of a ${what.type}`); assert.ok(los(st, goal.x, goal.y, what.x, what.y), 'rock is in its way'); };
    for (const job of ['spit', 'seed', 'pull']) { beyond(st, mother, trumpet(st, 'seed') || trumpet(st, 'pull')); inReach(trumpet(st, job)); if (job !== 'pull') { fell(st, trumpet(st, job)); mother.reel = 0; run(st, .3, { hold: true }); st.enemies = st.enemies.filter(e => e.type !== 'hunter'); } }
    fell(st, trumpet(st, 'pull')); inReach(mother);
    mother.reel = 0; run(st, .3, { hold: true }); assert.equal(mother.mode, 'closed');
    for (const job of JOBS) { beyond(st, mother, stump(st, job)); inReach(stump(st, job)); }
  }
});

test('a copilot stays at its light while her maw is open, though she spits: an opening is worth a hit', () => {
  const { st, mother } = nest(); run(st, 1.5); for (const job of JOBS) fell(st, trumpet(st, job)); Object.assign(st.ship, { x: mother.x, y: mother.y + 300, a: -Math.PI / 2 });
  const spat = () => { st.blobs.length = 0; st.blobs.push({ id: st.nextId++, x: st.ship.x, y: st.ship.y - 150, vx: 0, vy: 190, life: 4 }); };
  st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); mother.mode = 'open'; spat(); copilot.update(st, DT); assert.equal(st.crew[1].station, STATION.FRONT_LIGHT);
  mother.mode = 'closed'; mother.reel = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); copilot.reset(); spat(); copilot.update(st, DT); assert.equal(st.crew[1].station, STATION.SHIELD);
});

test('shots do not push what is rooted, so a copilot that leads its target keeps its aim on her', () => {
  const { st, mother } = nest(); run(st, 1.5); const t = trumpet(st, 'spit');
  for (const e of [t, mother]) { for (let i = 0; i < 40; i++) { st.bullets.push({ id: st.nextId++, x: e.x - 5, y: e.y, vx: 580, vy: 0, a: 0, life: 1, k: '' }); flyBullets(st, DT); } assert.equal(e.vx, 0, `${e.type} was pushed to ${e.vx}`); }
});
