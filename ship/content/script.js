/* Everything anyone says. What belongs to one sea is in its story.js; here is what is said in any of them.

   LINES    id: [who, "what"]. Ids are shared by all the seas, so each is used once.
   STORY    when it is said. A cue is [seconds to wait, an id] for an aside, or [seconds, [ids]] for a conversation that holds the sea still.
            start, guardian (it wakes), won (it is down), and for some guardians flee, heart, theft, victory. first and all: the first firefly, and the last.
            before and after: the scene on the way in, and the one on the way out.
   SCENES   those scenes. Each takes { log, gems } and returns { place, lines }. log has, for each sea crossed, t time, h lights lost, d times dark, s swaps, k shadows,
            f fireflies, n of; gems are the ones fitted, by station. */
import { JOURNEY } from './journey.js';

const ANYWHERE = {
  half: ['keeper', "Half of them aboard. The Dark knows you're here now. Let it watch."],
  gate_again: ['keeper', "The roots threw you out, and the guardian is whole again. Breathe. Then go back in together."],
  dark_first: ['keeper', "The lantern went out. You're back at the last crystal. Breathe, both of you. Then go again."],
  nest: ['keeper', "The nest is open. Fly home, both of you."],
};
export const SCRIPT = Object.assign({}, ANYWHERE, ...JOURNEY.map(sea => sea.lines));
export const SCENES = Object.assign({}, ...JOURNEY.map(sea => sea.scenes));
