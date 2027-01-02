/* What the last screen says. Needs no page, so it is tested on its own. */
import { SEA_COUNT, seaDef } from '../content/journey.js';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
// visit: one sea, picked from the list, rather than the end of the journey
export function endCard({ visit, sea }) {
  return visit ? { title: seaDef(sea).name, sub: 'That sea is behind you. Your journey is where you left it.', again: 'Sail it again' }
    : { title: 'The forest remembers', sub: `${WORDS[SEA_COUNT] || SEA_COUNT} seas, one lantern, two of you. Every firefly is home, and two old keepers are on the dock arguing about the kettle. That is how every light starts. More seas are on the way: your journey is kept, and sails on when one comes.`, again: 'Sail again from the start' };
}
