/* Keeps a test browser off the computer's loudspeaker. Each page with sound opens a connection to it, and on a Mac those of a closed browser were seen to stay open. After a few hundred tests
   the Mac's own sound service (coreaudiod) was left working at 200 to 300%, every other program's sound crackled, and only restarting the service helped.
   The game gets a sound card that is made of nothing: it takes every note, keeps time and can be stopped and started, and plays to nobody. Runs in the page, before the game does */
/* global HTMLMediaElement */
const QUIET_BROWSER = ['--disable-audio-output'];   // Chromium's own way, for whatever else makes a sound

function noLoudspeaker() {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Offline) return;
  function SilentContext() {
    const ctx = new Offline(2, 44100, 44100); let state = 'running', since = performance.now(), played = 0, changed = null;
    const turn = to => { if (state === to) return Promise.resolve(); if (state === 'running') played += performance.now() - since; since = performance.now(); state = to; return Promise.resolve().then(() => { if (changed) changed.call(ctx, new Event('statechange')); }); };
    Object.defineProperties(ctx, {
      state: { get: () => state }, currentTime: { get: () => (played + (state === 'running' ? performance.now() - since : 0)) / 1000 }, onstatechange: { get: () => changed, set: f => { changed = f; } },
      resume: { value: () => turn('running') }, suspend: { value: () => turn('suspended') }, close: { value: () => turn('closed') },
    });
    return ctx;
  }
  window.AudioContext = window.webkitAudioContext = SilentContext;
  HTMLMediaElement.prototype.play = () => Promise.resolve(); HTMLMediaElement.prototype.pause = () => {};
}
module.exports = { QUIET_BROWSER, noLoudspeaker };
