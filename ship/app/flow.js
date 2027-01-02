/* Starting, and moving on to the next sea. */
import { device, isRemote } from '../../engine/device.js';
import { $, keepAwake } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { playoutClock } from './playout.js';
import { cam, particles, resize, rings, screen } from '../../engine/screen.js';
import { stats } from '../../engine/stats.js';
import { touch } from '../../engine/stick.js';
import { FIRST_SEA, nextSea, seaDef, seaNumber } from '../content/journey.js';
import { copilot } from '../rules/copilot.js';
import { logLine } from '../rules/log.js';
import { newState } from '../rules/state.js';
import { kitGems } from '../rules/stations.js';
import { fog, mini } from '../graphics/map.js';
import { flies } from '../graphics/sea.js';
import { handAhead } from './ahead.js';
import { applyCrewColors, setConn, voiceButton } from './hud.js';
import { openRefit } from './refit.js';
import { sailsTo } from './save-data.js';
import { keepFinished, loadSave, persistSave, writeSave } from './saves.js';
import { openCut } from './scenes.js';
import { hideScreens, show, showEnd, showIntro } from './screens.js';
import { session } from './session.js';
import { dlgReset } from './talk.js';
import { titles } from '../graphics/overlay.js';

export const gameStarted = [];   // called when a game begins on this device

export function startGame(asMode) {
  device.mode = asMode; device.me = asMode === 'guest' ? 1 : asMode === 'ctrl' ? session.ctrlMe : 0; applyCrewColors(); stats.send('/play/' + asMode);
  document.body.classList.toggle('ctrl', device.mode === 'ctrl');
  hideScreens(); $('hud').hidden = false; $('stations').classList.add('on'); mini.classList.toggle('on', device.mode !== 'ctrl'); $('btn-voice').hidden = device.mode === 'solo' || device.mode === 'tv' || device.mode === 'ctrl'; voiceButton();
  particles.length = 0; rings.length = 0; flies.length = 0; screen.hitStop = 0; screen.zoom = 1; screen.kick = 0; titles.guardian = titles.phase = null; cam.init = false; session.hudCache = ''; session.introShownFor = ''; session.armed = null; session.lastSaveJson = ''; session.saveT = 0; fog.sea = ''; fog.pending = null;
  if (!isRemote()) {
    const { how, sv, from } = session.visit ? { how: 'visit' } : savedJourney();
    session.state = how === 'visit' ? visitState(session.visit) : how === 'new' ? newState(FIRST_SEA) : newState(from, null, { gems: sv.gems, hold: sv.hold, log: sv.log, resume: how === 'resume' ? sv : null });
    fog.pending = how === 'resume' && sv.fog ? sv.fog : null; if (how === 'finished') session.state.phase = 'end';
    if (device.mode === 'solo' || (device.mode === 'tv' && !net.has(1))) { session.state.crew[1].station = -1; copilot.reset(); session.copilotTip = device.mode === 'solo' && how !== 'finished'; }
    session.opening = how === 'new' || how === 'onward' ? seaDef(session.state.sea).story.before || '' : '';
    if (how !== 'finished') showIntro(session.state.sea); if (how === 'new') writeSave(null); persistSave(true); stats.send(`/sea-${seaNumber(session.state.sea)}/${how === 'new' || how === 'onward' ? 'start' : how}`);
  }
  else { session.remote = { snaps: [], lv: null, sea: '', lap: 0, last: null, n: 0, missed: 0, clock: playoutClock() }; session.hand = handAhead(); }
  session.running = true; session.lastFrame = performance.now(); session.acc = 0;
  resize(); keepAwake();
  if (device.mode === 'solo') setConn('ok');
  gameStarted.forEach(f => f());
}

// what the chosen slot holds: nothing yet, a sea to pick up, a sea that came out since they finished, or nothing left to cross
function savedJourney() {
  const sv = loadSave(); if (!sv) return { how: 'new' };
  const to = sailsTo(sv); return { sv, from: to || sv.sea, how: !to ? 'finished' : sv.done ? 'onward' : 'resume' };
}
const visitState = (sea, crew) => newState(sea, crew, { visit: true, gems: kitGems(seaDef(sea).kit) });

// start on the device that runs the sea. visit: one sea they picked, instead of the journey in the chosen slot
export function setSail(mode, visit = '') { session.visit = visit; startGame(mode); if (session.state.phase === 'end') showTheEnd(); else if (mode !== 'tv') show('s-howto'); }

function showTheEnd() { showEnd(session.state, logLine(session.state.log)); }
function finishEnd() { session.state.phase = 'end'; showTheEnd(); if (!session.state.visit) keepFinished(); }

// on to a sea; with none to go to, to the end
export function loadLevel(sea) {
  const { phase: prev, sea: from, visit } = session.state, crossed = ['complete', 'theft', 'victory'].includes(prev);
  if (!sea) { if (crossed) { session.state.phase = 'finale'; openCut(seaDef(from).story.after, finishEnd); } else finishEnd(); return; }
  const crew = session.state.crew.map(c => ({ station: c.station, travel: 0 }));
  session.state = newState(sea, crew, { visit, gems: session.state.gems, hold: session.state.hold, log: session.state.log }); cam.init = false; showIntro(sea); stats.send(`/sea-${seaNumber(sea)}/start`); copilot.reset(); dlgReset(); session.state.events.push({ e: 'level', sea }); session.armed = null; persistSave(true);
  // a scene first, when there is one: the nest after a sea, the drift after the theft, the dock on a fresh start. Then the refit
  const scene = crossed && sea === nextSea(from) ? seaDef(from).story.after : prev === 'end' && !visit ? seaDef(sea).story.before : null;
  const st = session.state, refit = () => { if (sea !== FIRST_SEA && (session.state.gems.some(Boolean) || session.state.hold.length)) setTimeout(() => { if (session.running && session.state === st && st.phase === 'play' && $('s-menu').hidden && $('s-howto').hidden && $('s-wait').hidden && $('s-cut').hidden) openRefit(); }, scene ? 400 : 1200); };
  if (scene) openCut(scene, refit); else refit();
}

export function teardown() {
  session.running = false; device.mode = null; session.state = null; session.remote = null; session.partnerPaused = false; session.apart = false; session.quietShown = false; touch.active = false; session.armed = null;
  $('hud').hidden = true; $('stations').classList.remove('on'); mini.classList.remove('on'); $('hold').classList.remove('on'); $('intro').classList.remove('show'); $('toast').classList.remove('show');
  document.body.classList.remove('ctrl');
}

export function applyCommand(c) {
  if (!session.state) return;
  const st = session.state;
  if (c === 'restart') loadLevel(st.sea);
  else if (c === 'skip') loadLevel(st.visit ? null : nextSea(st.sea) || st.sea);
  else if (c === 'again') { hideScreens(); st.log = {}; if (st.visit) st.gems = kitGems(seaDef(st.sea).kit); loadLevel(st.visit ? st.sea : FIRST_SEA); }
}
// where the ship goes when a sea is crossed
export const seaAfter = st => st.visit ? null : nextSea(st.sea);
