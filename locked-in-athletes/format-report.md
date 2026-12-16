# Format report: reference account "Weak foot" series (football, English)

Technical file for later production work. The plain-language version is `playbook.md`.

## 1. Sample and limits (read first)

- **2 reels, not 30.** Buzzfy's profile fetch needs a paid plan and Instagram is blocked on this machine. The only material is two phone screen recordings of the reel viewer, uploaded by the user.
- Files: 592x1280, 60 fps. Reel A 56.0 s, Reel B 51.2 s.
- **Both recordings are silent** (mean volume -91 dB, silence from 0 to the end). Voice, music and sound effects are unknown. The script below comes from the burned-in captions, read from 1 fps frame sheets. Words in `[brackets]` were unclear or faded and are inferred.
- Visible counters (the viewer hides likes; plays are not shown):

| Reel | Series tag | Comments | Reposts | Post date |
|---|---|---|---|---|
| A | WEAK FOOT · PART 2 (knee) | 624 | 2,581 | unknown |
| B | WEAK FOOT · PART 1 (plant leg) | 6 | 72 | unknown |

  A has about 100x the comments of B. The cause could be Part 2 order, post date, cover, reach, or the keyword CTA working better. It cannot be settled from two reels.
- Every pattern below holds in **2 of 2** reels unless stated. That is enough to trust the skeleton of this series, not enough to call it the account's whole style.

## 2. The format in three sentences

A 50-60 second 3D-animated football explainer: a one-line reframe ("Your X isn't the problem. Your Y is"), a diagnosis of the real cause, then three short drills delivered as word-by-word captions over a digital player. The third drill is teased and marked "LOCKED", the e-book is pitched in the gap, then the third drill is delivered. The video ends on "Comment ROADMAP and I'll send you the link", a comment-keyword trigger for the book.

## 3. Beats and timings (seconds)

| Beat | Reel A (56 s) | Reel B (51 s) |
|---|---|---|
| Hook, reframe + result shot | 0-6 | 0-2 |
| Problem / cause | 7-10 ("Three: brake, lock, level" named as the 3 jobs) | 3-11 (tag "THE PROBLEM", red "x" chips) |
| Fix 1 of 3 | 11-19 | 12-20 |
| Fix 2 of 3 | 20-28 | 21-28 |
| Teaser for #3 | 29-32 | 29-31 (red chip "NUMBER THREE · LOCKED") |
| Book pitch card | 33-40 | 32-41 |
| Fix 3 of 3 | 41-50 | 42-48 |
| Payoff replay of the hook scene | 51-52 ("Same keeper. This time, it's [...]") | none |
| CTA card | 53-56 | 49-51 |

Fix length is 7-9 s each. The teaser starts at about 0:29-0:30 in both. The pitch is 8-10 s and starts at 0:32-0:33 in both.

## 4. Captions (reconstructed)

**Reel A, Part 2**

- Hook: "Your weak foot isn't weak. Your other knee folds. [...] Easy save. You train your weak foot. Never the leg you stand on."
- Frame: "Three. Brake, lock, level."
- Fix 1: "One. Reverse Nordic. Kneel tall, lean back slow in one straight line, and come back. Six reps. That's a knee that holds your plant."
- Fix 2: "Two. One-leg calf. Up on your toes, all the way. Hold. Thirty seconds each leg. That's an ankle that won't give."
- Teaser: "Number three is where most players fall away and sky [it]. Right..."
- Pitch: "The Roadmap to Pro is my full plan: training, positions, strength, recovery, game day, the mental side."
- Fix 3: "Three. Hip airplane. On one leg, lean into a T. Open your hips, close them. Slow, five each leg. That keeps you over the ball."
- Payoff: "Same keeper. This time, it's [...]"
- CTA: "Comment ROADMAP and I'll send you the link."

**Reel B, Part 1**

- Hook: "Your weak foot isn't [weak]. Your other leg just can't stand."
- Problem: "When you shoot with your weak foot, your strong leg has [to plant] and balance. It has never done that job, so you [wobble] and the strike goes anywhere."
- Fix 1: "One. Plant and [hold]. Step in like you're going to plant, and freeze on one leg for three seconds. Ten reps."
- Fix 2: "Two. Shadow strikes. No ball. Slow. Arms out. And swing your weak foot through, slow. Ten reps."
- Teaser: "Number three is [where] most players [...] right."
- Pitch: "The Roadmap to Pro is my full plan for ballers. Training routines, strength and recovery, and the mental side. Launch discount. More than half off."
- Fix 3: "Three. Wall passes. Weak foot only, one touch. [Now] your plant leg knows its job."
- CTA: "And comment ROADMAP and I'll send you the link."

## 5. Measured numbers

Computed with code from the captions above (unclear words left out, so the counts are a floor).

| | Reel A | Reel B |
|---|---|---|
| Length | 56.0 s | 51.2 s |
| Caption words | 140 | 128 |
| Pace | 150 wpm (2.5 words/s) | 150 wpm (2.5 words/s) |
| Words in the first 6 s | about 24 | about 10 (hook is 2 s) |
| Words in the pitch | 17 | 25 |
| Audio | silent in the file | silent in the file |

- **Cuts:** automatic detection is unreliable here. At the 0.3 threshold it found 1 (A) and 2 (B) cuts, at 0.15 it found 10 and 5. The camera moves constantly inside one 3D scene. Counting by eye on the sheets, there is a new camera angle roughly every 2-4 s. Treat as an estimate.
- **Speech share, silences, first-word time:** not measurable (no audio).

## 6. Visual system

- **Look:** realistic-stylised 3D render of a stadium (blurred stands, striped grass, a goal, a grey wall board as the only prop). Not a real person filmed.
- **Cast:** one young male player model with brown hair, the same face in both reels, different kits (A: light blue, number 10, badge "FS"; B: neon yellow). A goalkeeper in a pink kit appears in A. No other people.
- **Camera:** low close-ups of the body part with a red line or ring on it (hook), a wide shot for the result, a side view for each drill, a back view for the strike. No handheld feel.
- **Captions:** top third, uppercase condensed bold sans, 1-2 lines, appear word by word. Problem words in red (WEAK, FOLDS, NEVER), solution words in neon lime (THE FIX ... HOLDS YOUR PLANT, the pitch list).
- **System tags:**
  - top-left mono label that changes by section: `WEAK FOOT · PART 2`, `THE PROBLEM`, `THE FIX · 01/03`
  - top-right three pips that tick as each fix completes
  - bottom-left mono chips that stack (`PLANT AND HOLD`, `FREEZE · ONE LEG`, `HOLD 3 SECONDS`, `10 REPS`), each ticked when done
  - a ring counter for seconds or reps
  - callout labels with angle numbers (e.g. 137°)
- **Palette:** near-black, neon lime, red for "wrong", white text.
- **Colour grade:** darkened frames in the hook and teaser, so the text reads.
- **Profile avatar:** black circle, gradient ring, italic `f`-like mark. The profile bio, grid and highlights were not in the recordings.

## 7. The business

- **Product:** e-book "THE ROADMAP TO PRO" (cover label "FLOW STATE BALLERS · E-BOOK"). Subtitle: "The full plan for new ballers: training, injury-smart routines, the mental game and how to get seen by clubs." Cover tagline "THINK LESS. WORK MORE." Badge "100 pages" (B only).
- **Cover contents list:** 12-week program in 3 phases; speed, strength and tendon work; before and after game routines; nerves, confidence, bouncing back; trials, highlight videos, clubs; printable trackers and test days.
- **Placement:** a mid-roll card at 0:32-0:41, between drill 2 and drill 3, in both reels. Chapters tick off one by one as they are named (A: 6 chips, B: 4 chips).
- **Pressure:** B adds "Launch discount, more than half off". No price is shown in either reel.
- **CTA:** comment keyword `ROADMAP`, link sent to the commenter. A holds the CTA for 3-4 s with the book image under it; B for about 2 s.

## 8. What carries over and what is theirs

- **Carries over (not protectable as such):** the 3-drill structure, the locked-third-drill gate, the mid-roll book card, the keyword CTA, the word-by-word caption pacing, the tag/chip/pip UI idea.
- **Theirs, do not copy:** the exact lines, the "Your weak foot isn't weak" series, the character and kits, the cover design and name, "Flow State Ballers", "Roadmap to Pro", the neon-lime plus black colour identity, the `FS` badge.

## 9. Open questions (two reels cannot settle these)

1. Is there a voiceover or music? Needs the original files with sound.
2. Plays, likes, post dates and posting rhythm for any reel.
3. Full captions, hashtags and cover choice.
4. Which tool renders the 3D scenes and animation (game engine, Blender, an AI tool).
5. The profile: bio, link, grid layout, highlights, name field.
6. What the DM with the link leads to: a sales page? price? Needed to match "the page".
7. Whether other series follow the same skeleton, or only this one.
