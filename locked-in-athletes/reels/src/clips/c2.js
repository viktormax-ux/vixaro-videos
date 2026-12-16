// Clip 2 · Hamstrings, Part 1. Runs go along +x (yaw +π/2); side cameras sit at +z and see the right leg.
let E, P, Q, ball, cones = [];
const RUNYAW = Math.PI / 2, V = 8.5, RATE = 13.5;
const LANE = -16, LZ = -9;  // flying-sprint lane: x = -16..14 along z = -9
const X0 = -34;             // hook and payoff sprints start here and stay inside the stadium
const L = (a, b, u) => a + (b - a) * u;
export function setup(e) {
  E = e; P = E.makePlayer(E.KITS.hero); Q = E.makePlayer(E.KITS.coach); ball = E.makeBall();
  // flying-sprint lane: start at 0, build-up to 20 m, flying zone 20–30 m (cyan)
  for (const x of [0, 10]) for (const z of [-1.1, 1.1]) cones.push(E.cone(x + LANE, z + LZ));
  for (const x of [20, 30]) for (const z of [-1.1, 1.1]) cones.push(E.cone(x + LANE, z + LZ, 0x00c8e6));
  E.marker(LANE + 20, LZ, 0.12, 2.2, 0x00E5FF); E.marker(LANE + 30, LZ, 0.12, 2.2, 0x00E5FF);
}

// back of the thigh, hip to knee
function ham(side, bad, op = 1) { return { a: E.jp(P, 'hp' + side, [0, -0.07, -0.09]), b: E.jp(P, 'hp' + side, [0, -0.36, -0.08]), bad, op, w: 9 }; }
const hamMid = side => E.jp(P, 'hp' + side, [0, -0.22, -0.09]);

const PULLED = { py: 0.88, plean: 0.12, slean: 0.32, hpL: 0.12, knL: 0.32, hpR: 0.1, knR: 1.35, anR: 0.3,
  shR: -0.55, elR: 0.7, shabR: 0.3, shL: 0.45, elL: 0.9, shabL: 0.35, hpitch: 0.3, hyaw: -0.35 };
// sprint state at top speed with a pull-up at time tp (seconds from the start of the run), or none
function sprint(s, tp = Infinity) {
  if (s < tp) return { x: V * s, ph: RATE * s, pose: E.run(RATE * s, 1.0, 0.2, 1.0) };
  const k = s - tp, d = (1 - Math.exp(-3 * k)) / 3;
  const ph = RATE * (tp + d), r = E.run(ph, 1.0 * (1 - Math.min(1, k / 0.6)), 0.2, 1.0);
  return { x: V * (tp + d), ph, pose: E.mix(r, PULLED, E.ease(k / 0.4)), pulled: true, k };
}
// accelerating run from standing: v(s) = vmax(1 - e^(-s/tau))
function accel(s, vmax = V, tau = 1.3) {
  if (s <= 0) return { x: 0, v: 0, ph: 0 };
  const x = vmax * (s - tau * (1 - Math.exp(-s / tau))), v = vmax * (1 - Math.exp(-s / tau));
  return { x, v, ph: 2.2 * x + 4 * s };
}
// kneeling Nordic: theta = forward lean of the straight body about the knees (0 = upright)
function nordic(th, catchU = 0) {
  const arms = E.mix({ shL: 0.35, shR: 0.35, elL: 1.9, elR: 1.9, shabL: 0.3, shabR: 0.3 }, { shL: th + 0.15, shR: th + 0.15, elL: 0.25, elR: 0.25, shabL: 0.15, shabR: 0.15 }, catchU);
  return { ...arms, py: 0.6, plean: th, slean: 0, hpL: 0, hpR: 0, knL: Math.PI / 2 - th, knR: Math.PI / 2 - th, anL: 0.25, anR: 0.25, hpitch: -0.15 * th };
}
// partner kneels behind and holds the ankles
const HOLD = { py: 0.6, plean: 0, hpL: 1.0, hpR: 1.0, knL: 2.57, knR: 2.57, anL: 0.25, anR: 0.25, slean: 0.8, shL: 0.85, shR: 0.85, elL: 0.1, elR: 0.1, shabL: 0.02, shabR: 0.02, hpitch: -0.45 };
// single-leg RDL on the right leg; h = hinge 0..1
function rdl(h) { const th = 1.3 * h;
  return { py: 0.93, plean: th, slean: 0.02, hpR: th + 0.12, knR: 0.28, anR: -0.16, hpL: 0, knL: 0.12, anL: 0.4, habL: 0.03,
    shL: th * 0.95, shR: th * 0.95, elL: 0.12, elR: 0.12, shabL: 0.1, shabR: 0.1, hpitch: -0.1 * h }; }

function pinXZ(A, joint, x, z) { const v = E.jp(A, joint); A.root.position.x += x - v.x; if (z !== undefined) A.root.position.z += z - v.z; A.root.updateMatrixWorld(true); }

export function chips(T) {
  return [
    { t: T.W('brakes', 'problem'), until: T.B('problem').end, txt: '× Brakes every stride', bad: 1 },
    { t: T.W('long', 'problem'), until: T.B('problem').end, txt: '× Never trained long', bad: 1 },
    { t: T.W('nordics', 'fix1'), until: T.B('fix1').end, txt: 'Nordic hamstring curl' },
    { t: T.W('two', 'fix1'), until: T.B('fix1').end, txt: '2 × 5 · twice a week' },
    { t: T.W('single', 'fix2'), until: T.B('fix2').end, txt: 'Single-leg RDL' },
    { t: T.W('three', 'fix2'), until: T.B('fix2').end, txt: '3 × 8 each side' },
    { t: T.W('short', 'fix3'), until: T.B('fix3').end, txt: 'Flying 10s · build up 20 m' },
    { t: T.W('fully', 'fix3'), until: T.B('fix3').end, txt: 'Full rest · 3 min' },
  ];
}
export function sfx(T) {
  const ev = []; const h = T.B('hook'), tp = T.W('pulls', 'hook') - h.start;
  ev.push({ t: h.start + tp + 0.05, type: 'thud' });
  return ev;
}

export function frame(t, E, T) {
  const O = { lines: [], glows: [], callouts: [], arrows: [] };
  const id = T.beats.find(b => t >= b.start && t < b.end)?.id || 'cta';
  const b = T.B(id), lt = t - b.start, ez = E.ease;
  Q.root.visible = false; ball.visible = true; E.focus(0, 0);

  if (id === 'hook') {
    const tp = T.W('pulls', 'hook') - b.start;
    const S = sprint(lt + 0.4, tp + 0.4); S.x += X0;
    E.place(P, S.x, 0, RUNYAW); E.pose(P, S.pose); E.ground(P);
    const bx = X0 + 3.0 + 7.9 * (lt + 0.4); ball.position.set(bx, 0.11, 0.15); ball.rotation.z = -bx * 4;
    const cx = S.x; E.cam([cx + 0.3, 1.25, 5.2], [cx + 0.42, 1.1, 0], 40); E.focus(cx, 0);
    const pw = T.W('pull', 'hook');
    if (t >= pw && !S.pulled) O.lines.push(ham('R', true, Math.min(1, (t - pw) / 0.2) * (0.6 + 0.4 * Math.sin(t * 18))));
    if (S.pulled) { O.lines.push(ham('R', true)); O.glows.push({ p: hamMid('R'), bad: true, r: 120 + 15 * Math.sin(t * 9), op: Math.min(1, S.k / 0.15) }); O.tint = 0.15 * ez(S.k / 0.3); }
    return O;
  }

  if (id === 'problem') {
    // slow motion top-speed running, then a freeze on "gives up"
    const tg = T.W('gives', 'problem'); const frozen = t >= tg; const tt = Math.min(t, tg) - b.start;
    const s = 0.22 * tt, x = V * s, ph = RATE * s;
    E.place(P, x, 0, RUNYAW); E.pose(P, E.run(ph, 1.0, 0.2, 1.0)); E.ground(P);
    ball.visible = false;
    E.cam([x - 0.3, 1.15, 3.9], [x + 0.25, 1.15, 0], 40); E.focus(x, 0);
    O.lines.push(ham('R', true, Math.min(1, lt / 0.4)));
    O.callouts.push({ p: hamMid('R'), text: 'Hamstring', bad: 1, dx: -120, dy: -260, op: Math.min(1, lt / 0.4) });
    const bw = T.W('brakes', 'problem');
    const hpR = -1.0 * Math.sin(ph); // right thigh forward amount
    if (t >= bw && hpR > 0.25) { const a = E.jp(P, 'anR'); O.arrows.push({ a, b: a.clone().add(E.V(-0.5 * Math.min(1, (hpR - 0.25) / 0.4), 0, 0)), bad: true }); }
    O.badge = frozen ? 'Freeze' : 'Slow-mo';
    if (frozen) { O.glows.push({ p: hamMid('R'), bad: true, r: 130 + 15 * Math.sin(t * 8), op: Math.min(1, (t - tg) / 0.2) }); O.tint = 0.12; }
    return O;
  }

  if (id === 'fix1') {
    // Nordic: kneel, feet held, lower slowly, catch, push back up
    ball.visible = false; Q.root.visible = true;
    const tl = T.W('lower', 'fix1'), tc = Math.max(tl + 2.6, T.W('can', 'fix1') + 0.3), tu = Math.max(tc + 0.6, T.W('two', 'fix1'));
    let th, cu = 0;
    if (t < tl) th = 0.04 * Math.sin(t * 2);
    else if (t < tc) th = 1.12 * ez((t - tl) / (tc - tl));
    else if (t < tu) { const k = ez((t - tc) / 0.35); th = L(1.12, 1.4, k); cu = k; }
    else { const k = ez((t - tu) / 1.1); th = L(1.4, 0, k); cu = 1 - ez((t - tu) / 0.5); }
    E.place(P, 0, 0, RUNYAW); E.pose(P, nordic(th, cu));
    const kn = E.jp(P, 'knR'); E.pin(P, 'knR', [0, 0.065, kn.z]);
    E.place(Q, -1.2, 0, RUNYAW); E.pose(Q, HOLD); E.ground(Q, 0.065);
    const an = E.jp(P, 'anR'); pinXZ(Q, 'hnR', an.x - 0.02);
    const u = lt / b.dur, tn = th / 1.4; E.cam([0.35 + 0.5 * tn + 0.2 * u, 1.25, L(5.3, 5.0, u)], [0.5 * tn, 0.72, 0], 44); E.focus(0, 0);
    if (t >= tl) { O.lines.push(ham('R', false, Math.min(1, (t - tl) / 0.3)));
      O.callouts.push({ p: hamMid('R'), text: 'Hamstrings working', dx: 120, dy: -280, op: Math.min(1, (t - tl) / 0.3) }); }
    const sw = T.W('slowly', 'fix1');
    if (t >= sw && t < tu) O.glows.push({ p: hamMid('R'), r: 120, op: Math.min(1, (t - sw) / 0.3) });
    if (t >= tc - 0.1 && t < tu + 0.6) O.callouts.push({ p: E.jp(P, 'hnR'), text: 'Catch with your hands', dx: -160, dy: 170, op: Math.min(1, (t - tc + 0.1) / 0.25) * (1 - ez((t - tu) / 0.3)) });
    return O;
  }

  if (id === 'fix2') {
    // single-leg RDL reps: down slowly, hold the stretch, squeeze up
    ball.visible = false;
    const th = T.W('hinge', 'fix2'), ts = Math.max(th + 1.5, T.W('stretch', 'fix2')), tq = Math.max(ts + 0.5, T.W('squeeze', 'fix2'));
    const per = 2.6; let h, rep = 0;
    if (t < th) h = 0;
    else if (t < tq) h = ez((t - th) / (ts - th));
    else if (t < tq + 0.9) h = 1 - ez((t - tq) / 0.9);
    else { const s = t - tq - 0.9; rep = 1 + Math.floor(s / per); const r = s - (rep - 1) * per; h = r < 1.3 ? ez(r / 1.3) : 1 - ez((r - 1.5) / 0.9); }
    if (t >= tq + 0.9) rep = Math.max(1, rep);
    E.place(P, 0, 0, RUNYAW); E.pose(P, rdl(h)); E.pin(P, 'anR', [0, E.ANK_Y, E.jp(P, 'anR').z]);
    const u = lt / b.dur; E.cam([L(2.0, 2.5, u), 1.35, L(3.4, 3.1, u)], [0.05, 0.95, 0], 40);
    if (t >= th) O.lines.push(ham('R', false, Math.min(1, (t - th) / 0.3)));
    if (h > 0.75) O.glows.push({ p: hamMid('R'), r: 110, op: (h - 0.75) / 0.25 });
    if (t >= ts && t < tq + 0.6) O.callouts.push({ p: hamMid('R'), text: 'Stretch', dx: -140, dy: -260, op: Math.min(1, (t - ts) / 0.25) * (1 - ez((t - tq) / 0.4)) });
    if (t >= th) O.ring = { n: Math.min(8, (t >= tq + 0.9 ? 1 : 0) + Math.floor(Math.max(0, t - tq - 0.9) / per)), label: 'reps' };
    if (O.ring && O.ring.n === 0) delete O.ring;
    return O;
  }

  if (id === 'teaser' || id === 'pitch') {
    // at the start of the sprint lane, cones behind
    ball.visible = false;
    E.place(P, LANE - 1.2, LZ, RUNYAW); E.pose(P, { py: 0.93, slean: 0.06 + Math.sin(t * 3) * 0.01, shL: 0.1, shR: 0.1, elL: 0.5, elR: 0.5, shabL: 0.15, shabR: 0.15, hpL: 0.05, hpR: -0.05 }); E.ground(P);
    const T0 = T.B('teaser').start, u = (t - T0) / (T.B('pitch').end - T0);
    const a = L(2.55, 3.55, u); E.cam([LANE - 1.2 + Math.cos(a) * 4.4, 1.45, LZ + Math.sin(a) * 4.4], [LANE - 0.6, 1.1, LZ], 40); E.focus(LANE, LZ);
    if (id === 'teaser') { O.tint = 0.3; O.glows.push({ p: E.V(LANE + 25, 0.1, LZ), bad: true, r: 90 + 10 * Math.sin(t * 7), sq: 0.45, op: 0.9 }); }
    return O;
  }

  if (id === 'fix3') {
    ball.visible = false;
    const r1 = b.start + 0.15, tf = T.W('fully', 'fix3'), r2 = tf + 1.3, z2 = Math.min(r2, T.W('exact', 'fix3') - 3.55); // run 2 hits the zone on "exact"
    let s, runN;
    if (t < tf + 0.15) { s = t - r1; runN = 1; } else if (t < r2) { s = -1; runN = 0; } else { s = t - z2; runN = 2; }
    let x, A;
    if (runN === 0) { // rest at the start line
      x = LANE - 1.2; E.place(P, x, LZ, RUNYAW); E.pose(P, { py: 0.93, slean: 0.1, shL: -0.3, shR: -0.3, elL: 1.9, elR: 1.9, shabL: 0.75, shabR: 0.75, hpitch: 0.1 }); E.ground(P);
      E.cam([LANE - 4.6, 2.6, LZ + 2.2], [LANE + 12, 0.4, LZ - 0.2], 40); E.focus(LANE + 4, LZ);
      O.ring = { n: 3, label: 'min rest' };
      return O;
    }
    A = accel(s); x = LANE - 1.2 + A.x;
    const pose = E.mix({ py: 0.93, slean: 0.12, shL: 0.1, shR: 0.1, elL: 1.4, elR: 1.4 }, E.run(A.ph, L(0.5, 1.0, A.v / V), L(0.45, 0.2, A.v / V), 1.0), ez(s / 0.25));
    E.place(P, x, LZ, RUNYAW); E.pose(P, pose); E.ground(P);
    const inZone = x >= LANE + 20 && x <= LANE + 30.5;
    if (runN === 1 && x < LANE + 15) { // overview down the lane
      E.cam([LANE - 3.2, 2.2, LZ + 1.5], [LANE + 11, 0.5, LZ - 0.2], 40); E.focus(LANE + 6, LZ);
      O.callouts.push({ p: E.V(LANE + 10, 0.05, LZ + 1.9), text: 'Build up · 20 m', at: 1, op: 1 });
      O.callouts.push({ p: E.V(LANE + 25, 0.05, LZ + 1.9), text: 'Flying 10 m', at: 1, op: 1 });
    } else { // side tracking
      E.cam([x + 0.1, 1.25, LZ + 5.2], [x + 0.55, 1.1, LZ], 40); E.focus(x, LZ);
      if (inZone) { O.lines.push(ham('R', false)); O.glows.push({ p: hamMid('R'), r: 115, op: 0.9 }); O.badge = 'Top speed'; }
    }
    return O;
  }

  // payoff + cta: the hook again, no pull-up; he passes the spot and reaches the ball
  const s = t - T.B('payoff').start + 0.4;
  const tpHook = T.W('pulls', 'hook') - T.B('hook').start + 0.4, spot = X0 + V * tpHook + 0.6;
  const S = sprint(s); S.x += X0;
  E.place(P, S.x, 0, RUNYAW); E.pose(P, S.pose); E.ground(P);
  let bx = X0 + 3.0 + 7.9 * s; if (bx < S.x + 0.75) bx = S.x + 0.75 + 0.2 * Math.abs(Math.sin(s * 3));
  ball.position.set(bx, 0.11, 0.15); ball.rotation.z = -bx * 4;
  E.cam([S.x + 0.3, 1.25, 5.2], [S.x + 0.42, 1.1, 0], 40); E.focus(S.x, 0);
  O.glows.push({ p: E.V(spot, 0.02, 0), bad: S.x < spot, r: 120, sq: 0.35, op: 0.85 });
  if (id === 'payoff') O.lines.push(ham('R', false, Math.min(1, lt / 0.3)));
  return O;
}
