/* A sea's map, built from its settings, for a sea that is a mere: one round lake of open water, and a hall beyond its far shore.
   From the south: a cove with the start in it, the lake, the Sound (a short narrow water, and the last quiet one), and the round hall
   where the guardian waits in front of the Door, which is the nest. Seen whole it is a keyhole.

   Everything is counted in cells from the middle of the lake: east, then south. So [0, -17] is due north of the middle, most of the way to the shore.
   The same settings always give the same map. Saves count on that: a change here, or to a sea's map.js once it is out, needs a new `layout` in that map.js.

   layout   which laying-out this is: a save made in another starts the sea again
   seed     the dice for the ragged shore
   lake     how far its shore is from its middle          cove    how far the start's channel runs south of the shore
   sound    how long the Sound is                          hall    how far the hall's wall is from its middle
   islets   rock in the lake: [east, south, how big]
   race     a current across the lake: the rows it fills, from where to where, and which way it runs
   put      what stands where: [the letter (caves.js has the legend), east, south]
   The hall is always the same: the guardian a cell south of its middle, the three stands for its limbs round that, and the Door in its north wall. */
import { valueNoise } from './compose.js';

const PAD = 3, CHANNEL = 3, SOUND = 2;   // rock round the edge of the map; how far either side of the middle the cove's channel and the Sound reach
/* where in the hall things stand, from its middle: the guardian, and the stands '1' '2' '3', a triangle round the middle with its point to the north,
   before the Door. None is near the mouth of the hall: a ship that has only just come in is in reach of nothing */
const HALL = [['B', 0, 1], ['1', 0, -4], ['2', 4, 2], ['3', -4, 2]];

export function composeMere(W) {
  const R = W.lake, H = W.hall, hallV = -(R + W.sound + H), north = hallV - H - 2 - PAD, south = R + W.cove + PAD, west = -R - PAD;
  const g = Array.from({ length: south - north + 1 }, () => Array(R * 2 + PAD * 2 + 1).fill('#')), noise = valueNoise(W.seed);
  const set = (u, v, ch) => { if (g[v - north] && g[v - north][u - west] !== undefined) g[v - north][u - west] = ch; };
  const each = f => { for (let v = north + 1; v < south; v++) for (let u = west + 1; u < -west; u++) f(u, v); };
  // the lake, with a shore the dice have roughened; the hall, whose wall is built and toothed; and the two waters that join them to the rest
  each((u, v) => {
    const shore = R - 1 + 1.6 * noise(u / 3 + 9, v / 3 + 9), tooth = Math.round(Math.atan2(v - hallV, u) * 24 / Math.PI) % 3 ? 0 : .7;
    if (u * u + v * v <= shore * shore) set(u, v, '.');
    else if (u * u + (v - hallV) * (v - hallV) <= (H - tooth) * (H - tooth)) set(u, v, '.');
    else if (Math.abs(u) <= CHANNEL && v >= R - 2 && v <= R + W.cove - (Math.abs(u) === CHANNEL ? 1 : 0)) set(u, v, '.');
    else if (Math.abs(u) <= SOUND && v <= -R + 2 && v >= hallV + H - 1) set(u, v, '.');
  });
  (W.islets || []).forEach(([u0, v0, r]) => each((u, v) => { if ((u - u0) * (u - u0) + (v - v0) * (v - v0) <= r * r) set(u, v, '#'); }));
  if (W.race) for (const v of W.race.rows) for (let u = W.race.from; u <= W.race.to; u++) set(u, v, W.race.way);
  // the Door, in the hall's far wall, and what stands in the hall
  for (let u = -2; u <= 1; u++) { set(u, hallV - H, 'N'); set(u, hallV - H - 1, 'N'); }
  HALL.forEach(([ch, u, v]) => set(u, hallV + v, ch));
  (W.put || []).forEach(([ch, u, v]) => { if ((g[v - north] || [])[u - west] === '#') throw new Error(`'${ch}' at ${u}, ${v} is put in the rock`); set(u, v, ch); });
  return g.map(r => r.join(''));
}
