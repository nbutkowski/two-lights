import { MAP } from './map.js';
import { PALETTE } from './palette.js';
import { LINES, SCENES, STORY } from './story.js';
import { TUNE } from './tune.js';

export default {
  id: 'warrens', name: 'The Warrens', act: 'Act II · Trials',
  hint: 'Honeycomb caves, tight tunnels, and at the bottom of them a guardian with a shell and a temper.',
  guardian: 'king',
  kit: [['ember'], ['metal'], [], ['mire']],   // the gems it gives to those who pick it: helm, front light, back light, shield
  map: MAP, palette: PALETTE, tune: TUNE, lines: LINES, story: STORY, scenes: SCENES,
};
