/* Leaving a game: back to the title, or on a TV back to its lobby. */
import { letSleep } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { MUSIC, audio } from './audio.js';
import { teardown } from './flow.js';
import { setConn } from './hud.js';
import { refreshSaveRow } from './saves.js';
import { show } from './screens.js';
import { tvLobby } from './tv.js';

export function endGame() {
  if (net.role === 'tv') { tvLobby(); return; }
  teardown(); net.leave(); setConn(''); refreshSaveRow();
  if (audio.quiet) { audio.quiet = false; audio.init(); MUSIC.setMute(audio.muted); }
  letSleep();
  show('s-title');
}
