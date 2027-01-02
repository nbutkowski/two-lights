/* The debug log a player can hand over. */
const { test, expect } = require('../harness');

// what the player's clipboard gets
const watchClipboard = d => d.page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }); });
const copied = d => d.page.evaluate(() => window.__copied || '');
const copyFromMenu = async d => { await watchClipboard(d); await d.tap('#btn-menu'); await d.page.waitForTimeout(300); await d.tap('#btn-log'); await expect(d.$('#btn-log')).toHaveText('Log copied'); return copied(d); };

test('a player who did not ask for a log sees nothing of it', async ({ crew }) => {
  const p = await crew.solo(); await expect(p.$('#debug-line')).toBeHidden(); await p.tap('#btn-menu'); await expect(p.$('#s-menu')).toBeVisible(); await expect(p.$('#btn-log')).toBeHidden(); await expect(p.$('#btn-debug')).toHaveText('Debug log: off');
});

test('a player switches the log on in the menu, in the middle of a game, and it is still on after a reload', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.tap('#btn-menu'); await p.page.waitForTimeout(300); await p.tap('#btn-debug'); await expect(p.$('#btn-debug')).toHaveText('Debug log: on'); await expect(p.$('#btn-log')).toBeVisible();
  await p.tap('#btn-resume'); await expect(p.$('#debug-line')).toHaveText(/^\d+ fps$/); await p.page.waitForTimeout(1200); expect(await copyFromMenu(p)).toMatch(/mode: solo[^]*\d fps, slowest/);
  await p.page.reload(); await expect(p.$('#debug-line')).toBeVisible();
});

test('switched off again, the log is gone, and what comes after is not in the next one', async ({ crew }) => {
  const p = await crew.phone('Solo', '?debug'); await p.tap('#btn-solo'); await p.readHowto(); await p.skipScene(); await p.calmSea(); const cry = what => p.page.evaluate(message => window.dispatchEvent(new ErrorEvent('error', { message })), what);
  await cry('before'); await p.tap('#btn-menu'); await p.page.waitForTimeout(300); await p.tap('#btn-debug'); await expect(p.$('#debug-line')).toBeHidden(); await expect(p.$('#btn-log')).toBeHidden(); await cry('between');
  await p.tap('#btn-debug'); await cry('after'); await watchClipboard(p); await p.tap('#btn-log'); await expect.poll(() => copied(p)).toContain('error: after'); const text = await copied(p); expect(text).not.toContain('before'); expect(text.match(/error: after/g)).toHaveLength(1); expect(text).not.toContain('between');
});

test('a phone at a TV that switches its log on gets the TV’s as well', async ({ crew }) => {
  const { tv, pads: [p1] } = await crew.tvSail(1); await p1.tap('#btn-menu'); await p1.page.waitForTimeout(300); await p1.tap('#btn-debug'); await expect(tv.$('#debug-line')).toBeVisible(); await p1.tap('#btn-resume'); await p1.page.waitForTimeout(1500);
  expect(await copyFromMenu(p1)).toMatch(/\nLantern Ship log, release \d+, TV, /);
});

test('with ?debug, a line in the corner says how fast it goes, and the menu gives a log to paste', async ({ crew }) => {
  const p = await crew.phone('Solo', '?debug'); await p.tap('#btn-solo'); await p.readHowto(); await p.skipScene(); await p.calmSea();
  await expect(p.$('#debug-line')).toHaveText(/^\d+ fps$/); await p.page.waitForTimeout(1500);
  await p.page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'the mast broke', filename: 'http://x/ship/rules/step.js?v=1', lineno: 7 })));
  const text = await copyFromMenu(p); expect(text).toMatch(/^Lantern Ship log, release \d+, solo, /); expect(text).toMatch(/\d+ x \d+ at [\d.]+, \d+ processors/); expect(text).toContain('mode: solo'); expect(text).toContain('sea: shallows');
  expect(text).toMatch(/\d fps, slowest \d+ ms, work [\d.]+ ms/); expect(text).toContain('error: the mast broke rules/step.js:7');
});

test('the line does not take a thumb away from the ship', async ({ crew }) => {
  const p = await crew.phone('Solo', '?debug'); await p.tap('#btn-solo'); await p.readHowto(); await p.skipScene(); await p.calmSea();
  const b = await p.$('#debug-line').boundingBox(); await p.page.mouse.move(b.x + 5, b.y + 5); await p.page.mouse.down(); expect(await p.sim(ls => ls.touch.active)).toBe(true); await p.page.mouse.up();
});

test('both phones’ logs tell of the link, and neither gives the code or an address away', async ({ crew }) => {
  const { host, guest, code } = await crew.pair(undefined, { path: '?debug' }); await host.calmSea(); await expect(guest.$('#debug-line')).toHaveText(/fps\n?\d+ ms/);
  await host.putAway(true); await expect(guest.$('#wait-title')).toBeVisible(); await host.putAway(false); await expect(guest.$('#s-wait')).toBeHidden(); await guest.page.waitForTimeout(1200);
  const logs = [await copyFromMenu(guest)]; await guest.tap('#btn-resume'); logs.push(await copyFromMenu(host));
  for (const text of logs) { expect(text).toContain('link opened'); expect(text).toMatch(/direct, there and back \d+ ms, up [\d.]+ down [\d.]+ KB\/s/); expect(text).not.toContain(code); expect(text).not.toMatch(/\b\d+\.\d+\.\d+\.\d+\b(?<!Chrome\/[\d.]+)(?<!Safari\/[\d.]+)/); }
  expect(logs[0]).toContain('quiet: 1'); expect(logs[0]).toMatch(/snapshots missed, drawn \d+ ms behind/); expect(logs[1]).toContain('page put away'); expect(logs[1]).toContain('page in front again');
});

test('a silence too short to see is in the log as well', async ({ crew }) => {
  const { host, guest } = await crew.pair(undefined, { path: '?debug' }); await host.calmSea();
  // the partner is quiet for two pictures, five times over
  await guest.page.evaluate(async () => { const { net } = window.__ls, next = () => new Promise(f => requestAnimationFrame(f)), real = net.quiet; for (let i = 0; i < 5; i++) { net.quiet = () => true; await next(); await next(); net.quiet = real; await next(); await next(); } });
  expect((await copyFromMenu(guest)).match(/quiet: 1/g)).toHaveLength(5);
});

test('a phone that cannot get aboard can still copy its log', async ({ crew }) => {
  const g = await crew.guest('?debug'); await g.tap('#btn-join'); await g.$('#join-code').fill('QQQQ'); await g.tap('#btn-join-go'); await expect(g.$('#join-status')).toContainText('No game with that code');
  await watchClipboard(g); await g.tap('#debug-line'); await expect.poll(() => copied(g)).toContain('trouble: No game with that code'); expect(await copied(g)).not.toContain('QQQQ');
});

test('a phone at a TV copies the TV’s log with its own', async ({ crew }) => {
  const tv = await crew.tv('tv?debug'); await tv.tap('#btn-tv-begin'); await expect(tv.$('#tv-code')).toHaveText(/^[A-Z]{4}$/); const code = await tv.$('#tv-code').textContent();
  const p = await crew.phone('Player 1', `?join=${code}&debug`); await expect(p.$('#s-ctrl')).toBeVisible(); await p.tap('#btn-ctrl-start'); await p.readHowto(); await p.skipScene(); await p.page.waitForTimeout(1500);
  const text = await copyFromMenu(p); expect(text).toMatch(/^Lantern Ship log, release \d+, ctrl, /); expect(text).toMatch(/\nLantern Ship log, release \d+, TV, /); expect(text).toContain("Player 1's link opened"); expect(text).not.toContain(code);
});
