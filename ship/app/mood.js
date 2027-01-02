/* What the soundtrack should be doing. */
import { dist } from '../../engine/math.js';
import { STATIC } from '../content/shadows.js';
import { MUSIC, audio } from './audio.js';
import { session } from './session.js';

// what the soundtrack should be doing: a fight is any two shadows close to the ship; it winds down a few seconds after they go
let musicT = 0, musicQuietSince = 0, musicMood = 'calm';

export function updateMusic(v, now) {
  if (now - musicT < 250) return; musicT = now;
  if (audio.ctx && audio.ctx.state !== 'running') audio.wake();
  let m = 'calm';
  if (v && session.running) {
    if (v.phase === 'victory') m = 'victory';
    else if (v.phase === 'theft') m = 'theft';
    else if (v.enemies.some(e => e.type === 'boss' && e.mode !== 'flee')) m = 'boss';
    else {
      let near = 0; for (const e of v.enemies) if (!STATIC[e.type] && e.mode !== 'hide' && e.type !== 'mine' && dist(e.x, e.y, v.ship.x, v.ship.y) < 700) near++;
      if (near >= 2) { m = 'combat'; musicQuietSince = now; }
      else m = (musicMood === 'combat' && now - musicQuietSince < 4000) ? 'combat' : 'explore';
    }
    MUSIC.setWorld(v.sea, !!v.dim);
  } else MUSIC.setWorld('', false);
  if (m !== musicMood) { musicMood = m; MUSIC.setMood(m); }
}
