const { test, expect } = require('../harness');

test('two phones meet by code and the guest flies the host’s ship', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await expect(guest.$('#hud-level')).toHaveText(await host.$('#hud-level').textContent());
  await expect(guest.$('.st[data-st="1"]')).toHaveClass(/mine/); await expect(guest.$('.st[data-st="0"]')).toHaveClass(/partner/);
  // a station somebody holds cannot be taken; once they leave it, it can
  await guest.tap('.st[data-st="0"]'); await guest.page.waitForTimeout(400); expect(await host.sim(ls => ls.state.crew.map(c => c.station))).toEqual([0, 1]);
  await host.tap('.st[data-st="3"]'); await expect(guest.$('.st[data-st="3"]')).toHaveClass(/partner/);
  await guest.tap('.st[data-st="0"]'); await expect(guest.$('.st[data-st="0"]')).toHaveClass(/mine/);
  const x0 = await host.sim(ls => ls.state.ship.x);
  await guest.push(1, 0, () => host.until((ls, x) => ls.state.ship.x > x + 40, x0));
});

test('the players swap the helm and the front light, and fly and fire at the same time both ways round', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  // both thumbs are down together, and one look at the sea has to find the ship flying that way and a new shot in the water
  const flyAndFire = async (pilot, gunner, dx) => {
    const was = await host.sim(ls => ({ x: ls.state.ship.x, id: ls.state.nextId }));
    await pilot.push(dx, 0, () => gunner.push(0, -1, () => host.until((ls, { x, id, dx }) => {
      const { ship, bullets } = ls.state; return (ship.x - x) * dx > 40 && ship.vx * dx > 100 && bullets.some(b => b.id >= id);
    }, { ...was, dx })));
  };
  const seesStations = async (p, mine, partner) => { await expect(p.$(`.st[data-st="${mine}"]`)).toHaveClass(/mine/); await expect(p.$(`.st[data-st="${partner}"]`)).toHaveClass(/partner/); };

  await seesStations(host, 0, 1); await seesStations(guest, 1, 0);
  await flyAndFire(host, guest, 1);
  // a held station cannot be taken, so the host steps aside to the shield first
  await host.tap('.st[data-st="3"]'); await expect(guest.$('.st[data-st="3"]')).toHaveClass(/partner/);
  await guest.tap('.st[data-st="0"]'); await expect(host.$('.st[data-st="0"]')).toHaveClass(/partner/);
  await host.tap('.st[data-st="1"]');
  await seesStations(host, 1, 0); await seesStations(guest, 0, 1);
  await flyAndFire(guest, host, -1);
});

// Chrome now and then loses what a host sends in the instant its guest's link opens. So the guest says hello first, and the host answers
test('a guest comes aboard though the host’s first words to it are lost', async ({ crew }) => {
  const { host, guest } = await crew.pair(null, { host: { lostAtOpen: true } });
  await expect(guest.$('#hud-level')).toHaveText(await host.$('#hud-level').textContent());
});

// nobody has seen a phone lose its own first words, but not every browser could be tried, so a guest says hello until it is answered
test('a guest comes aboard though its own first hello is lost', async ({ crew }) => {
  const { host, guest } = await crew.pair(null, { guest: { lostAtOpen: true } });
  await expect(guest.$('#hud-level')).toHaveText(await host.$('#hud-level').textContent());
});

test('a code nobody is hosting says so', async ({ crew }) => {
  const p = await crew.phone('Guest'); await p.tap('#btn-join'); await p.$('#join-code').fill('ZZZZ'); await p.tap('#btn-join-go');
  await expect(p.$('#join-status')).toContainText('No game with that code yet');
});

test('either phone can pause for both', async ({ crew }) => {
  const { host, guest } = await crew.pair();
  await guest.tap('#btn-menu'); await expect(host.$('#wait-title')).toHaveText('Your partner paused the game');
  await guest.tap('#btn-resume'); await expect(host.$('#s-wait')).toBeHidden();
  await host.tap('#btn-menu'); await expect(guest.$('#wait-title')).toHaveText('Your partner paused the game');
  await host.tap('#btn-resume'); await expect(guest.$('#s-wait')).toBeHidden();
});

test('a conversation holds the sea until the guest taps it on', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await host.sim(ls => ls.scene(['w2a', 'w2b']));
  await expect(guest.$('#dlg')).toHaveClass(/show/); const t = await host.sim(ls => ls.state.time);
  await expect(guest.$('#dlg')).toHaveClass(/done/); await guest.tap('#dlg');
  await host.until(ls => ls.state.scene[0] === 'w2b'); expect(await host.sim(ls => ls.state.time)).toBe(t);
  await expect(guest.$('#dlg')).toHaveClass(/done/); await guest.tap('#btn-talk-skip');
  await host.until((ls, was) => !ls.state.scene.length && ls.state.time > was, t); await expect(guest.$('#dlg')).not.toHaveClass(/show/);
});

test('a guest who drops can come back with the same code, and has the save', async ({ crew }) => {
  const { host, guest, code } = await crew.pair(); await host.calmSea();   // or the first conversation holds the sea, on a slow day before the end of the test
  await guest.until(ls => ls.save && ls.save.sea === 'shallows');
  await guest.page.reload(); await expect(host.$('#s-wait')).toBeVisible(); await expect(host.$('#wait-code')).toHaveText(code);
  await expect(guest.$('#slots .slot').first()).toContainText('Sea 1');
  await guest.tap('#btn-join'); await guest.$('#join-code').fill(code); await guest.tap('#btn-join-go');
  await guest.readHowto(); await expect(host.$('#s-wait')).toBeHidden();
  const t = await host.sim(ls => ls.state.time); await host.until((ls, was) => ls.state.time > was + .3, t);
});

// the veil behind a conversation steps aside for an open screen
test('a guest can put the how-to away while a conversation is going', async ({ crew }) => {
  const { host, guest } = await crew.lobby(); await expect(guest.$('#s-howto')).toBeVisible();
  await host.readHowto(); await host.skipScene(); await host.calmSea(); await host.sim(ls => ls.scene(['w2a', 'w2b']));
  await expect(guest.$('#stage')).toHaveClass(/talking/);
  await guest.$('#btn-howto-skip').tap({ timeout: 3000 });
});

test('a new sea opens on the guest with the ship in the middle, not on the way there', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await host.sim(ls => { const s = ls.state; Object.assign(s.ship, { x: 700, y: 700 }); }); await guest.page.waitForTimeout(600);
  await guest.page.evaluate(() => {   // how far the ship is from the middle of the picture, from the moment the new sea is announced
    const was = document.querySelector('#intro .t').textContent, b = document.querySelector('#c').getBoundingClientRect(); window.__off = [];
    (function look() { if (document.querySelector('#intro .t').textContent !== was) { const s = window.__ls.shipScreen; window.__off.push(Math.hypot(s.x - b.width / 2, s.y - b.height / 2)); } requestAnimationFrame(look); })();
  });
  await host.sim(ls => { ls.level('warrens'); }); await guest.page.waitForFunction(() => window.__off.length > 30);
  expect(Math.max(...await guest.page.evaluate(() => window.__off.slice(2)))).toBeLessThan(150);
});

test('a door that opens shows the guest the way as well', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.sim(ls => ls.level('warrens')); await host.until(ls => ls.state.sea === 'warrens'); await host.calmSea();
  await expect(guest.$('#hud-level')).toHaveText(/^2 · /);
  // the last bit of light a beacon needed, at a door that takes only the one
  await host.sim(ls => { const s = ls.state, B = s.lv.beacons, k = B.findIndex(b => !b.timed && B.filter(o => o.g === b.g).length === 1), b = B[k]; s.beacon[k] = .99; s.bullets.push({ id: s.nextId++, x: b.x, y: b.y, vx: 0, vy: 0, life: 1, a: 0, k: '', tier: 1, dmg: 1 }); });
  for (const p of [host, guest]) { await expect(p.$('#toast')).toHaveText('A door opened. Follow the arrow'); await p.until(ls => ls.guide.on && ls.guide.kind === 'door'); }
});

test('what happens in the sea is heard once on each phone', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  for (const p of [host, guest]) await p.sim(ls => { window.__beeps = 0; ls.audio.beep = () => { window.__beeps++; }; });
  for (let i = 0; i < 3; i++) { await host.sim(ls => { ls.state.events.push({ e: 'beep' }); }); await host.page.waitForTimeout(200); }
  for (const p of [guest, host]) expect(await p.page.evaluate(() => window.__beeps), p.name).toBe(3);
});

test('the guest’s ship answers the thumb before the host has heard of it', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea(); await host.tap('.st[data-st="3"]'); await host.until(ls => ls.state.crew[0].station === 3);
  await guest.tap('.st[data-st="0"]'); await guest.until(ls => ls.view && ls.view.crew[1].station === 0 && !(ls.view.crew[1].travel > 0)); await guest.link({ delay: 1000 }); await guest.page.waitForTimeout(1500);
  const x0 = await host.sim(ls => ls.state.ship.x);
  await guest.push(1, 0, async () => { await guest.until(ls => ls.view.ship.vx > 20, null, 5000); expect(await host.sim(ls => ls.state.ship.x)).toBeCloseTo(x0, 0); await host.until((ls, x) => ls.state.ship.x > x + 60, x0); });
  // and when all is still again, both have it in the same place
  await host.until(ls => Math.hypot(ls.state.ship.vx, ls.state.ship.vy) < 1); await guest.page.waitForTimeout(600); const at = await host.sim(ls => ls.state.ship.x); expect(Math.abs(await guest.sim(ls => ls.view.ship.x) - at)).toBeLessThan(3);
});

test('a player is told when the other’s phone is put away, the sea waits, and it sails on when they are back', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await host.putAway(true); await expect(guest.$('#s-wait')).toBeVisible({ timeout: 4000 }); await expect(guest.$('#wait-title')).toContainText('partner');
  await host.putAway(false); await expect(guest.$('#s-wait')).toBeHidden();
  await guest.putAway(true); await expect(host.$('#s-wait')).toBeVisible({ timeout: 4000 });
  const t = await host.sim(ls => ls.state.time); await host.page.waitForTimeout(500); expect(await host.sim(ls => ls.state.time)).toBe(t);
  await guest.putAway(false); await expect(host.$('#s-wait')).toBeHidden(); await host.until((ls, was) => ls.state.time > was, t); await expect(guest.$('#s-wait')).toBeHidden();
});

test('a guest whose phone died is aboard again within seconds', async ({ crew }) => {
  const { host, guest, code } = await crew.pair(); await host.calmSea();
  const back = await crew.restarted(guest); await back.tap('#btn-join'); await back.$('#join-code').fill(code); await back.tap('#btn-join-go');
  await expect(back.$('#s-howto')).toBeVisible({ timeout: 5000 }); await back.readHowto(); await expect(host.$('#s-wait')).toBeHidden();
  const t = await host.sim(ls => ls.state.time); await host.until((ls, was) => ls.state.time > was + .5, t);
});
