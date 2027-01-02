/* How it all feels: sizes, speeds, times. Numbers to turn while playing. */

export const LAYOUT = 2;
export const CELL = 96, CS = CELL / 64, VIEW_W = 640;
export const SHIP_R = 30, SHIP_MAX = 285, SHIP_RESP = 3.2;
export const BULLET_SPEED = 580, BULLET_LIFE = 1.05, FIRE_INTERVAL = 0.16, LANTERN_ARC = Math.PI * 1.1;
export const SHIELD_R = 50, SHIELD_ARC = Math.PI * 0.62, SHIELD_TURN = 4.2;
export const LIGHT_MAX = 5, REGEN_EVERY = 14, INVUL = 1.4;
export const LIMB_CH = '123456789';   // on a map: where a guardian's limbs stand, in their order
export const FREED_R = 340;   // how far a freed light reaches, and a lit lighthouse
export const LIGHTHOUSE_CH = 'iq';   // on a map: a lighthouse, and one within the Big Dark's breath
export const PALL = { breath: 1.2, lasts: 6 };   // how long a pall is coming, and how long the light under it stays out
export const FF_PICK_R = 100, CP_R = 125, WAVE_R = 300, BEACON_R = 24, BEACON_HIT = 0.07;
export const SNAP_MS = 50, TV_SNAP_MS = 100, INPUT_MS = 33;   // the least time between two messages: a snapshot, one from a TV, a push
export const PEER_PREFIX = 'lantern-ship-v7-';   // the same for every release from now on: devices that meet compare releases (ship/content/releases.js)
export const SAVE_KEY = 'ls-save-v2', SLOTS = 3, WALL_HURT = 195;
export const DOOR_GROUPS = ['u', 'v', 't', 'x', 'y', 'z', 'o', 'j'], TIMED = { o: 1, j: 1 }, DOOR_CH = 'UVTXYZOJ';

export const HOLD_MAX = 3, DASH_SPEED = 640, DASH_T = .32, WALK_T = .5;
export const CREW_COLORS = ['#ffb347', '#5fe3d9'];
export const STATION = { HELM: 0, FRONT_LIGHT: 1, BACK_LIGHT: 2, SHIELD: 3 };   // a crew member between stations has -1
export const FIREFLY = { LOOSE: 0, ABOARD: 1, STOLEN: 2, CAGED: 3 };
export const STATIONS = ['Helm', 'Front light', 'Back light', 'Shield'];
export const ST_POS = [[22, 0], [6, -17], [-14, 15], [-25, 0]];
export const CUR_SPEED = 200, CUR_DIRS = { '<': [-1, 0], '>': [1, 0], '^': [0, -1], '_': [0, 1] };
export const ZERO = { x: 0, y: 0, h: 0, d: 0 };
