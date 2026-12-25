// One place for every time in the video (seconds). 120 BPM: one beat = 0.5 s, one bar = 2 s. Timed to the voice-over.
// Move a number here and the picture, the text, the countdown and the sound all follow.
export const T = {
  prove: 1,            // second line of the hook
  task: 2,             // "find the mistake before this opens" (the surprise is planted here)
  pull: 3,             // camera pulls back to the whole wall
  door: [4, 5, 6, 7, 8, 9, 9.5],   // MON..SUN doors hit their stop
  wall: 10,            // whole week open: "found it?"
  thu: 12,             // mistake 1 (the easy one)
  easy: 14.25,
  dark: 15,            // lights out: "you missed one" (the lock's clock stands still)
  again: 16,           // lights on, 5 seconds left on the lock
  hint: 18.5,
  open: 21,            // the clock hits 0:00, the lock opens
  swing: 21.75,        // the door swings open: the book is inside
  wed: 23,             // mistake 2, only now
  swap: 24,
  fixed: 26,           // corrected week, "how many did you find?"
  comment: 27.3,       // "comment 0, 1 or 2"
  book: 29.5,          // "that was 1 week"
  all12: 30.75,        // "here are all 12"
  what: 32.15,         // "what to do. when to do it."
  buy: 32.6,           // price chip
  loop: 34.5,          // everything slams shut again, back to frame 0
  end: 35.5,
};

// something bangs on the locked door from inside: [time, force]
export const BANG = [[0, 1], [1, 1.15], [2, .5], [3.52, .8], [10.72, .6], [16.5, .55], [17.5, .65], [18.5, .8], [19.5, .95], [20.25, 1.1], [20.63, 1.25]];

// Hook versions: ?hook=1 (default), 2 or 3. Only the first 2 s and the very last line change.
// `b` is the sticker that lands on the second beat.
export const HOOKS = {
  1: { a: ['You don’t', 'know when', '*to train.*'], b: 'Prove me wrong.', loop: ['Without', 'a plan…'] },
  2: { a: ['Can you', 'find the', '*mistake?*'], b: 'You have 20 seconds.', loop: ['Send it to', 'a teammate.'] },
  3: { a: ['Heavy legs', 'on match', '*day?*'], b: 'Check your week.', loop: ['Still', 'guessing?'] },
};
