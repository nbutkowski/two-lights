/* Small things every page needs: find an element, buzz the phone, keep its screen on. */

export const $ = id => document.getElementById(id);
export function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
let wakeLock = null;
export async function keepAwake() { try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {} }
export function letSleep() { if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; } }
