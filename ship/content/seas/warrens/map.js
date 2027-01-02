/* The Warrens: a honeycomb, flown from the top to the bottom. Two combs, one under the other, and under them the hall of the Shell King.
   Each comb is six chambers round a heart. There are two ways down it, west and east, and a third straight through its heart. The heart is
   open from below and shut by a door above, and the door opens from inside the heart. So a crew goes down one side, comes up into the heart,
   opens the door, and flies the other side from the top: no way round is flown twice. The first comb's door takes one beacon. The second
   takes three, one on each side and one at the bottom, and its water runs down the west side and up the east.

       start                      the first door, and its beacon beside it
       fork                       west: tight, things in the walls. east: roomy, spitters
     west    east
       heart                      a gem, and the beacon of the door `v` over it
   west-low  east-low
       hive
   west-mid  east-mid
     heart-deep                   a gem, under the door `x`: its beacons are in west-deep, east-deep and rest
   west-deep east-deep
       rest                       calm: a crystal and moss
       hall                       the Shell King's: the nest, four pillars, three lamps `z`, and his den behind their door */
export const MAP = {
  plan: 'honeycomb', layout: 4, wide: 45, tall: 93,
  chambers: {
    start:        { at: [22, 6], r: 3, holds: ['S@0,0', 'f@2,-1', 'u@-2,2'] },
    fork:         { at: [22, 18], holds: ['f@-3,0', 'c@0,-5', 'w@0,2'] },   // the crystal is in the tunnel under the first door: nobody comes in without touching it
    west:         { at: [9, 24], holds: ['f@-2,-2', 'f@1,2', 'b@0,0', 'k@-5,0', 'L@6,-4'] },
    east:         { at: [35, 24], holds: ['f@2,-2', 'f@-1,2', 'p@0,0', 'K@5,0'] },
    heart:        { at: [22, 30], holds: ['E@0,0', 'f@-3,0', 'f@3,0', 'h@0,2', 'v@-2,-3'] },
    'west-low':   { at: [9, 36], holds: ['#@0..1,0..1', 'C@-3,1', 'f@3,-2', 'f@-2,3', 'h@3,2'] },
    'east-low':   { at: [35, 36], holds: ['f@-2,-2', 'f@2,2', 'b@0,1', 'd@2,-1', 'k@5,0'] },
    hive:         { at: [22, 42], holds: ['c@0,1', 'f@-3,1', 'f@3,1', 'w@0,3'] },
    'west-mid':   { at: [9, 48], holds: ['f@-2,-1', 'f@2,1', 'b@0,0', 'L@6,-4'] },
    'east-mid':   { at: [35, 48], holds: ['#@-1..0,0..1', 'D@2,-1', 'f@-3,-1', 'f@2,2'] },   // a shellback, and a block of bark to hide behind or lead it into
    'heart-deep': { at: [22, 54], holds: ['A@0,0', 'f@-3,0', 'f@3,0', 'h@0,-2'] },
    'west-deep':  { at: [9, 60], holds: ['x@-3,-1', 'f@2,-2', 'f@-1,2', 'w@0,0', 'K@-5,0', 'k@4,2'] },
    'east-deep':  { at: [35, 60], holds: ['x@3,-1', 'f@-2,-2', 'f@1,2', 'p@0,0'] },
    rest:         { at: [22, 66], holds: ['x@2,-3', 'c@0,5', 'h@-3,1', 'f@3,1'] },   // and this one is in the mouth of the tunnel down to the hall
    hall:         { at: [22, 82], round: 7.5, holds: ['N@-2..1,-2..-1', 'B@-1..0,1', '#@-5..-4,-4..-3', '#@3..4,-4..-3', '#@-5..-4,3..4', '#@3..4,3..4',
      'z@-7,0', 'z@-3,-6', 'z@0,6', '.@6..7,-1..1', 'Z@8,-1..1', '.@9..11,-1..1'] },
  },
  tunnels: [
    ['start', 'fork', { door: 'U' }],
    ['fork', 'west', { wide: 2 }], ['fork', 'east'], ['west', 'west-low', { wide: 2 }], ['east', 'east-low'], ['west-low', 'hive'], ['east-low', 'hive'],
    ['fork', 'heart', { door: 'V' }], ['heart', 'hive'],
    ['hive', 'west-mid', { wide: 2 }], ['hive', 'east-mid'], ['west-mid', 'west-deep', { runs: '_' }], ['east-mid', 'east-deep', { runs: '^' }], ['west-deep', 'rest'], ['east-deep', 'rest'],
    ['hive', 'heart-deep', { door: 'X' }], ['heart-deep', 'rest'],
    ['rest', 'hall'],
  ],
};
