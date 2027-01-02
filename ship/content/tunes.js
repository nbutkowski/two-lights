/* The tunes: every sea has its own key, tempo, riff and two melodic motifs, in Greek-flavoured modes. engine/music.js plays them. */
import { JOURNEY } from './journey.js';

// step: 16th note. riff = bass figure per bar as [step, degree offset from the chord root, length in steps].
// motifs = lead phrases over 2 bars as [step, scale degree, octave, length]. prog = chord roots (scale degrees) per bar.
// A sea's own is in its tune.js.
export const TUNES = Object.fromEntries(JOURNEY.map(sea => [sea.id, sea.tune]));
