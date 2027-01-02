/* A sixtieth of a second. Only the device that runs the sea calls this. */
import { adiff, dist, norm } from '../../engine/math.js';
import { ETYPES } from '../content/shadows.js';
import { gTier, shieldOf } from '../content/gems.js';
import { FIREFLY, SHIELD_R, STATION } from '../content/tuning.js';
import { SHIELDS } from './gems.js';
import { lighthousesBurn } from './lighthouses.js';
import { freedLightsBurn } from './night-dark.js';
import { thawPillars } from './pillars.js';
import { magpiesCarry, moveShadows, sendShadows } from './shadows.js';
import { lampsRelight, platesRide } from './shell-king.js';
import { crewWork, goDark, holdInRing, moveShip } from './ship.js';
import { bramblePatrols, driftHazards, flyBlobs, flyBullets, flytrapHunts } from './shots.js';
import { shieldArc } from './stations.js';
import { workLocks } from './climb.js';
import { runCues } from './story.js';
import { winterKeeps } from './winter-mother.js';
import { gatherFireflies, gatherGems, lightCrystals, openNest, wakeGrowths, workDoors } from './world.js';

export function step(st, inputs, dt) {
  if (st.scene.length) return null;   // someone is talking: the sea holds still
  st.time += dt;
  st.introT = Math.max(0, st.introT - dt);
  st.shake = Math.max(0, st.shake - dt * 2.5);
  st.hurtT = Math.max(0, st.hurtT - dt);
  runCues(st, dt);
  lampsRelight(st, dt);   // a fallen guardian's lamps come on again, even if the ship was already home on the nest
  if (st.phase === 'complete' || st.phase === 'theft' || st.phase === 'victory') { st.completeT -= dt; if (st.enemies.some(e => e.hp <= 0)) st.enemies = st.enemies.filter(e => e.hp > 0);   // what fell with the guardian does not stand through the ending
    if (st.phase === 'theft' && st.completeT < 12 && !st.said.theftblow) { st.said.theftblow = 1; st.ship.light = 1; st.shake = 1; st.events.push({ e: 'theftblow' }); } return st.completeT <= 0 ? 'next' : null; }
  if (st.phase !== 'play') return null;
  const { ship, lv } = st;
  ship.inv = Math.max(0, ship.inv - dt);

  moveShip(st, dt, crewWork(st, inputs, dt));
  flyBullets(st, dt);

  // what everything after this needs to know about the ship, gathered once
  const openSide = norm(ship.shieldA + Math.PI);   // the side the shield is not covering
  const shielded = (x, y, extra) => {
    const d = dist(x, y, ship.x, ship.y);
    return d < SHIELD_R + extra && d > SHIELD_R - 22 && Math.abs(adiff(Math.atan2(y - ship.y, x - ship.x), ship.shieldA)) < shieldArc(st) / 2;
  };
  const hunters = st.enemies.filter(e => e.type === 'hunter');
  const followers = st.ff.filter(f => f.status === FIREFLY.ABOARD);
  const sg = st.gems[STATION.SHIELD], shieldGem = sg ? sg.k : '', shieldTier = gTier(sg), arc = shieldArc(st);
  ship.mass = Math.max(0, ship.mass - dt * .03);
  const shipSpeed = Math.hypot(ship.vx, ship.vy);
  // what the flytrap can swallow
  const eatable = e => shieldOf(shieldGem).traps && e.mode !== 'hide' && e.hp > 0 && e.swallowed <= 0 && shieldTier >= ETYPES[e.type].eatenAt;
  const near = { dt, ship, lv, openSide, shielded, hunters, followers, shieldGem, shieldTier, arc, shipSpeed, eatable };

  driftHazards(st, near);
  freedLightsBurn(st, near);
  lighthousesBurn(st, near);
  const S = SHIELDS[shieldGem]; if (S && S.works) S.works(st, near);
  bramblePatrols(st, near);
  flytrapHunts(st, near);
  moveShadows(st, near);
  platesRide(st);
  magpiesCarry(st, near);
  flyBlobs(st, near);
  goDark(st, near);
  thawPillars(st, near);
  winterKeeps(st, near);
  const got = gatherFireflies(st, near);
  gatherGems(st, near);
  holdInRing(st, near);
  lightCrystals(st, near);
  workDoors(st, near);
  workLocks(st, near);
  wakeGrowths(st, near);
  sendShadows(st, got, near);
  openNest(st, got, near);
  return null;
}
