/* The lie of Undertow: two gyres round an eye, the Siren Mother's choir in the eye, the pools off their banks, and what is in the stream. What each setting does: ship/content/gyres.js. */
export const MAP = {
  plan: 'gyres', layout: 4, lair: 'choir', seed: 3303, caves: [],
  pools: [
    // the shore, going clockwise from the harbour at the bottom: calm water leads to every one of these
    { pool: 'harbour', bank: 'shore', side: 'B', at: 0 },
    { pool: 'nook', bank: 'shore', side: 'B', at: .6 },
    { pool: 'cove', bank: 'shore', side: 'L', at: -.55 },
    { pool: 'notch', bank: 'shore', side: 'L', at: -.05, holds: 'u' },
    { pool: 'den', bank: 'shore', side: 'L', at: .55 },
    { pool: 'notch', bank: 'shore', side: 'T', at: -.5, holds: 'v' },
    { pool: 'cove', bank: 'shore', side: 'T', at: 0 },   // the last rest before the Throat, which is straight across the stream from it
    { pool: 'ledge', bank: 'shore', side: 'T', at: .55 },
    { pool: 'pit', bank: 'shore', side: 'R', at: -.45 },
    { pool: 'cove', bank: 'shore', side: 'R', at: .5 },
    { pool: 'hollow', bank: 'shore', side: 'B', at: -.6 },
    // the isle, from the outer gyre: the stream has to be crossed to reach these
    { pool: 'eddy', bank: 'isle-out', side: 'L', at: .42 },
    { pool: 'vault', bank: 'isle-out', side: 'T', at: -.5, holds: 'AM' },
    { pool: 'notch', bank: 'isle-out', side: 'R', at: .15, holds: 'u' },
    { pool: 'nook', bank: 'isle-out', side: 'B', at: -.35 },
    // the isle, from the inner gyre, where the stream runs from bank to bank
    { pool: 'notch', bank: 'isle-in', side: 'T', at: -.6, holds: 'u' },
    { pool: 'lair', bank: 'isle-in', side: 'L', at: 0 },
    { pool: 'rest', bank: 'isle-in', side: 'B', at: .6 },
    { pool: 'roost', bank: 'isle-in', side: 'R', at: .55 },
  ],
  stream: [
    // the outer gyre: fireflies in one track or another, rocks to go round, and hunters on the way home
    { put: '#', gyre: 'outer', side: 'L', at: -.42, track: 4 }, { put: 'f', gyre: 'outer', side: 'L', at: -.25, track: 3 },
    { put: 'f', gyre: 'outer', side: 'L', at: .6, track: 1 }, { put: '#', gyre: 'outer', side: 'L', at: .75, track: 3 },
    { put: 'W', gyre: 'outer', side: 'T', at: -.3, track: 4 }, { put: 'f', gyre: 'outer', side: 'T', at: -.2, track: 1 }, { put: 'f', gyre: 'outer', side: 'T', at: -.12, track: 0 },
    { put: '#', gyre: 'outer', side: 'T', at: .75, track: 2 },
    { put: 'f', gyre: 'outer', side: 'R', at: -.1, track: 5 }, { put: '#', gyre: 'outer', side: 'R', at: .35, track: 4 },
    { put: 'b', gyre: 'outer', side: 'B', at: -.75, track: 3 }, { put: 'f', gyre: 'outer', side: 'B', at: -.15, track: 2 },
    // the inner gyre: barnacles on the banks, a whirl at the turn, and no still water but the pools and the eye gate
    { put: 'f', gyre: 'inner', side: 'T', at: -.35, track: 2 }, { put: 'k', gyre: 'inner', side: 'T', at: -.9, track: 0 },
    { put: 'f', gyre: 'inner', side: 'L', at: .6, track: 4 }, { put: 'W', gyre: 'inner', side: 'L', at: -.75, track: 3 },
    { put: 'f', gyre: 'inner', side: 'B', at: .35, track: 1 }, { put: 'k', gyre: 'inner', side: 'B', at: -.5, track: 5 },
    { put: 'f', gyre: 'inner', side: 'R', at: -.5, track: 4 },
  ],
};
