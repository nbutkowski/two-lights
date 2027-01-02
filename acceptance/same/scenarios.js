/* Each runs in the page, on a puppet. They are not tests of anything being right: they are ways to make as much of the game happen as possible.
   tick(n) plays n sixtieths of a second. A scenario must use only what every version has: the page, and window.__ls */
const LOADOUTS = [
  [null, null, null, null],
  [['ember', 1], ['metal', 1], ['ember', 1], ['mire', 1]], [['metal', 2], ['mire', 2], ['metal', 3], ['ember', 2]], [['mire', 3], ['ember', 3], ['mire', 1], ['metal', 3]],
  [['phoenix', 2], ['net', 2], ['flare', 2], ['barnacle', 2]], [['caltrops', 2], ['flare', 3], ['flak', 2], ['gut', 2]], [['comet', 2], ['flak', 3], ['net', 3], ['forge', 2]],
  [['phoenix', 3], ['net', 3], ['ember', 2], ['gut', 3]], [['comet', 3], ['metal', 2], ['flare', 2], ['barnacle', 3]],
];
const MIX = { barnacle: ['metal', 'mire'], gut: ['ember', 'mire'], forge: ['ember', 'metal'], phoenix: ['ember', 'mire'], caltrops: ['metal', 'mire'], comet: ['ember', 'metal'], net: ['metal', 'mire'], flare: ['ember', 'mire'], flak: ['ember', 'metal'] };
const gems = L => L.map(g => g ? { k: g[0], tier: g[1], mix: MIX[g[0]] ? { [MIX[g[0]][0]]: g[1] - 1, [MIX[g[0]][1]]: 1 } : undefined } : null);
const save = (idx, L, more) => ({ idx, lay: 2, gems: gems(LOADOUTS[L]), hold: ['ember', 'mire'], log: {}, when: 1, ...more });

// shared by the scenarios that need them; sent to the page as text
const HELP = `
  const ls = window.__ls, $ = id => document.getElementById(id), { tick } = puppet;
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const press = id => { const b = typeof id === 'string' ? $(id) : id; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1 })); b.click(); };
  const open = async () => { for (const [s, b] of [['s-howto', 'btn-howto-skip'], ['s-cut', 'btn-cut-skip'], ['s-refit', 'btn-refit-done']]) if (!$(s).hidden) press(b); await tick(2); };
  const put = (x, y) => { const s = ls.state.ship; s.x = x + 3; s.y = y + 5; s.vx = s.vy = 0; };
  const setStatus = (firefly, n) => { firefly['status' in firefly ? 'status' : 'st'] = n; };   // it was called st before
  // fly about, trading stations and dashing, for n seconds
  const play = async (n, every) => { for (let i = 0; i < n * 2; i++) { ls.setInput(0, r() * 2 - 1, r() * 2 - 1, r() < .8, r() < .4); if (i % 4 === 0) ls.station(0, Math.floor(r() * 4)); if (every) every(i); if (i % 6 === 5) ls.talkSkip(); await tick(30); await open(); } };
  const places = lv => [...lv.waves, ...lv.gems, ...lv.beacons.map(b => ({ x: b.x, y: b.y + 110 })), ...lv.cages.map(c => ({ x: c.x, y: c.y + 100 })), ...lv.spores, ...lv.lurkers, ...lv.moss, ...lv.statics.map(z => ({ x: z.x, y: z.y + 150 })), ...lv.checkpoints, ...lv.fireflies, ...lv.curCells.filter((_, i) => i % 9 === 0).map(c => ({ x: (c.c + .5) * 96, y: (c.r + .5) * 96 })), ...lv.doors.map(d => ({ x: (d.c + .5) * 96, y: (d.r + 1.5) * 96 }))];
`;
const scenarios = [];
const add = (name, saved, body, address = '') => scenarios.push({ name, saved, address, run: HELP + body });

// every sea: from place to place, being shot at and shooting, with the copilot
for (let i = 0; i < 5; i++) add(`sea ${i + 1}, everywhere`, save(i, 1 + i), `
  press('btn-solo'); await open(); const at = places(ls.state.lv).sort(() => r() - .5);
  await play(75, k => { if (k % 3 === 0 && at.length && ls.state.phase === 'play') { const p = at.pop(); put(p.x, p.y); } if (k % 40 === 39) ls.state.beacon.fill(1); });`);
// every sea with nobody steering: the copilot flies, the player only shoots
for (let i = 0; i < 5; i++) add(`sea ${i + 1}, the copilot flies`, save(i, 0), `
  press('btn-solo'); await open(); ls.station(0, 1); ls.state.ship.inv = 1e6; for (let k = 0; k < 120; k++) { ls.setInput(0, r() * 2 - 1, r() * 2 - 1, 1, 0); await tick(30); ls.talkSkip(); await open(); }`);
// every guardian, wounded little by little so that each phase has its time
for (let i = 0; i < 5; i++) add(`guardian ${i + 1}`, save(i, 4 + i % 5), `
  press('btn-solo'); await open(); await tick(260); ls.talkSkip(); ls.boss(); const A = ls.state.arena; put(A.x, A.y + 400); await tick(60);
  await play(90, k => { const s = ls.state, b = s.enemies.find(e => e.type === 'boss'); if (k % 50 < 25) s.ship.inv = 1; if (k % 9 === 0 && s.phase === 'play') { const q = r() * 6.28; put(A.x + Math.cos(q) * 420, A.y + Math.sin(q) * 420); }
    if (b && k % 2 === 0 && !b.lurk) { if (b.heart) put(b.x, b.y); else b.hp = Math.min(b.hp, b.hp - 1); } if (b && k === 60) b.hp *= .45; if (b && k === 110) b.hp = Math.min(b.hp, 20); if (b && k === 150 && !b.heart) b.hp = 0; if (k === 172 && ls.state.nestOpen) put(s.lv.nestC.x, s.lv.nestC.y); });`);
// every kind of gem against every kind of shadow
LOADOUTS.forEach((_, L) => add(`gems ${L}, every shadow`, save(L % 5, L), `
  press('btn-solo'); await open(); await tick(200); const all = ['wisp', 'hunter', 'spitter', 'magpie', 'spore', 'mine', 'wisp', 'hunter', 'barnacle', 'carapace', 'siphon', 'brood', 'whirl', 'lurker', 'husk'];
  ls.state.ff.slice(0, 4).forEach(f => setStatus(f, 1)); await play(60, k => { const s = ls.state; if (k % 3 === 0 && s.enemies.length < 25) s.queue.push({ type: all[(k / 3) % all.length], t: 0 }); if (k % 30 === 0) s.ship.light = 5; if (k % 7 === 0) ls.station(0, 3); });`));
// the last screens
add('the ending', save(4, 1, { log: { 0: { t: 1, h: 0, d: 0, s: 1, k: 1, x: 0, f: 1, n: 1 }, 1: { t: 1, h: 3, d: 2, s: 20, k: 1, x: 0, f: 1, n: 1 }, 2: { t: 1, h: 0, d: 0, s: 1, k: 1, x: 0, f: 1, n: 1 }, 3: { t: 1, h: 0, d: 4, s: 1, k: 1, x: 0, f: 1, n: 1 } } }), `
  press('btn-solo'); await open(); await tick(200); ls.boss(); const A = ls.state.arena; put(A.x, A.y + 300); await tick(90);
  for (let k = 0; k < 40 && ls.state.phase === 'play'; k++) { const b = ls.state.enemies.find(e => e.type === 'boss'); ls.state.ship.inv = 9; if (b && b.heart) put(b.x, b.y); else if (b) b.hp = 0; await tick(20); }
  for (let k = 0; k < 60; k++) { await tick(30); ls.talkSkip(); if (!$('s-cut').hidden) press('s-cut'); if (!$('s-end').hidden) break; } await tick(20); press('btn-again'); await tick(60); await open(); await tick(60);`);
// a sea finished the proper way: the last firefly, the guardian, the nest, the tally and its diamonds, the scene, the refit, the next sea
for (const i of [0, 1, 2, 3]) add(`sea ${i + 1}, crossed`, save(i, i + 1, i % 2 ? {} : { gems: gems(LOADOUTS[0]) }), `
  press('btn-solo'); await open(); await tick(230); ls.talkSkip(); const s = ls.state; s.ship.inv = 1e6; s.stats.hurt = ${i}; s.stats.dark = ${i}; s.stats.swaps = ${i * 5}; s.cages.forEach(c => { c.hp = .1; });
  s.ff.forEach((f, k) => { if (k) setStatus(f, 1); }); put(s.ff[0].x, s.ff[0].y); setStatus(s.ff[0], 0); await tick(500); ls.talkSkip(); if (s.arena) put(s.arena.x, s.arena.y + 300); await tick(90);
  for (let k = 0; k < 30 && !s.bossDead; k++) { const b = s.enemies.find(e => e.type === 'boss'); if (b) b.hp = (s.sea === 'night-sea' || s.idx === 3) ? Math.min(b.hp, 30) : 0; await tick(20); } await tick(100); ls.talkSkip(); await tick(200); ls.talkSkip(); if (s.nestOpen) put(s.lv.nestC.x, s.lv.nestC.y); await tick(120);
  if (!$('rate').hidden) document.querySelectorAll('#rate button')[3].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); for (let k = 0; k < 90 && ls.state === s; k++) { await tick(30); ls.talkSkip(); }
  for (let k = 0; k < 60 && !$('s-cut').hidden; k++) { press('s-cut'); await tick(12); } await tick(120); await open(); await tick(60);`);
// every gem into every station, over and over: combos, a third kind, a full station, a full hold; and out again by the refit screen
add('fitting', null, `
  press('btn-solo'); await open(); await tick(20); const K = ['ember', 'metal', 'mire'];
  for (let i = 0; i < 90; i++) { const s = ls.state; while (s.hold.length < 3) s.hold.push(K[Math.floor(r() * 3)]); ls.fit(s.hold[Math.floor(r() * s.hold.length)], Math.floor(r() * 4)); await tick(8); if (i % 6 === 5) { press('btn-menu'); press('btn-refit'); await tick(2); const chips = document.querySelectorAll('#s-refit .rchips .chip'); if (chips.length) press(chips[Math.floor(r() * chips.length)]); await tick(2); const held = document.querySelector('#refit-hold .chip'); if (held) { press(held); await tick(2); press(document.querySelectorAll('.rrow')[i % 4]); } await tick(2); press('btn-refit-done'); } }`);
// a sea picked up half way
add('picking a sea back up', save(3, 6, { cps: [1, 0, 1], ff: [1, 1, 0, 1], waves: [1, 1], beacon: [1, .5], latch: { o: 1 }, doorOpen: { u: true }, gemTaken: [1], cages: [1, 0], fog: { c: 1, s: 'AAAA' } }), `press('btn-solo'); await open(); await play(20); press('btn-menu'); press('btn-leave'); await tick(5); press('btn-solo'); await play(5);`);
// buttons, keys and thumbs
add('menus, keys and thumbs', null, `
  press(document.querySelectorAll('.slot')[1]); press('btn-solo'); await tick(30); press('btn-howto-skip'); await tick(60); for (let k = 0; k < 40 && !$('s-cut').hidden; k++) { press('s-cut'); await tick(15); }
  const key = (type, k) => window.dispatchEvent(new KeyboardEvent(type, { key: k })), c = $('c'), point = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y }));
  for (const k of ['d', 's', 'ArrowLeft', 'w']) { key('keydown', k); await tick(40); key('keyup', k); } for (const k of ['2', '3', '4', '1', ' ', 'Shift', 'Escape', 'Enter']) { key('keydown', k); await tick(20); key('keyup', k); }
  ls.state.hold.push('ember', 'metal', 'mire'); await tick(3); for (const s of [0, 0, 1]) { press(document.querySelector('#hold .gem')); await tick(2); press(document.querySelectorAll('.st')[s]); await tick(30); }
  for (const steer of [0, 1]) { point('pointerdown', 5, 150, 400); await tick(5); for (let i = 0; i < 20; i++) { point('pointermove', 5, 150 + 60 * Math.cos(i / 3), 400 + 60 * Math.sin(i / 3)); if (i === 9) { point('pointerdown', 6, 300, 300); point('pointerup', 6, 300, 300); } await tick(6); } point('pointerup', 5, 150, 400); press('btn-menu'); await tick(5); press('btn-steer'); press('btn-music'); press('btn-cool'); press('btn-sound'); await tick(5); press('btn-resume'); await tick(30); }
  press('btn-menu'); press('btn-refit'); await tick(3); const chip = document.querySelector('#s-refit .chip'); if (chip) press(chip); await tick(3); const held = document.querySelector('#refit-hold .chip'); if (held) { press(held); await tick(3); press('btn-refit-drop'); } await tick(3); press('btn-refit-done');
  press('btn-menu'); press('btn-restart'); await tick(90); await open(); for (let i = 0; i < 4; i++) { press('btn-menu'); press('btn-skip'); await tick(330); ls.talkSkip(); await open(); }
  ls.state.hold.push('ember'); await tick(3); press(document.querySelector('#hold .gem')); await tick(3); press(document.querySelector('#hold .drop')); await tick(200);
  press('btn-menu'); press('btn-leave'); await tick(5); const x = () => document.querySelectorAll('.slot')[1].querySelector('.x'); if (x()) { press(x()); if (x()) press(x()); } await tick(5);`);

// two devices. The sea's side is played against a scripted partner, and what it sent is then played to the other side
const SEA = `await play(40, k => { const s = ls.state; guest({ t: 'in', x: r() * 2 - 1, y: r() * 2 - 1, h: 1, d: k % 5 === 0 }); if (k % 5 === 1) guest({ t: 'cmd', c: 'st', s: Math.floor(r() * 4) }); if (k % 11 === 3) guest({ t: 'cmd', c: 'fit', k: 'ember', s: k % 4 }); if (k === 30) guest({ t: 'cmd', c: 'pause' }); if (k === 32) guest({ t: 'cmd', c: 'resume' }); if (k === 34) guest({ t: 'cmd', c: 'refit' }); if (k === 36) guest({ t: 'cmd', c: 'refitdone' }); if (k === 50) { ls.boss(); const A = s.arena; put(A.x, A.y + 300); } if (k % 4 === 0) s.queue.push({ type: ['wisp', 'spitter', 'hunter', 'magpie'][k % 16 / 4], t: 0 }); if (k === 70) guest({ t: 'cmd', c: 'skip' }); });`;
const HOST = `press('btn-host'); await tick(5); const c = puppet.connection(), guest = m => c.fire('data', m); puppet.peer.fire('connection', c); c.fire('open'); guest({ t: 'hello', r: (await import('./content/releases.js').catch(() => ({ RELEASE: 0 }))).RELEASE }); await tick(5); await open(); ${SEA} c.close(); await tick(60); press('btn-wait-leave'); await tick(5);`;
const TV = `press('btn-tv-begin'); await tick(5); const c = puppet.connection(), d = puppet.connection(), guest = m => d.fire('data', m); puppet.peer.fire('connection', c); c.fire('open'); c.fire('data', { t: 'hello', r: (await import('./content/releases.js').catch(() => ({ RELEASE: 0 }))).RELEASE }); await tick(5); c.fire('data', { t: 'cmd', c: 'slot', i: 0 }); await tick(5); c.fire('data', { t: 'cmd', c: 'start' }); await tick(5); c.fire('data', { t: 'cmd', c: 'ready' }); await tick(60);
  puppet.peer.fire('connection', d); d.fire('open'); guest({ t: 'hello', r: (await import('./content/releases.js').catch(() => ({ RELEASE: 0 }))).RELEASE }); await tick(5); guest({ t: 'cmd', c: 'ready' }); await tick(5); ${SEA} d.close(); await tick(120); c.close(); await tick(30);`;
add('the host', save(1, 2), HOST); add('the TV', save(2, 7), TV, '?tv=1');
// given is what the version before sent, so both versions of a guest hear exactly the same
// what was sent before seas had ids names a sea by number, and a guest from after needs the id: give it both
const HEAR = `const SEAS = ['shallows', 'warrens', 'undertow', 'night-sea', 'heartwood']; const both = x => { if (!x || typeof x !== 'object') return; if (typeof x.idx === 'number' && x.sea === undefined) x.sea = SEAS[x.idx]; else if (x.sea) x.idx = SEAS.indexOf(x.sea); Object.values(x).forEach(both); }; given.forEach(g => both(g.m)); let i = 0; const c = puppet.peer.last, from = given[0].frame; for (let f = from; i < given.length; f++) { while (i < given.length && given[i].frame <= f) c.fire('data', given[i++].m); if (f % 40 === 0) { ls.setInput(HERE, r() * 2 - 1, r() * 2 - 1, 1, r() < .3); if (!$('s-howto').hidden) press('btn-howto-skip'); press(document.querySelectorAll('.st')[Math.floor(r() * 4)]); } if (f % 50 === 7) $('btn-dash').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); if (f % 120 === 60) $('c').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 4, clientX: 200, clientY: 420 })); if (f % 120 === 80) { ls.setInput(0, null); ls.setInput(1, null); $('c').dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 4, clientX: 240, clientY: 380 })); } if (f % 120 === 110) $('c').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 4 })); if (f % 700 === 650) { press('btn-menu'); await tick(2); press(f % 1400 === 650 ? 'btn-resume' : 'btn-refit'); } if (f % 210 === 0) ls.talkSkip(); if (f % 95 === 0 && !$('s-cut').hidden) press('s-cut'); if (f % 130 === 0) ls.talkTap(); await tick(1); }`;
add('the guest', null, `press('btn-join'); $('join-code').value = 'ABCD'; press('btn-join-go'); await tick(5); ${HEAR.replace('HERE', '1')}`); scenarios.at(-1).hears = 'the host';
add('a controller', null, `await tick(5); ${HEAR.replace('HERE', 'ls.mode === "ctrl" ? 0 : 1')}`, '?join=ABCD'); scenarios.at(-1).hears = 'the TV';
module.exports = scenarios;
