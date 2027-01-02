/* A push on its way between devices: read, repeated, and let go. Needs no page, so it is tested on its own. */
import { clamp } from '../../engine/math.js';
import { INPUT_MS, ZERO } from '../content/tuning.js';

// another device repeats its push at least every REPEAT_MS. One not heard from for LET_GO_MS has let go, or its link is stuck
const REPEAT_MS = 400, LET_GO_MS = 1200;
export const stillHeld = (push, now) => push && now - push.at < LET_GO_MS ? push : ZERO;

// what another device says its thumb is doing, made safe to give to the rules
export function readPushMessage(d, now) { return { x: clamp(+d.x || 0, -1, 1), y: clamp(+d.y || 0, -1, 1), h: d.h ? 1 : 0, d: d.d ? 1 : 0, at: now }; }

export function pushMessage(push) { return { t: 'in', x: Math.round(push.x * 100) / 100, y: Math.round(push.y * 100) / 100, h: push.h, d: push.d }; }

const samePush = (a, b) => a.x === b.x && a.y === b.y && a.h === b.h && a.d === b.d;
// a change goes out at once, but never more often than INPUT_MS, and TIMES times over, since any one may be lost. Without a change, the last push is repeated. A dash is over in a moment and nothing makes up for it, so it is said all the while. `told`: how often the last one has gone out
const TIMES = 3;
export function pushIsDue(push, last, sinceLast, told) { return sinceLast >= INPUT_MS && (!last || !samePush(push, last) || !!push.d || told < TIMES || sinceLast > REPEAT_MS); }
export const timesTold = (push, last, told) => last && samePush(push, last) ? told + 1 : 1;
