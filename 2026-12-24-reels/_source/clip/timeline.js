// One place for every time in the video (seconds). 120 BPM: one beat = 0.5 s, one bar = 2 s, 15 bars = 30 s.
// Move a number here and the picture, the text, the countdown and the sound all follow.
export const T = {
  prove: 1,            // second line of the hook
  task: 2,             // "find the mistake before this opens" (the surprise is planted here)
  pull: 3,             // camera pulls back to the whole wall
  door: [4, 5, 6, 7, 8, 9, 9.5],   // MON..SUN doors hit their stop
  wall: 10,            // whole week open: "found it?"
  thu: 12,             // mistake 1 (the easy one)
  easy: 13.3,
  dark: 14,            // lights out: "you missed one"
  again: 15,           // lights on, 5 seconds left on the lock
  hint: 17.5,
  open: 20,            // the clock hits 0:00, the lock opens
  swing: 20.75,        // the door swings open: the book is inside
  wed: 22,             // mistake 2, only now
  swap: 23,
  fixed: 24.5,         // corrected week
  book: 26.5,          // all 12 weeks
  loop: 29,            // everything slams shut again, back to frame 0
  end: 30,
};

// something bangs on the locked door from inside: [time, force]
export const BANG = [[0, 1], [1, 1.15], [2, .5], [3.52, .8], [10.72, .6], [15.5, .55], [16.5, .65], [17.5, .8], [18.5, .95], [19.25, 1.1], [19.63, 1.25]];

// Hook versions: ?hook=1 (default), 2 or 3. Only the first 2 s and the very last line change.
// `b` is the sticker that lands on the second beat.
export const HOOKS = {
  1: { a: ['You don’t', 'know when', '*to train.*'], b: 'Prove me wrong.', loop: ['Without', 'a plan…'] },
  2: { a: ['Can you', 'find the', '*mistake?*'], b: 'You have 20 seconds.', loop: ['Send it to', 'a teammate.'] },
  3: { a: ['Heavy legs', 'on match', '*day?*'], b: 'Check your week.', loop: ['Still', 'guessing?'] },
};
