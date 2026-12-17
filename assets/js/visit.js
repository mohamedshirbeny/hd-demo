/* HD Company — 3D office walkthrough (demo).
   three.js is bundled locally; every mesh is built in code (no models, no textures from the web). */
import * as THREE from '../three.module.min.js';
import { GLTFLoader } from '../jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from '../jsm/environments/RoomEnvironment.js';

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
  try { boot(); } catch (err) { console.error(err); document.body.setAttribute('data-err', String((err && err.stack) || err)); showFallback(); }
}

function boot() {
  /* ---------- renderer / scene ---------- */
  window.__visitReady = true;   // the module loaded; the watchdog only covers a missing module
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(quality);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;


  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0D392B);

  // studio HDRI-style environment, generated in code (no external asset)
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 120);
  camera.rotation.order = 'YXZ';

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xFFF6E6, 0x6b5a48, 0.34));
  const sun = new THREE.DirectionalLight(0xFFEBC8, 1.55);
  sun.position.set(20, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 48;
  sun.shadow.bias = -0.0012;
  sun.shadow.radius = 3;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xBFD8D0, 0.35);
  fill.position.set(-8, 6, -10);
  scene.add(fill);
  const roomLights = [
    [5, 2.7, 4.5], [18, 2.7, 4.5], [6, 2.7, 13.5], [19, 2.7, 13.5]
  ];
  roomLights.forEach(([x, y, z]) => {
    const p = new THREE.PointLight(0xffe0b4, 1.5, 12, 2);
    p.position.set(x, y - 0.25, z);
    scene.add(p);
  });

  /* ---------- shared helpers ---------- */
  const colliders = [];               // {x1,x2,z1,z2}
  const addCollider = (x, z, w, d) => colliders.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 });

  const std = (color, roughness, metalness, extra) => new THREE.MeshStandardMaterial(Object.assign({
    color: color, roughness: roughness, metalness: metalness || 0, envMapIntensity: 0.32
  }, extra || {}));
  // presentation screen: an abstract slide (no invented text), so the hall does not read as a dead black panel
  const slideCanvas = document.createElement('canvas');
  slideCanvas.width = 512; slideCanvas.height = 288;
  {
    const g = slideCanvas.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 512, 288);
    grd.addColorStop(0, '#0D392B'); grd.addColorStop(1, '#1E4E3A');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 288);
    g.fillStyle = '#F1C476'; g.fillRect(48, 58, 128, 6);
    g.fillStyle = 'rgba(255,253,246,.84)';
    g.fillRect(48, 96, 300, 11); g.fillRect(48, 122, 246, 11); g.fillRect(48, 148, 198, 11);
    g.fillStyle = 'rgba(255,253,246,.34)';
    g.fillRect(48, 196, 152, 8); g.fillRect(48, 216, 108, 8);
    g.strokeStyle = 'rgba(241,196,118,.55)'; g.lineWidth = 3;
    g.strokeRect(360, 92, 104, 78);
  }
  const slideTex = new THREE.CanvasTexture(slideCanvas);
  slideTex.colorSpace = THREE.SRGBColorSpace;
  const MAT = {
    wall: std(0xFFFCF2, 0.94),
    wallDark: std(0xF2F7F4, 0.9),
    floor: std(0xF7F1E3, 0.45, 0.03),
    ceiling: new THREE.MeshBasicMaterial({ color: 0xFFFDF6 }),
    wood: std(0xC9A46A, 0.55),
    woodDark: std(0x9A7B4A, 0.6),
    fabric: std(0x0D392B, 0.85),
    fabricLight: std(0x9CAFA4, 0.85),
    metal: std(0x9aa7b3, 0.35, 0.75),
    dark: std(0x112E28, 0.7),
    screen: new THREE.MeshBasicMaterial({ map: slideTex }),
    leaf: std(0x3f7d52, 0.8),
    pot: std(0x9c7c5c, 0.75),
    gold: new THREE.MeshBasicMaterial({ color: 0xF1C476 }),
    glass: std(0xbfd8ea, 0.1, 0.0, { transparent: true, opacity: 0.35 })
  };

  const box = (w, h, d, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (ry) { m.rotation.y = ry; }
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  const cyl = (rt, rb, h, seg, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  /* ---------- floor (procedural tile texture, generated in the browser) ---------- */
  function floorTexture() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#EFE7D6'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#E7DDC9'; g.fillRect(0, 0, s / 2, s / 2); g.fillRect(s / 2, s / 2, s / 2, s / 2);
    g.strokeStyle = '#D6C9AF'; g.lineWidth = 3;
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
  floor.receiveShadow = true;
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
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xFFF7E4 });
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


  /* ---------- dressing: rugs, lamps, windows, greenery ---------- */
  function rug(x, z, w, d, a, b) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = a; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = b; g.lineWidth = 12; g.strokeRect(24, 24, 464, 464);
    g.lineWidth = 3; g.strokeRect(52, 52, 408, 408);
    g.lineWidth = 2;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(60, 90 + i * 62); g.lineTo(452, 90 + i * 62); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.96 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.014, z); m.receiveShadow = true; scene.add(m);
  }
  rug(5.4, 5.4, 5.4, 3.6, '#0D392B', '#C9A46A');
  rug(18.6, 5.2, 6.0, 3.8, '#123F2F', '#D9CBAE');
  rug(6.0, 13.8, 5.2, 3.4, '#0D392B', '#C9A46A');
  rug(19.4, 14.4, 5.2, 3.2, '#123F2F', '#D9CBAE');

  function floorLamp(x, z) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.62, 10), MAT.metal);
    pole.position.y = 0.81; g.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.04, 18), MAT.dark);
    base.position.y = 0.02; g.add(base);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.32, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xFFF4DC, emissive: 0xFFD79A, emissiveIntensity: 0.85, side: THREE.DoubleSide, roughness: 0.85 }));
    shade.position.y = 1.74; g.add(shade);
    const pl = new THREE.PointLight(0xFFD9A0, 1.35, 7.5, 2); pl.position.set(0, 1.62, 0); g.add(pl);
    g.position.set(x, 0, z); scene.add(g); addCollider(x, z, 0.42, 0.42);
  }
  [[1.5, 1.6], [8.7, 1.5], [11.3, 7.7], [24.5, 7.7], [1.5, 16.5], [11.3, 16.7], [24.7, 10.7]].forEach(([x, z]) => floorLamp(x, z));

  [[13.4, 3.1], [13.4, 6.6], [17.6, 3.1], [17.6, 6.6]].forEach(([x, z]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6), MAT.dark);
    cord.position.set(x, WALL_H - 0.23, z); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.26, 18, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x123F2F, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.25 }));
    shade.position.set(x, WALL_H - 0.54, z); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), new THREE.MeshBasicMaterial({ color: 0xFFE9C0 }));
    bulb.position.set(x, WALL_H - 0.6, z); scene.add(bulb);
  });

  [[2.3, 8.1], [9.3, 8.3], [11.5, 1.3], [24.5, 8.3], [1.3, 11.3], [11.5, 11.3], [13.3, 17.2], [24.6, 17.2], [9.3, 2.1]].forEach(([x, z]) => plant(x, z));

  // garden view: a painted sky + tree line, no external image
  function gardenTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 320;
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#EAF2EA'); sky.addColorStop(0.55, '#D8E7D9'); sky.addColorStop(1, '#C6D9C6');
    g.fillStyle = sky; g.fillRect(0, 0, 512, 320);
    g.fillStyle = 'rgba(29,74,52,.55)';
    for (let i = 0; i < 14; i++) {
      const x = i * 40 + (i % 3) * 12, r = 34 + (i % 4) * 10;
      g.beginPath(); g.arc(x, 236 - r * 0.35, r, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(20,58,40,.75)'; g.fillRect(0, 246, 512, 74);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const garden = gardenTexture();
  function windowBay(x, y, z, ry, w, h) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: garden, toneMapped: false }));
    pane.position.set(x, y, z); pane.rotation.y = ry; scene.add(pane);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x112E28, roughness: 0.6, metalness: 0.15 });
    const t = 0.06;
    const horiz = Math.abs(Math.cos(ry)) > 0.5;
    const mk = (ww, hh, ox, oy) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(horiz ? ww : t, hh, horiz ? t : ww), frameMat);
      b.position.set(x + (horiz ? ox : (ry > 0 ? -0.02 : 0.02)), y + oy, z + (horiz ? (ry > 0 ? -0.02 : 0.02) : ox));
      scene.add(b);
    };
    mk(w, t, 0, h / 2); mk(w, t, 0, -h / 2); mk(t, h, -w / 2, 0); mk(t, h, w / 2, 0); mk(t, h, 0, 0);
  }
  windowBay(25.86, 1.75, 2.4, -Math.PI / 2, 2.6, 1.5);
  windowBay(25.86, 1.75, 7.0, -Math.PI / 2, 2.6, 1.5);
  windowBay(25.86, 1.75, 12.4, -Math.PI / 2, 2.6, 1.5);
  windowBay(8.0, 1.8, 17.88, Math.PI, 2.4, 1.4);
  windowBay(21.0, 1.8, 17.88, Math.PI, 2.4, 1.4);

  // wood slat wall behind reception + a stone band on the hiring wall
  // wood slat backdrop on the west wall behind the reception desk
  for (let i = 0; i < 34; i++) {
    const z = 1.6 + i * 0.16;
    if (z > 3.35 && z < 5.55) { continue; }   // leave the company sign clear
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.4, 0.075), MAT.woodDark);
    slat.position.set(0.14, 1.35, z); scene.add(slat);
  }
  box(6.0, 1.05, 0.06, MAT.woodDark, 19.0, 0.55, 17.85);
  box(0.06, 2.2, 3.2, MAT.woodDark, 12.06, 1.1, 11.0);

  // framed prints on the walls (no company imagery)
  function framed(x, y, z, ry, w, h) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.04), MAT.dark);
    b.position.set(x, y, z); b.rotation.y = ry; scene.add(b);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0xE8DCC2, roughness: 0.9 }));
    const off = ry > 0 ? -0.03 : 0.03;
    art.position.set(x + (Math.abs(Math.sin(ry)) > 0.5 ? off : 0), y, z + (Math.abs(Math.sin(ry)) > 0.5 ? 0 : off));
    art.rotation.y = ry; scene.add(art);
  }
  framed(9.86, 1.9, 2.2, -Math.PI / 2, 0.7, 0.95);
  framed(9.86, 1.9, 7.4, -Math.PI / 2, 0.7, 0.95);
  framed(2.4, 1.95, 8.86, 0, 0.9, 1.1);
  framed(16.0, 1.95, 8.86, 0, 0.9, 1.1);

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
      new THREE.MeshBasicMaterial({ color: 0xF1C476, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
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
    { i: 0, file: 'Female_Casual', x: 1.5, z: 2.25, ry: Math.PI / 2, shirt: 0xeef2f6, pants: 0x2b3440, skin: 0xd9a880, hair: 0x2b2118 },
    { i: 1, file: 'Male_Shirt', x: 23.1, z: 2.9, ry: -Math.PI / 2, shirt: 0xe9eef4, pants: 0x2b3440, skin: 0xc99a72, hair: 0x1d1712,
      pace: { a: [23.1, 2.9], b: [22.4, 6.6] } },
    { i: 2, file: 'Male_Suit', x: 5.0, z: 14.35, ry: Math.PI, shirt: 0x27415c, pants: 0x22303c, skin: 0xe0b389, hair: 0x241a12 },
    { i: 3, file: 'Male_Casual', x: 20.6, z: 16.55, ry: Math.PI, shirt: 0x3d4f60, pants: 0x2b3440, skin: 0xcf9f78, hair: 0x2a1f17 }
  ];
  const peopleMeshes = [];
  const MAT_TROUSER = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.8 });
  const MAT_SHOE = new THREE.MeshStandardMaterial({ color: 0x161d25, roughness: 0.6 });
  const MAT_GOLD = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.4, metalness: 0.2 });
  const Y_AXIS = new THREE.Vector3(0, 1, 0);

  const cap = (r, len, mat, seg) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, seg || 8), mat);
  const ball = (r, mat, w, h) => new THREE.Mesh(new THREE.SphereGeometry(r, w || 8, h || 6), mat);

  // ---- capsule stand-in (used while models load, and on weak / failing WebGL)
  function makeStandIn(p) {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.62 });
    const shirt = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.78 });
    const hairMat = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.7 });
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
  // portrait panels: real CC0 photographs in an arched frame (no invented 3D people)
  const DOC_BASE = location.pathname.indexOf('/ar/') >= 0 ? '../assets/people/' : 'assets/people/';
  const PANEL_IMG = ['p_rec', 'p_trainer', 'p_consult', 'p_hire'];
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const texLoader = new THREE.TextureLoader();
  const people = PEOPLE.map((p) => {
    const root = new THREE.Group();
    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.ry;
    scene.add(root);
    const tex = texLoader.load(DOC_BASE + PANEL_IMG[p.i] + '.webp');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const ASPECT = [0.281, 0.284, 0.353, 0.283];
    const H = 1.68;
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(H * ASPECT[p.i], H),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.28, depthWrite: true, side: THREE.DoubleSide })
    );
    panel.position.y = H / 2 + 0.02;
    panel.userData.person = p.i;
    root.add(panel);
    peopleMeshes.push(panel);
    // soft contact shadow on the floor
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const sg = sc.getContext('2d');
    const grd = sg.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,.62)'); grd.addColorStop(0.32, 'rgba(0,0,0,.3)'); grd.addColorStop(0.66, 'rgba(0,0,0,.1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = grd; sg.fillRect(0, 0, 128, 128);
    const stex = new THREE.CanvasTexture(sc);
    const shad = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.55), new THREE.MeshBasicMaterial({ map: stex, transparent: true, depthWrite: false }));
    shad.rotation.x = -Math.PI / 2; shad.position.set(0, 0.008, 0.0);
    root.add(shad);
    return {
      def: p, root: root, stand: null, mode: 'panel', model: null, mixer: null,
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
      o.castShadow = true; o.receiveShadow = true;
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
    if (p.mode === 'panel') {
      // a framed photograph does not walk: a slow, small sway keeps the room alive
      p.root.rotation.y = p.baseRy + Math.sin(tNow * 0.55 + p.phase) * 0.035;
      p.root.position.y = Math.sin(tNow * 1.4 + p.phase) * 0.008;
      return;
    }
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
  // portrait panels are built above; no rigged GLB is loaded any more
  window.__visitGpu = gpu;
  if (params.get('diag')) {
    const pre = document.createElement('pre');
    pre.id = 'diag';
    pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#000;color:#0f0;font-size:11px';
    document.body.appendChild(pre);
    setInterval(() => {
      const info = { gpu: gpu, soft: soft, err: window.__loadErr || null, speech: { ok: SPEECH.ok, on: SPEECH.on, lang: SPEECH.lang, voice: window.__voiceName || null, last: window.__lastSpoken || null, voices: (window.speechSynthesis && window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices().length : 0) }, rawH: window.__lastH, cam: [player.x, player.z, player.yaw] };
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


  /* ---------- speech: the browser reads each colleague's line ---------- */
  const SPEECH = {
    ok: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined',
    on: true,
    lang: (document.documentElement.lang || 'en').toLowerCase().indexOf('ar') === 0 ? 'ar-EG' : 'en-GB',
    voice: null,
    last: ''
  };
  function pickVoice() {
    if (!SPEECH.ok) { return; }
    const vs = window.speechSynthesis.getVoices() || [];
    const want = SPEECH.lang.slice(0, 2);
    SPEECH.voice = vs.find((v) => (v.lang || '').toLowerCase() === SPEECH.lang.toLowerCase())
      || vs.find((v) => (v.lang || '').toLowerCase().indexOf(want) === 0)
      || null;
    window.__voiceName = SPEECH.voice ? SPEECH.voice.name : null;
  }
  if (SPEECH.ok) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function say(text) {
    if (!text) { return; }
    window.__lastSpoken = text;
    if (!SPEECH.ok || !SPEECH.on) { return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = SPEECH.lang;
      if (SPEECH.voice) { u.voice = SPEECH.voice; }
      u.rate = 0.97;
      u.pitch = 1;
      u.volume = 1;
      window.speechSynthesis.speak(u);
    } catch (e) { /* the caption still shows the words */ }
  }
  const soundBtn = document.getElementById('sound-btn');
  function paintSound() {
    if (!soundBtn) { return; }
    soundBtn.setAttribute('aria-pressed', SPEECH.on ? 'true' : 'false');
    soundBtn.textContent = SPEECH.on ? ('\uD83D\uDD0A ' + (U.soundOn || 'Sound on')) : ('\uD83D\uDD07 ' + (U.soundOff || 'Sound off'));
  }
  if (soundBtn) {
    paintSound();
    soundBtn.addEventListener('click', () => {
      SPEECH.on = !SPEECH.on;
      if (!SPEECH.on && SPEECH.ok) { try { window.speechSynthesis.cancel(); } catch (e) {} }
      paintSound();
      if (SPEECH.on && cardOpen >= 0) { const st = (I18N.stations || [])[cardOpen]; if (st) { say(st.say); } }
    });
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
    const tl = cardEl.querySelector('.tasks-label');
    const tu = cardEl.querySelector('.tasks');
    if (tl) { tl.textContent = U.tasksLabel || ''; tl.hidden = !(st.tasks && st.tasks.length); }
    if (tu) {
      tu.textContent = '';
      (st.tasks || []).forEach((x) => { const li = document.createElement('li'); li.textContent = x; tu.appendChild(li); });
      tu.hidden = !(st.tasks && st.tasks.length);
    }
    const cta = cardEl.querySelector('.cta');
    if (cta) { cta.textContent = st.cta || U.talk || 'Talk to us'; cta.href = st.href || 'contact.html'; }
    cardEl.hidden = false;
    const line = st.say || st.body || '';
    let sayEl = cardEl.querySelector('.say');
    if (!sayEl) { sayEl = document.createElement('p'); sayEl.className = 'say'; cardEl.querySelector('h3').after(sayEl); }
    sayEl.textContent = line ? ('\uD83D\uDD0A ' + line) : '';
    sayEl.hidden = !line;
    if (line) {
      say(line);
      if (greetEl) {
        if (!greetEl.firstChild) { greetEl.appendChild(document.createElement('span')); }
        greetEl.firstChild.textContent = line;
        greetEl.hidden = false;
        clearTimeout(greetTimer);
        greetTimer = setTimeout(() => { greetEl.hidden = true; }, 9000);
      }
    }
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
    const first = (I18N.stations || [])[0];
    if (first) { say(first.say || first.body); }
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

  // soft vignette so the room reads warm and cinematic, like the reference
  (function vignette() {
    const v = document.createElement('div');
    v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;background:radial-gradient(ellipse at 50% 44%,rgba(0,0,0,0) 42%,rgba(10,30,22,.42) 100%)';
    document.body.appendChild(v);
  })();

  /* ---------- shot presets (used for QA screenshots) ---------- */
  if (SHOT) {
    const presets = {
      '1': { x: 11.2, z: 8.6, yaw: 0.62, pitch: 0.0 },
      '2': { x: 12.2, z: 5.0, yaw: Math.PI * 1.5, pitch: -0.02 },
      '3': { x: 3.1, z: 4.6, yaw: Math.PI * 0.5, pitch: -0.02 },
      '4': { x: 14.6, z: 12.2, yaw: Math.PI * 1.62, pitch: -0.02 }
    };
    const camParam = params.get('cam');
    if (camParam) {
      const a = camParam.split(',').map(Number);
      player.x = a[0]; player.z = a[1]; player.yaw = a[2]; player.pitch = a[3] || 0;
    }
    if (!camParam) {
      const p = presets[SHOT] || presets['1'];
      player.x = p.x; player.z = p.z; player.yaw = p.yaw; player.pitch = p.pitch;
    }
    setIntro(false);
    active = true;
    if (SHOT === '3') { openCard(0); }
    if (SHOT === '5') { player.x = 4.3; player.z = 4.6; player.yaw = Math.PI * 0.5; player.pitch = -0.04; openPerson(0); }
    if (SHOT === '6') { player.x = 5.0; player.z = 12.6; player.yaw = Math.PI; player.pitch = -0.02; }
    if (SHOT === '8') { player.x = 1.6; player.z = 3.0; player.yaw = 2.71; player.pitch = -0.03; }
    if (SHOT === '7') { player.x = 21.6; player.z = 4.6; player.yaw = Math.PI * 1.5; player.pitch = 0.0; }
    if (params.get('nocards') === '1') {
      ['station-card', 'person-card', 'plan', 'keys', 'joy', 'greet', 'crosshair'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
    }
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
