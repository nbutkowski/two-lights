const { test, expect } = require('../harness');

test('practice alone: the thumbstick steers and the copilot takes another station', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  await expect(p.$('.st[data-st="0"]')).toHaveClass(/mine/);
  const x0 = await p.sim(ls => ls.state.ship.x);
  await p.push(1, 0, () => p.until((ls, x) => ls.state.ship.vx > 100 && ls.state.ship.x > x + 40, x0));
  await p.until(ls => Math.hypot(ls.state.ship.vx, ls.state.ship.vy) < 40);
  await p.until(ls => ls.state.crew[1].station > 0);
});

test('a shield left at the bow is still at the bow after the ship turns', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  const apart = ls => { const s = ls.state.ship, turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); return { bow: turn(s.a, 0), shield: turn(s.shieldA, s.a) }; };
  expect((await p.sim(apart)).shield).toBeLessThan(.05);   // it starts at the bow, which points up the screen
  await p.push(1, 0, () => p.until(ls => { const s = ls.state.ship, turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); return turn(s.a, 0) < .1; }));
  expect((await p.sim(apart)).shield).toBeLessThan(.05);
});

test('a light shoots down a shadow', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  await p.tap('.st[data-st="1"]'); await expect(p.$('.st[data-st="1"]')).toHaveClass(/mine/);
  await p.sim(ls => { ls.setInput(1, 0, 0, 0, 0); ls.state.queue.push({ type: 'wisp', t: 0 }); });   // the copilot sits this one out
  // it comes from wherever the dice say, and one time in eighty that is behind rock it never gets round: put it in open water beside the ship
  await p.until(ls => { const s = ls.state, e = s.enemies.find(z => z.type === 'wisp'); if (e) { e.x = s.ship.x + 300; e.y = s.ship.y; } return !!e; });
  await p.until(ls => {
    const s = ls.state, e = s.enemies.find(z => z.type === 'wisp'); if (s.stats.kills > 0) return true;
    if (e) { const d = Math.hypot(e.x - s.ship.x, e.y - s.ship.y); ls.setInput(0, (e.x - s.ship.x) / d, (e.y - s.ship.y) / d, 1, 0); s.ship.a = Math.atan2(e.y - s.ship.y, e.x - s.ship.x); }
    return false;
  }, null, 30_000);
});

test('a gem goes from the hold to the helm, and the Dash button dashes', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.sim(ls => { ls.state.hold.push('ember'); });
  await p.tap('#hold .gem'); await p.tap('.st[data-st="0"]');
  await p.until(ls => ls.state.gems[0] && ls.state.gems[0].k === 'ember' && !ls.state.hold.length);
  await expect(p.$('#btn-dash')).toBeVisible(); await p.tap('#btn-dash');
  await p.until(ls => ls.state.stats.dashes === 1);
});

test('the pause menu holds the sea still', async ({ crew }) => {
  const p = await crew.solo(); await p.tap('#btn-menu'); await expect(p.$('#s-menu')).toBeVisible();
  const t = await p.sim(ls => ls.state.time); await p.page.waitForTimeout(500);
  expect(await p.sim(ls => ls.state.time)).toBe(t);
  await p.tap('#btn-resume'); await p.until((ls, was) => ls.state.time > was, t);
});

test('a lantern gone dark wakes at the last crystal', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  await p.sim(ls => { const s = ls.state; Object.assign(s.ship, s.lv.checkpoints[0]); });
  await p.until(ls => ls.state.cps[0]);
  await p.sim(ls => { const s = ls.state; Object.assign(s.ship, s.lv.start); s.ship.light = 0; });
  await p.until(ls => { const s = ls.state, c = s.lv.checkpoints[0]; return s.stats.dark === 1 && s.ship.light === 5 && Math.hypot(s.ship.x - c.x, s.ship.y - c.y) < 60; });
});

test('a journey survives a reload, and Clear wipes it', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  await p.sim(ls => { const s = ls.state, f = s.ff.find(z => z.status === 0); s.ship.x = f.x; s.ship.y = f.y; });
  await expect(p.$('#hud-ff')).toHaveText(/✦ [1-9]/);
  await p.until(ls => ls.save && ls.save.ff.some(Boolean));
  const saved = await p.sim(ls => ls.save.ff.filter(Boolean).length);
  await p.page.reload();
  await expect(p.$('#slots .slot').first()).toContainText('Sea 1 · The Shallows');
  await p.tap('#btn-solo'); await p.until((ls, n) => ls.state && ls.state.ff.filter(f => f.status === 1).length >= n, saved);
  await p.page.reload();
  const clear = '#slots .slot:first-child .x'; await p.tap(clear); await expect(p.$(clear)).toHaveText('Sure?'); await p.tap(clear);
  await expect(p.$('#slots .slot').first()).toContainText('New game');
});

test('a shadow exactly where the ship is does not break the sea', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  await p.sim(ls => { ls.state.ship.inv = 0; ls.state.queue.push({ type: 'wisp', t: 0 }); }); await p.until(ls => ls.state.enemies.length);
  await p.sim(ls => { const s = ls.state, e = s.enemies[0]; Object.assign(e, { x: s.ship.x, y: s.ship.y, vx: s.ship.vx, vy: s.ship.vy, stun: 1 }); Object.assign(s.ship, { vx: 0, vy: 0 }); e.vx = e.vy = 0; });
  await p.page.waitForTimeout(200); expect(await p.sim(ls => [ls.state.ship, ...ls.state.enemies].every(o => Number.isFinite(o.x) && Number.isFinite(o.vx)))).toBe(true);
});

test('the journey is written down when something happens, not all the time', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.page.waitForTimeout(2500);
  const when = () => p.sim(ls => ls.save.when), was = await when();
  await p.page.waitForTimeout(4500); expect(await when()).toBe(was);
  await p.sim(ls => { ls.state.hold.push('ember'); }); await p.until((ls, w) => ls.save.when > w && ls.save.hold.length === 1, was);
});

test('exploring a whole sea does not fill the phone’s memory', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  const kept = await p.page.evaluate(async () => {   // look at every corner, long enough for its banks to be painted
    const ls = window.__ls, { lv, ship } = ls.state; let most = 0;
    for (let y = 400; y < lv.H; y += 700) for (let x = 400; x < lv.W; x += 700) {
      Object.assign(ship, { x, y, vx: 0, vy: 0 }); ls.state.scene.length = 0; await new Promise(r => setTimeout(r, 120));
      most = Math.max(most, [...ls.terrain.dim.values(), ...ls.terrain.lit.values()].filter(Boolean).length);
    }
    return most;
  });
  expect(kept).toBeGreaterThan(10); expect(kept).toBeLessThanOrEqual(60);
});

test('the sound stops while the game is out of sight, and comes back with it', async ({ crew }) => {
  const p = await crew.phone('Solo');
  const look = seen => p.page.evaluate(seen => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => seen ? 'visible' : 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }, seen);
  const card = () => p.page.evaluate(async () => { const { audio } = await import(new URL('/ship/app/audio.js', location.href)); return audio.ctx && audio.ctx.state; });
  await p.page.mouse.click(5, 5); await expect.poll(card).toBe('running');
  await look(false); await expect.poll(card, { message: 'hidden' }).toBe('suspended');
  await look(true); await expect.poll(card, { message: 'back again' }).toBe('running');
});

// every firefly aboard, the guardian gone, and the ship in its nest: the tally comes up
const flyHome = ls => { const s = ls.state; s.ff.forEach(f => { f.status = 1; }); s.bossDead = true; s.ship.x = s.lv.nestC.x; s.ship.y = s.lv.nestC.y; s.ship.vx = s.ship.vy = 0; };

test('the rating under the tally takes one tap and says thank you', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.sim(flyHome);
  await expect(p.$('#rate')).toBeVisible(); await p.tap('#rate button[data-r="4"]');
  await expect(p.$('#rate .rq')).toHaveText('Thank you, loves.'); await expect(p.$('#rate button.on')).toHaveCount(4);
  await expect(p.$('#rate')).toBeHidden();
});

test('a rating nobody gave goes when the tally does, and is not left over the scene that follows', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.sim(flyHome);
  await expect(p.$('#rate')).toBeVisible();
  await expect(p.$('#s-cut')).toBeVisible({ timeout: 15_000 }); await expect(p.$('#rate')).toBeHidden({ timeout: 500 });
  await p.skipScene(); await p.until(ls => ls.state.sea === 'warrens' && ls.state.phase === 'play'); await expect(p.$('#rate')).toBeHidden({ timeout: 500 });
});

// the Warrens, where the beacons and doors are, with nothing else going on
const toTheWarrens = async p => { await p.sim(ls => ls.level('warrens')); await p.until(ls => ls.state.sea === 'warrens'); await p.calmSea(); };
// the last bit of light a beacon needed: a shot arriving on it
const lightBeacon = (ls, k) => { const s = ls.state, b = s.lv.beacons[k]; s.beacon[k] = .99; s.bullets.push({ id: s.nextId++, x: b.x, y: b.y, vx: 0, vy: 0, life: 1, a: 0, k: '', tier: 1, dmg: 1 }); };

test('a door that opens has no letter for a name, and an arrow shows the way to it', async ({ crew }) => {
  const p = await crew.solo(); await toTheWarrens(p);
  const k = await p.sim(ls => { const B = ls.state.lv.beacons; return B.findIndex(b => !b.timed && B.filter(o => o.g === b.g).length === 1); });
  await p.sim(lightBeacon, k);
  await expect(p.$('#toast')).toHaveText('A door opened. Follow the arrow');
  const far = await p.sim((ls, k) => { const { lv } = ls.state, g = lv.beacons[k].g, cell = lv.W / lv.cols, G = ls.guide; return G.on && G.kind === 'door' ? Math.min(...lv.doors.filter(d => d.g === g).map(d => Math.hypot((d.c + .5) * cell - G.x, (d.r + .5) * cell - G.y))) / cell : 99; }, k);
  expect(far).toBeLessThan(1.5);
  // and the arrow has done its work once the ship is at the door
  await p.sim(ls => { ls.state.ship.x = ls.guide.x; ls.state.ship.y = ls.guide.y; ls.state.ship.vx = ls.state.ship.vy = 0; }); await p.until(ls => !ls.guide.on);
});

test('a door with beacons still dark says how many, and the arrow goes to the nearest of them', async ({ crew }) => {
  const p = await crew.solo(); await toTheWarrens(p);
  const k = await p.sim(ls => { const B = ls.state.lv.beacons; return B.findIndex(b => B.filter(o => o.g === b.g).length === 3); });
  await p.sim(lightBeacon, k);
  await expect(p.$('#toast')).toHaveText('Beacon lit. Two more to open the door');
  expect(await p.sim((ls, k) => { const B = ls.state.lv.beacons, G = ls.guide; return G.on && G.kind === 'beacon' && B.some((b, i) => i !== k && b.g === B[k].g && b.x === G.x && b.y === G.y); }, k)).toBe(true);
});

test('hunters and magpies come unannounced', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea();
  for (const type of ['b', 'm']) {
    await p.sim((ls, type) => { ls.state.events.push({ e: 'wave', type }); }, type); await p.until(ls => !ls.state.events.length);
    await expect(p.$('#toast')).not.toHaveText(/hunter|magpie/i);
  }
});
