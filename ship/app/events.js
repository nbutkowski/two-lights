/* What the rules report, turned into sound, sparks, shakes and words. What each event does is in effects.js; this is what it is done with. */
import { device } from '../../engine/device.js';
import { $, buzz } from '../../engine/dom.js';
import { ring, screen, spawnParticles } from '../../engine/screen.js';
import { seaDef } from '../content/journey.js';
import { BOSS_DEF } from '../content/shadows.js';
import { TIMED } from '../content/tuning.js';
import { beaconAt, darkBeacons, doorMiddle } from '../rules/world.js';
import { MUSIC, audio } from './audio.js';
import { statsEvent } from './counts.js';
import { effectsOn } from './effects.js';
import { gemNotice, toast } from './screens.js';
import { session } from './session.js';
import { subSay } from './talk.js';
import { pointTo, stopGuide } from '../graphics/guide.js';
import { titles } from '../graphics/overlay.js';

const BUZZ = { hurt: [60, 40, 60], wallhit: 50, dash: 18, firefly: 12, heart: [20, 30, 20], gem: 25, fit: 20, boss: [40, 60, 40, 60, 80], nest: [20, 40, 20], complete: [30, 30, 30, 30, 80] };

// the sea as this device last knew it: its own, or the last one the host sent
function seaNow() {
  if (session.state) return session.state;
  const r = session.remote, last = r && r.lv && r.snaps.length ? r.snaps[r.snaps.length - 1].s : null;
  return last ? { lv: r.lv, beacon: last.bc, ship: { x: last.sh[0], y: last.sh[1] }, arenaClosed: !!(last.ar && last.ar[3]) } : null;
}

const HOW_MANY = ['', 'One', 'Two', 'Three', 'Four', 'Five'];

// the lamps and the door of a guardian's den, with the ring shut round the ship: what they are for is the crew's to find out
const denInFight = (sea, g) => !!sea && !!sea.arenaClosed && g === (BOSS_DEF[sea.lv.bossKind] || {}).den;

// a beacon is lit. If its door needs more of them, say how many and show the way to the nearest
function beaconLit(ev) {
  const sea = seaNow(), k = sea ? beaconAt(sea.lv, ev.x, ev.y) : -1, dark = k < 0 ? [] : darkBeacons(sea.lv, sea.beacon, k, sea.ship);
  if (k >= 0 && denInFight(sea, sea.lv.beacons[k].g)) return;
  if (!dark.length) { toast('Beacon lit'); return; }
  pointTo(sea.lv, dark[0].x, dark[0].y, 'beacon'); toast(`Beacon lit. ${HOW_MANY[dark.length] || dark.length} more to open the door`, 3400);
}

// a door opened: show the way to it
function doorOpened(ev) {
  const sea = seaNow(); if (denInFight(sea, ev.g)) return;
  const at = sea && doorMiddle(sea.lv, ev.g);
  if (at) pointTo(sea.lv, at.x, at.y, 'door');
  toast(TIMED[ev.g] ? 'A door opened, but not for long. Follow the arrow' : 'A door opened. Follow the arrow', 3400);
}

// a timed door shut before the ship was through: back to its beacon
function doorShut(ev) {
  const sea = seaNow(), b = sea && sea.lv.beacons.find(o => o.g === ev.g);
  if (b) pointTo(sea.lv, b.x, b.y, 'beacon'); else stopGuide();
  toast('The door shut. Light its beacon again', 2600);
}

// what the effects are played on, here
const effects = effectsOn({
  audio, music: MUSIC, buzz, say: toast, speak: subSay, gemNotice, beaconLit, doorOpened, doorShut, stopGuide,
  sparks: (at, ...how) => spawnParticles(at.x, at.y, ...how),
  ring: (at, ...how) => ring(at.x, at.y, ...how),
  hold(seconds) { screen.hitStop = Math.max(screen.hitStop, seconds); },
  kick(how) { screen.kick = how; },
  title(card, variant, p) { titles[card] = { t: performance.now(), variant, p }; },
  guardianHere: () => seaDef((session.state || session.remote).sea).guardian,
  sayOnce(what, ...how) { if (session.told[what]) return; session.told[what] = true; toast(...how); },
  bumpCount() { const el = $('hud-ff'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); },
});

export function handleEvents(evs) {
  if (device.mode === 'ctrl') evs.forEach(ev => { const b = BUZZ[ev.e]; if (b) buzz(b); });
  evs.forEach(ev => { statsEvent(ev); if (Object.hasOwn(effects, ev.e)) effects[ev.e](ev); });
}
