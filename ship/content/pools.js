// The pools, as ASCII art: small calm waters off a gyre's bank. Any sea laid out as gyres may use any of them. The legend is the one in caves.js.
// Each is drawn with its mouth in the bottom row, on the stream; gyres.js turns it to face the bank it is put on.
// A '?' is filled from the `holds` of whoever places the pool: a beacon's letter, or the gems in a vault.
export const POOLS = {
  // where the ship starts: nothing moves here
  harbour: [
    '#############',
    '###.......###',
    '##....S....##',
    '#...........#',
    '#.f.......c.#',
    '##.........##',
    '####.....####',
  ],
  // a rest: moss for a light, and a crystal
  cove: [
    '#######',
    '#.f.h.#',
    '#..c..#',
    '##...##',
  ],
  nook: [
    '#########',
    '#.f...f.#',
    '#...w...#',
    '#.......#',
    '###...###',
  ],
  den: [
    '###########',
    '#f...#...f#',
    '#....#....#',
    '#....b....#',
    '#....f....#',
    '####...####',
  ],
  ledge: [
    '#########',
    '#f..#..f#',
    '#...p...#',
    '#.......#',
    '###...###',
  ],
  // a siphon: it pulls at a ship going by in the stream, as the Siren Mother will
  pit: [
    '#########',
    '#.f...f.#',
    '#...Q...#',
    '#.......#',
    '###...###',
  ],
  hollow: [
    '#########',
    '#f..H..f#',
    '#.......#',
    '#.......#',
    '###...###',
  ],
  // a little current of its own, going round a firefly
  eddy: [
    '#######',
    '#.>>_.#',
    '#.^f_.#',
    '#.^<<.#',
    '##...##',
  ],
  // shut until its beacon, somewhere else, is lit. Nothing a crew needs is ever kept in one
  vault: [
    '#######',
    '#.?.?.#',
    '#.....#',
    '##VVV##',
  ],
  // one cell cut into a bank, for a beacon
  notch: ['?'],
  rest: [
    '#######',
    '#.h.c.#',
    '##...##',
  ],
  lair: [
    '#########',
    '#f.....f#',
    '#...C...#',
    '###...###',
  ],
  roost: [
    '#######',
    '#f.m.f#',
    '#.....#',
    '##...##',
  ],
};
