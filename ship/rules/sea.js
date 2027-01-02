/* A map turned into a sea: walls, currents, and what can see what. */
import { clamp, dist, lerp } from '../../engine/math.js';
import { GEM_CH, GEM_KINDS } from '../content/gems.js';
import { nearestTwo } from '../content/islands.js';
import { seaDef } from '../content/journey.js';
import { STATIC_CH, WAVES } from '../content/shadows.js';
import { CELL, CUR_DIRS, DOOR_CH, LIGHTHOUSE_CH, LIMB_CH } from '../content/tuning.js';

export function parseLevel(sea) {
  const def = seaDef(sea);
  const grid = def.map.map(r => [...r]);
  const rows = grid.length, cols = grid[0].length;
  const lv = { sea, name: def.name, hint: def.hint, act: def.act || '', bossKind: def.guardian, dim: !!def.dim, gemKinds: def.gemKinds || GEM_KINDS, stations: def.stations || [0, 1, 2, 3], actions: def.actions || {}, cageGuards: def.cageGuards || 3, guards: def.guards || 'hunter', grid, rows, cols, W: cols * CELL, H: rows * CELL,
    start: null, nest: [], fireflies: [], checkpoints: [], waves: [], lurkers: [], beacons: [], doors: [], gems: [], boss: null, open: [], cages: [], moss: [], statics: [], spores: [], limbs: [], pillars: [], cur: new Map(), curCells: [] };
  const rises = [], stands = {}, between = ps => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ch = grid[r][c], x = (c + .5) * CELL, y = (r + .5) * CELL;
    if (ch !== '#') lv.open.push([x, y]);
    switch (ch) {
      case 'S': lv.start = { x, y }; break;
      case 'N': lv.nest.push({ c, r }); break;
      case 'f': lv.fireflies.push({ x, y }); break;
      case 'g': lv.fireflies.push({ x, y, heart: true }); break;
      case 'c': lv.checkpoints.push({ x, y }); break;
      case 'L': lv.lurkers.push({ x, y }); break;
      case 'u': case 'v': case 't': case 'x': case 'y': case 'z': lv.beacons.push({ x, y, g: ch }); break;
      case 'o': case 'j': lv.beacons.push({ x, y, g: ch, timed: true }); break;
      case 'U': case 'V': case 'T': case 'X': case 'Y': case 'Z': case 'O': case 'J': lv.doors.push({ c, r, g: ch.toLowerCase() }); break;
      case '<': case '>': case '^': case '_': lv.cur.set(r * cols + c, CUR_DIRS[ch]); lv.curCells.push({ c, r, d: CUR_DIRS[ch] }); break;
      case 'F': lv.cages.push({ x, y }); break;
      case 'P': lv.pillars.push({ x, y }); break;
      case 'h': lv.moss.push({ x, y }); break;
      case 'd': lv.spores.push({ x, y }); break;
      case 'B': rises.push({ x, y }); break;
      default: if (LIGHTHOUSE_CH.includes(ch)) lv.beacons.push({ x, y, lighthouse: true, gutters: ch === LIGHTHOUSE_CH[1] }); else if (LIMB_CH.includes(ch)) (stands[ch] = stands[ch] || []).push({ x, y }); else if (GEM_CH[ch]) lv.gems.push({ x, y, k: GEM_CH[ch] }); else if (WAVES[ch]) lv.waves.push({ x, y, type: ch }); else if (STATIC_CH[ch]) lv.statics.push({ x, y, type: STATIC_CH[ch], husky: ch === 'K' });
    }
  }
  if (rises.length) lv.boss = between(rises);
  lv.limbs = Object.keys(stands).sort().map(ch => between(stands[ch]));
  showTheWay(lv);
  runOn(lv);
  const xs = lv.nest.map(n => n.c), ys = lv.nest.map(n => n.r);
  lv.nestC = { x: (Math.min(...xs) + Math.max(...xs) + 1) / 2 * CELL, y: (Math.min(...ys) + Math.max(...ys) + 1) / 2 * CELL, r: (Math.max(...xs) - Math.min(...xs) + 1) * CELL / 2 };
  return lv;
}

// Each lighthouse shows the way to the two nearest to it: `shows` is their places among the beacons
function showTheWay(lv) {
  const at = lv.beacons.map((b, k) => k).filter(k => lv.beacons[k].lighthouse), two = nearestTwo(at.map(k => lv.beacons[k]));
  at.forEach((k, i) => { lv.beacons[k].shows = two[i].map(j => at[j]); });
}

// A thing that lies in a stream does not still the water: between two cells that run the same way, its own cell runs that way too
function runOn(lv) {
  const { grid, cols } = lv, way = (c, r) => CUR_DIRS[(grid[r] || [])[c]];
  for (let r = 0; r < lv.rows; r++) for (let c = 0; c < cols; c++) {
    if ('#.'.includes(grid[r][c]) || CUR_DIRS[grid[r][c]] || DOOR_CH.includes(grid[r][c])) continue;
    const d = way(c - 1, r) && way(c - 1, r) === way(c + 1, r) ? way(c - 1, r) : way(c, r - 1) && way(c, r - 1) === way(c, r + 1) ? way(c, r - 1) : null;
    if (d) { lv.cur.set(r * cols + c, d); lv.curCells.push({ c, r, d }); }
  }
}

export function isSolid(st, c, r) {
  const lv = st.lv;
  if (c < 0 || r < 0 || c >= lv.cols || r >= lv.rows) return true;
  const ch = lv.grid[r][c];
  if (ch === '#') return true;
  if (DOOR_CH.includes(ch)) return !st.doorOpen[ch.toLowerCase()];
  return false;
}

export const curAt = (st, x, y) => st.lv.cur.get(Math.floor(y / CELL) * st.lv.cols + Math.floor(x / CELL)) || null;
export function los(st, x0, y0, x1, y1) { const d = dist(x0, y0, x1, y1), n = Math.ceil(d / 14); for (let i = 1; i < n; i++) { const u = i / n; if (solidAt(st, lerp(x0, x1, u), lerp(y0, y1, u))) return false; } return true; }
export const rockAdj = (st, c, r) => isSolid(st, c + 1, r) || isSolid(st, c - 1, r) || isSolid(st, c, r + 1) || isSolid(st, c, r - 1);
export const solidAt = (st, x, y) => isSolid(st, Math.floor(x / CELL), Math.floor(y / CELL));

export function collide(st, ent, radius) {
  let nx = 0, ny = 0, hit = false;
  for (let pass = 0; pass < 2; pass++) {
    const c0 = Math.floor(ent.x / CELL), r0 = Math.floor(ent.y / CELL);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const cc = c0 + dc, rr = r0 + dr;
      if (!isSolid(st, cc, rr)) continue;
      const rx = cc * CELL, ry = rr * CELL;
      const px = clamp(ent.x, rx, rx + CELL), py = clamp(ent.y, ry, ry + CELL);
      let dx = ent.x - px, dy = ent.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 >= radius * radius) continue;
      hit = true;
      if (d2 < 1e-6) {
        const l = ent.x - rx, rgt = rx + CELL - ent.x, t = ent.y - ry, b = ry + CELL - ent.y, m = Math.min(l, rgt, t, b);
        if (m === l) { ent.x = rx - radius; nx -= 1; } else if (m === rgt) { ent.x = rx + CELL + radius; nx += 1; }
        else if (m === t) { ent.y = ry - radius; ny -= 1; } else { ent.y = ry + CELL + radius; ny += 1; }
      } else {
        const d = Math.sqrt(d2), push = radius - d; dx /= d; dy /= d;
        ent.x += dx * push; ent.y += dy * push; nx += dx; ny += dy;
      }
    }
  }
  if (!hit) return null;
  const n = Math.hypot(nx, ny) || 1; return { nx: nx / n, ny: ny / n };
}
