/* What a player is told about a gem: its name and strength, and what it does where it is or would go. The words themselves are beside each gem in ship/content/gems.js. */
import { GEMS, stationKind } from '../content/gems.js';
import { fitting } from '../rules/stations.js';

const TIERS = ['', 'I', 'II', 'III'];
// g: what is in a station, as { k, tier, mix }
export const gemTitle = g => GEMS[g.k].name + (g.mix ? g.tier > 2 ? ' II' : '' : ' ' + TIERS[g.tier]);
export const fittedWords = (g, s) => g ? GEMS[g.k][stationKind(s)]?.says || '' : '';
// with gem k in the hand: what it would make of station s, or why it cannot go there
export function offerWords(g, k, s) { const { next, why } = fitting(g, k, s); return why || `${gemTitle(next)}: ${fittedWords(next, s)}`; }
