/* The small map, which a player can slide off to the side. */
const { test, expect } = require('../harness');

const map = p => p.$('#mini'), tab = p => p.$('#btn-map');
// a finger down on el, across by dx, and up
const swipe = async (p, el, dx, { lift = true } = {}) => { const b = await el.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, m = p.page.mouse; await m.move(x, y); await m.down(); await m.move(x + dx, y, { steps: 6 }); if (lift) await m.up(); };
const inSight = async p => { const b = await map(p).boundingBox(), { width } = p.page.viewportSize(); return !!b && b.x + b.width <= width; };
const gone = async p => { await expect(tab(p)).toBeVisible(); await expect.poll(async () => (await map(p).boundingBox()).x >= p.page.viewportSize().width).toBe(true); };
const back = async p => { await expect(tab(p)).toBeHidden(); await expect.poll(() => inSight(p)).toBe(true); };

test('a swipe to the right puts the small map away, and its tab brings it back', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await back(p);
  await swipe(p, map(p), 90); await gone(p);
  await p.tap('#btn-map'); await back(p);
  await swipe(p, map(p), 90); await gone(p); await swipe(p, tab(p), -60); await back(p);
});

test('the small map follows the finger, and stays if it is let go half-way', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await expect(map(p)).toBeVisible(); const x = (await map(p).boundingBox()).x;
  await swipe(p, map(p), 25, { lift: false }); await expect.poll(async () => Math.round((await map(p).boundingBox()).x - x)).toBe(25);
  await p.page.mouse.up(); await expect.poll(async () => Math.round((await map(p).boundingBox()).x - x)).toBe(0); await back(p);
  await swipe(p, map(p), -90); await back(p);   // the other way is nowhere to go
});

test('a swipe on the map steers nothing, and neither does its tab', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); const still = () => p.sim(ls => ({ held: ls.touch.active, x: ls.state.ship.x }));
  const was = await still(); await swipe(p, map(p), 90, { lift: false }); expect((await still()).held).toBe(false); await p.page.mouse.up();
  await gone(p); await swipe(p, tab(p), -60, { lift: false }); expect((await still()).held).toBe(false); await p.page.mouse.up(); await back(p);
  expect(Math.abs((await still()).x - was.x)).toBeLessThan(5);
});

test('a map put away stays away after a reload, and still learns where the ship has been', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); await swipe(p, map(p), 90); await gone(p);
  const seen = () => p.sim(ls => ls.seenCells()); const was = await seen();
  await p.sim(ls => { const s = ls.state.ship; s.x += 700; }); await expect.poll(seen).toBeGreaterThan(was);
  await p.page.reload(); await p.tap('#btn-solo'); await p.readHowto(); await gone(p);
  await p.tap('#btn-map'); await back(p);
});

test('each of the two decides about their own map', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea(); await swipe(guest, map(guest), 90); await gone(guest); await back(host);
});

test('with the map away, subtitles have its corner', async ({ crew }) => {
  const p = await crew.solo(); await p.calmSea(); const room = async () => (await p.$('#sub').boundingBox()).width, narrow = await room();
  await swipe(p, map(p), 90); await gone(p); expect(await room()).toBeGreaterThan(narrow + 80);
});

test('the TV keeps its map, and has no tab', async ({ crew }) => {
  const { tv, pads } = await crew.tvSail(1); await expect(map(tv)).toBeVisible(); await expect(tab(tv)).toBeHidden(); await expect(tab(pads[0])).toBeHidden();
});
