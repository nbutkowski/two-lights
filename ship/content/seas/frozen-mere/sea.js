import { MAP } from './map.js';
import { PALETTE } from './palette.js';
import { LINES, SCENES, STORY } from './story.js';
import { TUNE } from './tune.js';

export default {
  id: 'frozen-mere', name: 'The Frozen Mere', act: 'After · The Long Cold',
  hint: 'The Dark is gone, but its winter stayed. Ice gems slow and stop shadows, and a Brace at the shield throws them back.',
  guardian: 'winter',
  gemKinds: ['ice', 'ember', 'metal'],   // what its shadows drop
  actions: { shield: 'brace' },          // what a tap does at a station whose gem has nothing of its own
  kit: [['ember'], ['ice', 'ice'], ['ember', 'metal'], ['metal']],   // the gems it gives to those who pick it: helm, front light, back light, shield
  map: MAP, palette: PALETTE, tune: TUNE, lines: LINES, story: STORY, scenes: SCENES,
};
