"""Writes src/60-trackers.html: Part 6 (Test Day, results, goals, 12 weekly logs, match diary).

The weekly sheets repeat, so they are generated here instead of written by hand.
Run from the book folder:  python3 tools/trackers.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "60-trackers.html"

# Week focus and "won the week" lines, kept in step with 1.7 Week by week (src/10-plan.html).
WEEKS = [
    ("Build", "Learn the moves. Bodyweight only.", "You did 4 of your planned sessions and logged them."),
    ("Build", "Own the range.", "No exercise felt like a fight with your form."),
    ("Build", "First load.", "Every session finished with two reps in the tank."),
    ("Build", "Lighter week + Test Day 2.", "You tested fresh and wrote every number down."),
    ("Sharpen", "New sessions.", "You learned the new moves without pain."),
    ("Sharpen", "Faster.", "Your flying 10 felt smoother than week 5."),
    ("Sharpen", "The hardest week.", "You got through it and still slept 8+ hours."),
    ("Sharpen", "Lighter week + Test Day 3.", "At least two test numbers improved on Test Day 2."),
    ("Perform", "Game speed.", "Every jump in the pairs was your best jump."),
    ("Perform", "Decisions.", "You spotted one thing to fix in your film and fixed it."),
    ("Perform", "Peak.", "You felt fast in your match this week."),
    ("Perform", "Taper + Test Day 4.", "You beat your Test Day 1 numbers."),
]
DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]

TESTS = [
    ("10 m sprint", "Cones at 0 and 10 m, measured with a tape. Phone filming the finish line in slow motion.",
     "Start from a still split stance, front foot on the line. Time from first movement to chest over the line (page {{pg:p2-speed}}). 3 runs, 2–3 min rest.", "Best (s)"),
    ("30 m sprint", "Cones at 0 and 30 m. Phone at the finish.",
     "Same start as the 10 m. Run through the line, don't dip early. 2 runs, 3 min rest.", "Best (s)"),
    ("Standing long jump", "A line on grass or a sports floor. Tape measure.",
     "Both feet behind the line, swing the arms, jump forward and stick the landing. Measure to the back of the nearest heel. 3 jumps.", "Best (cm)"),
    ("Single-leg hop", "Same line and tape.",
     "Stand on one leg, hop forward as far as you can, land on the same leg and hold 2 seconds. 3 each leg. A landing you can't hold doesn't count.", "Best L/R (cm)"),
    ("5-10-5 shuttle", "Three cones in a line, 5 m apart. Phone filming the middle cone from the side.",
     "Start at the middle. Sprint 5 m to one side and touch the line, 10 m to the other side and touch, 5 m back through the middle. Twice each way.", "Best (s)"),
    ("Wall passes", "A solid wall, a line 2 m away, a timer.",
     "30 seconds passing against the wall with one foot only, from behind the line. Count clean passes. Then the other foot.", "Count L/R"),
    ("Juggling", "A ball. Any surface.",
     "Keep-ups, any part of the body except arms and hands. 3 attempts.", "Best run"),
    ("Side plank", "A mat. A timer.",
     "Good-form side plank (page {{pg:ex-sideplank}}), hips high, until your form breaks. Stop at 120 s.", "L/R (s)"),
    ("Copenhagen hold", "A bench or sofa. A timer.",
     "Short-lever Copenhagen (page {{pg:ex-copen}}), knee on the bench, until your form breaks. Stop at 60 s.", "L/R (s)"),
    ("Knee-to-wall", "A wall and a tape measure.",
     "As on page {{pg:ex-ankle}}. The furthest toe-to-wall distance where the knee still touches with the heel down.", "L/R (cm)"),
]

RESULT_ROWS = [
    ("Date", ""), ("Height", "cm"), ("10 m sprint", "s"), ("30 m sprint", "s"), ("Standing long jump", "cm"),
    ("Single-leg hop · left", "cm"), ("Single-leg hop · right", "cm"), ("5-10-5 shuttle", "s"),
    ("Wall passes · left foot", "in 30 s"), ("Wall passes · right foot", "in 30 s"), ("Juggling", "best"),
    ("Side plank · left", "s"), ("Side plank · right", "s"), ("Copenhagen · left", "s"), ("Copenhagen · right", "s"),
    ("Knee-to-wall · left", "cm"), ("Knee-to-wall · right", "cm"),
]


def opener():
    return """<!-- ===================== PART 6 OPENER ===================== -->
<div class="full opener">
  <svg class="bgfx" viewBox="0 0 210 297" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><rect width="210" height="297" fill="#0B0D10"/><g fill="none" stroke="#16252e" stroke-width=".5"><line x1="30" y1="140" x2="180" y2="140"/><line x1="30" y1="160" x2="180" y2="160"/><line x1="30" y1="180" x2="180" y2="180"/><line x1="30" y1="200" x2="180" y2="200"/><line x1="30" y1="220" x2="180" y2="220"/><line x1="60" y1="130" x2="60" y2="230"/></g></svg>
  <div class="num">06</div>
  <div class="in">
    <div class="kick">PART 06</div>
    <h1 data-toc="p6">Trackers and <em>test days</em></h1>
    <p class="deck">What gets written down gets done. Test yourself before you start and every four weeks, log every week, and keep a diary of every match. In 12 weeks you'll have proof of how far you've come.</p>
  </div>
  <div class="inpart"><div class="lab">IN THIS PART</div>
    <ol><li><span>6.1</span>Test Day</li><li><span>6.2</span>Test Day results</li><li><span>6.3</span>Your goals</li><li><span>6.4</span>How to use the weekly log</li><li><span>6.5</span>Weekly logs, weeks 1–12</li><li><span>6.6</span>Match diary</li></ol>
  </div>
</div>
"""


def test_day():
    rows = "\n".join(
        f'    <tr><td class="ex">{i}. {n}</td><td>{setup}</td><td>{how}</td><td class="mono" style="white-space:normal">{rec}</td></tr>'
        for i, (n, setup, how, rec) in enumerate(TESTS, 1))
    return f"""
<!-- ===================== 6.1 TEST DAY ===================== -->
<section>
  <div class="kicker">6.1 · Before week 1, then weeks 4, 8 and 12</div>
  <h2 data-toc="p6-test">Test <em>Day</em></h2>
  <p class="lead">Ten simple tests, about an hour, almost no equipment. Do Test Day 1 before you start the plan, then at the end of weeks 4, 8 and 12. Write every number on the results sheet (page {{{{pg:p6-results}}}}).</p>
  <h3>The rules that make the numbers mean something</h3>
  <ul>
    <li><b>Same everything:</b> same place, same surface, same shoes, same time of day, same order. Otherwise you're measuring the weather, not yourself.</li>
    <li><b>Fresh:</b> no hard training the day before. Eat and sleep as you would before a match.</li>
    <li><b>Warm up first:</b> the full 12-minute warm-up (page {{{{pg:p2-warm}}}}), plus a couple of practice runs before the sprints.</li>
    <li><b>Order:</b> mobility first, then sprints, jumps, shuttle, ball tests, and the holds last, when you're already tired.</li>
    <li><b>Best effort, good form:</b> a rep with bad form doesn't count. A test that hurts (not just hard, but pain) stops there.</li>
    <li><b>Measure your height</b> too, every Test Day, against the same wall. Growing fast? Read page {{{{pg:p2-load}}}} again.</li>
  </ul>
  <table class="t split">
    <tr><th style="width:30mm">Test</th><th style="width:40mm">Set-up</th><th>How</th><th style="width:22mm">Record</th></tr>
{rows}
  </table>
  <div class="tip"><span class="lab">Comparing left and right</span><p>For the single-leg hop, side plank, Copenhagen and knee-to-wall, look at the difference between your two sides. If one side is more than about 10% worse, give it one extra set of the matching single-leg exercise in every session until the next Test Day.</p></div>
  <div class="why"><span class="lab">Only compare with yourself</span><p>You'll find “normal” scores for your age online. Ignore them. Players grow at different times, test on different surfaces and time things differently. The only comparison that means anything is you, now, against you on Test Day 1.</p></div>
</section>
"""


def results():
    head = '<tr><th style="width:46mm">Test</th><th style="width:18mm">Unit</th><th>Test 1<br>before wk 1</th><th>Test 2<br>week 4</th><th>Test 3<br>week 8</th><th>Test 4<br>week 12</th><th>Change<br>1 → 4</th></tr>'
    rows = "\n".join(f'    <tr><td class="day" style="width:46mm">{n}</td><td class="day" style="width:18mm;font-weight:500">{u}</td><td></td><td></td><td></td><td></td><td></td></tr>'
                     for n, u in RESULT_ROWS)
    return f"""
<!-- ===================== 6.2 RESULTS ===================== -->
<section class="sheet">
  <div class="kicker">6.2 · Print me</div>
  <h2 data-toc="p6-results">Test Day <em>results</em></h2>
  <p>Write the best result of each test. Circle the numbers that improved.</p>
  <table class="log res">
    {head}
{rows}
  </table>
  <div class="field" style="margin-top:5mm">The number I'm proudest of after Week 12</div>
  <div class="lines"><div></div></div>
</section>
"""


def goals():
    perf = "\n".join('    <tr><td></td><td></td><td></td></tr>' for _ in range(3))
    proc = "\n".join('    <li>&nbsp;</li>' for _ in range(4))
    return f"""
<!-- ===================== 6.3 GOALS ===================== -->
<section class="sheet goals">
  <div class="kicker">6.3 · Fill me in before week 1</div>
  <h2 data-toc="p6-goals">Your <em>goals</em></h2>
  <p>Three levels of goal (page {{{{pg:p4-goals}}}}). Write them in pencil: it's fine to change them.</p>
  <div class="field">My big goal: where I want football to take me</div>
  <div class="lines"><div></div><div></div></div>
  <div class="field">Outcome goal for this season</div>
  <div class="lines"><div></div></div>
  <div class="field" style="margin-bottom:2mm">Performance goals for week 12</div>
  <table class="log">
    <tr><th style="width:70mm">Test or skill</th><th>Now (Test Day 1)</th><th>Target (Week 12)</th></tr>
{perf}
  </table>
  <div class="field" style="margin-top:5mm">Process goals: what I'll do every week</div>
  <ul class="check lines-check">
{proc}
  </ul>
  <div class="field">If–then plans</div>
  <div class="lines"><div>If</div><div>If</div><div>If</div></div>
  <div class="field">Why this matters to me</div>
  <div class="lines"><div></div><div></div></div>
  <div class="two" style="margin-top:6mm">
    <div><div class="field">Signed</div><div class="lines"><div></div></div></div>
    <div><div class="field">Date</div><div class="lines"><div></div></div></div>
  </div>
</section>
"""


def log_howto():
    return """
<!-- ===================== 6.4 HOW TO LOG ===================== -->
<section class="chapter">
  <div class="kicker">6.4 · Two minutes a day</div>
  <h2 data-toc="p6-log">How to use the <em>weekly log</em></h2>
  <p class="lead">Fill in one line every evening. It takes two minutes. At the end of the week, add it up and fill in the boxes at the bottom. Over 12 weeks, this is what shows you (and your coach) what's working.</p>
  <table class="t">
    <tr><th style="width:30mm">Column</th><th>What to write</th></tr>
    <tr><td class="ex">Sessions</td><td>Everything you did that day: team training, match, Strength A or B, Speed, Ball, Recovery, PE at school, or “rest”.</td></tr>
    <tr><td class="ex">Min</td><td>Total minutes of activity that day.</td></tr>
    <tr><td class="ex">Hard</td><td>How hard the whole day felt, from 1 (very, very easy) to 10 (the hardest thing you've ever done). Rate it about 30 minutes after you finish.</td></tr>
    <tr><td class="ex">Load</td><td>Hard × minutes (page {{pg:p2-load}}). Add up the week at the bottom.</td></tr>
    <tr><td class="ex">Sleep</td><td>Hours of sleep the night before.</td></tr>
    <tr><td class="ex">Pain</td><td>Any pain, from 0 (none) to 10, and where. Use the pain rule (page {{pg:rules}}).</td></tr>
    <tr><td class="ex">Notes</td><td>Anything useful: a new weight, a personal best, feeling ill, exams, a self-talk swap.</td></tr>
  </table>
  <h3>An example day</h3>
  <table class="log">
    <tr><th style="width:13mm">Day</th><th>Sessions</th><th style="width:12mm">Min</th><th style="width:12mm">Hard</th><th style="width:14mm">Load</th><th style="width:12mm">Sleep</th><th style="width:14mm">Pain</th><th style="width:44mm">Notes</th></tr>
    <tr><td class="day">TUE</td><td class="hand">Team training + Strength A (short)</td><td class="hand">110</td><td class="hand">6</td><td class="hand">660</td><td class="hand">8.5</td><td class="hand">2 · L knee</td><td class="hand">Split squat +2 kg. Knee fine by the end.</td></tr>
  </table>
  <h3>Reading your week</h3>
  <ul>
    <li><b>Load much higher than last week?</b> Especially after a break, that's a spike. Make next week a little easier.</li>
    <li><b>Sleep under 8 hours on most nights?</b> Fix that before adding anything else (page {{pg:p2-sleep}}).</li>
    <li><b>Pain at 3 or more two days in a row</b>, in the same place? Change the exercise, and tell a parent or coach.</li>
  </ul>
  <div class="tip"><span class="lab">Prefer your phone?</span><p>Copy the columns into a notes app or a spreadsheet. The format doesn't matter. Writing it down every day does.</p></div>
</section>
"""


def week(n, phase, focus, won):
    rows = "\n".join(
        f'    <tr><td class="day">{d}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>' for d in DAYS)
    toc = ' data-toc="p6-w1"' if n == 1 else ""
    return f"""
<section class="sheet wk">
  <div class="kicker">6.5 · Weekly log · {phase}</div>
  <h2{toc}>Week <em>{n:02d}</em></h2>
  <div class="wkbar"><div><span class="lab">Focus</span>{focus}</div><div><span class="lab">You've won the week if…</span>{won}</div></div>
  <table class="log tall">
    <tr><th style="width:13mm">Day</th><th>Sessions</th><th style="width:12mm">Min</th><th style="width:12mm">Hard</th><th style="width:14mm">Load</th><th style="width:12mm">Sleep</th><th style="width:14mm">Pain</th><th style="width:40mm">Notes</th></tr>
{rows}
    <tr class="tot"><td class="day">TOTAL</td><td>Sessions planned ____ done ____</td><td></td><td></td><td></td><td>avg</td><td></td><td>Last week's load:</td></tr>
  </table>
  <div class="boxes">
    <div class="box"><div class="lab">Confidence bank: my best moments this week</div></div>
    <div class="box"><div class="lab">One thing to fix next week</div></div>
  </div>
  <div class="wkfoot"><span>Won the week?</span><span class="tick">YES</span><span class="tick">NOT YET</span></div>
</section>
"""


def diary_entry(k):
    return f"""
  <div class="match">
    <table class="log mhead">
      <tr><th>Match</th><th>Date</th><th>Opponent</th><th>Result</th><th>Minutes</th><th>Position</th></tr>
      <tr><td class="day">{k:02d}</td><td></td><td></td><td></td><td></td><td></td></tr>
    </table>
    <div class="mrow"><span>Nerves before (1–10) ______</span><span>Sleep the night before ______ h</span><span>My game (1–10) ______</span></div>
    <div class="mboxes">
      <div class="box"><div class="lab">What went well</div></div>
      <div class="box"><div class="lab">One thing to fix</div></div>
      <div class="box"><div class="lab">Coach's feedback · how I felt</div></div>
    </div>
  </div>"""


def diary(pages=6):
    out = ["""
<!-- ===================== 6.6 MATCH DIARY ===================== -->"""]
    k = 1
    for p in range(pages):
        head = ('  <div class="kicker">6.6 · Three lines after every match</div>\n  <h2 data-toc="p6-diary">Match <em>diary</em></h2>\n'
                '  <p>After every game, before bed: one thing that went well, one thing to fix, how you felt. Then close the book and leave the game there.</p>'
                if p == 0 else '  <div class="kicker">6.6 · Match diary</div>')
        entries = "".join(diary_entry(k + i) for i in range(2))
        k += 2
        out.append(f'<section class="sheet diary">\n{head}{entries}\n</section>')
    return "\n".join(out) + "\n"


def main():
    html = [opener(), test_day(), results(), goals(), log_howto()]
    html += [week(i + 1, *w) for i, w in enumerate(WEEKS)]
    html.append(diary())
    OUT.write_text("".join(html), encoding="utf-8")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
