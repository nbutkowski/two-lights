/* How to play: a swipeable deck of cards. Next steps through them; the last one (or Skip) starts the game. */
import { device, isRemote } from '../../engine/device.js';
import { $ } from '../../engine/dom.js';
import { net } from '../../engine/net.js';
import { audio } from './audio.js';
import { openCut } from './scenes.js';
import { hideScreens, screenChanged, toast } from './screens.js';
import { session } from './session.js';

function howtoClosed() { if (device.mode === 'ctrl') net.send({ t: 'cmd', c: 'ready' }); if (!isRemote() && session.opening) { const scene = session.opening; session.opening = ''; setTimeout(() => { if (session.running && session.state) openCut(scene); }, 0); } }

// the how-to: a swipeable deck of cards; Next steps through them, the last one (or Skip) starts the game
export const howto = { el: $('howto-cards'), dots: $('howto-dots'), n: 0, i: 0,
  init() { this.n = this.el.children.length; this.dots.innerHTML = Array.from({ length: this.n }, () => '<i></i>').join(''); this.el.addEventListener('scroll', () => this.sync(), { passive: true }); this.sync(); },
  index() { const w = this.el.clientWidth || 1; return Math.max(0, Math.min(this.n - 1, Math.round(this.el.scrollLeft / (w + 12)))); },
  sync() { this.i = this.index(); [...this.dots.children].forEach((d, k) => d.classList.toggle('on', k === this.i)); $('btn-howto-go').textContent = this.i === this.n - 1 ? "Let's go" : 'Next'; },
  reset() { this.el.scrollTo({ left: 0 }); this.sync(); },
  next() { if (this.i >= this.n - 1) return false; this.el.scrollTo({ left: (this.i + 1) * (this.el.clientWidth + 12), behavior: 'smooth' }); return true; },
};

howto.init();
screenChanged.push((opened, closed) => { if (closed && opened !== closed) howtoClosed(); if (opened === 's-howto') howto.reset(); });
export function leaveHowto() { audio.ensure(); hideScreens(); if (session.copilotTip) { session.copilotTip = false; setTimeout(() => { if (session.running && device.mode === 'solo') toast('Your copilot takes whichever station you leave free. Tap one to take it over.', 4200); }, 5200); } }
