/* The lie of the Shallows: a river mouth. A channel winds up from the start and opens into a lagoon; three coves lie off the lagoon; the nest is
   in the middle of it. What each setting does: ship/content/rivermouth.js. */
export const MAP = {
  plan: 'rivermouth', layout: 3, seed: 1101, cageGuards: 2, size: [68, 75],
  // the lagoon is the Hollow Mother's ground: three standing stones round the nest, glow moss on either side, and a crystal in the neck of each cove
  lagoon: { at: [34, 30], r: 8, holds: [['#', -4, 3], ['#', 4, 3], ['#', 0, -5], ['h', -6, -2], ['h', 6, -2], ['c', -11, 0], ['c', 0, -11], ['c', 11, 0]] },
  channel: { from: [31, 69], bends: [[39, 62], [30, 54], [38, 46], [34, 38.5]], width: 2.7,
    // one thing at a time, on the way up: a firefly, one wisp, a firefly, one barnacle that spits, glow moss, a firefly, a gem, a crystal
    holds: [['f', .09], ['a', .25], ['f', .36, .8], ['k', .534, -2.2], ['h', .63, 1.2], ['f', .71, -.8], ['M', .82, .6], ['c', .95]] },
  coves: [
    // wisps, from every side at once, and a beacon to keep a light on: the cove for the two lights
    { name: 'Wisp Cove', at: [-21.5, 0], size: [8, 7], neck: 4.4, isle: [2.6, 2], holds: [['w', 4, -3], ['f', 0, -4.6], ['f', -5.6, -1], ['w', -3, 4], ['f', -1, 4.6], ['f', 4, 3.6],
      // a recess in the far shore with a gem in it, behind a door: its beacon, back by the isle, wants a light held on it, and the wisps come while it is.
      // The recess opens on to the cove, so that whatever is after a ship in there can get at it
      ['A', -9.5, 0, true], ['.', -8.5, 0, true], ['.', -8.5, 1, true], ['.', -9.5, 1, true], ['U', -7.5, 0, true], ['U', -7.5, 1, true], ['u', 2, 3.4]] },
    // barnacles on the isle, and spitters at the back: the cove for the shield
    { name: 'Barnacle Cove', at: [0, -20.5], size: [7.5, 6.5], neck: 4.4, isle: [2.4, 1.8], holds: [['k', -3, .5], ['f', -5, 0], ['k', 0, -2.6], ['p', -3, -4], ['f', 0, -4.6], ['E', 2, -5], ['k', 3, .5], ['f', 5, 0], ['f', 4, 3]] },
    // hunters that dive, a lurker, and stones to put between them and the ship: the cove for the helm
    { name: 'Hunters\' Cove', at: [21.5, 0], size: [8.5, 7], neck: 4.4, isle: [2.2, 2.2], holds: [['b', -3, -4], ['f', 0, -4.8], ['#', 4, -4], ['f', 6.4, -1], ['L', 6, 1.6], ['b', 3, 4.4], ['#', -4, 4], ['f', 0, 4.8], ['f', -5, 2.5]] },
  ],
};
