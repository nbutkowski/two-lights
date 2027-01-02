/* The engine is for any game. The smallest one there is, examples/two-dots, uses nothing else. */
const { test, expect } = require('../harness');

test('two phones can play a game that is not Lantern Ship', async ({ crew }) => {
  const host = await crew.phone('Host', '../examples/two-dots/'), guest = await crew.guest('../examples/two-dots/'), dots = d => d.page.evaluate(() => window.__dots.state.dots);
  await host.tap('#host'); await expect(host.$('#word')).toHaveText('Waiting for your partner…');
  await guest.$('#code').fill(await host.$('#code').inputValue()); await guest.tap('#join');
  await expect(guest.$('#menu')).toBeHidden(); await expect(host.$('#menu')).toBeHidden();
  const [mine, theirs] = await dots(host);
  await guest.push(1, 0, () => expect.poll(async () => (await dots(host))[1].x, { message: 'the guest’s thumb moves its dot on the host' }).toBeGreaterThan(theirs.x + 60));
  await host.push(-1, 0, () => expect.poll(async () => (await dots(guest))[0].x, { message: 'and the guest sees the host’s dot move' }).toBeLessThan(mine.x - 60));
});

// half a minute of a boss fight, played for real but faster than the clock. Says how many sounds were made, and how many can still reach the speaker, early on and at the end
const bossFight = (page, muted) => page.evaluate(async muted => {
  const { makeMusic } = await import(new URL('/engine/music.js', location.href)), { TUNES } = await import(new URL('/ship/content/tunes.js', location.href));
  const END = 30, real = new OfflineAudioContext(2, END * 44100, 44100), feeds = new Map(), node = AudioNode.prototype, { connect, disconnect } = node, timer = window.setInterval; let now = 0, made = 0, tick;
  const card = new Proxy(real, { get: (c, k) => k === 'currentTime' ? now : k === 'state' ? 'running' : typeof c[k] === 'function' ? c[k].bind(c) : c[k] });
  node.connect = function (to, ...rest) { if (to instanceof AudioNode) { made++; feeds.set(this, [...(feeds.get(this) || []), to]); } return connect.call(this, to, ...rest); };
  node.disconnect = function (...a) { feeds.delete(this); return disconnect.apply(this, a); };
  window.setInterval = f => { tick = f; return 0; };
  try {
    const band = makeMusic(TUNES); band.init(card); band.setMute(muted); band.setMood('boss', true); made = 0;
    const play = to => { for (; now < to; now += .04) tick(); }, heard = () => {
      const into = new Map(); for (const [n, tos] of feeds) for (const to of tos) into.set(to, [...(into.get(to) || []), n]);
      const seen = new Set([real.destination]); for (const n of seen) for (const m of into.get(n) || []) seen.add(m); return seen.size;
    };
    let early = 0; play(1);
    for (let s = 1; s < END; s++) real.suspend(s).then(() => { if (s === 10) early = heard(); now = s; play(s + 1); real.resume(); });
    await real.startRendering(); return { made, early, late: heard() };
  } finally { Object.assign(node, { connect, disconnect }); window.setInterval = timer; }
}, muted);

test('the music costs no more after an hour than at the start', async ({ crew }) => {
  const { page } = await crew.phone('Host', '../examples/two-dots/'), music = await bossFight(page, false);
  expect(music.made, 'the band played').toBeGreaterThan(1000);
  expect(music.late, 'notes that have ended are unplugged').toBeLessThan(music.early * 1.5);
});

test('muted music is not played at all', async ({ crew }) => {
  const { page } = await crew.phone('Host', '../examples/two-dots/');
  expect((await bossFight(page, true)).made).toBe(0);
});
