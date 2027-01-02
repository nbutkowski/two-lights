/* What is said in the Warrens, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w2a: ['keeper', "The Warrens. A honeycomb, all the way down. Tight tunnels, barnacles on the bark, and doors that want a beacon lit. Stay close to each other."],
  w2b: ['dark', "Two small lights in my halls. Come deeper. There is room."],
  w2c: ['wren', "Did you hear that?"], w2d: ['keeper', "I heard it. It wants you frightened. Fly anyway."], w2e: ['pip', "I wasn't frightened. That was a brave noise."],
  f2: ['pip', "Got one. She says the big one down here has a shell like a mountain and a temper like a wasp."],
  all2: ['keeper', "That's all of them. The Shell King waits at the nest. In forty years I have not once seen him in a good mood."],
  boss_king: ['pip', "That's him. That's the mountain. And there's the temper."],
  king_crack: ['pip', "He's gone right over! He looks so surprised!"],
  king_plate: ['pip', "A bit of him fell off! Is he meant to do that?"],
  king_burrow: ['pip', "He's gone under! I don't like not seeing him!"],
  kingp2: ['pip', "He's shut himself in his hole and sent hunters! That's cheating! Kings cheat!"],
  king_bare: ['keeper', "That's the last of his shell, and the lamps have gone out with it. Oh, Horace."],
  dead_king: ['keeper', "His shell's all over the floor and he's blinking at you. That took both of you."], dead_king2: ['robin', "Everything does."],
  dead_king3: ['pip', "The lamps! Look, they're all coming on!"],
};

export const STORY = {
  after: 'nest2',
  start: [[3.7, ['w2a', 'w2b', 'w2c', 'w2d', 'w2e']]], first: 'f2', all: 'all2',
  guardian: [[1.2, 'boss_king']], won: [[2.8, ['dead_king', 'dead_king2', 'dead_king3']]],   // after the lamps have come on, one by one
};

export const SCENES = {
  nest2({ log, gems }) { const L = log.warrens; const hk = (gems && gems[0] ? gems[0].k : ''); return { place: 'The nest at the Warrens', lines: [
    ['king', "Ow. My shell. Who— oh. You're the ones with the lantern. You shoot like someone told you it's rude to miss."],
    ['keeper', "Horace. You charged them four times. Then you hid in your den."],
    ['king', "I was hollow, Linnet! You know what that's like. Everything looks like something to crush. Even you. Especially you."],
    hk === 'metal' ? ['king', "A Stone helm. Good. You'll want the weight where you're going. Also handy for sitting on."] : hk === 'ember' ? ['king', "An Ember helm. Quick. Don't dash into anything with a face. I say that as a face."] : hk === 'mire' ? ['king', "A Flytrap helm? That dew gets everywhere. It suits you, somehow. Don't ask me how."] : hk ? ['king', "A mixed helm. Clever. Clever is how you get hurt, but it's clever."] : ['king', "No helm gem at all? Brave. Or broke. Or both, which is how most legends start."],
    ['king', "And my lamps are lit. Forty years I mended those, and it takes the pair of you shooting at them. Hm."],
    ['king', "I'll come to the nests from here on and mind your gems. Tap a gem, then tap a station. Don't make me say it twice. I've a headache the size of a cave, and I've been in the cave, so I'd know."],
    L && L.h >= 12 ? ['king', "And stop hitting the bark. I felt every one of those."] : ['king', "Not a scratch on my tunnels, either. Thank you. Linnet, I like these two. Don't tell them."],
    ['keeper', "Undertow next, loves. Lean into the current. And listen for singing."],
    ['pip', "I like singing."], ['keeper', "Not this singing, pet."], ['pip', "I like most singing."],
  ] }; },
};
