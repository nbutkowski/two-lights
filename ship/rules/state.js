/* The state of a sea at its start, or where a save left it. */
import { TAU, rnd } from '../../engine/math.js';
import { layoutOf } from '../content/journey.js';
import { ETYPES } from '../content/shadows.js';
import { DOOR_GROUPS, FIREFLY, LIGHT_MAX } from '../content/tuning.js';
import { spawnEnemy } from './combat.js';
import { frozenFireflies, seaPillars } from './pillars.js';
import { parseLevel } from './sea.js';
import { cueStory } from './story.js';

// where the crew stood in the last sea, if this one has those stations; else the first free ones it has
function startingCrew(lv, was = []) {
  const kept = [0, 1].map(i => was && was[i] && (was[i].station < 0 || lv.stations.includes(was[i].station)) ? was[i].station : null);
  return kept.map((s, i) => { if (s === null) s = kept[i] = lv.stations.find(z => !kept.includes(z)); return { station: s, travel: 0 }; });
}

export function newState(sea, keepCrew, keep) {
  const lv = parseLevel(sea);
  keep = keep || {};
  const st = {
    sea, lv, visit: keep.visit, phase: 'play', time: 0, completeT: 0, introT: 3.2, nextId: 1,
    ship: { x: lv.start.x, y: lv.start.y, vx: 0, vy: 0, a: -Math.PI / 2, shieldA: -Math.PI / 2, lan: [{ a: -Math.PI / 2, cool: 0 }, { a: Math.PI / 2, cool: 0 }], light: LIGHT_MAX, inv: 2, regen: 0, mass: 0, dash: 0, dashCool: 0, chaffT: 0, slimeT: 0 },
    gems: keep.gems ? keep.gems.map(g => g ? { k: g.k, tier: g.tier, mix: g.mix ? Object.assign({}, g.mix) : undefined } : null) : [null, null, null, null], hold: keep.hold ? keep.hold.slice() : [],
    drops: [], chunks: [], slime: [], webs: [], torches: [], gemTaken: lv.gems.map(() => false),
    crew: startingCrew(lv, keepCrew),
    bullets: [], blobs: [], enemies: [], queue: [], freed: [],
    ff: lv.fireflies.map((f, i) => ({ id: i, x: f.x, y: f.y, status: FIREFLY.LOOSE, ph: Math.random() * TAU, by: -1, heart: !!f.heart })).concat(lv.cages.map((c, i) => ({ id: 100 + i, x: c.x, y: c.y, status: FIREFLY.CAGED, ph: Math.random() * TAU, by: -1, cage: i }))).concat(frozenFireflies(lv)),
    pillars: seaPillars(lv, lv.fireflies.length + lv.cages.length), marks: [], spring: 0,
    cages: lv.cages.map(() => ({ hp: 6, open: false })), moss: lv.moss.map(() => 0), spores: lv.spores.map(() => false),
    cps: lv.checkpoints.map(() => false), cp: { x: lv.start.x, y: lv.start.y },
    waves: lv.waves.map(() => false), beacon: lv.beacons.map(() => 0), lighthouses: lv.beacons.map(() => ({ out: 0, breath: 0, since: 0 })), latch: {}, doorOpen: Object.fromEntries(DOOR_GROUPS.map(g => [g, false])),
    bossSpawned: false, bossDead: !lv.boss, arena: null, arenaClosed: false, nestOpen: false, dim: lv.dim, dark1: false, said: {}, cues: [], scene: [], sceneT: 0, calm: null,
    ambientT: 8, shake: 0, hurtT: 0, events: [],
    stats: { hurt: 0, dark: 0, swaps: 0, kills: 0, dashes: 0, time: 0 }, log: keep.log ? JSON.parse(JSON.stringify(keep.log)) : {},
  };
  if (lv.dim) st.ship.light = 2;
  cueStory(st, 'start');
  lv.lurkers.forEach(l => { const e = spawnEnemy(st, 'lurker', l.x, l.y); e.mode = 'hide'; e.cool = 1; });
  lv.statics.forEach(sd => { const e = spawnEnemy(st, sd.type, sd.x, sd.y); e.husky = !!sd.husky; const { mode = '', cool } = ETYPES[sd.type].starts || {}; e.mode = mode; e.cool = cool ?? rnd(1, 2); e.face = -Math.PI / 2; });
  if (keep.resume && keep.resume.sea === sea && keep.resume.lay === layoutOf(sea)) {
    const r = keep.resume; if ((r.ff || []).some(Boolean) || (r.cps || []).some(Boolean)) st.cues.length = 0;   // picking a sea back up: the opening conversation has been had
    (r.cps || []).forEach((b, i) => { if (b && lv.checkpoints[i]) { st.cps[i] = true; st.cp = { x: lv.checkpoints[i].x, y: lv.checkpoints[i].y }; } });
    st.ship.x = st.cp.x; st.ship.y = st.cp.y;
    (r.ff || []).forEach((b, i) => { if (b && st.ff[i]) { st.ff[i].status = FIREFLY.ABOARD; st.ff[i].x = st.ship.x; st.ff[i].y = st.ship.y; } });
    (r.waves || []).forEach((b, i) => { if (b) st.waves[i] = true; });
    (r.beacon || []).forEach((v, i) => { if (i < st.beacon.length) st.beacon[i] = v; });
    st.ship.light = Math.min(LIGHT_MAX, st.ship.light + lv.beacons.filter((b, i) => b.lighthouse && st.beacon[i] >= 1).length);   // a lighthouse that is lit gave the lantern a light, and it still burns
    if (r.doorOpen) st.doorOpen = Object.assign(st.doorOpen, r.doorOpen);
    if (r.latch) st.latch = Object.assign({}, r.latch);
    (r.gemTaken || []).forEach((b, i) => { if (b) st.gemTaken[i] = true; });
    (r.cages || []).forEach((b, i) => { if (b && st.cages[i]) { st.cages[i].open = true; st.cages[i].hp = 0; const f = st.ff.find(z => z.cage === i); if (f && f.status === FIREFLY.CAGED) f.status = FIREFLY.LOOSE; } });
  }
  return st;
}
