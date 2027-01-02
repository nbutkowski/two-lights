/* How was that sea? */
import { device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { stats } from '../../engine/stats.js';
import { seaNumber } from '../content/journey.js';
import { audio } from './audio.js';

// a one-tap rating under the tally: five brass diamonds, one event, nothing typed. It comes with the tally and goes with it
const rated = {}, THANKS_MS = 1400;
let rateFor = '', thanksUntil = 0;

// may the question be on this device's screen? Only on a phone that plays, and only while the tally is up
export function ratingAsked(view, mode) { return view.phase === 'complete' && 7 - view.completeT > 1.2 && mode !== 'tv' && mode !== 'ctrl'; }

export function rateShow(v) {
  const el = $('rate'); if (!el) return;
  const asked = ratingAsked(v, device.mode);
  if (asked && rateFor !== v.sea && !rated[v.sea]) { rateFor = v.sea; el.querySelector('.rq').textContent = 'How was that sea?'; el.classList.remove('done'); el.querySelectorAll('button').forEach(b => b.classList.remove('on')); }
  if (!asked) rateFor = '';
  // unanswered it stays as long as the tally does; answered it says thank you, and goes
  const show = asked && rateFor === v.sea && (!rated[v.sea] || performance.now() < thanksUntil);
  if (el.hidden === show) el.hidden = !show;
}

document.querySelectorAll('#rate button').forEach(b => b.addEventListener('pointerdown', e => {
  e.preventDefault(); if (!rateFor || rated[rateFor]) return; const r = +b.dataset.r; rated[rateFor] = r; stats.send(`/rate/sea-${seaNumber(rateFor)}/${r}`);
  document.querySelectorAll('#rate button').forEach(x => x.classList.toggle('on', +x.dataset.r <= r)); $('rate').classList.add('done'); $('rate').querySelector('.rq').textContent = 'Thank you, loves.'; thanksUntil = performance.now() + THANKS_MS; audio.pop(true);
}));
