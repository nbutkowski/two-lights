/* When people speak: conversations hold the sea still, asides do not. */
import { seaDef } from '../content/journey.js';
import { SCRIPT } from '../content/script.js';

// Two ways to talk. say() is an aside: a subtitle in the corner while the game carries on. scene() is a conversation: the sea holds still until the line is tapped on.
export function say(st, id, once) { if (!SCRIPT[id]) return; if (st.said[id]) return; st.said[id] = 1; st.events.push({ e: 'say', id }); }
export function scene(st, ids) { ids.forEach(id => { if (!SCRIPT[id] || st.said[id]) return; st.said[id] = 1; if (!st.scene.length) st.sceneT = 0; st.scene.push(id); }); }
export function sceneNext(st, id) { if (!st.scene.length || (id && st.scene[0] !== id)) return; st.scene.shift(); st.sceneT = 0; }
export function sceneSkip(st, id) { if (!st.scene.length || (id && st.scene[0] !== id)) return; st.scene.length = 0; st.sceneT = 0; }   // the whole conversation, not just this line
export const sceneHold = id => 6 + SCRIPT[id][1].length * .09;   // nobody tapped: it moves on by itself, slowly
export function cue(st, lines) { let t = 0; lines.forEach(([dt, id]) => { t += dt; st.cues.push({ t, id }); }); }   // an id is an aside, a list of ids is a scene
export function runCues(st, dt) { for (let i = st.cues.length - 1; i >= 0; i--) { st.cues[i].t -= dt; if (st.cues[i].t <= 0) { const id = st.cues[i].id; st.cues.splice(i, 1); if (Array.isArray(id)) scene(st, id); else say(st, id); } } }

// a moment in this sea's story has come: see STORY in ship/content/script.js
export function cueStory(st, when) { cue(st, seaDef(st.sea).story[when] || []); }
