/* What is said in the Frozen Mere, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w6a: ['keeper', "The Frozen Mere. The Dark is gone, loves, but nobody told its winter."],
  w6b: ['pip', "My feet are cold. I don't have feet. They're still cold."],
  w6c: ['wick', "Those are fireflies, out on the ice. In the ice. Somebody has put them by."],
  w6d: ['keeper', "Put by, like jam. Whoever did that means to come back for them."],
  f6: ['pip', "Got one! She was frozen to a leaf. She says thank you, and also brrr."],
  all6: ['wick', "That's every one. Something big is turning over under the ice."],
  boss_winter: ['keeper', "I know her. She had the Mere light, before the Dark. Look at her: still minding its door, and nobody has told her it isn't coming home."],
  winter_lamp: ['pip', "She's wearing lamps! Cold ones. One just went out, and she looked at it like it was the last biscuit."],
  winter_last: ['keeper', "That was all three. She has nothing left to keep but herself. Oh, love. Don't."],
  dead_winter: ['robin', "It's dripping. Everything's dripping."], dead_winter2: ['keeper', "That's called spring, love."],
  dead_winter3: ['pip', "There's a little white bird on the lantern. She won't get off."],
};

export const STORY = {
  before: 'thaw', after: 'nest6',
  start: [[3.7, ['w6a', 'w6b', 'w6c', 'w6d']]], first: 'f6', all: 'all6',
  guardian: [[1.2, 'boss_winter']], won: [[1.2, ['dead_winter', 'dead_winter2', 'dead_winter3']]],
};

export const SCENES = {
  thaw() { return { place: "The Keeper's dock, with frost on it", lines: [
    ['pip', "The water's gone hard. Is water allowed to do that?"],
    ['wick', "Not this far south. The Dark left a door open behind it, and the cold is coming through."],
    ['keeper', "Then somebody had better go and shut it. Robin. Wren. Take a scarf."],
  ] }; },
  nest6({ log }) { const L = log['frozen-mere']; return { place: 'The nest at the Frozen Mere', lines: [
    ['heron', "Warmer."], ['pip', "He talks all the time now!"],
    ['winter', "It isn't coming back, then. I kept its door all this while. I kept everything."],
    ['keeper', "You kept them well, love. Not one of them went out. You can shut the door now."],
    L && L.d === 0 ? ['wick', "Right through a winter, and the lantern never so much as guttered."] : ['wick', "A light that goes out in the cold and is lit again is worth two that never left the dock."],
    ['keeper', "Kettle's on. There'll be another sea. There always is."],
  ] }; },
};
