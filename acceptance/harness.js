/* Devices and what a player does with them. Every device is a fresh browser profile; every test has its own server. Nothing outlives a test. */
const base = require('@playwright/test');
const { devices } = base;
const { startWorld } = require('./server');
const { QUIET_BROWSER, noLoudspeaker } = require('./silence');
const { expect } = base;

const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const TV = { engine: 'chromium', screen: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 } };
// The guest is always an Android phone, so the iphone project plays iPhone with Android. Two headless WebKits cannot meet:
// each hides its own address, and one side has to show one
const { defaultBrowserType, ...pixel } = devices['Pixel 7'], GUEST = { engine: defaultBrowserType, screen: pixel };
const LOCAL_RTC = ['--disable-features=WebRtcHideLocalIpsWithMdns'];   // headless pages on one machine find each other by address

/* Runs in every page before the game does: seeded dice; a link that can be made slow, frozen, lossy or stuck, or made to lose its first words, for what this device sends; and a stopwatch on each frame */
function instruments(seed) {
  let a = seed; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const link = window.__link = { delay: 0, jitter: 0, frozen: false, stuck: false, lose: 0, lostAtOpen: false, bytes: 0 }, send = RTCDataChannel.prototype.send; let waiting = [];
  // lose: the share of messages that never arrive, on a channel that does not send them again. stuck: a channel that does is waiting for one, and holds all behind it
  const sentAgain = channel => channel.maxRetransmits !== 0;
  RTCDataChannel.prototype.send = function (d) {
    // Chrome now and then loses what the side that answered a call sends in the very turn its link opens. With lostAtOpen it always does
    const now = window.event; if (link.lostAtOpen && now && now.type === 'open' && now.target === this) return;
    link.bytes += d.byteLength || d.size || d.length || 0;
    if (link.lose && !sentAgain(this) && Math.random() < link.lose) return;
    if (!link.delay && !link.jitter && !link.frozen && !link.stuck && !waiting.length) return send.call(this, d);
    waiting.push({ channel: this, d, at: performance.now() + link.delay + Math.random() * link.jitter });   // in order, as the real channel is
  };
  setInterval(() => {
    const held = new Set(), now = performance.now();
    waiting = waiting.filter(m => {
      if (held.has(m.channel) || link.frozen || (link.stuck && sentAgain(m.channel)) || m.at > now) { held.add(m.channel); return true; }
      try { send.call(m.channel, m.d); } catch (e) {} return false;
    });
  }, 4);
  const frames = window.__frames = [], raf = window.requestAnimationFrame.bind(window);
  // a phone that is locked, or showing another app: the page draws nothing and knows it is not in front, and its link stays up
  let away = false; const held = [];
  window.__putAway = on => { away = on; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => away ? 'hidden' : 'visible' }); document.dispatchEvent(new Event('visibilitychange')); if (!on) held.splice(0).forEach(f => window.requestAnimationFrame(f)); };
  window.requestAnimationFrame = f => away ? held.push(f) : raf(now => { const t = performance.now(); f(now); frames.push(performance.now() - t); if (frames.length > 5000) frames.shift(); });
}
// WebKit reports this when a link drops with a snapshot half sent: binary data on the first lane, a string on the newest. The game carries on and reconnects
const HARMLESS = /^Error sending (binary data|string) through RTCDataChannel\.$/;

class Device {
  constructor(name, page) { this.name = name; this.page = page; }
  $(sel) { return this.page.locator(sel); }
  async tap(sel) { const el = this.$(sel); if (this.isTv) await el.click(); else await el.tap(); }
  // read or arrange the simulation through the game's own window.__ls. Only the device that runs the sea (solo, host, TV) has a state
  sim(fn, arg) { return this.page.evaluate(`(${fn})(window.__ls, ${JSON.stringify(arg === undefined ? null : arg)})`); }
  async until(fn, arg, timeout = 15_000) {
    await this.page.waitForFunction(`(${fn})(window.__ls, ${JSON.stringify(arg === undefined ? null : arg)})`, null, { timeout, polling: 50 })
      .catch(e => { throw new Error(`${this.name}: never became true: ${fn}\n${e.message}`); });
  }
  // a thumb down on the sea, pushed that way, held while body runs, then lifted
  async push(dx, dy, body) {
    const b = await this.$('#c').boundingBox(), x = b.x + b.width * .5, y = b.y + b.height * .6, m = this.page.mouse;
    await m.move(x, y); await m.down(); await m.move(x + dx * 80, y + dy * 80, { steps: 4 });
    try { await body(); } finally { await m.up(); }
  }
  link(faults) { return this.page.evaluate(f => { Object.assign(window.__link, f); }, faults); }
  putAway(on) { return this.page.evaluate(on => window.__putAway(on), on); }
  // the how-to cards, then the opening scene, by their buttons
  async readHowto() { await expect(this.$('#s-howto')).toBeVisible(); await this.tap('#btn-howto-skip'); await expect(this.$('#s-howto')).toBeHidden(); }
  async skipScene() { await expect(this.$('#s-cut')).toBeVisible(); await this.tap('#btn-cut-skip'); await expect(this.$('#s-cut')).toBeHidden(); }
  // on the device that runs the sea: nothing in the water, no talk to come, nothing can hurt, so a test sees only what it is about
  calmSea() {
    return this.sim(ls => { const s = ls.state; s.cues.length = 0; s.scene.length = 0; s.queue.length = 0; s.enemies.length = 0; s.waves.fill(true); s.spores.fill(true); s.ambientT = 1e6; s.introT = 0; s.ship.inv = 1e6; });
  }
}

const test = base.test.extend({
  world: async ({}, use) => { const w = await startWorld(); await use(w); await w.stop(); },

  crew: async ({ world, playwright, browserName, contextOptions, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch }, use, info) => {
    const browsers = {}, contexts = [], trouble = [];
    const browser = async engine => browsers[engine] = browsers[engine] || await playwright[engine].launch({ headless: info.project.use.headless !== false, args: engine === 'chromium' ? [...LOCAL_RTC, ...QUIET_BROWSER] : [] });
    const PHONE = { engine: browserName, screen: { ...contextOptions, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } };
    const open = async (name, path, { engine, screen }) => {
      const b = await browser(engine), ctx = await b.newContext(screen); contexts.push(ctx);
      await ctx.route(u => u.protocol.startsWith('http') && u.hostname !== '127.0.0.1', r => { trouble.push(`${name} reached for the internet: ${r.request().url()}`); return r.abort(); });
      await ctx.addInitScript(noLoudspeaker); await ctx.addInitScript(instruments, hash([process.env.ACCEPTANCE_SEED, info.titlePath.join('/'), name].join('|')));
      const page = await ctx.newPage(); page.on('pageerror', e => HARMLESS.test(e.message) || trouble.push(`${name}: ${e.stack || e.message}`));
      await page.goto(world.url + path);
      const d = new Device(name, page); d.isTv = screen === TV.screen; return d;
    };
    const crew = {
      phone: (name, path = '') => open(name, path, PHONE),
      guest: (path = '') => open('Guest', path, GUEST),
      tv: (path = 'tv') => open('TV', path, TV),
      // a phone that died, started again: the same phone, a new page. A closed page says no goodbye
      async restarted(d, path = '') { const ctx = d.page.context(); await d.page.close(); const page = await ctx.newPage(); page.on('pageerror', e => HARMLESS.test(e.message) || trouble.push(`${d.name}: ${e.stack || e.message}`)); await page.goto(world.url + path); return new Device(d.name, page); },
      // alone with the copilot, past the cards and the opening scene
      async solo() { const p = await crew.phone('Solo'); await p.tap('#btn-solo'); await p.readHowto(); await p.skipScene(); return p; },
      // two phones in the lobby: one reads out the code, the other types it. links is what is wrong with the host's link or the guest's, if anything, and path what both add to the address
      async lobby(save, links = {}) {
        const host = await crew.phone('Host', links.path), guest = await crew.guest(links.path);
        if (save) { await host.page.evaluate(s => localStorage.setItem('ls-save-v2-0', JSON.stringify(s)), save); await host.page.reload(); }
        await host.tap('#btn-host'); await expect(host.$('#host-status')).toHaveText('Waiting for your partner…');
        const code = await host.$('#host-code').textContent(); if (links.host) await host.link(links.host); if (links.guest) await guest.link(links.guest);
        await guest.tap('#btn-join'); await guest.$('#join-code').fill(code); await guest.tap('#btn-join-go');
        return { host, guest, code };
      },
      // both aboard. With a save, the host picks that journey up and there is no opening scene
      async pair(save, links) { const p = await crew.lobby(save, links); await p.guest.readHowto(); await p.host.readHowto(); if (!save) await p.host.skipScene(); await expect(p.guest.$('#s-cut')).toBeHidden(); return p; },
      // the TV on its lobby screen, and phones that follow the link in its QR code. tvLink is what is wrong with the TV's link, if anything
      async tvLobby(phones, tvLink) {
        const tv = await crew.tv(); await tv.tap('#btn-tv-begin');
        await expect(tv.$('#tv-qr svg')).toBeVisible(); await expect(tv.$('#tv-code')).toHaveText(/^[A-Z]{4}$/);
        const code = await tv.$('#tv-code').textContent(), pads = []; if (tvLink) await tv.link(tvLink);
        for (let i = 0; i < phones; i++) { const p = await crew.phone(`Player ${i + 1}`, `?join=${code}`); await expect(p.$('#ctrl-badge')).toHaveText(`Player ${i + 1}`); await expect(p.$('#s-ctrl')).toBeVisible(); pads.push(p); }
        return { tv, code, pads };
      },
      async tvSail(phones, tvLink) {
        const t = await crew.tvLobby(phones, tvLink); await t.pads[0].tap('#btn-ctrl-start');
        for (const p of t.pads) await p.readHowto();
        await t.pads[0].skipScene(); await expect(t.tv.$('#s-cut')).toBeHidden(); await expect(t.tv.$('#s-wait')).toBeHidden(); return t;
      },
    };
    await use(crew);
    await Promise.all(contexts.map(c => c.close())); await Promise.all(Object.values(browsers).map(b => b.close()));
    expect(trouble, 'script errors, or requests that left this machine').toEqual([]);
  },
});
module.exports = { test, expect };
