/* HD Company — demo redesign.
   The 3D office is now a photographic 360° tour: four equirectangular panoramas
   (ambientCG, CC0) mapped inside a three.js sphere, plus a bird's-eye map that is
   the entry point on phones. Everything ships locally: no CDN, no runtime fetch
   from another domain. three.js is bundled into visit.bundle.js by esbuild. */
import * as THREE from '../three.module.min.js';

const I18N = window.VISIT_I18N || { stations: [], ui: {} };
const U = I18N.ui || {};
const ST = I18N.stations || [];
const params = new URLSearchParams(location.search);

const canvas = document.getElementById('scene');
const fallbackEl = document.getElementById('fallback');
const panoUI = document.getElementById('pano-ui');
const panoNameEl = document.getElementById('pano-name');
const panoSayEl = document.getElementById('pano-say');
const hotspotsEl = document.getElementById('hotspots');
const mapUI = document.getElementById('map-ui');
const mapLabelsEl = document.getElementById('map-labels');
const fadeEl = document.getElementById('pano-fade');
const soundBtn = document.getElementById('sound-btn');

function showFallback() {
  if (fallbackEl) { fallbackEl.hidden = false; }
  if (panoUI) { panoUI.hidden = true; }
  if (mapUI) { mapUI.hidden = true; }
  if (canvas) { canvas.style.display = 'none'; }
  document.body.classList.remove('mode-map');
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
  try { boot(); } catch (err) {
    console.error(err);
    document.body.setAttribute('data-err', String((err && err.stack) || err));
    showFallback();
  }
}

function boot() {
  const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let quality = Math.min(window.devicePixelRatio || 1, 1.6);
  renderer.setPixelRatio(quality);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  /* =====================================================================
     the tour: four panoramas and the markers between them
     ===================================================================== */
  const PANOS = ['p_reception', 'p_training', 'p_consulting', 'p_reception'];
  const BASE = U.panoBase || 'assets/pano/';
  // markers are anchored in the photo: yaw points at a doorway, pitch sets the height
  const NAV = [
    // reception lounge: the corridor, the glass door, the open lobby beyond
    [{ to: 1, yaw: -1.70, pitch: 0.02 }, { to: 2, yaw: 1.38, pitch: 0.02 }, { to: 3, yaw: -2.33, pitch: 0.02 }],
    // training hall: the black doorway, the side opening, the dark corner
    [{ to: 0, yaw: 0.00, pitch: 0.02 }, { to: 2, yaw: -2.58, pitch: 0.02 }, { to: 3, yaw: 2.39, pitch: 0.02 }],
    // consulting office: the door, the window wall, the cabinet corner
    [{ to: 0, yaw: 1.45, pitch: 0.02 }, { to: 1, yaw: -1.45, pitch: 0.02 }, { to: 3, yaw: 1.89, pitch: 0.02 }],
    // hiring: the glass meeting corner of the reception photograph
    [{ to: 0, yaw: 2.83, pitch: 0.02 }, { to: 1, yaw: 2.20, pitch: 0.02 }, { to: 2, yaw: 1.70, pitch: 0.02 }]
  ];
  // the angle each room opens on: the reception looks at the sofas and the window wall,
  // the training hall at the table, the consulting office at the desks
  const START_VIEW = [0.31, -1.32, -1.26, 2.20];
  const START_PITCH = [-0.06, -0.02, -0.05, -0.16];

  /* viewpoints inside each room. A 360 photo has one camera position, so a step
     turns to the next viewpoint and pushes the camera a little: it reads as
     walking through the room without pretending to be a second photograph. */
  const WALK = [
    [ { yaw: 0.31, pitch: -0.06 }, { yaw: 1.23, pitch: -0.05 }, { yaw: -0.50, pitch: -0.04 }, { yaw: -1.57, pitch: -0.02 } ],
    [ { yaw: -1.32, pitch: -0.02 }, { yaw: 0.82, pitch: -0.02 }, { yaw: -2.20, pitch: -0.02 }, { yaw: 0.00, pitch: 0.00 } ],
    [ { yaw: -1.26, pitch: -0.05 }, { yaw: 0.31, pitch: -0.05 }, { yaw: -2.95, pitch: -0.06 }, { yaw: 1.88, pitch: -0.03 } ],
    [ { yaw: 2.20, pitch: -0.16 }, { yaw: 2.95, pitch: -0.12 }, { yaw: 1.76, pitch: -0.14 } ]
  ];
  const STEP_MS = 760;
  const walk = { i: 0, anim: false, crossing: false, t: 0, y0: 0, y1: 0, p0: 0, p1: 0, dir: 1 };
  const baseFov = () => (narrow() ? 88 : 74);

  const panoScene = new THREE.Scene();
  const narrow = () => (window.innerWidth / window.innerHeight) < 1;
  const panoCam = new THREE.PerspectiveCamera(narrow() ? 88 : 74, window.innerWidth / window.innerHeight, 0.1, 140);
  panoCam.rotation.order = 'YXZ';
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(50, 64, 40),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0xffffff })
  );
  panoScene.add(sphere);

  const loader = new THREE.TextureLoader();
  const texCache = [];
  const view = { room: -1, yaw: 0, pitch: 0 };
  let mode = 'room';

  function texFor(i, cb) {
    if (texCache[i]) { cb(texCache[i]); return; }
    const src = (window.PANO_DATA && window.PANO_DATA[PANOS[i]]) || (BASE + PANOS[i] + '.webp');
    loader.load(src, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      // inside the sphere the equirect would read mirrored, so flip it horizontally
      tex.wrapS = THREE.RepeatWrapping;
      tex.repeat.x = -1;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      texCache[i] = tex;
      cb(tex);
    }, undefined, () => { cb(null); });
  }

  function preloadRoom(i) {
    if (i >= 0 && i < PANOS.length) { texFor(i, () => {}); }
  }

  function openRoom(i, opts) {
    const o = opts || {};
    if (i < 0 || i >= PANOS.length) { return; }
    const st = ST[i] || {};
    if (panoNameEl) { panoNameEl.textContent = st.name || ''; }
    if (panoSayEl) { panoSayEl.textContent = st.say || st.body || ''; }
    buildHotspots(i);
    setMode('room');
    if (fadeEl && !o.instant) { fadeEl.classList.add('on'); }
    const apply = (tex) => {
      if (tex) { sphere.material.map = tex; sphere.material.needsUpdate = true; }
      view.room = i;
      const vp = (typeof o.vp === 'number') ? (WALK[i] || [])[o.vp] : null;
      if (vp) { view.yaw = vp.yaw; view.pitch = vp.pitch; }
      else if (!o.keepView) { view.yaw = o.yaw || (START_VIEW[i] || 0); view.pitch = o.pitch || (START_PITCH[i] || 0); }
      walk.i = (typeof o.vp === 'number') ? o.vp : 0;
      walk.anim = false;
      walk.crossing = false;
      preloadRoom(i + 1);
      preloadRoom(i - 1);
      panoCam.position.set(0, 0, 0);
      panoCam.fov = baseFov();
      panoCam.updateProjectionMatrix();
      if (fadeEl) { fadeEl.classList.remove('on'); }
    };
    if (o.instant) { texFor(i, apply); } else { setTimeout(() => { texFor(i, apply); }, 190); }
    if (!o.silent) { say(st.say || st.body || ''); }
  }

  const hotEls = [];
  function buildHotspots(i) {
    if (!hotspotsEl) { return; }
    hotspotsEl.textContent = '';
    hotEls.length = 0;
    (NAV[i] || []).forEach((h) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pano-hot';
      const name = (ST[h.to] && ST[h.to].name) || '';
      b.innerHTML = '<i aria-hidden="true">&#8594;</i><span>' + name + '</span>';
      b.addEventListener('click', () => { if (mode === 'room' && !walk.anim && !walk.crossing) { crossRoom(h.to, 0); } });
      hotspotsEl.appendChild(b);
      hotEls.push({ el: b, yaw: h.yaw, pitch: h.pitch });
    });
  }

  const _dir = new THREE.Vector3();
  function placeHotspots() {
    if (!hotEls.length) { return; }
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = 0; i < hotEls.length; i++) {
      const h = hotEls[i];
      const cp = Math.cos(h.pitch);
      _dir.set(-Math.sin(h.yaw) * cp, Math.sin(h.pitch), -Math.cos(h.yaw) * cp).project(panoCam);
      const off = _dir.z > 1 || _dir.x < -1.15 || _dir.x > 1.15 || _dir.y < -1.15 || _dir.y > 1.15;
      if (off) { h.el.style.opacity = '0'; h.el.style.pointerEvents = 'none'; continue; }
      h.el.style.opacity = '1';
      h.el.style.pointerEvents = 'auto';
      h.el.style.transform = 'translate(-50%,-50%) translate(' +
        ((_dir.x * 0.5 + 0.5) * W).toFixed(1) + 'px,' + ((_dir.y * -0.5 + 0.5) * H).toFixed(1) + 'px)';
    }
  }

  /* ---------- look around: drag, arrow keys ---------- */
  let dragId = null, lastX = 0, lastY = 0;
  const PITCH_MAX = 1.15, DRAG = 0.0032;
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'room') { return; }
    dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragId !== e.pointerId) { return; }
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    view.yaw += dx * DRAG;
    view.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, view.pitch + dy * DRAG));
    e.preventDefault();
  });
  const endDrag = (e) => { if (dragId === e.pointerId) { dragId = null; } };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('touchmove', (e) => { if (dragId !== null) { e.preventDefault(); } }, { passive: false });

  /* ---------- walking: step to the next viewpoint, turn, cross a threshold ---------- */
  function stepTo(i, dir) {
    const list = WALK[view.room] || [];
    const vp = list[i];
    if (!vp) { return; }
    walk.i = i; walk.anim = true; walk.t = 0; walk.dir = dir;
    walk.y0 = view.yaw; walk.p0 = view.pitch;
    let dy = vp.yaw - view.yaw;
    while (dy > Math.PI) { dy -= Math.PI * 2; }
    while (dy < -Math.PI) { dy += Math.PI * 2; }
    walk.y1 = view.yaw + dy; walk.p1 = vp.pitch;
  }
  function turnBy(delta) {
    if (mode !== 'room' || walk.anim || walk.crossing) { return; }
    walk.anim = true; walk.t = 0; walk.dir = 0;
    walk.y0 = view.yaw; walk.p0 = view.pitch;
    walk.y1 = view.yaw + delta; walk.p1 = view.pitch;
  }
  function stepForward() {
    if (mode !== 'room' || walk.anim || walk.crossing) { return; }
    const list = WALK[view.room] || [];
    if (walk.i < list.length - 1) { stepTo(walk.i + 1, 1); return; }
    if (view.room < PANOS.length - 1) { crossRoom(view.room + 1, 0); }
  }
  function stepBack() {
    if (mode !== 'room' || walk.anim || walk.crossing) { return; }
    if (walk.i > 0) { stepTo(walk.i - 1, -1); return; }
    if (view.room > 0) { const prev = view.room - 1; crossRoom(prev, (WALK[prev] || []).length - 1); }
  }
  function crossRoom(room, vp) {
    walk.anim = false; walk.crossing = true;
    doorWipe(() => { openRoom(room, { vp: vp, instant: true }); });
  }

  addEventListener('keydown', (e) => {
    if (mode !== 'room') { return; }
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') { turnBy(0.4); }
    else if (k === 'ArrowRight' || k === 'KeyD') { turnBy(-0.4); }
    else if (k === 'ArrowUp' || k === 'KeyW') { stepForward(); }
    else if (k === 'ArrowDown' || k === 'KeyS') { stepBack(); }
    else if (k === 'Escape') { showMap(); }
    else { return; }
    e.preventDefault();
  });

  /* ---------- the spoken line in each room ---------- */
  const SPEECH = {
    ok: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined',
    on: true,
    lang: (document.documentElement.lang || 'en').toLowerCase().indexOf('ar') === 0 ? 'ar-EG' : 'en-GB',
    voice: null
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
      window.speechSynthesis.speak(u);
    } catch (e) { /* the caption still shows the words */ }
  }
  function paintSound() {
    if (!soundBtn) { return; }
    soundBtn.setAttribute('aria-pressed', SPEECH.on ? 'true' : 'false');
    soundBtn.textContent = SPEECH.on ? ('\uD83D\uDD0A ' + (U.soundOn || 'Sound on')) : ('\uD83D\uDD07 ' + (U.soundOff || 'Sound off'));
  }
  if (soundBtn) {
    paintSound();
    soundBtn.addEventListener('click', () => {
      SPEECH.on = !SPEECH.on;
      if (!SPEECH.on && SPEECH.ok) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
      paintSound();
      if (SPEECH.on && view.room >= 0) { const st = ST[view.room]; if (st) { say(st.say || st.body); } }
    });
  }

  /* =====================================================================
     bird's-eye map: four buildings round a plaza, one tap to step inside
     ===================================================================== */
  const mapScene = new THREE.Scene();
  const mapCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 400);
  mapCam.position.set(0, 58, 42);
  mapCam.lookAt(0, 1.2, 0);

  (function mapSky() {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#eef5f0');
    grad.addColorStop(0.5, '#d9e9e0');
    grad.addColorStop(1, '#c2d9cd');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    mapScene.background = tex;
  })();

  mapScene.add(new THREE.HemisphereLight(0xf6fbf7, 0x9db3a4, 1.0));
  mapScene.add(new THREE.AmbientLight(0xffffff, 0.22));
  const mapSun = new THREE.DirectionalLight(0xfff5e4, 2.0);
  mapSun.position.set(-16, 28, 18);
  mapSun.castShadow = true;
  mapSun.shadow.mapSize.set(1024, 1024);
  const sunFrustum = mapSun.shadow.camera;
  sunFrustum.left = -26; sunFrustum.right = 26; sunFrustum.top = 26; sunFrustum.bottom = -26;
  sunFrustum.near = 1; sunFrustum.far = 100;
  mapScene.add(mapSun);

  const MM = (c, r, m, extra) => new THREE.MeshStandardMaterial(Object.assign(
    { color: c, roughness: r == null ? 0.88 : r, metalness: m || 0 }, extra || {}));
  const mGround = MM(0xF1ECE0, 1), mPlaza = MM(0xE9E1D0, 0.98), mRing = MM(0xD5CBB4, 0.98),
        mStone = MM(0xEFE8D8, 0.9), mRoof = MM(0xD9C7A8, 0.82), mRoof2 = MM(0xC6AD88, 0.82),
        mWall = MM(0xF6F1E6, 0.92),
        mGlass = MM(0x9CC3CE, 0.2, 0.1, { transparent: true, opacity: 0.8 }),
        mForest = MM(0x0D392B, 0.7), mGold = MM(0xD3AC63, 0.5),
        mLeafA = MM(0x3F6B52, 0.95), mLeafB = MM(0x55835F, 0.95), mTrunk = MM(0x7B5C3F, 0.95),
        mWater = MM(0x86C4BE, 0.16, 0.15);

  function mBox(w, h, d, m, x, y, z) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; return b;
  }
  function mCyl(rt, rb, h, m, seg) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 24), m);
    c.castShadow = true; c.receiveShadow = true; return c;
  }
  function mSphere(r, m, w, h) {
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(r, w || 14, h || 10), m);
    s2.castShadow = true; s2.receiveShadow = true; return s2;
  }

  const mapGround = mBox(120, 0.4, 120, mGround, 0, -0.2, 0);
  mapGround.castShadow = false;
  mapScene.add(mapGround);
  const mapPlaza = new THREE.Mesh(new THREE.CircleGeometry(9.7, 64), mPlaza);
  mapPlaza.rotation.x = -Math.PI / 2; mapPlaza.position.y = 0.012; mapPlaza.receiveShadow = true;
  mapScene.add(mapPlaza);
  [3.3, 5.5, 7.4, 9.1].forEach((r, i) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + (i % 2 ? 0.07 : 0.13), 64), mRing);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.022; ring.receiveShadow = true;
    mapScene.add(ring);
  });

  const basin = mCyl(2.3, 2.42, 0.5, mStone, 40); basin.position.y = 0.25; mapScene.add(basin);
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.1, 40), mWater);
  water.rotation.x = -Math.PI / 2; water.position.y = 0.52; water.receiveShadow = true;
  mapScene.add(water);
  const trunk = mCyl(0.15, 0.21, 1.7, mTrunk, 10); trunk.position.y = 1.35; mapScene.add(trunk);
  [[0, 2.9, 0, 1.35, mLeafA], [0.85, 2.45, 0.35, 0.9, mLeafB], [-0.8, 2.55, -0.3, 0.85, mLeafB],
   [0.1, 2.2, -0.85, 0.75, mLeafA]].forEach((b) => {
    const blob = mSphere(b[3], b[4], 12, 9);
    blob.position.set(b[0], b[1], b[2]);
    mapScene.add(blob);
  });

  const PAV = [
    { i: 0, x: -10.6, z: 10.6 },
    { i: 1, x: 10.6, z: 10.6 },
    { i: 2, x: -10.6, z: -10.6 },
    { i: 3, x: 10.6, z: -10.6 }
  ];
  const pavMeshes = [];
  const pavRings = [];

  PAV.forEach((p) => {
    const L = Math.hypot(p.x, p.z);
    const path = mBox(2.1, 0.05, L - 9.2, mStone, p.x * 0.5, 0.035, p.z * 0.5);
    path.rotation.y = Math.atan2(p.x, p.z);
    path.castShadow = false;
    mapScene.add(path);
  });

  PAV.forEach((p) => {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = Math.atan2(-p.x, -p.z);
    const w = 8.4, d = 6.0, h = 2.7, base = 0.3;

    g.add(mBox(w + 1.2, base, d + 1.2, mStone, 0, base / 2, 0));
    g.add(mBox(w, 0.14, d, mWall, 0, base + 0.07, 0));
    g.add(mBox(w, h, 0.24, mWall, 0, base + h / 2, -d / 2));
    g.add(mBox(0.24, h, d, mWall, -w / 2, base + h / 2, 0));
    g.add(mBox(0.24, h, d, mWall, w / 2, base + h / 2, 0));
    g.add(mBox(1.5, h, 0.24, mWall, -w / 2 + 0.75, base + h / 2, d / 2));
    g.add(mBox(1.5, h, 0.24, mWall, w / 2 - 0.75, base + h / 2, d / 2));
    g.add(mBox(w - 3.0, h - 0.55, 0.06, mGlass, 0, base + (h - 0.55) / 2 + 0.3, d / 2));
    g.add(mBox(0.09, 1.85, 0.1, mGold, -0.62, base + 0.92, d / 2 + 0.03));
    g.add(mBox(0.09, 1.85, 0.1, mGold, 0.62, base + 0.92, d / 2 + 0.03));
    g.add(mBox(1.33, 0.09, 0.1, mGold, 0, base + 1.85, d / 2 + 0.03));
    g.add(mBox(2.5, 0.44, 0.1, mForest, 0, base + h - 0.28, d / 2 + 0.04));
    g.add(mBox(0.9, 0.05, 0.06, mGold, 0, base + h - 0.28, d / 2 + 0.1));
    g.add(mBox(w + 1.5, 0.24, d + 1.5, mRoof, 0, base + h + 0.12, 0));
    g.add(mBox(w + 1.7, 0.1, d + 1.7, mRoof2, 0, base + h + 0.29, 0));
    // skylight band, a plant box and a roof parapet: the roofs read as built, not blank
    g.add(mBox(w * 0.5, 0.06, 0.9, mGlass, 0, base + h + 0.33, -0.6));
    g.add(mBox(0.9, 0.32, 0.9, mWall, -w / 2 + 1.4, base + h + 0.45, d / 2 - 1.4));
    g.add(mBox(w + 1.7, 0.14, 0.14, mRoof2, 0, base + h + 0.34, d / 2 + 0.78));
    g.add(mBox(w + 1.7, 0.14, 0.14, mRoof2, 0, base + h + 0.34, -d / 2 - 0.78));
    g.add(mBox(3.0, 0.1, 1.1, mStone, 0, 0.06, d / 2 + 1.1));
    g.add(mBox(2.4, 0.2, 0.7, mStone, 0, 0.14, d / 2 + 0.55));
    [-1, 1].forEach((sx) => {
      g.add(mBox(0.85, 0.55, 0.85, mStone, sx * 2.5, 0.28, d / 2 + 0.9));
      const shrub = mSphere(0.52, mLeafB, 10, 8);
      shrub.position.set(sx * 2.5, 0.85, d / 2 + 0.9);
      g.add(shrub);
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 40),
      new THREE.MeshBasicMaterial({ color: 0xD3AC63, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.045, d / 2 + 1.9);
    g.add(ring);
    pavRings.push(ring);

    g.traverse((o) => { if (o.isMesh) { o.userData.station = p.i; pavMeshes.push(o); } });
    mapScene.add(g);
  });

  // low hedge ring framing the campus
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2;
    const h = mBox(1.9, 0.5, 0.42, i % 3 ? mLeafA : mLeafB, Math.cos(a) * 18.6, 0.25, Math.sin(a) * 18.6);
    h.rotation.y = -a + Math.PI / 2;
    mapScene.add(h);
  }

  let mapSeed = 1337;
  const mapRnd = () => (mapSeed = (mapSeed * 16807) % 2147483647) / 2147483647;
  function mapTree(x, z, s) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const tr = mCyl(0.12 * s, 0.18 * s, 1.0 * s, mTrunk, 8);
    tr.position.y = 0.5 * s; g.add(tr);
    [[0, 1.45, 0, 0.9], [0.52, 1.2, 0.28, 0.58], [-0.48, 1.25, -0.22, 0.55], [0.08, 1.0, -0.5, 0.46]]
      .forEach((b, k) => {
        const blob = mSphere(b[3] * s, k % 2 ? mLeafB : mLeafA, 11, 8);
        blob.position.set(b[0] * s, b[1] * s, b[2] * s);
        g.add(blob);
      });
    mapScene.add(g);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + mapRnd() * 0.16;
    const r = 15.4 + mapRnd() * 3.4;
    mapTree(Math.cos(a) * r, Math.sin(a) * r, 0.85 + mapRnd() * 0.5);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.12;
    const r = 11.6 + mapRnd() * 0.5;
    const bush = mSphere(0.5 + mapRnd() * 0.2, i % 2 ? mLeafA : mLeafB, 10, 8);
    bush.position.set(Math.cos(a) * r, 0.42, Math.sin(a) * r);
    bush.scale.y = 0.8;
    mapScene.add(bush);
  }

  const mapLabelEls = [];
  if (mapLabelsEl) {
    ST.forEach((st, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'map-label';
      b.innerHTML = st.name || '';
      b.addEventListener('click', () => openRoom(i));
      mapLabelsEl.appendChild(b);
      mapLabelEls.push(b);
    });
  }

  const _proj = new THREE.Vector3();
  const labelW = [];
  function measureLabels() {
    for (let i = 0; i < mapLabelEls.length; i++) { labelW[i] = mapLabelEls[i].offsetWidth || 0; }
  }
  function placeLabels() {
    const W = window.innerWidth, H = window.innerHeight;
    for (let i = 0; i < mapLabelEls.length; i++) {
      const p = PAV[i];
      if (!p) { continue; }
      _proj.set(p.x, 4.35, p.z).project(mapCam);
      const x = (_proj.x * 0.5 + 0.5) * W;
      const y = (_proj.y * -0.5 + 0.5) * H;
      // keep a label fully on screen: the outer buildings sit near the edge
      const half = (labelW[i] || 0) / 2 + 10;
      const cx = Math.min(Math.max(x, half), W - half);
      mapLabelEls[i].style.transform = 'translate(-50%,-50%) translate(' +
        cx.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    }
  }

  function layoutMap() {
    const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
    const a = W / H;
    const needW = 14.9, needH = 12.4;
    const halfH = Math.min(Math.max(needW / a, needH), needW * 2.1);
    const halfW = halfH * a;
    mapCam.left = -halfW; mapCam.right = halfW; mapCam.top = halfH; mapCam.bottom = -halfH;
    const top = 82, bottom = W <= 900 ? 196 : 128;
    const dy = Math.round((bottom - top) / 2);
    if (dy) { mapCam.setViewOffset(W, H, 0, dy, W, H); } else { mapCam.clearViewOffset(); }
    mapCam.updateProjectionMatrix();
    measureLabels();
    placeLabels();
  }

  function setMode(next) {
    mode = next;
    document.body.classList.toggle('mode-map', next === 'map');
    document.body.classList.toggle('mode-room', next === 'room');
    if (panoUI) { panoUI.hidden = next !== 'room'; }
    if (mapUI) { mapUI.hidden = next !== 'map'; }
  }

  function showMap() {
    setMode('map');
    if (SPEECH.ok) { try { window.speechSynthesis.cancel(); } catch (e) { /* nothing to stop */ } }
    layoutMap();
  }

  function pickMap(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, mapCam);
    const hit = ray.intersectObjects(pavMeshes, false)[0];
    if (hit && hit.object.userData.station != null) { const st = hit.object.userData.station; crossRoom(st, 0); return true; }
    return false;
  }

  canvas.addEventListener('click', (e) => {
    if (mode === 'map') { pickMap(e.clientX, e.clientY); }
  });

  const mapBtnEl = document.getElementById('map-btn');
  if (mapBtnEl) { mapBtnEl.addEventListener('click', showMap); }

  /* ---------- room edges: a vignette so a room reads as enclosed ---------- */
  const vignEl = document.createElement('div');
  vignEl.className = 'pano-vignette';
  vignEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(vignEl);

  /* ---------- a door closes and opens when you cross into the next room ---------- */
  const doorEl = document.createElement('div');
  doorEl.className = 'door-wipe';
  doorEl.setAttribute('aria-hidden', 'true');
  const doorPanelEl = document.createElement('div');
  doorPanelEl.className = 'door-panel';
  doorEl.appendChild(doorPanelEl);
  document.body.appendChild(doorEl);
  let doorTimers = [];
  /* the door itself sweeps across the view: you see wood, a frame and a handle,
     never a black frame, and the room swaps while it fills the screen */
  function doorWipe(fn) {
    doorTimers.forEach(clearTimeout);
    doorTimers = [];
    const p = doorPanelEl;
    p.style.transition = 'none';
    p.style.transform = 'translateX(-104%)';
    requestAnimationFrame(() => {
      p.style.transition = 'transform .27s cubic-bezier(.42,0,.25,1)';
      p.style.transform = 'translateX(0%)';
    });
    doorTimers.push(setTimeout(() => {
      fn();
      p.style.transform = 'translateX(104%)';
      doorTimers.push(setTimeout(() => {
        p.style.transition = 'none';
        p.style.transform = 'translateX(-104%)';
      }, 330));
    }, 300));
  }

  /* ---------- touch: arrows for phones ---------- */
  const padEl = document.createElement('div');
  padEl.className = 'walk-pad';
  [['up', '&#8593;', () => stepForward(), 'walk forward'],
   ['left', '&#8592;', () => turnBy(0.4), 'turn left'],
   ['down', '&#8595;', () => stepBack(), 'walk back'],
   ['right', '&#8594;', () => turnBy(-0.4), 'turn right']].forEach((row) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = row[0]; b.innerHTML = row[1];
    b.setAttribute('aria-label', row[3]);
    b.addEventListener('click', row[2]);
    padEl.appendChild(b);
  });
  document.body.appendChild(padEl);
  if ((matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window) && window.innerWidth < 900) { padEl.classList.add('on'); }

  /* ---------- resize ---------- */
  addEventListener('resize', () => {
    panoCam.aspect = window.innerWidth / window.innerHeight;
    panoCam.fov = narrow() ? 88 : 74;
    panoCam.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (mode === 'map') { layoutMap(); }
  });

  /* ---------- loop ---------- */
  const clock = new THREE.Clock();
  let fpsFrames = 0, fpsTime = 0;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (mode === 'map') {
      const now = performance.now() * 0.001;
      for (let i = 0; i < pavRings.length; i++) {
        pavRings[i].material.opacity = 0.24 + Math.sin(now * 1.1 + i) * 0.12;
      }
      placeLabels();
      renderer.render(mapScene, mapCam);
    } else {
      if (walk.anim) {
        walk.t += dt / (STEP_MS / 1000);
        const t = Math.min(1, walk.t);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        view.yaw = walk.y0 + (walk.y1 - walk.y0) * e;
        view.pitch = walk.p0 + (walk.p1 - walk.p0) * e;
        const push = (walk.dir === 0) ? 0 : Math.sin(Math.PI * t) * walk.dir;
        panoCam.position.set(-Math.sin(view.yaw) * push * 3.2, 0.12 * Math.abs(push), -Math.cos(view.yaw) * push * 3.2);
        panoCam.fov = baseFov() * (1 - 0.08 * Math.abs(push));
        panoCam.updateProjectionMatrix();
        if (t >= 1) {
          walk.anim = false;
          panoCam.position.set(0, 0, 0);
          panoCam.fov = baseFov();
          panoCam.updateProjectionMatrix();
        }
      } else if (panoCam.position.lengthSq() > 0.0001 || Math.abs(panoCam.fov - baseFov()) > 0.01) {
        panoCam.position.set(0, 0, 0);
        panoCam.fov = baseFov();
        panoCam.updateProjectionMatrix();
      }
      panoCam.rotation.y = view.yaw;
      panoCam.rotation.x = view.pitch;
      placeHotspots();
      renderer.render(panoScene, panoCam);
      fpsFrames++; fpsTime += dt;
      if (fpsTime > 1.5) {
        const fps = fpsFrames / fpsTime;
        fpsFrames = 0; fpsTime = 0;
        const maxQ = Math.min(window.devicePixelRatio || 1, 1.6);
        const applyQuality = (q) => {
          quality = q;
          renderer.setPixelRatio(q);
          renderer.setSize(window.innerWidth, window.innerHeight, false);
          renderer.render(panoScene, panoCam);
        };
        if (fps < 32 && quality > 0.85) {
          applyQuality(Math.max(0.8, quality - 0.2));
        } else if (fps > 57 && quality < maxQ) {
          applyQuality(Math.min(maxQ, quality + 0.1));
        }
      }
    }
    requestAnimationFrame(tick);
  }

  if (params.get('diag')) {
    const pre = document.createElement('pre');
    pre.id = 'diag';
    pre.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#000;color:#0f0;font-size:11px';
    document.body.appendChild(pre);
    setInterval(() => {
      pre.textContent = JSON.stringify({
        mode: mode, room: view.room, loaded: texCache.filter(Boolean).length,
        map: texCache.length, speech: { ok: SPEECH.ok, on: SPEECH.on, lang: SPEECH.lang, voice: window.__voiceName || null },
        err: document.body.getAttribute('data-err') || null
      });
    }, 400);
  }

  /* ---------- boot state ---------- */
  window.__walkState = () => ({ room: view.room, vp: walk.i, yaw: +view.yaw.toFixed(3), pitch: +view.pitch.toFixed(3), anim: walk.anim, fov: +panoCam.fov.toFixed(2), mode: mode });
  window.__visitReady = true;
  const wantRoom = params.get('room');
  const startOnMap = params.get('map') === '1'
    || (wantRoom === null && (isTouch || window.innerWidth <= 900));
  if (startOnMap) {
    showMap();
    preloadRoom(0);
  } else {
    openRoom(Number(wantRoom || 0), {
      instant: true, silent: !!params.get('silent'),
      yaw: params.has('yaw') ? Number(params.get('yaw')) : 0,
      pitch: params.has('pitch') ? Number(params.get('pitch')) : 0
    });
  }
  requestAnimationFrame(tick);
}
