/* What is said in the Heartwood, and when. How a cue is written: ship/content/script.js. */
export const LINES = {
  w5a: ['keeper', "The Heartwood. Every shadow it ever made is in there. So is someone I need you to bring home."],
  w5b: ['pip', "I'm not scared."], w5c: ['pip', "I'm a bit scared."], w5d: ['keeper', "Good. Scared and still flying is what brave is."],
  f5: ['pip', "She was hiding right in its halls. Brave little thing. Or lost. Brave sounds better."],
  all5: ['dark', "Enough. Come to me, lanterns. We finish where it began."],
  boss_dark2: ['keeper', "This is it, my loves. Whatever you do in there, do it together."],
  dark2worn: ['keeper', "Look what it's wearing. The Shell King's shell. The Siren Mother's maw. The bars it shut the lights behind."],
  dark2p2: ['dark', "Keep it. It was never mine."], dark2p2b: ['robin', "Then we'll have the rest off you too."],
  dark2p3: ['keeper', "That's the last thing it took. There's only the dark left now. Hold on. It's almost spent."],
  heart1: ['keeper', "Stop shooting. Stop. Look. There's a heart in there, and it's one of ours."],
  heart2: ['wick', "…Linnet?"],
  heart3: ['keeper', "Carry the lantern in. One of you flies, one keeps the wind off. That's all it ever took."],
  win1: ['pip', "Is it gone?"], win2: ['keeper', "Look up."], win3: ['pip', "The lights! Keeper, the lights are coming back on!"],
  win4: ['wick', "Linnet. I'm sorry. I thought I could do it alone."], win5: ['keeper', "I know, you daft old bird. Come home."],
};

export const STORY = {
  after: 'finale',
  start: [[3.7, ['w5a', 'w5b', 'w5c', 'w5d']]], first: 'f5', all: 'all5',
  guardian: [[1.2, 'boss_dark2'], [6, 'dark2worn']], heart: [[1.7, ['heart1', 'heart2', 'heart3']]],
  victory: [[1, ['win1', 'win2']], [3.5, ['win3']], [4, ['win4', 'win5']]],
};

export const SCENES = {
  finale({ log }) { const dark = Object.values(log).reduce((a, l) => a + (l.d || 0), 0); return { place: "The Keeper's dock, in the morning", lines: [
    ['heron', "…Well done."],
    ['pip', "THE HERON TALKS?"],
    ['keeper', "Only when it matters. Hello, Wick."],
    ['wick', "Hello, Linnet. You've gone grey."], ['keeper', "You've gone forty years. Sit down."],
    ['wick', "I thought one of us could do it alone. I was wrong about that, and about most things. Not about you."],
    ['keeper', "You were wrong about the kettle, too."], ['wick', "The kettle was fine."],
    ['king', "If you two are finished, there's a lamp on every shrine in this forest wanting lit, and I've only got the one shell."],
    ['heron', "…"], ['pip', "He's doing it again."],
    dark === 0 ? ['wick', "Not once dark, Linnet says. In forty years I never managed that."] : ['keeper', "Every time it went out, you lit it again. I counted. I'll always count."],
    ['keeper', "Robin. Wren. You carried a light through the whole dark and never set it down. That's all a keeper is. Go home and sleep. Come back when the fireflies are restless."],
    ['pip', "One small ship."], ['keeper', "That's how every light starts."],
  ] }; },
};
