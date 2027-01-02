/* Why the sea is held, and the words for it. Needs no page, so it is tested on its own. */

// goes out with every snapshot, as a number
export const WAIT = { NO: 0, MENU: 1, REFIT: 2, READING: 3, PLAYER_GONE: 4 };

// seats: which controllers are there; ready: who has put the how-to away; paused: who has the menu open
// quiet: whose phone is put away, or out of reach, with its link still up
export function tvWaitReason({ seats, quiet, ready, paused }) { return !seats[0] || quiet[0] ? WAIT.PLAYER_GONE : paused.some(Boolean) ? WAIT.MENU : seats.some((there, i) => there && !quiet[i] && !ready[i]) ? WAIT.READING : WAIT.NO; }

// the card on the TV itself, or null when it is waiting for nobody
export function tvWaitCard({ seats, quiet, ready, paused }) {
  if (!seats[0]) return { title: 'Player 1’s light flickered…', sub: 'Open Lantern Ship on a phone and join with the code', code: true };
  if (quiet[0]) return { title: 'Player 1’s light is dim…', sub: 'Their phone is asleep or out of reach. The sea waits for them. The code is still', code: true };
  const reading = [0, 1].filter(i => seats[i] && !quiet[i] && !ready[i]), stopped = [0, 1].filter(i => seats[i] && paused[i]);
  if (reading.length) return { title: 'Reading how to play…', sub: `Waiting for ${reading.map(i => 'Player ' + (i + 1)).join(' and ')}`, code: false };
  if (stopped.length) return { title: 'Paused', sub: `Player ${stopped[0] + 1} opened the menu`, code: false };
  return null;
}

// the card on a phone whose partner, or whose TV, is holding the sea
export function partnerWaitCard(why) {
  if (why === WAIT.PLAYER_GONE) return { title: 'Player 1’s light flickered…', sub: 'The TV is waiting for them to come back.', code: false };
  if (why === WAIT.READING) return { title: 'Waiting for your partner…', sub: 'They are still reading how to play.', code: false };
  return { title: 'Your partner paused the game', sub: 'It carries on as soon as they tap Keep playing.', code: false };
}

// the card when the link is up and nothing comes over it. tv: the other device is one
export function quietCard(tv) { return { title: tv ? 'The TV is quiet…' : 'Your partner’s light is dim…', sub: tv ? 'Is the game still on its screen? It carries on as soon as the TV answers.' : 'Their phone may be asleep, or showing something else. The sea waits for them.', code: false }; }

// the card when the link itself is lost
export function lostLinkCard(isHost) {
  return isHost ? { title: 'Your partner\'s light flickered…', sub: 'Waiting for them to come back. The code is still', code: true } : { title: 'Reconnecting to your partner…', sub: 'Hold on, trying to find them again.', code: false };
}

// the card when the two devices have different releases: whichever is older should reload. tv: one of them is a TV
export function releaseCard({ mine, theirs, tv, isHost }) {
  if (mine < theirs) return { title: 'This phone has an older version', sub: 'Reload to get the new one, then join again with the code. Your journey is kept.', code: false, reload: true };
  return { title: tv ? 'The TV has an older version' : 'Your partner has an older version', sub: tv ? 'Reload the game on the TV, then join again.' : `Ask them to reload the game${isHost ? ' and join again. The code is still' : ', then join again.'}`, code: isHost, reload: false };
}
