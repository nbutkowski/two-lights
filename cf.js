/* Cloudflare Web Analytics, only on the Cloudflare site. Paste the site's beacon token between the quotes (Cloudflare dashboard,
   Web Analytics, the site, Manage site, the token in the snippet). Empty: nothing is loaded and the game counts nothing.
   The beacon is Cloudflare's own, loaded from the host that serves the game: no cookies, no identifiers, page views and the game's
   counting paths under /ev/ only. Off with Do Not Track, with ?nostats on the address, or anywhere but *.pages.dev or the live domain */
(function () {
  const TOKEN = '030d971c7ca64642a088064b4c604fe2';
  const LIVE = /\.pages\.dev$/.test(location.hostname);
  if (!TOKEN || !LIVE || navigator.doNotTrack === '1' || /[?&]nostats/.test(location.search)) return;
  try { if (localStorage.getItem('ls-nostats')) return; } catch (e) {}
  window.CF_BEACON = TOKEN;
  const s = document.createElement('script'); s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN, spa: false })); document.head.appendChild(s);
})();
