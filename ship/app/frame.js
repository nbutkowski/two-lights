/* Sixty times a second: read the thumbs, run the rules or ask for them, draw, listen. */
import { evenClock } from '../../engine/clock.js';
import { device, isRemote } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { quality, qualityTick, screen } from '../../engine/screen.js';
import { steering } from '../../engine/stick.js';
import { SNAP_MS, TV_SNAP_MS } from '../content/tuning.js';
import { copilot } from '../rules/copilot.js';
import { guestView, hostView, snapshot } from '../rules/snapshot.js';
import { step } from '../rules/step.js';
import { sceneHold, sceneNext } from '../rules/story.js';
import { render } from '../graphics/render.js';
import { logPicture } from './debug-log.js';
import { handleEvents } from './events.js';
import { gameStarted, loadLevel, seaAfter } from './flow.js';
import { updateHud } from './hud.js';
import { forced, myInput } from './input.js';
import { updateMusic } from './mood.js';
import { snapshotCutter } from './parts.js';
import { pushIsDue, pushMessage, stillHeld, timesTold } from './push.js';
import { rateShow } from './rating.js';
import { persistSave } from './saves.js';
import { cutTick, sceneLine } from './scenes.js';
import { hideScreens, showWait } from './screens.js';
import { ctl, session } from './session.js';
import { subTick, talkTick } from './talk.js';
import { controllers, tvSync } from './tv.js';
import { WAIT, quietCard, tvWaitReason } from './waiting.js';

const runsTheSea = () => !isRemote() && !!device.mode;
const anyOpen = (...ids) => ids.some(id => !$(id).hidden);
// why the sea is held, for the others to show
function waitingFor() { return anyOpen('s-refit') ? WAIT.REFIT : device.mode === 'tv' ? tvWaitReason(controllers()) : anyOpen('s-menu') ? WAIT.MENU : WAIT.NO; }
function seaIsHeld() { return (device.mode === 'host' && (!net.connected || net.quiet() || session.partnerPaused)) || (device.mode === 'tv' && ctl.hold) || anyOpen('s-menu', 's-refit', 's-howto', 's-wait', 's-cut'); }

// the other device has gone quiet, or is back: say so, unless this player has a screen of their own open. A TV has its own card, see tvSync()
function quietSync() {
  const quiet = net.quiet(); if (quiet === session.quietShown) return;
  if (quiet) { if (!document.body.classList.contains('screen-open')) { session.quietShown = true; showWait(quietCard(device.mode === 'ctrl')); } }
  else { session.quietShown = false; if (!$('s-wait').hidden && net.connected) hideScreens(); }
}

const evenly = evenClock();
function frame(now) {
  if (!session.running) return;
  requestAnimationFrame(frame);
  // never more than 60 pictures a second (some screens offer 120), 30 with Cool running on or on a phone that is only a TV's controller
  const gap = now - session.lastFrame; if (gap < (quality.cool || device.mode === 'ctrl' ? 30 : 14)) return;
  const work0 = performance.now();
  const dt = Math.min(.067, evenly(gap) / 1000); session.lastFrame = now;
  if (device.mode === 'host' || isRemote()) quietSync();
  subTick(dt); cutTick(dt);
  const view = runsTheSea() ? runSea(now, dt) : isRemote() ? followSea(now, dt) : null;
  session.view = view;
  talkTick(view, dt);
  render(view, now, dt);
  if (view && device.mode !== 'ctrl') rateShow(view);
  updateMusic(view, now);
  const work = performance.now() - work0; qualityTick(gap, work); logPicture(gap, work);
}

// this device runs the sea: play it on, tell the others, and give what there is to see
function runSea(now, dt) {
  if (device.mode === 'tv') tvSync();
  if (!seaIsHeld() && session.state && session.state.phase !== 'end') playOn(dt);
  if (session.state && session.state.events.length) tellEvents(session.state.events.splice(0));   // also while held: refit toasts and sounds
  const view = session.state ? hostView(session.state) : null; if (view) updateHud(view);
  session.saveT += dt; if (session.saveT > 2) { session.saveT = 0; persistSave(false); }
  sendSnapshot(now);
  return view;
}

function playOn(dt) {
  const st = session.state;
  if (st.scene.length) { st.sceneT += dt; if (st.sceneT > sceneHold(st.scene[0])) sceneNext(st); }
  const inputs = crewInputs(dt); steering.push = device.mode === 'tv' ? null : inputs[0];
  if (screen.hitStop > 0) { screen.hitStop -= dt; return; }
  session.acc += dt;
  while (session.acc >= 1 / 60 - 1e-6) {   // sixtieths do not add up exactly
    session.acc -= 1 / 60;
    if (step(session.state, inputs, 1 / 60) === 'next') { loadLevel(seaAfter(session.state)); if (session.state.phase === 'end') break; }
  }
}

// both players' pushes, wherever their thumbs are; the copilot's where there is no second player
function crewInputs(dt) {
  const now = performance.now(), second = () => forced[1] || copilot.update(session.state, dt);
  if (device.mode === 'tv') return [forced[0] || stillHeld(ctl.in[0], now), net.has(1) && !net.quiet(1) ? stillHeld(ctl.in[1], now) : second()];
  return [forced[0] || myInput(), device.mode === 'solo' ? second() : stillHeld(session.guestInput, now)];
}

// shown here at once, and to the others on the next beat: each once, and none lost, since unlike a snapshot no later one makes up for it
let untold = [];
function tellEvents(ev) { handleEvents(ev); if (device.mode !== 'solo' && net.connected) untold.push(...ev); }

// which of the guest's pushes this device had last, and how many ms ago: the guest reckons from it how long the trip is
function lastHeard() { const g = session.guestInput; return device.mode === 'host' && g.n ? [g.n, Math.round(performance.now() - g.at)] : undefined; }

const cutter = snapshotCutter();
export const sendWholeSea = () => cutter.wholeNext();
function sendSnapshot(now) {
  if (!net.connected) untold = [];
  if (device.mode === 'solo' || !net.connected || now - session.lastSnapSent < (device.mode === 'tv' ? TV_SNAP_MS : SNAP_MS)) return;
  session.lastSnapSent = now;
  if (untold.length) { net.send({ t: 'ev', ev: untold }); untold = []; }
  net.sendNewest(cutter.cut({ ...snapshot(session.state, sceneLine(), waitingFor()), at: Math.round(performance.now()), ak: lastHeard() }, session.state));
}

// another device runs the sea: send it this player's push, and give what it last showed
const standsAt = view => { const me = view.crew[device.me]; return !me || me.travel > 0 || session.partnerPaused ? -1 : me.station; };
function followSea(now, dt) {
  const push = forced[device.me] || myInput(); steering.push = push;
  if (pushIsDue(push, session.lastInput, now - session.lastInputSent, session.inputTold)) { session.lastInputSent = now; session.inputTold = timesTold(push, session.lastInput, session.inputTold); session.lastInput = push; session.hand.said(net.sendNewest(pushMessage(push)), performance.now()); }
  const view = guestView(session.remote, session.remote.clock.when(performance.now())); if (!view) return null;
  // a controller's sea is on the TV, as the TV has it
  if (device.mode === 'guest') session.hand.look(view, session.remote, { station: standsAt(view), push, now: performance.now(), dt });
  updateHud(view);
  return view;
}

gameStarted.push(() => { untold = []; requestAnimationFrame(frame); });
