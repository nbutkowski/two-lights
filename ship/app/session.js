/* The game in progress on this device. `state` is the sea when this device runs it, `remote` the snapshots when another does. */

export const session = { state: null, remote: null, running: false, partnerPaused: false, guestInput: { x: 0, y: 0 }, armed: null, lastSaveJson: '', saveT: 0, lastFrame: 0, acc: 0, lastSnapSent: 0, lastInputSent: 0, lastInput: null, inputTold: 0, hand: null, view: null, introShownFor: '', cut: null, cutAfter: null, opening: '', visit: '', apart: false, quietShown: false, refitArmed: null, hudCache: '', copilotTip: false, told: {}, ctrlMe: 0 };
// told: what has been said that is said once in a game
// remote.missed: snapshots lost or too late since the debug log last asked
// opening: the scene to open with, once everyone has read how to play; visit: the one sea they picked, if they did; hand: a guest's own hand, see ahead.js; view: what was last drawn; apart: the other device has another release; quietShown: the card that says it is quiet is up
export const ctl = { in: [null, null], ready: [false, false], paused: [false, false], holdKey: null, hold: false };   // the TV's view of its two controllers
