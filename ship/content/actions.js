/* Actions: what a tap of its own asks for, by the button, a second finger, or space. A station has at most one: its gem's, or else the one the sea gives that kind of station
   (`actions: { shield: 'brace' }` in its sea.js). What an action does is in ship/rules/actions.js.
   word: on the button. hint: after "tap a second finger to". every: seconds between two, unless the gem has its own. col, rgb: unless the gem has its own. */
import { GEMS, gTier, stationKind } from './gems.js';

export const ACTIONS = {
  dash:  { word: 'Dash', hint: 'dash' },
  blaze: { word: 'Blaze', hint: 'blaze' },
  brace: { word: 'Brace', hint: 'brace', every: 4, col: '#a8dcff', rgb: '168,220,255' },
};

// the action at a station just now, or null. `lv` is the sea
export function actionAt(lv, gems, s) {
  const g = gems && gems[s], G = g && GEMS[g.k], at = stationKind(s), own = G && G[at] && G[at].action, id = own || (lv.actions && lv.actions[at]); if (!id) return null;
  const A = ACTIONS[id], every = own && G[at].every ? G[at].every[Math.min(3, gTier(g))] : A.every;
  return { id, word: A.word, hint: A.hint, every, col: own ? G.col : A.col, rgb: own ? G.rgb : A.rgb };
}
// how long until it is ready. The helm's has been `dashCool` since before there were others
export const actionRest = (ship, s) => s === 0 ? ship.dashCool : ship.rests && ship.rests[s] || 0;
