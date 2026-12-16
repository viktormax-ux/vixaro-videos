// Clip 3 · Speed, Part 1 (first step). Runs go along +x (yaw +π/2): the hero runs at z = +0.6, the opponent at z = -0.6.
let E, P, R, M, ball, wallG;
const RUNYAW = Math.PI / 2, VMAX = 8.3, HZ = 0.6, RZ = -0.6;
const L = (a, b, u) => a + (b - a) * u;
export function setup(e) {
  E = e; P = E.makePlayer(E.KITS.hero); R = E.makePlayer(E.KITS.red); M = E.makePlayer({ ...E.KITS.hero, num: '10' }); ball = E.makeBall();
  wallG = E.wall(0, 0, Math.PI / 2, 1.3, 2.2); wallG.children[0].material.color.set(0x56616c);
}
// lean the whole body forward (towards +x) about the ground point under it
function lean(A, a) { A.root.rotation.order = 'ZYX'; A.root.rotation.z = -a; A.root.updateMatrixWorld(true); }
// accelerating run from standing: v(s) = vmax(1 - e^(-s/tau))
function accel(s, tau, vmax = VMAX, stop = Infinity, k = 0.3) {
  if (s <= 0) return { x: 0, v: 0, ph: 0 };
  const f = q => ({ x: vmax * (q - tau * (1 - Math.exp(-q / tau))), v: vmax * (1 - Math.exp(-q / tau)), ph: 2.3 * vmax * (q - tau * (1 - Math.exp(-q / tau))) + 3.5 * q });
  if (s <= stop) return f(s);
  const a = f(stop), d = s - stop, e = Math.exp(-k * d), x = a.x + a.v * (1 - e) / k;
  return { x, v: a.v * e, ph: a.ph + 2.3 * (x - a.x) + 3.5 * d };
}
// the through pass from the midfielder at x = -9; s = seconds since the pass
const passX = s => s <= 0 ? -9 : -9 + 28 * (1 - Math.exp(-0.6 * s));
let X0 = 0;   // where the race starts: 0 in the hook, further back for fix 3 so the long run stays inside the stadium
// a runner: delay before moving, tau, lane, how hard they lean when they go
function runner(A, s, delay, tau, z, leanGo, from = null, stop = Infinity, ks = 0.3) {
  const k = s - delay, a = accel(k, tau, VMAX, stop - delay, ks);
  const ready = { py: 0.93, slean: 0.05, shL: 0.12, shR: 0.12, elL: 0.9, elR: 0.9, shabL: 0.14, shabR: 0.14, hpL: 0.08, hpR: -0.02, knL: 0.12, knR: 0.12 };
  E.place(A, X0 + a.x, z, RUNYAW);
  if (k <= 0) { E.pose(A, ready); E.ground(A); return a; }
  E.pose(A, E.mix(from || ready, E.run(a.ph, L(0.55, 1.0, a.v / VMAX), 0.06, 1.0), E.ease(k / 0.2)));
  lean(A, leanGo * (1 - a.v / VMAX) + 0.08); E.ground(A);
  return a;
}
// upright starter: a reaching first step, then a slow build-up
function uprightRunner(A, s, z) {
  const reachT = 0.45;
  const reach = u => ({ py: 0.93, slean: -0.04, hpL: L(0.08, 0.8, u), knL: L(0.12, 0.6 - 0.45 * u, u), anL: -0.25 * u, hpR: -0.08 * u, knR: 0.12, shL: -0.3 * u, shR: 0.4 * u, elL: 0.9, elR: 0.9, shabL: 0.14, shabR: 0.14 });
  if (s < reachT) { E.place(A, X0, z, RUNYAW); E.pose(A, reach(E.ease(s / reachT))); E.ground(A); return { x: 0, v: 0 }; }
  return runner(A, s, reachT, 1.35, z, 0.1, reach(1));
}
// where a runner catches the pass (first s with runner x + 0.7 >= ball x)
function catchTime(delay, tau) { for (let s = 0.5; s < 8; s += 0.01) if (accel(s - delay, tau).x + 0.7 >= passX(s)) return s; return 8; }
function drawBall(s, winnerX, winnerZ, cs) {
  let x = X0 + passX(s), z = winnerZ - Math.sign(winnerZ) * 0.25;
  if (s >= cs) x = X0 + winnerX + 0.7 + 0.25 * Math.abs(Math.sin((s - cs) * 3));
  ball.position.set(x, 0.11, z); ball.rotation.z = -x * 4;
}
function passer(s) { // midfielder at x = -9 plays the pass at s = 0
  E.place(M, X0 - 9.6, -0.35, RUNYAW); const u = E.ease((s + 0.35) / 0.3), v = E.ease((s - 0.05) / 0.4);
  E.pose(M, { py: 0.92, slean: 0.12, hpL: 0.1, knL: 0.25, hpR: L(-0.6 * u, 0.9, v), knR: L(1.0 * u, 0.2, v), shL: 0.5, shR: -0.3, elL: 0.6, elR: 0.6, shabL: 0.45, shabR: 0.3 }); E.ground(M);
}
const RDELAY = 0.65;   // the opponent goes half a second after the hero in the fix-3 race
// race clock for fix 3 + payoff + cta: slow motion from the pass until the end of fix 3, then real time
function raceT(t, T) {
  const tP = T.W('read', 'fix3') - 0.15, tW = T.W('watching', 'fix3') + 0.2, fe = T.B('fix3').end;
  const rate = Math.min(0.6, Math.max(0.2, RDELAY / Math.max(0.1, tW - tP)));
  if (t < tP) return t - tP; if (t < fe) return (t - tP) * rate; return (fe - tP) * rate + (t - fe);
}
const lineHH = (A, bad, op = 1) => ({ a: E.jp(A, 'anR', [0, -0.07, -0.08]), b: E.jp(A, 'hd', [0, 0.2, 0]), bad, op, w: 8 });

export function chips(T) {
  return [
    { t: T.W('straight', 'problem'), until: T.B('problem').end, txt: '× Upright', bad: 1 },
    { t: T.W('reach', 'problem'), until: T.B('problem').end, txt: '× Foot lands in front', bad: 1 },
    { t: T.W('brake', 'problem'), until: T.B('problem').end, txt: '× Brakes every step', bad: 1 },
    { t: T.W('fall', 'fix1'), until: T.B('fix1').end, txt: 'Lean from the ankles' },
    { t: T.W('four', 'fix1'), until: T.B('fix1').end, txt: 'Falling starts · 4 × 10 m' },
    { t: T.W('reach', 'fix2'), until: T.B('fix2').end, txt: '× Don’t reach', bad: 1 },
    { t: T.W('three', 'fix2'), until: T.B('fix2').end, txt: 'Wall drill · 3 × 3 switches' },
    { t: T.W('scan', 'fix3'), until: T.B('fix3').end, txt: 'Scan before the pass' },
    { t: T.W('moving', 'fix3'), until: T.B('fix3').end, txt: 'Move on the pass' },
  ];
}
function realT(sr, T) { // inverse of raceT for s >= 0
  const fe = T.B('fix3').end, se = raceT(fe - 1e-6, T); if (sr >= se) return fe + (sr - se);
  const tP = T.W('read', 'fix3') - 0.15; return tP + sr / (se / (fe - tP));
}
export function sfx(T) {
  const h = T.B('hook'), tP = T.W('read', 'fix3') - 0.15;
  return [{ t: h.start + catchTime(0.1, 1.0) - 0.35, type: 'kick' },
    { t: tP, type: 'kick' }, { t: realT(catchTime(0.15, 1.0), T), type: 'kick' }];
}

export function frame(t, E, T) {
  const O = { lines: [], glows: [], callouts: [], arrows: [] };
  const id = T.beats.find(b => t >= b.start && t < b.end)?.id || 'cta';
  const b = T.B(id), lt = t - b.start, ez = E.ease;
  for (const A of [P, R, M]) { A.root.rotation.order = 'ZYX'; A.root.rotation.z = 0; A.root.visible = true; }
  wallG.visible = false; ball.visible = true; E.focus(0, 0);

  if (id === 'hook') {
    // the race: the opponent leans and goes, the hero stands up and reaches
    X0 = 0; const s = lt + 0.35; passer(s);
    const r = runner(R, s, 0.1, 1.0, RZ, 0.55), h = uprightRunner(P, s, HZ);
    const cs = catchTime(0.1, 1.0); drawBall(s, r.x, RZ, cs);
    E.cam([h.x - 3.9, 2.1, 1.7], [Math.max(h.x + 2.5, r.x + 0.5), 0.9, -0.1], 40); E.focus((h.x + r.x) / 2, 0);
    const fw = T.W('first', 'hook');
    if (t >= fw) O.glows.push({ p: E.jp(P, 'anL', [0, -0.03, 0.08]), bad: true, r: 80 + 8 * Math.sin(t * 9), op: Math.min(1, (t - fw) / 0.2) });
    return O;
  }

  if (id === 'problem') {
    // slow replay of the upright start, side on
    X0 = 0; M.root.visible = false; ball.visible = false;
    const tr = T.W('reach', 'problem'), tb = T.W('brake', 'problem'), tm = T.W('time', 'problem');
    const land = Math.max(tr + 1.2, tb - 0.1);
    let s;
    if (t < tr) s = 0; else if (t < land) s = 0.45 * ez((t - tr) / (land - tr)); else if (t < tm) s = 0.45; else s = 0.45 + 0.35 * (t - tm);
    const h = uprightRunner(P, s, 0);
    E.place(R, -40, RZ, RUNYAW);
    if (t >= tm) { runner(R, 0.9 + 1.0 * (t - tm), 0, 1.0, -1.2, 0.5); R.root.position.x -= 4; }
    E.cam([0.5 + h.x, 1.2, 4.4], [0.45 + h.x, 1.12, 0], 40); E.focus(0, 0);
    if (t < tr + 0.3) { const op = Math.min(1, lt / 0.3); O.lines.push(lineHH(P, true, op)); O.callouts.push({ p: E.jp(P, 'hd', [0, 0.15, 0]), text: 'Upright', bad: 1, dx: 150, dy: -120, op }); }
    if (t >= tr && t < land + 0.2) { const a = E.jp(P, 'anL', [0, -0.05, 0.12]); O.arrows.push({ a: a.clone().add(E.V(-0.1, 0, 0)), b: a.clone().add(E.V(0.45, 0, 0)), bad: true, op: Math.min(1, (t - tr) / 0.2) }); }
    if (t >= land - 0.1) { const a = E.jp(P, 'anL', [0, -0.06, 0.12]); const op = Math.min(1, (t - land + 0.1) / 0.2) * (1 - ez((t - tm) / 0.3));
      O.callouts.push({ p: a, text: 'Lands in front', bad: 1, dx: 120, dy: -200, op });
      if (t >= tb) O.arrows.push({ a: a.clone().add(E.V(0.1, 0.02, 0)), b: a.clone().add(E.V(-0.45, 0.25, 0)), bad: true, op: op * Math.min(1, (t - tb) / 0.2) }); }
    O.badge = t < tm ? 'Slow-mo' : false;
    return O;
  }

  if (id === 'fix1') {
    // falling starts: stand tall, fall from the ankles in one line, then go
    X0 = 0; R.root.visible = false; M.root.visible = false; ball.visible = false;
    const tf = T.W('fall', 'fix1'), tg = Math.max(tf + 2.0, T.W('go', 'fix1')), t2 = Math.max(tg + 2.6, T.W('four', 'fix1')), tg2 = t2 + 0.9;
    const rep2 = t >= t2, t0 = rep2 ? t2 : tf, go = rep2 ? tg2 : tg;
    const tall = { py: 0.95, slean: 0, shL: 0.25, shR: 0.25, elL: 1.3, elR: 1.3, shabL: 0.12, shabR: 0.12, hpL: 0.02, hpR: 0.02, knL: 0.04, knR: 0.04, anL: 0.1, anR: 0.1 };
    let x = 0, a = 0;
    if (t < go) { a = t < t0 ? 0 : 0.42 * ez((t - t0) / (go - t0)) ** 1.6;
      E.place(P, 0, 0, RUNYAW); E.pose(P, tall); lean(P, a); E.pin(P, 'anR', [0, E.ANK_Y, E.jp(P, 'anR').z]);
    } else { const k = t - go, A = accel(k, 0.9); x = A.x;
      E.place(P, x, 0, RUNYAW); E.pose(P, E.mix(tall, E.run(A.ph + 1.2, L(0.7, 1.0, A.v / VMAX), 0.04, 1.0), ez(k / 0.12)));
      lean(P, 0.42 * (1 - A.v / VMAX) + 0.08); E.ground(P); }
    const cx = Math.max(0.3, x + 0.3);
    E.cam([cx + 0.1, 1.2, 4.6], [cx + 0.2, 1.1, 0], 40); E.focus(cx, 0);
    const th = T.W('head', 'fix1');
    if (t >= th && t < go + 0.35) O.lines.push(lineHH(P, false, Math.min(1, (t - th) / 0.25)));
    if (t >= th && t < go) O.callouts.push({ p: E.jp(P, 'hd', [0, 0.18, 0]), text: 'Head to heel', dx: 160, dy: -110, op: Math.min(1, (t - th) / 0.25) });
    if (t >= tg + 0.3) O.ring = { n: rep2 && t >= tg2 + 0.3 ? 2 : 1, label: 'reps' };
    return O;
  }

  if (id === 'fix2') {
    // wall drill: lean into the wall, drive a knee, punch the foot down behind you, switch
    X0 = 0; R.root.visible = false; M.root.visible = false; ball.visible = false; wallG.visible = true;
    const LEAN = 0.68;
    const stance = { an: -LEAN + 0.35 }, base = { py: 0.95, slean: 0, shL: 2.2, shR: 2.2, elL: 0.15, elR: 0.15, shabL: 0.12, shabR: 0.12, hpitch: 0.35 };
    const up = { hp: 1.55, kn: 1.75, an: -0.35 }, down = { hp: 0, kn: 0.05, an: stance.an };
    const leg = (k, q) => ({ ['hp' + k]: q.hp, ['kn' + k]: q.kn, ['an' + k]: q.an });
    const mixQ = (a, c, u) => ({ hp: L(a.hp, c.hp, u), kn: L(a.kn, c.kn, u), an: L(a.an, c.an, u) });
    const td = T.W('drive', 'fix2'), tp = T.W('punch', 'fix2'), tt = T.W('three', 'fix2');
    // switches: one at "punch", then three quick ones from "three"
    const sw = [tp + 0.15, tt + 0.5, tt + 1.25, tt + 2.0];
    let n = 0; for (const s of sw) if (t >= s) n++;
    let u = 0; const cur = sw.find(s => t >= s && t < s + 0.22); if (cur !== undefined) u = ez((t - cur) / 0.22);
    const lUp = t >= td ? ez((t - td) / 0.3) : 0;
    // which leg is up: L before the first switch, then alternate
    const upIsL = n % 2 === 0;
    let qL, qR;
    if (cur !== undefined) { const fromL = (n - 1) % 2 === 0; // during the switch the up leg goes down, the other comes up
      qL = fromL ? mixQ(up, down, u) : mixQ(down, up, u); qR = fromL ? mixQ(down, up, u) : mixQ(up, down, u); }
    else { qL = upIsL ? mixQ(down, up, lUp) : down; qR = upIsL ? down : up; }
    E.place(P, 0, 0, RUNYAW); E.pose(P, { ...base, ...leg('L', qL), ...leg('R', qR) }); lean(P, LEAN); E.ground(P);
    const hand = E.jp(P, 'hnR'); wallG.position.set(hand.x + 0.12, 0, 0);
    const fx = E.jp(P, 'anR').x, cx = (fx + hand.x) / 2; E.cam([cx, 1.15, 5.2], [cx + 0.05, 0.95, 0], 40); E.focus(cx, 0);
    const tb = T.W('back', 'fix2'), tbh = T.W('behind', 'fix2');
    const foot = E.jp(n % 2 === 0 ? P : P, n % 2 === 0 ? 'anR' : 'anL', [0, -0.06, 0.05]);
    if ((t >= tb && t < tb + 1.6) || (t >= tbh - 0.2 && t < tbh + 1.4)) { const t0 = t < tb + 1.6 ? tb : tbh - 0.2; const k = ez((t - t0) / 0.35);
      O.arrows.push({ a: foot.clone().add(E.V(0.15, 0.15, 0)), b: foot.clone().add(E.V(0.15 - 0.55 * k, 0.15 - 0.2 * k, 0)), op: 1 - ez((t - t0 - 1.1) / 0.3) }); }
    if (t >= td && t < tp + 0.1) O.callouts.push({ p: E.jp(P, 'knL'), text: 'Drive the knee', dx: -40, dy: -230, op: Math.min(1, (t - td) / 0.25) });
    if (t >= tt + 0.5) O.ring = { n: Math.min(3, n - 1), label: 'switches' };
    if (O.ring && O.ring.n <= 0) delete O.ring;
    return O;
  }

  if (id === 'teaser' || id === 'pitch') {
    // close on the head: number three is about the eyes
    R.root.visible = false; M.root.visible = false; ball.visible = false;
    E.place(P, 0, HZ, RUNYAW); E.pose(P, { py: 0.93, slean: 0.05, shL: 0.12, shR: 0.12, elL: 0.9, elR: 0.9, hyaw: 0.25 * Math.sin(t * 0.8) }); E.ground(P);
    const T0 = T.B('teaser').start, u = (t - T0) / (T.B('pitch').end - T0);
    const a = L(0.5, -0.4, u); E.cam([Math.cos(a) * 2.9, 1.75, HZ + Math.sin(a) * 2.9], [0, 1.32, HZ], 38);
    if (id === 'teaser') { O.tint = 0.3; O.glows.push({ p: E.jp(P, 'hd', [0, 0.06, 0]), bad: true, r: 190 + 15 * Math.sin(t * 6), op: 0.45 }); }
    return O;
  }

  // fix3 + payoff + cta: scan, then the race again. Fix 3 runs the race in slow motion from the pass, so the
  // hero's early start reads clearly; the payoff picks it up at real speed and he gets to the ball first.
  X0 = -18;
  const tP = T.W('read', 'fix3') - 0.15, s = raceT(t, T), slow = id === 'fix3' && t >= tP;
  passer(s);
  const cs = catchTime(0.15, 1.0);
  const h = runner(P, s, 0.15, 1.0, HZ, 0.55, null, cs, 0.28), r = runner(R, s, RDELAY, 1.0, RZ, 0.5, null, cs + 0.6, 0.9);
  drawBall(s, h.x, HZ, cs);
  // heads: the hero scans before the pass, the opponent only watches the ball
  if (s < 0.15) { const ts = T.W('scan', 'fix3'); const k = Math.max(0, t - ts);
    const look = k <= 0 ? 0 : [1.4, 0, -0.5, 1.4, 0][Math.min(4, Math.floor(k / 0.55))];
    const prev = k <= 0 ? 0 : [0, 1.4, 0, -0.5, 1.4][Math.min(4, Math.floor(k / 0.55))];
    const v = L(prev, look, ez((k % 0.55) / 0.25));
    P.hd.rotation.y = v * 0.75; P.sp.rotation.y = v * 0.3;
    if (Math.abs(v) > 0.9) { const hd = E.jp(P, 'hd', [0, 0.06, 0]), m = E.jp(M, 'hd', [0, 0.06, 0]); O.lines.push({ a: hd, b: m, dash: true, w: 5, op: (Math.abs(v) - 0.9) / 0.5 }); }
    if (v < -0.3) { const hd = E.jp(P, 'hd', [0, 0.06, 0]); O.lines.push({ a: hd, b: E.V(X0 + 12, 0.1, HZ), dash: true, w: 5, op: Math.min(1, (-v - 0.3) / 0.2) }); }
  }
  if (s < RDELAY) { R.hd.rotation.y = ball.position.x < R.root.position.x ? 1.25 : 0.3; R.sp.rotation.y = 0.35; }
  if (id === 'fix3') {
    if (t < tP + 0.25) { const u = ez((t - b.start) / Math.max(1, tP - b.start)); E.cam([X0 + L(4.6, 3.9, u), 1.6, L(3.0, 2.6, u)], [X0 - 0.4, 1.12, 0.1], 40); E.focus(X0, 0); }
    else { E.cam([X0 - 5.5, 2.9, 0.2], [X0 + 4.0, 0.7, 0], 42); E.focus(X0 + 2, 0); }
    if (slow) O.badge = 'Slow-mo';
    if (s >= 0 && s < 1.8) { const a = E.V(X0 + passX(s), 0.12, HZ - 0.25), z = E.V(X0 + 12.5, 0.12, HZ - 0.25); O.lines.push({ a, b: z, dash: true, w: 6, op: Math.min(1, s / 0.15) * (1 - ez((s - 1.4) / 0.4)) }); }
    const tw = T.W('watching', 'fix3');
    if (t >= tw - 0.1) O.callouts.push({ p: E.jp(R, 'hd', [0, 0.15, 0]), text: 'Still watching', bad: 1, dx: -120, dy: -150, op: Math.min(1, (t - tw + 0.1) / 0.2) });
    if (t >= T.W('moving', 'fix3') && s > 0.2) O.callouts.push({ p: E.jp(P, 'hd', [0, 0.15, 0]), text: 'Already moving', dx: 120, dy: -200, op: Math.min(1, (t - T.W('moving', 'fix3')) / 0.2) });
  } else { // front tracking camera: he comes at us with the ball, the opponent behind
    const hx = X0 + h.x; E.cam([hx + 6.5, 1.7, 2.3], [hx - 1.5, 0.95, 0], 40); E.focus(hx - 1, 0);
  }
  return O;
}
