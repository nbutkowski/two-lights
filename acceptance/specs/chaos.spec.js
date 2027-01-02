const { test, expect } = require('../harness');

/* Things that go wrong between two sofas. The game should bend and come back. */
// the matchmaking service goes away and comes back, and each of these devices has lost it and found it again
const matchmakerBlinks = async (world, ...devices) => {
  await world.matchmaker.stop(); for (const d of devices) await d.until(ls => !ls.net.peer.open);
  await world.matchmaker.start(); for (const d of devices) await d.until(ls => ls.net.peer.open);
  await devices[0].page.waitForTimeout(1500);   // long enough for a second call to be made and answered, if one were
};
const sailing = async host => { const t = await host.sim(ls => ls.state.time); await host.until((ls, was) => ls.state.time > was + .5, t); };

test('a slow, uneven link: the guest can still fly, and both see the same sea', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  for (const p of [host, guest]) await p.link({ delay: 150, jitter: 200 });
  await host.tap('.st[data-st="3"]'); await expect(guest.$('.st[data-st="3"]')).toHaveClass(/partner/); await guest.tap('.st[data-st="0"]');
  const x0 = await host.sim(ls => ls.state.ship.x);
  await guest.push(1, 0, () => host.until((ls, x) => ls.state.ship.x > x + 40, x0));
  await host.sim(ls => { const s = ls.state, f = s.ff.find(z => z.status === 0); s.ship.x = f.x; s.ship.y = f.y; });
  await expect(host.$('#hud-ff')).toHaveText(/✦ [1-9]/); await expect(guest.$('#hud-ff')).toHaveText(await host.$('#hud-ff').textContent());
});

test('a link that freezes for three seconds picks up where it was', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  for (const p of [host, guest]) await p.link({ frozen: true });
  await host.tap('.st[data-st="3"]'); await host.page.waitForTimeout(3000);
  for (const p of [host, guest]) await p.link({ frozen: false });
  await expect(guest.$('.st[data-st="3"]')).toHaveClass(/partner/); await guest.tap('.st[data-st="0"]'); await host.until(ls => ls.state.crew[1].station === 0); await sailing(host);
});

test('the matchmaker dies mid-game: play goes on, and once it is back a dropped guest can return', async ({ crew, world }) => {
  const { host, guest, code } = await crew.pair(); await host.calmSea();
  await world.matchmaker.stop(); await host.page.waitForTimeout(3000); await sailing(host);
  await world.matchmaker.start();
  await guest.page.reload(); await guest.tap('#btn-join'); await guest.$('#join-code').fill(code); await guest.tap('#btn-join-go');
  await guest.readHowto(); await sailing(host);
});

// When the matchmaker came back, a phone that was already aboard called again. The new call took a second seat, or was refused, and the phone
// listened to it and no longer to the link that worked
test('the matchmaker goes and comes back, and a guest who stayed still flies the ship', async ({ crew, world }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await matchmakerBlinks(world, host, guest);
  await host.tap('.st[data-st="3"]'); await expect(guest.$('.st[data-st="3"]')).toHaveClass(/partner/); await guest.tap('.st[data-st="0"]');
  const x0 = await host.sim(ls => ls.state.ship.x);
  await guest.push(1, 0, () => host.until((ls, x) => ls.state.ship.x > x + 40, x0));
});

test('the matchmaker goes and comes back, and a phone in a TV’s lobby keeps its one seat and can still set sail', async ({ crew, world }) => {
  const { tv, pads: [one] } = await crew.tvLobby(1);
  await matchmakerBlinks(world, tv, one);
  await expect(tv.$('.tvp.on')).toHaveCount(1); await expect(one.$('#ctrl-badge')).toHaveText('Player 1');
  await one.tap('#btn-ctrl-start'); await one.readHowto();
});

test('fifteen seconds of mashing everything, on both phones', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.sim(ls => { ls.state.hold.push('ember', 'metal', 'mire'); });
  // the dice are the page's own, so a seed mashes the same way twice. Leave is the one button left alone
  for (const p of [host, guest]) await p.page.evaluate(() => {
    window.__mash = setInterval(() => {
      const all = [...document.querySelectorAll('button, .gem, .rrow, .chip, #dlg, #s-cut')].filter(b => b.offsetParent && !/leave/.test(b.id)), b = all[Math.floor(Math.random() * all.length)];
      if (b) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); b.click(); }
      window.__ls.setInput(document.querySelector('.st.mine') ? 0 : 1, Math.random() * 2 - 1, Math.random() * 2 - 1, 1, Math.random() < .2);
      Object.assign(window.__link, { delay: Math.random() < .3 ? 200 : 0 });
    }, 80);
  });
  await host.page.waitForTimeout(15_000);
  for (const p of [host, guest]) await p.page.evaluate(() => { clearInterval(window.__mash); window.__link.delay = 0; [0, 1].forEach(i => window.__ls.setInput(i, null)); });
  // let go, close whatever is open, and the game is still there for both
  await expect(async () => {
    for (const p of [host, guest]) await p.page.evaluate(() => { window.__ls.talkSkip(); for (const [s, b] of [['s-howto', 'btn-howto-skip'], ['s-cut', 'btn-cut-skip'], ['s-refit', 'btn-refit-done'], ['s-menu', 'btn-resume']]) if (!document.getElementById(s).hidden) document.getElementById(b).click(); });
    const t = await host.sim(ls => ls.state.time); await host.page.waitForTimeout(500); expect(await host.sim(ls => ls.state.time)).toBeGreaterThan(t);
  }).toPass({ timeout: 15_000 });
  await expect(guest.$('#hud-level')).toHaveText(await host.$('#hud-level').textContent());
});

test('a guest whose link freezes lets go of the helm, and then the sea waits for them', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea();
  await guest.tap('.st[data-st="3"]'); await host.until(ls => ls.state.crew[1].station === 3); await host.tap('.st[data-st="1"]'); await host.until(ls => ls.state.crew[0].station === 1); await guest.tap('.st[data-st="0"]'); await host.until(ls => ls.state.crew[1].station === 0 && !(ls.state.crew[1].travel > 0));
  await guest.push(1, 0, async () => {
    await host.until(ls => ls.state.ship.vx > 100); await guest.link({ frozen: true });
    const v = await host.sim(ls => ls.state.ship.vx); await host.until((ls, v) => ls.state.ship.vx < v * .8, v, 5000);
    await expect(host.$('#s-wait')).toBeVisible(); const x = await host.sim(ls => ls.state.ship.x); await host.page.waitForTimeout(500); expect(await host.sim(ls => ls.state.ship.x)).toBe(x);
  });
});

// the guest at the helm, the host at the front light
const guestFlies = async ({ host, guest }) => {
  await host.calmSea(); await host.tap('.st[data-st="3"]'); await host.until(ls => ls.state.crew[0].station === 3); await guest.tap('.st[data-st="0"]'); await host.until(ls => ls.state.crew[1].station === 0 && !(ls.state.crew[1].travel > 0));
};
const shipOnFirefly = host => host.sim(ls => { const s = ls.state, f = s.ff.find(z => z.status === 0); s.ship.x = f.x; s.ship.y = f.y; });

test('while a lost message is sent again, the guest still flies the ship and sees the sea move', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await guestFlies({ host, guest });
  for (const p of [host, guest]) await p.link({ stuck: true });
  await guest.push(1, 0, () => host.until(ls => ls.state.ship.vx > 100, null, 5000));
  await shipOnFirefly(host); await expect(guest.$('#hud-ff')).toHaveText(/✦ [1-9]/, { timeout: 5000 });
  for (const p of [host, guest]) await p.link({ stuck: false });
  await guest.tap('.st[data-st="1"]'); await host.until(ls => ls.state.crew[1].station === 1);
});

test('a link that loses one message in three: the guest flies, dashes, and ends up seeing what the host sees', async ({ crew }) => {
  const { host, guest } = await crew.pair({ sea: 'warrens', lay: 2, gems: [{ k: 'ember', tier: 1 }, null, null, null], hold: [], log: {}, when: 1 }); await guestFlies({ host, guest });
  for (const p of [host, guest]) await p.link({ lose: .33 });
  await guest.push(1, 0, async () => { await host.until(ls => ls.state.ship.vx > 60); await guest.page.keyboard.press('Space'); await host.until(ls => ls.state.stats.dashes > 0, null, 5000); });
  await shipOnFirefly(host); await expect(host.$('#hud-ff')).toHaveText(/✦ [1-9]/); await expect(guest.$('#hud-ff')).toHaveText(await host.$('#hud-ff').textContent());
  // the host draws its own sea's name a frame after the sea changes: wait for that before asking what the guest should match
  await host.sim(ls => ls.level('undertow')); await expect(host.$('#hud-level')).toContainText('Undertow'); await expect(guest.$('#hud-level')).toHaveText(await host.$('#hud-level').textContent());
});

test('a door that opens while nothing gets through is open for the guest as soon as the link is back', async ({ crew }) => {
  const { host, guest } = await crew.pair(); await host.calmSea(); await host.page.waitForTimeout(500);
  await host.page.evaluate(() => { const on = window.__ls.net.on, was = on.message; window.__asked = 0; on.message = (d, i) => { if (d.c === 'whole') window.__asked++; return was(d, i); }; });
  await host.link({ lose: 1 }); await host.sim(ls => { const s = ls.state; s.doorOpen[Object.keys(s.doorOpen)[0]] = true; }); await host.page.waitForTimeout(400); await host.link({ lose: 0 });
  await guest.until(ls => Object.values(ls.view.doorOpen).some(Boolean), null, 2000); await host.page.waitForTimeout(600); expect(await host.page.evaluate(() => window.__asked)).toBe(1);
});
