/* The lie of the Night Sea: open dark water with the Big Dark's lair in the middle of it, the islands in a ring round the lair, each with its lighthouse,
   and what waits in the dark between them. What each setting does: ship/content/islands.js. Going clockwise from the harbour, which is at the bottom. */
export const MAP = {
  plan: 'islands', layout: 5, lair: 'cross', seed: 4404, reefs: .2, caves: [], caged: true, cageGuards: 2, guards: 'shade',
  islands: [
    { island: 'harbour', at: [0, 30] },
    { island: 'glade', at: [-15, 20] },
    { island: 'camp', at: [-25, 4] },
    { island: 'shelf', at: [-19, -15] },
    { island: 'twins', at: [0, -25] },
    { island: 'outpost', at: [19, -15] },
    { island: 'ledge', at: [25, 4] },
    { island: 'dell', at: [15, 20] },
    // off the ways
    { island: 'nursery', at: [-27, 16] },
    { island: 'hoard', at: [28, -8] },
  ],
  water: [
    // the calm stretch from the harbour up to the lair's door
    { put: 'c', at: [0, 17] }, { put: 'h', at: [-2, 21] },
    // a firefly on each of the longer ways, to be seen from the light before it
    { put: 'f', at: [-20, 12] }, { put: 'f', at: [-22, -6] }, { put: 'f', at: [-11, -20] }, { put: 'f', at: [11, -20] }, { put: 'f', at: [22, -6] }, { put: 'f', at: [20, 12] },
    // out of the harbour, either way: wisps
    { put: 'w', at: [-8, 24] }, { put: 'w', at: [8, 24] },
    // beyond each glade, where a ship that has lit its lighthouse is still in the light: spit, which dies there
    { put: 'p', at: [-17, 15] }, { put: 'p', at: [17, 15] },
    // up the west side: lurkers by the firefly, then a pack and a whirl before the shelf
    { put: 'L', at: [-22, 11] }, { put: 'L', at: [-18, 13] },
    { put: 'b', at: [-23, -7] }, { put: 'W', at: [-25, -3] },
    { put: 'C', at: [-19, -21] },   // a carapace asleep north of the shelf, by the firefly there
    { put: 'w', at: [-12, -21] },
    // up the east side: spores and a whirl to the ledge, whose cage is in its light, then a pack before the outpost, whose two are out in the dark, and thieves on the way to the twins.
    // So whichever way round the ring is flown, a cage in a light is met before a cage in the dark
    { put: 'd', at: [19, 9] }, { put: 'd', at: [23, 12] }, { put: 'W', at: [17, 12] },
    { put: 'b', at: [23, -4] },
    { put: 'C', at: [19, -21] },
    { put: 'm', at: [12, -21] },
  ],
};
