/* What this device is in the crew. mode: 'solo', 'host' (runs the game and plays), 'guest' (plays), 'tv' (runs the game, plays nobody) or 'ctrl' (a phone that steers a TV). */

/* CELL is the size of one square of a map. It was 64; at 96 every passage and cave is half as wide again for the same ship, so there is room to turn and fight.
   LAYOUT counts changes to how seas are laid out: a save from an older layout keeps its sea and its gems but starts that sea over */
export const device = { mode: null, me: 0 };

// TV mode: ?tv=1 makes this page the big screen. It runs the sea; up to two phones join as controllers (mode 'ctrl')
export const TV = new URLSearchParams(location.search).get('tv') === '1';
export const isRemote = () => device.mode === 'guest' || device.mode === 'ctrl';
