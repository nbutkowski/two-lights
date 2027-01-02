/* What this device has been doing lately, in lines of text a player can hand over when the game was slow. It keeps the last `keep` lines and no more. Needs no page.
   hide: takes out of a line what nobody else should read. */
export function makeLog({ keep = 700, now = () => performance.now(), hide = s => s } = {}) {
  const lines = Array(keep).fill(''), began = now(); let n = 0, pictures = 0, slowest = 0, work = 0, since = began;
  return {
    note(what, more = '') { lines[n++ % keep] = hide(`${((now() - began) / 1000).toFixed(1).padStart(7)}  ${what}${more === '' ? '' : ': ' + more}`); },
    // one picture: ms since the one before, and ms of the game's own work in it. Only adds up, since this is asked in the middle of playing
    picture(gap, spent) { pictures++; work += spent; if (gap > slowest) slowest = gap; },
    // what came together since the last time this was asked
    tally() {
      const t = now(), sum = { fps: Math.round(pictures * 1000 / Math.max(1, t - since)), slowest: Math.round(slowest), work: pictures ? work / pictures : 0 };
      pictures = slowest = work = 0; since = t; return sum;
    },
    text() { return (n <= keep ? lines.slice(0, n) : [...lines.slice(n % keep), ...lines.slice(0, n % keep)]).join('\n'); },
  };
}
