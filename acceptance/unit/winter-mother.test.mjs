/* The Winter Mother: rimed all over, with three cold lamps. Each great pillar the crew thaws in her hall softens one lamp; a lamp shot off
   takes its move with it and leaves her reeling. With none left she makes the last pillar of herself, and is thawed like any other. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GREAT, LAST, PILLAR } from '../../ship/content/pillars.js';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { SCRIPT } from '../../ship/content/script.js';
import { seaDef } from '../../ship/content/journey.js';
import { FIREFLY, LIGHT_MAX, SHIP_MAX, SHIP_R, STATION } from '../../ship/content/tuning.js';
import { FLURRIES, LAMP_AT, RIME, WIND, WINTER, ringPlaces } from '../../ship/content/winter.js';
import { damageEnemy, floorOf, riseBoss } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { solidAt } from '../../ship/rules/sea.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { holdAgainst } from '../../ship/rules/winter-mother.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, dice, still } from './sea.mjs';

const D = BOSS_DEF.winter, JOBS = ['call', 'shard', 'snow'], SHARE = D.hp * (1 - D.floor) / 3;
const lamps = st => st.enemies.filter(e => e.type === 'coldlamp'), lamp = (st, job) => lamps(st).find(e => e.job === job);
const greats = st => st.pillars.filter(p => p.great === 1), great = (st, job) => greats(st).find(p => p.job === job), herPillar = st => st.pillars.find(p => p.great === 2);
const of = (st, kind) => st.enemies.filter(e => e.type === kind);
// the Mere with every firefly aboard and nothing in the water but her: the ship below her, inside the ring or still outside it
function hall({ closed = true, below = 430 } = {}) {
  const st = newState('frozen-mere'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); Object.assign(st.said, { first: 1, half: 1, all: 1 }); st.bossSpawned = true;
  const mother = riseBoss(st); Object.assign(st.ship, { x: mother.x, y: mother.y + (closed ? below : 1000), vx: 0, vy: 0 });
  run(st, .1); assert.equal(st.arenaClosed, closed);
  return { st, mother };
}
// the sea runs on with nobody at a station. `each` is called before every step; `hold` keeps the ship where it is. Gives every event heard
function run(st, seconds, { each, hold } = {}) {
  const heard = [], at = hold && { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) { if (each) each(st); step(st, [still, still], DT); if (at) Object.assign(st.ship, at, { vx: 0, vy: 0 }); heard.push(...st.events); st.events.length = 0; }
  return heard;
}
const until = (st, when, most = 40, each) => { for (let i = 0; i < most * 60 && !when(); i++) { if (each) each(st); step(st, [still, still], DT); st.events.length = 0; } return when(); };
const shootAt = (st, p, n = 1) => { for (let i = 0; i < n; i++) st.bullets.push({ id: st.nextId++, x: p.x, y: p.y, vx: 0, vy: 0, life: 1, a: 0, k: '', dmg: 1 }); };
// she does nothing of her own for a while, so one thing can be looked at
const quiet = mother => { mother.beat = 1e6; };
// the crew thaws the great pillar of that job: woken, and the ship held beside it to the end. Gives what was heard as it went
function thawGreat(st, job) { const p = great(st, job); if (p.free) return []; shootAt(st, p, PILLAR.wake); run(st, .05); assert.equal(p.lit, true); p.heat = .999; return run(st, .1, { each: () => Object.assign(st.ship, { x: p.x, y: p.y + 100, vx: 0, vy: 0 }) }); }
// the soft lamp shot off, and none of its share taken: she is left reeling
function shootOffOnly(st, job) { thawGreat(st, job); lamp(st, job).hp = 0; return run(st, .05); }
// and shoots off the lamp that went soft, takes all that lamp was worth, and waits until she is up again and has roared
function shootOff(st, mother, job) { thawGreat(st, job); const heard = []; lamp(st, job).hp = 0; heard.push(...run(st, .05)); damageEnemy(st, mother, 999); heard.push(...run(st, .05)); until(st, () => !(mother.roar > 0), 3); return heard; }

test('she rises wearing three cold lamps, with three great pillars round her hall, and nothing wakes or hurts any of it until the ring closes', () => {
  const { st, mother } = hall({ closed: false });
  assert.deepEqual(lamps(st).map(e => e.job), JOBS); assert.deepEqual(greats(st).map(p => p.job), JOBS);
  for (const l of lamps(st)) assert.ok(Math.abs(Math.hypot(l.x - mother.x, l.y - mother.y) - LAMP_AT) < 2, 'a lamp hangs at her side');
  greats(st).forEach((p, k) => { assert.deepEqual([p.x, p.y], [st.lv.limbs[k].x, st.lv.limbs[k].y]); assert.ok(Math.hypot(p.x - st.arena.x, p.y - st.arena.y) + p.warmth < st.arena.r - 30, 'its warmth is inside the ring'); });
  damageEnemy(st, mother, 50); assert.equal(mother.hp, D.hp); shootAt(st, great(st, 'call'), 9); run(st, 3);
  assert.equal(great(st, 'call').lit, false, 'a great pillar sleeps while she does'); assert.equal(st.marks.length, 0); assert.equal(mother.lurk, true);
});

test('rimed, she cannot be hurt anywhere: shots ring off her and off her cold lamps', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5);
  damageEnemy(st, mother, 50, mother.x, mother.y); assert.equal(mother.hp, D.hp); assert.ok(st.events.some(e => e.e === 'clank')); st.events.length = 0;
  for (const l of lamps(st)) { damageEnemy(st, l, 50, l.x, l.y); assert.equal(l.hp, ETYPES.coldlamp.hp); } assert.equal(st.events.filter(e => e.e === 'clank').length, 3);
  assert.equal(floorOf(st, mother), D.hp);
});

test('a great pillar thawed by holding ground beside it sends its light to one of her lamps, and that lamp goes soft: the one place she can be hurt', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5);
  const p = great(st, 'shard'); shootAt(st, p, PILLAR.wake); run(st, .05); assert.equal(p.lit, true); assert.equal(p.thaw, GREAT.thaw);
  run(st, 2, { each: () => Object.assign(st.ship, { x: p.x + 500, y: p.y }) }); assert.ok(p.heat < .01, 'it does not thaw from across the hall');
  const heard = run(st, GREAT.thaw + .5, { each: () => Object.assign(st.ship, { x: p.x, y: p.y + 100, vx: 0, vy: 0 }) });
  assert.equal(p.free, true); assert.ok(heard.some(e => e.e === 'lampsoft' && e.job === 'shard')); assert.equal(lamp(st, 'shard').mode, 'soft');
  damageEnemy(st, lamp(st, 'call'), 5); assert.equal(lamp(st, 'call').hp, ETYPES.coldlamp.hp); damageEnemy(st, mother, 50); assert.equal(mother.hp, D.hp, 'she is rimed yet');
  damageEnemy(st, lamp(st, 'shard'), 2); assert.equal(lamp(st, 'shard').hp, ETYPES.coldlamp.hp - 2);
  run(st, 20, { hold: true }); assert.equal(lamp(st, 'shard').mode, 'soft', 'and it stays soft until it is shot off');
});

test('a soft lamp shot off leaves her reeling: she stands open, and a quarter of her strength can be taken and no more', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); thawGreat(st, 'call');
  lamp(st, 'call').hp = 0; const heard = run(st, .1);
  assert.equal(lamps(st).length, 2); assert.equal(mother.mode, 'reel');
  for (const seen of [hostView(st), guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0)]) assert.equal(seen.enemies.find(e => e.type === 'boss').mode, 'reel', 'both phones are told she reels, which is when she is drawn with the rime off her');
  assert.ok(heard.some(e => e.e === 'phase' && e.p === 2)); assert.ok(heard.some(e => e.e === 'lampoff' && e.job === 'call')); assert.equal(st.marks.length, 0);
  const at = [mother.x, mother.y]; run(st, 1); assert.deepEqual([mother.x, mother.y], at, 'she does not move while she reels');
  damageEnemy(st, mother, 10); assert.equal(mother.hp, D.hp - 10);
  damageEnemy(st, mother, 999); assert.ok(Math.abs(mother.hp - (D.hp - SHARE)) < .01, `she is at ${mother.hp}`);
  run(st, .1); assert.notEqual(mother.mode, 'reel', 'with the share taken she is up again'); assert.ok(mother.roar > 0);
  damageEnemy(st, mother, 50); assert.ok(Math.abs(mother.hp - (D.hp - SHARE)) < .01);
});

test('a reel not made use of ends by itself and the rime closes over her: shots ring off her again, and what was not taken of that lamp\'s share is there to take when she next reels', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); thawGreat(st, 'snow'); lamp(st, 'snow').hp = 0; run(st, .1); damageEnemy(st, mother, 5);
  run(st, WINTER.reel + 1.5, { hold: true, each: () => quiet(mother) }); assert.notEqual(mother.mode, 'reel'); assert.equal(hostView(st).enemies.find(e => e.type === 'boss').mode || '', '', 'she is drawn rimed');
  st.events.length = 0; damageEnemy(st, mother, 4, mother.x, mother.y); assert.equal(mother.hp, D.hp - 5, 'and rimed she is'); assert.ok(st.events.some(e => e.e === 'clank')); assert.equal(floorOf(st, mother), D.hp - 5);
  thawGreat(st, 'call'); lamp(st, 'call').hp = 0; run(st, .1); assert.equal(mother.mode, 'reel'); damageEnemy(st, mother, 999); assert.ok(Math.abs(mother.hp - (D.hp - 2 * SHARE)) < .01, `both shares are gone: she is at ${mother.hp}`);
});

test('reeling, and going to the middle of her hall at the last, she has no bite: a ship that touches her is pushed off and keeps its light', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); shootOffOnly(st, 'call'); assert.equal(mother.mode, 'reel');
  st.ship.inv = 0; const light = st.ship.light; run(st, 1, { each: () => { st.ship.inv = 0; Object.assign(st.ship, { x: mother.x, y: mother.y + 40, vx: 0, vy: 0 }); } });
  assert.equal(mother.mode, 'reel'); assert.equal(st.ship.light, light, 'touched while she reels'); assert.equal(st.stats.hurt, 0);
  // at the last: the ship in her way, its shield turned from her
  damageEnemy(st, mother, 999); for (const job of ['shard', 'snow']) shootOff(st, mother, job); assert.ok(until(st, () => mother.mode === 'home', 10), 'she goes home');
  let fastest = 0; const to = { x: st.arena.x, y: st.arena.y };
  assert.ok(until(st, () => !!herPillar(st), 14, () => { const d = Math.hypot(to.x - mother.x, to.y - mother.y) || 1; st.ship.inv = 0; st.ship.shieldA = Math.atan2(to.y - mother.y, to.x - mother.x); if (!mother.kept) Object.assign(st.ship, { x: mother.x + (to.x - mother.x) / d * 70, y: mother.y + (to.y - mother.y) / d * 70, vx: 0, vy: 0 }); fastest = Math.max(fastest, Math.hypot(mother.vx, mother.vy)); }), 'and makes the last pillar of herself even with a ship in her way');
  assert.equal(st.stats.hurt, 0, 'in her way as she goes home'); assert.ok(fastest < 200, `she goes at her own pace: ${Math.round(fastest)}`);
});

test('before she glides she lays a line on the ice from herself through the ship, and then goes down it without turning', () => {
  const { st, mother } = hall(); mother.beat = 0; mother.turn = 1;   // the glide is next
  assert.ok(until(st, () => mother.mode === 'mark', 3)); const [m] = st.marks, toShip = Math.atan2(st.ship.y - mother.y, st.ship.x - mother.x);
  assert.equal(m.k, 'line'); assert.ok(Math.abs(m.a - toShip) < .01); assert.ok(m.len > Math.hypot(st.ship.x - mother.x, st.ship.y - mother.y) + 100, 'the line runs on past the ship'); assert.equal(m.T, WINTER.mark); assert.ok(!(mother.tele > 0));
  const from = { x: mother.x, y: mother.y }; st.ship.x += 260;   // the helm steps off the line
  st.ship.inv = 0; const hurtBefore = st.stats.hurt; let moved = 0;
  until(st, () => mother.mode === 'glide', 3); assert.ok(Math.hypot(mother.x - from.x, mother.y - from.y) < 8, 'she stands while the line lies');
  until(st, () => mother.mode !== 'glide', 4, () => { moved = Math.max(moved, Math.hypot(mother.vx, mother.vy)); });
  const went = Math.atan2(mother.y - from.y, mother.x - from.x); assert.ok(Math.abs(went - m.a) < .05, 'she went where the line lay, not where the ship went'); assert.ok(moved > 450);
  assert.ok(Math.hypot(mother.x - from.x, mother.y - from.y) > 400); assert.equal(st.stats.hurt, hurtBefore, 'and a ship off the line is not touched'); assert.ok(Math.hypot(mother.x - st.arena.x, mother.y - st.arena.y) < st.arena.r, 'she stays in her hall');
});

test('a ship that stays on her line is run down, and a shield turned to her stops her dead', () => {
  const struck = shielded => {
    const { st, mother } = hall(); mother.beat = 0; mother.turn = 1; st.ship.shieldA = shielded ? -Math.PI / 2 : Math.PI / 2; st.ship.light = LIGHT_MAX;
    until(st, () => mother.mode === 'glide', 4); st.ship.inv = 0; run(st, 1.6, { hold: true });
    return { hurt: st.stats.hurt, st, mother };
  };
  assert.ok(struck(false).hurt >= 1); const blocked = struck(true); assert.equal(blocked.hurt, 0); assert.notEqual(blocked.mother.mode, 'glide'); assert.ok(blocked.mother.y < blocked.st.ship.y, 'she did not get past');
});

test('no two of her lamps\' moves warn alike, each warns for a second or more, and none with the ring every guardian shares', () => {
  const tell = turn => {
    const { st, mother } = hall(); mother.beat = 0; mother.turn = turn; until(st, () => mother.mode === 'mark' || mother.mode === 'call', 3);
    const kinds = [...new Set(st.marks.map(m => m.k))].join(), job = mother.mode === 'call' ? mother.doing : 'glide', t0 = st.time; let tele = 0;
    until(st, () => mother.mode !== 'mark' && mother.mode !== 'call', 4, () => { tele = Math.max(tele, mother.tele || 0, ...lamps(st).map(l => l.tele || 0)); });
    return { job, kinds, ring: tele > .5, lasts: st.time - t0 };
  };
  const tells = [0, 1, 2, 4].map(tell);
  assert.deepEqual(tells.map(t => t.job), ['call', 'glide', 'shard', 'snow']);
  assert.deepEqual(tells.map(t => t.kinds), ['rise', 'line', 'fan', 'snow'], 'what lies on the ice for each');
  for (const t of tells) assert.equal(t.ring, false, `the ${t.job} is not warned of by the ring that closes on every guardian`);
  for (const t of tells) assert.ok(t.lasts >= .95, `the ${t.job} warns for ${t.lasts.toFixed(2)} s`);
});

test('each lamp does one thing: skaters come up where its rings lay, shards fly at the ship in a fan, and flurries come up all round it', () => {
  const after = (turn, job, below) => { const { st, mother } = hall({ below }); mother.beat = 0; mother.turn = turn; until(st, () => mother.mode === 'call', 3); assert.equal(mother.doing, job); const marks = st.marks.map(m => ({ ...m })); until(st, () => mother.mode !== 'call', 4); return { st, mother, marks }; };
  const called = after(0, 'call'); assert.equal(of(called.st, 'skater').length, WINTER.skaters);
  for (const s of of(called.st, 'skater')) assert.ok(called.marks.some(m => Math.hypot(m.x - s.sx, m.y - s.sy) < 2), 'a skater came up where no ring lay');
  const thrown = after(2, 'shard'); assert.equal(thrown.st.blobs.length, WINTER.shards); assert.ok(thrown.st.blobs.some(b => b.vy > 200), 'the fan is thrown at the ship');
  const snowed = after(4, 'snow', 200), fl = of(snowed.st, 'flurry'), [ring] = snowed.marks; assert.equal(fl.length, FLURRIES);
  const round = fl.map(e => Math.atan2(e.sy - ring.y, e.sx - ring.x)).sort((a, b) => a - b); for (let i = 1; i < round.length; i++) assert.ok(round[i] - round[i - 1] < 1.2, 'they come from every side');
  assert.ok(Math.hypot(ring.x - snowed.st.ship.x, ring.y - snowed.st.ship.y) < 5);
});

test('a lamp shot off takes its move with it', () => {
  const { st, mother } = hall(); run(st, 1.5); shootOff(st, mother, 'shard');
  st.ship.inv = 1e6; const jobs = new Set(); let glides = 0, was = '';
  run(st, 30, { hold: true, each: () => { if (mother.mode === 'call') jobs.add(mother.doing); if (mother.mode === 'mark' && was !== 'mark') glides++; was = mother.mode; st.enemies = st.enemies.filter(e => e.type === 'boss' || e.of !== undefined); } });
  assert.deepEqual([...jobs].sort(), ['call', 'snow']); assert.equal(st.blobs.length, 0, 'no shards without the lamp that threw them'); assert.ok(glides >= 4);
  assert.equal(hostView(st).enemies.find(e => e.type === 'boss').job, 'shard', 'and both phones are told which lamp she has lost, for the wound it leaves on her');
});

test('with no lamp left she goes to the middle of her hall and makes the last pillar of herself: shots only wake it, and her strength goes as it thaws', () => {
  const { st, mother } = hall(); run(st, 1.5); for (const job of JOBS) shootOff(st, mother, job);
  assert.equal(lamps(st).length, 0); assert.ok(Math.abs(mother.hp - D.hp * D.floor) < .01);
  assert.ok(until(st, () => !!herPillar(st), 12), 'she freezes herself'); const p = herPillar(st);
  assert.ok(Math.hypot(mother.x - st.arena.x, mother.y - st.arena.y) < 40, 'in the middle'); assert.deepEqual([p.x, p.y], [mother.x, mother.y]); assert.equal(p.thaw, LAST.thaw);
  damageEnemy(st, mother, 50); assert.ok(Math.abs(mother.hp - D.hp * D.floor) < .01, 'shots do not hurt her now');
  const at = { x: p.x, y: p.y + 120 }, beside = () => { Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.enemies = st.enemies.filter(e => e.type === 'boss'); };
  run(st, 3, { each: beside }); assert.equal(p.lit, false, 'nor does she thaw until the ice is woken');
  shootAt(st, p, PILLAR.wake); run(st, .05); assert.equal(p.lit, true, 'a shot at her strikes the ice'); p.rimes = 9;   // (the rime that comes back to her has a test of its own)
  run(st, LAST.thaw / 2, { each: beside }); assert.ok(Math.abs(mother.hp / (D.hp * D.floor) - (1 - p.heat)) < .02, 'her strength is what is left of the ice'); assert.ok(p.heat > .4 && p.heat < .6);
  const half = mother.hp; run(st, 2, { each: () => { beside(); st.ship.x += 600; } }); assert.ok(mother.hp >= half, 'and stops going when the ship leaves her');
});

test('her brood comes for her from all sides while she thaws', () => {
  const { st, mother } = hall(); run(st, 1.5); for (const job of JOBS) shootOff(st, mother, job); until(st, () => !!herPillar(st), 12); const p = herPillar(st);
  shootAt(st, p, PILLAR.wake); const seen = new Map();
  const heard = run(st, 9, { each: () => { Object.assign(st.ship, { x: p.x, y: p.y + 120, vx: 0, vy: 0 }); p.heat = Math.min(p.heat, .3); for (const e of st.enemies) if (e.type !== 'boss') seen.set(e.id, e); } });
  assert.ok(heard.filter(e => e.e === 'siege').length >= 2); const came = [...seen.values()];
  assert.ok(came.length >= 6, `${came.length} came`); assert.ok(came.some(e => e.sx < p.x) && came.some(e => e.sx > p.x) && came.some(e => e.sy < p.y) && came.some(e => e.sy > p.y));
  for (const e of came) assert.ok(Math.hypot(e.sx - st.arena.x, e.sy - st.arena.y) < st.arena.r, 'they come up inside the ring');
});

test('thawed, she is not struck down but let go: spring comes, every shadow fades, the great ice is gone, and the Door opens', () => {
  const { st, mother } = hall(); run(st, 1.5); for (const job of JOBS) shootOff(st, mother, job); until(st, () => !!herPillar(st), 12); const p = herPillar(st);
  shootAt(st, p, PILLAR.wake); run(st, 2, { each: () => Object.assign(st.ship, { x: p.x, y: p.y + 120, vx: 0, vy: 0 }) }); assert.ok(st.enemies.length > 1);
  p.heat = .999; const heard = run(st, .2, { each: () => Object.assign(st.ship, { x: p.x, y: p.y + 120, vx: 0, vy: 0 }) });
  assert.equal(st.bossDead, true); assert.ok(heard.some(e => e.e === 'bossdead' && e.variant === 'winter')); assert.ok(heard.some(e => e.e === 'spring'));
  assert.equal(heard.filter(e => e.e === 'pop').length, 0, 'nothing bursts: not she, and not her brood'); assert.ok(heard.some(e => e.e === 'thaw' && e.great === 2), 'the ice she made of herself gives');
  assert.ok(st.spring > 0); assert.equal(st.enemies.length, 0); assert.equal(st.pillars.filter(z => z.great).length, 0); assert.equal(st.marks.length, 0); assert.equal(st.nestOpen, true);
  assert.match(D.fell, /thawed/); run(st, 12); assert.equal(st.enemies.length, 0, 'and nothing comes after her');
});

test('struck down by hand at any moment she falls at once and the Door opens, as the journey test counts on', () => {
  for (const when of [.5, 4, 9]) { const { st, mother } = hall(); run(st, when); mother.hp = 0; run(st, .1); assert.equal(st.bossDead, true); assert.equal(st.nestOpen, true); assert.ok(st.spring > 0); assert.equal(st.pillars.filter(z => z.great).length, 0); }
});

test('a ship that goes dark in her hall finds her whole again: asleep, three lamps, three great pillars frozen, no marks', () => {
  const { st, mother } = hall(); run(st, 1.5); shootOff(st, mother, 'call'); run(st, 3); st.ship.inv = 0; st.ship.light = 0; run(st, .1);
  const again = st.enemies.find(e => e.type === 'boss'); assert.equal(st.stats.dark, 1); assert.equal(st.arenaClosed, false); assert.equal(again.lurk, true); assert.equal(again.hp, D.hp);
  assert.deepEqual(lamps(st).map(e => e.job), JOBS); assert.deepEqual(greats(st).map(p => [p.job, p.lit, p.free, p.heat]), JOBS.map(j => [j, false, false, 0])); assert.equal(st.marks.length, 0);
  assert.equal(st.enemies.length, 4, 'and her brood is gone');
});

test('the other phone sees her lamps, which one is soft, the marks on the ice, the last pillar, and the spring', () => {
  const { st, mother } = hall(); run(st, 1.5); const seen = () => guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0);
  assert.deepEqual(seen().enemies.filter(e => e.type === 'coldlamp').map(e => e.job), JOBS); assert.equal(seen().pillars.filter(p => p.great === 1).length, 3);
  mother.beat = 0; mother.turn = 1; until(st, () => mother.mode === 'mark', 3); run(st, .3);
  const [m] = seen().marks; assert.equal(m.k, 'line'); assert.ok(Math.abs(m.a - st.marks[0].a) < .01 && Math.abs(m.len - st.marks[0].len) < 1 && m.u > .1 && m.u < 1);
  assert.deepEqual(Object.keys(hostView(st)).sort(), Object.keys(seen()).sort()); assert.deepEqual(Object.keys(hostView(st).marks[0]).sort(), Object.keys(m).sort());
  until(st, () => !mother.mode, 6); quiet(mother); Object.assign(mother, { x: mother.sx, y: mother.sy });   // back where she rose, off the pillar her glide left her on
  thawGreat(st, 'snow'); assert.equal(seen().enemies.find(e => e.job === 'snow').mode, 'soft');
  for (const job of JOBS) shootOff(st, mother, job); until(st, () => !!herPillar(st), 12, () => { mother.beat = Math.min(mother.beat, 1); }); assert.equal(seen().pillars.filter(p => p.great === 2).length, 1);
  mother.hp = 0; run(st, .5); assert.ok(seen().spring > 0); assert.ok(hostView(st).spring > 0);
});

test('alone at the helm, the player has a copilot that wakes a great pillar, shoots the soft lamp and not her rime, and burns her while she reels', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); st.crew[1].station = STATION.FRONT_LIGHT; copilot.reset(); copilot.think = 1e6;
  const p = great(st, 'call'), hold = () => Object.assign(st.ship, { x: p.x, y: p.y + 150, vx: 0, vy: 0, a: -Math.PI / 2 }), play = () => { hold(); quiet(mother); step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; };
  for (let i = 0; i < 60 * 6 && !p.lit; i++) play(); assert.equal(p.lit, true, 'it woke the pillar');
  for (let i = 0; i < 60 * (GREAT.thaw + 1) && !p.free; i++) play(); assert.equal(p.free, true);
  for (let i = 0; i < 60 * 8 && lamp(st, 'call'); i++) play(); assert.equal(lamp(st, 'call'), undefined, 'it shot the soft lamp off');
  for (let i = 0; i < 60 * 5; i++) play(); assert.ok(mother.hp < D.hp - SHARE * .6, `it burnt her to ${mother.hp.toFixed(0)} while she reeled`);
});

test('alone at a light, the player has a copilot that takes the ship into a great pillar\'s warmth, and at the last sits beside her', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; copilot.reset(); copilot.think = 1e6;
  const play = each => { if (each) each(); quiet(mother); step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; };
  let p = null; for (let i = 0; i < 60 * 10 && !p; i++) { play(); p = greats(st).find(z => Math.hypot(z.x - st.ship.x, z.y - st.ship.y) < z.warmth - 30); }
  assert.ok(p, 'it came to a great pillar'); shootAt(st, p, PILLAR.wake); for (let i = 0; i < 60 * (GREAT.thaw + 3) && !p.free; i++) play(); assert.equal(p.free, true, 'and held its ground there');
  for (const job of JOBS) if (lamp(st, job)) shootOff(st, mother, job);
  until(st, () => !!herPillar(st), 12, () => { mother.beat = Math.min(mother.beat, 1); }); const last = herPillar(st); shootAt(st, last, PILLAR.wake);
  for (let i = 0; i < 60 * 8; i++) play(() => { st.enemies = st.enemies.filter(e => e.type === 'boss'); }); assert.ok(last.heat > .25, `it sat by her: ${last.heat.toFixed(2)}`);
});

test('the copilot at the helm steps off her line', () => {
  let stepped = 0; const tries = 6;
  for (let k = 0; k < tries; k++) {
    const roll = Math.random; Math.random = dice(k + 1);
    try {
      const { st, mother } = hall(); run(st, 1.5); st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; copilot.reset(); copilot.think = 1e6; mother.beat = 0; mother.turn = 1;
      st.ship.inv = 0; st.ship.light = LIGHT_MAX; const hurt = st.stats.hurt;
      for (let i = 0; i < 60 * 4 && !(mother.wasGlide && mother.mode !== 'glide'); i++) { mother.wasGlide = mother.wasGlide || mother.mode === 'glide'; if (mother.mode !== 'mark' && mother.mode !== 'glide') mother.beat = Math.min(mother.beat, 0); step(st, [still, copilot.update(st, DT)], DT); st.events.length = 0; st.enemies = st.enemies.filter(e => e.type === 'boss' || e.of !== undefined); st.blobs.length = 0; }
      if (st.stats.hurt === hurt) stepped++;
    } finally { Math.random = roll; }
  }
  assert.ok(stepped >= tries - 1, `it stepped off ${stepped} lines of ${tries}`);
});

test('nobody on the radio says how to fight her, and her card only says what happened', () => {
  const sea = seaDef('frozen-mere'), how = /\b(shoot|shot|brace|block|shield|hold|stand|stay|aim|hit|thaw it|dodge|step)\b/i;
  const spoken = [...sea.story.guardian, ...sea.story.won].flatMap(([, ids]) => [ids].flat()).concat(Object.values(D.lines));
  assert.ok(spoken.length >= 4); for (const id of spoken) { assert.ok(SCRIPT[id], `no line '${id}'`); assert.doesNotMatch(SCRIPT[id][1], how, `'${id}' tells the crew what to do`); }
  for (const text of [D.ep, ...Object.values(D.ph)]) assert.doesNotMatch(text, how);
});

// round two: what the independent grader found

test('flurries come up on the rings drawn for them and nowhere nearer, wherever in her hall the ship stands, on this phone and on the other', () => {
  const places = st => [...greats(st).flatMap(p => { const d = Math.hypot(p.x - st.arena.x, p.y - st.arena.y), ux = (p.x - st.arena.x) / d, uy = (p.y - st.arena.y) / d; return [[p.x + ux * 110, p.y + uy * 110], [p.x - ux * 110, p.y - uy * 110]]; }), [st.arena.x, st.arena.y + st.arena.r - 40], [st.arena.x + st.arena.r - 40, st.arena.y]];
  for (let k = 0; k < 8; k++) {
    const { st, mother } = hall(); quiet(mother); run(st, 1.5); const [x, y] = places(st)[k]; Object.assign(st.ship, { x, y, vx: 0, vy: 0 });
    Object.assign(mother, { beat: 0, turn: 4, mode: '' }); assert.ok(until(st, () => st.marks.some(m => m.k === 'snow'), 3, () => Object.assign(st.ship, { x, y, vx: 0, vy: 0 })), 'the snow lamp flares');
    const drawn = [hostView(st), guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0)].map(v => ringPlaces(v.marks.find(m => m.k === 'snow')));
    assert.ok(until(st, () => of(st, 'flurry').length > 0, 3, () => Object.assign(st.ship, { x, y, vx: 0, vy: 0 })));
    const fl = of(st, 'flurry'); assert.equal(fl.length, FLURRIES);
    for (const rings of drawn) for (const f of fl) assert.ok(rings.some(([rx, ry]) => Math.hypot(f.sx - rx, f.sy - ry) < 6), `place ${k}: a flurry came up ${Math.round(Math.min(...rings.map(([rx, ry]) => Math.hypot(f.sx - rx, f.sy - ry))))} from the nearest ring drawn`);
    for (const f of fl) { assert.ok(Math.abs(Math.hypot(f.sx - x, f.sy - y) - WINTER.snowR) < 2, `place ${k}: a flurry came up ${Math.round(Math.hypot(f.sx - x, f.sy - y))} from the ship`); assert.ok(Math.hypot(f.sx - st.arena.x, f.sy - st.arena.y) < st.arena.r - 30, 'inside the ring'); }
  }
});

test('the ring closes on a ship that is outside every great pillar\'s warmth, and a crew that stops there thaws nothing: no lamp comes for nothing', () => {
  const { st, mother } = hall({ closed: false });
  for (let i = 0; i < 20 * 60 && !st.arenaClosed; i++) { step(st, [{ x: 0, y: -1, h: 1, d: 0 }, still], DT); st.events.length = 0; }
  assert.equal(st.arenaClosed, true, 'flown in from the Sound, the ring closes');
  for (const p of greats(st)) assert.ok(Math.hypot(p.x - st.ship.x, p.y - st.ship.y) > p.warmth + 60, `the ${p.job} pillar's warmth is ${Math.round(Math.hypot(p.x - st.ship.x, p.y - st.ship.y))} away, and reaches ${p.warmth}`);
  // nobody at the helm from here on, and a hand at the front light that wakes the nearest pillar: it is awake, and it does not thaw
  const near = greats(st).reduce((a, p) => Math.hypot(p.x - st.ship.x, p.y - st.ship.y) < Math.hypot(a.x - st.ship.x, a.y - st.ship.y) ? p : a); shootAt(st, near, PILLAR.wake);
  run(st, 30); assert.equal(greats(st).filter(p => p.free).length, 0); assert.equal(lamps(st).filter(l => l.mode === 'soft').length, 0); assert.equal(mother.hp, D.hp);
});

test('the edge of her ring is open water all the way round, so a ship the ring holds is never held in rock', () => {
  const { st } = hall(), A = st.arena;
  for (let k = 0; k < 360; k++) { const a = k * Math.PI / 180, x = A.x + Math.cos(a) * (A.r - SHIP_R), y = A.y + Math.sin(a) * (A.r - SHIP_R); for (let j = 0; j < 8; j++) assert.equal(solidAt(st, x + Math.cos(j * Math.PI / 4) * SHIP_R, y + Math.sin(j * Math.PI / 4) * SHIP_R), false, `rock at the ring's edge, bearing ${k}`); }
});

test('a great pillar that is woken is answered by the lamp it is kept for, whichever it is: the crew that wakes the call pillar first sees skaters called', () => {
  for (const job of JOBS) {
    const { st, mother } = hall(); run(st, 1.5); shootAt(st, great(st, job), PILLAR.wake);
    const heard = run(st, 8, { each: () => { st.ship.inv = 1e6; } }), calls = heard.filter(e => e.e === 'lampcall').map(e => e.job);
    assert.equal(calls[0], job, `the ${job} pillar was woken, and the lamps that flared were ${calls}`); assert.equal(mother.hp, D.hp);
  }
});

test('her shards fly down the rays that were drawn for them on both phones, and her aim stops following the ship before she throws', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); Object.assign(mother, { beat: 0, next: 'shard' });
  assert.ok(until(st, () => st.marks.some(m => m.k === 'fan'), 3)); let drawn = null, moved = false;
  assert.ok(until(st, () => st.blobs.length > 0, 3, () => { const fan = st.marks.find(m => m.k === 'fan'); if (!fan) return; if (fan.t > WINTER.shard - WINTER.aims + .05 && !moved) { moved = true; st.ship.x += 260; }
    drawn = [hostView(st), guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0)].map(v => { const m = v.marks.find(z => z.k === 'fan'); return ringPlaces(m, WINTER.shards).map(([x, y]) => Math.atan2(y - m.y, x - m.x)); }); }));
  assert.equal(st.blobs.length, WINTER.shards); assert.ok(moved);
  for (const rays of drawn) st.blobs.forEach((b, k) => assert.ok(Math.abs(Math.atan2(b.vy, b.vx) - rays[k]) < .02, `shard ${k} flies at ${Math.atan2(b.vy, b.vx).toFixed(2)}, and its ray was drawn at ${rays[k].toFixed(2)}`));
  assert.equal(st.marks.some(m => m.k === 'fan'), false, 'and the rays are gone once they have flown');
});

// the crew thaws a pillar part of the way and holds there: beside it on the side away from the middle of the hall, which is where a ship that flew in to it would be
const partThawed = (st, p, heat) => { shootAt(st, p, PILLAR.wake); run(st, .05); p.heat = heat; };
const outside = (st, p, by = 110) => { const d = Math.hypot(p.x - st.arena.x, p.y - st.arena.y) || 1, ux = d > 1 ? (p.x - st.arena.x) / d : 0, uy = d > 1 ? (p.y - st.arena.y) / d : 1; return { x: p.x + ux * by, y: p.y + uy * by, out: Math.atan2(uy, ux) }; };

test('with three lamps the cold does not come back to a thawing pillar; with two it does: teeth of ice stand in a ring round the pillar for over a second, then fly in, and each that reaches it takes back some of the thaw', () => {
  const first = hall(); quiet(first.mother); run(first.st, 1.5); partThawed(first.st, great(first.st, 'snow'), .5); run(first.st, 3, { each: () => { first.st.ship.inv = 1e6; } });
  assert.equal(first.st.marks.filter(m => m.k === 'rime').length + first.st.blobs.length, 0, 'none with three lamps');
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); shootOff(st, mother, 'call'); quiet(mother); const p = great(st, 'snow'); partThawed(st, p, RIME.at[2][0] - .02);
  const away = { x: p.x, y: p.y + 600 }, far = () => Object.assign(st.ship, away, { vx: 0, vy: 0 });
  p.heat = RIME.at[2][0] + .2; const heard = run(st, .1, { each: far }), [mark] = st.marks.filter(m => m.k === 'rime'); assert.ok(mark, 'the teeth stand'); assert.ok(heard.some(e => e.e === 'rimecall'));
  assert.deepEqual([mark.x, mark.y, mark.len], [p.x, p.y, RIME.out]); const teeth = ringPlaces(mark, RIME.shards), t0 = st.time;
  for (const v of [hostView(st), guestView({ lv: st.lv, snaps: [{ at: 0, t: 0, s: JSON.parse(JSON.stringify(snapshot(st))) }] }, 0)]) assert.ok(ringPlaces(v.marks.find(m => m.k === 'rime'), RIME.shards).every(([x, y], k) => Math.hypot(x - teeth[k][0], y - teeth[k][1]) < 3), 'both phones draw them where they stand');
  assert.ok(until(st, () => st.blobs.length > 0, 3, far)); assert.ok(st.time - t0 >= RIME.tell - .15 && RIME.tell >= 1.2, `they stand ${(st.time - t0 + .1).toFixed(2)} s`);
  assert.equal(st.blobs.length, RIME.shards); for (const b of st.blobs) assert.ok(teeth.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 8), 'a shard flew from where no tooth stood');
  p.heat = .95; const heat = p.heat; run(st, RIME.out / RIME.speed + .5, { each: far }); assert.equal(st.blobs.length, 0);
  assert.ok(Math.abs(heat - p.heat - RIME.shards * RIME.chill - (RIME.out / RIME.speed + .5) * GREAT.cools) < .06, `the thaw went from ${heat.toFixed(2)} to ${p.heat.toFixed(2)}`);
  p.heat = .99; run(st, 1, { each: far }); assert.equal(st.marks.filter(m => m.k === 'rime').length, 0, 'it comes once to a pillar, not every time the thaw passes that mark');
});

test('the rime is the shield\'s to answer, and not where a shield nobody holds was left: turned out from the pillar it keeps the ship whole, a Brace throws the teeth back and saves thaw, and turned to the pillar it does nothing', () => {
  const tried = how => {
    const { st, mother } = hall(); quiet(mother); run(st, 1.5); shootOff(st, mother, 'call'); quiet(mother); const p = great(st, 'snow'), at = outside(st, p); partThawed(st, p, RIME.at[2][0]);
    st.crew[0].station = STATION.SHIELD; st.ship.light = LIGHT_MAX; let braced = false;
    const each = () => { Object.assign(st.ship, { x: at.x, y: at.y, vx: 0, vy: 0, shieldA: how === 'in' ? at.out + Math.PI : at.out }); st.ship.inv = Math.min(st.ship.inv, 1.4); quiet(mother); };
    st.ship.inv = 0; until(st, () => st.blobs.length > 0, 4, each); const heat = p.heat;
    for (let i = 0; i < 60 * (RIME.out / RIME.speed + .4); i++) { each(); const near = st.blobs.some(b => Math.hypot(b.x - st.ship.x, b.y - st.ship.y) < 75); step(st, [{ x: Math.cos(st.ship.shieldA), y: Math.sin(st.ship.shieldA), h: 1, d: how === 'brace' && near && !braced ? 1 : 0 }, still], DT); if (st.events.some(e => e.e === 'brace')) braced = true; st.events.length = 0; }
    return { hurt: st.stats.hurt, lost: heat - p.heat + (RIME.out / RIME.speed + .4) / GREAT.thaw, braced };
  };
  const out = tried('out'), inward = tried('in'), brace = tried('brace');
  assert.equal(out.hurt, 0, 'shield turned out'); assert.ok(inward.hurt >= 1, 'shield turned to the pillar'); assert.equal(brace.braced, true); assert.equal(brace.hurt, 0, 'braced');
  assert.ok(brace.lost < out.lost - 2 * RIME.chill, `a Brace saves thaw: ${brace.lost.toFixed(2)} lost against ${out.lost.toFixed(2)}`);
});

test('with one lamp left the Door\'s wind blows while a pillar thaws: streaks lie on the ice for over a second, then a ship nobody steers is carried south out of the warmth, and a helm that leans into it holds its ground', () => {
  const blown = (lampsOff, lean) => {
    const { st, mother } = hall(); quiet(mother); run(st, 1.5); for (const job of lampsOff) shootOff(st, mother, job); quiet(mother);
    const p = great(st, 'snow'); Object.assign(st.ship, { x: p.x, y: p.y - 100, vx: 0, vy: 0 }); st.ship.inv = 1e6; shootAt(st, p, PILLAR.wake); p.rimes = 9;
    let told = 0, out = 0; const heard = [];
    for (let i = 0; i < 60 * (WIND.first + WIND.tell + WIND.blows + 1); i++) {
      quiet(mother); p.heat = Math.min(p.heat, .5); const w = st.marks.find(m => m.k === 'wind'); if (w && w.t < WIND.tell) told += DT;
      const blowing = w && w.t >= WIND.tell - .1 && w.t < w.T - .3, y = lean ? Math.max(-1, Math.min(1, (p.y - 100 - st.ship.y) / 80 - (blowing ? WIND.speed / SHIP_MAX : 0))) : 0;   // a helm that keeps its place, and leans when it blows
      step(st, [{ x: 0, y, h: 1, d: 0 }, still], DT); heard.push(...st.events); st.events.length = 0;
      if (Math.hypot(st.ship.x - p.x, st.ship.y - p.y) >= p.warmth) out += DT;
    }
    return { st, p, told, out, heard, drift: st.ship.y - (p.y - 100) };
  };
  const calm = blown(['call'], false); assert.equal(calm.told, 0, 'no wind with two lamps left'); assert.ok(Math.abs(calm.drift) < 5);
  const idle = blown(['call', 'shard'], false); assert.ok(idle.told >= WIND.tell - .05 && WIND.tell >= 1.2, `the streaks lie ${idle.told.toFixed(2)} s`); assert.ok(idle.heard.some(e => e.e === 'windcall'));
  assert.ok(idle.drift > 400, `carried ${Math.round(idle.drift)} south`); assert.ok(idle.out > 1.5, `and ${idle.out.toFixed(1)} s out of the warmth`);
  assert.ok(Math.hypot(idle.st.ship.x - idle.st.arena.x, idle.st.ship.y - idle.st.arena.y) <= idle.st.arena.r - SHIP_R + 1, 'but not out of the ring');
  const held = blown(['call', 'shard'], true); assert.equal(held.out, 0, 'leaning into it'); assert.ok(Math.abs(held.drift) < 60, `it drifted ${Math.round(held.drift)}`);
  // and it stops when the thaw does
  const { st, p } = idle; p.heat = .999; Object.assign(st.ship, { x: p.x, y: p.y - 100 }); run(st, .2, { each: () => Object.assign(st.ship, { x: p.x, y: p.y - 100 }) }); assert.equal(p.free, true); run(st, 12, { hold: true, each: () => { st.ship.inv = 1e6; } });
  assert.equal(st.marks.some(m => m.k === 'wind'), false, 'no wind once nothing is thawing');
});

test('a lamp left soft too long goes hard again, and its light goes back into the ice it came from: that pillar is awake and half thawed, and thawed again the lamp is soft again', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); thawGreat(st, 'shard'); const l = lamp(st, 'shard'), p = great(st, 'shard'); assert.equal(l.mode, 'soft');
  run(st, WINTER.soft - 1, { hold: true, each: () => { quiet(mother); st.ship.inv = 1e6; } }); assert.equal(l.mode, 'soft', 'it is long enough to use'); assert.ok(WINTER.soft >= 10);
  assert.ok(hostView(st).enemies.find(e => e.job === 'shard' && e.type === 'coldlamp').mouth < .2, 'and it is seen to be going');
  const heard = run(st, 1.2, { hold: true, each: () => { quiet(mother); st.ship.inv = 1e6; } }); assert.notEqual(l.mode, 'soft'); assert.ok(heard.some(e => e.e === 'lamphard' && e.job === 'shard'));
  assert.deepEqual([p.free, p.lit], [false, true]); assert.ok(Math.abs(p.heat - WINTER.back) < .2); damageEnemy(st, l, 50, l.x, l.y); assert.equal(lamps(st).length, 3, 'hard, it cannot be shot off');
  p.heat = .999; run(st, .1, { each: () => Object.assign(st.ship, { x: p.x, y: p.y + 100, vx: 0, vy: 0 }) }); assert.equal(p.free, true); assert.equal(l.mode, 'soft');
});

test('at the last both are against the thaw: the rime comes to her twice, and the Door\'s wind blows, while her brood comes', () => {
  const { st, mother } = hall(); run(st, 1.5); for (const job of JOBS) shootOff(st, mother, job); until(st, () => !!herPillar(st), 12); const p = herPillar(st);
  shootAt(st, p, PILLAR.wake); const heard = run(st, LAST.thaw + 6, { each: () => { st.ship.inv = 1e6; Object.assign(st.ship, { x: p.x, y: p.y + 120, vx: 0, vy: 0 }); } });
  assert.equal(heard.filter(e => e.e === 'rimecall').length, RIME.at[0].length); assert.ok(heard.filter(e => e.e === 'windcall').length >= 1); assert.ok(heard.filter(e => e.e === 'siege').length >= 2);
});

test('with a lamp gone soft she comes back to her post and stands over it: she lays no line and does not glide, and that lamp does nothing, until it is shot off or goes hard again', () => {
  const { st, mother } = hall(); run(st, 1.5); shootOff(st, mother, 'shard'); thawGreat(st, 'snow'); assert.equal(lamp(st, 'snow').mode, 'soft');
  const post = { x: st.arena.x, y: st.arena.y + 90 }; let begun = '', far = 0, t = 0;
  run(st, WINTER.soft - 1, { hold: true, each: () => { st.ship.inv = 1e6; t += DT; const m = mother.doing || mother.mode; if (t > 2.5 && (mother.mode === 'mark' || mother.mode === 'glide' || mother.doing === 'snow')) begun = m; if (t > 4) far = Math.max(far, Math.hypot(mother.x - post.x, mother.y - post.y)); } });
  assert.equal(begun, '', 'once what she had begun is done she begins no glide, and the soft lamp throws nothing'); assert.ok(far < 80, `she stands at her post: ${Math.round(far)}`);
  assert.equal(lamp(st, 'snow').mode, 'soft'); assert.ok(of(st, 'skater').length > 0, 'her other lamp goes on with its work');
});

test('a lamp shot off gives back the light it was keeping: the lantern has one more, and never more than it can hold', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); st.ship.light = 2; st.ship.regen = 0;
  const heard = shootOffOnly(st, 'shard'); assert.equal(st.ship.light, 3); assert.ok(heard.some(e => e.e === 'regen'), 'and it is heard');
  until(st, () => mother.mode !== 'reel' && !(mother.roar > 0), 12, () => { st.ship.regen = 0; }); st.ship.light = LIGHT_MAX; shootOffOnly(st, 'snow'); assert.equal(st.ship.light, LIGHT_MAX);
});

test('the copilot at the helm holds its ground beside a thawing pillar, and stands clear of a line laid through that place', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); const p = great(st, 'shard'); shootAt(st, p, PILLAR.wake); run(st, .05); Object.assign(st.ship, { x: p.x - 110, y: p.y, vx: 0, vy: 0 });
  const at = holdAgainst(st, mother); assert.ok(Math.hypot(at.x - p.x, at.y - p.y) < p.warmth - 20, 'in the warmth');
  const d = Math.hypot(at.x - mother.x, at.y - mother.y); Object.assign(mother, { mode: 'mark', len: d + 300, dvx: (at.x - mother.x) / d, dvy: (at.y - mother.y) / d });
  const clear = holdAgainst(st, mother), side = Math.abs((clear.y - mother.y) * mother.dvx - (clear.x - mother.x) * mother.dvy);
  assert.ok(side >= mother.r + SHIP_R + 20, `clear of her line by ${Math.round(side)}`); assert.ok(Math.hypot(clear.x - p.x, clear.y - p.y) < p.warmth + 60, 'and no farther from the pillar than it must be');
});

test('fire and barbs get no further through her rime than shots do: burning and barbed, she and a hard lamp lose nothing, and a soft lamp burns as anything does', () => {
  const { st, mother } = hall(); quiet(mother); run(st, 1.5); const l = lamp(st, 'shard');
  Object.assign(mother, { burn: 6, barb: 6, barbCt: 3 }); Object.assign(l, { burn: 6, barb: 6, barbCt: 3 }); run(st, 5, { each: () => quiet(mother) });
  assert.equal(mother.hp, D.hp); assert.equal(l.hp, ETYPES.coldlamp.hp, 'a hard lamp is ice all through'); assert.equal(lamps(st).length, 3);
  thawGreat(st, 'shard'); assert.equal(l.mode, 'soft'); l.burn = 2; run(st, 1, { each: () => quiet(mother) }); assert.ok(l.hp < ETYPES.coldlamp.hp, 'soft, it burns');
});
