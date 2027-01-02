/* Connects the buttons and opens the first screen. */
import { TV, device, isRemote } from '../engine/device.js';
import { $, buzz } from '../engine/dom.js';
import { net } from '../engine/net.js';
import { quality, resize, screen } from '../engine/screen.js';
import { stats } from '../engine/stats.js';
import { requestDash, steering } from '../engine/stick.js';
import { voice } from '../engine/voice.js';
import { VIEW_W } from './content/tuning.js';
import { fitGem } from './rules/stations.js';
import { render } from './graphics/render.js';
import { audio } from './app/audio.js';
import { askTvLog, startLog } from './app/debug-log.js';
import { applyCommand, setSail } from './app/flow.js';
import { howto, leaveHowto } from './app/howto.js';
import { setConn } from './app/hud.js';
import { requestStation } from './app/input.js';
import { endGame } from './app/leave.js';
import { jettison, openRefit } from './app/refit.js';
import { refreshSaveRow } from './app/saves.js';
import { closeCut, cutTap } from './app/scenes.js';
import { hideScreens, show, toast } from './app/screens.js';
import { session } from './app/session.js';
import { talkSkip, talkTap } from './app/talk.js';
import { closeSeas, openNews, openSeas, picked } from './app/title.js';
import { tvBegin } from './app/tv.js';
// these need no introduction: they listen from the start
import './app/messages.js';
import './app/frame.js';
import './app/slide-map.js';
import './app/test-hook.js';

audio.init();
startLog();
// any tap anywhere is a chance to start or restart the sound; so is the page coming back to the front
document.addEventListener('pointerdown', () => audio.ensure(), { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') audio.rest(); else { audio.wake(); if (audio.sil && audio.unmuted) { try { const p = audio.sil.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } } });
window.addEventListener('pageshow', () => audio.wake());
document.querySelectorAll('.st').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); requestStation(+b.dataset.st); }); });
const hostGame = visit => { audio.ensure(); session.visit = visit; show('s-host'); net.host(); };
$('btn-host').onclick = () => hostGame('');
$('btn-join').onclick = () => { audio.ensure(); show('s-join'); $('join-status').textContent = ''; setTimeout(() => $('join-code').focus(), 50); };
$('btn-solo').onclick = () => { audio.ensure(); setSail('solo'); };
$('btn-seas').onclick = $('btn-ctrl-seas').onclick = openSeas;
$('btn-seas-back').onclick = closeSeas;
$('btn-seas-host').onclick = () => hostGame(picked.sea);
$('btn-seas-solo').onclick = () => { audio.ensure(); setSail('solo', picked.sea); };
$('btn-seas-ctrl').onclick = () => { audio.ensure(); net.send({ t: 'cmd', c: 'start', sea: picked.sea }); };
$('btn-news').onclick = openNews;
$('btn-news-back').onclick = () => show('s-title');
$('btn-wait-reload').onclick = () => location.reload();
$('btn-howto-go').onclick = () => { if (!howto.next()) { stats.send('/howto/read'); leaveHowto(); } };
$('btn-howto-skip').onclick = () => { stats.send('/howto/skip'); leaveHowto(); };
$('btn-host-cancel').onclick = () => { net.leave(); setConn(''); show('s-title'); };
$('btn-join-cancel').onclick = () => { net.leave(); setConn(''); show('s-title'); };

$('btn-join-go').onclick = () => {
  const code = $('join-code').value.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (code.length !== 4) { $('join-status').textContent = 'The code is 4 letters.'; return; }
  $('join-code').value = code; $('join-code').blur(); audio.ensure(); net.join(code);
};

$('join-code').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join-go').click(); });
$('join-code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('btn-sound').onclick = () => audio.toggle();
// Dash: its own button, so nothing has to be reached for
{ const db = $('btn-dash'); db.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.ensure(); requestDash(); buzz(12); }); db.addEventListener('contextmenu', e => e.preventDefault()); }
function optLabels() { $('btn-steer').textContent = steering.mode === 'stick' ? 'Steering: thumbstick' : 'Steering: follow finger'; $('btn-cool').textContent = quality.cool ? 'Picture: cool running' : 'Picture: smooth'; }
$('btn-steer').onclick = () => { steering.mode = steering.mode === 'stick' ? 'point' : 'stick'; try { localStorage.setItem('ls-steer', steering.mode); } catch (e) {} optLabels(); toast(steering.mode === 'stick' ? 'Thumb down anywhere, then push' : 'The ship flies toward your finger', 2400); };
$('btn-cool').onclick = () => { quality.cool = !quality.cool; try { localStorage.setItem('ls-cool', quality.cool ? '1' : '0'); } catch (e) {} optLabels(); toast(quality.cool ? 'Cool running: half the pictures, a cooler phone' : 'Smooth: every picture', 2600); };
try { quality.cool = localStorage.getItem('ls-cool') === '1'; if (localStorage.getItem('ls-steer') === 'point') steering.mode = 'point'; } catch (e) {}
optLabels();
$('btn-music').onclick = () => { if (device.mode === 'ctrl') { net.send({ t: 'cmd', c: 'music' }); toast('Music switched on the TV', 1600); } else audio.toggleMusic(); };
$('btn-voice').onclick = () => { if (!voice.on) stats.send('/voice/on', '', true); voice.toggle(); };
$('btn-menu').onclick = () => { if (!session.running) return; show('s-menu'); askTvLog(); if (isRemote()) net.send({ t: 'cmd', c: 'pause' }); };
$('btn-resume').onclick = () => { hideScreens(); if (isRemote()) net.send({ t: 'cmd', c: 'resume' }); };
$('btn-restart').onclick = () => { hideScreens(); if (isRemote()) { net.send({ t: 'cmd', c: 'restart' }); net.send({ t: 'cmd', c: 'resume' }); } else applyCommand('restart'); };
$('btn-skip').onclick = () => { hideScreens(); if (isRemote()) { net.send({ t: 'cmd', c: 'skip' }); net.send({ t: 'cmd', c: 'resume' }); } else applyCommand('skip'); };
$('btn-leave').onclick = endGame;
$('btn-wait-leave').onclick = endGame;
$('btn-end-leave').onclick = () => { if (device.mode === 'ctrl') net.send({ t: 'cmd', c: 'lobby' }); else endGame(); };
$('btn-tv-begin').onclick = tvBegin;
$('btn-ctrl-start').onclick = () => { audio.ensure(); net.send({ t: 'cmd', c: 'start' }); };
$('btn-ctrl-leave').onclick = endGame;
['dlg', 'veil'].forEach(id => $(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.ensure(); talkTap(); }));
$('btn-talk-skip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.ensure(); talkSkip(); });
$('s-cut').addEventListener('pointerdown', e => { if (e.target.closest('#btn-cut-skip')) return; cutTap(); });
$('btn-cut-skip').onclick = () => { if (!session.cut) return; if (session.cut.remote) net.send({ t: 'cmd', c: 'cutskip' }); else closeCut(true); };
$('btn-again').onclick = () => { if (isRemote()) net.send({ t: 'cmd', c: 'again' }); else applyCommand('again'); };
$('btn-refit').onclick = () => { if (isRemote()) { hideScreens(); net.send({ t: 'cmd', c: 'resume' }); net.send({ t: 'cmd', c: 'refit' }); } else openRefit(); };   // the refit opens here when the sim says so
$('btn-refit-drop').onclick = () => { if (!session.refitArmed) return; const k = session.refitArmed.k; session.refitArmed = null; audio.ensure(); jettison(k); session.hudCache = ''; };
$('btn-refit-done').onclick = () => { session.refitArmed = null; if (isRemote()) { net.send({ t: 'cmd', c: 'refitdone' }); hideScreens(); } else hideScreens(); };
document.querySelectorAll('#s-refit .rrow').forEach(row => row.addEventListener('pointerdown', e => { if (!session.refitArmed) return; e.preventDefault(); const sI = +row.dataset.s, k = session.refitArmed.k; session.refitArmed = null; audio.ensure(); if (isRemote()) net.send({ t: 'cmd', c: 'fit', k, s: sI }); else if (session.state) fitGem(session.state, k, sI); session.hudCache = ''; }));
refreshSaveRow();
screen.viewW = VIEW_W;
resize();
render(null, 0, 0);

if (TV) {
  document.body.classList.add('tv'); show('s-tv-start'); setTimeout(() => $('btn-tv-begin').focus(), 50);
  window.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !$('s-tv-start').hidden) tvBegin(); });
} else {
  // a phone that scanned the TV's code lands here with ?join=ABCD
  const jc = (new URLSearchParams(location.search).get('join') || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (jc.length === 4) { $('join-code').value = jc; show('s-join'); $('join-status').textContent = ''; net.join(jc); }
}
