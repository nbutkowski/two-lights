/* One device runs the sea and the others ask it. What a button does goes through here, so that no button has to know which of them it is on. */
import { isRemote } from '../../engine/device.js';
import { net } from '../../engine/net.js';

// asks the device that runs the sea for something. What can be asked for: COMMANDS and TV_COMMANDS in messages.js
export function ask(what, more) { net.send({ t: 'cmd', c: what, ...more }); }
// the same on any device: it is asked for where another device runs the sea, and done here where this one does
export function askOrDo(what, more, here) { if (isRemote()) ask(what, more); else here(); }
