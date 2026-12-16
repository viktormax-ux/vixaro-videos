// Clip 1 · First touch, Part 1. Player faces the passer (-x); the attacking direction is +x.
let E, P, D, ball, wallG;
const FACE = -Math.PI / 2, SIDE = -0.5;     // square to the passer / half-turned, side on
const BACK = [0, 0, 0];
export function setup(e) {
  E = e; P = E.makePlayer(E.KITS.hero); D = E.makePlayer(E.KITS.red); ball = E.makeBall();
  wallG = E.wall(-6.6, 0, Math.PI / 2, 3.6, 1.4); wallG.visible = false;
}
const { lerp } = Math;
const L = (a, b, u) => a + (b - a) * u;

// player receiving square: the near (left) foot reaches for the ball
function recvSquare(tt, touch) {
  const ez = E.ease;
  let p = { py: 0.9, slean: 0.08, hpL: 0.22, hpR: -0.05, knL: 0.35, knR: 0.3, shL: 0.15, shR: 0.15, elL: 0.6, elR: 0.6, shabL: 0.35, shabR: 0.35 };
  if (tt < touch + 0.25) { const u = ez((tt - (touch - 0.85)) / 0.85);
    Object.assign(p, { hpL: L(0.22, 0.75, u), knL: L(0.35, 0.2, u), habL: L(0, 0.28, u), anL: 0.2, slean: 0.1, elL: 0.9, shL: 0.5, shR: -0.2, shabL: 0.6, shabR: 0.7 });
  } else { const u = ez((tt - (touch + 0.25)) / 0.5); Object.assign(p, { hpL: L(0.75, 0.4, u), habL: L(0.28, 0.12, u) }); }
  return p;
}
const READY = { py: 0.9, slean: 0.1, hpL: 0.12, hpR: 0.05, knL: 0.32, knR: 0.32, shL: 0.15, shR: 0.15, elL: 0.6, elR: 0.6, shabL: 0.3, shabR: 0.3 };
const GUARD = { py: 0.9, slean: 0.18, hpL: 0.32, hpR: 0.25, knL: 0.42, knR: 0.38, shabL: 0.45, shabR: 0.45, elL: 0.7, elR: 0.7, shL: 0.2, shR: 0.2 };
// side-on reception with the back (left) foot, which pushes the ball towards +x
function backFootTouch(s) { // s: seconds, touch at 1.0
  const u = E.ease((s - 0.35) / 0.65), v = E.ease((s - 1.0) / 0.25);
  const reach = { ...READY, hpL: 0.55, knL: 0.3, habL: -0.12, anL: 0.15, slean: 0.06, shL: -0.2, shR: 0.45, shabL: 0.5, shabR: 0.4 };
  const push = { ...reach, hpL: 0.35, habL: -0.3, knL: 0.25 };
  return E.mix(E.mix(READY, reach, u), push, v);
}

function hipsLine(bad) {
  const a = E.jp(P, 'hpL'), b = E.jp(P, 'hpR'); const d = b.clone().sub(a).normalize();
  return { a: a.clone().addScaledVector(d, -0.17), b: b.clone().addScaledVector(d, 0.17), bad };
}

export function chips(T) {
  return [
    { t: T.W('square', 'problem'), until: T.B('problem').end, txt: '× Square on', bad: 1 },
    { t: T.W('turn', 'problem'), until: T.B('problem').end, txt: '× No time to turn', bad: 1 },
    { t: T.W('shoulder', 'fix1'), until: T.B('fix1').end, txt: 'Check shoulder · 2×' },
    { t: T.W('side', 'fix2'), until: T.B('fix2').end, txt: 'Half turn · side on' },
    { t: T.W('ten', 'fix2'), until: T.B('fix2').end, txt: 'Wall · 10 each side' },
    { t: T.W('back', 'fix3'), until: T.B('fix3').end, txt: 'Back foot · away from pressure' },
  ];
}
export function sfx(T) {
  const h = T.B('hook'); const ev = [{ t: h.start + 1.45, type: 'kick' }, { t: h.start + Math.min(3.0, h.dur - 0.4), type: 'kick' }];
  const f2 = T.B('fix2'), w0 = T.W('ten', 'fix2');
  for (let r = 0; r < 4; r++) { const t0 = w0 + r * 1.5; if (t0 + 0.6 < f2.end) ev.push({ t: t0, type: 'kick' }, { t: t0 + 0.55, type: 'thud' }); }
  const f3 = T.B('fix3'); ev.push({ t: f3.start + 1.0 / 0.4, type: 'kick' });
  const pf = T.B('payoff'); ev.push({ t: pf.start + 1.0, type: 'kick' });
  return ev;
}

export function frame(t, E, T) {
  const O = { lines: [], glows: [], callouts: [], arrows: [] };
  const id = T.beats.find(b => t >= b.start && t < b.end)?.id || 'cta';
  const b = T.B(id), lt = t - b.start, ez = E.ease;
  wallG.visible = false; D.root.visible = true; ball.visible = true;
  E.focus(0, 0);

  if (id === 'hook' || id === 'problem') {
    const H = T.B('hook').dur, touch = 1.45, take = Math.min(3.0, H - 0.4);
    const frozen = id === 'problem'; const tt = frozen ? touch + 0.12 : lt;
    E.place(P, 0, 0, FACE); E.pose(P, recvSquare(tt, touch)); E.ground(P);
    // ball
    let bx, by = 0.11, bz;
    if (frozen) { bx = -0.62; bz = 0.28; }
    else if (lt < touch) { bx = -0.62 - 7.2 * (touch - lt); bz = 0.30; }
    else if (lt < take) { const s = lt - touch; bx = -0.62 + 3.39 * (1 - Math.exp(-1.15 * s)); bz = 0.30 + 0.28 * ez(s / 1.5); by = 0.11 + Math.abs(Math.sin(s * 5.5)) * 0.2 * Math.exp(-s * 1.6); }
    else { const s = lt - take; const x0 = -0.62 + 3.39 * (1 - Math.exp(-1.15 * (take - touch))); bx = x0 + 3.6 * s * (1 + 0.2 * s) + 0.4 * ez(s / 0.4); bz = 0.58 + 0.3 * s; }
    ball.position.set(bx, by, bz); ball.rotation.z = -bx * 4;
    // defender closes from behind (+x)
    if (!frozen) {
      const x0 = 2.1 + 1.6 * take;
      if (lt < take) { E.place(D, x0 - 1.6 * lt, 0.6, FACE); E.pose(D, { ...E.run(lt * 14.5, 0.9, 0.14), shabL: 0.2, shabR: 0.2 }); }
      else { const s = lt - take; E.place(D, 2.1 + 3.6 * s * (1 + 0.2 * s), 0.6 + 0.3 * s, L(FACE, Math.PI / 2, ez(s / 0.35))); E.pose(D, E.run(t * 15.5, 1.0, 0.18)); }
      E.ground(D);
    } else { const u = ez(lt / b.dur); E.place(D, L(4.6, 0.95, u), 0.6, FACE); E.pose(D, E.run(t * 8, 0.45 * (1 - 0.4 * u), 0.1)); E.ground(D); }
    // cameras
    if (!frozen && lt < 2.2) { const u = ez(lt / 2.2); E.cam([L(-3.4, -2.8, u), L(1.25, 1.15, u), L(3.0, 2.5, u)], [L(-0.5, -0.35, u), 1.22, 0.1], 40); }
    else if (!frozen) { const u = ez((lt - 2.2) / Math.max(0.5, H - 2.2)); E.cam([L(-4.4, -5.0, u), L(1.9, 2.2, u), L(0.75, 0.55, u)], [L(1.4, 3.6, u), 0.95, L(0.25, 0.4, u)], 42); E.focus(2, 0.4); }
    else { const u = lt / b.dur; E.cam([L(1.4, 2.7, ez(u)), L(3.4, 3.1, u), L(4.9, 4.2, u)], [0.15, 0.55, 0], 40); }
    O.tint = frozen ? 0 : 0.12;
    const hookLineFrom = T.W('wrong', 'hook');
    if (t >= hookLineFrom || frozen) { const hl = hipsLine(true); hl.op = Math.min(1, (t - hookLineFrom) / 0.25); O.lines.push(hl);
      if (frozen) { const m = hl.a.clone().add(hl.b).multiplyScalar(0.5); O.callouts.push({ p: m, text: 'Hips square', bad: 1, dx: 150, dy: 150, op: Math.min(1, lt / 0.3) }); } }
    if (frozen) O.badge = 'Freeze';
    return O;
  }

  if (id === 'fix1') {
    E.place(P, 0, 0, FACE);
    const c1 = T.W('look', 'fix1'), c2 = Math.max(c1 + 1.25, T.W('twice', 'fix1') + 0.05);
    const chk = a => ez((t - a) / 0.35) - ez((t - a - 0.95) / 0.35);
    const v = chk(c1) + chk(c2);
    E.pose(P, { ...READY, hyaw: v * 1.4, syaw: v * 0.6 }); E.ground(P);
    ball.visible = false;
    E.place(D, 3.4, 1.4, FACE + 0.35); E.pose(D, E.mix(GUARD, E.run(t * 6, 0.25, 0.15), 0.5)); E.ground(D);
    const u = lt / b.dur; E.cam([L(-3.7, -3.3, u), L(1.9, 1.75, u), L(-0.45, -0.3, u)], [1.3, 1.0, 0.45], 38); E.focus(1.5, 0.6);
    if (v > 0.6) { const h = E.jp(P, 'hd', [0, 0.05, 0]), d = E.jp(D, 'hd', [0, 0.05, 0]); O.lines.push({ a: h, b: d, dash: true, w: 5, op: Math.min(1, (v - 0.6) / 0.25) }); }
    const n = t >= c2 + 0.35 ? 2 : (t >= c1 + 0.35 ? 1 : 0);
    if (n) O.ring = { n, label: 'checks' };
    if (t >= c1) O.callouts.push({ p: E.jp(P, 'hd', [0, 0.1, 0]), text: 'Shoulder check', dx: 170, dy: -170, op: Math.min(1, (t - c1) / 0.25) });
    return O;
  }

  if (id === 'fix2') {
    const wt = T.W('ten', 'fix2');
    if (t < wt) { // turn from square to side on; the ball's path runs across the body
      const u = ez((t - T.W('open', 'fix2')) / 0.9);
      E.place(P, 0, 0, L(FACE, SIDE, u)); E.pose(P, READY); E.ground(P);
      ball.position.set(-2.4, 0.11, 0.35);
      E.place(D, 4.2, -1.2, FACE); E.pose(D, GUARD); E.ground(D);
      E.cam([0.6, 2.4, 3.6], [-0.1, 0.95, 0.1], 40);
      O.lines.push(hipsLine(u < 0.5));
      if (u > 0.95) O.callouts.push({ p: E.jp(P, 'hd', [0, 0.1, 0]), text: 'Side on', dx: 140, dy: -150, op: Math.min(1, (u - 0.95) / 0.05) });
      const at = T.W('across', 'fix2');
      if (t >= at - 0.4) { const k = ez((t - at + 0.4) / 0.5); const a = E.V(-2.2, 0.12, 0.35), z = E.V(2.4, 0.12, 0.5); O.arrows.push({ a, b: a.clone().lerp(z, k) }); }
      return O;
    }
    // wall reps
    wallG.visible = true; D.root.visible = false;
    const s = t - wt, rep = Math.floor(s / 1.5), r = s - rep * 1.5;
    E.place(P, -2.2, 0, SIDE - 0.25);
    const kick = r < 0.25 ? { ...READY, hpR: L(-0.4, 0.5, ez(r / 0.25)), knR: 0.4, slean: 0.12 } : READY;
    E.pose(P, r > 1.05 ? E.mix(READY, { ...READY, hpL: 0.4, habL: -0.1 }, ez((r - 1.05) / 0.2) - ez((r - 1.35) / 0.15)) : kick); E.ground(P);
    let bx; if (r < 0.55) bx = L(-2.05, -6.4, r / 0.55); else if (r < 1.2) bx = L(-6.4, -2.0, (r - 0.55) / 0.65); else bx = -2.0;
    ball.position.set(bx, 0.11, 0.38); ball.rotation.z = -bx * 4;
    E.focus(-3.5, 0);
    E.cam([1.8, 2.5, 1.35], [-3.6, 0.7, -0.35], 40);
    O.ring = { n: Math.min(10, rep + 1), label: 'reps' };
    return O;
  }

  if (id === 'teaser' || id === 'pitch') {
    E.place(P, 0, 0, SIDE); E.pose(P, { ...READY, slean: 0.1 + Math.sin(t * 3) * 0.01 }); E.ground(P);
    ball.position.set(-1.6, 0.11, 0.35);
    E.place(D, 4.2, -1.2, FACE); E.pose(D, GUARD); E.ground(D);
    const T0 = T.B('teaser').start, u = (t - T0) / (T.B('pitch').end - T0);
    const a = L(2.6, 1.4, u); E.cam([Math.cos(a) * 4.4, 1.45, Math.sin(a) * 4.4], [0, 1.15, 0], 38);
    if (id === 'teaser') { O.tint = 0.3; const p = E.jp(P, 'anL', [0, -0.03, 0.08]); O.glows.push({ p, bad: true, r: 70 + 10 * Math.sin(t * 7), op: 0.9 }); }
    return O;
  }

  if (id === 'fix3' || id === 'payoff' || id === 'cta') {
    // fix3: slow motion (0.4x) of the back-foot touch; payoff + cta: real speed, with the defender
    const slow = id === 'fix3';
    const s = slow ? lt * 0.4 : t - T.B('payoff').start;
    const touch = 1.0;
    let px = 0;
    if (s < touch + 0.3) { E.place(P, 0, 0, SIDE); E.pose(P, backFootTouch(s)); E.ground(P); }
    else { const k = s - touch - 0.3; const turn = ez(k / 0.35); px = 7 * (k - 0.8 * (1 - Math.exp(-k / 0.8)));
      E.place(P, px, 0.15 * ez(k), L(SIDE, Math.PI / 2, turn)); E.pose(P, E.mix(READY, E.run(k * 13, 0.85, 0.35), ez(k / 0.3))); E.ground(P); }
    // ball: arrives across the body, the back foot pushes it on towards +x and it stays ahead of the run
    let bx, bz;
    if (s < touch) { bx = L(-4.2, 0.18, s / touch); bz = 0.42; }
    else { const k = s - touch; bx = Math.max(0.18 + 2.4 * (1 - Math.exp(-1.1 * k)), px + 0.75 + 0.3 * Math.abs(Math.sin(k * 2.6))); bz = 0.42 + 0.45 * ez(k / 1.0); }
    ball.position.set(bx, 0.11, bz); ball.rotation.z = -bx * 4;
    if (slow) { D.root.visible = false; O.badge = 'Slow-mo';
      const u = lt / b.dur; E.cam([px - 1.1 + 0.5 * u, 1.3, 4.0], [px + 0.4, 1.15, 0.3], 40); E.focus(px, 0);
      const bt = T.W('back', 'fix3');
      if (t >= bt) O.callouts.push({ p: E.jp(P, 'anL', [0, -0.02, 0.1]), text: 'Back foot', dx: -60, dy: -230, op: Math.min(1, (t - bt) / 0.25) });
      const ft = T.W('forward', 'fix3');
      if (t >= ft - 0.3) { const k = ez((t - ft + 0.3) / 0.5); const a = E.V(px + 0.3, 0.12, 0.5), z = E.V(px + 2.4, 0.12, 0.95); O.arrows.push({ a, b: a.clone().lerp(z, k) }); }
    } else {
      // defender: comes in from +x, lunges at where the ball was, gets left behind
      const dLunge = touch + 0.15;
      if (s < dLunge) { E.place(D, L(5.2, 1.3, s / dLunge), L(-1.0, -0.2, s / dLunge), -Math.PI / 2 - 0.25); E.pose(D, E.run(s * 13, 0.8, 0.16)); }
      else { const k = s - dLunge; E.place(D, 1.3 - 0.2 * ez(k / 0.4), -0.2 + 0.25 * ez(k / 0.4), -Math.PI / 2 - 0.25 - 0.6 * ez(k / 0.6));
        E.pose(D, E.mix(GUARD, { ...GUARD, hpR: 0.9, knR: 0.5, slean: 0.35, py: 0.8, shabL: 0.8 }, ez(k / 0.3))); }
      E.ground(D);
      const cx = Math.max(0.4, px);
      E.cam([cx - 2.6, 1.9, 5.0], [cx + L(0.1, 0.7, ez(px / 2)), 1.1, 0.2], 40); E.focus(cx, 0);
    }
    return O;
  }
  return O;
}
