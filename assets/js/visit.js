/* HD Company — 3D office walkthrough (demo).
   three.js is bundled locally; every mesh is built in code (no models, no textures from the web). */
import * as THREE from '../three.module.min.js';
import { GLTFLoader } from '../jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../jsm/libs/meshopt_decoder.module.js';

const I18N = window.VISIT_I18N || { stations: [], ui: {} };
const U = I18N.ui || {};
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const fallbackEl = document.getElementById('fallback');
const introEl = document.getElementById('intro');
const pauseEl = document.getElementById('pause');
const cardEl = document.getElementById('station-card');
const planEl = document.getElementById('plan');
const joyEl = document.getElementById('joy');
const canvas = document.getElementById('scene');
const hudKeys = document.getElementById('keys');

function showFallback() {
  if (fallbackEl) { fallbackEl.hidden = false; }
  if (introEl) { introEl.hidden = true; }
  if (canvas) { canvas.style.display = 'none'; }
  const hud = document.getElementById('hud');
  if (hud) { hud.style.display = 'none'; }
}

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

if (!webglOK()) {
  showFallback();
} else {
  try { boot(); } catch (err) { console.error(err); showFallback(); }
}

function boot() {
  /* ---------- renderer / scene ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(quality);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1a27);

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 120);
  camera.rotation.order = 'YXZ';

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xe6eef7, 0x6b7c8c, 0.9));
  scene.add(new THREE.AmbientLight(0xffffff, 0.22));
  const sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(14, 22, 8);
  scene.add(sun);
  const roomLights = [
    [5, 2.7, 4.5], [18, 2.7, 4.5], [6, 2.7, 13.5], [19, 2.7, 13.5]
  ];
  roomLights.forEach(([x, y, z]) => {
    const p = new THREE.PointLight(0xfff2dd, 9, 16, 2);
    p.position.set(x, y - 0.25, z);
    scene.add(p);
  });

  /* ---------- shared helpers ---------- */
  const colliders = [];               // {x1,x2,z1,z2}
  const addCollider = (x, z, w, d) => colliders.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 });

  const MAT = {
    wall: new THREE.MeshLambertMaterial({ color: 0xe9eef4 }),
    wallDark: new THREE.MeshLambertMaterial({ color: 0xd6dfe8 }),
    floor: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    ceiling: new THREE.MeshLambertMaterial({ color: 0xdfe7ef }),
    wood: new THREE.MeshLambertMaterial({ color: 0xb08954 }),
    woodDark: new THREE.MeshLambertMaterial({ color: 0x8a6a3f }),
    fabric: new THREE.MeshLambertMaterial({ color: 0x35506b }),
    fabricLight: new THREE.MeshLambertMaterial({ color: 0x8fa3b6 }),
    metal: new THREE.MeshLambertMaterial({ color: 0x9aa7b3 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x25313c }),
    screen: new THREE.MeshBasicMaterial({ color: 0x16212c }),
    leaf: new THREE.MeshLambertMaterial({ color: 0x3f7d52 }),
    pot: new THREE.MeshLambertMaterial({ color: 0x9c7c5c }),
    gold: new THREE.MeshBasicMaterial({ color: 0xd8a44a }),
    glass: new THREE.MeshLambertMaterial({ color: 0xbfd8ea, transparent: true, opacity: 0.35 })
  };

  const box = (w, h, d, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (ry) { m.rotation.y = ry; }
    scene.add(m);
    return m;
  };

  const cyl = (rt, rb, h, seg, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };

  /* ---------- floor (procedural tile texture, generated in the browser) ---------- */
  function floorTexture() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#c9d3dc'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#c0cbd5'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = '#aeb9c4'; g.lineWidth = 3;
    g.strokeRect(0, 0, s, s); g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(26, 18);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  const FLOOR_W = 26, FLOOR_D = 18, WALL_H = 3.0, T = 0.22;
  MAT.floor.map = floorTexture();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_D), MAT.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(FLOOR_W / 2, 0, FLOOR_D / 2);
  scene.add(floor);

  /* ---------- walls ---------- */
  function wallSeg(x1, z1, x2, z2, h = WALL_H) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) { return; }
    const horizontal = Math.abs(dx) > Math.abs(dz);
    const w = horizontal ? len : T;
    const d = horizontal ? T : len;
    box(w, h, d, MAT.wall, (x1 + x2) / 2, h / 2, (z1 + z2) / 2);
    colliders.push({ x1: (x1 + x2) / 2 - w / 2, x2: (x1 + x2) / 2 + w / 2, z1: (z1 + z2) / 2 - d / 2, z2: (z1 + z2) / 2 + d / 2 });
  }

  // perimeter, with the entrance gap on the south wall (x 4.2 .. 6.4)
  wallSeg(0, 0, 4.2, 0); wallSeg(6.4, 0, 26, 0);
  wallSeg(26, 0, 26, 18);
  wallSeg(26, 18, 0, 18);
  wallSeg(0, 18, 0, 0);
  // lobby <-> training hall (x = 10), door z 4.2 .. 6.6
  wallSeg(10, 0, 10, 4.2); wallSeg(10, 6.6, 10, 9);
  // south of the back rooms (z = 9), doors at x 3.4..5.8 and x 16..18.4
  wallSeg(0, 9, 3.4, 9); wallSeg(5.8, 9, 16, 9); wallSeg(18.4, 9, 26, 9);
  // consulting <-> hiring (x = 12), door z 12.2 .. 14.6
  wallSeg(12, 9, 12, 12.2); wallSeg(12, 14.6, 12, 18);

  // glass entrance door frame
  box(2.2, 2.4, 0.06, MAT.glass, 5.3, 1.2, 0.02);
  box(0.08, 2.5, 0.16, MAT.metal, 4.2, 1.25, 0.02);
  box(0.08, 2.5, 0.16, MAT.metal, 6.4, 1.25, 0.02);

  // skirting accent on the lobby side
  box(9.8, 0.12, 0.05, MAT.wallDark, 5, 0.06, 0.14);

  /* ---------- ceilings + light panels ---------- */
  const ceilingMat = MAT.ceiling;
  [[0, 0, 10, 9], [10, 0, 16, 9], [0, 9, 12, 9], [12, 9, 14, 9]].forEach(([x, z, w, d]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilingMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x + w / 2, WALL_H, z + d / 2);
    scene.add(m);
  });
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xfff3e0 });
  [[5, 3], [5, 6.5], [14, 3], [22, 3], [14, 6.5], [22, 6.5], [6, 12], [6, 15.5], [19, 12], [19, 15.5]].forEach(([x, z]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.6), panelMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, WALL_H - 0.02, z);
    scene.add(m);
  });

  /* ---------- text label helper (canvas sprite) ---------- */
  function label(text, x, y, z, scale = 1) {
    const c = document.createElement('canvas');
    const pad = 18;
    const ctx = c.getContext('2d');
    const font = '600 44px system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
    c.width = w; c.height = 88;
    const g = c.getContext('2d');
    g.font = font;
    g.fillStyle = 'rgba(12,26,39,.82)';
    const r = 16;
    g.beginPath();
    g.moveTo(r, 0); g.lineTo(c.width - r, 0); g.quadraticCurveTo(c.width, 0, c.width, r);
    g.lineTo(c.width, c.height - r); g.quadraticCurveTo(c.width, c.height, c.width - r, c.height);
    g.lineTo(r, c.height); g.quadraticCurveTo(0, c.height, 0, c.height - r);
    g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.fill();
    g.fillStyle = '#f2f7fb';
    g.textBaseline = 'middle';
    g.fillText(text, pad, c.height / 2 + 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, sizeAttenuation: false }));
    const h = 0.042 * scale;                       // constant on-screen height, whatever the distance
    sp.scale.set(h * (c.width / c.height), h, 1);
    sp.position.set(x, y, z);
    scene.add(sp);
    return sp;
  }

  // wall sign in the lobby (company name as text, no logo artwork)
  function wallSign(text, x, y, z, ry) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#0a1f33'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#d8a44a'; g.fillRect(0, c.height - 16, c.width, 16);
    g.fillStyle = '#ffffff';
    g.font = '700 96px system-ui, "Segoe UI", Tahoma, Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, c.width / 2, c.height / 2 - 6);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  }
  wallSign('HD COMPANY', 0.13, 2.05, 4.6, Math.PI / 2);

  /* ---------- furniture ---------- */
  const chair = (x, z, ry = 0) => {
    box(0.5, 0.06, 0.5, MAT.dark, x, 0.45, z, ry);
    box(0.5, 0.55, 0.06, MAT.dark, x + Math.sin(ry) * -0.22, 0.72, z + Math.cos(ry) * -0.22, ry);
    box(0.06, 0.45, 0.06, MAT.metal, x, 0.22, z);
    box(0.4, 0.04, 0.4, MAT.metal, x, 0.02, z);
    addCollider(x, z, 0.6, 0.6);
  };
  const plant = (x, z, s = 1) => {
    cyl(0.26 * s, 0.2 * s, 0.42 * s, 12, MAT.pot, x, 0.21 * s, z);
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46 * s, 0), MAT.leaf);
    f.position.set(x, 0.85 * s, z);
    f.scale.set(1, 1.25, 1);
    scene.add(f);
    addCollider(x, z, 0.5, 0.5);
  };
  const desk = (x, z, w = 2.2, d = 1.0, ry = 0) => {
    box(w, 0.08, d, MAT.wood, x, 0.74, z, ry);
    const lx = Math.cos(ry) * (w / 2 - 0.15), lz = Math.sin(ry) * (w / 2 - 0.15);
    box(0.08, 0.74, d - 0.1, MAT.woodDark, x - lx, 0.37, z - lz, ry);
    box(0.08, 0.74, d - 0.1, MAT.woodDark, x + lx, 0.37, z + lz, ry);
    addCollider(x, z, Math.abs(Math.cos(ry)) * w + 0.2, Math.abs(Math.cos(ry)) * d + Math.abs(Math.sin(ry)) * w + 0.2);
  };

  // --- lobby
  box(1.0, 1.05, 3.0, MAT.wood, 1.7, 0.52, 4.6);          // reception counter
  box(1.12, 0.07, 3.14, MAT.woodDark, 1.7, 1.08, 4.6);    // counter top
  addCollider(1.7, 4.6, 1.2, 3.2);
  chair(0.9, 4.6, Math.PI / 2);
  box(0.7, 0.06, 1.7, MAT.fabric, 7.4, 0.42, 2.6);        // sofa
  box(0.2, 0.5, 1.7, MAT.fabric, 7.75, 0.62, 2.6);
  addCollider(7.4, 2.6, 0.9, 1.8);
  box(1.2, 0.38, 0.8, MAT.woodDark, 5.9, 0.19, 2.6);      // coffee table
  addCollider(5.9, 2.6, 1.3, 0.9);
  plant(9.2, 1.2); plant(9.2, 8.0); plant(0.8, 8.3);
  box(3.0, 0.9, 0.12, MAT.wallDark, 5, 1.7, 8.85);        // reception backdrop panel

  // --- training hall
  box(0.06, 2.0, 3.6, MAT.screen, 25.85, 1.6, 4.5);       // screen on the east wall
  box(0.1, 2.2, 3.8, MAT.dark, 25.9, 1.6, 4.5);
  [[13.6, 2.2], [13.6, 4.5], [13.6, 6.8], [17.6, 2.2], [17.6, 4.5], [17.6, 6.8], [21.6, 2.2], [21.6, 4.5], [21.6, 6.8]].forEach(([x, z]) => {
    box(1.9, 0.06, 0.75, MAT.wood, x, 0.73, z);
    box(0.06, 0.73, 0.06, MAT.metal, x - 0.85, 0.36, z);
    box(0.06, 0.73, 0.06, MAT.metal, x + 0.85, 0.36, z);
    addCollider(x, z, 1.9, 0.75);
    chair(x - 0.45, z + 0.95, Math.PI); chair(x + 0.45, z + 0.95, Math.PI);
  });
  box(0.9, 1.1, 0.5, MAT.woodDark, 23.4, 0.55, 1.1);      // podium
  addCollider(23.4, 1.1, 1.0, 0.6);

  // --- consulting office
  desk(5, 13.4, 2.6, 1.1);
  chair(5, 14.4, Math.PI);
  chair(4.1, 12.5, 0); chair(5.9, 12.5, 0);
  box(0.4, 2.2, 2.6, MAT.woodDark, 0.4, 1.1, 15.6);       // bookshelf
  addCollider(0.4, 15.6, 0.5, 2.6);
  const roundTable = cyl(1.05, 1.05, 0.07, 28, MAT.wood, 8.6, 0.74, 15.8);
  cyl(0.14, 0.2, 0.74, 10, MAT.metal, 8.6, 0.37, 15.8);
  addCollider(8.6, 15.8, 2.1, 2.1);
  chair(8.6, 14.6, Math.PI); chair(8.6, 17.0, 0); chair(7.4, 15.8, Math.PI / 2); chair(9.8, 15.8, -Math.PI / 2);
  plant(11.2, 10.2);

  // --- hiring / HR
  desk(15.5, 12.2, 2.2, 1.0);
  chair(15.5, 11.3, 0);
  desk(15.5, 16.2, 2.2, 1.0);
  chair(15.5, 17.1, Math.PI);
  box(1.0, 1.4, 0.5, MAT.metal, 24.6, 0.7, 10.4);         // filing cabinets
  box(1.0, 1.4, 0.5, MAT.metal, 24.6, 0.7, 11.0);
  addCollider(24.6, 10.7, 1.1, 1.2);
  box(2.6, 0.06, 1.1, MAT.wood, 20.6, 0.74, 15.4);        // interview table
  box(0.08, 0.74, 0.08, MAT.metal, 19.4, 0.37, 15.4);
  box(0.08, 0.74, 0.08, MAT.metal, 21.8, 0.37, 15.4);
  addCollider(20.6, 15.4, 2.6, 1.1);
  chair(20.6, 14.5, Math.PI); chair(20.6, 16.3, 0);
  plant(13.0, 17.2); plant(25.0, 17.2);

  /* ---------- stations ---------- */
  const STATIONS = [
    { key: 0, x: 3.6, z: 4.6, labelAt: [3.6, 2.35, 4.6] },   // reception
    { key: 1, x: 18.6, z: 4.6, labelAt: [18.6, 2.35, 4.6] }, // training
    { key: 2, x: 5.0, z: 12.2, labelAt: [5.0, 2.35, 12.2] }, // consulting
    { key: 3, x: 20.6, z: 13.9, labelAt: [20.6, 2.35, 13.9] }
  ];
  const rings = STATIONS.map((s) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.1, 36),
      new THREE.MeshBasicMaterial({ color: 0xd8a44a, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, 0.02, s.z);
    scene.add(ring);
    return ring;
  });
  STATIONS.forEach((s, i) => {
    const st = (I18N.stations || [])[i];
    if (st && st.name) { label(st.name, s.labelAt[0], 2.15, s.labelAt[2], 1); }
  });


  /* ---------- people: CC0 rigged GLB characters (Quaternius), capsule stand-ins as fallback ---------- */
  const PEOPLE = [
    { i: 0, file: 'Female_Casual', x: 0.85, z: 4.6, ry: Math.PI / 2, shirt: 0xeef2f6, pants: 0x2b3440, skin: 0xd9a880, hair: 0x2b2118 },
    { i: 1, file: 'Male_Shirt', x: 23.2, z: 2.8, ry: -Math.PI / 2, shirt: 0xe9eef4, pants: 0x2b3440, skin: 0xc99a72, hair: 0x1d1712,
      pace: { a: [23.2, 2.8], b: [22.6, 6.6] } },
    { i: 2, file: 'Male_Suit', x: 5.0, z: 14.35, ry: Math.PI, shirt: 0x27415c, pants: 0x22303c, skin: 0xe0b389, hair: 0x241a12 },
    { i: 3, file: 'Male_Casual', x: 20.6, z: 16.55, ry: Math.PI, shirt: 0x3d4f60, pants: 0x2b3440, skin: 0xcf9f78, hair: 0x2a1f17 }
  ];
  const peopleMeshes = [];
  const MAT_TROUSER = new THREE.MeshLambertMaterial({ color: 0x2b3440 });
  const MAT_SHOE = new THREE.MeshLambertMaterial({ color: 0x161d25 });
  const MAT_GOLD = new THREE.MeshLambertMaterial({ color: 0xc08a2e });
  const Y_AXIS = new THREE.Vector3(0, 1, 0);

  const cap = (r, len, mat, seg) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, seg || 8), mat);
  const ball = (r, mat, w, h) => new THREE.Mesh(new THREE.SphereGeometry(r, w || 8, h || 6), mat);

  // ---- capsule stand-in (used while models load, and on weak / failing WebGL)
  function makeStandIn(p) {
    const g = new THREE.Group();
    const skin = new THREE.MeshLambertMaterial({ color: p.skin });
    const shirt = new THREE.MeshLambertMaterial({ color: p.shirt });
    const hairMat = new THREE.MeshLambertMaterial({ color: p.hair });
    const hips = new THREE.Group();
    hips.position.y = 0.95;
    g.add(hips);
    const pelvis = ball(0.145, MAT_TROUSER, 10, 8);
    pelvis.scale.set(1.02, 0.8, 0.78);
    hips.add(pelvis);
    const torso = new THREE.Group();
    torso.position.y = 1.02;
    g.add(torso);
    const chest = cap(0.15, 0.10, shirt, 10);
    chest.position.y = 0.20;
    chest.scale.set(1.14, 1, 0.74);
    torso.add(chest);
    [-1, 1].forEach((sx) => {
      const sh = ball(0.062, shirt);
      sh.position.set(0.175 * sx, 0.355, 0);
      torso.add(sh);
    });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.054, 0.10, 10), skin);
    neck.position.y = 0.475;
    torso.add(neck);
    const head = new THREE.Group();
    head.position.y = 0.545;
    torso.add(head);
    const skull = ball(0.121, skin, 14, 10);
    skull.scale.set(0.94, 1.06, 0.98);
    head.add(skull);
    const hair = ball(0.126, hairMat, 14, 10);
    hair.scale.set(1, 0.84, 1);
    hair.position.set(0, 0.028, -0.014);
    head.add(hair);
    const arms = [];
    [-1, 1].forEach((sx) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0.185 * sx, 0.345, 0);
      torso.add(shoulder);
      const upper = cap(0.046, 0.145, shirt, 8);
      upper.position.y = -0.12;
      shoulder.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.245;
      shoulder.add(elbow);
      const fore = cap(0.040, 0.145, skin, 8);
      fore.position.y = -0.115;
      elbow.add(fore);
      const hand = ball(0.047, skin, 8, 6);
      hand.scale.set(0.85, 1.15, 0.72);
      hand.position.y = -0.232;
      elbow.add(hand);
      arms.push({ shoulder: shoulder, elbow: elbow, side: sx });
    });
    const legs = [];
    [-1, 1].forEach((sx) => {
      const hip = new THREE.Group();
      hip.position.set(0.095 * sx, -0.02, 0);
      hips.add(hip);
      const thigh = cap(0.071, 0.30, MAT_TROUSER, 8);
      thigh.position.y = -0.215;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.44;
      hip.add(knee);
      const shin = cap(0.054, 0.30, MAT_TROUSER, 8);
      shin.position.y = -0.205;
      knee.add(shin);
      const foot = ball(0.058, MAT_SHOE, 10, 6);
      foot.scale.set(0.95, 0.55, 1.85);
      foot.position.set(0, -0.415, 0.045);
      knee.add(foot);
      legs.push({ hip: hip, knee: knee, side: sx });
    });
    return { g: g, torso: torso, chest: chest, head: head, arms: arms, legs: legs };
  }

  let MODEL_BASE = 'assets/models/';
  try { MODEL_BASE = new URL('../models/', import.meta.url).href; } catch (e) { /* classic bundle */ }
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const people = PEOPLE.map((p) => {
    const root = new THREE.Group();
    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.ry;
    scene.add(root);
    const stand = makeStandIn(p);
    root.add(stand.g);
    return {
      def: p, root: root, stand: stand, mode: 'stand', model: null, mixer: null,
      idle: null, walk: null, current: '', headBone: null, headYaw: 0,
      phase: Math.random() * 6.28, i: p.i, baseRy: p.ry, yaw: p.ry,
      x: p.x, z: p.z, pace: p.pace || null, walkT: 0, walkDir: 1,
      moving: false, step: 0, pause: 0, baseYawTarget: p.ry
    };
  });
  people.forEach((p) => addCollider(p.x, p.z, 0.5, 0.5));

  function useModel(person, gltf) {
    const p = person.def;
    const model = gltf.scene;
    // The rig is already ~1.78 m at its own scale; do not re-scale or offset the root
    // (Box3 on a SkinnedMesh measures the bind pose, not the skinned result).
    // model faces the same way as its root (+Z local)
    model.traverse((o) => {
      if (!o.isMesh) { return; }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m || !m.color) { return; }
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('shirt') >= 0) { m.color.setHex(p.shirt); }
        else if (n.indexOf('pant') >= 0) { m.color.setHex(p.pants); }
        else if (n.indexOf('shoe') >= 0 || n.indexOf('sock') >= 0) { m.color.setHex(0x1a222b); }
      });
      o.userData.person = p.i;
      peopleMeshes.push(o);
      if (o.isSkinnedMesh) { o.frustumCulled = false; }
    });

    person.root.remove(person.stand.g);
    person.stand = null;
    person.root.add(model);
    person.model = model;
    person.mixer = new THREE.AnimationMixer(model);
    const clips = gltf.animations || [];
    const idleClip = clips.find((c) => /idle/i.test(c.name));
    const walkClip = clips.find((c) => /walk/i.test(c.name));
    person.idle = idleClip ? person.mixer.clipAction(idleClip) : null;
    person.walk = walkClip ? person.mixer.clipAction(walkClip) : null;
    if (person.idle) { person.idle.play(); person.current = 'idle'; }
    person.mode = 'model';
  }

  function loadPeople() {
    const inline = window.__MODELS_INLINE || null;
    people.forEach((person) => {
      const src = (inline && inline[person.def.file]) || (MODEL_BASE + person.def.file + '.glb');
      gltfLoader.load(src,
        (gltf) => { try { useModel(person, gltf); } catch (e) { console.warn('model setup failed', e); } },
        undefined,
        (err) => { window.__loadErr = String((err && err.message) || err); });
    });
  }

  function setPersonAction(person, which) {
    if (person.current === which) { return; }
    const next = which === 'walk' ? person.walk : person.idle;
    const prev = person.current === 'walk' ? person.walk : person.idle;
    if (!next) { return; }
    next.reset().setEffectiveWeight(1).fadeIn(0.3).play();
    if (prev) { prev.fadeOut(0.3); }
    person.current = which;
  }

  function updatePerson(p, dt, tNow) {
    // ---- pacing (trainer walks between two points) ----
    if (p.pace) {
      const dx0 = player.x - p.x, dz0 = player.z - p.z;
      const d0 = Math.hypot(dx0, dz0);
      if (d0 < 3.2) { p.moving = false; p.pause = 1.6; }
      else if (p.pause > 0) { p.pause -= dt; p.moving = false; }
      else { p.moving = true; }
      if (p.moving) {
        p.walkT += p.walkDir * dt * 0.11;
        if (p.walkT > 1) { p.walkT = 1; p.walkDir = -1; p.pause = 1.2; }
        if (p.walkT < 0) { p.walkT = 0; p.walkDir = 1; p.pause = 1.2; }
        p.x = p.pace.a[0] + (p.pace.b[0] - p.pace.a[0]) * p.walkT;
        p.z = p.pace.a[1] + (p.pace.b[1] - p.pace.a[1]) * p.walkT;
        p.step += dt * 7.4;
        p.baseYawTarget = Math.atan2((p.pace.b[0] - p.pace.a[0]) * p.walkDir, (p.pace.b[1] - p.pace.a[1]) * p.walkDir);
      }
    }

    // ---- facing the visitor ----
    const dx = player.x - p.x, dz = player.z - p.z;
    const dist = Math.hypot(dx, dz);
    let want = p.moving ? p.baseYawTarget : p.baseRy;
    let headWant = 0;
    if (dist < 6.5 && !p.moving) {
      let a = Math.atan2(dx, dz) - p.baseRy;
      while (a > Math.PI) { a -= Math.PI * 2; }
      while (a < -Math.PI) { a += Math.PI * 2; }
      want = p.baseRy + Math.max(-1.0, Math.min(1.0, a)) * 0.5;
      headWant = Math.max(-0.75, Math.min(0.75, a)) - (want - p.baseRy);
    }
    p.yaw += (want - p.yaw) * (1 - Math.exp(-dt * 2.6));
    p.root.rotation.y = p.yaw;
    p.root.position.x = p.x;
    p.root.position.z = p.z;

    if (p.mode === 'model') {
      p.mixer.update(dt);
      setPersonAction(p, p.moving ? 'walk' : 'idle');
      return;
    }

    // ---- capsule stand-in animation ----
    const br = Math.sin(tNow * 1.5 + p.phase);
    const st = p.stand;
    st.chest.scale.y = 1 + br * 0.013;
    st.chest.scale.x = 1.14 + br * 0.007;
    st.torso.rotation.x = br * 0.012;
    st.g.rotation.z = Math.sin(tNow * 0.7 + p.phase) * 0.008;
    st.g.position.y = Math.abs(Math.sin(p.step)) * 0.012 * (p.moving ? 1 : 0);
    const amp = p.moving ? 0.42 : 0;
    const sw = Math.sin(p.step);
    st.legs.forEach((leg, i) => {
      const s = i === 0 ? 1 : -1;
      const targetHip = p.moving ? sw * amp * s : br * 0.006 * s;
      leg.hip.rotation.x += (targetHip - leg.hip.rotation.x) * (1 - Math.exp(-dt * 12));
      const bend = p.moving ? Math.max(0, -Math.sin(p.step + (i === 0 ? 0 : Math.PI) + 0.5)) * 0.75 : 0.02;
      leg.knee.rotation.x += (bend - leg.knee.rotation.x) * (1 - Math.exp(-dt * 12));
    });
    st.arms.forEach((arm, i) => {
      const s = i === 0 ? 1 : -1;
      const target = p.moving ? -sw * amp * 0.75 * s : br * 0.02;
      arm.shoulder.rotation.x += (target - arm.shoulder.rotation.x) * (1 - Math.exp(-dt * 10));
      arm.shoulder.rotation.z = (0.06 + (p.moving ? 0.02 : 0)) * -arm.side;
      const bend = p.moving ? 0.22 + Math.max(0, sw * s) * 0.25 : 0.08;
      arm.elbow.rotation.x += (bend - arm.elbow.rotation.x) * (1 - Math.exp(-dt * 10));
    });
  }

  /* ---------- clicking a colleague ---------- */
  const personCard = document.getElementById('person-card');
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let cardOpenPerson = -1;

  function openPerson(i) {
    const st = (I18N.stations || [])[i];
    if (!st || !personCard) { return; }
    personCard.querySelector('h3').textContent = st.role || st.name || '';
    const note = personCard.querySelector('.person-note');
    if (note) { note.textContent = U.personNote || ''; }
    personCard.querySelector('.body').textContent = st.body || '';
    const cta = personCard.querySelector('.cta');
    if (cta) { cta.textContent = st.cta || U.talk || 'Talk to us'; cta.href = st.href || 'contact.html'; }
    personCard.hidden = false;
    cardOpenPerson = i;
    closeCard();
  }
  function closePerson() { cardOpenPerson = -1; if (personCard) { personCard.hidden = true; } }
  if (personCard) {
    const cb = personCard.querySelector('.close');
    if (cb) { cb.addEventListener('click', closePerson); }
  }

  function pickAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((cx - r.left) / r.width) * 2 - 1;
    ndc.y = -((cy - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(peopleMeshes, false)[0];
    if (hit && hit.distance < 9) { openPerson(hit.object.userData.person); return true; }
    return false;
  }

  // weak / software rasterisers keep the capsule stand-ins unless ?gfx=high is passed
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  loadPeople();   // the rigs are ~2k triangles each; the capsule stand-ins only cover a load failure
  window.__visitGpu = gpu;
  if (params.get('diag')) {
    const pre = document.createElement('pre');
    pre.id = 'diag';
    pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#000;color:#0f0;font-size:11px';
    document.body.appendChild(pre);
    setInterval(() => {
      const info = { gpu: gpu, soft: soft, err: window.__loadErr || null, rawH: window.__lastH, cam: [player.x, player.z, player.yaw] };
      info.people = people.map((p) => {
        const b = new THREE.Box3().setFromObject(p.root);
        return { i: p.i, mode: p.mode, stand: !!p.stand,
          pos: [Number(p.root.position.x.toFixed(2)), Number(p.root.position.y.toFixed(2)), Number(p.root.position.z.toFixed(2))],
          bbox: [Number(b.min.x.toFixed(2)), Number(b.max.x.toFixed(2)), Number(b.min.y.toFixed(2)), Number(b.max.y.toFixed(2)), Number(b.min.z.toFixed(2)), Number(b.max.z.toFixed(2))] };
      });
      pre.textContent = JSON.stringify(info);
    }, 400);
  }

  /* ---------- player ---------- */
  const player = { x: 5.3, z: 1.5, yaw: Math.PI, pitch: 0 };
  const EYE = 1.62, RADIUS = 0.34, SPEED = 3.1, RUN = 5.4;
  const keys = Object.create(null);
  const move = { x: 0, z: 0 };
  let active = false;
  let nearStation = -1;
  let cardOpen = -1;
  const greetEl = document.getElementById('greet');
  const crossEl = document.getElementById('crosshair');
  let greeted = false;
  let greetTimer = 0;
  function showGreet() {
    if (!greetEl) { return; }
    if (!greetEl.firstChild) { greetEl.appendChild(document.createElement('span')); }
    greetEl.firstChild.textContent = U.greet || '';
    greetEl.hidden = false;
    clearTimeout(greetTimer);
    greetTimer = setTimeout(() => { greetEl.hidden = true; }, 6500);
  }

  function hits(x, z) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x > c.x1 - RADIUS && x < c.x2 + RADIUS && z > c.z1 - RADIUS && z < c.z2 + RADIUS) { return true; }
    }
    return false;
  }

  function tryMove(dx, dz) {
    const nx = player.x + dx;
    if (!hits(nx, player.z)) { player.x = nx; }
    const nz = player.z + dz;
    if (!hits(player.x, nz)) { player.z = nz; }
  }

  /* ---------- overlays ---------- */
  function setIntro(open) { if (introEl) { introEl.hidden = !open; } }
  function setPause(open) { if (pauseEl) { pauseEl.hidden = !open; } }

  function openCard(i) {
    const st = (I18N.stations || [])[i];
    if (!st || !cardEl) { return; }
    cardOpen = i;
    cardEl.querySelector('h3').textContent = st.title || st.name || '';
    cardEl.querySelector('.body').textContent = st.body || '';
    const cta = cardEl.querySelector('.cta');
    if (cta) { cta.textContent = st.cta || U.talk || 'Talk to us'; cta.href = st.href || 'contact.html'; }
    cardEl.hidden = false;
  }
  function closeCard() { cardOpen = -1; if (cardEl) { cardEl.hidden = true; } }

  if (cardEl) {
    const closeBtn = cardEl.querySelector('.close');
    if (closeBtn) { closeBtn.addEventListener('click', closeCard); }
  }

  const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

  function start() {
    active = true;
    setIntro(false);
    setPause(false);
    if (!isTouch && !SHOT && canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
    if (isTouch && joyEl) { joyEl.hidden = false; }
  }

  const enterBtn = document.getElementById('enter');
  if (enterBtn) { enterBtn.addEventListener('click', start); }
  const resumeBtn = document.getElementById('resume');
  if (resumeBtn) { resumeBtn.addEventListener('click', () => { setPause(false); if (canvas.requestPointerLock) { canvas.requestPointerLock(); } }); }
  const planBtn = document.getElementById('plan-btn');
  if (planBtn && planEl) {
    planBtn.addEventListener('click', () => { planEl.hidden = false; });
    planEl.addEventListener('click', (e) => { if (e.target === planEl) { planEl.hidden = true; } });
    const closePlan = document.getElementById('plan-close');
    if (closePlan) { closePlan.addEventListener('click', () => { planEl.hidden = true; }); }
    planEl.querySelectorAll('[data-teleport]').forEach((b) => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.teleport);
        const s = STATIONS[i];
        if (s) {
          player.x = s.x; player.z = s.z + 2.4;
          if (hits(player.x, player.z)) { player.z = s.z - 2.4; }
          player.yaw = Math.atan2(s.x - player.x, s.z - player.z);
          planEl.hidden = true;
          setIntro(false);
          active = true;
        }
      });
    });
  }

  /* ---------- input: keyboard ---------- */
  addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape') {
      closeCard(); closePerson();
      if (document.pointerLockElement) { document.exitPointerLock(); }
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) { e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) { keys[k] = false; } });

  /* ---------- input: mouse look (pointer lock) ---------- */
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) { return; }
    player.yaw -= e.movementX * 0.0022;
    player.pitch -= e.movementY * 0.0022;
    player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch));
  });
  canvas.addEventListener('click', (e) => {
    if (!active) { return; }
    if (document.pointerLockElement === canvas) { pickAt(window.innerWidth / 2, window.innerHeight / 2); return; }
    if (isTouch) { pickAt(e.clientX, e.clientY); return; }
    if (canvas.requestPointerLock) { canvas.requestPointerLock(); }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && active && !isTouch && !SHOT) { setPause(true); }
  });

  /* ---------- input: touch look + joystick ---------- */
  let lookId = null, lookX = 0, lookY = 0;
  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (lookId === null) { lookId = t.identifier; lookX = t.clientX; lookY = t.clientY; }
    }
  }, { passive: true });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookId) {
        player.yaw -= (t.clientX - lookX) * 0.005;
        player.pitch -= (t.clientY - lookY) * 0.005;
        player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch));
        lookX = t.clientX; lookY = t.clientY;
      }
    }
  }, { passive: true });
  canvas.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) { if (t.identifier === lookId) { lookId = null; } }
  }, { passive: true });

  if (joyEl) {
    const knob = joyEl.querySelector('.knob');
    let joyId = null, cx = 0, cy = 0, R = 44;
    joyEl.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      joyId = t.identifier;
      const r = joyEl.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = r.width * 0.36;
      e.preventDefault();
    }, { passive: false });
    joyEl.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== joyId) { continue; }
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const len = Math.hypot(dx, dy) || 1;
        if (len > R) { dx = dx / len * R; dy = dy / len * R; }
        if (knob) { knob.style.transform = `translate(${dx}px,${dy}px)`; }
        move.x = dx / R; move.z = dy / R;
        e.preventDefault();
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null; move.x = 0; move.z = 0;
          if (knob) { knob.style.transform = ''; }
        }
      }
    };
    joyEl.addEventListener('touchend', end);
    joyEl.addEventListener('touchcancel', end);
  }

  /* ---------- resize + adaptive quality ---------- */
  addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  /* ---------- shot presets (used for QA screenshots) ---------- */
  if (SHOT) {
    const presets = {
      '1': { x: 5.4, z: 1.5, yaw: Math.PI * 1.06, pitch: 0.02 },
      '2': { x: 12.2, z: 5.0, yaw: Math.PI * 1.5, pitch: -0.02 },
      '3': { x: 4.6, z: 7.0, yaw: Math.PI * 1.22, pitch: 0.0 },
      '4': { x: 14.6, z: 12.2, yaw: Math.PI * 1.62, pitch: -0.02 }
    };
    const p = presets[SHOT] || presets['1'];
    player.x = p.x; player.z = p.z; player.yaw = p.yaw; player.pitch = p.pitch;
    setIntro(false);
    active = true;
    if (SHOT === '3') { openCard(0); }
    if (SHOT === '5') { player.x = 4.3; player.z = 4.6; player.yaw = Math.PI * 0.5; player.pitch = -0.04; openPerson(0); }
    if (SHOT === '6') { player.x = 5.0; player.z = 12.6; player.yaw = Math.PI; player.pitch = -0.02; }
    if (SHOT === '8') { player.x = 1.6; player.z = 3.0; player.yaw = 2.71; player.pitch = -0.03; }
    if (SHOT === '7') { player.x = 21.6; player.z = 4.6; player.yaw = Math.PI * 1.5; player.pitch = 0.0; }
  }

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let fpsFrames = 0, fpsTime = 0, fps = 60;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);

    // movement
    let fwd = 0, side = 0;
    if (active) {
      if (keys.KeyW || keys.ArrowUp) { fwd += 1; }
      if (keys.KeyS || keys.ArrowDown) { fwd -= 1; }
      if (keys.KeyA || keys.ArrowLeft) { side -= 1; }
      if (keys.KeyD || keys.ArrowRight) { side += 1; }
      fwd += -move.z;
      side += move.x;
    }
    const running = keys.ShiftLeft || keys.ShiftRight;
    const sp = (running ? RUN : SPEED) * dt;
    if (fwd || side) {
      const len = Math.hypot(fwd, side) || 1;
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      const dx = ((side / len) * cos - (fwd / len) * sin) * sp;
      const dz = (-(side / len) * sin - (fwd / len) * cos) * sp;
      tryMove(dx, dz);
    }
    // keep the player inside the building
    player.x = Math.max(0.45, Math.min(FLOOR_W - 0.45, player.x));
    player.z = Math.max(0.45, Math.min(FLOOR_D - 0.45, player.z));

    camera.position.set(player.x, EYE, player.z);
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    // station proximity
    let best = -1, bestD = 99;
    STATIONS.forEach((s, i) => {
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (d < 2.3 && d < bestD) { best = i; bestD = d; }
    });
    nearStation = best;
    if (best >= 0 && best !== cardOpen && active && cardOpenPerson < 0) { openCard(best); }
    if (best < 0 && cardOpen >= 0) { closeCard(); }

    const t = clock.elapsedTime;
    rings.forEach((r, i) => {
      r.material.opacity = i === nearStation ? 0.95 : 0.45 + Math.sin(t * 2 + i) * 0.12;
      const s = i === nearStation ? 1.08 : 1;
      r.scale.set(s, s, s);
    });

    // people: smooth eased motion + reception greeting
    const tNow = clock.elapsedTime;
    for (let i = 0; i < people.length; i++) { updatePerson(people[i], dt, tNow); }
    const dRec = Math.hypot(player.x - people[0].x, player.z - people[0].z);
    if (dRec < 3.6 && !greeted && active) { greeted = true; showGreet(); }
    if (dRec > 5.5) { greeted = false; }

    if (crossEl) { crossEl.hidden = !(active && !isTouch); }
    renderer.render(scene, camera);

    // adaptive quality
    fpsFrames++; fpsTime += dt;
    if (fpsTime > 1.5) {
      fps = fpsFrames / fpsTime;
      fpsFrames = 0; fpsTime = 0;
      const dpr = window.devicePixelRatio || 1;
      const maxQ = Math.min(dpr, 1.5);
      if (fps < 45 && quality > 0.7) {
        quality = Math.max(0.7, quality - 0.2);
        renderer.setPixelRatio(quality);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      } else if (fps > 57 && quality < maxQ) {
        quality = Math.min(maxQ, quality + 0.08);
        renderer.setPixelRatio(quality);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      }
      if (hudKeys && !isTouch) { hudKeys.dataset.fps = String(Math.round(fps)); }
    }
    requestAnimationFrame(tick);
  }

  window.__visitReady = true;
  requestAnimationFrame(tick);

  // report the renderer stats once, for QA
  window.__visitStats = () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    programs: renderer.info.programs ? renderer.info.programs.length : 0,
    textures: renderer.info.memory.textures,
    geometries: renderer.info.memory.geometries
  });
}
