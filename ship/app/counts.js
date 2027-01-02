/* Which moments are worth counting. Only the device that runs the sea counts, so a pair of phones counts once. */
import { isRemote } from '../../engine/device.js';
import { stats } from '../../engine/stats.js';
import { seaNumber } from '../content/journey.js';
import { BOSS_DEF } from '../content/shadows.js';
import { session } from './session.js';

window.addEventListener('pagehide', () => { if (typeof session.state !== 'undefined' && session.state && typeof session.running !== 'undefined' && session.running && !isRemote()) stats.send(`/leave/sea-${seaNumber(session.state.sea)}/${session.state.phase}`); });
const minBucket = sec => { const m = sec / 60; return m < 5 ? 'under-5' : m < 10 ? '5-10' : m < 15 ? '10-15' : m < 25 ? '15-25' : m < 40 ? '25-40' : '40-plus'; };

// what a sim event is worth counting (host side only, so a pair of phones counts once)
export function statsEvent(ev) {
  if (isRemote() || !session.state) return; const n = seaNumber(session.state.sea);
  if (ev.e === 'complete') { const S = session.state.stats; stats.send(`/sea-${n}/complete/${minBucket(S.time)}`); stats.send(`/sea-${n}/dark-count/${S.dark === 0 ? '0' : S.dark === 1 ? '1' : S.dark <= 3 ? '2-3' : '4-plus'}`); }
  else if (ev.e === 'dark') stats.send(ev.ring ? `/guardian-${n}/ring-death` : `/sea-${n}/dark`);
  else if (ev.e === 'gate') stats.send(`/guardian-${n}/ring`);
  else if (ev.e === 'bossdead' || ev.e === 'bossflee') { stats.send(`/guardian-${n}/down`); if (BOSS_DEF[ev.variant]?.ending?.phase === 'victory') stats.send('/win'); }
  else if (ev.e === 'drop') stats.send('/gem/jettison');
  else if (ev.e === 'bossheart') stats.send('/guardian-5/heart');
}
