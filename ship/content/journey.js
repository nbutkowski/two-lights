/* The seas that are out, in the order a crew crosses them. A new sea is a folder in seas/ and a line in this list.
   A sea is known by its id everywhere; its number is only its place here, for showing and counting. */
import { composeClimb } from './climb.js';
import { composeWorld } from './compose.js';
import { composeGyres } from './gyres.js';
import { composeIslands } from './islands.js';
import { composeMere } from './mere.js';
import { composeRiverMouth } from './rivermouth.js';
import { composeHoneycomb } from './honeycomb.js';
import { composePicture } from './picture.js';
import { LAYOUT } from './tuning.js';
import frozenMere from './seas/frozen-mere/sea.js';
import heartwood from './seas/heartwood/sea.js';
import nightSea from './seas/night-sea/sea.js';
import shallows from './seas/shallows/sea.js';
import undertow from './seas/undertow/sea.js';
import warrens from './seas/warrens/sea.js';

const SEAS = [shallows, warrens, undertow, nightSea, heartwood, frozenMere];

// a sea's plan is its whole shape: a field with caves off it, gyres round an eye, islands in open water, a mere with a hall beyond it, a river mouth (a channel up to a lagoon with coves off it), a honeycomb of chambers, a climb in stretches, or whatever a picture shows. Its map.js says which, and gives the plan its settings
const PLANS = { field: composeWorld, gyres: composeGyres, islands: composeIslands, mere: composeMere, rivermouth: composeRiverMouth, honeycomb: composeHoneycomb, climb: composeClimb, picture: composePicture };
export const layOut = settings => PLANS[settings.plan || 'field'](settings);

export const JOURNEY = SEAS.map(sea => ({ ...sea, ...sea.map, map: layOut(sea.map) }));
const BY_ID = new Map(JOURNEY.map(sea => [sea.id, sea])), ORDER = JOURNEY.map(sea => sea.id);
export const FIRST_SEA = ORDER[0], SEA_COUNT = ORDER.length;
export const isSea = id => BY_ID.has(id);
export const seaDef = id => BY_ID.get(id);
export const seaNumber = id => ORDER.indexOf(id) + 1;
// which laying-out of a sea a save was made in. A sea whose map.js gives no `layout` of its own is as it was when LAYOUT was last raised
export const layoutOf = id => (BY_ID.get(id) || {}).layout || LAYOUT;
export const nextSea = id => ORDER[ORDER.indexOf(id) + 1] || null;   // null after the last
