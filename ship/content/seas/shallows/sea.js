import { MAP } from './map.js';
import { PALETTE } from './palette.js';
import { LINES, SCENES, STORY } from './story.js';
import { TUNE } from './tune.js';

export default {
  id: 'shallows', name: 'The Shallows', act: 'Act I · The Last Light',
  hint: 'A river mouth: a channel up to a lagoon, and three coves off it. Every cove hides fireflies; gather them all and the guardian will come for you.',
  guardian: 'queen',
  kit: [],   // the gems it gives to those who pick it: helm, front light, back light, shield
  map: MAP, palette: PALETTE, tune: TUNE, lines: LINES, story: STORY, scenes: SCENES,
};
