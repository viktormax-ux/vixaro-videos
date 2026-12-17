// Locked In reel engine: three.js scene + deterministic overlay timeline.
// window.setT(t) draws one frame; window.TOTAL is the length in seconds.
import * as THREE from 'three';
import { buildWorld, makeBall as makeBallMesh, makeAthlete, makePost } from './look.js';

const CLIP = new URLSearchParams(location.search).get('clip') || 'c1';
await document.fonts.load('800 100px BC'); await document.fonts.load('600 40px BC');
await document.fonts.load('700 20px JM'); await document.fonts.load('500 20px JM'); await document.fonts.ready;

const W = 1080, H = 1920;
const $ = id => document.getElementById(id);
export const ease = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
export const clamp01 = u => Math.min(1, Math.max(0, u));
export const lerp = (a, b, u) => a + (b - a) * u;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ renderer + world
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;   // tone mapping, grade and grain happen in the post pass (look.js)
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
{ const c = document.createElement('canvas'); c.width = 16; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#05080f'); gr.addColorStop(.55, '#0b1a2a'); gr.addColorStop(1, '#1c3a3a');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; }
scene.fog = new THREE.Fog(0x0e2230, 12, 70);
const camera = new THREE.PerspectiveCamera(36, W / H, 0.05, 300);
const post = makePost(renderer, W, H);

scene.add(new THREE.HemisphereLight(0xbcd8ff, 0x1d4a2a, 0.9));
const key = new THREE.DirectionalLight(0xfff3e0, 2.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
scene.add(key); scene.add(key.target);
const rim = new THREE.DirectionalLight(0x6fd8ff, 1.1); scene.add(rim); scene.add(rim.target);
function focus(x, z) { key.target.position.set(x, 0, z); key.position.set(x - 6, 14, z + 9); rim.target.position.set(x, 0, z); rim.position.set(x + 7, 5, z - 8); }
focus(0, 0);
const fill = new THREE.DirectionalLight(0xdbe8ff, 0.55); scene.add(fill); scene.add(fill.target);   // soft light from the camera side so faces stay readable

// pitch, stands, crowd, boards, floodlights, environment light: see look.js
const world = buildWorld(renderer, scene);
let CUR_T = 0, FOCUS = 4;   // current clip time (for camera shake and idle motion) and focus distance for depth of field

// ------------------------------------------------------------------ props
const makeBall = () => makeBallMesh(scene);
function cone(x, z, color = 0xff7a1a) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 20), new THREE.MeshStandardMaterial({ color, roughness: .6 }));
  m.position.set(x, 0.13, z); m.castShadow = true; scene.add(m); return m;
}
function wall(x, z, yaw = 0, w = 3.2, h = 1.6) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: .85 }));
  b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
  const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0x00E5FF })); s.position.y = h - 0.15; g.add(s);
  return g;
}
function marker(x, z, w = 0.12, d = 6, color = 0xffffff) { // painted line on the grass
  const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color })); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.012, z); scene.add(l); return l;
}

// ------------------------------------------------------------------ athletes (meshes in look.js; same joints as before)
const PLAYERS = [];
const makePlayer = o => makeAthlete(scene, o, PLAYERS);
const KITS = {
  hero: { num: '8', shirt: 0xf3f5f7, trim: 0x00E5FF, shorts: 0x14233f, sock: 0xf3f5f7, boot: 0x00c8e6 },
  red: { num: '5', numcol: '#ffffff', shirt: 0xd7263d, trim: 0x111111, shorts: 0x1b1b1f, sock: 0xd7263d, boot: 0x111111, hair: 0x15110d, skin: 0x8d5a3b, badge: false },
  coach: { shirt: 0x1d2733, trim: 0x00E5FF, shorts: 0x1d2733, sock: 0x1d2733, boot: 0x0f1216, hair: 0x2b1b10, skin: 0xc68a62 },
};
// default standing pose (radians)
const DEF = { py: 0.95, plean: 0, pyaw: 0, proll: 0, slean: 0.04, syaw: 0, sroll: 0, hpitch: 0, hyaw: 0,
  shL: 0.05, shR: 0.05, shabL: 0.12, shabR: 0.12, elL: 0.3, elR: 0.3, hpL: 0.02, hpR: 0.02, habL: 0.03, habR: 0.03, knL: 0.06, knR: 0.06, anL: 0, anR: 0 };
function pose(P, a) {
  const d = k => (a[k] ?? DEF[k]), t = CUR_T, s = P.seed ?? 0, br = Math.sin(t * 2.2 + s);   // breathing + tiny sway so nobody is a statue
  P.pel.position.y = d('py') + 0.003 * br; P.pel.rotation.set(d('plean'), d('pyaw'), d('proll'));
  P.sp.rotation.set(d('slean') + 0.010 * br, d('syaw') + 0.012 * Math.sin(t * .7 + s), d('sroll') + 0.008 * Math.sin(t * .9 + s * 2));
  P.hd.rotation.set(d('hpitch') + 0.014 * Math.sin(t * 1.1 + s * 3), d('hyaw') + 0.02 * Math.sin(t * .6 + s), 0.012 * Math.sin(t * .8 + s));
  for (const k of ['L', 'R']) {
    const sg = k === 'L' ? 1 : -1, j = sg * 1.3;
    P['sh' + k].rotation.set(-d('sh' + k) + 0.014 * Math.sin(t * 1.3 + s + j), 0, sg * d('shab' + k) + 0.01 * Math.sin(t * 1.1 + s * 2 + j));
    P['fa' + k].rotation.x = -d('el' + k) + 0.02 * Math.sin(t * 1.7 + s + j);
    P['hp' + k].rotation.set(-d('hp' + k), 0, -sg * d('hab' + k));
    P['kn' + k].rotation.x = d('kn' + k);
    P['an' + k].rotation.x = d('an' + k);
  }
}
function mix(a, b, u) { const o = {}; for (const k of new Set([...Object.keys(DEF), ...Object.keys(a), ...Object.keys(b)])) o[k] = lerp(a[k] ?? DEF[k], b[k] ?? DEF[k], u); return o; }
// running cycle: phase in radians, amp = thigh swing, lean = forward lean of the whole body
function run(ph, amp = 0.9, lean = 0.12, arm = 0.9) {
  const knee = p => 0.3 + 1.7 * Math.pow(Math.max(0, Math.cos(p + Math.PI / 4)), 1.3) * amp / 0.9;
  return { py: 0.93 - 0.025 * Math.abs(Math.cos(ph)), plean: lean, slean: 0.02,
    hpL: amp * Math.sin(ph), hpR: -amp * Math.sin(ph), knL: knee(ph), knR: knee(ph + Math.PI),
    anL: 0.25 * Math.sin(ph + 1), anR: 0.25 * Math.sin(ph + 1 + Math.PI),
    shL: -arm * Math.sin(ph) + lean, shR: arm * Math.sin(ph) + lean, elL: 1.45, elR: 1.45, shabL: 0.08, shabR: 0.08, hpitch: -lean * 0.6 };
}
function place(P, x, z, yaw = 0, y = 0) { P.root.position.set(x, y, z); P.root.rotation.y = yaw; }
// world position of a joint (+ local offset)
function jp(P, name, off = [0, 0, 0]) { P.root.updateMatrixWorld(true); return P[name].localToWorld(V(...off)); }
// shift the whole body so a joint lands on a world point
function pin(P, name, target, off = [0, 0, 0]) { const v = jp(P, name, off); P.root.position.x += target[0] - v.x; P.root.position.y += target[1] - v.y; P.root.position.z += target[2] - v.z; P.root.updateMatrixWorld(true); }
const ANK_Y = 0.088; // ankle height with the boot flat on the grass
function ground(P, y0 = ANK_Y) { const a = jp(P, 'anL'), b = jp(P, 'anR'); P.root.position.y += y0 - Math.min(a.y, b.y); P.root.updateMatrixWorld(true); }

function cam(p, l, f = 36) {
  camera.position.set(...p); camera.lookAt(...l); camera.fov = f; camera.updateProjectionMatrix();
  FOCUS = camera.position.distanceTo(V(...l));
  const t = CUR_T, n = (a, b) => Math.sin(t * a) + 0.6 * Math.sin(t * b + 1.7);   // hand-held: a few pixels of drift, never a shake
  camera.rotateX(0.0018 * n(1.9, 4.3)); camera.rotateY(0.0018 * n(1.3, 3.7)); camera.rotateZ(0.0024 * n(0.9, 2.9));
  camera.position.x += 0.012 * n(1.1, 3.1); camera.position.y += 0.009 * n(1.7, 2.3);
  camera.updateMatrixWorld();
}
function proj(v) { const p = v.clone().project(camera); return [(p.x * .5 + .5) * W, (-p.y * .5 + .5) * H, p.z]; }

// ------------------------------------------------------------------ script + timing
const script = await (await fetch(`clips/${CLIP}.json`)).json();
function parseBeat(text) {
  const words = []; let mode = '';
  text.split('|').map(s => s.trim()).filter(Boolean).forEach((pg, page) => {
    for (let tok of pg.split(/\s+/)) {
      const m = tok.match(/^(.*?)\{(.*)\}$/); if (m) tok = m[1];
      let cls = mode;
      if (tok[0] === '*') { mode = 'bad'; cls = 'bad'; tok = tok.slice(1); } else if (tok[0] === '_') { mode = 'good'; cls = 'good'; tok = tok.slice(1); }
      if (/[*_]$/.test(tok)) { tok = tok.slice(0, -1); mode = ''; }
      words.push({ w: tok, cls, page });
    }
  });
  return words;
}
let timing;
try { const r = await fetch(`timing/${CLIP}.json`); if (!r.ok) throw 0; timing = await r.json(); }
catch { // provisional timing until the voice exists: ~150 wpm with pauses
  let t = 0.3; const beats = [];
  for (const b of script.beats) { const words = parseBeat(b.text); const start = t;
    for (const w of words) { w.t = t; t += 0.12 + 0.058 * w.w.replace(/[^a-z0-9]/gi, '').length; if (/[,]$/.test(w.w)) t += 0.14; if (/[.!?]$/.test(w.w)) t += 0.3; }
    t += 0.25; beats.push({ id: b.id, start, end: t, words }); }
  timing = { total: t + 0.6, beats, provisional: true };
}
const BEATS = timing.beats.map((b, i) => ({ ...script.beats[i], ...b }));
BEATS[0].start = 0;
for (let i = 0; i < BEATS.length; i++) BEATS[i].end = i + 1 < BEATS.length ? BEATS[i + 1].start : timing.total;
const TOTAL = timing.total;
const B = id => { const b = BEATS.find(x => x.id === id); return { start: b.start, end: b.end, dur: b.end - b.start }; };
// time of the n-th word matching `re` inside a beat (or anywhere)
function Wt(word, beat = null, n = 0) {
  const re = new RegExp('^' + word.toLowerCase().replace(/[^a-z0-9']/g, ''), 'i'); let k = 0;
  for (const b of BEATS) { if (beat && b.id !== beat) continue;
    for (const w of b.words) if (re.test(w.w.toLowerCase().replace(/[^a-z0-9']/g, '')) && k++ === n) return w.t; }
  console.error('word not found', word, beat); return beat ? B(beat).start : 0;
}
const T = { B, W: Wt, total: TOTAL, beats: BEATS, local: (id, t) => clamp01((t - B(id).start) / B(id).dur) };

// ------------------------------------------------------------------ engine object for clip modules
export const E = { THREE, scene, camera, renderer, V, makeBall, cone, wall, marker, makePlayer, KITS, pose, mix, run, place, jp, pin, ground, ANK_Y, cam, proj, focus, ease, clamp01, lerp, T };
const mod = await import(`./clips/${CLIP}.js`);
mod.setup(E);
const CHIPS = (mod.chips ? mod.chips(T) : []);
// teaser chip is the same in every clip
CHIPS.push({ t: B('teaser').start + 0.35, until: B('pitch').start, txt: '× Number three · Locked', bad: 1 });

// ------------------------------------------------------------------ overlay DOM
const capEl = $('cap'), tagEl = $('tagtxt'), tagBox = $('tag'), chipsEl = $('chips'), ovg = $('ovg'), dyn = $('dyn');
const chipEls = CHIPS.map(c => { const e = document.createElement('div'); e.className = 'chip' + (c.bad ? ' bad' : c.wht ? ' wht' : ''); e.textContent = c.txt; chipsEl.appendChild(e); e.style.display = 'none'; return e; });
const CK = '<svg class="ck" viewBox="0 0 24 24" width="22" height="22"><polyline points="4,13 10,19 20,6" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LK = '<svg class="lk" viewBox="-20 -24 40 50" width="20" height="24"><g fill="none" stroke="#FF3B5C" stroke-width="4" stroke-linecap="round"><path d="M-9 0 V-9 a9 9 0 0 1 18 0 V0"/><rect x="-14" y="0" width="28" height="22" rx="3"/></g></svg>';
$('pips').innerHTML = [1, 2, 3].map(i => `<div class="pip" id="p${i}">${CK}${LK}</div>`).join('');
const pips = [1, 2, 3].map(i => $('p' + i));
$('bklist').innerHTML = (script.ticks || []).map(([, label]) => `<li><i>${CK.replace('class="ck"', '').replace('#04141a', '')}</i>${label}</li>`).join('');
const tickEls = [...document.querySelectorAll('#bklist li')];
const TICKS = (script.ticks || []).map(([w]) => Wt(w, 'pitch'));
if (script.footnote) $('foot').textContent = script.footnote;
tickEls.forEach(li => li.querySelector('i').style.color = '#04141a');

let lastBeat = -1, lastPage = '', wordEls = [];
const EV = []; let evPrev = null;
function ev(type, t) { EV.push({ t: +t.toFixed(3), type }); }

window.setT = function (t, opts = {}) {
  const draw = opts.draw !== false;
  const bi = Math.max(0, BEATS.findIndex(b => t >= b.start && t < b.end) === -1 ? BEATS.length - 1 : BEATS.findIndex(b => t >= b.start && t < b.end));
  const beat = BEATS[bi];
  // ---- 3D + per-clip overlays
  CUR_T = t;
  const O = mod.frame(t, E, T) || {};
  for (const q of PLAYERS) q.blob.position.y = 0.006 - q.root.position.y;   // soft contact shadow stays on the grass
  world.update(t);
  { const fw = new THREE.Vector3(); camera.getWorldDirection(fw); fill.position.copy(camera.position).addScaledVector(fw, -1); fill.target.position.copy(camera.position).addScaledVector(fw, 6); }
  if (draw) post.render(scene, camera, t, FOCUS);
  const sinceBeat = t - beat.start;
  const punch = beat.id === 'pitch' || beat.id === 'cta' ? 1 : 1 + 0.035 * (1 - ease(sinceBeat / 0.35));
  canvas.style.transform = `scale(${punch})`;
  const inPitch = beat.id === 'pitch', inCta = beat.id === 'cta';
  let tint = O.tint ?? 0;
  if (inPitch) tint = Math.max(tint, 0.62 * ease(sinceBeat / 0.3));
  if (inCta) tint = Math.max(tint, 0.5 * ease(sinceBeat / 0.3));
  $('tint').style.opacity = tint;
  canvas.style.filter = inPitch ? `blur(${(7 * ease(sinceBeat / 0.3)).toFixed(1)}px)` : (O.blur ? `blur(${O.blur}px)` : 'none');

  // ---- captions: current page of the current beat
  const spoken = beat.words.filter(w => w.t <= t + 0.04);
  const page = spoken.length ? spoken[spoken.length - 1].page : 0;
  const pageKey = bi + ':' + page;
  if (pageKey !== lastPage) { lastPage = pageKey; capEl.innerHTML = ''; wordEls = [];
    for (const w of beat.words.filter(w => w.page === page)) { const s = document.createElement('span'); s.textContent = w.w; if (w.cls) s.className = w.cls; capEl.appendChild(s); wordEls.push([s, w.t]); } }
  for (const [s, wt] of wordEls) { const u = clamp01((t + 0.04 - wt) / 0.11); s.style.opacity = u; s.style.transform = `translateY(${(1 - u) * 22}px) scale(${0.92 + 0.08 * u})`; }
  if (bi !== lastBeat) { lastBeat = bi; tagEl.textContent = beat.tag || ''; tagBox.className = (beat.bad || beat.lock) ? 'bad' : ''; }
  // ---- pips
  const fs = ['fix1', 'fix2', 'fix3'].map(B);
  const pipsOn = t >= fs[0].start && !inCta;
  $('pips').style.opacity = pipsOn ? 1 : 0;
  pips.forEach((p, i) => { let c = 'pip';
    if (t >= fs[i].end && t >= fs[i].start) c += ' done'; else if (t >= fs[i].start) c += ' act';
    if (i === 2 && t >= B('teaser').start && t < fs[2].start) c = 'pip lock';
    p.className = c; });
  // ---- chips
  CHIPS.forEach((c, i) => { const on = t >= c.t && t < c.until && !inPitch; const e = chipEls[i]; e.style.display = on ? 'block' : 'none';
    if (on) { const u = ease((t - c.t) / 0.18); e.style.opacity = u; e.style.transform = `translateX(${(1 - u) * -40}px)`; } });
  $('foot').style.opacity = script.footnote && t >= fs[0].start && !inPitch && !inCta ? 1 : 0;
  // ---- ring counter
  const ring = $('ring');
  if (O.ring) { ring.style.opacity = O.ring.op ?? 1; ring.style.top = (O.ring.y ?? 1230) + 'px'; $('ringn').textContent = O.ring.n; $('ringl').textContent = O.ring.label || ''; } else ring.style.opacity = 0;
  // ---- book card
  const bk = $('book');
  if (inPitch) { const u = ease(sinceBeat / 0.4), out = 1 - ease((t - (beat.end - 0.2)) / 0.2);
    bk.style.opacity = Math.min(u, out); bk.style.transform = `translateY(${(1 - u) * 80}px)`;
    const cov = bk.querySelector('.cov'); const fl = Math.sin(sinceBeat * 1.4) * 6;
    cov.style.transform = `perspective(1600px) rotateY(${16 - 6 * Math.sin(sinceBeat * 0.7)}deg) rotateZ(-2deg) translateY(${fl}px)`;
    tickEls.forEach((li, i) => li.classList.toggle('on', t >= TICKS[i]));
  } else bk.style.opacity = 0;
  // ---- call to action
  const ct = $('cta');
  if (inCta) { const u = ease(sinceBeat / 0.35); ct.style.opacity = u; ct.style.transform = `translateY(${(1 - u) * 60}px)`;
    const kw = Wt('locked', 'cta'); const n = Math.max(0, Math.min(6, Math.floor((t - kw) / 0.07) + 1));
    $('ctaph').innerHTML = t >= kw ? `<span class="typed">${'LOCKED'.slice(0, n)}</span><i class="cur"></i>` : 'Add a comment…';
    $('ctasend').className = 'send' + (n >= 6 ? ' on' : '');
    const sh = ct.querySelector('#shackle'); const lu = ease((t - kw - 0.5) / 0.35); sh.setAttribute('transform', `translate(0 ${-6 * lu})`);
  } else ct.style.opacity = 0;

  // ---- per-clip vector overlays (lines, glows, callouts, labels, badge)
  let svg = '', html = '';
  for (const g of O.glows || []) { const [x, y] = proj(g.p); const r = g.r || 90; svg += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * (g.sq || 1)}" fill="url(#${g.bad ? 'gBad' : 'gGood'})" opacity="${g.op ?? 1}"/>`; }
  for (const l of O.lines || []) { const [x1, y1] = proj(l.a), [x2, y2] = proj(l.b); const c = l.bad ? '#FF3B5C' : '#00E5FF';
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${l.w || 7}" stroke-linecap="round" opacity="${l.op ?? 1}" ${l.dash ? 'stroke-dasharray="16 14"' : ''}/>`;
    if (l.dots !== false) svg += `<circle cx="${x1}" cy="${y1}" r="11" fill="${c}" opacity="${l.op ?? 1}"/><circle cx="${x2}" cy="${y2}" r="11" fill="${c}" opacity="${l.op ?? 1}"/>`; }
  for (const a of O.arrows || []) { const [x1, y1] = proj(a.a), [x2, y2] = proj(a.b); const c = a.bad ? '#FF3B5C' : '#00E5FF';
    const ang = Math.atan2(y2 - y1, x2 - x1), L = 30; const p1 = [x2 - L * Math.cos(ang - 0.45), y2 - L * Math.sin(ang - 0.45)], p2 = [x2 - L * Math.cos(ang + 0.45), y2 - L * Math.sin(ang + 0.45)];
    svg += `<g opacity="${a.op ?? 1}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="8" stroke-linecap="round"/><polyline points="${p1} ${x2},${y2} ${p2}" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`; }
  for (const c of O.callouts || []) { const [x, y] = proj(c.p); const op = c.op ?? 1; const col = c.bad ? '#FF3B5C' : '#00E5FF';
    if (c.at) { html += `<div class="callout ctr${c.bad ? ' bad' : ''}" style="left:${x}px;top:${y}px;opacity:${op}">${c.text}</div>`; continue; }
    const capB = capEl.getBoundingClientRect().bottom + 50;   // keep labels clear of the captions and the chips
    const px = Math.max(60, Math.min(900, x + (c.dx ?? 150))), py = Math.min(1380, Math.max(capB, y + (c.dy ?? -140)));
    svg += `<g opacity="${op}"><line x1="${x}" y1="${y}" x2="${px}" y2="${py}" stroke="${col}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="9" fill="${col}"/></g>`;
    const lw = c.text.length * 17 + 50; let toLeft = c.dx < 0; if (toLeft && px - lw < 20) toLeft = false; else if (!toLeft && px + lw > W - 20) toLeft = true;
    const left = toLeft ? `right:${W - px}px` : `left:${px}px`;
    html += `<div class="callout${c.bad ? ' bad' : ''}" style="${left};top:${py}px;opacity:${op}">${c.text}</div>`; }
  ovg.innerHTML = svg; dyn.innerHTML = html;
  if (O.badge) { chipsEl.dataset.badge = O.badge; }
  let bEl = document.getElementById('badge');
  if (O.badge && !inPitch) { if (!bEl) { bEl = document.createElement('div'); bEl.id = 'badge'; bEl.className = 'chip wht'; chipsEl.appendChild(bEl); } bEl.style.display = 'block'; bEl.textContent = O.badge; }
  else if (bEl) bEl.style.display = 'none';

  // ---- sound events (collected when frames are stepped in order)
  const st = { bi, page: pageKey, chips: CHIPS.map((c, i) => t >= c.t && t < c.until).join(''), pips: pips.map(p => p.className).join(','), ticks: tickEls.map(l => l.classList.contains('on')).join(''), ring: O.ring ? O.ring.n : '' };
  if (evPrev) {
    if (st.bi !== evPrev.bi) ev(BEATS[bi].id === 'pitch' ? 'riser' : 'whoosh', t);
    if (st.chips !== evPrev.chips && st.chips.split('true').length > evPrev.chips.split('true').length) ev('pop', t);
    if (st.pips !== evPrev.pips) { if (/lock/.test(st.pips) && !/lock/.test(evPrev.pips)) ev('lock', t); else if ((st.pips.match(/done/g) || []).length > (evPrev.pips.match(/done/g) || []).length) ev('ding', t); }
    if (st.ticks !== evPrev.ticks) ev('tick', t);
    if (st.ring !== evPrev.ring && st.ring !== '') ev('tick', t);
  }
  evPrev = st;
};
window.EVENTS = () => { const clipEv = mod.sfx ? mod.sfx(T) : []; const kw = Wt('locked', 'cta');
  const typing = [0, 1, 2, 3, 4, 5].map(i => ({ t: +(kw + i * 0.07).toFixed(3), type: 'key' }));
  return [...EV, ...clipEv, ...typing].sort((a, b) => a.t - b.t); };
window.__E = E; window.TOTAL = TOTAL; window.BEATS = BEATS.map(b => ({ id: b.id, start: b.start, end: b.end })); window.PROVISIONAL = !!timing.provisional;
window.READY = true;
window.setT(0);
