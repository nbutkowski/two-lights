/* What the rules report, turned into sound, sparks, shakes and words. */
import { device } from '../../engine/device.js';
import { $, buzz } from '../../engine/dom.js';
import { ring, screen, spawnParticles } from '../../engine/screen.js';
import { seaDef } from '../content/journey.js';
import { GEMS } from '../content/gems.js';
import { BOSS_DEF } from '../content/shadows.js';
import { SHIP_R, TIMED } from '../content/tuning.js';
import { beaconAt, darkBeacons, doorMiddle } from '../rules/world.js';
import { MUSIC, audio } from './audio.js';
import { statsEvent } from './counts.js';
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

export function handleEvents(evs) {
  if (device.mode === 'ctrl') evs.forEach(ev => { const b = BUZZ[ev.e]; if (b) buzz(b); });
  evs.forEach(ev => {
    statsEvent(ev);
    switch (ev.e) {
      case 'shoot': audio.shoot(); break;
      case 'spark': spawnParticles(ev.x, ev.y, '#ffe9a8', 5, 90, 1.6, .5); break;
      case 'pop': audio.pop(ev.big); spawnParticles(ev.x, ev.y, '#c496ff', ev.big ? 40 : 14, ev.big ? 160 : 90, ev.big ? 3 : 2, ev.big ? 1.4 : .8); ring(ev.x, ev.y, 6, ev.big ? 90 : 36, ev.big ? .5 : .3, ev.big ? '#e6d2ff' : 'rgba(196,150,255,.8)', ev.big ? 3.5 : 2); if (ev.big) screen.hitStop = Math.max(screen.hitStop, .06); break;
      case 'block': audio.block(); spawnParticles(ev.x, ev.y, '#c9fffa', 10, 120, 1.8, .5); break;
      case 'hurt': audio.hurt(); screen.hitStop = Math.max(screen.hitStop, .08); screen.kick = .14; if (ev.x !== undefined) ring(ev.x, ev.y, SHIP_R, SHIP_R + 70, .4, 'rgba(255,120,140,.9)', 3); break;
      case 'bump': audio.bump(); break;
      case 'firefly': audio.firefly(ev.n); spawnParticles(ev.x, ev.y, '#d8ff7a', 12, 60, 1.6, .9); ring(ev.x, ev.y, 4, 46, .5, 'rgba(216,255,122,.9)', 2); { const el = $('hud-ff'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } break;
      case 'checkpoint': audio.checkpoint(); toast('✦ Crystal lit — you’ll return here'); spawnParticles(ev.x, ev.y, '#8ad7ff', 24, 110, 2, 1.2); break;
      case 'beacon': audio.beacon(); beaconLit(ev); spawnParticles(ev.x, ev.y, '#ffd27a', 30, 130, 2.2, 1.3); break;
      case 'door': audio.door(); doorOpened(ev); break;
      case 'nest': audio.nest(); toast('The nest is open. Fly home!', 3000); break;
      case 'dark': audio.dark(); MUSIC.stinger('dark'); toast(ev.ring === 3 ? 'The lantern went dark. The heart is still open.' : ev.ring === 2 ? 'The roots threw you out. The lights you freed still burn.' : ev.ring ? 'The roots threw you out. The guardian is whole again.' : 'The lantern went dark… back to the last crystal', 3200); break;
      case 'complete': audio.complete(); break;
      case 'wave': audio.wave(); break;
      case 'boss': audio.boss(); MUSIC.stinger('boss'); titles.guardian = { t: performance.now(), variant: ev.variant }; screen.hitStop = Math.max(screen.hitStop, .12); break;
      case 'phase': audio.rear(); audio.boss(); titles.phase = { t: performance.now(), variant: ev.variant, p: ev.p }; screen.hitStop = Math.max(screen.hitStop, .22); screen.kick = .12; ring(ev.x, ev.y, 30, 260, .7, 'rgba(230,200,255,.9)', 4); break;
      case 'bossdead': { const { ending, name, fell, wakes } = BOSS_DEF[ev.variant]; if (ending) { MUSIC.stinger(ending.phase); audio.boss(); } else toast(fell || name.replace(/^the /, 'The ') + (wakes ? ' is awake ✦' : ' is gone ✦'), 3000); if (wakes) { audio.wakes(); spawnParticles(ev.x, ev.y, '#ffe9a8', 60, 260, 2.6, 1.6); ring(ev.x, ev.y, 30, 520, 1.2, 'rgba(255,224,170,.9)', 5); } break; }
      case 'warm': audio.warm(); spawnParticles(ev.x, ev.y, '#ffd28a', 3, 60, 1.6, .5); break;
      case 'bask': audio.bask(); spawnParticles(ev.x, ev.y, '#ffd28a', 30, 150, 2.2, 1.1); ring(ev.x, ev.y, 30, 190, .6, 'rgba(255,214,150,.9)', 3); break;
      case 'sacswells': audio.sac(ev.job); break;
      case 'hatch': audio.hatch(); spawnParticles(ev.x, ev.y, '#c496ff', 8, 70, 1.8, .6); break;
      case 'bossflee': audio.boss(); toast('It flees… and your light comes back', 3200); break;
      case 'theftblow': audio.dark(); break;
      case 'maw': audio.spit(); break;
      case 'heart': audio.nest(); spawnParticles(ev.x, ev.y, '#ffffff', 30, 120, 2.4, 1.2); break;
      case 'say': subSay(ev.id); break;
      case 'spit': audio.spit(); break;
      case 'dive': audio.dive(); break;
      case 'lunge': audio.lunge(); spawnParticles(ev.x, ev.y, '#c496ff', 10, 120, 2, .6); break;
      case 'steal': audio.steal(); toast('A firefly was taken!', 2400); break;
      case 'regen': audio.regen(); break;
      case 'feed': audio.regen(); spawnParticles(ev.x, ev.y, '#ffb46a', 16, 110, 2, .9); if (!session.feedToasted) { session.feedToasted = true; toast('The Phoenix fed the lantern', 2200); } break;
      case 'toast': toast(ev.m); break;
      case 'gem': audio.gem(); toast(`${GEMS[ev.k].name} gem in the hold — tap it, then a station`, 3000); spawnParticles(ev.x, ev.y, GEMS[ev.k].col, 18, 90, 2, 1); break;
      case 'fit':
        audio.fit(ev.tier); spawnParticles(ev.x, ev.y, GEMS[ev.k].col, 24, 120, 2, 1);
        if (ev.combo) audio.combo();
        gemNotice({ k: ev.k, tier: ev.tier, mix: ev.combo }, ev.s);
        break;
      case 'ignite': audio.ignite(); spawnParticles(ev.x, ev.y, '#ff9a3c', 10, 90, 2.2, .6); break;
      case 'slag': audio.ignite(); spawnParticles(ev.x, ev.y, '#ff6a30', 10, 80, 2, .6); break;
      case 'web': audio.web(); spawnParticles(ev.x, ev.y, '#c8f5de', 8, 60, 1.6, .6); break;
      case 'torch': audio.torch(); spawnParticles(ev.x, ev.y, '#ffe08a', 14, 70, 2, .9); break;
      case 'lantern': audio.torch(); toast('Lantern lit — the shadows will go for it', 2200); break;
      case 'flareburst': audio.crack(); break;
      case 'bite': audio.spike(); spawnParticles(ev.x, ev.y, '#b8f0c8', 8, 110, 1.8, .5); break;
      case 'spitfire': audio.spike(); spawnParticles(ev.x, ev.y, '#ffc46a', 12, 100, 2, .6); break;
      case 'dash': audio.dash(); if (ev.x !== undefined) ring(ev.x, ev.y, 10, 60, .35, 'rgba(255,200,120,.8)', 2.5); break;
      case 'freeze': audio.chunk(); spawnParticles(ev.x, ev.y, '#d6eeff', 12, 90, 2, .7); ring(ev.x, ev.y, 8, 40, .35, 'rgba(214,238,255,.9)', 2); break;
      case 'brace': audio.block(); audio.lunge(); ring(ev.x, ev.y, 30, ev.r, .4, 'rgba(168,220,255,.9)', 4); screen.kick = .08; break;
      case 'trail': spawnParticles(ev.x, ev.y, '#ff9a3c', 3, 60, 2.5, .5); break;
      case 'burst': audio.burst(); spawnParticles(ev.x, ev.y, '#ffb060', 22, 170, 2.5, .7); break;
      case 'glob': spawnParticles(ev.x, ev.y, '#8dff6a', 10, 100, 2, .6); break;
      case 'chunk': audio.chunk(); spawnParticles(ev.x, ev.y, '#d6dcea', 8, 110, 1.8, .5); break;
      case 'spike': audio.spike(); spawnParticles(ev.x, ev.y, '#ffffff', 10, 160, 1.6, .4); break;
      case 'mirror': audio.block(); spawnParticles(ev.x, ev.y, '#ffd9a8', 8, 100, 1.8, .5); break;
      case 'ember': spawnParticles(ev.x, ev.y, '#ff9a3c', 1, 40, 2, .5); break;
      case 'grab': audio.grab(); break;
      case 'clank': audio.clank(); spawnParticles(ev.x, ev.y, '#d6dcea', 4, 80, 1.4, .4); break;
      case 'chip': audio.chunk(); spawnParticles(ev.x, ev.y, '#d6eeff', 5, 90, 1.6, .5); break;
      case 'pillarlit': audio.pillar(0); ring(ev.x, ev.y, 20, 210, .7, 'rgba(255,214,140,.9)', 3); spawnParticles(ev.x, ev.y, '#fff3cf', 14, 110, 2, .8); break;
      case 'pillarcold': audio.sink(); ring(ev.x, ev.y, 120, 24, .6, 'rgba(168,220,255,.8)', 3); break;
      case 'siege': audio.wave(); break;
      case 'score': audio.winter('score'); break;
      case 'lampcall': audio.winter('call'); ring(ev.x, ev.y, 24, 110, .5, 'rgba(214,238,255,.8)', 2); break;
      case 'rise': audio.wave(); break;
      case 'lampsoft': audio.winter('soft'); for (let i = 0; i <= 6; i++) spawnParticles(ev.fx + (ev.x - ev.fx) * i / 6, ev.fy + (ev.y - ev.fy) * i / 6, '#fff3cf', 3, 40, 2, .9); ring(ev.x, ev.y, 70, 24, .6, 'rgba(255,214,140,.9)', 3); break;
      case 'rimecall': audio.winter('rime'); ring(ev.x, ev.y, 250, 40, 1.3, 'rgba(214,238,255,.7)', 2); break;
      case 'rime': audio.winter('teeth'); break;
      case 'windcall': audio.winter('wind'); break;
      case 'lamphard': audio.winter('hard'); for (let i = 0; i <= 6; i++) spawnParticles(ev.x + (ev.tx - ev.x) * i / 6, ev.y + (ev.ty - ev.y) * i / 6, '#d6eeff', 3, 40, 2, .9); break;
      case 'lampoff': audio.winter('off'); spawnParticles(ev.x, ev.y, '#d6eeff', 26, 190, 2.2, .9); spawnParticles(ev.x, ev.y, '#fff3cf', 12, 120, 2, .8); break;
      case 'keep': audio.winter('keep'); ring(ev.x, ev.y, 280, 70, .9, 'rgba(214,238,255,.9)', 5); screen.kick = .1; break;
      case 'spring': audio.winter('spring'); spawnParticles(ev.x, ev.y, '#fff3cf', 40, 200, 2.4, 1.6); ring(ev.x, ev.y, 30, 700, 1.6, 'rgba(255,224,170,.8)', 5); break;
      case 'thaw': audio.pillar(ev.great ? 2 : 1); spawnParticles(ev.x, ev.y, '#d6eeff', 30, 170, 2.4, 1.1); spawnParticles(ev.x, ev.y, '#fff3cf', 16, 120, 2, 1); ring(ev.x, ev.y, 20, 250, .6, 'rgba(214,238,255,.9)', 4); screen.kick = .08; break;
      case 'cage': audio.cage(); toast('The cage is open', 2200); spawnParticles(ev.x, ev.y, '#d6dcea', 20, 120, 2, .9); break;
      case 'moss': audio.regen(); audio.firefly(3); toast('Glow moss: +1 light', 1600); spawnParticles(ev.x, ev.y, '#d8ff7a', 14, 70, 2, .9); break;
      case 'beep': audio.beep(); break;
      case 'bloom': audio.boss(); break;
      case 'crack': audio.crack(); spawnParticles(ev.x, ev.y, '#ff9ac0', 24, 150, 2.2, .9); ring(ev.x, ev.y, 20, 120, .5, '#ffd3e4', 3); screen.hitStop = Math.max(screen.hitStop, .14); break;
      case 'expose': audio.crack(); spawnParticles(ev.x, ev.y, '#ff9ac0', 30, 170, 2.5, 1); ring(ev.x, ev.y, 30, 150, .55, '#ffd3e4', 3); screen.hitStop = Math.max(screen.hitStop, .14); break;
      case 'rear': audio.rear(); break;
      case 'scoop': audio.noise(.5, .05, 320); audio.tone(140, .5, 'triangle', .04, 0, 210); spawnParticles(ev.x, ev.y, '#8a6a44', 10, 90, 2.6, .6); break;
      case 'plate': audio.crack(); audio.tone(900, .25, 'square', .04, 0, 300); audio.noise(.5, .07, 1400); spawnParticles(ev.x, ev.y, '#d6c8aa', 26, 190, 3, 1); ring(ev.x, ev.y, 20, 130, .5, '#ffd3e4', 3); screen.hitStop = Math.max(screen.hitStop, .12); break;
      case 'denshut': audio.door(); audio.noise(.25, .09, 140); spawnParticles(ev.x, ev.y, '#8a6a44', 18, 140, 3, .8); break;
      case 'lamp': audio.tone(659.25, .5, 'sine', .05); audio.tone(880, .6, 'sine', .04, .08); spawnParticles(ev.x, ev.y, '#ffd27a', 30, 130, 2.2, 1.3); ring(ev.x, ev.y, 10, 90, .6, 'rgba(255,210,122,.8)', 2.5); break;
      case 'burrow': audio.tone(70, .7, 'sawtooth', .05, 0, 42); audio.noise(.6, .05, 180); spawnParticles(ev.x, ev.y, '#8a6a44', 16, 110, 3, .7); break;
      case 'rumble': audio.tone(55, .6, 'sawtooth', .06, 0, 90); buzz([20, 40, 20, 40, 20]); break;
      case 'erupt': audio.pop(true); audio.noise(.5, .08, 260); spawnParticles(ev.x, ev.y, '#8a6a44', 30, 230, 3.4, .9); ring(ev.x, ev.y, 30, 150, .5, 'rgba(214,186,124,.9)', 4); screen.hitStop = Math.max(screen.hitStop, .08); break;
      case 'blink': audio.dive(); ring(ev.x, ev.y, 110, 20, .45, 'rgba(196,150,255,.8)', 3); spawnParticles(ev.x, ev.y, '#c496ff', 14, 90, 2, .6); break;
      case 'rising': audio.boss(); toast('Something stirs at the nest. Fly in when you are ready.', 3600); break;
      case 'gate': audio.maw(); toast('The roots close. Face the guardian.', 3000); ring(ev.x, ev.y, 520, 560, .8, 'rgba(196,150,255,.7)', 6); break;
      case 'bossheart': audio.nest(); MUSIC.stinger('victory'); titles.phase = { t: performance.now(), variant: seaDef((session.state || session.remote).sea).guardian, p: 'heart' }; screen.hitStop = Math.max(screen.hitStop, .25); ring(ev.x, ev.y, 40, 520, 1.4, 'rgba(255,224,170,.9)', 4); break;
      case 'bossmaw': audio.maw(); break;
      case 'freed': audio.freed(); spawnParticles(ev.x, ev.y, '#ffe9a8', 40, 220, 2.4, 1.2); ring(ev.x, ev.y, 20, 340, .8, 'rgba(255,224,170,.9)', 4); screen.hitStop = Math.max(screen.hitStop, .12); break;
      case 'sink': audio.sink(); spawnParticles(ev.x, ev.y, '#2a1446', 3, 40, 2.2, .35); break;
      case 'fizz': spawnParticles(ev.x, ev.y, '#ffe9a8', 6, 70, 1.4, .4); break;
      case 'breath': audio.pall(true); break;
      case 'pall': audio.pall(false); ring(ev.x, ev.y, 340, 40, .7, 'rgba(120,60,200,.8)', 5); break;
      case 'lighthouse': audio.lighthouse(); spawnParticles(ev.x, ev.y, '#ffe9a8', 36, 200, 2.4, 1.2); ring(ev.x, ev.y, 20, 340, .8, 'rgba(255,224,170,.9)', 4); break;
      case 'lighthouses': audio.lighthouse(); break;
      case 'gather': audio.gather(); break;
      case 'thief': audio.thief(); spawnParticles(ev.x, ev.y, '#c496ff', 10, 90, 2, .6); break;
      case 'fed': audio.fed(); ring(ev.x, ev.y, 130, 30, .5, 'rgba(216,255,122,.9)', 3); spawnParticles(ev.x, ev.y, '#d8ff7a', 12, 60, 2, .7); break;
      case 'cower': audio.cower(); ring(ev.x, ev.y, 190, 80, .7, 'rgba(120,60,200,.8)', 4); break;
      case 'swell': audio.trumpet(ev.job, false); break;
      case 'sing': audio.trumpet(ev.job, true); ring(ev.x, ev.y, 20, 160, .6, 'rgba(230,200,255,.7)', 3); break;
      case 'seed': ring(ev.x, ev.y, 40, 8, .35, 'rgba(255,190,120,.8)', 2); break;
      case 'lit': audio.stump(ev.job); ring(ev.x, ev.y, 10, 120, .6, 'rgba(255,224,150,.9)', 3); spawnParticles(ev.x, ev.y, '#ffe9a8', 18, 120, 2, .8); break;
      case 'gasp': audio.gasp(); break;
      case 'cry': audio.cry(); screen.kick = .06; break;
      case 'thrown': ring(ev.x, ev.y, 170, 50, .35, 'rgba(201,255,250,.9)', 4); spawnParticles(ev.x, ev.y, '#c9fffa', 18, 170, 2, .6); break;
      case 'dim': audio.trumpet(ev.job, false); ring(ev.x, ev.y, 90, 12, .5, 'rgba(150,140,170,.7)', 2); break;
      case 'hush': ring(ev.x, ev.y, 140, 40, .45, 'rgba(196,150,255,.7)', 3); break;
      case 'brood': audio.dive(); ring(ev.x, ev.y, 30, 150, .5, 'rgba(196,150,255,.8)', 3); break;
      case 'motherfall': audio.wail(); screen.hitStop = Math.max(screen.hitStop, .2); screen.kick = .12; spawnParticles(ev.x, ev.y, '#ff96c8', 50, 240, 3, 1.6); [300, 520, 720].forEach((far, k) => ring(ev.x, ev.y, 40, far, 1 + k * .6, 'rgba(255,200,230,.85)', 4)); break;
      case 'wake': audio.rear(); break;
      case 'doorshut': audio.door(); doorShut(ev); break;
      case 'lockshut': audio.door(); stopGuide(); toast('The way back is shut', 2400); break;
      case 'rattle': audio.cage(); if (ev.open) ring(ev.x, ev.y, 30, 150, .55, '#ffd3e4', 3); else spawnParticles(ev.x, ev.y, '#d6dcea', 8, 90, 1.6, .5); break;
      case 'gape': audio.crack(); ring(ev.x, ev.y, 110, 30, .5, '#ffd3e4', 3); break;
      case 'doorlatch': audio.checkpoint(); stopGuide(); toast('Through! That door stays open now', 2600); break;
      case 'eat': audio.eat(); spawnParticles(ev.x, ev.y, '#8dff6a', 20, 90, 2.5, .9); break;
      case 'wallhit': audio.hurt(); audio.clank(); spawnParticles(ev.x, ev.y, '#8a7fcf', 14, 120, 2, .6); screen.hitStop = Math.max(screen.hitStop, .06); screen.kick = .1; if (!session.wallToastShown) { session.wallToastShown = true; toast('Hitting rock that hard costs a light — ease off near walls', 3000); } break;
      case 'unfit': audio.fit(1); break;
      case 'drop': audio.pop(false); toast(`${GEMS[ev.k] ? GEMS[ev.k].name : ''} gem jettisoned`, 2000); break;
    }
  });
}
