/* This game's sounds, played on the engine's sound card. */
import { $ } from '../../engine/dom.js';
import { makeMusic } from '../../engine/music.js';
import { soundCard } from '../../engine/sound.js';
import { voice } from '../../engine/voice.js';
import { CAST } from '../content/cast.js';
import { TUNES } from '../content/tunes.js';

export const MUSIC = makeMusic(TUNES);
export const audio = {
  ...soundCard,
  started(again) { MUSIC.init(this.ctx, again); MUSIC.setMute(this.muted); }, inCall: () => voice.on,
  init() { try { this.muted = localStorage.getItem('ls-muted') === '1'; MUSIC.setEnabled(localStorage.getItem('ls-music') !== '0'); } catch (e) {} this.updateBtn(); },
  toggle() { this.muted = !this.muted; try { localStorage.setItem('ls-muted', this.muted ? '1' : '0'); } catch (e) {} this.updateBtn(); MUSIC.setMute(this.muted); if (!this.muted) { this.ensure(); this.tone(660, .15, 'sine', .05); } },
  toggleMusic() { MUSIC.setEnabled(!MUSIC.enabled); try { localStorage.setItem('ls-music', MUSIC.enabled ? '1' : '0'); } catch (e) {} this.updateBtn(); if (MUSIC.enabled) this.ensure(); },
  updateBtn() { $('btn-sound').textContent = this.muted ? '🔇' : '🔊'; $('btn-music').textContent = MUSIC.enabled ? 'Music: on' : 'Music: off'; },
  lastShot: 0,
  shoot() { const n = performance.now(); if (n - this.lastShot < 70) return; this.lastShot = n; this.tone(880, .07, 'triangle', .018, 0, 440); },
  pop(big) { this.noise(big ? .4 : .2, big ? .07 : .04, big ? 400 : 1200); this.tone(big ? 110 : 330, big ? .4 : .18, 'triangle', .04, 0, big ? 50 : 160); },
  block() { this.tone(1200, .12, 'sine', .04, 0, 1600); },
  hurt() { this.tone(120, .35, 'sawtooth', .05, 0, 60); this.noise(.3, .05, 300); },
  firefly(n) { const sc = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5]; const f = sc[(n - 1) % sc.length]; this.tone(f, .45, 'sine', .06); this.tone(f * 2, .25, 'triangle', .015); },
  checkpoint() { [659.25, 880, 1318.5].forEach((f, i) => this.tone(f, .5, 'sine', .05, i * .09)); },
  beacon() { [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, .6, 'sine', .05, i * .08)); },
  door() { this.tone(110, 1.1, 'sine', .06, 0, 220); this.noise(.6, .04, 500); },
  nest() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, .7, 'sine', .05, i * .12)); },
  talk(who) { const f = (CAST[who] || {}).tone || 392; for (let i = 0; i < 3; i++) this.tone(f * (1 + i * .06), .07, who === 'dark' ? 'sawtooth' : 'triangle', .025, i * .09); },
  dark() { [330, 262, 196].forEach((f, i) => this.tone(f, .6, 'sine', .06, i * .2)); },
  complete() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, .8, 'sine', .055, i * .11)); },
  wave() { this.tone(196, .5, 'sine', .04, 0, 150); },
  boss() { this.tone(80, 1.2, 'sawtooth', .05, 0, 40); this.noise(.8, .05, 150); },
  spit() { this.tone(240, .15, 'square', .015, 0, 120); },
  dive() { this.tone(900, .25, 'sine', .03, 0, 300); },
  lunge() { this.noise(.25, .06, 250); this.tone(70, .3, 'sawtooth', .04); },
  steal() { [880, 740, 620].forEach((f, i) => this.tone(f, .18, 'square', .025, i * .08)); },
  bump() { this.noise(.12, .03, 200); },
  regen() { this.tone(1046.5, .25, 'sine', .025); },
  gem() { [784, 1046.5, 1568].forEach((f, i) => this.tone(f, .35, 'triangle', .04, i * .07)); },
  fit(tier) { [523.25, 659.25, 783.99].slice(0, 1 + tier).forEach((f, i) => this.tone(f, .5, 'sine', .05, i * .1)); this.noise(.2, .03, 2000); },
  dash() { this.noise(.35, .07, 700); this.tone(200, .3, 'sawtooth', .03, 0, 600); },
  burst() { this.noise(.3, .07, 500); this.tone(160, .3, 'triangle', .05, 0, 60); },
  chunk() { this.tone(1800, .06, 'square', .02, 0, 900); this.noise(.08, .03, 3000); },
  spike() { this.tone(2200, .08, 'square', .025, 0, 400); this.noise(.12, .04, 2500); },
  grab() { this.tone(300, .25, 'sine', .04, 0, 120); },
  eat() { this.tone(140, .35, 'sine', .06, 0, 70); this.noise(.25, .03, 400); this.tone(880, .15, 'sine', .02, .2); },
  clank() { this.tone(2600, .05, 'square', .02, 0, 1200); },
  combo() { [0, .09, .18].forEach((w, i) => this.tone(520 + i * 160, .25, 'triangle', .045, w)); this.tone(1040, .5, 'sine', .03, .3); },
  ignite() { this.noise(.3, .05, 1600); this.tone(180, .25, 'sawtooth', .03, 0, 60); },
  web() { this.tone(900, .08, 'sine', .025, 0, 1500); },
  torch() { this.tone(660, .3, 'triangle', .035, 0, 990); this.noise(.2, .02, 3000); },
  cage() { this.noise(.4, .06, 2200); this.tone(330, .4, 'triangle', .04, 0, 110); },
  beep() { [0, .4, .8, 1.2, 1.6, 2, 2.3, 2.6, 2.8, 3].forEach(w => this.tone(1400, .08, 'square', .03, w)); },
  crack() { this.noise(.35, .08, 900); this.tone(220, .4, 'sawtooth', .05, 0, 80); },
  rear() { this.tone(90, .5, 'sawtooth', .04, 0, 160); },
  trumpet(job, sings) { const f = { pull: 98, seed: 146.83, spit: 196 }[job] || 98; if (sings) this.tone(f, 1.1, 'sawtooth', .035, 0, f * 1.02); else this.tone(f * .75, 1, 'sine', .04, 0, f); },   // each of the Siren Mother's trumpets has its own note: it slides up to it, then holds it
  maw() { this.tone(60, 1.2, 'sine', .07, 0, 140); this.noise(.8, .03, 200); },
  stump(job) { const f = { pull: 98, seed: 146.83, spit: 196 }[job] || 98; this.tone(f * 4, .5, 'sine', .05); this.tone(f * 6, .4, 'triangle', .02, .05); },   // a stump lit: the note its trumpet had, high and clear
  gasp() { this.noise(1.1, .05, 400); this.tone(70, 1.1, 'sine', .05, 0, 180); },   // the Siren Mother draws breath
  cry() { [98, 146.83, 196].forEach(f => this.tone(f * 4, 1.1, 'sawtooth', .03, 0, f * 6)); this.noise(.9, .05, 1800); },   // a ring of her scream leaves her: her three notes at once, high and rising
  wail() { [196, 146.83, 98].forEach((f, i) => this.tone(f * 2, 1.6, 'sawtooth', .035, i * .5, f * .5)); this.noise(2.2, .04, 240); },   // and goes under: her three notes, one after another, each sliding down
  freed() { this.noise(.4, .06, 2200); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, .7, 'sine', .05, i * .09)); },   // a cage gives, and the light in it rises
  sink() { this.tone(70, .12, 'sine', .035, 0, 45); },                                  // a shot gone into the cloak: nothing rings
  pillar(how) { if (!how) { this.noise(.25, .05, 2600); this.tone(392, .6, 'sine', .05, 0, 523.25); } else { this.noise(.5, .06, 1800); [392, 523.25, 659.25, 783.99].slice(0, 2 + how).forEach((f, i) => this.tone(f, .7, 'sine', .05, i * .1)); } },   // the ice gives and starts to run; or it is gone, and what it held is out
  winter(how) {   // the Winter Mother: she scores the ice; a lamp rings; a lamp goes soft; a lamp breaks; she freezes herself in; the rime, the wind, a lamp gone hard again; and the spring
    if (how === 'score') { this.noise(.45, .04, 4200); this.tone(1568, .3, 'sine', .025, 0, 1046.5); }
    else if (how === 'call') { this.tone(1318.5, .5, 'sine', .04); this.tone(1975.5, .4, 'sine', .02, .05); }
    else if (how === 'soft') { this.noise(.3, .03, 2200); [523.25, 659.25].forEach((f, i) => this.tone(f, .6, 'sine', .05, i * .1)); }
    else if (how === 'off') { this.noise(.3, .07, 3200); this.tone(880, .35, 'triangle', .04, 0, 220); }
    else if (how === 'keep') { this.noise(1.2, .05, 900); this.tone(110, 1.4, 'sine', .05, 0, 55); }
    else if (how === 'rime') { [2093, 2349.3, 2637].forEach((f, i) => this.tone(f, .25, 'sine', .03, i * .12)); this.noise(1.2, .02, 5200); }   // the cold comes back: teeth of ice stand up
    else if (how === 'teeth') { this.noise(.35, .05, 3800); this.tone(1760, .3, 'triangle', .03, 0, 880); }   // and fly in
    else if (how === 'wind') { this.noise(2.6, .05, 500); this.tone(146.8, 2.4, 'sine', .03, 0, 110); }   // the Door's wind gets up
    else if (how === 'hard') { this.noise(.3, .04, 3000); this.tone(659.25, .5, 'sine', .04, 0, 392); }   // a soft lamp goes hard again
    else { this.noise(1.6, .03, 1200); [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, .9, 'sine', .05, i * .14)); }
  },
  pall(breath) { if (breath) this.noise(1.1, .04, 300); else { this.tone(196, 1.2, 'sawtooth', .04, 0, 49); this.noise(.6, .05, 180); } },   // it draws breath; it puts a light out
  lighthouse() { this.noise(.25, .04, 1800); [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, .9, 'sine', .05, i * .11)); this.tone(196, 1.4, 'triangle', .03); },   // a lamp catches, over a low note that stays
  gather() { this.tone(330, 1, 'triangle', .03, 0, 990); },                            // the Big Dark gathers its spit: a thin note that climbs for as long as it gathers
  thief() { [740, 988].forEach((f, i) => this.tone(f, .12, 'square', .02, i * .07)); },   // it lets a thief out of its cloak
  fed() { this.tone(160, .5, 'sine', .06, 0, 70); this.tone(1046.5, .3, 'sine', .03, 0, 260); },   // a firefly is brought home to it: a high light going down into something low
  cower() { this.tone(150, 1, 'sawtooth', .04, 0, 55); },                              // a light has done all it can: it draws its cloak about it
  sac(job) { const f = { spit: 233.08, wisps: 349.23, hunters: 174.61 }[job] || 233.08; this.tone(f * .5, 1, 'triangle', .04, 0, f); },   // each of the Hollow Mother's sacs swells on a note of its own
  lastWarm: 0,
  warm() { const n = performance.now(); if (n - this.lastWarm < 110) return; this.lastWarm = n; this.tone(1318.5, .07, 'sine', .014, 0, 1568); },   // a shot that warms her
  bask() { [392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, .9, 'sine', .04, i * .07)); },                                  // she opens her wings
  hatch() { this.tone(520, .16, 'triangle', .03, 0, 260); },
  wakes() { [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 1.1, 'sine', .05, i * .13)); },                // and she wakes
};
