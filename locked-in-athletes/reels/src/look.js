// Realistic look for the Locked In reels: grass, lit stands, floodlights, athletes, ball, post-processing.
// engine.js calls these; the clip modules only see the same E API as before (makePlayer, makeBall, cone, wall, ...).
import * as THREE from 'three';

const TAU = Math.PI * 2;
const lerp = (a, b, u) => a + (b - a) * u;
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function makeNoise(seed) {
  const r = mulberry(seed), P = new Float32Array(65536); for (let i = 0; i < P.length; i++) P[i] = r();
  const h = (i, j) => P[((j & 255) << 8) | (i & 255)];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
}
const noise = makeNoise(5);

function tex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  return t;
}

// ------------------------------------------------------------------ pitch
function buildPitch(scene) {
  const strokes = (g, w, h, n, dark, light, amin, amax) => {
    const r = mulberry(3);
    for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = -Math.PI / 2 + (r() - .5) * .55, len = 5 + r() * 13;
      g.strokeStyle = (r() < .5 ? dark : light).replace('A', (amin + r() * (amax - amin)).toFixed(3)); g.lineWidth = 1 + r() * .9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
  };
  const color = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#27702f'; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#2f8238'; g.fillRect(w / 2, 0, w / 2, h);
    const r = mulberry(9);
    for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h, rad = 50 + r() * 130, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() < .5 ? 'rgba(10,50,16,.10)' : 'rgba(170,220,120,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
    strokes(g, w, h, 70000, 'rgba(6,40,12,A)', 'rgba(170,235,120,A)', .05, .17);
  }, { repeat: [14, 14] });
  const bump = tex(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); strokes(g, w, h, 16000, 'rgba(0,0,0,A)', 'rgba(255,255,255,A)', .15, .4); }, { linear: true, repeat: [40, 40] });
  const geo = new THREE.PlaneGeometry(140, 140, 140, 140), pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), d = Math.hypot(x, y);
    let v = 0.82 + 0.26 * noise(x * .06, y * .06) + 0.1 * noise(x * .31 + 9, y * .31) + 0.14 * (1 - Math.min(1, d / 60));
    const worn = Math.max(0, 1 - Math.hypot(x, y - 0.2) / 3.6) * noise(x * 1.3, y * 1.3);          // trodden patch where the player stands
    c.setRGB(v + worn * .14, v + worn * .06, v - worn * .1); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: color, bumpMap: bump, bumpScale: 1.2, roughness: .92, vertexColors: true }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m);
  const lm = new THREE.MeshStandardMaterial({ color: 0xe9f1e6, roughness: .85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const line = (x, z, w, d) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lm); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.008, z); l.receiveShadow = true; scene.add(l); };
  line(0, -4.5, 70, 0.12); line(-9, -12.5, 0.12, 16); line(14, -12.5, 0.12, 16);
}

// ------------------------------------------------------------------ stands, crowd, boards, floodlights
function buildStadium(scene) {
  const rnd = mulberry(11), SX = 1.25, SZ = 0.95, rows = 20, R0 = 40, DR = 1.0, Y0 = 0.9, DY = 0.8;
  const at = (a, R, y) => [Math.cos(a) * R * SX, y, Math.sin(a) * R * SZ];
  // raked concrete slab, rows painted in as a texture
  const slabTex = tex(64, 512, (g, w, h) => { g.fillStyle = '#10151d'; g.fillRect(0, 0, w, h); for (let i = 0; i < rows; i++) { g.fillStyle = i % 2 ? '#161c26' : '#0c1018'; g.fillRect(0, i * h / rows, w, h / rows - 3); } }, { repeat: [40, 1] });
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(R0 + rows * DR - 0.2, R0 - 0.6, rows * DY + 0.8, 96, 1, true), new THREE.MeshLambertMaterial({ map: slabTex, side: THREE.BackSide }));
  slab.scale.set(SX, 1, SZ); slab.position.y = (rows * DY + 0.8) / 2 + 0.1; scene.add(slab);
  // crowd: bodies + heads on the seats, two team colours among neutrals
  const n0 = rows * 560, bodyG = new THREE.BoxGeometry(0.5, 0.55, 0.34), headG = new THREE.SphereGeometry(0.115, 8, 6);
  const bodies = new THREE.InstancedMesh(bodyG, new THREE.MeshLambertMaterial(), n0), heads = new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial(), n0);
  const d = new THREE.Object3D(), col = new THREE.Color(), skins = [0xf0c8a0, 0xd9a27a, 0xb97b55, 0x8d5a3b, 0x5c3a24, 0xe8b894];
  const pal = [0x1a2b4d, 0x2a3f6e, 0x9a2330, 0xc9ced6, 0x1d1f26, 0x3b5a8c, 0xd6a21f, 0x2a2a30, 0x22364a, 0xf0f2f4, 0x0f6f7f];
  let k = 0;
  for (let row = 0; row < rows; row++) { const R = R0 + row * DR + 0.3, y = Y0 + row * DY, n = Math.floor(TAU * R * 1.1 / 0.62);
    for (let i = 0; i < n && k < n0; i++) { if (rnd() < .12) continue; const a = i / n * TAU + (rnd() - .5) * .004, [x, , z] = at(a, R, y);
      d.position.set(x, y + 0.28, z); d.rotation.set(0, -a + Math.PI / 2, 0); d.scale.set(1, 0.9 + rnd() * .2, 1); d.updateMatrix(); bodies.setMatrixAt(k, d.matrix);
      col.set(pal[Math.floor(rnd() * pal.length)]).multiplyScalar(0.55 + rnd() * 0.6); bodies.setColorAt(k, col);
      d.position.set(x, y + 0.7, z); d.scale.set(1, 1, 1); d.updateMatrix(); heads.setMatrixAt(k, d.matrix);
      col.set(skins[Math.floor(rnd() * skins.length)]).multiplyScalar(0.5 + rnd() * 0.35); heads.setColorAt(k, col); k++; } }
  bodies.count = heads.count = k; bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true; scene.add(bodies); scene.add(heads);
  // phone lights and flashes in the crowd
  const groups = [];
  for (let gI = 0; gI < 3; gI++) { const pts = [], r2 = mulberry(40 + gI);
    for (let i = 0; i < 160; i++) { const row = Math.floor(r2() * rows), a = r2() * TAU, [x, y, z] = at(a, R0 + row * DR + 0.3, Y0 + row * DY + 0.75); pts.push(x, y, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.28, color: new THREE.Color(5, 5, 4.4), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    scene.add(m); groups.push(m); }
  // roof edge, LED strip, base wall
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R0 + rows * DR + 3, R0 + rows * DR + 1, 3.2, 96, 1, true), new THREE.MeshLambertMaterial({ color: 0x0b0f15, side: THREE.BackSide }));
  roof.scale.set(SX, 1, SZ); roof.position.y = rows * DY + 2.2; scene.add(roof);
  const strip = new THREE.Mesh(new THREE.CylinderGeometry(R0 + rows * DR + 0.6, R0 + rows * DR + 0.6, 0.22, 128, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.4, 3.2), side: THREE.BackSide, fog: false }));
  strip.scale.set(SX, 1, SZ); strip.position.y = rows * DY + 0.9; scene.add(strip);
  // floodlight banks
  const flare = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.12, 'rgba(255,250,235,.8)'); gr.addColorStop(.4, 'rgba(190,225,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const panelTex = tex(128, 64, (g, w, h) => { g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { g.beginPath(); g.arc(4 + x * 8, 4 + y * 8, 2.6, 0, TAU); g.fill(); } });
  const bankM = new THREE.MeshBasicMaterial({ map: panelTex, color: new THREE.Color(5, 4.8, 4.2), side: THREE.DoubleSide, fog: false });
  const flareM = new THREE.SpriteMaterial({ map: flare, color: new THREE.Color(1.5, 1.7, 2.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const dotG = new THREE.BufferGeometry(), dp = []; for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 6; xx++) dp.push((xx - 2.5) * 1.5, (yy - 1.5) * 1.5, 0);
  dotG.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  const dotM = new THREE.PointsMaterial({ size: 1.5, color: new THREE.Color(6, 5.8, 5), sizeAttenuation: true, fog: false, map: flare, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, [x, , z] = at(a, R0 + rows * DR + 1.5, 0), y = rows * DY + 6;
    const g = new THREE.Group(); g.position.set(x, y, z); g.lookAt(0, 4, 0); g.add(new THREE.Points(dotG, dotM)); scene.add(g);
    const sp = new THREE.Sprite(flareM); sp.position.set(x * .985, y, z * .985); sp.scale.set(16, 16, 1); scene.add(sp); }
  // ad boards: LED look, brand lines
  const led = tex(2048, 128, (g, w, h) => {
    g.fillStyle = '#0B0D10'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    const items = [['LOCKED IN', '#00E5FF'], ['STOP THINKING. START PLAYING.', '#F2F2F2'], ['@LOCKEDIN.ATHLETES', '#00E5FF'], ['THE FULL 12-WEEK PLAN', '#F2F2F2']]; let x = 30;
    for (let i = 0; i < 6; i++) { const [t, c] = items[i % items.length]; g.fillStyle = c; g.font = '800 78px BC, sans-serif'; g.fillText(t, x, 68); x += g.measureText(t).width + 60; g.fillStyle = '#00E5FF'; g.fillRect(x - 36, 34, 8, 66); }
    g.fillStyle = 'rgba(0,0,0,.42)'; for (let yy = 0; yy < h; yy += 4) g.fillRect(0, yy, w, 1.4); for (let xx = 0; xx < w; xx += 4) g.fillRect(xx, 0, 1.4, h);
  }, { repeat: [-12, 1] });
  const boards = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 1.1, 128, 1, true), new THREE.MeshBasicMaterial({ map: led, color: new THREE.Color(1.5, 1.5, 1.5), side: THREE.BackSide }));
  boards.scale.set(SX, 1, SZ); boards.position.y = 0.55; scene.add(boards);
  return { update(t) { groups.forEach((m, i) => { const ph = t * (1.3 + i * .37) + i * 2.1; m.material.opacity = Math.max(0, Math.sin(ph) * Math.sin(ph * 2.7 + 1)) > .35 ? .9 : .15; }); } };
}

// ------------------------------------------------------------------ image-based light for speculars (night stadium)
function buildEnv(renderer, scene) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0b1826, side: THREE.BackSide })));
  for (const [x, y, z] of [[-30, 34, -22], [32, 34, -20], [-28, 34, 30], [30, 34, 28], [0, 40, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 11.5, 10), side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); }
  const fl = new THREE.Mesh(new THREE.CircleGeometry(70, 32), new THREE.MeshBasicMaterial({ color: 0x1e5c2c })); fl.rotation.x = -Math.PI / 2; fl.position.y = -1; s.add(fl);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.03); pm.dispose();
  scene.environment = rt.texture; scene.environmentIntensity = 0.55;
}

export function buildWorld(renderer, scene) {
  buildEnv(renderer, scene); buildPitch(scene);
  const st = buildStadium(scene);
  return { update: t => st.update(t) };
}

// ------------------------------------------------------------------ ball: true truncated-icosahedron panels
export function makeBall(scene) {
  const phi = (1 + Math.sqrt(5)) / 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), pent = [], hex = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) { pent.push(V3(0, a, b), V3(a, b, 0), V3(b, 0, a)); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) hex.push(V3(a, b, c));
  for (const a of [-1, 1]) for (const b of [-phi, phi]) { hex.push(V3(0, a / phi, b), V3(a / phi, b, 0), V3(b, 0, a / phi)); }
  const faces = [...pent.map(v => ({ v, k: 1 / 2.327, p: 1 })), ...hex.map(v => ({ v, k: 1 / 2.267, p: 0 }))];
  const W = 2048, H = 1024, cimg = new ImageData(W, H), bimg = new ImageData(W, H), p = new THREE.Vector3();
  for (let y = 0; y < H; y++) { const lat = (0.5 - (y + .5) / H) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < W; x++) { const lon = ((x + .5) / W - 0.5) * TAU; p.set(Math.cos(lon) * cl, sl, -Math.sin(lon) * cl);
      let b1 = -9, b2 = -9, pb = 0; for (const f of faces) { const s = p.dot(f.v) * f.k * 2.3; if (s > b1) { b2 = b1; b1 = s; pb = f.p; } else if (s > b2) b2 = s; }
      const seam = Math.min(1, Math.max(0, 1 - (b1 - b2) / 0.012)), i = (y * W + x) * 4, base = pb ? 22 : 244, c = Math.round(base * (1 - seam * (pb ? 0 : .38)));
      cimg.data[i] = c; cimg.data[i + 1] = c; cimg.data[i + 2] = c + (pb ? 3 : 0); cimg.data[i + 3] = 255;
      const bv = Math.round(150 - seam * 110 + (pb ? -6 : 0)); bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bv; bimg.data[i + 3] = 255; } }
  const mk = (img, linear) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const m = new THREE.Mesh(new THREE.SphereGeometry(.11, 48, 36), new THREE.MeshPhysicalMaterial({ map: mk(cimg, false), bumpMap: mk(bimg, true), bumpScale: 0.6, roughness: .38, clearcoat: .5, clearcoatRoughness: .3 }));
  m.castShadow = true; scene.add(m); return m;
}

// ------------------------------------------------------------------ athlete (same joints and pivots as the old mannequin)
const fabric = (() => { let t; return () => t || (t = tex(128, 128, (g, w, h) => { const r = mulberry(21); g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.015 + r() * 0.02})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(0,0,0,${0.01 + r() * 0.02})`; g.fillRect(x, 0, 1, h); } }, { repeat: [9, 9] })); })();
const blobTex = (() => { let t; return () => t || (t = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.6, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); })();
const lathe = (pts, seg = 22, sz = 1) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); if (sz !== 1) g.scale(1, 1, sz); return g; };   // points ascend in y

export function makeAthlete(scene, o, reg) {
  const root = new THREE.Group(), P = { root, seed: reg.length * 1.9 + 0.4 }, skinC = o.skin ?? 0xe0a67e;
  const M = (color, rough, ex = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...ex });
  const mSkin = M(skinC, .55), mShirt = M(o.shirt, .86, { map: fabric() }), mSleeve = M(o.sleeve ?? o.shirt, .86, { map: fabric() }), mShorts = M(o.shorts, .8, { map: fabric() }),
    mSock = M(o.sock, .9, { map: fabric() }), mTrim = M(o.trim, .6), mBoot = M(o.boot, .42), mSole = M(0x0c0e12, .6), mHair = M(o.hair ?? 0x3a2417, .92), mDark = M(0x15100e, .8);
  const add = (geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; parent.add(m); return m; };
  const pel = new THREE.Group(); pel.position.y = 0.95; pel.rotation.order = 'YXZ'; root.add(pel); P.pel = pel;
  add(lathe([[0, -0.12], [0.115, -0.12], [0.15, -0.06], [0.155, -0.02], [0.15, 0.0], [0, 0.0]], 24, 0.76), mShorts, pel);
  const sp = new THREE.Group(); sp.rotation.order = 'YXZ'; pel.add(sp); P.sp = sp;
  add(lathe([[0, -0.07], [0.172, -0.07], [0.167, 0.0], [0.156, 0.10], [0.162, 0.22], [0.178, 0.36], [0.192, 0.46], [0.198, 0.54], [0.17, 0.60], [0.10, 0.645], [0.055, 0.665], [0, 0.67]], 28, 0.74), mShirt, sp);
  { const collar = add(new THREE.TorusGeometry(0.062, 0.011, 8, 24), mTrim, sp, 0, 0.652, 0.004, false); collar.rotation.x = Math.PI / 2; collar.scale.set(1, 1, 0.9);
    const mk = (txt, col, bg) => { const t = tex(128, 128, (g) => { if (bg) { g.fillStyle = bg; g.fillRect(8, 8, 112, 112); } g.fillStyle = col; g.font = '800 92px BC, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70); }); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .8 }); };
    if (o.badge !== false) { const b = new THREE.Mesh(new THREE.PlaneGeometry(.075, .075), mk('LI', '#04141a', '#00E5FF')); b.position.set(.085, .47, .134); sp.add(b); }
    if (o.num) { const n = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), mk(o.num, o.numcol || '#14233f')); n.position.set(0, .4, -.1345); n.rotation.y = Math.PI; sp.add(n); } }
  add(new THREE.CylinderGeometry(.047, .056, .12, 14), mSkin, sp, 0, 0.69, 0);
  const hd = new THREE.Group(); hd.position.y = 0.78; sp.add(hd); P.hd = hd;
  { const cr = add(new THREE.SphereGeometry(.108, 32, 26), mSkin, hd, 0, .066, 0); cr.scale.set(.92, 1.17, 1.0);
    const chin = add(new THREE.SphereGeometry(.046, 16, 12), mSkin, hd, 0, -.012, .05, false); chin.scale.set(1.15, .8, .9);
    for (const s of [-1, 1]) { const ear = add(new THREE.SphereGeometry(.03, 10, 8), mSkin, hd, s * .102, .062, -.006, false); ear.scale.set(.36, .85, .6);
      add(new THREE.BoxGeometry(.036, .008, .01), mHair, hd, s * .04, .107, .1, false).rotation.z = -s * .1;
      add(new THREE.SphereGeometry(.0105, 8, 8), mDark, hd, s * .04, .082, .103, false); }
    const nose = add(new THREE.SphereGeometry(.017, 10, 8), mSkin, hd, 0, .052, .113, false); nose.scale.set(1, 1.35, 1.2);
    add(new THREE.BoxGeometry(.04, .005, .006), M(0x7a3f3a, .6), hd, 0, .012, .108, false);
    const hair = add(new THREE.SphereGeometry(.116, 26, 18, 0, TAU, 0, Math.PI * .53), mHair, hd, 0, .09, -.016); hair.scale.set(.97, 1.16, 1.07); hair.rotation.x = -.62;
    const top = add(new THREE.SphereGeometry(.085, 16, 10), mHair, hd, 0, .162, -.016, false); top.scale.set(1, .46, 1.1); }
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.215, 0.56, 0); sp.add(sh); P['sh' + k] = sh;
    add(new THREE.SphereGeometry(.05, 16, 12), mSleeve, sh);
    add(lathe([[0.037, -0.29], [0.042, -0.22], [0.048, -0.12], [0.05, -0.04], [0.046, 0.02], [0, 0.03]], 16), mSkin, sh);
    add(lathe([[0.053, -0.12], [0.055, -0.105], [0.054, -0.05], [0.052, 0.0], [0.049, 0.03], [0, 0.035]], 16), mSleeve, sh);
    add(new THREE.TorusGeometry(0.0535, 0.0048, 6, 18), mTrim, sh, 0, -0.118, 0, false).rotation.x = Math.PI / 2;
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el); P['fa' + k] = el;
    add(new THREE.SphereGeometry(.037, 12, 10), mSkin, el);
    add(lathe([[0.026, -0.27], [0.03, -0.22], [0.038, -0.12], [0.04, -0.05], [0.037, 0.0], [0, 0.0]], 16), mSkin, el);
    const hand = new THREE.Group(); hand.position.y = -0.27; el.add(hand); P['hn' + k] = hand;
    const palm = add(new THREE.SphereGeometry(1, 12, 10), mSkin, hand, 0, -.045, 0, false); palm.scale.set(.032, .047, .02);
    const fing = add(new THREE.SphereGeometry(1, 12, 10), mSkin, hand, 0, -.088, .004, false); fing.scale.set(.028, .04, .015);
    const th = add(new THREE.CapsuleGeometry(.0105, .03, 4, 8), mSkin, hand, s * -.026, -.05, .012, false); th.rotation.z = s * .5; }
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const hp = new THREE.Group(); hp.position.set(s * 0.095, -0.02, 0); pel.add(hp); P['hp' + k] = hp;
    add(lathe([[0.05, -0.43], [0.058, -0.38], [0.071, -0.28], [0.082, -0.15], [0.088, -0.05], [0.085, 0.02], [0, 0.03]], 20), mSkin, hp);
    add(lathe([[0.094, -0.255], [0.097, -0.23], [0.096, -0.12], [0.093, -0.02], [0.088, 0.02], [0, 0.026]], 22), mShorts, hp);
    const kn = new THREE.Group(); kn.position.y = -0.43; hp.add(kn); P['kn' + k] = kn;
    add(new THREE.SphereGeometry(.05, 14, 12), mSkin, kn);
    add(new THREE.SphereGeometry(.03, 12, 10), mSkin, kn, 0, 0.004, 0.034, false).scale.set(1, .8, .5);
    add(lathe([[0.034, -0.42], [0.04, -0.36], [0.052, -0.24], [0.059, -0.14], [0.057, -0.06], [0.053, 0.0], [0, 0.0]], 20), mSock, kn);
    add(new THREE.TorusGeometry(0.056, 0.007, 6, 20), mTrim, kn, 0, -0.045, 0, false).rotation.x = Math.PI / 2;
    const ank = new THREE.Group(); ank.position.y = -0.42; kn.add(ank); P['an' + k] = ank;
    const up = add(new THREE.CapsuleGeometry(.043, .165, 6, 14), mBoot, ank, 0, -.03, .078); up.rotation.x = Math.PI / 2; up.scale.set(1, 1, .8);
    const heel = add(new THREE.SphereGeometry(.05, 14, 12), mBoot, ank, 0, -.016, -.006); heel.scale.set(1, 1.05, 1.05);
    add(new THREE.BoxGeometry(.03, .004, .08), M(0xf2f2f2, .7), ank, 0, .003, .085, false);
    add(new THREE.BoxGeometry(.084, .01, .272), mSole, ank, 0, -.0685, .064);
    for (const [sx, sz] of [[-.032, .165], [.032, .165], [-.03, .09], [.03, .09], [-.026, -.04], [.026, -.04]]) { const st = add(new THREE.ConeGeometry(.01, .015, 6), mSole, ank, sx, -.0805, sz, false); st.rotation.x = Math.PI; }
  }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.8), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.006; blob.renderOrder = 1; root.add(blob); P.blob = blob;
  scene.add(root); reg.push(P); return P;
}

// ------------------------------------------------------------------ post: DOF, bloom, grade, vignette, grain
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export function makePost(renderer, W, H) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H), colorSpace: THREE.LinearSRGBColorSpace });
  const mkRT = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const a1 = mkRT(W >> 2, H >> 2), a2 = mkRT(W >> 2, H >> 2), c1 = mkRT(W >> 4, H >> 4), c2 = mkRT(W >> 4, H >> 4);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs.add(quad);
  const SM = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = SM(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = (texture2D(t, vUv + px*vec2(-1.,-1.)).rgb + texture2D(t, vUv + px*vec2(1.,-1.)).rgb + texture2D(t, vUv + px*vec2(-1.,1.)).rgb + texture2D(t, vUv + px*vec2(1.,1.)).rgb) * .25;
    float l = max(c.r, max(c.g, c.b)); vec3 b = c * clamp((l - .95) / (l + .35), 0., 1.); gl_FragColor = vec4(min(b, vec3(9.)), 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const down = SM(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor = vec4((texture2D(t, vUv + px*vec2(-1.,-1.)).rgb + texture2D(t, vUv + px*vec2(1.,-1.)).rgb + texture2D(t, vUv + px*vec2(-1.,1.)).rgb + texture2D(t, vUv + px*vec2(1.,1.)).rgb) * .25, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const blur = SM(`varying vec2 vUv; uniform sampler2D t; uniform vec2 dir; void main(){ vec3 s = texture2D(t, vUv).rgb * .2270270270; s += (texture2D(t, vUv + dir*1.3846153846).rgb + texture2D(t, vUv - dir*1.3846153846).rgb) * .3162162162; s += (texture2D(t, vUv + dir*3.2307692308).rgb + texture2D(t, vUv - dir*3.2307692308).rgb) * .0702702703; gl_FragColor = vec4(s, 1.); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
  const fin = SM(`varying vec2 vUv; uniform sampler2D tS, tD, tA, tC; uniform vec2 px; uniform float near, far, focus, aperture, dead, maxCoc, time, exposure, bloomA, bloomC;
    float lin(float d){ float z = d*2. - 1.; return 2.*near*far / (far + near - z*(far - near)); }
    float coc(vec2 uv){ float z = lin(texture2D(tD, uv).r); return clamp((abs(1./focus - 1./z) - dead) * aperture, 0., maxCoc); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x + .03)) / (x*(2.43*x + .59) + .14), 0., 1.); }
    void main(){
      vec3 col = texture2D(tS, vUv).rgb; float c0 = coc(vUv);
      if (c0 > .6) { vec3 acc = col; float ws = 1.;
        for (int i = 0; i < 28; i++) { float r = sqrt((float(i) + .5) / 28.), a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * r * c0; vec2 uv = vUv + o * px; float cs = coc(uv);
          float w = clamp(cs / max(length(o), 1.), 0., 1.); acc += texture2D(tS, uv).rgb * w; ws += w; }
        col = acc / ws; }
      col += texture2D(tA, vUv).rgb * bloomA + texture2D(tC, vUv).rgb * bloomC;
      col = aces(col * exposure / .6);
      float lum = dot(col, vec3(.2126, .7152, .0722));
      col = mix(vec3(lum), col, 1.07); col += (1. - lum) * vec3(-.004, .004, .012) * .6; col = col + (col - .5) * .06 * (1. - abs(lum*2. - 1.));
      float v = smoothstep(1.2, .3, length((vUv - .5) * vec2(1., 1.18))); col *= mix(.66, 1., v);
      col += (hash(vUv * vec2(1080., 1920.) + fract(time * 7.13) * 91.7) - .5) * .028 * (1. - lum * .55);
      col = max(col, 0.); col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - .055, step(.0031308, col));
      gl_FragColor = vec4(col, 1.); }`,
    { tS: { value: rt.texture }, tD: { value: rt.depthTexture }, tA: { value: a1.texture }, tC: { value: c1.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) },
      near: { value: .05 }, far: { value: 300 }, focus: { value: 4 }, aperture: { value: 62 }, dead: { value: .035 }, maxCoc: { value: 13 }, time: { value: 0 }, exposure: { value: 1.05 }, bloomA: { value: .32 }, bloomC: { value: .55 } });
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, qc); };
  return { rt, render(scene, camera, t, focus) {
    renderer.setRenderTarget(rt); renderer.render(scene, camera);
    bright.uniforms.t.value = rt.texture; bright.uniforms.px.value.set(1 / W, 1 / H); pass(bright, a1);
    blur.uniforms.t.value = a1.texture; blur.uniforms.dir.value.set(1 / (W >> 2), 0); pass(blur, a2);
    blur.uniforms.t.value = a2.texture; blur.uniforms.dir.value.set(0, 1 / (H >> 2)); pass(blur, a1);
    down.uniforms.t.value = a1.texture; down.uniforms.px.value.set(2 / (W >> 2), 2 / (H >> 2)); pass(down, c1);
    blur.uniforms.t.value = c1.texture; blur.uniforms.dir.value.set(1 / (W >> 4), 0); pass(blur, c2);
    blur.uniforms.t.value = c2.texture; blur.uniforms.dir.value.set(0, 1 / (H >> 4)); pass(blur, c1);
    fin.uniforms.focus.value = focus; fin.uniforms.time.value = t; fin.uniforms.near.value = camera.near; fin.uniforms.far.value = camera.far;
    pass(fin, null); } };
}
