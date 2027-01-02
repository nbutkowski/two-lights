/* What is said in the Night Sea, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w4a: ['keeper', "I can hardly see your lamp from here. It took the fireflies, and most of your light with them."],
  w4b: ['keeper', "The lantern isn't the light. You two are. There are lighthouses out on that water. Nobody has lit one since it came."],
  w4c: ['dark', "So dim. So brave. Come closer. I will keep you warm."],
  f4: ['pip', "Is that you? I knew you'd come. The others are in cages all over this sea. Rubbish cages. I've been heckling."],
  all4: ['keeper', "That's all of them back aboard. And it's waiting at the nest. It came for them."],
  boss_dark: ['dark', "Mine. You carried them for me."],
  darkp2: ['keeper', "It's rearing up. It's frightened of you. Good."],
  dark_bare: ['pip', "That's all three! Every light it took. Now where's it going to sulk?"],
  flee1: ['dark', "Not yet. Not here."], flee2: ['pip', "It's running! And look, the lighthouses, every one of them! And the lantern—"],
  gate_kept: ['keeper', "The roots threw you out. But the lights you freed are still burning in there. It couldn't put them out. Breathe, both of you."],
  flee3: ['keeper', "Your light's back. And now you know where it lives. Go and wake it."],
};

export const STORY = {
  after: 'nest4',
  start: [[3.7, ['w4a', 'w4b', 'w4c']]], first: 'f4', all: 'all4',
  guardian: [[1.2, 'boss_dark']], flee: [[.5, ['flee1']], [2.6, ['flee2', 'flee3']]],
};

export const SCENES = {
  nest4({ log }) { const L = log['night-sea']; return { place: 'The nest at the Night Sea', lines: [
    ['pip', "I'm back! Did you miss me? Don't answer. I could tell. The Dark, by the way: terrible host. No snacks."],
    ['siren', "That song I sang at you wasn't mine. The Dark put it in my throat. My own is quieter. You'll hear it on the water from now on. It's mostly about fish."],
    ['keeper', "Robin. Wren. Sit down a moment. I owe you a name."],
    ['keeper', "The other keeper was Wick. A nightjar, the kind that sings at dusk. We lit the shrines together for forty years."],
    ['keeper', "The night the lamps went out, I was afraid and he wasn't. So he went alone."],
    ['keeper', "What waits in the Heartwood is what's left of him, wrapped in every cold thing the forest had. When it spoke to you in the Warrens, that was his voice. I'd know it anywhere."],
    ...(L && L.d === 0 ? [['robin', "We didn't go dark once in there."], ['keeper', "I saw. I had my wings over my eyes half the time, but I saw."]] : [['wren', "We went dark in there. More than once."], ['keeper', "And you got up. You always get up. That's why it's you."]]),
    ['wren', "So we're not going to kill it."],
    ['keeper', "No, love. You're going to light it. Carry the lantern into its heart. One flies, one keeps the wind off. The thing he couldn't do alone, and I couldn't do at all."],
    ['pip', "And then Linnet gets Wick back, the forest remembers, and I get a very long nap. In that order, or I'm renegotiating."],
  ] }; },
};
