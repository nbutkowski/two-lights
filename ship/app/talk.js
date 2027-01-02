/* Conversations and asides while at sea. */
import { isRemote } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { CAST, portraitSVG } from '../content/cast.js';
import { SCRIPT } from '../content/script.js';
import { sceneNext, sceneSkip } from '../rules/story.js';
import { audio } from './audio.js';
import { session } from './session.js';
import { titles } from '../graphics/overlay.js';

// asides: a line of subtitle in the corner, no box, nothing to tap, never in the way
const sub = { q: [], cur: null, t: 0 };
export function subSay(id) { if (SCRIPT[id]) sub.q.push({ id, at: performance.now() }); }

export function subTick(dt) {
  const el = $('sub');
  if (talk.id) { if (sub.cur) { sub.cur = null; el.classList.remove('show'); } return; }   // a conversation has the floor
  if (sub.cur) { sub.t -= dt; if (sub.t <= 0) { sub.cur = null; el.classList.remove('show'); sub.t = .35; } return; }
  if (sub.t > 0) { sub.t -= dt; return; }
  if (!sub.q.length) return;
  // a line that waited too long behind others is stale: skip it
  let nx = sub.q.shift(); while (nx && performance.now() - nx.at > 9000 && sub.q.length) nx = sub.q.shift();
  const [who, text] = SCRIPT[nx.id], W = CAST[who];
  sub.cur = nx.id; sub.t = 2.6 + text.length * .055;
  el.querySelector('.who').innerHTML = portraitSVG(who, 44); el.querySelector('.nm').textContent = W.name; el.querySelector('.nm').style.color = W.col; el.querySelector('.tx').textContent = text; el.classList.add('show'); audio.talk(who);
}

// conversations: the host holds the game on a line (view.talk) until either of you taps it on
export const talk = { id: null, shown: 0, at: 0 };

export function talkTick(v, dt) {
  const id = (v && v.talk) || null, el = $('dlg');
  if (id !== talk.id) {
    talk.id = id; talk.shown = 0; talk.at = performance.now(); el.classList.remove('done');
    $('stage').classList.toggle('talking', !!id); el.classList.toggle('show', !!id);
    if (id) { const [who] = SCRIPT[id], W = CAST[who]; el.querySelector('.who').innerHTML = portraitSVG(who, 64); el.querySelector('.nm').textContent = W.name; el.querySelector('.nm').style.color = W.col; el.querySelector('.tx').textContent = ''; audio.talk(who); titles.guardian = titles.phase = null; }
  }
  if (!id) return;
  const text = SCRIPT[id][1];
  if (talk.shown < text.length) { talk.shown = Math.min(text.length, talk.shown + dt * 60); el.querySelector('.tx').textContent = text.slice(0, Math.floor(talk.shown)); if (talk.shown >= text.length) el.classList.add('done'); }
}

export function talkTap() {
  if (!talk.id || performance.now() - talk.at < 320) return false;   // a thumb that was already coming down does not skip a line unread
  const text = SCRIPT[talk.id][1];
  if (talk.shown < text.length) { talk.shown = text.length; $('dlg').querySelector('.tx').textContent = text; $('dlg').classList.add('done'); return true; }
  if (isRemote()) { net.send({ t: 'cmd', c: 'talk', id: talk.id }); talk.at = performance.now(); } else if (session.state) sceneNext(session.state, talk.id);
  return true;
}

export function talkSkip() {
  if (!talk.id || performance.now() - talk.at < 320) return;
  if (isRemote()) { net.send({ t: 'cmd', c: 'talkskip', id: talk.id }); talk.at = performance.now(); } else if (session.state) sceneSkip(session.state, talk.id);
}

export function dlgReset() { sub.q.length = 0; sub.cur = null; sub.t = 0; $('sub').classList.remove('show'); talk.id = null; $('dlg').classList.remove('show', 'done'); $('stage').classList.remove('talking'); }
