import { MAP } from './map.js';
import { PALETTE } from './palette.js';
import { LINES, SCENES, STORY } from './story.js';
import { TUNE } from './tune.js';

export default {
  id: 'heartwood', name: 'The Heart of the Dark', act: 'Act V · The Return',
  hint: 'One way up, and no way back down. Everything you have learned is on it. Gather the last fireflies and finish it, together.',
  guardian: 'dark2',
  kit: [['ember', 'ember', 'mire'], ['metal', 'mire'], ['ember', 'metal'], ['metal', 'metal', 'mire']],   // the gems it gives to those who pick it: helm, front light, back light, shield
  map: MAP, palette: PALETTE, tune: TUNE, lines: LINES, story: STORY, scenes: SCENES,
};
