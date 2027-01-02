/* Every gem, and what it does at each station. A new gem is an entry here. If it does something no other does, that goes in ship/rules/gems.js, and its look in ship/graphics/ship.js.
   A pair of numbers is [without, more for each tier].

   helm     resp    how quickly the ship takes up the heading under the finger       top     top speed, as a share of SHIP_MAX
            drag    how fast it coasts to a stop when the finger lifts               cur     how much currents move it
            action  what a tap asks for here (ship/content/actions.js), and `every`, the seconds between two of them at tier 0, I, II, III
            dash    what a dash does to shadows: power, reach, and whether it feeds the lantern
   light    every   seconds between shots        speed, life, dmg, wobble   of a shot        room   how near a miss still counts
            pellets how many at once, and how far apart                     lights it sets things alight, and beacons quickly        lamp   how much dark it pushes back
   says     in every one of them: what it does there, for the player. One short line, no numbers
   shield   traps   it swallows what it can      rams   it hurts what it is flown into       prowls a trap on a stalk goes round it      skin, hot   how it looks */
import { BULLET_LIFE, BULLET_SPEED, FIRE_INTERVAL } from './tuning.js';

const PLAIN = {
  helm:  { resp: [3.2, 0], top: [1, 0], drag: 1.8, cur: 1 },
  light: { every: FIRE_INTERVAL, speed: BULLET_SPEED, life: [BULLET_LIFE, 0], room: 5, lamp: 40 },
  shield: {},
};

// three gems of the Hollow: river Stone, hearth Ember, and the Flytrap. (Keys are older than the names: metal is Stone, mire is the Flytrap)
export const GEMS = {
  metal: { name: 'Stone', col: '#c9c2b2', rgb: '201,194,178', letter: 'M',
    helm: { says: 'Slow to turn, fast once it rolls. Drops sharp flint behind', resp: [1.4, .2], top: [1.15, .07], drag: .5, cur: 1 },
    light: { says: 'A burst of shots at once, with a short reach', every: .24, speed: 430, life: [.28, .05], wobble: .04, pellets: [3, 1], apart: .17 },
    shield: { says: 'Bounces shots away, and hurts whatever you ram', rams: true, skin: 'metal' } },
  ember: { name: 'Ember', col: '#ff9a3c', rgb: '255,154,60', letter: 'E',
    helm: { says: 'Quick, and it dashes: tap Dash, or a second finger', resp: [5, .6], top: [1.02, .03], drag: 2.6, cur: 1, action: 'dash', every: [3.2, 3.2, 1.8, .5] },   // three Embers is meant to feel like you can dash whenever you like
    light: { says: 'Shots burst where they hit, and light beacons quickly', every: .44, speed: 390, life: [1, 0], dmg: 2, room: 16, lights: true, lamp: 90 },
    shield: { says: 'Sends shots back at a shadow, and burns what touches it', skin: 'ember' } },
  mire: { name: 'Flytrap', col: '#8dff6a', rgb: '141,255,106', letter: 'A',
    helm: { says: 'Turns and stops at once, shrugs off currents. Leaves sticky dew', resp: [7, 1], top: [.86, .04], drag: 7, cur: .45 },
    light: { says: 'Shots slow a shadow and everything near it', every: .17, speed: 390, life: [.9, 0] },
    shield: { says: 'A trap that swallows shadows. More gems: bigger ones', traps: true, skin: 'mire' } },
  ice: { name: 'Ice', col: '#a8dcff', rgb: '168,220,255', letter: 'I',
    helm: { says: 'It glides: slow to turn, and slow to stop', resp: [2.2, .2], top: [1.1, .05], drag: .6, cur: .8 },
    light: { says: 'Slows what it hits. The third hit freezes it', every: .34, speed: 470, life: [.9, .1], dmg: .8, room: 8, lamp: 60 },
    shield: { says: 'Slows shadows that touch it', skin: 'ice' } },
};
export const GEM_KINDS = ['metal', 'ember', 'mire'];   // what a sea has when it does not say
export const GEM_CH = Object.fromEntries(Object.entries(GEMS).map(([k, g]) => [g.letter, k]));

// two kinds in one station make a combo; a third gem of either kind raises it to II. A combo belongs to one station
export const COMBOS = {
  barnacle: { name: 'Bramble',  pair: 'metal+mire',  at: 'shield', col: '#b8f0c8', rgb: '184,240,200',
    shield: { says: 'A thorned trap prowls this side and bites what comes near', prowls: true } },
  gut:      { name: 'Pitcher',  pair: 'ember+mire',  at: 'shield', col: '#ffc46a', rgb: '255,196,106',
    shield: { says: 'Swallows shadows, and spits each out as a homing fireball', traps: true, skin: 'mire', hot: true } },
  forge:    { name: 'Kiln',     pair: 'ember+metal', at: 'shield', col: '#ffb08a', rgb: '255,176,138',
    shield: { says: 'What you ram bursts into flame, and shots melt to hot slag', rams: true, skin: 'metal', hot: true } },
  phoenix:  { name: 'Phoenix',  pair: 'ember+mire',  at: 'helm',   col: '#ffb46a', rgb: '255,180,106',
    helm: { says: 'The dash is a fireball, and what it burns feeds the lantern', resp: [6, .8], top: [.95, .04], drag: 4, cur: .6, action: 'blaze', every: [2.2, 2.2, 1.1, 1.1], dash: { power: 1.7, reach: 26, feeds: true } } },
  caltrops: { name: 'Burr',     pair: 'metal+mire',  at: 'helm',   col: '#9fe0b0', rgb: '159,224,176',
    helm: { says: 'Drops burrs that stick to shadows and wear them down', resp: [2.6, .3], top: [1.05, .05], drag: 1.4, cur: .7 } },
  comet:    { name: 'Comet',    pair: 'ember+metal', at: 'helm',   col: '#ffd0a0', rgb: '255,208,160',
    helm: { says: 'The dash leaves a line of burning stones', resp: [3.2, .3], top: [1.12, .06], drag: 1, cur: 1, action: 'dash', every: [3, 3, 1.6, 1.6] } },
  net:      { name: 'Web',      pair: 'metal+mire',  at: 'light',  col: '#a8f0d0', rgb: '168,240,208',
    light: { says: 'Webs hold shadows fast, where hits count nearly double', every: .22, speed: 380, life: [.85, 0], dmg: .8, wobble: .06, room: 10 } },
  flare:    { name: 'Lure',     pair: 'ember+mire',  at: 'light',  col: '#ffe08a', rgb: '255,224,138',
    light: { says: 'A lantern that draws shadows to it, then bursts', every: .75, speed: 260, life: [1.5, 0], room: 14, lights: true, lamp: 120 } },
  flak:     { name: 'Shale',    pair: 'ember+metal', at: 'light',  col: '#ffc8a0', rgb: '255,200,160',
    light: { says: 'Bolts that shatter into hot shards', every: .5, speed: 390, life: [1, 0], dmg: 1.5, room: 14, lights: true, lamp: 90 } },
};
Object.keys(COMBOS).forEach(k => { GEMS[k] = { ...COMBOS[k], combo: true }; });

export const stationKind = s => s === 0 ? 'helm' : s === 3 ? 'shield' : 'light';
export function comboFor(s, a, b) { const pair = [a, b].sort().join('+'), at = stationKind(s); return Object.keys(COMBOS).find(k => COMBOS[k].pair === pair && COMBOS[k].at === at); }
export const gTier = g => g ? (g.mix ? g.tier - 1 : g.tier) : 0;   // effective strength: pure I–III, combo I–II

// what the gem called k does at the helm, in a light or in the shield; '' for none there. A shard and other loose things are as plain as no gem
const what = at => k => { const g = GEMS[k]; return g && g[at] ? { ...PLAIN[at], ...g[at] } : PLAIN[at]; };
const ready = at => { const f = what(at), known = new Map(); return k => { if (!known.has(k)) known.set(k, f(k)); return known.get(k); }; };   // asked many times a step
export const helmOf = ready('helm'), lightOf = ready('light'), shieldOf = ready('shield');
export const upTo = ([base, more], tier) => base + more * tier;
export function helmProfile(g) { const { resp, top, drag, cur } = helmOf(g ? g.k : ''), T = gTier(g); return { resp: upTo(resp, T), top: upTo(top, T), drag, cur }; }
