/* The Siren Mother: three trumpets that sing in turn, a maw that only a fallen trumpet opens, stumps that open it at the last, an eye that turns, and how she goes under. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { lightOf, upTo } from '../../ship/content/gems.js';
import { FIREFLY, HOLD_MAX, STATION } from '../../ship/content/tuning.js';
import { damageEnemy, riseBoss } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { flyBullets } from '../../ship/rules/shots.js';
import { los } from '../../ship/rules/sea.js';
import { eyeTurn, eyeTurns } from '../../ship/rules/siren-mother.js';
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

test('the trumpets sing one at a time, each after a swell the crew can see, and the first to sing is the one that pulls', () => {
  const { st } = nest(); const sang = [], swelled = new Map(); let most = 0;
  for (let i = 0; i < 24 * 60; i++) {
    step(st, [still], DT); Object.assign(st.ship, { vx: 0, vy: 0 }); st.events.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0;
    const singing = trumpets(st).filter(t => t.mode === 'sing'); most = Math.max(most, singing.length);
    for (const t of trumpets(st)) {
      if (t.mode === 'swell') { swelled.set(t.job, (swelled.get(t.job) || 0) + DT); assert.ok(t.tele > 0 && t.tele <= 1); }
      if (t.mode === 'sing' && sang.at(-1) !== t.job) { sang.push(t.job); assert.ok(swelled.get(t.job) >= 1, `${t.job} sang after ${(swelled.get(t.job) || 0).toFixed(2)}s of warning`); swelled.set(t.job, 0); }
    }
  }
  assert.equal(most, 1); assert.deepEqual(sang.slice(0, 4), ['pull', 'seed', 'spit', 'pull']);
});

test('a trumpet is tough until it sings', () => {
  const { st } = nest(), t = trumpet(st, 'spit');
  damageEnemy(st, t, 4); const shut = ETYPES.trumpet.hp - t.hp; t.hp = ETYPES.trumpet.hp; t.mode = 'sing'; t.modeT = 2; damageEnemy(st, t, 4);
  assert.equal(ETYPES.trumpet.hp - t.hp, 4); assert.ok(shut > 0 && shut <= 1, `shut, four took ${shut}`);
});

test('one trumpet drags the ship to her, one lays mines in the ship’s way, one spits at it', () => {
  const pull = nest(), was = pull.st.ship.y - pull.mother.y; Object.assign(trumpet(pull.st, 'pull'), { mode: 'sing', modeT: 3 }); run(pull.st, 2);
  assert.ok(pull.st.ship.y - pull.mother.y < was - 100, 'the ship was not dragged in'); assert.equal(mines(pull.st).length, 0); assert.equal(pull.st.blobs.length, 0);
  const seed = nest(); seed.st.ship.vx = 200; Object.assign(trumpet(seed.st, 'seed'), { mode: 'sing', modeT: 3 }); run(seed.st, .5);
  assert.ok(mines(seed.st).length >= 1); for (const m of mines(seed.st)) assert.ok(m.x > seed.st.ship.x + 40 && Math.hypot(m.x - seed.st.ship.x, m.y - seed.st.ship.y) < 400, 'a mine is not ahead of the ship');
  const spit = nest(); Object.assign(trumpet(spit.st, 'spit'), { mode: 'sing', modeT: 3 }); run(spit.st, .5, { hold: true });
  const b = spit.st.blobs[0], t = trumpet(spit.st, 'spit'); assert.ok(b, 'nothing was spat');
  assert.ok(b.vx * (spit.st.ship.x - t.x) + b.vy * (spit.st.ship.y - t.y) > 0, 'it was not spat at the ship');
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

test('with one trumpet left the eye stirs: a ship nobody steers drifts round her, slower than it will when the last voice is gone', () => {
  const { st, mother } = nest(); run(st, 1.5); assert.equal(eyeTurn(st.enemies), 0);
  fell(st, trumpet(st, 'pull')); run(st, 7, { hold: true }); assert.equal(eyeTurn(st.enemies), 0, 'it stirs with two voices left');
  fell(st, trumpet(st, 'seed')); run(st, 7, { hold: true }); const stir = eyeTurn(st.enemies); assert.ok(stir > 0 && stir < 1, `with one voice left it turns ${stir}`); assert.equal(eyeTurns(st.enemies), true);
  const drifted = seconds => { const was = round(st, mother); for (let i = 0; i < seconds * 60; i++) { step(st, [still], DT); st.events.length = 0; st.blobs.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.ship.vx = st.ship.vy = 0; } let d = round(st, mother) - was; if (d < -Math.PI) d += 2 * Math.PI; return d / seconds; };
  trumpet(st, 'spit').mode = ''; mother.songT = 99; const slow = drifted(2); assert.ok(slow > .03, `it drifts ${slow.toFixed(3)} a second`);
  fell(st, trumpet(st, 'spit')); run(st, 5, { hold: true }); assert.equal(eyeTurn(st.enemies), 1); const fast = drifted(1.5); assert.ok(fast > slow * 1.8, `${fast.toFixed(3)} a second with none, ${slow.toFixed(3)} with one`);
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

test('with no trumpet left her maw stays shut however long the crew waits, and she seeds the water the eye carries the ship through', () => {
  const { st, mother } = voiceless(); let laid = 0; const modes = new Set();
  for (let i = 0; i < 30 * 60; i++) { step(st, [still], DT); modes.add(mother.mode); laid += mines(st).length; for (const m of mines(st)) assert.ok(Math.hypot(m.x - st.ship.x, m.y - st.ship.y) > 150, 'a mine was laid on top of the ship'); st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 420, vx: 0, vy: 0 }); st.events.length = 0; }
  assert.deepEqual([...modes], ['closed']); assert.ok(laid > 4, `she laid ${laid} mines in half a minute`); assert.equal(mother.hp, D.hp * D.floor);
  damageEnemy(st, mother, 50, mother.x, mother.y); assert.equal(mother.hp, D.hp * D.floor, 'her shut maw was hurt');
});

test('the stumps hum once her last voice is gone, and shots light one as they light a beacon', () => {
  const { st } = voiceless(); run(st, .2, { hold: true }); assert.deepEqual(stumps(st).map(e => e.mode), ['sing', 'sing', 'sing']);
  const s = stump(st, 'pull'); damageEnemy(st, s, 1, s.x, s.y); assert.ok(s.hp < ETYPES.stump.hp, 'a shot did nothing to a stump that hums');
  const heard = []; for (let i = 0; i < 40 && s.mode !== 'lit'; i++) { damageEnemy(st, s, 1, s.x, s.y); heard.push(...run(st, .05, { hold: true })); }
  assert.equal(s.mode, 'lit'); assert.ok(heard.some(e => e.e === 'lit' && e.job === 'pull')); assert.equal(stumps(st).length, 3);
  run(st, 12, { hold: true }); assert.equal(s.mode, 'lit', 'it went dark by itself');
});

test('lighting all three stumps is what opens her maw: she draws breath where the crew can see it, then screams, pulls and spits, and can be hurt', () => {
  const { st, mother } = voiceless(); run(st, .2, { hold: true });
  light(st, stump(st, 'pull')); light(st, stump(st, 'seed')); run(st, 3, { hold: true }); assert.equal(mother.mode, 'closed', 'two were enough');
  const heard = light(st, stump(st, 'spit')).map(e => e.e); st.enemies = st.enemies.filter(e => e.type !== 'mine'); st.blobs.length = 0;
  let breath = 0, spat = 0, pulled = false, open = 0;
  for (let i = 0; i < 12 * 60; i++) {
    const was = mother.mode; step(st, [still], DT); heard.push(...st.events.map(e => e.e)); st.events.length = 0;
    if (mother.mode === 'closed' && was === 'closed' && !open) { breath += DT; assert.ok(mother.tele > 0 && mother.tele <= 1, 'she gave no sign of her breath'); assert.equal(st.blobs.length, 0); }
    if (mother.mode === 'open') { open += DT; spat += st.blobs.length; if (st.ship.vy < -5) pulled = true; }
    if (open && mother.mode === 'closed') break;
    st.blobs.length = 0; st.enemies = st.enemies.filter(e => e.type !== 'mine'); Object.assign(st.ship, { x: mother.x, y: mother.y + 420, vx: 0, vy: 0 });
  }
  assert.ok(breath >= 1 && breath < 1.6, `she drew breath for ${breath.toFixed(2)}s`); assert.ok(heard.includes('gasp') && heard.includes('bossmaw'));
  assert.ok(open > 4 && open < 7, `her maw was open for ${open.toFixed(1)}s`); assert.ok(spat > 2 && pulled, `spat ${spat}, pulled ${pulled}`);
  assert.equal(mother.mode, 'closed'); run(st, .2, { hold: true }); assert.deepEqual(stumps(st).map(e => e.mode), ['sing', 'sing', 'sing'], 'the stumps did not go dark when she shut');
  for (const job of JOBS) light(st, stump(st, job)); run(st, 1.6, { hold: true }); assert.equal(mother.mode, 'open');
  const had = mother.hp; damageEnemy(st, mother, 5, mother.x, mother.y); assert.equal(mother.hp, had - 5);
});

test('when her strength is gone she goes under slowly: her mines burst, her stumps wither, the eye comes to rest, and only then does the Dark come', () => {
  const { st, mother } = voiceless(); run(st, 8); assert.ok(mines(st).length > 0, 'she laid no mines to burst');
  for (const job of JOBS) light(st, stump(st, job)); run(st, 1.6, { hold: true }); st.blobs.push({ id: st.nextId++, x: mother.x + 300, y: mother.y, vx: 0, vy: 0, life: 9 });
  damageEnemy(st, mother, 500, mother.x, mother.y); const heard = run(st, .1);
  assert.equal(st.bossDead, false, 'she was gone at once'); assert.equal(st.phase, 'play'); assert.ok(heard.some(e => e.e === 'motherfall')); assert.equal(st.blobs.length, 0);
  damageEnemy(st, mother, 500, mother.x, mother.y); mother.hp = 0; const more = run(st, 1.6); assert.equal(st.bossDead, false, 'a second blow hurried her');
  assert.equal(mines(st).length, 0); assert.equal(stumps(st).length, 0); assert.ok(more.filter(e => e.e === 'pop').length >= 4, 'nothing burst');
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

test('a pillar breaks her song: the trumpet that pulls does not drag a ship she cannot see, and the turning eye does not carry it', () => {
  const carried = (dx, dy) => { const { st, mother } = voiceless(); run(st, 5, { hold: true }); st.enemies = st.enemies.filter(e => e.type !== 'mine'); Object.assign(st.ship, { x: mother.x + dx * 96, y: mother.y + dy * 96, vx: 0, vy: 0 }); const { x, y } = st.ship; step(st, [still], DT); return Math.hypot(st.ship.x - x, st.ship.y - y) / DT; };
  assert.ok(carried(3, 3.5) > 100, 'in the open it is not carried'); assert.ok(carried(6, 2.1) < 5, `behind a pillar it is carried at ${carried(6, 2.1).toFixed(0)}`);
  const pulled = (dx, dy) => { const { st, mother } = nest(); run(st, 1.5); trumpet(st, 'pull').mode = 'sing'; trumpet(st, 'pull').modeT = 3; Object.assign(st.ship, { x: mother.x + dx * 96, y: mother.y + dy * 96, vx: 0, vy: 0 }); step(st, [still], DT); return Math.hypot(st.ship.vx, st.ship.vy); };
  assert.ok(pulled(3, 3.5) > 5, 'in the open it is not dragged'); assert.ok(pulled(6, 2.1) < .01, `behind a pillar it is dragged at ${pulled(6, 2.1).toFixed(1)}`);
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

// the copilot, alone at the front light of a ship that points at her, a second from now: where it is aiming
function copilotAims(st, mother) {
  st.ship.a = Math.atan2(mother.y - st.ship.y, mother.x - st.ship.x); st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); copilot.think = 1e6;
  let aim = null; for (let i = 0; i < 60; i++) aim = copilot.update(st, DT);
  return aim;
}
const towards = (st, aim, e) => { const d = Math.hypot(e.x - st.ship.x, e.y - st.ship.y); return (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / d > .98; };

test('a copilot at a light shoots the trumpet that sings, then her when she reels, and never her shut maw', () => {
  const { st, mother } = nest(); run(st, 1.5); Object.assign(st.ship, { x: mother.x + 150, y: mother.y + 250 });
  Object.assign(trumpet(st, 'spit'), { mode: 'sing', modeT: 9 }); assert.ok(towards(st, copilotAims(st, mother), trumpet(st, 'spit')), 'not at the one that sings');
  trumpet(st, 'spit').mode = ''; const aim = copilotAims(st, mother); assert.ok(trumpets(st).some(t => towards(st, aim, t)) && !towards(st, aim, mother), 'at her shut maw');
  mother.mode = 'open'; mother.reel = 5; assert.ok(towards(st, copilotAims(st, mother), mother), 'not at her open maw');
});

test('a copilot at the helm waits for her well clear of her trumpets', () => {
  const { st, mother } = nest({ closed: false }); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
  const goal = copilot.objective(st); for (const t of trumpets(st)) assert.ok(Math.hypot(goal.x - t.x, goal.y - t.y) > 150, `it waits ${Math.hypot(goal.x - t.x, goal.y - t.y).toFixed(0)} from a trumpet`);
  assert.ok(Math.hypot(goal.x - mother.x, goal.y - mother.y) < 500);
});

test('a copilot at the helm takes the ship to where what can be shot now can be shot from, and keeps out of her mouth', () => {
  const { st, mother } = nest(); run(st, 1.5); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
  const goalFor = what => { const goal = copilot.objective(st), d = Math.hypot(goal.x - what.x, goal.y - what.y); assert.ok(d < 380, `it stands ${d.toFixed(0)} from what is to be shot`); assert.ok(los(st, goal.x, goal.y, what.x, what.y), 'rock is in its way'); assert.ok(Math.hypot(goal.x - mother.x, goal.y - mother.y) >= 250, 'it stands in her mouth'); };
  for (const job of JOBS) { trumpets(st).forEach(t => { t.mode = t.job === job ? 'swell' : ''; }); goalFor(trumpet(st, job)); }
  for (const job of JOBS) fell(st, trumpet(st, job)); goalFor(mother);
  mother.reel = 0; run(st, .3, { hold: true }); assert.equal(mother.mode, 'closed'); const goal = copilot.objective(st);
  assert.ok(stumps(st).some(s => Math.hypot(goal.x - s.x, goal.y - s.y) < 380 && los(st, goal.x, goal.y, s.x, s.y)), 'it stands by no stump');
});

test('a copilot at the helm of a ship with short lights stands where those lights reach: Stone throws a third as far as a bare lantern', () => {
  for (const n of [1, 3]) {
    const { st, mother } = nest(); run(st, 1.5); st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.gemTaken.fill(true); st.beacon.fill(1); copilot.reset();
    st.gems = kitGems([[], Array(n).fill('metal'), Array(n).fill('metal'), []]);
    const { speed, life } = lightOf('metal'), reach = speed * upTo(life, n);
    // from the middle of the ship to the edge of what is shot, with room for the light that sits at the far end of the deck
    const inReach = what => { const goal = copilot.objective(st), d = Math.hypot(goal.x - what.x, goal.y - what.y) - what.r; assert.ok(d < reach - 25, `with ${n} Stone it stands ${d.toFixed(0)} from the edge of a ${what.type}, and its lights throw ${reach.toFixed(0)}`); assert.ok(d > 60, `it stands ${d.toFixed(0)} from the edge of a ${what.type}`); assert.ok(los(st, goal.x, goal.y, what.x, what.y), 'rock is in its way'); };
    for (const job of JOBS) { trumpets(st).forEach(t => { t.mode = t.job === job ? 'swell' : ''; }); inReach(trumpet(st, job)); }
    for (const job of JOBS) fell(st, trumpet(st, job)); inReach(mother);
    mother.reel = 0; run(st, .3, { hold: true }); assert.equal(mother.mode, 'closed'); const goal = copilot.objective(st), near = stumps(st).sort((p, q) => Math.hypot(goal.x - p.x, goal.y - p.y) - Math.hypot(goal.x - q.x, goal.y - q.y))[0];
    inReach(near);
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
