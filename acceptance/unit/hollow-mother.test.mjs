/* The Hollow Mother in the lagoon of the Shallows: a moth with three sacs of the Dark hung on her. She circles the lantern with her wings shut, and
   a shot on her then only warms her. Warm through, she opens her wings and basks, and the sacs are bare. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { adiff } from '../../engine/math.js';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import shallows from '../../ship/content/seas/shallows/sea.js';
import { CELL, FIREFLY, LIGHT_MAX, SHIELD_ARC, STATION } from '../../ship/content/tuning.js';
import { damageEnemy, riseBoss, spawnEnemy, wingsOpen } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { solidAt } from '../../ship/rules/sea.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, dice, still } from './sea.mjs';

const D = BOSS_DEF.queen, JOBS = ['spit', 'wisps', 'hunters'];
const sacs = st => st.enemies.filter(e => e.type === 'sac'), sac = (st, job) => sacs(st).find(e => e.job === job);
const count = (st, type) => st.enemies.filter(e => e.type === type).length, names = events => events.map(e => e.e);
const strength = left => D.hp * (D.floor + (1 - D.floor) * left / JOBS.length);   // what she has while so many sacs are left
// the sea runs on with nobody at a station. `each` is called after every step; the ship is held where it is unless `drift`. Gives every event heard
function run(st, seconds, { each, drift } = {}) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) {
    step(st, [still], DT); if (!drift) { Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.ship.light = LIGHT_MAX; } st.scene.length = 0;   // nobody stops to talk, and a held ship is not put out
    const on = !each || each(st.events, i / 60) !== false; heard.push(...st.events); st.events.length = 0; if (!on) break;
  }
  st.events.length = 0; return heard;
}
// the Shallows with every firefly aboard and nothing in the water but the Hollow Mother: the ship in the lagoon, inside the ring or still outside it
function ground({ closed = true } = {}) {
  const st = newState('shallows'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true;
  st.ff.forEach(f => { f.status = FIREFLY.ABOARD; });
  const m = riseBoss(st); Object.assign(st.ship, { x: st.arena.x, y: st.arena.y + (closed ? 300 : 900), vx: 0, vy: 0 });
  if (closed) { run(st, .1); assert.equal(st.arenaClosed, true); run(st, 1.3); }
  return { st, m };
}
// a light is held on her for so long while her wings are shut: a shot lands every sixth of a second
// somebody's hand is on the shield, and turns it to her whenever she has reared, so that no swoop lands
const turnsShield = (st, m) => { st.crew[0].station = STATION.SHIELD; if (m.mode === 'windup' || m.mode === 'charge') st.ship.shieldA = Math.atan2(m.y - st.ship.y, m.x - st.ship.x); };
function shine(st, m, seconds, until = () => false) { let n = 0; const heard = run(st, seconds, { each: () => { turnsShield(st, m);
  if (n++ % 10 === 0 && m.hp > 0 && m.mode !== 'stun' && m.mode !== 'bask') damageEnemy(st, m, 1, m.x, m.y); return !until(); } }); st.crew[0].station = STATION.HELM; return heard; }
const bask = (st, m) => { const heard = shine(st, m, 45, () => m.mode === 'bask'); assert.equal(m.mode, 'bask', 'she did not bask'); return heard; };
// a sac is shot off while she basks, and she has roared about it
function burst(st, m, job) { if (m.mode !== 'bask') bask(st, m); const s = sac(st, job); damageEnemy(st, m, ETYPES.sac.hp + 1, s.x, s.y); const heard = run(st, .1); run(st, 1.3); return heard; }
const quiet = st => { st.enemies = st.enemies.filter(e => e.type === 'boss' || e.type === 'sac'); st.blobs.length = 0; };

test('she rises under the nest with three sacs hung on her, and nothing hurts her or them until the ring closes', () => {
  const { st, m } = ground({ closed: false });
  assert.deepEqual(sacs(st).map(e => e.job), JOBS); assert.ok(sacs(st).every(s => Math.hypot(s.x - m.x, s.y - m.y) < m.r + s.r), 'a sac is not on her');
  [m, ...sacs(st)].forEach(e => damageEnemy(st, e, 5)); run(st, 2);
  assert.equal(m.hp, D.hp); assert.ok(sacs(st).every(s => s.hp === ETYPES.sac.hp)); assert.ok(!m.mawOpen, 'she was warmed in her sleep');
});

test('a shot on her or on a sac while her wings are shut does not hurt: it warms her', () => {
  const { st, m } = ground();
  damageEnemy(st, m, 1, m.x, m.y); damageEnemy(st, sac(st, 'spit'), 1); const heard = run(st, .05);
  assert.equal(m.hp, D.hp); assert.ok(sacs(st).every(s => s.hp === ETYPES.sac.hp));
  assert.ok(m.mawOpen > 0 && m.mawOpen < .3, `warmth ${m.mawOpen}`); assert.ok(names(heard).includes('warm'));
});

test('light held on her warms her through, and then she opens her wings and basks with her sacs bare', () => {
  const { st, m } = ground(), heard = bask(st, m);
  assert.ok(names(heard).includes('bask')); assert.ok(sacs(st).every(s => s.mode === 'bare'));
  assert.ok(heard.filter(e => e.e === 'warm').length >= 12, 'she basked after fewer than a dozen shots');
});

test('she never opens on a timer alone: left unlit for a minute she stays shut, and what warmth she had goes', () => {
  const { st, m } = ground(); shine(st, m, 1.5); const was = m.mawOpen; assert.ok(was > .2 && was < 1);
  const heard = run(st, 60, { each: () => { quiet(st); } });
  assert.ok(!names(heard).includes('bask') && !names(heard).includes('expose')); assert.ok(m.mawOpen < was / 2, `she was ${was} warm and is ${m.mawOpen}`);
  assert.equal(m.hp, D.hp);
});

test('warming her is a light held on her, not a count of hits: a light that leaves her for a few seconds has most of it to do again', () => {
  const { st, m } = ground(); shine(st, m, 6, () => m.mawOpen >= .7); const warm = m.mawOpen; assert.ok(warm >= .7 && warm < 1, `the light warmed her to ${warm}`);
  run(st, .4, { each: () => { quiet(st); } }); assert.ok(m.mawOpen > warm - .02, 'a light that only flickered off her lost what it had done');
  run(st, 4, { each: () => { quiet(st); } }); assert.ok(m.mawOpen < warm / 2, `four seconds out of the light left her at ${m.mawOpen.toFixed(2)} of ${warm.toFixed(2)}`);
  assert.equal(m.mode, '', 'she opened her wings all the same');
});

test('a swoop that lands knocks half the warmth out of her: the light has that much to do again', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); st.ship.inv = 0; let n = 0, hurt = false, had = 0;
  run(st, 30, { each: events => { quiet(st); st.ship.shieldA = Math.atan2(st.ship.y - m.y, st.ship.x - m.x);   // the shield is turned away from her
    if (n++ % 10 === 0 && m.mawOpen < .6 && m.mode === '') damageEnemy(st, m, 1, m.x, m.y); if (names(events).includes('hurt')) hurt = true; else had = m.mawOpen; return !hurt; } });
  assert.equal(hurt, true, 'no swoop landed'); assert.ok(had > .4, `she was only ${had} warm when she struck`); run(st, 1, { each: () => { quiet(st); } });   // (she is staggered for most of a second first)
  assert.ok(Math.abs(m.mawOpen - had / 2) < .06, `she had ${had} of her warmth and kept ${m.mawOpen}`); assert.equal(wingsOpen(m), false);
});

test('a bask that takes no sac is not her last: she shuts her wings, cools if she is left, and basks again when the light has warmed her through again', () => {
  const { st, m } = ground(); bask(st, m); run(st, 5.2, { each: () => { quiet(st); } }); assert.equal(m.mode, '', 'she did not shut her wings'); assert.equal(sacs(st).length, 3);
  const warm = m.mawOpen; run(st, 2.5, { each: () => { quiet(st); } }); assert.ok(m.mawOpen < warm - .15, `left out of the light she stayed at ${m.mawOpen}`);
  bask(st, m);
});

test('while she basks a shot lands on the sac it is nearest, and a sac shot off takes its share of her strength with it', () => {
  const { st, m } = ground(); bask(st, m);
  const s = sac(st, 'wisps'); damageEnemy(st, m, 3, s.x, s.y);
  assert.equal(s.hp, ETYPES.sac.hp - 3); assert.equal(sac(st, 'spit').hp, ETYPES.sac.hp); assert.equal(m.hp, D.hp);
  const heard = burst(st, m, 'wisps');
  assert.deepEqual(sacs(st).map(e => e.job), ['spit', 'hunters']); assert.equal(m.hp, strength(2));
  assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [2]);
  assert.notEqual(m.mode, 'bask', 'she went on basking'); assert.ok(m.mawOpen < .1, 'she kept her warmth');
});

test('she basks for long enough to shoot a sac off, and a sac keeps its wounds if she shuts her wings first', () => {
  const { st, m } = ground(); bask(st, m); const s = sac(st, 'spit');
  damageEnemy(st, m, 4, s.x, s.y);
  let basked = 0; run(st, 12, { each: () => { if (m.mode === 'bask') basked += DT; else return false; } });
  assert.ok(basked > 4, `she basked for ${basked.toFixed(1)} s`); assert.equal(s.hp, ETYPES.sac.hp - 4); assert.equal(sacs(st).length, 3);
});

for (const job of JOBS) test(`the ${job} sac does one thing, and with it shot off she cannot do that thing any more`, () => {
  const made = (st, seconds) => { const seen = { spit: 0, wisps: 0, hunters: 0 }; run(st, seconds, { each: () => { seen.spit += st.blobs.length; seen.wisps += count(st, 'wisp'); seen.hunters += count(st, 'hunter'); quiet(st); } }); return seen; };
  const { st, m } = ground(), whole = made(st, 16);
  for (const j of JOBS) assert.ok(whole[j] > 0, `with all three sacs there was no ${j}`);
  burst(st, m, job); quiet(st);
  const after = made(st, 24);
  assert.equal(after[job], 0); for (const j of JOBS) if (j !== job) assert.ok(after[j] > 0, `the ${j} sac stopped too`);
});

test('a sac swells for a second before it does its thing, and the swelling is on that sac', () => {
  const { st } = ground(); let swelled = null, took = null;
  run(st, 16, { each: (events, t) => { const sw = events.find(e => e.e === 'sacswells' && e.job === 'spit'); if (sw && swelled === null) { swelled = t; assert.ok(sac(st, 'spit').tele > 0 && !sac(st, 'wisps').tele); } if (swelled !== null && st.blobs.length) { took = t - swelled; return false; } } });
  assert.ok(took >= 1 && took <= 1.5, `a spit came ${took} s after its sac began to swell`);
});

test('a hunter hatched from her sac dives once, and shows it first: whether the dive lands, misses or is met on the shield, the hunter bursts when it is over', () => {
  const { st, m } = ground(); st.ship.inv = 0; let dived = 0, lived = 0, hurts = 0, born = 0, told = 0;
  run(st, 60, { each: events => { st.enemies = st.enemies.filter(e => e.type !== 'wisp'); st.blobs.length = 0; const h = st.enemies.find(e => e.type === 'hunter'); hurts += events.filter(e => e.e === 'hurt').length;
    if (h && !h.seen) { h.seen = true; born++; dived = lived = told = 0; } if (h && h.mode !== 'dive' && !dived) told = Math.max(told, h.tele || 0);
    if (h && h.mode === 'dive') { if (!dived) assert.ok(told > .8, `a hunter of hers dived having shown ${told.toFixed(2)} of its tell`); dived += DT; } else if (h && dived) lived += DT;
    assert.ok(lived < .5, 'a hunter of hers dived, and was still about half a second after'); } });
  assert.ok(born >= 3, `${born} hunters hatched in a minute`); assert.ok(hurts <= born, `${born} hunters hurt the ship ${hurts} times`);
});

test('her last sac does its thing more often than one of three does, but not so often that a light cannot be kept on her: five seconds apart and more', () => {
  const every = st => { const at = []; run(st, 40, { each: (events, t) => { quiet(st); if (names(events).includes('sacswells')) at.push(t); } }); return (at[at.length - 1] - at[0]) / (at.length - 1); };
  const three = ground(), one = ground(); burst(one.st, one.m, 'spit'); burst(one.st, one.m, 'wisps'); one.st.ship.shieldA = 0;
  const all = every(three.st), last = every(one.st);
  assert.ok(all > 4 && all < 5.2, `with three sacs, one swells every ${all.toFixed(1)} s`); assert.ok(last > 5 && last < 9.5, `the last sac swells every ${last.toFixed(1)} s`);
});

test('what her swoop asks of the shield the sea has asked already: a hunter of the coves comes round to the side the shield is not turned to, shows it is about to dive, and dives in a straight line that a shield turned to it throws back', () => {
  const dives = turned => {
    const { st } = ground({ closed: false }); st.ship.inv = 0; const h = spawnEnemy(st, 'hunter', st.ship.x + Math.cos(st.ship.shieldA) * 300, st.ship.y + Math.sin(st.ship.shieldA) * 300); h.cool = 5;   // (it has time to get to its place before it is ready)
    let told = 0, off = null, hurt = false; const from = () => Math.atan2(h.y - st.ship.y, h.x - st.ship.x);
    run(st, 14, { each: events => { told = Math.max(told, h.tele || 0); if (names(events).includes('dive')) { off = Math.abs(adiff(from(), st.ship.shieldA)); return false; } } });
    assert.ok(off !== null, 'the hunter never dived');
    run(st, 1.2, { each: events => { if (turned) st.ship.shieldA = from(); if (names(events).includes('hurt')) hurt = true; } });
    return { told, off, hurt };
  };
  const left = dives(false), met = dives(true);
  assert.ok(left.off > SHIELD_ARC / 2, `it dived from ${left.off.toFixed(2)} off the middle of the shield`); assert.ok(left.told > .5, 'it dived without showing it'); assert.equal(left.hurt, true, 'a dive at the open side did not land');
  assert.equal(met.hurt, false, 'a dive met on the shield landed');
});

test('whole, she never swoops. With a sac gone she rears for more than a second, and then swoops straight at where the ship was', () => {
  const { st, m } = ground();
  assert.ok(!names(run(st, 30, { each: () => { quiet(st); } })).includes('rear'), 'she reared with all three sacs');
  burst(st, m, 'hunters'); let reared = null, took = null;
  run(st, 20, { each: (events, t) => { quiet(st); if (reared === null && names(events).includes('rear')) { reared = t; assert.equal(m.mode, 'windup'); } if (names(events).includes('lunge')) { took = t - reared; return false; } } });
  assert.ok(took >= 1.1 && took <= 1.5, `she swooped ${took} s after she reared`); assert.equal(m.mode, 'charge');
  const to = Math.atan2(st.ship.y - m.y, st.ship.x - m.x); assert.ok(Math.abs(adiff(Math.atan2(m.dvy, m.dvx), to)) < .2, 'the swoop is not at the ship');
});

test('she has no bite but her swoop: a ship that flies into her, wings shut or open, is only pushed off her', () => {
  const { st, m } = ground(); st.ship.inv = 0;
  const into = () => { quiet(st); Object.assign(st.ship, { x: m.x, y: m.y + m.r + 20, vx: 0, vy: 0, shieldA: Math.PI / 2 }); st.ship.light = LIGHT_MAX;   // the shield is turned away from her
    step(st, [still], DT); st.scene.length = 0; return st.events.splice(0).some(e => e.e === 'hurt'); };
  assert.equal(into(), false, 'her shut wings hurt the ship'); assert.ok(Math.hypot(m.x - st.ship.x, m.y - st.ship.y) >= m.r + 30, 'the two were left one inside the other');
  Object.assign(st.ship, { x: st.arena.x, y: st.arena.y + 300 }); bask(st, m); assert.equal(into(), false, 'her open wings hurt the ship');
});

test('the warmer she is the closer she comes to the lantern, like a moth to a lamp', () => {
  const far = st => { let sum = 0, n = 0; const m = st.enemies.find(e => e.type === 'boss'); run(st, 16, { each: () => { quiet(st); sum += Math.hypot(m.x - st.ship.x, m.y - st.ship.y); n++; } }); return sum / n; };
  const cold = ground(), warm = ground(); let k = 0;
  const away = far(cold.st), near = (() => { const { st, m } = warm; let sum = 0, n = 0; run(st, 16, { each: () => { quiet(st); if (k++ % 30 === 0 && m.mawOpen < .8) damageEnemy(st, m, 3, m.x, m.y); if (m.mawOpen > .5) { sum += Math.hypot(m.x - st.ship.x, m.y - st.ship.y); n++; } } }); return sum / n; })();
  assert.ok(near < away - 25, `cold she keeps ${Math.round(away)} off, warm ${Math.round(near)}`);
});

test('her swoop, when it lands, costs the lantern one light and no more, and does not open her wings', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); st.ship.inv = 0;
  let lost = 0; const at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < 60 * 20 && !lost; i++) {
    quiet(st); st.ship.light = LIGHT_MAX; step(st, [still], DT); Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0;
    if (st.events.some(e => e.e === 'hurt')) lost = LIGHT_MAX - st.ship.light; st.events.length = 0;
  }
  assert.equal(lost, 1); assert.equal(wingsOpen(m), false, 'a ship that lets her hit it is given an opening for it');
  run(st, 1.5); assert.equal(m.mode, '', 'she did not go back to circling'); assert.equal(m.hp, strength(2));
});

test('she rears on the side the shield is not turned to: a shield left where it was never meets her swoop, with two sacs on her or with none', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); st.ship.inv = 0;
  const left = seconds => { let rears = 0, met = 0, least = 9; run(st, seconds, { each: events => { quiet(st);
    if (names(events).includes('rear')) { rears++; least = Math.min(least, Math.abs(adiff(Math.atan2(m.y - st.ship.y, m.x - st.ship.x), st.ship.shieldA))); } if (names(events).includes('expose')) met++; } }); return { rears, met, least }; };
  const two = left(60); assert.ok(two.rears >= 3, `${two.rears} swoops in a minute`); assert.equal(two.met, 0, 'a shield nobody turned met her swoop');
  assert.ok(two.least > SHIELD_ARC / 2 + .3, `she reared ${two.least.toFixed(2)} from the middle of a shield ${SHIELD_ARC.toFixed(2)} wide`);
  burst(st, m, 'wisps'); burst(st, m, 'hunters'); const none = left(90);
  assert.ok(none.rears >= 8, `${none.rears} swoops in a minute and a half`); assert.equal(none.met, 0, 'a shield nobody turned met her swoop'); assert.ok(none.least > SHIELD_ARC / 2 + .3);
});

test('a hand on the shield can turn it to her in the second she rears, from wherever it was left, and then it meets her', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); st.crew[0].station = STATION.SHIELD; let reared = false, met = false; const at = { x: st.ship.x, y: st.ship.y, vx: 0, vy: 0 };
  for (let i = 0; i < 60 * 40 && !met; i++) {
    quiet(st); step(st, [reared ? { x: m.x - st.ship.x, y: m.y - st.ship.y, h: 0, d: 0 } : still], DT); Object.assign(st.ship, at); st.scene.length = 0;   // the shield is turned only once she has reared
    if (st.events.some(e => e.e === 'rear')) reared = true; if (st.events.some(e => e.e === 'expose')) met = true; assert.ok(!st.events.some(e => e.e === 'hurt'), 'her swoop landed'); st.events.length = 0;
  }
  assert.equal(met, true, 'the shield did not meet her');
});

test('a light that warms her through while she is coming round to swoop does not put the swoop off: she swoops first, and basks after it if she is still warm', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); const heard = [];
  shine(st, m, 24, () => { heard.push(...names(st.events).filter(e => e === 'rear' || e === 'bask' || e === 'expose')); return heard.includes('bask'); });   // the light never leaves her, and the shield follows her round
  assert.deepEqual(heard, ['rear', 'expose', 'bask'], 'what the crew saw after the sac burst');
});

test('with a sac gone she will not bask again until she has swooped: however fast the light warms her through, the swoop comes first', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); const heard = []; let n = 0;
  run(st, 24, { each: events => { quiet(st); turnsShield(st, m);
    if (n++ % 4 === 0 && !wingsOpen(m)) damageEnemy(st, m, 1, m.x, m.y);   // a light twice as quick as the lantern's own
    heard.push(...names(events).filter(e => e === 'rear' || e === 'bask')); return !heard.includes('bask'); } });
  assert.deepEqual(heard, ['rear', 'bask'], 'what the crew saw after the sac burst');
});

test('a shield nobody is holding that swings round to her while she rears does not meet her: she breaks off, and comes round to where it is not', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); let reared = 0, brokeOff = false; const heard = [];
  run(st, 40, { each: events => { quiet(st); heard.push(...names(events).filter(e => e === 'rear' || e === 'lunge' || e === 'expose'));
    if (m.mode === 'windup' && !brokeOff) { reared += DT; if (reared > .6) st.ship.shieldA = Math.atan2(m.y - st.ship.y, m.x - st.ship.x); }   // the ship is knocked round, say, and its shield with it
    if (reared > .6 && m.mode === '') brokeOff = true; return heard.filter(e => e === 'rear').length < 2; } });
  assert.deepEqual(heard, ['rear', 'rear'], 'what she did when the shield swung round to her'); assert.equal(brokeOff, true);
  assert.ok(Math.abs(adiff(Math.atan2(m.y - st.ship.y, m.x - st.ship.x), st.ship.shieldA)) > SHIELD_ARC / 2 + .3, 'she reared again where the shield was');
});

// she swoops at a ship whose shield is turned to her. `lit`: a light is on her as she comes. Gives how long her wings were open after she struck the shield
function meets(st, m, lit) {
  let n = 0, met = false, open = 0;
  st.crew[0].station = STATION.SHIELD;
  run(st, 40, { each: events => { quiet(st); st.ship.shieldA = Math.atan2(m.y - st.ship.y, m.x - st.ship.x); if (names(events).includes('expose')) met = true;
    if (lit && !met && n++ % 10 === 0 && (m.mawOpen < .6 || m.mode !== '')) damageEnemy(st, m, 1, m.x, m.y); if (met && wingsOpen(m)) open += DT; return !(met && !wingsOpen(m)); } });
  assert.equal(met, true, 'no swoop ended on the shield'); return open;
}

test('a swoop met on the shield with a light on her leaves her reeling with her wings open, long enough to use', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); let n = 0, met = false; st.crew[0].station = STATION.SHIELD;
  run(st, 40, { each: events => { quiet(st); st.ship.shieldA = Math.atan2(m.y - st.ship.y, m.x - st.ship.x); if (n++ % 10 === 0 && (m.mawOpen < .6 || m.mode !== '') && !wingsOpen(m)) damageEnemy(st, m, 1, m.x, m.y); if (names(events).includes('expose')) { met = true; return false; } } });
  assert.equal(met, true, 'no swoop ended on the shield'); run(st, .8, { each: () => { quiet(st); } });
  assert.equal(m.mode, 'stun'); assert.ok(m.exposed > 0); assert.ok(sacs(st).every(s => s.mode === 'bare'));
  const s = sac(st, 'wisps'); damageEnemy(st, m, 2, s.x, s.y); assert.equal(s.hp, ETYPES.sac.hp - 2);
  const again = ground(); burst(again.st, again.m, 'spit'); const open = meets(again.st, again.m, true);
  assert.ok(open > 2.4 && open < 3.2, `she reeled for ${open.toFixed(2)} s`);
});

test('it takes two: met on the shield with no light on her she is only thrown back, and her wings are shut again before a hand could get from the shield to a light', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); const open = meets(st, m, false);
  assert.ok(open < .8, `her wings were open for ${open.toFixed(2)} s with nobody at a light`); assert.equal(m.mode, ''); assert.equal(sacs(st).length, 2);
});

// she is put a little way from a standing stone of the lagoon and swoops into it, the ship well clear. `lit`: a light is on her as she goes. Gives how long her wings were open
function intoRock(st, m, lit) {
  const { lv } = st, A = st.arena; let stone = null;
  for (let r = 0; r < lv.rows && !stone; r++) for (let c = 0; c < lv.cols && !stone; c++) { const x = (c + .5) * CELL, y = (r + .5) * CELL; if (solidAt(st, x, y) && Math.hypot(x - A.x, y - A.y) < A.r - 200 && !lv.nest.some(n => n.c === c && n.r === r)) stone = { x, y }; }
  assert.ok(stone, 'no standing stone in her ring');
  run(st, 40, { each: events => { quiet(st); st.ship.shieldA = Math.atan2(st.ship.y - m.y, st.ship.x - m.x); if (names(events).includes('lunge')) return false; } }); assert.equal(m.mode, 'charge');
  const up = stone.y > A.y ? -1 : 1; Object.assign(m, { x: stone.x, y: stone.y + up * 190, dvx: 0, dvy: -up, vx: 0, vy: 0 }); Object.assign(st.ship, { x: stone.x + 330, y: stone.y + up * 190 });
  let n = 0, open = 0, struck = false;
  run(st, 6, { each: () => { quiet(st); if (m.mode === 'stun') struck = true; if (lit && !struck && n++ % 5 === 0) damageEnemy(st, m, 1, m.x, m.y); if (wingsOpen(m)) open += DT; return !(struck && !wingsOpen(m)); } });
  assert.equal(struck, true, 'her swoop did not end in the rock'); return open;
}

test('a swoop that ends in the rock with a light on her leaves her reeling as long as the shield does; with no light on her, for a moment', () => {
  const lit = ground(); burst(lit.st, lit.m, 'spit'); const reeled = intoRock(lit.st, lit.m, true);
  assert.ok(reeled > 2.4 && reeled < 3.2, `she reeled for ${reeled.toFixed(2)} s`); assert.ok(!lit.m.exposed);
  const dark = ground(); burst(dark.st, dark.m, 'spit'); const dazed = intoRock(dark.st, dark.m, false);
  assert.ok(dazed > .9 && dazed < 1.5, `with no light on her she hung there for ${dazed.toFixed(2)} s`);
});

test('a swoop that meets nothing leaves her spent for a second, her wings open, and then she shuts them and circles again', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); let spent = 0;
  run(st, 30, { each: events => { quiet(st); if (names(events).includes('lunge')) return false; } }); assert.equal(m.mode, 'charge');
  Object.assign(st.ship, { x: st.ship.x + m.dvy * 260, y: st.ship.y - m.dvx * 260 });   // the ship has stepped aside
  run(st, 4, { each: () => { quiet(st); if (m.mode === 'charge') damageEnemy(st, m, 1, m.x, m.y);   // and a light on her as she goes by makes no odds
    if (m.mode === 'stun') { spent += DT; assert.ok(sacs(st).every(s => s.mode === 'bare' || spent < .05)); } else if (spent) return false; } });
  assert.ok(spent > .9 && spent < 1.5, `she was spent for ${spent.toFixed(2)} s`); assert.ok(!m.exposed); assert.equal(m.mode, '');
});

// how long she leaves the crew alone after each swoop: from her wings shutting again to her next rear. The shield is turned to her whenever she has reared and a light is on her
// (but never enough of one to warm her through), so every swoop is met and she reels, and nothing is shot off her
function restsBetweenSwoops(st, m, seconds) {
  const rests = []; let n = 0, since = null;
  run(st, seconds, { each: events => { quiet(st); turnsShield(st, m); m.mawOpen = Math.min(m.mawOpen, .6);
    if (n++ % 10 === 0 && !wingsOpen(m)) damageEnemy(st, m, 1, m.x, m.y); assert.ok(!names(events).includes('hurt'), 'a swoop landed');
    if (m.mode === 'stun') since = 0; else if (since !== null) since += DT; if (names(events).includes('rear') && since !== null) { rests.push(since); since = null; } } });
  return rests;
}
const firsts = rests => rests.filter((r, k) => k % 2 === 0), seconds = rests => rests.filter((r, k) => k % 2 === 1);

test('with two sacs on her she swoops once and then leaves the crew alone for a while; down to her last sac she swoops in twos, for a crew that meets her on the shield as for any other', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); const two = restsBetweenSwoops(st, m, 50);
  assert.ok(two.length >= 2 && two.every(r => r > 9), `with two sacs, her rests after a swoop: ${two.map(r => r.toFixed(1))}`);
  burst(st, m, 'wisps'); const one = restsBetweenSwoops(st, m, 60);
  assert.ok(one.length >= 4 && firsts(one).every(r => r < 5.6) && seconds(one).every(r => r > 7), `with one sac, her rests after a swoop: ${one.map(r => r.toFixed(1))}`);
});

test('with no sac left she swoops in twos as well, and between one two and the next she leaves the crew alone for a few seconds', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job); const none = restsBetweenSwoops(st, m, 60);
  assert.ok(none.length >= 6 && firsts(none).every(r => r < 5.6) && seconds(none).every(r => r > 3.8), `with no sac, her rests after a swoop: ${none.map(r => r.toFixed(1))}`);
  const mean = rs => rs.reduce((a, b) => a + b, 0) / rs.length; assert.ok(mean(seconds(none)) > mean(firsts(none)) + 2, 'the rest after a two is no longer than the gap inside it');
});

test('a moth comes to a bright lamp: with the lantern down to its last two lights she is half as quick to swoop again, and her sacs half as quick to swell', () => {
  const counts = (light, gone, what, seconds) => { const { st, m } = ground(); for (const job of gone) burst(st, m, job);
    return names(run(st, seconds, { each: () => { quiet(st); m.mawOpen = Math.min(m.mawOpen, .5); st.ship.light = light; } })).filter(e => e === what).length; };
  const bright = counts(LIGHT_MAX, ['spit'], 'rear', 64), dim = counts(2, ['spit'], 'rear', 64), three = counts(3, ['spit'], 'rear', 64);
  assert.ok(bright >= 5 && dim >= 2 && dim <= bright * .65, `${bright} swoops in a minute at a full lantern, ${dim} at one with two lights`); assert.equal(three, bright, 'with three lights left she already held off');
  const swells = counts(LIGHT_MAX, [], 'sacswells', 40), fewer = counts(2, [], 'sacswells', 40);
  assert.ok(swells >= 7 && fewer >= 3 && fewer <= swells * .65, `${swells} sacs swelled in 40 s at a full lantern, ${fewer} at one with two lights`);
});

test('a lantern she cannot get near does not stop the fight: warm through, with a sac gone, and kept out of reach of her swoop, she gives the swoop up for now and basks', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); let n = 0; const far = { x: st.ship.x - 540, y: st.ship.y, vx: 0, vy: 0 };
  const heard = run(st, 40, { each: () => { quiet(st); Object.assign(m, far); if (n++ % 10 === 0 && m.mode === '') damageEnemy(st, m, 1, m.x, m.y); return m.mode !== 'bask'; } });
  assert.equal(m.mode, 'bask', `kept 540 from the lantern she never basked, and reared ${names(heard).filter(e => e === 'rear').length} times`);
});

test('a swoop that lands is not followed by another on its heels: down to her last sac, and with none, a crew she has just struck is left alone as long as after a two', () => {
  for (const jobs of [['spit', 'wisps'], JOBS]) {
    const { st, m } = ground(); for (const job of jobs) burst(st, m, job); st.ship.inv = 0; const rests = []; let since = null, hurts = 0;
    run(st, 45, { each: events => { quiet(st); st.ship.light = LIGHT_MAX; m.mawOpen = Math.min(m.mawOpen, .6); const heard = names(events);
      if (heard.includes('hurt')) { hurts++; since = 0; } else if (since !== null) since += DT; if (heard.includes('rear') && since !== null) { rests.push(since); since = null; } } });
    assert.ok(hurts >= 3, `${hurts} swoops landed in 45 s on a ship nobody works`); assert.ok(rests.every(r => r > 6.5), `with ${3 - jobs.length} sacs, her rests after a swoop that landed: ${rests.map(r => r.toFixed(1))}`);
  }
});

test('down to her last sac, a swoop that meets nothing leaves her spent for a second, and then she comes round to the side the shield is not on and rears again at once', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); burst(st, m, 'wisps'); const told = [];
  run(st, 30, { each: events => { quiet(st); if (names(events).includes('lunge')) return false; } }); assert.equal(m.mode, 'charge');
  const at = { x: st.ship.x, y: st.ship.y, vx: 0, vy: 0 }, aside = () => { at.x += m.dvy * 260; at.y -= m.dvx * 260; };   // the ship steps aside of each swoop, and waits there
  aside(); let was = m.mode, between = 0, off = null;
  run(st, 14, { drift: true, each: events => { quiet(st); st.ship.light = LIGHT_MAX; if (m.mode !== was) { told.push(m.mode); if (m.mode === 'charge') aside(); was = m.mode; } Object.assign(st.ship, at);
    if (told.length === 2) between += DT; if (names(events).includes('rear')) off = Math.abs(adiff(Math.atan2(m.y - st.ship.y, m.x - st.ship.x), st.ship.shieldA)); return told.length < 5; } });
  assert.deepEqual(told, ['stun', '', 'windup', 'charge', 'stun'], 'what she did after the first swoop'); assert.ok(between < 4.5, `she took ${between.toFixed(2)} s to come round and rear again`);
  assert.ok(off > SHIELD_ARC / 2 + .3, 'she reared again where the shield was turned');
  let rest = 0; run(st, 12, { each: events => { quiet(st); rest += DT; return !names(events).includes('rear'); } }); assert.ok(rest > 6, `after the two she left the crew alone for ${rest.toFixed(1)} s`);
});

test('she circles the lantern like a moth: in half a minute she has been in front of the ship and behind it', () => {
  const { st, m } = ground(); let front = 0, back = 0;
  run(st, 30, { each: () => { quiet(st); if (Math.abs(adiff(Math.atan2(m.y - st.ship.y, m.x - st.ship.x), st.ship.a)) < Math.PI / 2) front++; else back++; } });
  assert.ok(front > 300 && back > 300, `in front for ${front} steps and behind for ${back}`);
});

// what a burning shot, a barbed one or a burst leaves on a shadow: it is put back on her and on every sac at each step, as a wake she sits in would
const eatsAt = (st, m) => { for (const e of [m, ...sacs(st)]) { e.burn = 3; e.barb = 6; e.barbCt = 3; } };

test('fire and barbs reach no further than a shot does: under her wings they do nothing to her or to a sac, whole or with no sac left, not even while a swoop that landed has her staggered', () => {
  for (const gone of [[], JOBS]) {
    const { st, m } = ground(); for (const job of gone) burst(st, m, job); st.ship.inv = 0; const all = [m, ...sacs(st)], was = all.map(e => e.hp), low = was.slice(); let hurts = 0;
    run(st, 16, { each: events => { quiet(st); m.mawOpen = Math.min(m.mawOpen, .5); if (!(m.stun > 0)) eatsAt(st, m);   // (staggered, nothing new is laid on her: what was on her is what is asked about)
      hurts += events.filter(e => e.e === 'hurt').length; assert.equal(wingsOpen(m), false); all.forEach((e, k) => { low[k] = Math.min(low[k], e.hp); }); } });
    assert.ok(hurts > 0 || !gone.length, 'no swoop landed'); assert.deepEqual(low, was, `with ${3 - gone.length} sacs, something under her wings was eaten at`); assert.equal(st.bossDead, false);
  }
});

test('fire and barbs that are eating at the hollow while she basks burn one share of it out and no more: she cries, shuts, and is as she was left', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job); bask(st, m); let cries = 0, low = m.hp;
  run(st, 5, { each: events => { quiet(st); if (wingsOpen(m)) { eatsAt(st, m); damageEnemy(st, m, 2, m.x, m.y); } cries += events.filter(e => e.e === 'phase').length; low = Math.min(low, m.hp); } });
  assert.equal(cries, 1, `${cries} shares were burnt out in one go`); assert.equal(low, strength(0) * 2 / 3, 'what was eating at her when she cried went on eating'); assert.equal(m.hp, strength(0) * 2 / 3); assert.equal(st.bossDead, false);
  run(st, 4, { each: () => { quiet(st); m.mawOpen = Math.min(m.mawOpen, .5); eatsAt(st, m); } }); assert.equal(m.hp, strength(0) * 2 / 3, 'with her wings shut again it went on eating at her');
});

test('with no sac left only the hollow in her can be hurt, and only while her wings are open', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job);
  assert.equal(sacs(st).length, 0); assert.equal(m.hp, strength(0));
  damageEnemy(st, m, 3, m.x, m.y); assert.equal(m.hp, strength(0), 'she was hurt with her wings shut');
  m.burn = 3; run(st, 2); assert.equal(m.hp, strength(0), 'what was burning her went on eating at her under her wings');
  bask(st, m); damageEnemy(st, m, 3, m.x, m.y); assert.equal(m.hp, strength(0) - 3);
});

test('the hollow is burnt out in three goes: one opening takes a third of it and no more, however hard the light, and then she cries out and shuts her wings', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job); const third = strength(0) / 3;
  bask(st, m); damageEnemy(st, m, 500, m.x, m.y); assert.ok(Math.abs(m.hp - 2 * third) < .01, `one opening left her ${m.hp} of ${strength(0)}`);
  const heard = run(st, .1, { each: () => { quiet(st); } }); assert.equal(wingsOpen(m), false, 'her wings stayed open with a third of the hollow gone'); assert.ok(m.roar > 0, 'she did not cry out');
  assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [5]); assert.equal(st.bossDead, false);
  damageEnemy(st, m, 500, m.x, m.y); assert.ok(Math.abs(m.hp - 2 * third) < .01, 'she was hurt with her wings shut');
  run(st, 1.3, { each: () => { quiet(st); } }); bask(st, m); damageEnemy(st, m, 500, m.x, m.y); assert.ok(Math.abs(m.hp - third) < .01, `two openings left her ${m.hp}`);
  assert.deepEqual(run(st, .1, { each: () => { quiet(st); } }).filter(e => e.e === 'phase').map(e => e.p), [6]);
  run(st, 1.3, { each: () => { quiet(st); } }); bask(st, m); damageEnemy(st, m, 500, m.x, m.y); run(st, .1); assert.equal(st.bossDead, true, 'the third opening did not wake her');
});

test('a swoop met on the shield at the last does not end it: the light, at its hardest for as long as she reels, takes one third of the hollow', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job); let n = 0, met = false;
  st.crew[0].station = STATION.SHIELD;
  run(st, 40, { each: events => { quiet(st); st.ship.shieldA = Math.atan2(m.y - st.ship.y, m.x - st.ship.x); if (names(events).includes('expose')) met = true;
    if (!met && n % 10 === 0 && !wingsOpen(m)) damageEnemy(st, m, 1, m.x, m.y);   // a light is on her as she comes
    if (met && n % 10 === 0) damageEnemy(st, m, 1, m.x, m.y); n++; return !(met && !wingsOpen(m) && m.stun <= 0); } });
  assert.equal(met, true, 'no swoop ended on the shield'); assert.equal(st.bossDead, false, 'one block ended the fight');
  assert.ok(Math.abs(m.hp - strength(0) * 2 / 3) < .01, `she was left ${m.hp} of ${strength(0)}`);
});

test('the fight gets harder as it goes: with fewer sacs she circles faster, and with none she swoops again and again at a crew that meets her', () => {
  const rears = (st, seconds) => names(run(st, seconds, { each: () => { quiet(st); turnsShield(st, m); } })).filter(e => e === 'rear').length;
  const { st, m } = ground(); burst(st, m, 'spit'); const two = rears(st, 30);
  burst(st, m, 'wisps'); burst(st, m, 'hunters'); const none = rears(st, 30);
  assert.ok(two >= 1 && none >= 4 && none >= two + 2, `${two} swoops in half a minute with two sacs, ${none} with none`);
});

test('when the last of the Dark is burnt out of her she wakes: every shadow about bursts, the lantern is full, and the nest opens', () => {
  const { st, m } = ground(); for (const job of JOBS) burst(st, m, job);
  for (let k = 0; k < 2; k++) { bask(st, m); damageEnemy(st, m, 500, m.x, m.y); run(st, 1.4, { each: () => { quiet(st); } }); }   // two shares of the hollow are burnt out already
  spawnEnemy(st, 'wisp', m.x + 200, m.y); spawnEnemy(st, 'hunter', m.x - 200, m.y); st.blobs.push({ id: st.nextId++, x: m.x, y: m.y - 300, vx: 0, vy: 0, life: 9 });
  bask(st, m); damageEnemy(st, m, D.hp, m.x, m.y); st.ship.inv = 0; st.ship.light = 2; const heard = run(st, .2, { drift: true });
  assert.ok(names(heard).includes('bossdead')); assert.equal(st.bossDead, true); assert.equal(st.arenaClosed, false);
  assert.equal(st.enemies.length, 0); assert.equal(st.blobs.length, 0); assert.equal(st.ship.light, LIGHT_MAX);
  assert.ok(st.woken && Math.hypot(st.woken.x - m.x, st.woken.y - m.y) < 1, 'no moth is left where she fell'); assert.equal(st.nestOpen, true);
});

test('a ship that goes dark in her ring finds her whole again, asleep under the nest, and the ring open', () => {
  const { st, m } = ground(); burst(st, m, 'spit'); st.ship.inv = 0; st.ship.light = 0; run(st, .1, { drift: true });
  const again = st.enemies.find(e => e.type === 'boss');
  assert.equal(st.arenaClosed, false); assert.equal(again.lurk, true); assert.equal(again.hp, D.hp); assert.deepEqual(sacs(st).map(e => e.job), JOBS); assert.ok(!again.mawOpen);
});

test('a second phone sees what the first sees: her warmth, her sacs bare, and the moth that wakes', () => {
  const { st, m } = ground(); shine(st, m, 1.5);
  const seen = () => { const s = JSON.parse(JSON.stringify(snapshot(st, null, 0))), remote = { lv: st.lv, snaps: [{ s, at: 0, t: 0 }] }; return [guestView(remote, 0), hostView(st)]; };
  let [guest, host] = seen(); const g = guest.enemies.find(e => e.type === 'boss'), h = host.enemies.find(e => e.type === 'boss');
  assert.ok(g.mawOpen > 0 && Math.abs(g.mawOpen - h.mawOpen) < .06); assert.deepEqual(guest.enemies.filter(e => e.type === 'sac').map(e => e.job), JOBS);
  bask(st, m); [guest] = seen();
  assert.ok(guest.enemies.filter(e => e.type === 'sac').every(e => e.mode === 'bare')); assert.equal(guest.enemies.find(e => e.type === 'boss').mode, 'bask');
  m.hp = 0; run(st, .1); [guest, host] = seen();
  assert.ok(guest.woken && host.woken); assert.deepEqual([guest.woken.x, guest.woken.y, guest.woken.at], [host.woken.x, host.woken.y, host.woken.at].map(v => Math.round(v * 10) / 10));
});

test('a copilot at a light keeps it on her while her wings are shut, and on her when they open', () => {
  const { st, m } = ground(); st.crew[1] = { station: STATION.FRONT_LIGHT, travel: 0 }; copilot.reset(); copilot.think = 1e6;
  st.ship.a = Math.atan2(m.y - st.ship.y, m.x - st.ship.x);
  const aims = () => { let push; for (let i = 0; i < 30; i++) push = copilot.update(st, DT); return Math.abs(adiff(Math.atan2(push.y, push.x), Math.atan2(m.y - st.ship.y, m.x - st.ship.x))); };
  assert.ok(aims() < .4, 'it does not aim at her shut'); m.mode = 'bask'; assert.ok(aims() < .4, 'it does not aim at her open');
});

test('a copilot beside a player who stays at the helm goes to the shield when she rears, and turns it to her: her swoops are met', () => {
  const was = Math.random; Math.random = dice(7);
  try {
    const { st, m } = ground(); burst(st, m, 'spit'); st.ship.inv = 0; st.crew[1] = { station: STATION.FRONT_LIGHT, travel: 0 }; copilot.reset(); copilot.aim = 0;
    const at = { x: st.ship.x, y: st.ship.y, vx: 0, vy: 0 }; let rears = 0, met = 0, landed = 0, wasMode = m.mode;
    for (let t = 0; t < 90 && !st.bossDead; t += DT) {
      step(st, [still, copilot.update(st, DT)], DT); Object.assign(st.ship, at); st.ship.light = LIGHT_MAX; st.scene.length = 0; quiet(st);
      const heard = names(st.events); st.events.length = 0; if (heard.includes('rear')) rears++; if (heard.includes('expose')) met++; if (wasMode === 'charge' && m.mode === '' && heard.includes('hurt')) landed++; wasMode = m.mode;
    }
    assert.ok(rears >= 3 && met >= 3 && landed <= 1, `she reared ${rears} times: ${met} swoops were met on the shield, ${landed} landed`);
  } finally { Math.random = was; }
});

test('a player who only flies back into the ring, and a copilot at whatever it picks, wake her in a few minutes', () => {
  const was = Math.random; Math.random = dice(7);
  try {
    const { st } = ground(); st.ship.inv = 0; st.crew[1] = { station: STATION.FRONT_LIGHT, travel: 0 }; copilot.reset(); copilot.aim = 0;   // where it was last aiming is not reset, and the fight turns on it
    // thrown out of the ring by the dark, the helm flies back to the middle of it; in the ring it does nothing at all
    const helm = () => { if (st.arenaClosed) return still; const x = st.arena.x - st.ship.x, y = st.arena.y + 300 - st.ship.y, d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d, h: 0, d: 0 }; };
    let t = 0; for (; t < 300 && !st.bossDead; t += DT) { step(st, [helm(), copilot.update(st, DT)], DT); st.scene.length = 0; st.events.length = 0; }
    assert.equal(st.bossDead, true, `she was not woken in ${Math.round(t)} s`); assert.ok(st.stats.dark <= 3, `${st.stats.dark} trips to the dark`);
  } finally { Math.random = was; }
});

test('nobody on the radio tells the crew how to fight her', () => {
  const said = Object.values(shallows.lines).map(l => l[1]).join(' ');
  assert.doesNotMatch(said, /\b(shoot|shield|block|aim|hit|dodge|back light|front light|weak)\b/i);
  assert.doesNotMatch(Object.values(D.ph).join(' '), /\b(shoot|shield|block|aim|hit|dodge|burn)\b/i);
});
