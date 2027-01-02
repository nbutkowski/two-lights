/* A sea's map, built from its settings, for a sea that is a honeycomb: roomy chambers in solid rock, each joined to its neighbours by a short
   tunnel. The settings name every chamber and say which are joined, so the comb is drawn by hand and not by the dice.
   The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is out, needs a new `layout` in that map.js.

   layout    which laying-out this is: a save made in another starts the sea again
   wide, tall   the whole sea, in cells
   chambers  by name. at: the cell in its middle, [across, down]. r: how many cells from its middle to its top; it is six-sided, and two cells
             wider than it is tall. round: a round one instead, so many cells from its middle to its wall; its middle is the left edge of its `at`
             cell, half-way down it. holds: what is in it
   tunnels   [one chamber, another, and how]. wide: cells across (3). door: shut by this door, across its middle (only a tunnel that runs straight
             up or across). runs: its water runs this way
   holds     a list of things, each `letter@across,down` in cells from the middle of its chamber (caves.js has the legend). Either number may be a
             run, `from..to`. A thing may lie outside its chamber: put in the rock beside a tunnel it has a niche of its own. '#' is rock, '.' water */

// what a chamber holds, as [letter, across, down] for every cell of it
function heldIn(holds = []) {
  const run = text => { const [a, b = a] = text.split('..').map(Number); return Array.from({ length: b - a + 1 }, (_, k) => a + k); };
  return holds.flatMap(thing => { const [ch, where] = thing.split('@'), [across, down] = where.split(','); return run(down).flatMap(dr => run(across).map(dc => [ch, dc, dr])); });
}

// how far a point is from the straight line between two others
function offLine(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
}

export function composeHoneycomb(W) {
  const g = Array.from({ length: W.tall }, () => Array(W.wide).fill('#'));
  const set = (c, r, ch) => { if (!(c > 0 && r > 0 && c < W.wide - 1 && r < W.tall - 1)) throw new Error(`'${ch}' at ${c},${r} is off the edge of the sea`); g[r][c] = ch; };
  const chamber = name => { if (!W.chambers[name]) throw new Error(`there is no chamber called '${name}'`); return W.chambers[name]; };
  // the chambers
  for (const { at: [c0, r0], r: size = 4, round } of Object.values(W.chambers)) {
    const reach = Math.ceil(round || size + 1);
    for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach - 1; dc <= reach; dc++) {
      const water = round ? (dc + .5) ** 2 + dr ** 2 <= round * round : Math.abs(dr) <= size && Math.abs(dc) + Math.abs(dr) / 2 <= size + 1;
      if (water) set(c0 + dc, r0 + dr, '.');
    }
  }
  // the tunnels: only through rock, so a chamber keeps its shape
  for (const [from, to, { wide = 3, door, runs } = {}] of W.tunnels) {
    const [ac, ar] = chamber(from).at, [bc, br] = chamber(to).at, cut = [];
    for (let r = Math.min(ar, br) - 2; r <= Math.max(ar, br) + 2; r++) for (let c = Math.min(ac, bc) - 2; c <= Math.max(ac, bc) + 2; c++) {
      if ((g[r] || [])[c] === '#' && offLine(c, r, ac, ar, bc, br) <= wide / 2) { set(c, r, runs || '.'); cut.push([c, r]); }
    }
    if (!door) continue;
    if (ac !== bc && ar !== br) throw new Error(`the tunnel from ${from} to ${to} does not run straight, so no door fits it`);
    const along = ac === bc ? 1 : 0, steps = [...new Set(cut.map(cell => cell[along]))].sort((a, b) => a - b), mid = steps[Math.floor(steps.length / 2)];
    cut.filter(cell => cell[along] === mid).forEach(([c, r]) => set(c, r, door));
  }
  // and what each chamber holds
  for (const { at: [c0, r0], holds } of Object.values(W.chambers)) for (const [ch, dc, dr] of heldIn(holds)) set(c0 + dc, r0 + dr, ch);
  return g.map(r => r.join(''));
}
