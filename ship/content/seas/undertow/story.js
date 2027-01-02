/* What is said in Undertow, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w3a: ['keeper', "Undertow. The currents carry you where they like. Lean into them. Don't fight them."],
  w3b: ['pip', "There's a hum in the water. Like something singing under us. Badly."],
  w3c: ['dark', "The Siren Mother keeps my gate. Sing with her, little lights."],
  f3: ['pip', "One more aboard. She won't stop staring at the deep water."],
  all3: ['keeper', "Every firefly. The Siren Mother waits at the nest. Don't let her sing you to sleep."],
  boss_mother: ['pip', "She's pulling us in! And she's still singing! Still badly!"],
  mother_pull: ['pip', "The horn that dragged us is off! She did not like that. And she can't pull any more!"],
  mother_seed: ['pip', "Her seed pod's gone! Look, every mine she sowed just burst!"],
  mother_spit: ['pip', "That's her spitter down! One voice less in the choir, and nothing left to spit with!"],
  motherp2: ['keeper', "No voices left, loves. She has nothing to sing with now. Listen: the stumps are humming."],
  theft1: ['pip', "She's down! Keeper, we did it, the gate's open—"],
  theft2: ['dark', "Thank you. You gathered them so neatly."],
  theft3: ['pip', "It's got me. Keeper, it's got all of us—"],
  theft4: ['dark', "Keep your little ember. Come and find them in the Night Sea. If you can see."],
  theft5: ['keeper', "Lantern Ship? Robin? Wren? Answer me."],
  theft6: ['keeper', "Two lights left. Then two lights will do. Get up, my loves."],
};

export const STORY = {
  after: 'theft',
  start: [[3.7, ['w3a', 'w3b', 'w3c']]], first: 'f3', all: 'all3',
  guardian: [[1.2, 'boss_mother']],
  theft: [[.6, ['theft1', 'theft2']], [4.2, ['theft3', 'theft4']], [4.4, ['theft5', 'theft6']]],
};

export const SCENES = {
  theft() { return { place: 'Adrift, somewhere in the Night Sea', lines: [
    ['wren', "Robin? Robin, say something."],
    ['robin', "I'm here. The lantern's nearly out."],
    ['keeper', "Lantern Ship. Thank the stars. Listen to me. It took the fireflies and most of your light. It did not take you."],
    ['wren', "It took Pip."],
    ['keeper', "I know. Pip is braver than any of us, and louder. Wherever Pip is, the Dark is getting an earful."],
    ['keeper', "There's something I didn't tell you at the dock. The Dark isn't a monster. It's what the forest became when the lamps went out. It hoards warm things because it's cold."],
    ['keeper', "And I think it still remembers how to be something else."],
    ['robin', "How can you know that?"],
    ['keeper', "Because I know who went into it. Fly dim. Shoot the cages open. Find the moss. I'm with you the whole way."],
  ] }; },
};
