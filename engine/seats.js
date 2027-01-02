/* Who gets which place when a phone calls. Needs no page and no link, so it is tested on its own.
   A phone that died says no goodbye, and its dead link keeps its place for some ten seconds. Its player is back sooner than that, and wants the same place. */

// every device that is in front says something at least twice a second. One not heard from for QUIET_MS is asleep, gone, or cut off
export const BEAT_MS = 500, QUIET_MS = 2000;
// the same phone is calling, so its old link is surely dead once it has missed two beats. If it has not, that is another page on the same phone
const MISSED_MS = 1000;

// links: for each place null, or { pass, heardAt }. pass: what the caller says it is. Gives the place it may have, or -1 for none yet: ask again until `last`
export function placeFor(links, pass, now, last = false) {
  const own = pass ? links.findIndex(l => l && l.pass === pass) : -1;
  if (own >= 0 && now - links[own].heardAt > MISSED_MS) return own;
  if (own >= 0 && !last) return -1;
  const free = links.findIndex(l => !l); if (free >= 0) return free;
  return links.findIndex(l => now - l.heardAt > QUIET_MS);
}
