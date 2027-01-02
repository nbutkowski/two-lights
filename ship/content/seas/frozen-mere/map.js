/* The lie of the Frozen Mere: one round lake, and the Winter Mother's hall beyond its far shore. What each setting does: ship/content/mere.js.
   The way across, from the cove at the bottom: west to the first pillars out on the ice, back through the middle along the Race, east to the twins,
   then north to the last pillar and the Sound. A pillar ('P') is a firefly frozen in ice: ship/rules/pillars.js. */
export const MAP = {
  plan: 'mere', layout: 4, seed: 6606, caves: [],
  lake: 24, cove: 7, sound: 4, hall: 9,
  islets: [[-6, 9, 1.2], [6, 14, 1.1], [-18, -7, 1.3], [8, -7, 1.3], [-5, -14, 1.1], [17, 0, 1.2], [-2, 7, 1]],
  race: { rows: [-1, 0, 1], from: -9, to: 9, way: '>' },
  put: [
    // the cove: the start, the first pillar, with rock at both shoulders, and a crystal in the mouth of it
    ['S', 0, 29], ['P', 0, 25], ['c', 0, 23], ['f', 0, 21], ['f', -3, 18],
    // south-west: skaters out in the open, then a pillar with nothing to put a back against
    ['s', -6, 16], ['P', -10, 13], ['f', -13, 9], ['h', -17, 8], ['f', -16, 5], ['I', -19, 3],
    // west: the third pillar, and a crystal before the Race
    ['P', -15, -2], ['f', -12, -4], ['c', -10, -2],
    // the Race, which runs east through the middle, and the pillar that stands in it
    ['f', -6, 0], ['P', 0, 0], ['f', 6, 0],
    // east: the twins, near enough that one place warms both, and a crystal on the way north from them
    ['f', 11, 3], ['P', 12, 7], ['P', 15, 7], ['h', 18, 4], ['c', 14, 2],
    // north-east and north: hunters, spitters, a crystal, and the last pillar
    ['b', 14, -2], ['f', 15, -5], ['E', 18, -8], ['f', 12, -10], ['c', 8, -12], ['p', 5, -13], ['f', 4, -16], ['P', 0, -18], ['f', 0, -22],
    // the Sound: a crystal, moss, and nothing else
    ['c', 0, -26], ['h', -2, -25], ['h', 2, -27],
  ],
};
