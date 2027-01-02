/* What the debug log says. Needs no page, so it is tested on its own. */
const kb = n => (n / 1024).toFixed(1);

// was, is: what was the case and what is now, by name. A line for each that differs
export const whatChanged = (was, is) => Object.keys(is).filter(k => was[k] !== is[k] && !(was[k] === undefined && !is[k])).map(k => `${k}: ${is[k] === '' || is[k] === false ? 'no' : is[k] === true ? 'yes' : is[k]}`);

export const pictureWords = ({ fps, slowest, work }) => `${fps} fps, slowest ${slowest} ms, work ${work.toFixed(1)} ms`;

// a link's report, and the one before it, `since` ms ago
export function linkWords({ way, trip, sent, got, was, since }) {
  const rate = (a, b) => kb(Math.max(0, a - b) * 1000 / Math.max(1, since));
  return `${way}, there and back ${trip === null ? '?' : trip} ms${was ? `, up ${rate(sent, was.sent)} down ${rate(got, was.got)} KB/s` : ''}`;
}
