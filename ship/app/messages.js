/* What the devices say to each other, and what each does about it. */
import { $, keepAwake } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { cam } from '../../engine/screen.js';
import { voice } from '../../engine/voice.js';
import { isSea } from '../content/journey.js';
import { RELEASE } from '../content/releases.js';
import { PEER_PREFIX } from '../content/tuning.js';
import { copilot } from '../rules/copilot.js';
import { parseLevel } from '../rules/sea.js';
import { dropGem, fitGem, setStation, unfitGem } from '../rules/stations.js';
import { sceneNext, sceneSkip } from '../rules/story.js';
import { ask } from './ask.js';
import { audio } from './audio.js';
import { giveLog, takeTvLog } from './debug-log.js';
import { handleEvents } from './events.js';
import { applyCommand, setSail, startGame } from './flow.js';
import { setConn, voiceButton } from './hud.js';
import { sendWholeSea } from './frame.js';
import { makeWhole, missedAPart } from './parts.js';
import { readPushMessage } from './push.js';
import { openRefit } from './refit.js';
import { passFor, selectSlot, writeSave } from './saves.js';
import { closeCut, cutAdvance, cutRemote } from './scenes.js';
import { hideScreens, show, showEnd, showIntro, showWait, toast } from './screens.js';
import { ctl, session } from './session.js';
import { ctrlHello, ctrlLobbyRender, ctrlToLobby, greetCtrl, onCtrlConnected, onCtrlDisconnected, sendLobby, tvLobby, tvLobbyRender, tvStart } from './tv.js';
import { WAIT, lostLinkCard, partnerWaitCard, releaseCard } from './waiting.js';

net.prefix = PEER_PREFIX;
net.pass = passFor;
net.inFront = () => document.visibilityState === 'visible';

net.on = {
  status(s, isErr) { const el = net.role === 'host' ? $('host-status') : net.role === 'tv' ? $('tv-status') : $('join-status'); if (el) { el.textContent = s; el.classList.toggle('err', !!isErr); } },
  light: setConn,
  code(c) { $('wait-code').textContent = c; if (net.role !== 'guest') { $('host-code').textContent = c; $('tv-code').textContent = c; } },
  open() { voice.reconnected(); if (net.role === 'tv') tvLobbyRender(); },
  joined: onConnected, left: onDisconnected, message: onMessage, padJoined: onCtrlConnected, padLeft: onCtrlDisconnected,
  call(mc) { voice.incoming(mc); }, ended() { voice.stop(true); },
};

voice.say = toast;
voice.session = busy => audio.session(busy);
voice.wake = () => audio.wake();
voice.changed = voiceButton;

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !net.role) return;
  try { if (net.peer && net.peer.disconnected && !net.peer.destroyed) net.peer.reconnect(); } catch (e) {}
  if (net.role === 'guest' && !net.connected) net.scheduleDial(500);
  if (session.running) keepAwake();
});

function setPartnerPaused(on, why) {
  session.partnerPaused = on; if (!session.running) return;
  if (on) showWait(partnerWaitCard(why));
  else if (!$('s-wait').hidden && net.connected) hideScreens();
}

function onConnected() {
  voice.reconnected();
  session.partnerPaused = false;
  met = false;
  if (net.role === 'guest') sayHello();   // nothing starts until both sides have said the same
}

// The phone that called speaks first, and the device that runs the sea answers (greet, below). That device answered the call, and what the side
// that answered sends in the very turn its link opens, Chrome now and then loses: the phone then said "Connected" and stayed on the join screen.
// The phone says hello until it is answered, so a hello lost on its own way costs a second and no more
const HELLO_MS = 1000;
let helloT = 0, met = false;   // met: the other side of this link has said hello. Said again, it is answered and nothing more
function sayHello() {
  const say = () => { if (net.connected) net.send({ t: 'hello', r: RELEASE }); else clearInterval(helloT); };
  clearInterval(helloT); helloT = setInterval(say, HELLO_MS); say();
}

function onDisconnected() { if (session.running && !session.apart) showWait(lostLinkCard(net.role === 'host')); }

function onMessage(d, seat) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') { meet(d, seat | 0); return; }
  if (session.apart) return;
  if (d.t === 'voice') partnerMic(!!d.on);
  else if (net.role === 'host' || net.role === 'tv') { const who = net.role === 'tv' ? (seat | 0) : 1; if (d.t === 'in') takePush(d, who); else if (d.t === 'cmd') obey(d, who); }
  else if (Object.hasOwn(NEWS, d.t)) NEWS[d.t](d);
}

// the first thing said on any link. Two releases may not understand each other, so they go no further
function meet(d, seat) {
  if (net.role === 'guest') clearInterval(helloT); else greet(seat);
  if (net.role !== 'tv') { if (met) return; met = true; }
  session.apart = d.r !== RELEASE && net.role !== 'tv';
  sendWholeSea();
  if (net.role === 'tv') { tvNotice(d.r === RELEASE ? '' : `${(d.r | 0) < RELEASE ? 'A phone' : 'This TV'} has an older version of the game. Reload it, then join again`); return; }
  if (session.apart) { partWays(releaseCard({ mine: RELEASE, theirs: d.r | 0, tv: !!d.tv, isHost: net.role === 'host' })); return; }
  if (session.running) hideScreens();   // one of us found the way back
  if (net.role === 'host') { if (!session.running) setSail('host', session.visit); }
  else if (d.tv) ctrlHello(d); else begin('guest');
}

function tvNotice(text) { $('tv-status').textContent = text; if (text && session.running) toast(text, 6000); }

function partWays(card) {
  showWait(card);
  if (net.role === 'guest') setTimeout(() => { if (session.apart) net.leave(); }, 500);   // once our own hello is through: a seat is no use to a phone that cannot play
}

function partnerMic(on) {
  voice.partnerOn = on; voiceButton(); toast(on ? 'Your partner’s mic is on' : 'Your partner’s mic is off', 1800);
  if (!on && voice.on) setTimeout(() => { if (voice.on && net.connected) voice.place(); }, 400);
}

/* ---- the device that runs the sea hears ---- */

// a phone said hello, so its link carries words now: say hello back, whatever its release, so it can tell whether we may play
function greet(who) { if (net.role === 'tv') greetCtrl(who); else net.send({ t: 'hello', r: RELEASE }); }

function takePush(d, who) { const push = readPushMessage(d, performance.now()); if (net.role === 'tv') ctl.in[who] = push; else session.guestInput = { ...push, n: d.n | 0 }; }

// what a guest or a controller may ask for. `who` is their place in the crew
const COMMANDS = {
  st(d, who) { takeStation(who, d.s | 0); },
  fit(d) { if (session.state) fitGem(session.state, String(d.k), d.s | 0); },
  unfit(d) { if (session.state) unfitGem(session.state, d.s | 0, String(d.k)); },
  drop(d) { if (session.state) dropGem(session.state, String(d.k)); },
  refit() { if (session.running) openRefit(); },
  refitdone() { if (!$('s-refit').hidden) hideScreens(); },
  pause(d, who) { if (net.role === 'tv') ctl.paused[who] = true; else setPartnerPaused(true); },
  resume(d, who) { if (net.role === 'tv') ctl.paused[who] = false; else setPartnerPaused(false); },
  ready(d, who) { ctl.ready[who] = true; },
  talk(d) { if (session.state) sceneNext(session.state, String(d.id)); },
  talkskip(d) { if (session.state) sceneSkip(session.state, String(d.id)); },
  cutnext() { cutAdvance(); },
  cutskip() { closeCut(true); },
  whole() { sendWholeSea(); },
};
// what only a TV's controllers may ask for
const TV_COMMANDS = {
  start(d) { tvStart(isSea(d.sea) ? d.sea : ''); },
  slot(d) { if (!session.running) { selectSlot(d.i | 0); tvLobbyRender(); sendLobby(); } },
  clear(d) { if (!session.running) { writeSave(null, d.i | 0); tvLobbyRender(); sendLobby(); } },
  lobby() { if (session.running) tvLobby(); },
  music() { audio.toggleMusic(); },
  sound() { audio.toggle(); },
  log(d, who) { giveLog(who); },
};

function obey(d, who) {
  if (Object.hasOwn(COMMANDS, d.c)) COMMANDS[d.c](d, who);
  else if (net.role === 'tv' && Object.hasOwn(TV_COMMANDS, d.c)) TV_COMMANDS[d.c](d, who);
  else applyCommand(d.c);
}

// a lone controller may take the copilot's station; the copilot finds another
function takeStation(who, s) {
  if (net.role === 'tv' && session.state && !net.has(1) && session.state.crew[1].station === s) { session.state.crew[1].station = -1; copilot.think = .6; }
  setStation(session.state, who, s);
}

/* ---- a guest or a controller hears ---- */

const NEWS = {
  lobby(d) { if (session.running) ctrlToLobby(d); else ctrlLobbyRender(d); },
  go() { begin('ctrl'); },
  save(d) { writeSave(d.d); },
  log(d) { takeTvLog(d); },
  ev(d) { if (session.remote && Array.isArray(d.ev)) handleEvents(d.ev); },
  s(d) { if (session.remote) askWhatWasMissed(session.remote, d.n); const snap = session.remote && makeWhole(session.remote.last, d); if (snap) takeSnapshot(session.remote.last = snap); },
};

function begin(mode) { if (!session.running) { startGame(mode); show('s-howto'); } }

function askWhatWasMissed(remote, n) { if (missedAPart(remote.n, n)) ask('whole'); if (remote.n) remote.missed += Math.max(0, n - remote.n - 1); remote.n = n; }

function takeSnapshot(d) {
  if (d.ak) session.hand.heard(d.ak, performance.now());
  cutRemote(d.cu);
  followWait(d.pz | 0);
  keepSnapshot(session.remote, d);
  if (d.ph === 'end') showEnd({ visit: !!d.vi, sea: d.sea }, d.jl || ''); else if (!$('s-end').hidden) hideScreens();
}

// the sea is held, or let go, on the device that runs it: show the same here, unless this player is busy with a screen of their own
function followWait(why) {
  const busy = !$('s-menu').hidden || !$('s-howto').hidden;
  if (why === WAIT.REFIT) { if ($('s-refit').hidden && !busy) openRefit(); return; }
  if (!$('s-refit').hidden) hideScreens();
  if (!!why !== session.partnerPaused && !busy) setPartnerPaused(!!why, why);
}

function keepSnapshot(remote, d) {
  const now = performance.now(); remote.clock.came(d.at, now); remote.snaps.push({ t: now, at: d.at, s: d }); if (remote.snaps.length > 12) remote.snaps.shift();
  // a new sea, or this one again: nothing to blend with from before, and the camera starts on the ship
  if (d.lap !== remote.lap) { remote.snaps.splice(0, remote.snaps.length - 1); remote.lap = d.lap; remote.sea = d.sea; remote.lv = parseLevel(d.sea); cam.init = false; showIntro(d.sea); }
}
