/* The ship's log: what each sea cost and gave. */
import { FIREFLY } from '../content/tuning.js';

// the sea is crossed: close the tally and write it into the captain's log
export function finishSea(st) {
  st.stats.time = st.time;
  st.log[st.sea] = { t: Math.round(st.time), h: st.stats.hurt, d: st.stats.dark, s: st.stats.swaps, k: st.stats.kills, x: st.stats.dashes, f: st.ff.filter(f => f.status === FIREFLY.ABOARD).length, n: st.ff.length, when: Date.now() };
}

export const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function logLine(log) {
  const L = Object.values(log || {}); if (!L.length) return '';
  const sum = k => L.reduce((a, r) => a + (r[k] || 0), 0), t = sum('t');
  return `${L.length} sea${L.length === 1 ? '' : 's'} · ${sum('f')} fireflies · ${sum('h')} light${sum('h') === 1 ? '' : 's'} lost · ${sum('d') ? `${sum('d')} time${sum('d') === 1 ? '' : 's'} dark · ` : 'never went dark · '}${t >= 3600 ? `${Math.floor(t / 3600)} h ${Math.round(t % 3600 / 60)} min` : `${Math.max(1, Math.round(t / 60))} min`} at sea`;
}
