/* A quiet sea to test one rule in: the first one, with nothing in the water and nothing about to happen. */
import { newState } from '../../ship/rules/state.js';

export const DT = 1 / 60, still = { x: 0, y: 0, h: 0, d: 0 };
export function quietSea() { const st = newState('shallows'); for (const k of ['enemies', 'queue', 'cues', 'scene', 'events']) st[k].length = 0; st.ship.inv = 0; return st; }
export const heard = st => st.events.map(e => e.e);
export const dice = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // the same numbers every time
