const { test, expect } = require('../harness');

/* Any sea that is out, whenever they like; the journey they are on is not touched by it. */
const journey = { sea: 'warrens', lay: 2, gems: [null, null, null, null], hold: ['ember'], log: {}, when: 1 };
const saved = p => p.page.evaluate(() => localStorage.getItem('ls-save-v2-0'));
const withSave = async (p, save) => { await p.page.evaluate(s => localStorage.setItem('ls-save-v2-0', JSON.stringify(s)), save); await p.page.reload(); };
const pick = async (p, name) => { await p.$('#sea-list .slot').filter({ hasText: name }).tap(); };
// skip to the end of the sea, by its own menu
const skipSea = async p => { await p.tap('#btn-menu'); await p.tap('#btn-skip'); };

test('a player can start any sea that is out, alone, with the gems it gives, and their journey is as it was', async ({ crew }) => {
  const p = await crew.phone('Solo'); await withSave(p, journey); const before = await saved(p);
  await p.tap('#btn-seas'); await expect(p.$('#sea-list .slot')).toHaveCount(await p.page.evaluate(async () => (await import('./content/journey.js')).SEA_COUNT));
  await pick(p, 'The Night Sea'); await p.tap('#btn-seas-solo'); await p.readHowto();
  await expect(p.$('#hud-level')).toContainText('The Night Sea'); expect(await p.sim(ls => ls.state.gems.filter(Boolean).length)).toBeGreaterThan(0);
  await p.page.waitForTimeout(2500);   // longer than it takes to save a journey
  expect(await saved(p)).toBe(before);
  await skipSea(p); await expect(p.$('#s-end')).toContainText('The Night Sea'); await p.tap('#btn-again'); await expect(p.$('#s-end')).toBeHidden(); expect(await p.sim(ls => ls.state.sea)).toBe('night-sea');
  await skipSea(p); await p.tap('#btn-end-leave'); await expect(p.$('#s-title')).toBeVisible(); expect(await saved(p)).toBe(before);
});

test('the refit does not open over the last screen', async ({ crew }) => {
  const p = await crew.phone('Solo'); await p.tap('#btn-seas'); await pick(p, 'The Night Sea'); await p.tap('#btn-seas-solo'); await p.readHowto(); await skipSea(p); await expect(p.$('#s-end')).toBeVisible();
  await p.page.evaluate(() => { document.getElementById('btn-again').click(); document.getElementById('btn-menu').click(); document.getElementById('btn-skip').click(); });   // again, and straight out of it
  await p.page.waitForTimeout(1800); await expect(p.$('#s-refit')).toBeHidden(); await expect(p.$('#s-end')).toBeVisible();
});

test('two phones sail a sea one of them picked, and neither journey is touched', async ({ crew }) => {
  const host = await crew.phone('Host'), guest = await crew.guest(); await withSave(guest, journey); const before = await saved(guest);
  await host.tap('#btn-seas'); await pick(host, 'Undertow'); await host.tap('#btn-seas-host'); await expect(host.$('#host-status')).toHaveText('Waiting for your partner…');
  await guest.tap('#btn-join'); await guest.$('#join-code').fill(await host.$('#host-code').textContent()); await guest.tap('#btn-join-go');
  await guest.readHowto(); await host.readHowto(); await expect(guest.$('#hud-level')).toContainText('Undertow'); await host.page.waitForTimeout(2500);
  expect(await saved(host)).toBe(null); expect(await saved(guest)).toBe(before);
  await skipSea(host); for (const p of [host, guest]) await expect(p.$('#s-end')).toContainText('Undertow');
});

test('a controller can pick the sea for the TV', async ({ crew }) => {
  const { tv, pads } = await crew.tvLobby(1); await pads[0].tap('#btn-ctrl-seas'); await pick(pads[0], 'The Warrens'); await pads[0].tap('#btn-seas-ctrl');
  await pads[0].readHowto(); await tv.until(ls => ls.state && ls.state.sea === 'warrens' && ls.state.visit); await expect(tv.$('#s-wait')).toBeHidden();
});

test('a finished journey is kept, says there is more to come, and can begin again', async ({ crew }) => {
  const p = await crew.phone('Solo'), last = await p.page.evaluate(async () => (await import('./content/journey.js')).JOURNEY.at(-1).id);
  await withSave(p, { ...journey, sea: last, done: true }); await expect(p.$('#slots .slot').first()).toContainText('Every sea crossed');
  await p.tap('#btn-solo'); await expect(p.$('#s-end')).toContainText('More seas are on the way'); expect(JSON.parse(await saved(p)).done).toBe(true);
  await p.tap('#btn-again'); await p.skipScene(); await expect(p.$('#hud-level')).toContainText('The Shallows');
});

test('a journey finished before a sea was added sails on into it', async ({ crew }) => {
  const p = await crew.phone('Solo'); await withSave(p, { ...journey, sea: 'warrens', done: true });   // as if the Warrens had been the last
  await expect(p.$('#slots .slot').first()).toContainText('Undertow'); await p.tap('#btn-solo'); await p.readHowto();
  await expect(p.$('#hud-level')).toContainText('Undertow'); expect(await p.sim(ls => ls.state.hold)).toEqual(['ember']);
});

test('what each release brought can be read from the title', async ({ crew }) => {
  const p = await crew.phone('Solo'); await p.tap('#btn-news'); await expect(p.$('#news-list')).toContainText('Choose a sea'); await p.tap('#btn-news-back'); await expect(p.$('#s-title')).toBeVisible();
});

test('two phones on different releases are told which one to reload, and it can come back', async ({ crew }) => {
  const host = await crew.phone('Host'), guest = await crew.guest();
  const old = async r => { const a = await r.fetch(); return r.fulfill({ response: a, body: (await a.text()).replace(/RELEASE = [^;]+;/, 'RELEASE = 1;') }); };
  await guest.page.route('**/releases.js', old); await guest.page.reload();
  await host.tap('#btn-host'); await expect(host.$('#host-status')).toHaveText('Waiting for your partner…'); const code = await host.$('#host-code').textContent();
  const join = async () => { await guest.tap('#btn-join'); await guest.$('#join-code').fill(code); await guest.tap('#btn-join-go'); };
  await join(); await expect(guest.$('#wait-title')).toHaveText('This phone has an older version'); await expect(host.$('#wait-title')).toHaveText('Your partner has an older version'); await expect(host.$('#wait-code')).toHaveText(code);
  await guest.page.unroute('**/releases.js', old);
  // the title is on the page before its buttons do anything, so a tap as soon as it shows is lost: the game has to have loaded
  await Promise.all([guest.page.waitForEvent('load'), guest.tap('#btn-wait-reload')]); await expect(guest.$('#s-title')).toBeVisible();
  await join(); await expect(host.$('#s-howto')).toBeVisible(); await expect(guest.$('#s-howto')).toBeVisible();
});
