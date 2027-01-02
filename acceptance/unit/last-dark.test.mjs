/* The last Big Dark, in the crown of the Heart's climb. It wears three cold things, bars under a maw under a shell. Shots strike the outermost, and each
   is shut until the crew does what its own stretch of the climb taught. Each one shot off takes its trick with it, and lets the Big Dark be burnt down by a share. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gTier, lightOf, upTo } from '../../ship/content/gems.js';
import { BOSS_DEF, ETYPES } from '../../ship/content/shadows.js';
import { FIREFLY, STATION } from '../../ship/content/tuning.js';
import { damageEnemy, floorOf, riseBoss } from '../../ship/rules/combat.js';
import { copilot } from '../../ship/rules/copilot.js';
import { los, solidAt } from '../../ship/rules/sea.js';
import { guestView, hostView, snapshot } from '../../ship/rules/snapshot.js';
import { newState } from '../../ship/rules/state.js';
import { step } from '../../ship/rules/step.js';
import { DT, dice, still } from './sea.mjs';

const D = BOSS_DEF.dark2, WORN = ['bars', 'maw', 'shell'], SHARE = D.hp * (1 - D.floor) / WORN.length, OPEN = 'sing';
const colds = st => st.enemies.filter(e => e.type === 'cold'), cold = (st, job) => colds(st).find(e => e.job === job);
const of = (st, type) => st.enemies.filter(e => e.type === type);
// the sea runs on. `each` is called after every step and may stop it; the ship is held where it is unless `drift`; `helm` is what the one at the helm does. Gives every event heard
function run(st, seconds, { each, drift, helm = still } = {}) {
  const heard = [], at = { x: st.ship.x, y: st.ship.y };
  for (let i = 0; i < seconds * 60; i++) {
    step(st, [typeof helm === 'function' ? helm() : helm, still], DT); if (!drift) Object.assign(st.ship, at, { vx: 0, vy: 0 }); st.scene.length = 0;
    heard.push(...st.events); const stop = each && each(st.events) === false; st.events.length = 0; at.x = st.ship.x; at.y = st.ship.y; if (stop) break;
  }
  return heard;
}
const names = events => events.map(e => e.e);
// a cold thing is shot off, and the share it frees is burnt: the Big Dark has stopped reeling
function strip(st, dark, job) { cold(st, job).hp = 0; run(st, .05); dark.hp = Math.min(dark.hp, floorOf(st, dark)); run(st, .1); }
// the crown with every firefly aboard and nothing in the water but the Big Dark: the ship below it, inside the ring or still outside, and the cold things in `off` already gone
function crown({ closed = true, off = [], seed = 11 } = {}) {
  Math.random = dice(seed);   // the same fight every time
  const st = newState('heartwood'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0;
  st.waves.fill(true); st.spores.fill(true); st.ambientT = 1e6; st.introT = 0; st.ship.inv = 1e6; st.crew[0].station = STATION.HELM; st.bossSpawned = true;
  st.ff.forEach(f => { f.status = FIREFLY.ABOARD; }); st.cages.forEach(c => { c.open = true; });
  const dark = riseBoss(st); Object.assign(st.ship, { x: dark.x, y: dark.y + (closed ? 380 : 900), vx: 0, vy: 0 });
  if (closed) { run(st, .1); assert.equal(st.arenaClosed, true); run(st, 1.3); for (const job of off) strip(st, dark, job); }
  return { st, dark };
}
const sail = (st, to) => Object.assign(st.ship, to, { vx: 0, vy: 0 });
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const bearing = (from, to) => Math.atan2(to.y - from.y, to.x - from.x), turnOf = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// a shot from the ship's side, straight at the Big Dark. Gives what was heard when it struck
function shoot(st, dark) {
  const d = apart(dark, st.ship), ux = (dark.x - st.ship.x) / d, uy = (dark.y - st.ship.y) / d, from = d - dark.r - 60;
  st.bullets.push({ id: st.nextId++, x: st.ship.x + ux * from, y: st.ship.y + uy * from, vx: ux * 580, vy: uy * 580, life: 1, a: 0, k: '', tier: 1, dmg: 1 });
  return names(run(st, .25)).filter(e => ['clank', 'spark'].includes(e));
}
const facing = (st, dark) => { st.ship.shieldA = Math.atan2(dark.y - st.ship.y, dark.x - st.ship.x); };

test('it rises wearing three cold things, bars under a maw under a shell, and nothing hurts it or them until the ring closes', () => {
  const { st, dark } = crown({ closed: false });
  assert.deepEqual(colds(st).map(e => e.job), WORN); assert.ok(colds(st).every(e => e.x === dark.x && e.y === dark.y && e.of === dark.id));
  for (const c of colds(st)) { c.mode = OPEN; damageEnemy(st, c, 5); assert.equal(c.hp, ETYPES.cold.hp); }
  damageEnemy(st, dark, 5); assert.equal(dark.hp, D.hp);
});

test('a few seconds after the ring closes the Keeper says whose things it is wearing, beside the map and holding nothing still', () => {
  const { st } = crown({ closed: false }); sail(st, { x: st.arena.x, y: st.arena.y + 380 });
  const said = run(st, 9).filter(e => e.e === 'say').map(e => e.id);   // what is said aside is heard as `say`; a conversation would hold the sea and be heard as none
  assert.deepEqual(said.filter(id => id.startsWith('dark2') || id.startsWith('boss_')), ['boss_dark2', 'dark2worn']);
});

test('shots strike the outermost cold thing and glance off it while it is shut; what is under it cannot be struck at all', () => {
  const { st, dark } = crown(); dark.cool = 99;
  assert.deepEqual(shoot(st, dark), ['clank']); assert.deepEqual(colds(st).map(e => e.hp), [14, 14, 14]); assert.equal(dark.hp, D.hp);
  for (const under of ['bars', 'maw']) { st.events.length = 0; damageEnemy(st, cold(st, under), 5); assert.equal(cold(st, under).hp, 14, `the ${under} were hurt under the shell`); }
  damageEnemy(st, dark, 50, dark.x, dark.y); assert.equal(dark.hp, D.hp, 'wrapped in all three, it lost strength');
});

test('the cold things go where it goes', () => {
  const { st, dark } = crown(), from = { x: dark.x, y: dark.y }; run(st, 6);
  assert.ok(apart(dark, from) > 30, 'it never moved'); for (const c of colds(st)) assert.ok(apart(c, dark) < 12, `the ${c.job} were left behind`);
});

test('in its shell it does one thing: it rears for a second, and charges', () => {
  const { st, dark } = crown(); let reared = 0, lunges = 0;
  const heard = names(run(st, 20, { each: events => { if (dark.mode === 'windup') reared += DT; if (names(events).includes('lunge')) lunges++; } }));
  assert.ok(lunges >= 3, `it charged ${lunges} times`); assert.ok(reared / lunges >= 1 && reared / lunges < 1.5, `it rears for ${(reared / lunges).toFixed(2)}s`);
  assert.ok(!heard.includes('spit') && !heard.includes('seed') && !heard.includes('swell')); assert.equal(of(st, 'hunter').length + of(st, 'mine').length + st.blobs.length, 0);
});

test('a charge met with the shield cracks the shell: for four seconds shots bite it, and then it is whole again', () => {
  const { st, dark } = crown(); let open = 0;
  run(st, 14, { each: () => { facing(st, dark); if (cold(st, 'shell').mode === OPEN) return false; } });
  const shell = cold(st, 'shell'); assert.equal(shell.mode, OPEN, 'the shield never cracked it'); assert.equal(dark.mode, 'stun');
  assert.deepEqual(shoot(st, dark), ['spark']); assert.equal(shell.hp, 13); assert.equal(dark.hp, D.hp);
  run(st, 6, { each: () => { if (shell.mode !== OPEN) return false; open += DT; } });
  assert.ok(open > 3.5 && open < 5, `it stayed cracked for ${open.toFixed(1)}s`); assert.deepEqual(shoot(st, dark), ['clank']);
});

test('one crack is worth half the shell and no more: half of it shot away, it is whole again and the Big Dark is up, and it takes a second charge met to have it off', () => {
  const { st, dark } = crown(), shell = cold(st, 'shell');
  run(st, 14, { each: () => { facing(st, dark); return shell.mode !== OPEN; } }); assert.equal(shell.mode, OPEN);
  for (let k = 0; k < 9 && shell.mode === OPEN; k++) shoot(st, dark);
  assert.equal(shell.hp, 7); run(st, .1); assert.notEqual(dark.mode, 'stun', 'it lay there with its shell shut'); assert.deepEqual(shoot(st, dark), ['clank']);
  run(st, 14, { each: () => { facing(st, dark); return shell.mode !== OPEN; } }); assert.equal(shell.mode, OPEN, 'no second charge was met'); for (let k = 0; k < 9 && cold(st, 'shell'); k++) shoot(st, dark);
  assert.equal(cold(st, 'shell'), undefined); assert.ok(dark.reel > 0);
});

test('a ship that steps aside leaves it head first in the bark, and that cracks the shell too', () => {
  const { st, dark } = crown(), row = st.lv.boss.y - 96;   // the row of the nest, which runs clear between the stumps from wall to wall
  sail(st, { x: dark.x - 5.5 * 96, y: row }); Object.assign(dark, { x: dark.x - 3 * 96, y: row, mode: 'windup', modeT: .05, cool: 9 });
  const heard = names(run(st, 3, { each: events => { if (names(events).includes('lunge')) sail(st, { x: st.ship.x, y: row - 2.3 * 96 }); if (cold(st, 'shell').mode === OPEN) return false; } }));
  assert.equal(cold(st, 'shell').mode, OPEN, 'the bark did not crack it'); assert.ok(heard.includes('crack')); assert.equal(dark.mode, 'stun'); assert.ok(!solidAt(st, st.ship.x, st.ship.y));
});

test('a ship tucked in behind a corner of the bark is not out of it: the charge that ends in that corner cracks the shell all the same', () => {
  const { st, dark } = crown(); st.ship.inv = 0; const had = st.ship.light;
  sail(st, { x: 18.67 * 96, y: 12.18 * 96 }); Object.assign(dark, { x: 16.7 * 96, y: 13.3 * 96, mode: 'windup', modeT: .05, cool: 9 });   // round the corner from it, and close
  const heard = names(run(st, 2, { each: () => cold(st, 'shell').mode !== OPEN }));
  assert.equal(cold(st, 'shell').mode, OPEN, `it ended ${apart(dark, st.ship).toFixed(0)} from the ship, ${dark.mode}, and nothing cracked`); assert.ok(heard.includes('crack')); assert.equal(st.ship.light, had);
});

test('the roots that hold the ship in hold it in too: it does not go down the neck of the crown after a ship that waits there', () => {
  const { st, dark } = crown(), A = st.arena; let furthest = 0;
  sail(st, { x: A.x, y: A.y + A.r - 50 }); Object.assign(dark, { x: A.x - 150, y: A.y + A.r - 200, vx: 0, vy: 0 });
  run(st, 14, { each: () => { st.ship.shieldA = -Math.PI / 2; furthest = Math.max(furthest, apart(dark, A)); } });   // the shield kept up the crown, so its open side is down the neck
  assert.ok(furthest <= A.r - dark.r + 10, `it got ${(furthest - A.r).toFixed(0)} beyond the ring`);
});

// where it is from the ship, against where the shield points: 0 is dead on the shield, pi is dead behind it
const offShield = (st, dark) => Math.abs(Math.atan2(Math.sin(bearing(st.ship, dark) - st.ship.shieldA), Math.cos(bearing(st.ship, dark) - st.ship.shieldA)));

test('it does not rear at the shield: it goes round to the side the shield is not on, through the dark if it has to, and rears there', () => {
  for (const seed of [1, 2, 3]) {
    const { st, dark } = crown({ seed }); facing(st, dark); const rears = [];
    const heard = names(run(st, 30, { each: events => { if (names(events).includes('rear')) rears.push(offShield(st, dark)); } }));
    assert.ok(rears.length >= 3, `it reared ${rears.length} times in thirty seconds`); assert.ok(heard.includes('blink'), 'it never stepped through the dark');
    for (const off of rears) assert.ok(off > 1.2, `it reared ${off.toFixed(2)} off the middle of a shield that covers 0.97 to either side`);
  }
});

test('a ship nobody works is given nothing by the shell: the shield left where it was meets no charge, and nothing cracks', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { st, dark } = crown({ seed }); facing(st, dark); st.ship.inv = 0; st.crew[0].station = -1;
    const heard = names(run(st, 45, { drift: true, each: () => { st.ship.light = 5; } }));
    assert.ok(!heard.includes('crack'), `seed ${seed}: the shell cracked for a ship nobody worked`); assert.ok(heard.filter(e => e === 'hurt').length >= 3, 'it hardly touched the ship');
  }
});

test('a charge that only clips the bark on its way past cracks nothing: it has to end head first', () => {
  const { st, dark } = crown(), stump = { x: 11 * 96, y: 5 * 96 };   // the near corner of a stump
  sail(st, { x: stump.x + 50, y: stump.y + 520 }); Object.assign(dark, { x: stump.x + 50, y: stump.y - 180, mode: 'windup', modeT: .05, cool: 9, dvx: 0, dvy: 1 });
  assert.ok(solidAt(st, stump.x - 10, stump.y + 10) && !solidAt(st, stump.x + 10, stump.y + 10), 'the stump is not where this test thinks');
  const heard = names(run(st, 2.5, { each: () => assert.notEqual(cold(st, 'shell').mode, OPEN) }));
  assert.ok(heard.includes('bump'), 'it never touched the stump'); assert.ok(!heard.includes('crack'));
});

test('a charge that gets home costs the lantern two lights and cracks nothing', () => {
  const { st, dark } = crown(); st.ship.inv = 0; st.ship.shieldA = Math.atan2(st.ship.y - dark.y, st.ship.x - dark.x);   // the shield turned away from it
  sail(st, { x: dark.x - 2.6 * 96, y: st.lv.boss.y - 96 }); Object.assign(dark, { y: st.lv.boss.y - 96, mode: 'windup', modeT: .05, cool: 9 }); const had = st.ship.light;
  run(st, 2.5, { each: () => { st.ship.shieldA = Math.atan2(st.ship.y - dark.y, st.ship.x - dark.x); assert.notEqual(cold(st, 'shell').mode, OPEN); } });
  assert.equal(st.ship.light, had - 2);
});

test('the shell shot off, it reels: bare for a while, it can be burnt down by a share and no further, and it never charges again', () => {
  const { st, dark } = crown(); cold(st, 'shell').hp = 0; const heard = run(st, .05);
  assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [2]); assert.deepEqual(colds(st).map(e => e.job), ['bars', 'maw']); assert.equal(dark.mode, 'stun');
  assert.deepEqual(shoot(st, dark), ['spark']); assert.equal(dark.hp, D.hp - 3, 'reeling, a shot is worth three');
  damageEnemy(st, dark, 500, dark.x, dark.y); assert.equal(dark.hp, D.hp - SHARE);
  const after = names(run(st, 25)); assert.ok(!after.includes('rear') && !after.includes('lunge'), 'it still charges'); assert.equal(dark.hp, D.hp - SHARE);
});

test('it has no bite while it reels or lies cracked: a ship that brushes it then is only pushed off', () => {
  const reeling = crown(); cold(reeling.st, 'shell').hp = 0; run(reeling.st, .05); assert.ok(reeling.dark.reel > 0);
  const cracked = crown(); run(cracked.st, 14, { each: () => { facing(cracked.st, cracked.dark); return cold(cracked.st, 'shell').mode !== OPEN; } }); assert.equal(cold(cracked.st, 'shell').mode, OPEN);
  for (const [how, { st, dark }] of [['reeled', reeling], ['lay cracked', cracked]]) {
    st.ship.inv = 0; const had = st.ship.light; sail(st, { x: dark.x, y: dark.y + dark.r + 12 }); st.ship.shieldA = Math.PI / 2; run(st, .6, { drift: true });   // the shield turned away from it
    assert.equal(st.ship.light, had, `it bit while it ${how}`); assert.ok(apart(dark, st.ship) >= dark.r + 30 - 1, 'they were not pushed apart');
  }
});

test('awake and whole, its body still bites', () => {
  const { st, dark } = crown(); dark.cool = 99; st.ship.inv = 0; const had = st.ship.light;
  sail(st, { x: dark.x, y: dark.y + dark.r + 12 }); st.ship.shieldA = Math.PI / 2; run(st, .3, { drift: true }); assert.equal(st.ship.light, had - 1);
});

test('each cold thing shot off lets some of the warmth in it out: the lantern has a light back', () => {
  const { st, dark } = crown(); st.ship.light = 2; cold(st, 'shell').hp = 0; const heard = names(run(st, .05));
  assert.equal(st.ship.light, 3); assert.ok(heard.includes('regen'));
  dark.hp = floorOf(st, dark); run(st, .1); st.ship.light = 5; cold(st, 'maw').hp = 0; run(st, .05); assert.equal(st.ship.light, 5, 'a full lantern was given more');
});

test('reeling or cracked, it lies where it fell: the shots that strike it do not push it out of reach of a short light', () => {
  const reeling = crown(); cold(reeling.st, 'shell').hp = 0; run(reeling.st, .05); assert.ok(reeling.dark.reel > 0);
  const cracked = crown(); run(cracked.st, 14, { each: () => { facing(cracked.st, cracked.dark); return cold(cracked.st, 'shell').mode !== OPEN; } }); assert.equal(cold(cracked.st, 'shell').mode, OPEN); run(cracked.st, .4);
  for (const [how, { st, dark }] of [['reeling', reeling], ['cracked', cracked]]) {
    sail(st, { x: dark.x, y: dark.y + 170 }); const lay = { x: dark.x, y: dark.y }; let struck = 0;
    for (let k = 0; k < 6; k++) struck += shoot(st, dark).filter(e => e === 'spark').length;
    assert.ok(struck >= 3, `${how}: only ${struck} shots struck`); assert.ok(apart(dark, lay) < 25, `${how}: six shots pushed it ${apart(dark, lay).toFixed(0)} away`);
  }
});

test('a share not burnt while it reels is not lost: it can be burnt the next time', () => {
  const { st, dark } = crown(); cold(st, 'shell').hp = 0; run(st, 8); assert.equal(dark.hp, D.hp); assert.notEqual(dark.mode, 'stun');
  cold(st, 'maw').hp = 0; run(st, .05); damageEnemy(st, dark, 500, dark.x, dark.y); assert.equal(dark.hp, D.hp - 2 * SHARE);
});

// the maw is at it: dragging the ship to it, whether or not it has opened yet
const pulls = maw => maw.mode === 'drag' || maw.mode === OPEN;
// the crown with the maw outermost and dragging, and the ship so far below it, held there against the drag for a little more than half a second
function dragging(below) {
  const made = crown({ off: ['shell'] }), maw = cold(made.st, 'maw'); run(made.st, 12, { each: () => !pulls(maw) }); assert.ok(pulls(maw), 'it never dragged');
  sail(made.st, { x: made.dark.x, y: made.dark.y + below }); run(made.st, .6); return { ...made, maw };
}

test('with its maw outermost it swells for a second, fattening with no ring round it and sowing mines in the way, and then drags the ship to it', () => {
  const { st, dark } = crown({ off: ['shell'] }), maw = cold(st, 'maw'); let swelled = 0, from = 0;
  const first = run(st, 12, { drift: true, each: () => { if (maw.mode === 'swell') { swelled += DT; assert.ok(maw.mouth > 0, 'it swells and nothing shows'); assert.ok(!(maw.tele > 0) && !(dark.tele > 0), 'the ring that closes on other shadows closes on it too'); from = apart(st.ship, dark); } if (pulls(maw)) return false; } });
  assert.ok(pulls(maw), 'it never dragged'); assert.ok(swelled >= 1 && swelled < 1.5, `it swelled for ${swelled.toFixed(2)}s`); assert.ok(Math.abs(apart(st.ship, dark) - from) < 12, 'it dragged before it had swelled');
  const sown = first.concat(run(st, 2.2, { drift: true, each: () => assert.ok(of(st, 'mine').length <= 4) })).filter(e => e.e === 'seed');
  assert.ok(apart(st.ship, dark) < from - 90, `the ship was ${from.toFixed(0)} away and is ${apart(st.ship, dark).toFixed(0)}`);
  assert.ok(sown.length >= 1, 'no mine was sown'); for (const m of sown) { assert.ok(!solidAt(st, m.x, m.y)); assert.ok(apart(m, dark) > dark.r + 30); }
});

test('the maw does not part for a ship that keeps away: from far off it drags with its lips shut, and shots glance off it', () => {
  const { st, dark, maw } = dragging(430); let opened = false;
  const away = () => { const d = apart(st.ship, dark); return { x: (st.ship.x - dark.x) / d, y: (st.ship.y - dark.y) / d, h: 1, d: 0 }; };
  assert.equal(maw.mode, 'drag'); assert.deepEqual(shoot(st, dark), ['clank']); assert.equal(maw.hp, 14);
  run(st, 6, { drift: true, helm: away, each: () => { opened ||= maw.mode === OPEN; return pulls(maw); } });
  assert.equal(opened, false, 'it opened for a ship that kept away'); assert.equal(maw.hp, 14);
});

test('a ship held near it against the drag finds the maw open: it can be shot off, and then nothing drags and its mines are gone', () => {
  const { st, dark, maw } = dragging(250);
  assert.equal(maw.mode, OPEN); assert.deepEqual(shoot(st, dark), ['spark']); assert.equal(maw.hp, 13);
  run(st, 1.4); assert.ok(of(st, 'mine').length >= 1); maw.hp = 0; const heard = run(st, .05); assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [3]); assert.equal(of(st, 'mine').length, 0);
  dark.hp = floorOf(st, dark); const at = { x: st.ship.x, y: st.ship.y }; run(st, 14, { drift: true }); assert.ok(apart(st.ship, at) < 5, 'the ship was dragged');
});

test('a ship held at the edge of its bite keeps the maw open for three seconds and more, and neither it nor its mines touch the lantern', () => {
  const { st, dark, maw } = dragging(250); let open = 0, nearest = 1e9; st.ship.inv = 0; const had = st.ship.light;
  const hold = () => { const d = apart(st.ship, dark), push = d < 230 ? 1 : 0; return { x: (st.ship.x - dark.x) / d * push, y: (st.ship.y - dark.y) / d * push, h: 1, d: 0 }; };
  run(st, 6, { drift: true, helm: hold, each: () => { if (!pulls(maw)) return false; if (maw.mode === OPEN) open += DT; nearest = Math.min(nearest, apart(st.ship, dark)); } });
  assert.ok(open >= 3, `it was open for ${open.toFixed(1)}s`); assert.ok(nearest > 150, `held, the ship still came within ${nearest.toFixed(0)}`); assert.equal(st.ship.light, had);
});

test('the maw parts only for a ship that holds against the drag: carried in with nobody at the helm, a ship finds its lips shut all the way to the bite', () => {
  for (const seed of [1, 2, 3]) {
    const { st, dark } = crown({ off: ['shell'], seed }), maw = cold(st, 'maw'); st.ship.inv = 0; st.crew[0].station = -1; let bites = 0, was = false;
    const heard = names(run(st, 40, { drift: true, each: () => { st.ship.light = 5; assert.notEqual(maw.mode, OPEN, 'it opened for a ship nobody steered'); if (was && !pulls(maw) && apart(st.ship, dark) < dark.r + 90) bites++; was = pulls(maw); } }));
    assert.ok(!heard.includes('gape')); assert.ok(heard.filter(e => e === 'bossmaw').length >= 4, 'it hardly dragged'); assert.ok(bites >= 3, `it bit ${bites} times`);
  }
});

test('a ship dragged all the way in is bitten, and the maw snaps shut', () => {
  const { st, dark, maw } = dragging(330); st.ship.inv = 0; st.crew[0].station = -1; st.ship.shieldA = Math.atan2(st.ship.y - dark.y, st.ship.x - dark.x);   // the shield turned away from it
  run(st, 4, { drift: true, each: () => { st.ship.light = 5; return apart(st.ship, dark) > dark.r + 30 + 4; } }); assert.ok(apart(st.ship, dark) <= dark.r + 30 + 4, 'it never got the ship');
  const heard = names(run(st, .1, { drift: true })); assert.ok(heard.includes('hurt') || st.ship.inv > 0, 'it did not bite'); assert.ok(!pulls(maw), 'it bit and went on dragging');
});

test('the drag does not reach round the bark: a ship behind a stump is not moved, and the maw does not part for it', () => {
  const { st, dark } = crown({ off: ['shell'] }), maw = cold(st, 'maw'); Object.assign(dark, { x: 13 * 96, y: 3.2 * 96, vx: 0, vy: 0 }); st.crew[0].station = -1;
  const at = { x: 10 * 96, y: 7.6 * 96 }; sail(st, at); assert.ok(solidAt(st, 10 * 96, 6.5 * 96), 'the stump is not where this test thinks');
  let dragged = 0; run(st, 14, { drift: true, each: () => { Object.assign(dark, { x: 13 * 96, y: 3.2 * 96, vx: 0, vy: 0 }); if (pulls(maw)) dragged += DT; assert.notEqual(maw.mode, OPEN); } });
  assert.ok(dragged > 3, 'it never dragged'); assert.ok(apart(st.ship, at) < 6, `the ship was moved ${apart(st.ship, at).toFixed(0)} from behind the stump`);
});

test('one hold is worth half the maw and no more: half of it shot away, it snaps shut, and it takes a second hold to have it off', () => {
  const { st, dark, maw } = dragging(250); assert.equal(maw.mode, OPEN);
  for (let k = 0; k < 9 && maw.mode === OPEN; k++) shoot(st, dark);
  assert.equal(maw.hp, 7); assert.ok(!pulls(maw), 'it went on dragging with half of it gone'); assert.deepEqual(shoot(st, dark), ['clank']);
  run(st, 8, { each: () => maw.mode !== OPEN }); assert.equal(maw.mode, OPEN, 'it never dragged again'); for (let k = 0; k < 9 && cold(st, 'maw'); k++) shoot(st, dark);
  assert.equal(cold(st, 'maw'), undefined); assert.ok(dark.reel > 0);
});

test('a mine is never sown where a ship being carried in would be on it within a second', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { st } = crown({ off: ['shell'], seed }); st.ship.inv = 0; st.crew[0].station = -1; const sown = new Map(); let clock = 0, soonest = 9, count = 0;
    run(st, 40, { drift: true, each: events => {
      clock += DT; st.ship.light = 5; for (const e of events) if (e.e === 'seed') { count++; sown.set(of(st, 'mine').find(m => apart(m, e) < 1), clock); }
      for (const [m, at] of sown) if (apart(m, st.ship) < 30 + m.r + 2) { soonest = Math.min(soonest, clock - at); sown.delete(m); }
    } });
    assert.ok(count >= 3, `seed ${seed}: only ${count} mines were sown`); assert.ok(soonest >= 1, `seed ${seed}: the ship was on a mine ${soonest.toFixed(2)}s after it was sown`);
  }
});

test('with only the bars left it rattles them for a second and two hunters come out; the bars are shut while either flies', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }), bars = cold(st, 'bars'); let rattled = 0;
  const heard = names(run(st, 6, { each: () => { if (bars.mode === 'rattle') { rattled += DT; assert.ok(bars.mouth > 0, 'it rattles and nothing shows'); } if (of(st, 'hunter').length) return false; } }));
  assert.equal(of(st, 'hunter').length, 2); assert.ok(rattled >= .9 && rattled < 1.5, `it rattled for ${rattled.toFixed(2)}s`); assert.ok(heard.includes('rattle'));
  for (const h of of(st, 'hunter')) { assert.ok(!solidAt(st, h.x, h.y)); assert.ok(apart(h, dark) < 200, 'a guard came from somewhere else'); }
  run(st, 1); assert.notEqual(bars.mode, OPEN); st.events.length = 0; damageEnemy(st, bars, 5, bars.x, bars.y); assert.equal(bars.hp, 14); assert.deepEqual(names(st.events), ['clank']);
  of(st, 'hunter')[0].hp = 0; run(st, .2); assert.notEqual(bars.mode, OPEN, 'one guard still flies');
});

test('a guard that loses the ship behind the bark does not stay lost: within a few seconds it is back at the bars, and comes out in sight of the ship', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }); run(st, 8, { each: () => of(st, 'hunter').length < 2 }); const [guard, other] = of(st, 'hunter'); other.hp = 0;
  sail(st, { x: 1162, y: 1007 }); const hid = { x: 990, y: 948 }; Object.assign(guard, hid, { vx: 0, vy: 0, mode: 'circle' });   // on top of a stump whose corner is between it and the ship: where a fight was seen to stall
  let seen = 0; run(st, 8, { each: () => { if (los(st, guard.x, guard.y, st.ship.x, st.ship.y)) seen += DT; } });
  assert.ok(guard.hp > 0); assert.ok(seen > 2, `in eight seconds it was in sight of the ship for ${seen.toFixed(1)}s`); assert.ok(apart(guard, dark) < 700);
});

test('both guards down, the bars hang open; half of them shot away, they shut, and it rattles for two more', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }), bars = cold(st, 'bars'); dark.cool = 99;
  run(st, 6, { each: () => of(st, 'hunter').length < 2 }); of(st, 'hunter').forEach(h => { h.hp = 0; }); run(st, .2);
  assert.equal(bars.mode, OPEN); assert.deepEqual(shoot(st, dark), ['spark']); damageEnemy(st, bars, 5, bars.x, bars.y); run(st, .1);
  assert.equal(bars.mode, OPEN, 'they shut before half was gone'); damageEnemy(st, bars, 1, bars.x, bars.y); run(st, .1);
  assert.equal(bars.mode, 'rattle'); assert.equal(bars.hp, 7); run(st, 1.3); assert.equal(of(st, 'hunter').length, 2);
});

test('the bars open for a few seconds at the most, and the guards come again whether they were shot at or not', () => {
  const { st } = crown({ off: ['shell', 'maw'] }), bars = cold(st, 'bars'); let open = 0;
  run(st, 6, { each: () => of(st, 'hunter').length < 2 }); of(st, 'hunter').forEach(h => { h.hp = 0; });
  run(st, 12, { each: () => { if (bars.mode === OPEN) open += DT; if (open > 0 && bars.mode === 'rattle') return false; } });
  assert.ok(open > 4 && open < 8, `they hung open for ${open.toFixed(1)}s`);
});

test('while the bars hang open it backs a little away from the ship, slowly and no further than three hundred, and does not spit', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }), bars = cold(st, 'bars');
  run(st, 6, { each: () => of(st, 'hunter').length < 2 }); of(st, 'hunter').forEach(h => { h.hp = 0; }); run(st, .2); st.blobs.length = 0;
  Object.assign(dark, { x: st.lv.boss.x, y: st.lv.boss.y - 96, vx: 0, vy: 0 }); sail(st, { x: dark.x, y: dark.y + 200 });   // open water behind it
  let far = 0; const from = apart(dark, st.ship), heard = names(run(st, 4, { each: () => { far = Math.max(far, apart(dark, st.ship)); return bars.mode === OPEN; } }));
  assert.ok(!heard.includes('spit')); assert.ok(far > from + 30, `it was ${from.toFixed(0)} away and got no further than ${far.toFixed(0)}`); assert.ok(far < 320, `it got ${far.toFixed(0)} away`);
});

test('while its guards fly it spits at the ship from behind the bars, one at a time, and its mouth glows for a second first', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }); let glow = 0, spits = 0, most = 0;
  run(st, 16, { each: events => { if (dark.mouth > 0) glow += DT; const n = names(events).filter(e => e === 'spit').length; if (n) { spits += n; most = Math.max(most, st.blobs.length); st.blobs.length = 0; } } });
  assert.ok(spits >= 3, `it spat ${spits} times`); assert.equal(most, 1); assert.ok(glow / spits >= .9, `its mouth glows ${(glow / spits).toFixed(2)}s for each`);
});

test('the bars shot off, the last share is free once it has reeled: bare, it throws fans of five and sends wisps, and any shot hurts it', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }); cold(st, 'bars').hp = 0; const heard = run(st, .05);
  assert.deepEqual(heard.filter(e => e.e === 'phase').map(e => e.p), [4]); damageEnemy(st, dark, 500, dark.x, dark.y); assert.equal(dark.hp, D.hp * D.floor);
  run(st, .2); assert.notEqual(dark.mode, 'stun'); let fan = 0, glow = 0, spits = 0, wisps = 0;
  run(st, 12, { each: events => { if (dark.mouth > 0) glow += DT; wisps = Math.max(wisps, of(st, 'wisp').length); if (names(events).includes('spit')) { spits++; fan = Math.max(fan, st.blobs.length); st.blobs.length = 0; } } });
  assert.equal(fan, 5); assert.ok(spits >= 4, `${spits} fans in twelve seconds`); assert.ok(glow / spits >= .9, 'no warning before a fan'); assert.ok(wisps >= 1 && wisps <= 3, `${wisps} wisps at once`);
  st.enemies = st.enemies.filter(e => e === dark); st.blobs.length = 0; Object.assign(dark, { x: st.lv.boss.x, y: st.lv.boss.y - 96, mode: '', sink: 0 });   // nothing in the way of the shot, and it is not stepping through the dark
  assert.deepEqual(shoot(st, dark), ['spark']); assert.ok(dark.hp < D.hp * D.floor);
});

test('it is quicker at the end than at the start: bare, it throws more often than it ever charged', () => {
  const gaps = (off, what) => { const { st } = crown({ off }), at = []; run(st, 24, { each: events => { if (names(events).includes(what)) at.push(st.time); st.blobs.length = 0; } }); return (at.at(-1) - at[0]) / (at.length - 1); };
  const charges = gaps([], 'lunge'), fans = gaps(WORN.slice().reverse(), 'spit'); assert.ok(fans < charges * .6, `a charge every ${charges.toFixed(1)}s, a fan every ${fans.toFixed(1)}s`);
});

// the Big Dark in a corner of the crown with the ship's shield in its face: it has the bark on two sides and cannot slide away
function cornered(made) {
  const { st, dark } = made, corner = { x: 8 * 96 + 63, y: 3 * 96 + 63 };
  Object.assign(dark, corner, { vx: 0, vy: 0, cool: 9 }); sail(st, { x: corner.x + 71, y: corner.y + 71 }); st.ship.shieldA = -Math.PI * .75; return made;
}

test('held in a corner by the shield it cannot be kept there: after a second it slips into the dark, and steps out somewhere else', () => {
  const { st, dark } = cornered(crown({ off: ['shell', 'maw', 'bars'] })); let slipped = false, held = 0;
  run(st, 4, { each: () => { st.ship.shieldA = -Math.PI * .75; if (dark.mode === 'blink') { slipped = true; return false; } held += DT; } });
  assert.ok(slipped, `it was held for ${held.toFixed(1)}s and never got away`); assert.ok(held > .9 && held < 2.5, `it was held for ${held.toFixed(1)}s`);
  run(st, 1.2); assert.notEqual(dark.mode, 'blink'); assert.ok(apart(dark, st.ship) > 180, 'it stepped out on top of the ship'); assert.ok(!solidAt(st, dark.x, dark.y));
});

test('reeling, it does not slip away from a crew that has it in a corner', () => {
  const made = crown({ off: ['shell', 'maw'] }), { st, dark } = made; cold(st, 'bars').hp = 0; run(st, .05); assert.ok(dark.reel > 0); cornered(made);
  run(st, 2.5, { each: () => { st.ship.shieldA = -Math.PI * .75; assert.notEqual(dark.mode, 'blink'); } });
});

// the heart is open and has come to rest, with the ship held well away from it
function heartOpen(opts) {
  const made = crown({ off: ['shell', 'maw', 'bars'], ...opts }), { st, dark } = made; dark.hp = 0; run(st, .1); assert.equal(dark.mode, 'heart');
  sail(st, { x: st.arena.x, y: st.arena.y + 400 }); run(st, 1.2); dark.cool = 1; return made;
}
// the lantern held in the middle of the heart, whatever blows. `shield`: turned to the breath as it gathers, or left as it is. Stops when the sea is no longer in play
function heldIn(st, dark, seconds, { shield = false, each } = {}) {
  sail(st, { x: dark.x, y: dark.y });
  return run(st, seconds, { each: events => { const mote = st.blobs[0]; if (shield && mote) st.ship.shieldA = Math.atan2(mote.y - st.ship.y, mote.x - st.ship.x); if (each) each(events); return st.phase === 'play'; } });
}
// two hands at the heart for real: one flies the lantern in and holds it there; the other, if there is one, turns the shield to the breath as it gathers
function carriedIn(st, dark, seconds, { shield = true, stir = 0 } = {}) {
  st.ship.inv = 0; st.crew[0].station = STATION.HELM; st.crew[1].station = shield ? STATION.SHIELD : -1; st.crew[1].travel = 0; const heard = [];
  for (let i = 0; i < seconds * 60 && st.phase === 'play'; i++) {
    const d = apart(dark, st.ship), push = Math.min(1, d / 40), round = i / 60 * stir, stirs = stir && d < 25;   // `stir`: once inside, the helm goes round and round, so many radians a second, and the bow with it
    const helm = stirs ? { x: Math.cos(round) * .6, y: Math.sin(round) * .6, h: 0, d: 0 } : d > 3 ? { x: (dark.x - st.ship.x) / d * push, y: (dark.y - st.ship.y) / d * push, h: 0, d: 0 } : still;
    const mote = st.blobs[0], turn = shield && mote ? { x: mote.x - st.ship.x, y: mote.y - st.ship.y, h: 0, d: 0 } : still;
    step(st, [helm, turn], DT); st.scene.length = 0; heard.push(...st.events); st.events.length = 0;
  }
  return heard;
}

test('spent, it leaves a heart in the middle of the crown, and everything else of the Dark goes with its strength: no guard flies on, and none comes', () => {
  const { st, dark } = crown({ off: ['shell', 'maw'] }); run(st, 8, { each: () => of(st, 'hunter').length < 2 }); assert.equal(of(st, 'hunter').length, 2);
  dark.hp = 0; const heard = names(run(st, .1)); assert.ok(heard.includes('bossheart')); assert.equal(dark.mode, 'heart'); assert.equal(st.bossDead, false);
  sail(st, { x: st.arena.x, y: st.arena.y + 400 }); run(st, 1.5);
  assert.deepEqual(st.enemies.map(e => e.type), ['boss']); assert.ok(apart(dark, st.arena) < 6, `it came to rest ${apart(dark, st.arena).toFixed(0)} from the middle`);
  run(st, 12, { each: () => assert.deepEqual(st.enemies.map(e => e.type), ['boss']) });
});

test('a ship that keeps away from the heart is left alone: its breath does not gather for a lantern more than three hundred and thirty off, with the shield wherever it was left', () => {
  const { st, dark } = heartOpen(); st.ship.inv = 0; st.ship.shieldA = Math.PI / 2;   // turned away from the heart
  sail(st, { x: dark.x, y: dark.y + 360 }); const far = names(run(st, 12));
  assert.ok(!far.includes('gather') && !far.includes('hurt'), 'it blew at a ship that was keeping away'); assert.equal(st.ship.light, 5);
  sail(st, { x: dark.x, y: dark.y + 300 }); const near = names(run(st, 4));
  assert.ok(near.includes('gather'), 'it did not blow at a ship that came nearer');
});

test('nothing comes out of the dark while the heart is open: not the wisps that wander every sea, and not one that was already on its way', () => {
  const { st } = heartOpen(); st.ambientT = .5; st.queue.push({ type: 'wisp', t: .2 });
  let others = 0; run(st, 25, { each: () => { others = Math.max(others, st.enemies.filter(e => !e.heart).length); } });
  assert.equal(others, 0, 'something came');
});

test('its breath gathers for a second on one side before it blows: five motes hang there, then come at the lantern together', () => {
  const { st, dark } = heartOpen(); let gathered = null, blown = null, struck = null, clock = 0, hung = [];
  heldIn(st, dark, 6, { each: events => {
    clock += DT; const e = names(events);
    if (e.includes('gather') && gathered === null) { gathered = clock; hung = st.blobs.map(b => ({ b, x: b.x, y: b.y })); }
    if (gathered !== null && blown === null && e.includes('spit')) { blown = clock; for (const h of hung) assert.ok(apart(h, h.b) < 15, 'a mote did not hang where it gathered'); }
    if (blown !== null && struck === null && st.blobs.some(b => apart(b, st.ship) < 60)) struck = clock;
  } });
  assert.ok(gathered !== null && blown !== null && struck !== null, 'it never blew'); assert.equal(hung.length, 5);
  for (const h of hung) { assert.ok(apart(h, st.ship) > 120, 'a mote gathered on top of the lantern'); assert.ok(turnOf(bearing(st.ship, h), bearing(st.ship, hung[2])) < .45, 'the motes did not gather on one side'); }
  assert.ok(blown - gathered >= 1 && blown - gathered <= 1.5, `it gathered for ${(blown - gathered).toFixed(2)}s`); assert.ok(struck - gathered >= 1.4, `it was on the lantern ${(struck - gathered).toFixed(2)}s after it began to gather`);
});

test('it blows from the side the shield is not on: a shield left where it was stops none of it, and each breath that gets through costs a light and starts the heart again', () => {
  for (const left of [0, 2, -2.4]) {
    const { st, dark } = heartOpen(); st.ship.inv = 0; st.ship.shieldA = left; let most = 0, after = null;
    const heard = names(heldIn(st, dark, 14, { each: events => { most = Math.max(most, dark.heartT); if (names(events).includes('hurt')) after = 0; else if (after === 0) { after = dark.heartT; } st.ship.light = 5; } }));
    assert.equal(st.phase, 'play', 'the heart was filled with nobody at the shield'); assert.ok(!heard.includes('block'), 'the shield, left where it was, stopped some');
    assert.ok(heard.filter(e => e === 'hurt').length >= 4, 'the breath hardly touched the lantern'); assert.ok(most < 3, `the heart got to ${most.toFixed(1)}s`); assert.ok(after !== null && after < .1, 'a breath got through and the heart went on filling');
  }
});

test('a shield turned to the breath while it gathers takes all of it: the lantern is not hurt, and the heart fills', () => {
  const { st, dark } = heartOpen(); st.ship.inv = 0;
  const heard = names(heldIn(st, dark, 8, { shield: true }));
  assert.equal(st.phase, 'victory'); assert.equal(st.stats.hurt, 0); assert.ok(heard.filter(e => e === 'block').length >= 5, 'nothing was blown at the shield');
});

test('the breath carries a ship nobody steers out of the heart', () => {
  const { st, dark } = heartOpen(); sail(st, { x: dark.x, y: dark.y }); st.crew[0].station = -1;
  run(st, 5, { drift: true }); assert.ok(apart(dark, st.ship) > dark.r * .6 + 20, `it lay ${apart(dark, st.ship).toFixed(0)} from the middle`); assert.ok(dark.heartT < 1); assert.equal(st.phase, 'play');
});

test('the heart takes two: one alone at the helm never fills it, and with a second hand at the shield it is full in seconds with the lantern unhurt', () => {
  const alone = heartOpen(); carriedIn(alone.st, alone.dark, 40, { shield: false }); assert.equal(alone.st.phase, 'play', 'one alone filled the heart');
  const pair = heartOpen(), heard = names(carriedIn(pair.st, pair.dark, 15)); assert.equal(pair.st.phase, 'victory'); assert.equal(pair.st.stats.hurt, 0); assert.ok(heard.includes('block'));
});

test('the heart cannot be stolen between breaths: whenever one alone comes in, and from however far, the breath is on the lantern before the heart is full', () => {
  const stolen = [];
  for (const from of [400, 320, 240, 160]) for (let wait = 0; wait < 3; wait += .1) {
    const { st, dark } = heartOpen(); sail(st, { x: dark.x, y: dark.y + from }); st.ship.light = 5; dark.cool = wait; dark.gust = null; st.blobs.length = 0;
    carriedIn(st, dark, 14, { shield: false }); if (st.phase !== 'play') stolen.push(`${from} off, ${wait.toFixed(1)}s into its rest`);
  }
  // and a crew that was on top of it when its strength went
  for (const from of [110, 150, 200]) {
    const { st, dark } = crown({ off: ['shell', 'maw', 'bars'] }); sail(st, { x: dark.x, y: dark.y + from }); dark.hp = 0; run(st, .05); assert.equal(dark.mode, 'heart');
    carriedIn(st, dark, 14, { shield: false }); if (st.phase !== 'play') stolen.push(`${from} off as it opened`);
  }
  assert.deepEqual(stolen, []);
});

test('a hand on the shield is never outrun by the breath: however the helm swings the bow, the motes stay where they gathered for a shield that is being turned', () => {
  for (const stir of [0, 3, 6, 9]) {
    const { st, dark } = heartOpen(); carriedIn(st, dark, 20, { stir });
    assert.equal(st.phase, 'victory', `with the bow going round at ${stir} the heart was not filled`); assert.equal(st.stats.hurt, 0, `with the bow going round at ${stir} the lantern was hurt ${st.stats.hurt} times`);
  }
});

test('one alone gets nothing by swinging the bow: the breath rides round with a shield nobody is turning', () => {
  for (const stir of [3, 6, 9, 12]) { const { st, dark } = heartOpen(); carriedIn(st, dark, 30, { shield: false, stir }); assert.equal(st.phase, 'play', `going round at ${stir}, one alone filled the heart`); }
});

test('a ship that goes dark at the heart wakes at the edge of the crown and finds the heart still open: nothing the Dark wore comes back', () => {
  const { st, dark } = heartOpen(); st.ship.inv = 0; st.ship.light = 0; const said = [];
  const heard = run(st, .05, { drift: true, each: events => { said.push(...events.filter(e => e.e === 'say').map(e => e.id)); } });
  assert.deepEqual(heard.filter(e => e.e === 'dark').map(e => e.ring), [3]); assert.ok(!said.includes('gate_again'), 'the crew was told it was whole again');
  assert.equal(st.enemies.find(e => e.type === 'boss'), dark); assert.equal(dark.mode, 'heart'); assert.equal(dark.heartT, 0); assert.equal(colds(st).length, 0); assert.equal(st.arenaClosed, true);
  assert.ok(!solidAt(st, st.ship.x, st.ship.y)); assert.ok(apart(st.ship, st.arena) <= st.arena.r, 'it woke outside the ring'); assert.equal(st.ship.light, 5);
  carriedIn(st, dark, 20); assert.equal(st.phase, 'victory');
});

test('a copilot beside a player who flies the lantern in goes to the shield and keeps the breath off', () => {
  const { st, dark } = heartOpen(); st.ship.inv = 0; st.crew[0].station = STATION.HELM; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset();
  for (let i = 0; i < 45 * 60 && st.phase === 'play'; i++) {
    const d = apart(dark, st.ship), push = Math.min(1, d / 40), two = copilot.update(st, DT);
    step(st, [d > 3 ? { x: (dark.x - st.ship.x) / d * push, y: (dark.y - st.ship.y) / d * push, h: 0, d: 0 } : still, { ...two, h: 1, d: 0 }], DT); st.scene.length = 0; st.events.length = 0;
  }
  assert.equal(st.phase, 'victory', `the heart was not filled: the copilot was at station ${st.crew[1].station}`); assert.ok(st.stats.dark === 0);
});

test('a copilot takes the helm for a player at the shield, carries the lantern in and holds it there', () => {
  const { st, dark } = heartOpen(); st.ship.inv = 0; st.crew[0].station = STATION.SHIELD; st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset();
  for (let i = 0; i < 45 * 60 && st.phase === 'play'; i++) {
    const mote = st.blobs[0], two = copilot.update(st, DT);
    step(st, [mote ? { x: mote.x - st.ship.x, y: mote.y - st.ship.y, h: 0, d: 0 } : still, { ...two, h: 1, d: 0 }], DT); st.scene.length = 0; st.events.length = 0;
  }
  assert.equal(st.phase, 'victory', `the heart was not filled: the ship lay ${apart(dark, st.ship).toFixed(0)} from it`); assert.ok(st.stats.dark === 0);
});

test('a shot that leaves fire in the heart ends nothing: from far off the crew cannot burn it out, with fire or with barbs', () => {
  const { st, dark } = heartOpen(), d = apart(dark, st.ship);
  st.bullets.push({ id: st.nextId++, x: st.ship.x, y: st.ship.y - d + dark.r + 40, vx: 0, vy: -580, life: 1, a: 0, k: 'flak', tier: 1, dmg: 1 });   // a Shale light, which sets what it strikes burning
  run(st, .3); dark.barb = 3; dark.barbCt = 3;
  run(st, 5, { each: () => st.phase === 'play' });
  assert.equal(st.phase, 'play', 'the game ended with the lantern nowhere near the heart'); assert.equal(st.bossDead, false); assert.equal(dark.mode, 'heart');
});

test('what was burning it when its strength went does not burn on in the heart', () => {
  const { st, dark } = crown({ off: ['shell', 'maw', 'bars'] }); dark.burn = 4; dark.barb = 4; dark.hp = 0; run(st, .1); assert.equal(dark.mode, 'heart');
  sail(st, { x: dark.x, y: dark.y + 250 }); const heard = names(run(st, 3, { each: () => st.phase === 'play' }));
  assert.equal(st.phase, 'play'); assert.ok(!heard.includes('ember'), 'embers still rose from the heart'); assert.ok(!(dark.burn > 0) && !(dark.barb > 0));
});

test('when the heart is full there is the ending and nothing else: no word of a nest, no gem, no pop, and nothing of the Dark left standing', () => {
  const { st, dark } = heartOpen(), said = [];
  const heard = heldIn(st, dark, 8, { shield: true, each: events => { said.push(...events.filter(e => e.e === 'say').map(e => e.id)); } });
  assert.equal(st.phase, 'victory'); assert.ok(names(heard).includes('bossdead'));
  for (const wrong of ['nest', 'gem', 'pop', 'complete']) assert.ok(!names(heard).includes(wrong), `"${wrong}" was heard over the ending`);
  assert.ok(!said.includes('nest'), 'the Keeper said the nest was open'); assert.equal(st.nestOpen, false); assert.equal(st.drops.length + st.hold.length, 0, 'a gem fell');
  assert.ok(names(heard).includes('heart'), 'the heart filled without a sound of its own');
  run(st, .05); assert.equal(st.enemies.length, 0, 'something of the Dark still stood');
});

test('struck down with its cold things still on, it leaves the heart all the same, and they fall away', () => {
  const { st, dark } = crown(); dark.hp = 0; run(st, .2); assert.equal(dark.mode, 'heart'); assert.equal(colds(st).length, 0);
});

test('a ship that goes dark in the crown comes back to it whole, with all three cold things on', () => {
  const { st } = crown({ off: ['shell'] }); st.ship.inv = 0; st.ship.light = 0; run(st, .05, { drift: true });
  const dark = st.enemies.find(e => e.type === 'boss'); assert.equal(dark.hp, D.hp); assert.equal(dark.lurk, true); assert.deepEqual(colds(st).map(e => e.job), WORN);
  assert.equal(st.arenaClosed, false); assert.ok(!solidAt(st, st.ship.x, st.ship.y)); assert.ok(st.ship.y > st.arena.y + st.arena.r, 'it woke inside the ring');
  sail(st, { x: dark.x, y: dark.y + 380 }); run(st, 1.6); assert.equal(st.arenaClosed, true); assert.deepEqual(shoot(st, dark), ['clank']);
});

test('the other devices are told what it still wears, and which of them is open', () => {
  const { st, dark } = dragging(250);
  const seen = view => ({ worn: view.enemies.filter(e => e.type === 'cold').map(e => [e.job, e.mode, e.hpf]), open: !!view.enemies.find(e => e.type === 'boss').crack });
  const guest = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
  const want = { worn: [['bars', 'hide', 1], ['maw', OPEN, 1]], open: true };
  assert.deepEqual(seen(hostView(st)), want); assert.deepEqual(seen(guest), want); assert.ok(dark.crack > 0);
});

test('while it rears, every device is shown the way it is going to charge, and not after it has gone', () => {
  const { st, dark } = crown(), shell = cold(st, 'shell'); run(st, 6, { each: () => dark.mode !== 'windup' });
  run(st, .5); assert.equal(dark.mode, 'windup');
  const guest = guestView({ lv: st.lv, snaps: [{ s: JSON.parse(JSON.stringify(snapshot(st))), at: 0, t: 0 }] }, 0);
  for (const view of [hostView(st), guest]) {
    const seen = view.enemies.find(e => e.type === 'cold' && e.job === 'shell'), way = Math.atan2(st.ship.y - dark.y, st.ship.x - dark.x);
    assert.ok(seen.mouth > .3, `its shell is raised by ${seen.mouth}`); assert.ok(Math.abs(seen.face - way) < .15, `it points ${seen.face}, and the ship is ${way}`);
  }
  run(st, 1.2, { each: () => dark.mode !== 'stun' && dark.mode !== '' }); run(st, .3); assert.ok(!(shell.mouth > .05), 'its shell still points');
});

// the copilot beside one person, who is at the helm and does nothing
function withCopilot(st, station, seconds) {
  st.crew[0].station = STATION.HELM; st.crew[1].station = station; st.crew[1].travel = 0; copilot.reset(); let push = still;
  run(st, seconds, { each: () => { push = copilot.update(st, DT); } }); return push;
}
const towards = (st, aim, e) => (aim.x * (e.x - st.ship.x) + aim.y * (e.y - st.ship.y)) / (apart(e, st.ship) * (Math.hypot(aim.x, aim.y) || 1));

test('a copilot at a light goes to the shield when it rears, and turns the shield to meet the charge', () => {
  const { st, dark } = crown(); dark.cool = 0; st.ship.inv = 0; st.ship.shieldA = Math.PI / 2;   // the shield is turned away from it
  st.crew[1].station = STATION.FRONT_LIGHT; st.crew[1].travel = 0; copilot.reset(); let cracked = false;
  for (let i = 0; i < 10 * 60 && !cracked; i++) { const two = copilot.update(st, DT); step(st, [still, { ...two, h: 1, d: 0 }], DT); st.scene.length = 0; st.events.length = 0; cracked = cold(st, 'shell').mode === OPEN; }
  assert.ok(cracked, 'the copilot never met a charge with the shield');
});

test('a copilot at the helm stands no further from it than the lights aboard can reach: with Stone in them it brings the ship close enough for a Stone shot to land', () => {
  const stands = gem => {
    const { st, dark } = crown(); if (gem) st.gems[STATION.FRONT_LIGHT] = st.gems[STATION.BACK_LIGHT] = gem;
    sail(st, { x: dark.x, y: dark.y + 420 }); const to = copilot.standOff(st, dark); assert.equal(to.why, 'boss');
    const L = lightOf(gem ? gem.k : ''), shot = L.speed * upTo(L.life, gTier(gem));   // how far a shot of these lights flies
    return { far: apart(dark, to), shot, r: dark.r };
  };
  const plain = stands(null), stone = stands({ k: 'metal', tier: 1 });
  assert.equal(Math.round(plain.far), 330, 'plain lights reach it from where it always stood');
  assert.ok(stone.shot < 150, 'Stone is the short light'); assert.ok(stone.far < stone.shot + stone.r, `with Stone it would stand ${stone.far.toFixed(0)} off, and a Stone shot flies ${stone.shot.toFixed(0)}`);
  assert.ok(stone.far > stone.r + 30 + 50, 'and not so close that its body is on the ship');
});

test('a copilot at a light shoots into the maw when it opens, though a mine is nearer', () => {
  const { st, dark } = dragging(250);
  st.ship.a = -Math.PI / 2; st.enemies.filter(e => e.type === 'mine').forEach(m => Object.assign(m, { x: st.ship.x + 120, y: st.ship.y - 60 }));
  const aim = withCopilot(st, STATION.FRONT_LIGHT, .8); assert.ok(towards(st, aim, dark) > .97, 'not at the open maw');
});

test('a copilot at the helm lets the maw drag the ship near, holds it there against the drag so that the maw parts, and keeps it out of the bite and off the mines', () => {
  const { st } = crown({ off: ['shell'] }), maw = cold(st, 'maw'); st.ship.inv = 0; st.crew[0].station = STATION.FRONT_LIGHT; st.crew[1].station = STATION.HELM; st.crew[1].travel = 0; copilot.reset();
  let open = 0; const had = st.ship.light;
  for (let i = 0; i < 16 * 60; i++) { const two = copilot.update(st, DT); step(st, [still, two], DT); st.scene.length = 0; st.events.length = 0; if (maw.mode === OPEN) open += DT; }
  assert.ok(open > 3, `in sixteen seconds the maw was open for ${open.toFixed(1)}s`); assert.equal(st.ship.light, had, 'it let the ship be bitten');
});
