/* What a page keeps on this device. A browser may refuse, in a private window or when it is full: then nothing is kept, and the game goes on without. */

// what is kept under a name, or null
export function readKept(name) { try { return localStorage.getItem(name); } catch (e) { return null; } }
// keeps a text under a name, or with null forgets it. Says whether that worked
export function keep(name, text) { try { if (text === null) localStorage.removeItem(name); else localStorage.setItem(name, text); return true; } catch (e) { return false; } }
// what was kept under an old name goes under a new one, unless there is something there already. The old is forgotten only once the new is safe
export function renameKept(from, to) { const text = readKept(from); if (text && (readKept(to) || keep(to, text))) keep(from, null); }
