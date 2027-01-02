/* Pillars: fireflies frozen in ice, out on open water. What a pillar does is in ship/rules/pillars.js; these are its numbers, and what comes while one thaws.

   hit      how near a shot has to pass to strike the ice          wake    how much light it takes before the ice starts to give
   warmth   how far from it the ship may be and still thaw it      thaw    seconds of holding ground there to free what is in it
   cools    how much of the thaw is lost each second the ship is outside its warmth
   naps     seconds alone and cold before a woken pillar has to be woken again
   out      how far from it a siege comes up                       burst   how far the thaw throws back what is near */
export const PILLAR = { hit: 34, wake: 4, warmth: 210, thaw: 8, cools: 1 / 40, naps: 9, out: 520, burst: 250 };
// the three in the Winter Mother's hall, and the one she makes of herself at the last. These do not wait: left alone they lose their thaw about as fast as they gained it
export const GREAT = { warmth: 220, thaw: 7, out: 400, cools: 1 / 7 }, LAST = { warmth: 260, thaw: 15, out: 430, cools: 1 / 15 };

/* A siege is what comes at a pillar while it thaws, from all sides. waves: [seconds after it woke, which shadow, how many]. every: it starts over after so long.
   They come in the order the crew wakes pillars, whichever pillars those are: the first is the gentlest, and the last one goes on for every pillar after it. */
export const SIEGES = [
  { waves: [[2, 'wisp', 2], [5.5, 'wisp', 2]] },
  { waves: [[1.5, 'wisp', 4], [5.5, 'wisp', 3]] },
  { waves: [[1.5, 'skater', 2], [5, 'wisp', 4]] },
  { waves: [[1.5, 'flurry', 5], [5, 'skater', 2], [7.5, 'wisp', 2]] },
  { waves: [[1.5, 'skater', 3], [4.5, 'flurry', 5], [7.5, 'hunter', 1]] },
  { waves: [[1.5, 'hunter', 2], [4, 'skater', 3], [7, 'flurry', 6]] },
  { waves: [[1.5, 'spitter', 1], [2.5, 'skater', 3], [5.5, 'flurry', 6], [9, 'hunter', 2]] },
];
// the last pillar is the Winter Mother herself: her brood comes for her, and keeps coming
export const LAST_SIEGE = { waves: [[1.5, 'skater', 2], [4.5, 'flurry', 4], [8, 'skater', 2], [11, 'flurry', 4], [11.5, 'hunter', 1]], every: 13.5 };
