/* Every kind of shadow and guardian: how big, how strong, and what is true of it. The rules ask about a trait, never for a kind by name, so a new kind is a line here,
   a mind (ship/rules/minds.js or guardians.js) and a portrait (ship/graphics/shadows.js).

   stays      it has a place of its own: it is there from the start and goes back when the ship goes dark      rooted   it never moves at all
   starts     how it is at the start (without a cool, the dice say)                 rests    how it is when the ship has gone dark
   shell      armoured until a blocked charge cracks it                             maw      an open mouth that drags the ship in: how hard, harder when wounded, from how far
   lured      goes to a light instead of the ship                                   agile    turns quickly
   heavy      a Lure shot stands beside it, not on it                               eatenAt  the tier of Flytrap shield that can swallow it
   big        it goes with a bang                                                   webbed   a web holds it
   letter     on a map                                                              cage     shot open, the light in it burns where it stood
   shut       how much of a shot gets through until it opens                        opens    the mode in which it is open: 'sing' unless it says
   worn       a limb that hangs on its guardian, and goes where the guardian goes
   frail      it is gone once it has touched the ship                               brittle  a brace does not throw it back: it shatters
   cloak      wrapped in the dark: nothing hurts it but in a light, and there it has no bite

   loosens    a plate of a guardian's shell: shots are turned until it is loose */
export const ETYPES = {
  wisp:    { r: 14, hp: 1,  speed: 78,  webbed: true, lured: true, eatenAt: 1, frail: true },
  hunter:  { r: 15, hp: 2,  speed: 175, webbed: true, lured: true, agile: true, eatenAt: 1 },
  spitter: { r: 21, hp: 4,  speed: 70,  webbed: true, big: true, eatenAt: 3 },
  magpie:  { r: 16, hp: 2,  speed: 215, webbed: true, lured: true, agile: true, eatenAt: 2 },
  lurker:  { r: 20, hp: 3,  speed: 440, webbed: true, big: true, stays: true, rests: { mode: 'hide', cool: 3 } },
  boss:    { r: 72, hp: 80, speed: 42,  big: true, heavy: true, stays: true },
  barnacle:{ r: 17, hp: 3,  speed: 0,   stays: true, rooted: true, letter: 'k' },
  husk:    { r: 17, hp: 2,  speed: 0,   stays: true, rooted: true },
  carapace:{ r: 26, hp: 9,  speed: 150, big: true, heavy: true, stays: true, shell: true, starts: { mode: 'sleep' }, rests: { mode: 'sleep', crack: 0 }, letter: 'C' },
  shellback:{ r: 26, hp: 9, speed: 150, big: true, heavy: true, stays: true, shell: true, unstuck: 'burrow', starts: { mode: 'sleep' }, rests: { mode: 'sleep', crack: 0, sink: 0, blind: 0 }, letter: 'D' },   // the Shell King's kin, in the Warrens: rules/shellback.js
  siphon:  { r: 46, hp: 18, speed: 30,  big: true, heavy: true, stays: true, maw: { pull: 330, reach: 600 }, starts: { mode: 'closed', cool: 4 }, rests: { mode: 'closed', cool: 5, mawOpen: 0 }, letter: 'Q' },
  brood:   { r: 30, hp: 10, speed: 55,  webbed: true, big: true, stays: true, starts: { mode: 'sleep' }, rests: { mode: 'sleep', crack: 0 }, letter: 'H' },
  whirl:   { r: 22, hp: 3,  speed: 0,   heavy: true, stays: true, rooted: true, letter: 'W' },
  spore:   { r: 18, hp: 4,  speed: 0 },
  skater:  { r: 17, hp: 3,  speed: 60,  lured: true, webbed: true, eatenAt: 2 },
  flurry:  { r: 12, hp: .5, speed: 165, lured: true, webbed: true, agile: true, eatenAt: 1, frail: true, brittle: true },   // comes straight at the ship, one of a circle of them
  mine:    { r: 11, hp: 1,  speed: 0,   big: true },
  trumpet: { r: 26, hp: 24, speed: 0,   big: true, stays: true, rooted: true, shut: .02, leaves: 'stump', rests: { mode: '', mouth: 0 } },   // a limb of the Siren Mother: next to nothing gets through it until it sings. Shot off, it leaves its stump
  stump:   { r: 20, hp: 10, speed: 0,   big: true, stays: true, rooted: true, shut: 0, lit: true },   // what is left of a trumpet: nothing marks it until it hums, and then shots light it
  coldlamp: { r: 20, hp: 9,  speed: 0,   big: true, stays: true, rooted: true, shut: 0, opens: 'soft', worn: true, rests: { mode: '', mouth: 0 } },   // a limb of the Winter Mother, hung at her side: nothing hurts it until it goes soft
  lightcage: { r: 24, hp: 8, speed: 0,  big: true, stays: true, rooted: true, cage: true },   // a limb of the Big Dark in the Night Sea: one of the lantern's lights, caged
  shade:   { r: 15, hp: 2,  speed: 175, agile: true, cloak: true },   // a scrap of the Big Dark's cloak, set to guard a cage in the Night Sea: it hunts as a hunter does
  sac:     { r: 18, hp: 20, speed: 0,   big: true, stays: true, rooted: true, rests: { mode: '', tele: 0 } },   // a limb of the Hollow Mother: a sac of the Dark's brood, hung on her. She carries it
  plate:   { r: 14, hp: 10, speed: 0,  big: true, stays: true, rooted: true, loosens: true, rests: { crack: 0 } },   // a limb of the Shell King: a plate of his shell, which rides on him
  cold:    { r: 92, hp: 14, speed: 0,   big: true, heavy: true, stays: true, rooted: true, shut: 0 },   // a limb of the last Big Dark: one of the cold things it wears. Nothing gets through it until it is open
};

/* The guardians: each a bigger, meaner cousin of a shadow the crew has already met. Besides the traits above:
   look       the shadow it is drawn as; 'boss' is the Big Dark                     ph       what its card says at each phase
   wounded, desperate   the share of its strength at which it changes              unstuck  how it gets to a ship it cannot reach: 'burrow', 'blink'
   blinkTo    how near the ship it steps out of the dark                            flees    the share of its strength at which it runs rather than dies
   slips      held still for more than a second, against the bark by the shield or by anything else, it slips into the dark and steps out somewhere else
   heart      at the end a heart is left, for the lantern to be carried into        ending   the phase its fall brings instead of an open nest and a gem, and how long that lasts
   limbs      the shadows that stand round it and are shot off one by one: which, the job of each, how far out. `layered`: they are on it, one over another, and only the outermost can be struck
   floor      the share of its strength that is left for when its limbs are gone: each limb lost frees an equal share of the rest
   turns      how fast it turns the water round itself at the last            maw      shut, soft: how much of a shot gets through it shut, and while it reels
   cloak      wrapped in the dark: nothing hurts it but in a freed light        thief    what it sends for the fireflies aboard, what each one brought home gives it back, how far from the ship it has to be to let one out, and how long the thief hangs at its hem first
   falls      how long it takes to go under once its strength is gone, with all that is its own
   rime       iced over: nothing hurts it at all while it is as low as its limbs let it be brought          fell     what is said when it falls, if it is not gone
   basks      its wings are shut round its limbs, and a shot on it or on them only warms it. Warm through, it opens them, and then its limbs can be shot off
   wakes      it does not die when it falls: it wakes, and every shadow about goes with the Dark that was in it
   gentle     its charge, when it lands, costs the lantern one light and not two, and it does not reel from it: it goes on as it was
   den        the door it shuts itself behind, by the letter of its beacons; they light again when it falls
   lines      what is said of it, by id */
export const BOSS_DEF = {
  queen:  { name: 'the Hollow Mother', r: 54, hp: 100, look: 'boss',     ep: 'First brood of the Dark',           ph: { 2: 'One sac gone.', 3: 'Two sacs gone.', 4: 'The last sac. Only the hollow is left in her.', 5: 'The hollow in her is smaller.', 6: 'The hollow in her is nearly gone.' },
    basks: true, wakes: true, gentle: true, limbs: { type: 'sac', jobs: ['spit', 'wisps', 'hunters'], out: 34 }, floor: .4, lines: { first: 'queen_sac', last: 'queen_hollow' } },
  winter: { name: 'the Winter Mother', r: 56, hp: 100, look: 'boss',     ep: 'Still keeping the Dark\u2019s door',    ph: { 2: 'One lamp out.', 3: 'Two lamps out.', 4: 'No lamp left. She draws the cold in round her.' },
    rime: true, limbs: { type: 'coldlamp', jobs: ['call', 'shard', 'snow'], out: 62 }, floor: .25, fell: 'The Winter Mother has thawed \u2726', lines: { first: 'winter_lamp', last: 'winter_last' } },
  king:   { name: 'the Shell King',    r: 50, hp: 100, look: 'carapace', ep: 'A shell like a mountain',           ph: { 2: 'One plate gone.', 3: 'Two plates gone. He wants his den.', 4: 'No shell left.' },
    unstuck: 'burrow', blinkTo: 230, shell: true, wakes: true, limbs: { type: 'plate', jobs: ['left', 'right', 'brow'], out: 34 }, floor: .5, den: 'z', fell: 'The dark is out of the Shell King \u2726',
    lines: { plate: 'king_plate', den: 'kingp2', bare: 'king_bare', burrow: 'king_burrow', crack: 'king_crack' } },
  mother: { name: 'the Siren Mother',  r: 62, hp: 100,  look: 'boss',     ep: 'Keeper of the Dark\u2019s gate',    ph: { 2: 'One voice gone.', 3: 'Two voices gone.', 4: 'No voice left. Her stumps hum.' },
    rooted: true, limbs: { type: 'trumpet', jobs: ['pull', 'seed', 'spit'], out: 230 }, floor: .45, turns: 130, maw: { pull: 0, reach: 760, shut: 0, soft: 2 }, rests: { mawOpen: 0 }, falls: 2.8, ending: { phase: 'theft', lasts: 16 }, lines: { pull: 'mother_pull', seed: 'mother_seed', spit: 'mother_spit', last: 'motherp2' } },
  dark:   { name: 'the Big Dark',      r: 72, hp: 120,  look: 'boss',     ep: 'Everything the lights left behind', ph: { 2: 'One light freed.', 3: 'Two lights freed.', 4: 'The last light. It has nowhere to hide.' },
    cloak: true, limbs: { type: 'lightcage', jobs: ['west', 'east', 'north'], out: 560 }, thief: { type: 'magpie', first: 5, every: 14, heals: 4, clear: 200, hangs: 1.1 }, floor: .5, flees: .5, fell: 'The Big Dark has fled \u2726', lines: { first: 'darkp2', last: 'dark_bare' } },
  dark2:  { name: 'the Big Dark',      r: 78, hp: 150, look: 'boss',     ep: 'Where it all began',                ph: { 2: 'Its shell is off.', 3: 'Its maw is gone.', 4: 'Nothing is left but the Dark.' },
    limbs: { type: 'cold', jobs: ['bars', 'maw', 'shell'], out: 0, layered: true }, floor: .4, unstuck: 'blink', blinkTo: 230, slips: true, heart: true, ending: { phase: 'victory', lasts: 14 }, lines: { first: 'dark2p2', reply: 'dark2p2b', last: 'dark2p3' } },
};

// what is true of this shadow: a guardian's own traits, or its kind's
export const kindOf = e => BOSS_DEF[e.variant] || ETYPES[e.type];

export const isGuardian = e => e.type === 'boss';
// the guardian of a sea, or of a view of it, while it is there. `like`: only one of which this is true
export const guardianOf = (sea, like = () => true) => sea.enemies.find(e => isGuardian(e) && like(e));

export const STATIC = Object.fromEntries(Object.keys(ETYPES).filter(k => ETYPES[k].stays).map(k => [k, 1]));
export const STATIC_CH = { ...Object.fromEntries(Object.keys(ETYPES).filter(k => ETYPES[k].letter).map(k => [ETYPES[k].letter, k])), K: 'barnacle' };   // K is a barnacle that leaves a husk

// what comes when the ship crosses a wave's place, by its letter on the map: [kind, how many, seconds between them]
export const WAVES = {
  w: [['wisp', 6, .4]],
  b: [['hunter', 4, .55], ['wisp', 2, .5]],
  m: [['magpie', 2, 1], ['wisp', 3, .5]],
  p: [['spitter', 3, .7], ['wisp', 3, .5]],
  s: [['skater', 3, .9], ['wisp', 2, .5]],
  a: [['wisp', 1, 0]],   // one, alone
};
