/* The Winter Mother's numbers. What she does with them: ship/rules/winter-mother.js.

   mark, again   how long the line lies on the ice before she glides down it: the first of a run, and each one after
   glide, past   how fast she glides, and how far past the ship she means to go
   legs          how many glides in a run, by how many cold lamps she still wears
   beat          how long she rests between two moves, by the same
   call          how long the rings lie where skaters will come up; skaters: how many; rise: how far from the ship
   shard         how long she draws breath; shards: how many she throws; fan: how far apart; speed
   snow          how long the circle lies round the ship; snowR: how wide it is
   reel          how long she stands open when a lamp is shot off, unless the crew takes all that lamp was worth sooner
   home          how fast she goes to the middle of her hall at the last; post: how fast she goes back to her post before the Door between moves */
import { TAU } from '../../engine/math.js';

export const WINTER = {
  mark: 1.1, again: 1, glide: 520, past: 300, legs: { 3: 1, 2: 2, 1: 3 }, beat: { 3: 2.6, 2: 2, 1: 1.5 },
  call: 1.2, skaters: 3, rise: 380,
  shard: 1, shards: 5, fan: .2, speed: 230,
  snow: 1.3, snowR: 330,
  reel: 6, home: 330, post: 110,
};
export const FLURRIES = 7;   // how many come up in a snow circle
export const LAMP_AT = 78;   // how far from her middle a cold lamp hangs
// the bearing of each lamp from her middle, and of its great pillar from the middle of the hall: the first due north, the others a third of the way round each
export const lampBearing = (jobs, job) => -Math.PI / 2 + Math.max(0, jobs.indexOf(job)) * TAU / jobs.length;
// where the things a mark promises will come up: n places `len` out from its middle, from bearing `a` through a sweep of `sw`. The rules put them there and the picture draws them there
export const ringPlaces = (m, n = FLURRIES) => Array.from({ length: n }, (_, k) => { const a = m.a + k * (m.sw || TAU * (n - 1) / n) / (n - 1); return [m.x + Math.cos(a) * m.len, m.y + Math.sin(a) * m.len]; });
