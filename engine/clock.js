/* How much time a picture stands for. A screen shows one every sixtieth of a second, but a browser's clock says so only roughly: Safari's tells whole milliseconds, so 16, 17 and 18 come
   in no order. A game that moves in sixtieths then moves not at all in one picture and twice in the next, and it looks choppy. */

const SIXTIETH = 1000 / 60, ROUGHLY = 3;

// gives a function from the ms since the last picture to the ms to play. Close to a whole number of sixtieths is that number. What that adds or leaves out is kept, and
// put right once it comes to a whole sixtieth, so on a screen of 59 or 70 a second the game keeps real time as well
export function evenClock() {
  let owed = 0;
  return gap => {
    const n = Math.max(1, Math.round(gap / SIXTIETH)), even = n * SIXTIETH; if (Math.abs(gap - even) >= ROUGHLY) return gap;
    owed += gap - even; if (Math.abs(owed) < SIXTIETH) return even;
    const back = Math.sign(owed) * SIXTIETH; owed -= back; return even + back;
  };
}
