# LOCKED IN: "Find the mistake" (24.12.2026)

A 35-second 3D Reel for young footballers who don't know what to train and when. 1080×1920, 30 fps, sound at −14 LUFS,
with a Fish Audio voice-over. Music and sounds are made in code, so there is nothing to license.

| File | First words on screen | Last words (they lead back into the first) | Use |
|---|---|---|---|
| `out/locked-in_find-the-mistake.mp4` | "You don't know when to train. Prove me wrong." | "Without a plan…" | main post |
| `out/locked-in_find-the-mistake_hook2.mp4` | "Can you find the mistake? You have 20 seconds." | "Send it to a teammate." | Trial Reel |
| `out/locked-in_find-the-mistake_hook3.mp4` | "Heavy legs on match day? Check your week." | "Still guessing?" | Trial Reel |

Post to **@lockedin.athletes**. The three files differ only in the first 2 seconds and the last second. The voice says the
main opening and ending, so hooks 2 and 3 start and end with text and sound effects only.

## How it keeps people watching

| Seconds | What happens | Why |
|---|---|---|
| 0–2 | A chained locker, a clock at 0:20, something bangs inside | the claim makes them want to prove it wrong |
| 2–4 | "Find the mistake before this opens." | **the surprise is planted**, and there is a job to do |
| 4–12 | Seven lockers slam open, one training week inside | one new thing every second |
| 12–15 | Thursday: leg day is too close to the match. "Easy, right?" | an easy win |
| 15–16 | Lights out, the clock stops. "You missed one." | the turn: now they don't know something |
| 16–21 | 5 seconds left on the clock, with a hint | a harder search, the clock everyone is waiting for |
| 21–23 | The lock falls off, the door flies open: the book, "The answer key" | **the surprise** |
| 23–26 | Wednesday: sprints first, while you're fresh | the last answer comes only after the book |
| 26–34.5 | The corrected week, "Comment 0, 1 or 2", then all 12 weeks | comments, saves, the link |
| 34.5–35.5 | Everything slams shut and rewinds into the first frame | people watch it again |

## Where the idea comes from

Public counts from Buzzfy, 24.12.2026. Only the format is borrowed, not the words or the pictures.

| Format | Views | Followers of the account |
|---|---|---|
| "Find the mistake" in the days of the week | 96,694 (2,927 comments) | 23,272 |
| "You have 5 seconds. Find the odd ring" | 31,518 | 70 |
| Football challenge, "Can you follow the ball?" | 29,197 (1,118 comments) | 566 |
| Plain mystery-box Reels | under 7,000 | – |

So the challenge is the hook, and the locked box only holds people until the end. This raises the chance of views. It does
not guarantee them.

## The training facts

All from the book's in-season week (Week A): Monday strength + 20 min ball, Tuesday and Thursday team training and nothing
extra, Wednesday speed first and then strength, Friday 15 min light ball and an early night, Saturday match, Sunday rest.
Strength at least 48 hours before the match. The two mistakes in the video break exactly these rules.

## Caption

```
How many did you find? 0, 1 or 2 👇 (answers below, no cheating)

Thursday: leg day is too close to Saturday's match. Keep strength at least 48 hours away.
Wednesday: sprints go first, while you're fresh. Strength after.

Save the corrected week. Send it to the teammate who trains legs on Thursday.

That was 1 week. LOCKED IN has all 12: what to do and when to do it, every session written out. €9.90, link in bio.

Not medical advice.

#football #footballtraining #soccertraining #footballer #youngfootballer
```

## Voice text (Fish Audio)

```
You don't know when to train. Prove me wrong.
Find the mistake, before this opens.
Found it?
Thursday. Leg day is too close to the match. Easy, right?
You missed one.
Five seconds. Check the order.
The answer key.
Wednesday. Sprints first, while you're fresh.
How many did you find? Comment zero, one, or two.
That was one week. Here are all twelve. What to do, and when to do it.
Without a plan…
```

## Make it again

```bash
cd _source && npm install                 # three.js, only for drawing
node render3d.js frames frames/v1         # about 8 minutes (needs Playwright with Chromium)
./versions.sh 2 && ./versions.sh 3        # the other two openings, about 1 minute each
./mix.sh frames/v1 ../out/locked-in_find-the-mistake.mp4 assets/voice_main.wav    # needs numpy, scipy, ffmpeg
./mix.sh frames/v2 ../out/locked-in_find-the-mistake_hook2.mp4 assets/voice_alt.wav   # same for v3
./sheet.sh check 0,1.4,16.3,28 4x1        # quick look at a few moments (stills/check.png)
```

The six book pages behind the cover are not stored here, because this repository is public. Export pages 12, 17, 18, 19, 20
and 26 of the LOCKED IN PDF as `_source/assets/pages/p-12.jpg` and so on before drawing the frames.

All times live in `_source/clip/timeline.js`: move a number there and the picture, the text, the clock and the sound follow.
`assets/voice_*.wav` already have each spoken line placed at its time; if a time changes, the voice has to be placed again.
