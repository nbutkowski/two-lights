/* Is every sea whole? Part of `npm run lint`: a name that leads nowhere, a line nobody wrote, a firefly nobody can reach. */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ACTIONS } from '../ship/content/actions.js';
import { CAST } from '../ship/content/cast.js';
import { CAVES } from '../ship/content/caves.js';
import { locksOf } from '../ship/content/climb.js';
import { POOLS } from '../ship/content/pools.js';
import { GEMS, GEM_CH, GEM_KINDS, comboFor, stationKind } from '../ship/content/gems.js';
import { JOURNEY, layOut } from '../ship/content/journey.js';
import { RELEASES } from '../ship/content/releases.js';
import { SCENES, SCRIPT } from '../ship/content/script.js';
import { BOSS_DEF, STATIC_CH, WAVES } from '../ship/content/shadows.js';
import { LIGHTHOUSE_CH, LIMB_CH, STATIONS } from '../ship/content/tuning.js';

const LEGEND = new Set(['#.SNfgcLBuvtxyzUVTXYZojOJ<>^_FhdP', LIMB_CH, LIGHTHOUSE_CH, ...Object.keys(GEM_CH), ...Object.keys(STATIC_CH), ...Object.keys(WAVES)].join('')), MODES = ['phrygian', 'phrygDom', 'aeolian', 'dorian', 'harmMinor'];
const PAINTS = ['sky', 'bark', 'lit', 'rim', 'moss', 'haze', 'canopy', 'fg', 'shaft', 'mote', 'dark', 'water'], MOMENTS = ['start', 'guardian', 'won', 'flee', 'heart', 'theft', 'victory'];
const DOORS = 'uvtxyzoj', THINGS = { f: 'firefly', g: 'heart firefly', F: 'caged firefly', P: 'pillar', N: 'nest', B: 'guardian', c: 'crystal' };

// what the ship can get to from the start, with the doors of these letters shut and every other one open
function reached(map, shut = '') {
  const row = map.findIndex(r => r.includes('S')), seen = new Set(), todo = [[map[row].indexOf('S'), row]];
  while (todo.length) { const [c, r] = todo.pop(), at = `${c},${r}`; if (seen.has(at) || !map[r] || !map[r][c] || map[r][c] === '#' || shut.includes(map[r][c])) continue; seen.add(at); todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return seen;
}

// the doors nothing can open: every door starts shut, and one opens when all its beacons have been reached. Those left over are locked behind themselves
function lockedForGood(map, locks) {
  let shut = [...DOORS].filter(d => !locks.includes(d) && map.join('').includes(d.toUpperCase())).join('').toUpperCase();
  for (;;) {
    const seen = reached(map, shut), lit = [...shut].filter(D => map.every((line, r) => [...line].every((ch, c) => ch !== D.toLowerCase() || seen.has(`${c},${r}`))));
    if (!lit.length) return shut; shut = [...shut].filter(D => !lit.includes(D)).join('');
  }
}

// the fireflies a lock waits for that it keeps the ship from: a lock opens when every firefly below it is aboard, so each has to be within reach while that lock and those above it are shut
function lockedBelow(map, locks) {
  const wrong = [], rowOf = L => map.findIndex(r => r.includes(L.toUpperCase()));
  for (const L of locks) {
    const seen = reached(map, [...locks].filter(o => rowOf(o) <= rowOf(L)).join('').toUpperCase());
    map.forEach((line, r) => [...line].forEach((ch, c) => { if (r > rowOf(L) && 'fgF'.includes(ch) && !seen.has(`${c},${r}`)) wrong.push(`lock '${L.toUpperCase()}' can never open: the firefly at ${c},${r} is below it and out of reach while it is shut`); }));
  }
  return wrong;
}

// locks: the letters of the doors that are the locks of a climb. They have no beacons
export function wrongWithMap(map, locks = '') {
  const wrong = [], all = map.join(''), count = ch => all.split(ch).length - 1;
  for (const ch of new Set(all)) if (!LEGEND.has(ch)) wrong.push(`'${ch}' on the map means nothing`);
  if (new Set(map.map(r => r.length)).size > 1) wrong.push('the rows of the map differ in length');
  if (count('S') !== 1) return [...wrong, `the map has ${count('S')} starts`];
  if (!count('N')) wrong.push('the map has no nest');
  if (!count('B')) wrong.push('the map has no place for the guardian');
  if (!count('f') && !count('g') && !count('F') && !count('P')) wrong.push('there are no fireflies to gather');
  for (const d of DOORS) if (locks.includes(d) ? count(d) || !count(d.toUpperCase()) : !count(d) !== !count(d.toUpperCase())) wrong.push(locks.includes(d) ? `lock '${d.toUpperCase()}' needs a door and no beacon` : `beacon '${d}' and door '${d.toUpperCase()}' need each other`);
  wrong.push(...lockedBelow(map, locks));
  for (const D of lockedForGood(map, locks)) wrong.push(`door '${D}' can never be opened: one of its beacons is behind a door that is still shut`);
  const seen = reached(map);
  map.forEach((line, r) => [...line].forEach((ch, c) => { if (THINGS[ch] && !seen.has(`${c},${r}`)) wrong.push(`no way to the ${THINGS[ch]} at ${c},${r}`); }));
  return wrong;
}

// `sea` is what a folder in ship/content/seas exports
export function wrongWithSea(sea, script = SCRIPT, scenes = SCENES) {
  const wrong = [], need = (ok, text) => { if (!ok) wrong.push(text); };
  need(/^[a-z]+(-[a-z]+)*$/.test(sea.id), `its id is '${sea.id}', not small-words-and-dashes`);
  for (const k of ['name', 'act', 'hint']) need(sea[k], `it has no ${k}`);
  const { stations = [0, 1, 2, 3], gemKinds = GEM_KINDS, actions = {} } = sea;
  need(stations.length > 1 && new Set(stations).size === stations.length && stations.every(s => STATIONS[s]), 'it needs two or more stations, each one the ship has');
  for (const k of gemKinds) need(Object.hasOwn(GEMS, k) && !GEMS[k].combo, `no gem is called '${k}'`);
  for (const [at, id] of Object.entries(actions)) { need(stations.some(s => stationKind(s) === at), `it gives an action to '${at}', which it does not have`); need(Object.hasOwn(ACTIONS, id) && ACTIONS[id].every, `no action a sea can give is called '${id}'`); }
  (sea.kit || []).forEach((kinds, s) => { const two = [...new Set(kinds)]; need(kinds.length <= 3 && two.length <= 2 && two.every(k => Object.hasOwn(GEMS, k)) && (two.length < 2 || comboFor(s, ...two)), `its kit has gems that do not fit together at station ${s}: ${kinds.join(', ')}`); });
  need(Object.hasOwn(BOSS_DEF, sea.guardian), `no guardian is called '${sea.guardian}'`);
  for (const p of PAINTS) need(sea.palette[p], `its palette has no ${p}`);
  need(MODES.includes(sea.tune.mode), `no tune is in '${sea.tune.mode}'`); for (const k of ['root', 'bpm', 'prog', 'riff', 'A', 'B']) need(sea.tune[k], `its tune has no ${k}`);

  const { before, after, first, all, ...cues } = sea.story, said = id => need(Object.hasOwn(script, id), `no one wrote the line '${id}'`);
  said(first); said(all);
  for (const [when, list] of Object.entries(cues)) { need(MOMENTS.includes(when), `nothing happens at '${when}'`); for (const [, ids] of list) [ids].flat().forEach(said); }
  for (const id of [before, after]) need(!id || Object.hasOwn(scenes, id), `there is no scene '${id}'`);
  for (const [id, [who]] of Object.entries(sea.lines)) need(Object.hasOwn(CAST, who), `'${id}' is said by '${who}', who is not in the cast`);

  const lost = (sea.map.caves || []).filter(c => !Object.hasOwn(CAVES, c.cave)).map(c => c.cave); lost.forEach(c => wrong.push(`there is no cave '${c}'`));
  for (const p of sea.map.pools || []) need(Object.hasOwn(POOLS, p.pool), `there is no pool '${p.pool}'`);
  if (!wrong.some(w => /^there is no (cave|pool)/.test(w))) wrong.push(...wrongWithMap(layOut(sea.map), locksOf(sea.map)));
  return wrong;
}

// two seas that use one name for different things would quietly take each other's
export function sharedNames(seas) {
  const wrong = [], seen = new Map();
  for (const sea of seas) for (const name of [`sea ${sea.id}`, ...Object.keys(sea.lines).map(k => `line ${k}`), ...Object.keys(sea.scenes).map(k => `scene ${k}`)]) { if (seen.has(name)) wrong.push(`${sea.id} and ${seen.get(name)} both have the ${name}`); seen.set(name, sea.id); }
  return wrong;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const folders = await Promise.all(JOURNEY.map(async ({ id }) => (await import(`../ship/content/seas/${id}/sea.js`)).default));
  const wrong = [...folders.flatMap(sea => wrongWithSea(sea).map(w => `${sea.id}: ${w}`)), ...sharedNames(folders), ...JOURNEY.filter(({ id }) => !RELEASES.some(r => r.seas.includes(id))).map(({ id }) => `${id}: no release in ship/content/releases.js says it came out`)];
  if (wrong.length) { console.error(wrong.join('\n')); process.exit(1); }
  console.log(`seas ok (${folders.length})`);
}
