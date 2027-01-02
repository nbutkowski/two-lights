/* When, by the host's clock, a guest's picture is. Snapshots leave the host evenly and come unevenly. Drawn by when they came, everything that moves would hurry and dawdle with the network.
   So each says when it left (`at`), and the picture goes through the host's time at an even pace, as little behind as this link allows. Needs no page, so it is tested on its own. */
import { clamp } from '../../engine/math.js';

const KEPT = 40, ENOUGH = .95;         // judged by the last KEPT snapshots, about two seconds: the lag at which ENOUGH of them would have come in time
const SLOWER = .1, FASTER = .05;       // how much the pace may differ from the clock's while the lag changes. Nobody sees a twentieth
const ANOTHER = 700;                   // ms. A lag this wrong is another host's clock, or one that slept: start anew

export function playoutClock() {
  let lags = [], lag = null, newest = null, last = 0;
  return {
    // a snapshot that left at `at`, by the host's clock, came at `now`, by this one's
    came(at, now) {
      // for the picture to keep moving until this one was here, it had to be this far behind: at the one before it
      if (newest !== null && at > newest && at - newest < ANOTHER) { lags.push(now - newest); if (lags.length > KEPT) lags.shift(); }
      if (lag !== null && Math.abs(now - at - lag) > ANOTHER) { lags = []; lag = null; }
      newest = at; if (lag === null) { lag = now - at; last = now; }
    },
    // how many ms the picture at `now` is behind the newest snapshot
    behind(now) { return lag === null ? 0 : Math.max(0, newest - (now - lag)); },
    // the moment in the host's time to draw at `now`. Never past the newest snapshot: with nothing new, the picture stands, and goes on from there
    when(now) {
      if (lag === null) return 0;
      const passed = Math.max(0, now - last); last = now;
      if (lags.length) { const sorted = [...lags].sort((a, b) => a - b), want = sorted[Math.floor((sorted.length - 1) * ENOUGH)]; lag += clamp(want - lag, -FASTER * passed, SLOWER * passed); }
      lag = Math.max(lag, now - newest); return now - lag;
    },
  };
}
