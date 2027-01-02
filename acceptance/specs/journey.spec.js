const { test, expect } = require('../harness');

/* The whole story on two phones: each sea from its first firefly to the arrival in the next, and the last one to the end screen.
   Each starts from the save the sea before it would have left, so they can run side by side. The ship is carried from place to place and guardians are struck down by hand; everything
   that follows (the pickup, the rising, the ring, the fall, the nest, the scenes, the next sea) is the game's own doing. It is not a test of balance. */
const IDS = ['shallows', 'warrens', 'undertow', 'night-sea', 'heartwood', 'frozen-mere'];
const SEAS = ['The Shallows', 'The Warrens', 'Undertow', 'The Night Sea', 'The Heart of the Dark', 'The Frozen Mere'], LAST = SEAS.length - 1;

const crossed = n => Object.fromEntries(SEAS.slice(0, n).map((_, i) => [IDS[i], { t: 600, h: 1, d: 0, s: 4, k: 20, x: 0, f: 9, n: 9, when: 1 }]));
const saveAt = i => i ? { sea: IDS[i], lay: 2, gems: [null, null, null, null], hold: ['ember'], log: crossed(i), when: 1 } : undefined;

for (let i = 0; i < SEAS.length; i++) test(`sea ${i + 1}, ${SEAS[i]}, ${i < LAST ? 'and on to the next' : 'and the end'}`, async ({ crew }) => {
  test.setTimeout(120_000);
  const { host, guest } = await crew.pair(saveAt(i));
  // a conversation, a scene between seas or the refit: tap past it, as an impatient player would
  await host.page.evaluate(() => { setInterval(() => { window.__ls.talkSkip(); for (const [s, b] of [['s-cut', 'btn-cut-skip'], ['s-refit', 'btn-refit-done']]) if (!document.getElementById(s).hidden) document.getElementById(b).click(); }, 200); });
  await host.until((ls, sea) => ls.state.sea === sea && ls.state.introT <= 0, IDS[i]);
  await expect(guest.$('#hud-level')).toHaveText(`${i + 1} · ${SEAS[i]}`);
  await host.sim(ls => { const s = ls.state; s.ship.inv = 1e6; s.cages.forEach((c, k) => { c.open = true; const f = s.ff.find(z => z.cage === k); if (f && f.status === 3) f.status = 0; }); (s.pillars || []).forEach(p => { p.lit = true; p.heat = 1; }); });   // and thaw every pillar of ice by hand, as the cages are opened by hand
  // every firefly, one after another
  await host.until(ls => { const s = ls.state, f = s.ff.find(z => z.status !== 1); if (!f) return true; s.ship.x = f.x; s.ship.y = f.y; s.ship.vx = s.ship.vy = 0; return false; }, null, 60_000);
  // the guardian rises; into its ring; the roots close
  await host.until(ls => ls.state.bossSpawned && ls.state.arena);
  await host.until(ls => { const s = ls.state; if (s.arenaClosed) return true; s.ship.x = s.arena.x; s.ship.y = s.arena.y + 300; return false; });
  // strike it down. The first Big Dark cannot be hurt until its caged lights are let out, and flees when wounded rather than dying; the last one opens a heart, and the ship has to stay in it
  // with its shield kept to the heart's breath, which is the second player's work there
  await host.until(ls => {
    const s = ls.state, b = s.enemies.find(e => e.type === 'boss'); if (s.bossDead) return true;
    if (b && b.heart) {
      s.ship.x = b.x; s.ship.y = b.y; s.ship.vx = s.ship.vy = 0;
      const motes = s.blobs.filter(z => Math.hypot(z.x - s.ship.x, z.y - s.ship.y) < 260), mid = k => motes.reduce((sum, z) => sum + z[k], 0) / motes.length;
      if (motes.length) s.ship.shieldA = Math.atan2(mid('y') - s.ship.y, mid('x') - s.ship.x);
    } else if (b && !(b.roar > 0)) { s.enemies.forEach(e => { if (e.type === 'lightcage') e.hp = 0; }); b.hp = b.variant === 'dark' ? Math.min(b.hp, 30) : 0; }
    return false;
  }, null, 40_000);
  if (i === 2) await host.until(ls => ls.state.phase === 'theft');
  else if (i === 4) await host.until(ls => ls.state.phase === 'victory');
  else await host.until(ls => { const s = ls.state; if (s.phase === 'complete') return true; if (s.nestOpen) { s.ship.x = s.lv.nestC.x; s.ship.y = s.lv.nestC.y; s.ship.vx = s.ship.vy = 0; } return false; });

  if (i < LAST) {
    await expect(guest.$('#hud-level')).toHaveText(`${i + 2} · ${SEAS[i + 1]}`, { timeout: 40_000 });
    await host.until((ls, sea) => ls.state.phase === 'play' && ls.state.introT <= 0 && ls.save.sea === sea, IDS[i + 1]);
  } else for (const p of [host, guest]) { await expect(p.$('#s-end')).toBeVisible({ timeout: 40_000 }); await expect(p.$('#end-log')).toContainText(`${SEAS.length} seas`); }
});

test('the last guardian’s open heart is announced', async ({ crew }) => {
  const p = await crew.solo(); await p.sim(ls => { ls.level('heartwood'); }); await p.calmSea();
  await p.sim(ls => { ls.boss(); }); await p.until(ls => { const b = ls.state.enemies.find(e => e.type === 'boss'); if (!b) return false; if (!b.heart) b.hp = 0; ls.talkSkip(); return !!b.heart; });
  await p.until(ls => ls.titles.phase && ls.titles.phase.p === 'heart');
});

test('a trumpet shot off throws the Siren Mother’s maw open, and no message says what to do about it', async ({ crew }) => {
  const p = await crew.solo(); await p.sim(ls => { ls.level('undertow'); }); await p.calmSea(); await p.sim(ls => { ls.boss(); });
  await p.page.evaluate(() => { window.__said = []; new MutationObserver(() => window.__said.push(document.querySelector('#toast').textContent)).observe(document.querySelector('#toast'), { childList: true, characterData: true, subtree: true }); });
  await p.until(ls => {
    const s = ls.state, b = s.enemies.find(e => e.type === 'boss'), trumpets = s.enemies.filter(e => e.type === 'trumpet'); if (b) { s.ship.x = b.x; s.ship.y = b.y + 300; s.ship.inv = 1e6; } ls.talkSkip();
    if (b && !b.lurk && !(b.roar > 0) && trumpets.length === 3) trumpets[0].hp = 0;
    return !!b && b.mode === 'open';
  }, null, 20_000);
  await p.page.waitForTimeout(400);
  expect((await p.page.evaluate(() => window.__said)).filter(t => /siphon|hit it/i.test(t))).toEqual([]);
});

test('a ship that went dark comes back to a Siren Mother asleep, not one marked to be hit', async ({ crew }) => {
  const p = await crew.solo(); await p.sim(ls => { ls.level('undertow'); }); await p.calmSea(); await p.sim(ls => { ls.boss(); });
  await p.page.evaluate(() => { window.__drawn = []; const pen = window.CanvasRenderingContext2D.prototype, f = pen.fillText; pen.fillText = function (text, ...at) { window.__drawn.push(text); return f.call(this, text, ...at); }; });
  await p.sim(ls => { ls.state.ship.light = 0; }); await p.until(ls => ls.state.stats.dark === 1);
  // back in sight of her, but not yet inside the ring that wakes her
  await p.sim(ls => { const s = ls.state; s.ship.x = s.arena.x; s.ship.y = s.arena.y + s.arena.r - 140; s.ship.vx = s.ship.vy = 0; s.ship.inv = 1e6; window.__drawn.length = 0; });
  await p.page.waitForTimeout(600);
  expect(await p.sim(ls => ls.state.enemies.find(e => e.type === 'boss').lurk)).toBe(true);
  expect(await p.page.evaluate(() => window.__drawn)).not.toContain('HIT IT');
});

// The Night Sea's Big Dark keeps three lights caged in its lair, and nothing hurts it in the dark
test('the other phone sees the Big Dark’s three caged lights, and a light burning where one is let out', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.sim(ls => { ls.level('night-sea'); }); await expect(guest.$('#hud-level')).toContainText('Night Sea'); await host.calmSea(); await host.sim(ls => { ls.boss(); });
  // up the nave, through the roots, to wake it
  await host.until(ls => { const s = ls.state, b = s.enemies.find(e => e.type === 'boss'); if (b) { s.ship.x = s.lv.boss.x; s.ship.y = s.lv.boss.y + 330; s.ship.vx = s.ship.vy = 0; s.ship.inv = 1e6; } ls.talkSkip(); return !!b && !b.lurk && !(b.roar > 0); }, null, 20_000);
  await guest.until(ls => { ls.talkSkip(); const b = ls.view && ls.view.enemies.find(e => e.type === 'boss'); return !!b && b.cloak && ls.view.enemies.filter(e => e.type === 'lightcage').length === 3 && ls.view.freed.length === 0; });
  const light = await host.sim(ls => { const s = ls.state, cage = s.enemies.find(e => e.type === 'lightcage'); cage.hp = 0; return { x: cage.x, y: cage.y, had: s.ship.light }; });
  await guest.until((ls, at) => { ls.talkSkip(); const f = ls.view.freed[0]; return !!f && Math.abs(f.x - at.x) < 2 && Math.abs(f.y - at.y) < 2 && ls.view.enemies.filter(e => e.type === 'lightcage').length === 2; }, light);
  expect(await host.sim(ls => ls.state.ship.light)).toBe(light.had + 1);
  // in that light it has no cloak, and the other phone is told so
  await host.sim(ls => { window.__held = setInterval(() => { const s = ls.state, it = s.enemies.find(e => e.type === 'boss'), f = s.freed[0]; Object.assign(it, { x: f.x + 260, y: f.y, mode: '', cool: 9, litT: 0 }); ls.talkSkip(); }, 16); });   // held in the light, so the test does not race its next move
  await guest.until(ls => { ls.talkSkip(); const b = ls.view.enemies.find(e => e.type === 'boss'); return !!b && !b.cloak; });
  await host.sim(() => { clearInterval(window.__held); });
});

// Undertow is two rings of current. On the left of the outer one the water runs up the map
test('Undertow’s stream carries a ship nobody steers, and the guest sees it go', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.sim(ls => { ls.level('undertow'); }); await expect(guest.$('#hud-level')).toContainText('Undertow'); await host.calmSea();
  const from = await host.sim(ls => { const s = ls.state, cell = s.lv.W / s.lv.cols, mid = s.lv.cols / 2; s.ship.x = (mid - 30) * cell; s.ship.y = mid * cell; s.ship.vx = s.ship.vy = 0; return { y: s.ship.y, cell }; });
  await host.until((ls, { y, cell }) => ls.state.ship.y < y - 4 * cell, from);
  await guest.until((ls, { y, cell }) => ls.view && ls.view.ship.y < y - 4 * cell, from);
});

test('the other phone sees her three trumpets, and the eye turn when the last of them falls', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.sim(ls => { ls.level('undertow'); }); await expect(guest.$('#hud-level')).toContainText('Undertow'); await host.calmSea(); await host.sim(ls => { ls.boss(); });
  await host.until(ls => { const s = ls.state, b = s.enemies.find(e => e.type === 'boss'); if (b) { s.ship.x = b.x; s.ship.y = b.y + 420; s.ship.inv = 1e6; } ls.talkSkip(); return !!b && !b.lurk && !(b.roar > 0); }, null, 20_000);
  await guest.until(ls => { ls.talkSkip(); return !!ls.view && ls.view.enemies.filter(e => e.type === 'trumpet').map(e => e.job).join() === 'pull,seed,spit'; });
  await host.sim(ls => { ls.state.enemies.forEach(e => { if (e.type === 'trumpet') e.hp = 0; }); });
  await guest.until(ls => { ls.talkSkip(); const b = ls.view && ls.view.enemies.find(e => e.type === 'boss'); return !!b && b.mode === 'open' && !ls.view.enemies.some(e => e.type === 'trumpet'); });
  const from = await host.sim(ls => { const s = ls.state, b = s.enemies.find(e => e.type === 'boss'); s.ship.x = b.x; s.ship.y = b.y + 420; s.ship.vx = s.ship.vy = 0; s.ship.inv = 1e6; return s.ship.x; });
  await guest.until((ls, x) => { ls.talkSkip(); return ls.view.ship.x < x - 60; }, from);   // below her, clockwise is to the left
});
