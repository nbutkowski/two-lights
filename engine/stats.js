/* Usage counts: anonymous events for Cloudflare Web Analytics (no cookies, no ids, nothing personal: a path like /ev/sea-2/complete/10-15 and nothing else).
   cf.js loads Cloudflare's beacon only on the live site with a token set, and never with Do Not Track or ?nostats; page views come from the beacon itself.
   An event is counted by opening /ev/<path> in a hidden frame for a few seconds: the frame is the same small page with the same beacon. */

/* usage counts: anonymous events for Cloudflare Web Analytics (no cookies, no ids, nothing personal: a path like /ev/sea-2/complete/10-15 and nothing else).
   cf.js loads Cloudflare's beacon only on the live Cloudflare site with a token set, and never with Do Not Track or ?nostats; page views come from the beacon
   itself. An event is counted by opening /ev/<path> in a hidden frame for a few seconds: the frame is the same small page with the same beacon, so each
   event shows in the dashboard as a view of that path. Sim events count once, from the host */
export const stats = {
  get ok() { return !!window.CF_BEACON && !!document.body; },
  once: {}, live: 0,
  send(path, title, once) {
    if (!this.ok || this.live >= 6) return; if (once) { if (this.once[path]) return; this.once[path] = 1; }
    try {
      const f = document.createElement('iframe'); f.src = '/ev' + path; f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:absolute;width:0;height:0;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(f); this.live++;
      setTimeout(() => { this.live--; f.remove(); }, 7000);
    } catch (e) {}
  },
};

window.addEventListener('error', e => stats.send('/error/' + String(e.message || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60), String(e.message || ''), true));
window.addEventListener('unhandledrejection', e => stats.send('/error/promise-' + String(e.reason && e.reason.message || e.reason || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50), '', true));
