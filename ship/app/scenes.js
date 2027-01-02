/* The scenes between the seas: on the dock, at the nests. The host runs them; the others mirror the line and can tap it on. */
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { stats } from '../../engine/stats.js';
import { CAST, portraitSVG } from '../content/cast.js';
import { SCENES } from '../content/script.js';
import { audio } from './audio.js';
import { hideScreens, show } from './screens.js';
import { session } from './session.js';

export function openCut(id, after) {
  const sc = SCENES[id] && SCENES[id](session.state); if (!sc || !sc.lines.length) { if (after) after(); return; }
  session.cut = { id, lines: sc.lines, place: sc.place, i: 0, shown: 0, remote: false }; session.cutAfter = after || null;
  cutRender(); show('s-cut');
}

function cutRender() {
  if (!session.cut) return; const [who] = session.cut.lines[session.cut.i], C = CAST[who] || CAST.keeper;
  $('cut-place').textContent = session.cut.place; $('cut-port').innerHTML = portraitSVG(who, 160); $('cut-nm').textContent = C.name; $('cut-nm').style.color = C.col; $('cut-tx').textContent = '';
  $('cut-dots').innerHTML = session.cut.lines.map((_, k) => `<i class="${k === session.cut.i ? 'on' : k < session.cut.i ? 'done' : ''}"></i>`).join('');
  session.cut.shown = 0; $('s-cut').classList.remove('done'); audio.talk(who);
}

export function sceneLine() { return session.cut && !session.cut.remote ? [session.cut.id, session.cut.i, session.cut.lines[session.cut.i][0], session.cut.lines[session.cut.i][1], session.cut.place, session.cut.lines.length] : 0; }

export function cutTick(dt) {
  if (!session.cut || $('s-cut').hidden) return; const text = session.cut.lines[session.cut.i][1];
  if (session.cut.shown < text.length) { session.cut.shown = Math.min(text.length, session.cut.shown + dt * 52); $('cut-tx').textContent = text.slice(0, Math.floor(session.cut.shown)); if (session.cut.shown >= text.length) $('s-cut').classList.add('done'); }
}

export function cutAdvance() {
  if (!session.cut || session.cut.remote) return; const text = session.cut.lines[session.cut.i][1];
  if (session.cut.shown < text.length) { session.cut.shown = text.length; $('cut-tx').textContent = text; $('s-cut').classList.add('done'); return; }
  session.cut.i++; if (session.cut.i >= session.cut.lines.length) closeCut(); else cutRender();
}

export function closeCut(skipped) { if (session.cut && !session.cut.remote) stats.send(`/scene/${session.cut.id}/${skipped ? 'skip' : 'read'}`); session.cut = null; if (!$('s-cut').hidden) hideScreens(); const f = session.cutAfter; session.cutAfter = null; if (f) f(); }
export function cutTap() { if (!session.cut) return; if (session.cut.remote) net.send({ t: 'cmd', c: 'cutnext' }); else cutAdvance(); }

export function cutRemote(cu) {
  if (!cu) { if (session.cut && session.cut.remote) { session.cut = null; if (!$('s-cut').hidden) hideScreens(); } return; }
  if (!$('s-howto').hidden) return;   // finish reading first; the scene waits on the host
  const [id, i, who, text, place, n] = cu;
  if (!session.cut || !session.cut.remote || session.cut.id !== id || session.cut.i !== i) { session.cut = { id, lines: Array.from({ length: n }, (_, k) => k === i ? [who, text] : ['keeper', '']), place, i, shown: 0, remote: true }; cutRender(); }
  if ($('s-cut').hidden) show('s-cut');
}
