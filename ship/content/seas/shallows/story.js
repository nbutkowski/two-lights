/* What is said in the Shallows, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w1a: ['keeper', "Lantern Ship, this is the Keeper. I can see your light from the dock. Good."],
  w1b: ['pip', "Pip here, riding the lantern. The other fireflies hid up the river when the Dark came."],
  w1c: ['keeper', "The river runs up to a lagoon, and there are three coves off it. Bring every firefly to the nest, and the nest will carry you deeper."],
  w1d: ['wren', "It's a very small ship, Keeper."], w1e: ['keeper', "Every light starts small. Fly."],
  f1: ['pip', "There's one! Hold still… got her. Robin, keep us steady. She's shaking."],
  all1: ['keeper', "That's every firefly in the Shallows. Go to the nest. Something is waiting there."],
  boss_queen: ['pip', "The Hollow Mother! The Dark hollowed her out and hung its brood on her, in bags of goo. She's going round us. Like we're a lamp."],
  queen_sac: ['keeper', "That one was the Dark's, not hers. There's a moth under all that, loves."],
  queen_hollow: ['pip', "That's the last of it off her! There's only the hollow left, where the Dark sits."],
  dead_queen: ['keeper', "She isn't dead, loves. She's waking up. You lit her."], dead_queen2: ['pip', "The nest is open! Fly home!"],
};

export const STORY = {
  before: 'intro', after: 'nest1',
  start: [[3.7, ['w1a', 'w1b', 'w1c', 'w1d', 'w1e']]], first: 'f1', all: 'all1',
  guardian: [[1.2, 'boss_queen']], won: [[1.2, ['dead_queen', 'dead_queen2']]],
};

export const SCENES = {
  intro() { return { place: "The Keeper's dock, at the edge of the Hollow", lines: [
    ['keeper', "Come in, come in. Mind the step, it's wet. Everything here is wet. You're the two Pip found?"],
    ['pip', "They were sitting on the bank sharing one candle. Very romantic. Very dim. I thought, those two will do."],
    ['keeper', "I'm the Keeper of this forest. Linnet, if you like. I used to light the shrines of the Hollow. There were two of us. There have to be two."],
    ['robin', "What happened to the other one?"],
    ['keeper', "The forest went dark, and he went into it alone to put it right. He didn't come back. Now the Dark keeps the fireflies, and without them the Hollow can't remember itself."],
    ['wren', "And you want us to go and get them."],
    ['keeper', "I want you to take my lantern ship and bring every firefly home. And not do it alone, not for one minute. One of you carries the flame. The other keeps the wind off it. Promise me."],
    ['robin', "Promise."], ['wren', "…Promise. Does the ship have a loo?"], ['keeper', "It's a lantern on an acorn, dear."],
    ['pip', "I'll ride on the lantern. I'm good at being warm. It's my whole thing."],
  ] }; },
  nest1({ log }) { const L = log.shallows; return { place: 'The nest at the Shallows', lines: [
    ['keeper', "You made it. The Heron will carry the ship deeper, the way they always have. They don't talk. Don't take it personally. Sixty years I've known them, and I've had two nods."],
    ['moth', "Oh. Oh, I'm awake. Was that your light? It was warm. I haven't been warm since… what year is it?"],
    ['pip', "The Hollow Mother is a moth! She's lovely. Nobody tell her I called her brood goo."],
    ['moth', "I carried the lantern of the Shallows once, before the Dark hollowed me out. I'll tend this nest while you're gone. Bring me news of the others. And a cardigan, if you see one."],
    !L || L.d === undefined ? ['keeper', "Your lantern went out, and you got up. That's the job."] : L.d === 0 ? ['keeper', "And your lantern never went out. Not once. I'm very proud of you."] : L.d >= 3 ? ['keeper', "Your lantern went out more than once. I counted. And every time, you two got up. That's the only part that matters."] : ['keeper', "Your lantern went out, and you got up. That's the job."],
    ...(L && L.s >= 15 ? [['wren', "We swapped stations about a hundred times."], ['robin', "Ninety. I counted."], ['wren', "He counted."]] : [['robin', "We hardly swapped at all. Should we have?"], ['keeper', "You'll know when. The ship tells you. Usually by catching fire."]]),
    ['keeper', "Now. There's an old shellback in the Warrens who used to mend the shrine lamps. Be gentle with him. He bites. And he complains, which is worse."],
  ] }; },
};
