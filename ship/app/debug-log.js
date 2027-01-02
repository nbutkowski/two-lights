/* The debug log: switch it on in the menu, or open the game with ?debug in its address. Play, and copy the log from the menu or by its corner line while a screen is open.
   While it is off nothing is recorded. Nothing leaves the phone by itself, and codes and addresses are kept out, because logs get pasted where anyone can read them. */
import { TV, device } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { makeLog } from '../../engine/log.js';
import { keep, readKept } from '../../engine/kept.js';
import { net } from '../../engine/net.js';
import { quality } from '../../engine/screen.js';
import { RELEASE } from '../content/releases.js';
import { ask } from './ask.js';
import { toast } from './screens.js';
import { session } from './session.js';
import { linkWords, pictureWords, whatChanged } from './log-words.js';

const codes = new Set(), hide = s => [...codes].reduce((t, c) => t.replaceAll(c, '····'), s.replace(/\?[^\s:)]*/g, ''));
let log = null, seconds = 0, listening = false;
export const logging = () => !!log;

// what is the case now. A line is written when one of these changes
function nowIs() {
  const st = session.state, view = session.view, links = net.links();
  return { mode: device.mode || 'none', sea: (view && view.sea) || '', guardian: !!(st ? st.bossSpawned : view && view.enemies.some(e => e.type === 'boss')), 'quality step': quality.level, 'cool running': quality.cool,
    quiet: links.map((c, i) => net.quiet(i) ? i + 1 : 0).filter(Boolean).join(' and ') };
}
let was = {};
function watch() { if (net.code) codes.add(net.code); const is = nowIs(); whatChanged(was, is).forEach(l => log.note(l)); was = is; }
// after every picture, since a silence or a change of quality can be over in a few of them
export function logPicture(gap, work) { if (log) { log.picture(gap, work); watch(); } }

const before = [];   // the last report of each link, to tell how much went over it since
async function everySecond() {
  watch();
  const mine = log, sum = log.tally(), now = performance.now(), links = [];
  for (const i of net.links().keys()) { const r = await net.report(i).catch(() => null); if (r) links.push({ ...r, ...(before[i] && { since: now - before[i].at, was: before[i] }) }); before[i] = r && { ...r, at: now }; }
  if (log !== mine) return;   // switched off while the browser was being asked
  const remote = session.remote, missed = remote ? { missed: remote.missed, behind: Math.round(remote.clock.behind(now)) } : null; if (remote) remote.missed = 0;
  if (session.running || links.length) log.note([session.running ? pictureWords(sum) : '', ...links.map(l => linkWords(l)), missed ? `${missed.missed} snapshots missed, drawn ${missed.behind} ms behind the newest` : ''].filter(Boolean).join(' | '));
  $('debug-line').textContent = [session.running ? sum.fps + ' fps' : 'debug', ...links.filter(l => l.trip !== null).map(l => l.trip + ' ms')].join('\n');
}

const head = () => [`Lantern Ship log, release ${RELEASE}, ${TV ? 'TV' : device.mode || 'not playing'}, ${new Date().toISOString()}`, navigator.userAgent, `${innerWidth} x ${innerHeight} at ${devicePixelRatio}, ${navigator.hardwareConcurrency || '?'} processors`].join('\n');
const whole = () => head() + '\n' + log.text();

/* ---- a TV has no clipboard: a phone that steers it asks for its log, and copies both ---- */
const PART = 6000;   // letters in one message. PeerJS refuses one over 16 KB
let tvParts = [];
export function askTvLog() { if (log && device.mode === 'ctrl') { tvParts = []; ask('log'); } }
// only a phone with its own log on asks, so a TV that kept none begins one
export function giveLog(who) { begin(); const text = whole(), of = Math.ceil(text.length / PART); for (let i = 0; i < of; i++) net.sendTo(who, { t: 'log', i, of, text: text.slice(i * PART, (i + 1) * PART) }); }
export function takeTvLog(d) { if (log) tvParts[d.i | 0] = d; }
const tvLog = () => tvParts.length && tvParts.length === tvParts[0]?.of ? '\n\n' + tvParts.map(d => String(d.text)).join('') : '';

async function copyLog() {
  const text = whole() + tvLog(); let done = true;
  try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); done = document.execCommand('copy'); t.remove(); }
  $('btn-log').textContent = done ? 'Log copied' : 'Could not copy'; setTimeout(() => { $('btn-log').textContent = 'Copy log'; }, 2000); toast(done ? 'Log copied' : 'Could not copy the log');
}

// what the log hears of by itself. Once is enough, however often it is switched
function listen() {
  if (listening) return; listening = true; const note = (...words) => { if (log) log.note(...words); };
  const on = net.on, hear = (name, say) => { const f = on[name]; on[name] = (...a) => { const words = log && say(...a); if (words) { watch(); note(words); } return f(...a); }; };
  hear('joined', () => 'link opened'); hear('left', () => 'link closed'); hear('padJoined', i => `Player ${i + 1}'s link opened`); hear('padLeft', i => `Player ${i + 1}'s link closed`); hear('status', (s, bad) => bad ? 'trouble: ' + s : '');
  window.addEventListener('error', e => note('error', `${e.message} ${String(e.filename || '').split('/').slice(-2).join('/')}:${e.lineno}`));
  window.addEventListener('unhandledrejection', e => note('error', String(e.reason && e.reason.message || e.reason)));
  document.addEventListener('visibilitychange', () => note(document.visibilityState === 'visible' ? 'page in front again' : 'page put away'));
}

function showLog() { $('btn-log').hidden = $('debug-line').hidden = !log; $('btn-debug').textContent = log ? 'Debug log: on' : 'Debug log: off'; }
function begin() { if (log) return; log = makeLog({ hide }); was = {}; before.length = 0; listen(); watch(); seconds = setInterval(everySecond, 1000); $('debug-line').textContent = 'debug'; showLog(); }
function end() { clearInterval(seconds); log = null; tvParts = []; showLog(); }

// the switch in the menu. This device remembers it, so that a game that was slow to open is in the log as well
export function switchLog() {
  if (log) end(); else { begin(); askTvLog(); }
  keep('ls-debug', log ? '1' : null); toast(log ? 'Debug log on. Play, then copy it from here' : 'Debug log off', 2600);
}

// after the game has said what it does about the link, so that this can listen in
export function startLog() { $('btn-log').onclick = $('debug-line').onclick = copyLog; if (/[?&]debug\b/.test(location.search) || readKept('ls-debug') === '1') begin(); }
