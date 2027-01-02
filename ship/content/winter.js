/* The Winter Mother's numbers. What she does with them: ship/rules/winter-mother.js.

   mark, again   how long the line lies on the ice before she glides down it: the first of a run, and each one after
   glide, past   how fast she glides, and how far past the ship she means to go
   legs          how many glides in a run, by how many cold lamps she still wears
   beat          how long she rests between two moves, by the same
   call          how long the rings lie where skaters will come up; skaters: how many; most: how many she keeps about at once; rise: how far from the ship
   shard         how long she draws breath, with the fan she will throw marked on the ice; shards: how many; fan: how far apart; speed; reach: how far the marks run
   aims          how long before the throw her aim stops following the ship
   snow          how long the circle lies round the ship; snowR: how wide it is
   reel          how long she stands open when a lamp is shot off, unless the crew takes all that lamp was worth sooner
   soft          how long a lamp stays soft before its light goes back into the ice it came from; back: how thawed that pillar then is
   home          how fast she goes to the middle of her hall at the last; post: how fast she goes back to her post between moves
   hurry         how fast she goes there when a lamp has gone soft; settle: how long she then stands before her next move */
import { TAU } from '../../engine/math.js';

export const WINTER = {
  mark: 1.1, again: 1, glide: 520, past: 300, legs: { 3: 1, 2: 2, 1: 2 }, beat: { 3: 2.6, 2: 2.2, 1: 1.7 },
  call: 1.2, skaters: 2, most: 3, rise: 380,
  shard: 1.1, shards: 5, fan: .2, speed: 230, reach: 520, aims: .3,
  snow: 1.3, snowR: 330,
  reel: 6, soft: 14, back: .5, home: 150, post: 220, hurry: 420, settle: 1.2,
};
/* The rime: with two lamps left or fewer, the cold comes back to a pillar that is thawing. Teeth of ice stand in a ring round it, and then fly in to it.
   from    how many lamps she has left when it begins
   at      how far thawed the pillar is each time it comes, by how many lamps she has left (none: the last pillar, which is herself)
   tell    how long the teeth stand before they fly; out: how far from the pillar; shards: how many; speed
   chill   how much of the thaw each one that reaches the pillar takes back */
export const RIME = { from: 2, at: { 2: [.45], 1: [.35, .7], 0: [.3, .65] }, tell: 1.4, out: 250, shards: 12, speed: 150, chill: .015 };
/* The Door's wind: with one lamp left or none, she lets the cold behind the Door into the hall while a pillar thaws. It blows south, from the Door, in gusts,
   and carries the ship as the Race does.
   from    how many lamps she has left when it begins
   first   how long after the pillar is woken before the first gust is warned of; lull: how long between gusts
   tell    how long the streaks lie on the ice before it blows; blows: for how long; speed: how fast it carries the ship */
export const WIND = { from: 1, first: 2, lull: 5, tell: 1.3, blows: 4, speed: 130 };
export const FLURRIES = 7;   // how many come up in a snow circle
export const LAMP_AT = 78;   // how far from her middle a cold lamp hangs
// the bearing of each lamp from her middle, and of its great pillar from the middle of the hall: the first due north, the others a third of the way round each
export const lampBearing = (jobs, job) => -Math.PI / 2 + Math.max(0, jobs.indexOf(job)) * TAU / jobs.length;
// where the things a mark promises will come from: n places `len` out from its middle, from bearing `a` through a sweep of `sw`. The rules put them there and the picture draws them there
export const ringPlaces = (m, n = FLURRIES) => Array.from({ length: n }, (_, k) => { const a = m.a + k * (m.sw || TAU * (n - 1) / n) / (n - 1); return [m.x + Math.cos(a) * m.len, m.y + Math.sin(a) * m.len]; });
