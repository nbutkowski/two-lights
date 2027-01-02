/* window.__ls: what the acceptance tests hold on to. Players never touch it. */
import { device } from '../../engine/device.js';
import { net } from '../../engine/net.js';
import { quality, shipScreen } from '../../engine/screen.js';
import { touch } from '../../engine/stick.js';
import { voice } from '../../engine/voice.js';
import { riseBoss } from '../rules/combat.js';
import { fitGem, setStation } from '../rules/stations.js';
import { say, scene } from '../rules/story.js';
import { guide } from '../graphics/guide.js';
import { fog } from '../graphics/map.js';
import { titles } from '../graphics/overlay.js';
import { terrain } from '../graphics/terrain.js';
import { audio } from './audio.js';
import { loadLevel } from './flow.js';
import { forced } from './input.js';
import { loadSave } from './saves.js';
import { session } from './session.js';
import { talk, talkSkip, talkTap } from './talk.js';

window.__ls = { seenCells() { return fog.seen ? fog.seen.reduce((n, c) => n + c, 0) : 0; }, get titles() { return titles; }, get guide() { return guide; }, setInput(i, x, y, h, d) { forced[i] = x === null ? null : { x, y, h: h ? 1 : 0, d: d ? 1 : 0 }; }, get quality() { return quality; }, get terrain() { return terrain; }, level(sea) { loadLevel(sea); }, boss() { if (session.state) { session.state.bossSpawned = true; riseBoss(session.state); } }, get state() { return session.state; }, get view() { return session.view; }, get mode() { return device.mode; }, station(i, s) { setStation(session.state, i, s); }, fit(k, s) { return session.state && fitGem(session.state, k, s); }, touch, shipScreen, get save() { return loadSave(); }, get voice() { return voice; }, get net() { return net; }, get audio() { return audio; }, get talk() { return talk; }, talkTap() { return talkTap(); }, talkSkip() { talkSkip(); }, scene(ids) { if (session.state) scene(session.state, ids); }, say(id) { if (session.state) { delete session.state.said[id]; say(session.state, id); } } };
