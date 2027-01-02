/* What a player is told about a gem, and where. */
const { test, expect } = require('../harness');

const says = (p, s) => p.$(`#s-refit .rrow[data-s="${s}"] .rsays`), notice = p => p.$('#toast.gem.show');
const openRefit = async p => { await p.tap('#btn-menu'); await p.tap('#btn-refit'); await expect(p.$('#s-refit')).toBeVisible(); };
// Player 1 alone is given a tip about the copilot soon after the cards. It would take the notice's place
const sailing = async crew => { const p = await crew.solo(); await p.calmSea(); await expect(p.$('#toast')).toContainText('copilot'); await expect(p.$('#toast.show')).toBeHidden({ timeout: 10_000 }); return p; };
const fit = async (p, s) => { await p.$('#hold .gem').first().tap(); await p.tap(`.st[data-st="${s}"]`); };

// from now on: whether a gem's notice came, and how much of it was ever to be seen. It is gone after some seconds, so to look once is not enough
const watchNotice = p => p.page.evaluate(() => { const el = document.getElementById('toast'), w = window.__notice = { came: false, seen: 0 }; (function look() { if (el.matches('.gem.show')) { w.came = true; w.seen = Math.max(w.seen, +window.getComputedStyle(el).opacity); } requestAnimationFrame(look); })(); });

test('the refit screen says what each station’s gem does, and what the one in the hand would do there', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.sim(ls => { ls.state.gems[0] = { k: 'ember', tier: 1 }; ls.state.hold.push('mire'); });
  await openRefit(p); await expect(says(p, 0)).toContainText('dashes'); await expect(says(p, 3)).toBeHidden();
  await p.tap('#refit-hold .chip'); await expect(says(p, 0)).toContainText('Phoenix: The dash is a fireball'); await expect(says(p, 3)).toContainText('Flytrap I: A trap that swallows');
  await p.tap('#refit-hold .chip'); await expect(says(p, 3)).toBeHidden(); await expect(says(p, 0)).toContainText('dashes');   // put back
  await p.page.evaluate(() => { const el = document.getElementById('toast'); el.textContent = 'another notice, still up'; el.classList.add('show'); }); await expect(p.$('#toast')).toHaveCSS('opacity', '1');   // the gem's takes its place
  await watchNotice(p);
  await p.tap('#refit-hold .chip'); await p.tap('#s-refit .rrow[data-s="0"] .rname'); await expect(says(p, 0)).toHaveText(/^The dash is a fireball/); await expect(says(p, 3)).toBeHidden();
  await expect.poll(() => p.page.evaluate(() => window.__notice.came)).toBe(true); expect(await p.page.evaluate(() => window.__notice.seen)).toBe(0);   // the station says it: no notice over the rows as well
});

test('the refit screen says why a gem cannot go somewhere', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await p.sim(ls => { ls.state.gems[0] = { k: 'ember', tier: 3 }; ls.state.gems[3] = { k: 'ice', tier: 1 }; ls.state.hold.push('ember'); });
  await openRefit(p); await p.tap('#refit-hold .chip'); await expect(says(p, 0)).toContainText('already at full strength'); await expect(says(p, 3)).toContainText('make nothing together');
});

test('at sea, a gem just fitted says what it does, in large type and long enough to read', async ({ crew }) => {
  const p = await sailing(crew); await p.sim(ls => { ls.state.hold.push('ice'); }); await fit(p, 3);
  await expect(notice(p)).toContainText('Ice I on the shield'); await expect(notice(p)).toContainText('Slows shadows');
  expect(await notice(p).evaluate(el => parseFloat(window.getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(17);
  await p.page.waitForTimeout(5000); await expect(notice(p)).toBeVisible(); await expect(notice(p)).toBeHidden({ timeout: 6000 });
});

test('on a small phone, the longest notice leaves the ship in sight', async ({ crew }) => {
  const p = await sailing(crew); await p.page.setViewportSize({ width: 320, height: 568 });
  await p.sim(ls => { ls.state.gems[0] = { k: 'mire', tier: 1 }; ls.state.hold.push('ember'); }); await fit(p, 0);
  await expect(notice(p)).toContainText('Ember + Flytrap'); await p.page.waitForTimeout(500);
  const word = await notice(p).boundingBox(), stage = await p.$('#stage').boundingBox(), ship = await p.sim(ls => ({ ...ls.shipScreen }));
  expect(word.y + word.height).toBeLessThan(stage.y + ship.y - 30); expect(word.x).toBeGreaterThanOrEqual(0); expect(word.x + word.width).toBeLessThanOrEqual(320);
});

test('the other phone is told the same, at sea and while refitting', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea(); await host.sim(ls => { ls.state.hold.push('metal', 'metal'); });
  await expect(guest.$('#hold .gem')).toHaveCount(2); await fit(guest, 3);
  for (const p of [host, guest]) await expect(notice(p)).toContainText('Stone I on the shield');
  await openRefit(guest); for (const p of [host, guest]) { await expect(p.$('#s-refit')).toBeVisible(); await expect(says(p, 3)).toContainText('Bounces shots'); }
  await guest.tap('#refit-hold .chip'); await expect(says(guest, 3)).toContainText('Stone II:'); await expect(says(host, 3)).toHaveText(/^Bounces/);
});

test('on the TV, what a gem does can be read from a sofa', async ({ crew }) => {
  const { tv, pads } = await crew.tvSail(1); await tv.calmSea(); await tv.sim(ls => { ls.state.hold.push('ember'); });
  await fit(pads[0], 1); await expect(notice(tv)).toContainText('Ember I on the front light');
  const size = l => l.evaluate(el => parseFloat(window.getComputedStyle(el).fontSize)); expect(await size(notice(tv))).toBeGreaterThanOrEqual(24);
  await openRefit(pads[0]); await expect(says(tv, 1)).toContainText('Shots burst'); expect(await size(says(tv, 1))).toBeGreaterThanOrEqual(20);
});
