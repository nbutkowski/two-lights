const { test, expect } = require('../harness');

test('two phones crew the ship on the TV', async ({ crew }) => {
  const { tv, pads: [one, two] } = await crew.tvSail(2); await tv.calmSea();
  const x0 = await tv.sim(ls => ls.state.ship.x);
  await one.push(1, 0, () => tv.until((ls, x) => ls.state.ship.x > x + 40, x0));
  await two.push(0, -1, () => tv.until(ls => ls.state.bullets.length > 0));
  await two.tap('.st[data-st="3"]'); await tv.until(ls => ls.state.crew[1].station === 3);
  await two.tap('#btn-menu'); await expect(tv.$('#wait-sub')).toHaveText('Player 2 opened the menu');
  await two.tap('#btn-resume'); await expect(tv.$('#s-wait')).toBeHidden();
});

test('one phone sails with the copilot, and a second joins on the way', async ({ crew }) => {
  const { tv, code } = await crew.tvSail(1); await tv.calmSea();
  await tv.until(ls => ls.state.crew[1].station > 0);
  const two = await crew.phone('Player 2', `?join=${code}`); await two.readHowto();
  await tv.until(ls => ls.net.has(1)); const was = await tv.sim(ls => ls.state.crew[1].station), to = was === 3 ? 2 : 3;
  await two.tap(`.st[data-st="${to}"]`); await tv.until((ls, s) => ls.state.crew[1].station === s, to);
});

test('the TV holds the sea while Player 1 is gone', async ({ crew }) => {
  const { tv, code, pads: [one] } = await crew.tvSail(1);
  await one.page.goto('about:blank'); await expect(tv.$('#s-wait')).toBeVisible(); await expect(tv.$('#wait-code')).toHaveText(code);
  const t = await tv.sim(ls => ls.state.time); await tv.page.waitForTimeout(400); expect(await tv.sim(ls => ls.state.time)).toBe(t);
  const back = await crew.phone('Player 1 again', `?join=${code}`); await back.readHowto();
  await expect(tv.$('#s-wait')).toBeHidden(); await tv.until((ls, was) => ls.state.time > was, t);
});

// a flat battery or a lost signal says no goodbye
test('the TV holds the sea when Player 1’s phone dies', async ({ crew }) => {
  const { tv, pads: [one] } = await crew.tvSail(1);
  await one.page.close(); await expect(tv.$('#s-wait')).toBeVisible({ timeout: 12_000 });
});

test('a third phone finds no seat', async ({ crew }) => {
  const { tv, code } = await crew.tvLobby(2); const three = await crew.phone('Third', `?join=${code}`);
  await three.page.waitForTimeout(2000); await expect(three.$('#s-ctrl')).toBeHidden();
  await expect(tv.$('.tvp.on')).toHaveCount(2);
});

// Chrome now and then loses what a TV sends in the instant a phone's link opens. So the phone says hello first, and the TV answers
test('a phone gets its seat though the TV’s first words to it are lost', async ({ crew }) => {
  const { pads: [one] } = await crew.tvLobby(2, { lostAtOpen: true });
  await expect(one.$('#ctrl-partner')).toHaveText('Player 2 is aboard ✦');
});

test('a phone that joins a sea under way gets its controls though the TV’s first words to it are lost', async ({ crew }) => {
  const { tv, code } = await crew.tvSail(1, { lostAtOpen: true }); await tv.calmSea();
  const two = await crew.phone('Player 2', `?join=${code}`); await two.readHowto();
  await two.tap('.st[data-st="3"]'); await tv.until(ls => ls.state.crew[1].station === 3);
});

test('Player 1, whose phone died, is Player 1 again though the TV had not noticed', async ({ crew }) => {
  const { tv, code, pads: [one] } = await crew.tvSail(1); await tv.calmSea();
  const back = await crew.restarted(one, `?join=${code}`); await expect(back.$('#s-howto')).toBeVisible({ timeout: 5000 });
  expect(await tv.sim(ls => [ls.net.has(0), ls.net.has(1)])).toEqual([true, false]); await back.readHowto();
  const t = await tv.sim(ls => ls.state.time); await tv.until((ls, was) => ls.state.time > was + .5, t); await expect(tv.$('#s-wait')).toBeHidden();
});

test('the TV waits while Player 1’s phone is put away, and the copilot stands in for Player 2', async ({ crew }) => {
  const { tv, pads: [one, two] } = await crew.tvSail(2);
  await one.putAway(true); await expect(tv.$('#s-wait')).toBeVisible({ timeout: 4000 }); await one.putAway(false); await expect(tv.$('#s-wait')).toBeHidden();
  await two.putAway(true); await tv.until(ls => ls.net.quiet(1)); await expect(tv.$('#s-wait')).toBeHidden(); await tv.calmSea();
  const t = await tv.sim(ls => ls.state.time); await tv.until((ls, was) => ls.state.time > was + .5, t);
});
