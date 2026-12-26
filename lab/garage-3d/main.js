/* 차고 월드 3D 실험판 — Three.js + WebGL + Kenney CC0(.glb) 장난감 마을
 * 별별 탐험대 본 앱과 완전히 분리된 lab 실험 페이지입니다. (lab/garage-3d/ 밖의 파일은 건드리지 않음)
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ============================================================
 *  기본 설정
 * ============================================================ */
const TS = 5;                    // 도로 타일 한 칸 크기
const N = 12;                    // 한 변의 타일 수
const HALF = (N * TS) / 2;       // 30 — 도로 바깥 경계
const T0 = -HALF + TS / 2;       // -27.5 — 첫 타일 중심(도로 중심선)
const INNER = HALF - TS;         // 25 — 도로 안쪽 경계(마을 내부)
const BOUND = 59;                // 부드러운 외곽 경계
const FENCE = 62.5;              // 울타리 위치
const CAR_LEN = 2.3;             // 차 길이(월드 단위)
const CAR_Y = 0.075;             // 차 바닥 높이
const MAX_F = 10.5, MAX_R = 4.2, ACC = 11, BRAKE = 18, DRAG = 5.5, TURN = 2.35;
const JUMP_V = 7.4, GRAV = 20;
const LANE = 1.0;                // 도로 중심선에서 오른쪽 차로 오프셋

const VEHICLES = [
  { file: 'police.glb',    name: '경찰차', emoji: '🚓' },
  { file: 'firetruck.glb', name: '소방차', emoji: '🚒' },
  { file: 'ambulance.glb', name: '구급차', emoji: '🚑' },
  { file: 'taxi.glb',      name: '택시',   emoji: '🚕' },
  { file: 'race.glb',      name: '경주차', emoji: '🏎️' },
  { file: 'suv.glb',       name: 'SUV',    emoji: '🚙' },
];

const GLB_FILES = [
  ...VEHICLES.map(v => v.file),
  'building-a.glb', 'building-b.glb', 'building-d.glb', 'building-g.glb', 'building-r.glb',
  'tree-default.glb', 'tree-oak.glb', 'tree-cone.glb', 'tree-fat.glb', 'tree-detailed.glb', 'tree-small.glb',
  'plant-bush.glb', 'plant-bushdetailed.glb', 'rock-largea.glb', 'rock-smallb.glb',
  'flower-yellowa.glb', 'flower-reda.glb', 'grass-large.glb',
  'animal-dog.glb',
  'road-straight.glb', 'road-bend.glb', 'road-crossing.glb',
  'light-curved.glb', 'road-sign-stop.glb', 'traffic-light.glb',
];

const CAM_MODES = [
  { label: '뒤에서', dist: 6.8,  height: 3.2,  look: 2.2, lookY: 1.05, fov: 56, side: 0.14 },
  { label: '위에서', dist: 5.4,  height: 12.8, look: 0.6, lookY: 0.3,  fov: 50, side: 0, topWidth: 26 },
  { label: '가까이', dist: 4.3,  height: 1.85, look: 1.7, lookY: 0.85, fov: 64, side: 0.1 },
];

/* ============================================================
 *  작은 유틸
 * ============================================================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDelta = (from, to) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const $ = id => document.getElementById(id);
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const UP = new THREE.Vector3(0, 1, 0);

/* ============================================================
 *  DOM / HUD
 * ============================================================ */
const el = {
  canvas: $('scene'), loading: $('loading'), loadFill: $('loadFill'), loadPct: $('loadPct'), loadErr: $('loadErr'),
  starCount: $('starCount'), starTotal: $('starTotal'), chipStars: $('chipStars'),
  chipCam: $('chipCam'), camLabel: $('camLabel'),
  chipCar: $('chipCar'), carLabel: $('carLabel'),
  chipSound: $('chipSound'), soundLabel: $('soundLabel'),
  toast: $('toast'),
  btnLeft: $('btnLeft'), btnRight: $('btnRight'), btnFwd: $('btnFwd'), btnBack: $('btnBack'),
  btnJump: $('btnJump'), btnHorn: $('btnHorn'), btnSiren: $('btnSiren'),
};

let toastTimer = 0;
function toast(msg, ms = 1700) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), ms);
}
function popChip(chip) {
  chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop');
}

/* ============================================================
 *  사운드 (Web Audio 합성 — 외부 파일 없음)
 * ============================================================ */
const Sound = (() => {
  let ctx = null, master = null, muted = false, siren = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.55;
        master.connect(ctx.destination);
      } catch (_) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function ping(freq, start, dur, type, vol, slideTo) {
    const c = ensure(); if (!c || muted) return;
    const o = c.createOscillator(); o.type = type || 'sine';
    const g = c.createGain();
    const t = c.currentTime + start;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.setValueAtTime(vol, t + Math.max(0.02, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    horn() {
      const c = ensure(); if (!c || muted) return;
      const t = c.currentTime;
      [392, 494].forEach(f => {
        const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(f, t);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.13, t + 0.02);
        g.gain.setValueAtTime(0.13, t + 0.24);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
        o.connect(lp).connect(g).connect(master);
        o.start(t); o.stop(t + 0.38);
      });
    },
    star() { [1046.5, 1318.5, 1568].forEach((f, i) => ping(f, i * 0.055, 0.24, 'triangle', 0.16)); },
    jump() { ping(280, 0, 0.2, 'sine', 0.2, 640); },
    fanfare() {
      [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => ping(f, i * 0.09, 0.32, 'triangle', 0.16));
    },
    startSiren() {
      const c = ensure(); if (!c || siren) return;
      try {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 760;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500;
        const g = c.createGain(); g.gain.value = muted ? 0 : 0.075;
        const lfo = c.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.9;
        const lg = c.createGain(); lg.gain.value = 150;
        lfo.connect(lg).connect(o.frequency);
        o.connect(lp).connect(g).connect(master);
        o.start(); lfo.start();
        siren = { o, lfo, g };
      } catch (_) { siren = null; }
    },
    stopSiren() {
      if (!siren || !ctx) return;
      try {
        const { o, lfo, g } = siren; const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.stop(t + 0.16); lfo.stop(t + 0.16);
      } catch (_) {}
      siren = null;
    },
    setMuted(m) {
      muted = !!m;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02);
    },
    isMuted() { return muted; },
  };
})();

/* ============================================================
 *  렌더러 · 씬 · 카메라 · 조명
 * ============================================================ */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: el.canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  el.loadErr.style.display = 'block';
  el.loadErr.textContent = '이 브라우저에서는 3D(WebGL)를 켤 수 없어요.\n다른 브라우저에서 열어 주세요.';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe6ff);
scene.fog = new THREE.Fog(0xd2efff, 110, 290);

const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(-9, 5, -30);
camera.lookAt(0, 1, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;

const hemi = new THREE.HemisphereLight(0xd6eeff, 0x86c464, 0.82);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0cf, 2.2);
sun.position.set(38, 62, 26);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 180;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2.4;
scene.add(sun);
scene.add(sun.target);

const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;

/* ---------- 하늘 ---------- */
{
  const skyGeo = new THREE.SphereGeometry(360, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#3a97f0') },
      uMid: { value: new THREE.Color('#8fd0ff') },
      uHorizon: { value: new THREE.Color('#d9f1ff') },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; varying vec3 vPos;
      void main(){
        float h = clamp(normalize(vPos).y, -0.05, 1.0);
        vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        c = mix(c, uTop, smoothstep(0.18, 0.75, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);
}

/* ============================================================
 *  텍스처(캔버스) 유틸
 * ============================================================ */
function makeGrassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#6fbd4e'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.055)'; g.fillRect(x * 16, y * 16, 16, 16); }
  }
  const rnd = mulberry32(7);
  for (let i = 0; i < 300; i++) {
    const x = rnd() * 128, y = rnd() * 128;
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,210,0.12)' : 'rgba(20,90,20,0.12)';
    g.fillRect(x, y, 2, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, maxAniso);
  t.repeat.set(40, 40);
  return t;
}
function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,246,190,1)');
  grd.addColorStop(0.32, 'rgba(255,205,70,0.6)');
  grd.addColorStop(1, 'rgba(255,170,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = makeGlowTexture();

function makeLabelSprite(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  // 말풍선
  const r = 30, x = 26, y = 20, w = 204, h = 82;
  g.fillStyle = 'rgba(255,255,255,0.96)';
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + 128, y + h + 22); g.lineTo(x + 128 - 26, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath(); g.fill();
  g.lineWidth = 6; g.strokeStyle = 'rgba(255,150,40,0.95)'; g.stroke();
  g.fillStyle = '#7a3f12';
  g.font = '900 54px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(1.9, 0.95, 1);
  return s;
}

/* ============================================================
 *  로딩
 * ============================================================ */
const gltfs = {};
const loader = new GLTFLoader();

function setProgress(done, total) {
  const p = Math.round((done / total) * 100);
  el.loadFill.style.width = p + '%';
  el.loadPct.textContent = p + '%';
}

async function loadAllModels() {
  let done = 0;
  setProgress(0, GLB_FILES.length);
  await Promise.all(GLB_FILES.map(async (f) => {
    try {
      gltfs[f] = await loader.loadAsync('./models/' + f);
    } catch (e) {
      console.error('[garage-3d] 모델 로드 실패', f, e);
      gltfs[f] = null;
    }
    done++;
    setProgress(done, GLB_FILES.length);
  }));
  const failed = GLB_FILES.filter(f => !gltfs[f]);
  if (failed.length) throw new Error('모델을 불러오지 못했어요: ' + failed.join(', '));
}

/* ============================================================
 *  모델 소품 처리
 * ============================================================ */
function polish(root, opts = {}) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = opts.castShadow !== false;
    o.receiveShadow = opts.receiveShadow !== false;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map) m.map.anisotropy = Math.min(8, maxAniso);
      const nm = m.name || '';
      const soft = (nm === 'leafsGreen' || nm === 'grass' || nm === 'dirt' || nm === 'woodBark');
      if ('roughness' in m) m.roughness = soft ? 0.92 : 0.62;
      if ('metalness' in m) m.metalness = 0.0;
      if ('envMapIntensity' in m) m.envMapIntensity = soft ? 0.35 : 0.6;
      m.needsUpdate = true;
    }
  });
}
function prepareSources() {
  for (const f of Object.keys(gltfs)) {
    const isFlower = /flower-|grass-|rock-small|plant-bush/.test(f);
    polish(gltfs[f].scene, { castShadow: !isFlower });
  }
}
function bboxOf(obj) {
  return new THREE.Box3().setFromObject(obj);
}

/* ============================================================
 *  월드 조립
 * ============================================================ */
const world = new THREE.Group();
scene.add(world);
const obstacles = [];   // { x, z, r } 부드러운 충돌 원
const clouds = [];

/* ---------- 바닥 ---------- */
function buildGround() {
  const geo = new THREE.PlaneGeometry(420, 420, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: makeGrassTexture(), roughness: 1, metalness: 0 });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0;
  m.receiveShadow = true;
  world.add(m);
}

/* ---------- 도로 ---------- */
function buildRoad() {
  const geo = {};
  const roadMat = {};
  for (const k of ['road-straight', 'road-bend', 'road-crossing']) {
    const src = gltfs[k + '.glb'].scene;
    let mesh = null;
    src.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
    geo[k] = mesh.geometry;
    roadMat[k] = mesh.material;
  }
  const parts = [];
  const tile = (k, rotY, cx, cz) => {
    const g = geo[k].clone();
    const q = new THREE.Quaternion().setFromAxisAngle(UP, rotY);
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3(cx, 0, cz), q, new THREE.Vector3(TS, TS, TS));
    g.applyMatrix4(m4);
    return g;
  };
  const cornerRot = {
    [`0,0`]: Math.PI / 2,                 // 왼쪽 위: +X, +Z 로 열림
    [`${N - 1},0`]: 0,                    // 오른쪽 위: -X, +Z 로 열림
    [`${N - 1},${N - 1}`]: Math.PI * 1.5, // 오른쪽 아래: -X, -Z 로 열림
    [`0,${N - 1}`]: Math.PI,              // 왼쪽 아래: +X, -Z 로 열림
  };
  const crossing = new Set([`6,0`, `${N - 1},6`, `5,${N - 1}`, `0,5`]);
  const used = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const onEdge = i === 0 || i === N - 1 || j === 0 || j === N - 1;
    if (!onEdge) continue;
    const key = `${i},${j}`;
    const isCorner = (i === 0 || i === N - 1) && (j === 0 || j === N - 1);
    const isCol = (i === 0 || i === N - 1) && !isCorner;
    const cx = T0 + i * TS, cz = T0 + j * TS;
    let k = 'road-straight', rot = isCol ? Math.PI / 2 : 0;
    if (isCorner) { k = 'road-bend'; rot = cornerRot[key]; }
    else if (crossing.has(key)) { k = 'road-crossing'; }
    used.push(k);
    parts.push(tile(k, rot, cx, cz));
  }
  const merged = mergeGeometries(parts, false);
  if (!merged) { console.warn('[garage-3d] 도로 병합 실패'); return; }
  const mat = roadMat['road-straight'].clone();
  mat.roughness = 0.88; mat.metalness = 0.0; mat.envMapIntensity = 0.25;
  const mesh = new THREE.Mesh(merged, mat);
  mesh.position.y = 0.02;     // 아스팔트 윗면 ≈ 0.07, 인도 윗면 ≈ 0.12
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'road';
  world.add(mesh);
}

/* ---------- 울타리 ---------- */
function buildFence() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.86, metalness: 0 });
  const step = 2.6;
  const perSide = Math.round((2 * FENCE) / step) + 1;
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 1.35, 0.28), mat, perSide * 4);
  const m4 = new THREE.Matrix4();
  let idx = 0;
  for (let k = 0; k < perSide; k++) {
    const t = -FENCE + (2 * FENCE) * (k / (perSide - 1));
    for (const [x, z] of [[t, -FENCE], [t, FENCE], [-FENCE, t], [FENCE, t]]) {
      m4.makeTranslation(x, 0.675, z);
      inst.setMatrixAt(idx++, m4);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  world.add(inst);

  const railX = new THREE.BoxGeometry(2 * FENCE + 0.3, 0.16, 0.1);
  const railZ = new THREE.BoxGeometry(0.1, 0.16, 2 * FENCE + 0.3);
  for (const y of [0.48, 1.0]) {
    for (const z of [-FENCE, FENCE]) { const r = new THREE.Mesh(railX, mat); r.position.set(0, y, z - Math.sign(z) * 0.15); world.add(r); }
    for (const x of [-FENCE, FENCE]) { const r = new THREE.Mesh(railZ, mat); r.position.set(x - Math.sign(x) * 0.15, y, 0); world.add(r); }
  }
}

/* ---------- 구름 ---------- */
function buildClouds() {
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false });
  const puff = (x, y, z, r) => {
    const g = new THREE.SphereGeometry(r, 12, 9);
    g.scale(1, 0.62, 1); g.translate(x, y, z);
    return g;
  };
  const geoA = mergeGeometries([
    puff(0, 0, 0, 3.2), puff(2.7, -0.2, 0.3, 2.3), puff(-2.6, -0.1, -0.2, 2.1), puff(1.0, 0.9, 0.2, 2.0), puff(-1.0, 0.8, -0.4, 1.7),
  ]);
  const geoB = mergeGeometries([puff(0, 0, 0, 2.6), puff(2.2, -0.1, 0, 1.9), puff(-2.2, -0.1, 0.2, 1.8), puff(0.6, 0.8, 0, 1.6)]);
  const rnd = mulberry32(99);
  for (let i = 0; i < 16; i++) {
    const mesh = new THREE.Mesh(i % 2 ? geoA : geoB, white);
    mesh.scale.setScalar(1.0 + rnd() * 1.4);
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.25;
    const rad = 135 + rnd() * 110;
    mesh.position.set(Math.cos(a) * rad, 30 + rnd() * 30, Math.sin(a) * rad);
    mesh.rotation.y = -a + Math.PI / 2;
    mesh.userData.angle = a; mesh.userData.radius = rad; mesh.userData.speed = 0.5 + rnd() * 0.8;
    clouds.push(mesh);
    world.add(mesh);
  }
}

/* ---------- 중앙 공원 + 도래 ---------- */
const dog = { group: null, legs: [], label: null, angle: 0.4, radius: 7.1, speed: 0.42 };
function buildPark() {
  // 잔디 원
  const lawn = new THREE.Mesh(new THREE.CircleGeometry(12.2, 56),
    new THREE.MeshStandardMaterial({ color: 0x86d35e, roughness: 1, metalness: 0 }));
  lawn.rotation.x = -Math.PI / 2; lawn.position.y = 0.02; lawn.receiveShadow = true; world.add(lawn);
  // 가운데 잔디
  const inner = new THREE.Mesh(new THREE.CircleGeometry(6.2, 48),
    new THREE.MeshStandardMaterial({ color: 0x7bc957, roughness: 1, metalness: 0 }));
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.035; inner.receiveShadow = true; world.add(inner);
  // 모래 산책길 고리
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.25, 7.95, 56),
    new THREE.MeshStandardMaterial({ color: 0xf1dcae, roughness: 1, metalness: 0 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.045; ring.receiveShadow = true; world.add(ring);

  // 강아지 집
  const house = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xffe9c8, roughness: 0.85 });
  const red = new THREE.MeshStandardMaterial({ color: 0xff5d4a, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5b3a24, roughness: 0.95 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 1.5), cream); base.position.y = 0.55; house.add(base);
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.13, 1.1), red); roofL.position.set(0, 1.31, 0.35); roofL.rotation.x = 0.7; house.add(roofL);
  const roofR = roofL.clone(); roofR.position.z = -0.35; roofR.rotation.x = -0.7; house.add(roofR);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.08), dark); door.position.set(0, 0.4, 0.76); house.add(door);
  house.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  house.position.set(0, 0.04, 0.15);
  house.rotation.y = 0.4;
  world.add(house);
  obstacles.push({ x: 0, z: 0.15, r: 1.5 });

  // 도래 (Cube Pets 강아지)
  const src = gltfs['animal-dog.glb'].scene;
  const g = src.clone(true);
  const box = bboxOf(g);
  const s = 0.92 / box.getSize(new THREE.Vector3()).y;
  g.scale.setScalar(s);
  g.traverse(o => {
    if (o.isMesh && /^leg-/.test(o.name)) {
      o.rotation.order = 'YXZ';
      dog.legs.push({ node: o, front: /front/.test(o.name), left: /left/.test(o.name), deg: /front/.test(o.name) ? 20 : 0 });
    }
  });
  const holder = new THREE.Group();
  holder.add(g);
  holder.position.set(7.1, 0.05, 0);
  world.add(holder);
  dog.group = holder;
  dog.label = makeLabelSprite('도래');
  dog.label.position.set(0, 1.55, 0);
  world.add(dog.label);
}

/* ---------- 집 · 나무 · 소품 ---------- */
function addModel(file, x, z, scale, rotY = 0, y = 0) {
  const root = gltfs[file].scene.clone(true);
  root.scale.setScalar(scale);
  root.position.set(x, y, z);
  root.rotation.y = rotY;
  world.add(root);
  return root;
}
function addTree(file, x, z, scale, rotY, tint) {
  const root = gltfs[file].scene.clone(true);
  root.scale.setScalar(scale);
  root.position.set(x, 0.04, z);
  root.rotation.y = rotY;
  if (tint) {
    root.traverse(o => {
      if (o.isMesh && o.material && o.material.name === 'leafsGreen') {
        o.material = o.material.clone();
        o.material.color.set(tint);
      }
    });
  }
  world.add(root);
  return root;
}

const GREENS = ['#2fbf7a', '#27b08c', '#46c95a', '#1fa87e', '#3cc46d', '#2bb673'];

function buildTown() {
  /* 집 (안쪽 네 모서리 + 위쪽 가운데) */
  const houses = [
    { file: 'building-a.glb', x: -18.2, z: -18.3, s: 5.6, r: 0.62, col: 4.1 },
    { file: 'building-b.glb', x: 18.2, z: -18.6, s: 4.7, r: 2.42, col: 4.5 },
    { file: 'building-d.glb', x: -18.2, z: 18.4, s: 4.8, r: -0.66, col: 4.5 },
    { file: 'building-r.glb', x: 18.4, z: 18.3, s: 5.4, r: 3.5, col: 3.3 },
    { file: 'building-g.glb', x: 0.6, z: -19.9, s: 5.0, r: 0.02, col: 4.1 },
    /* 도로 바깥 마을 */
    { file: 'building-b.glb', x: -44, z: -16, s: 4.7, r: 0.9, col: 4.5 },
    { file: 'building-r.glb', x: 43.5, z: 15, s: 5.4, r: -0.7, col: 3.3 },
  ];
  for (const h of houses) {
    addModel(h.file, h.x, h.z, h.s, h.r, 0);
    obstacles.push({ x: h.x, z: h.z, r: h.col });
  }

  /* 나무 (공원 둘레) */
  const parkTrees = [
    ['tree-default.glb', 10.4, 2.2, 3.3], ['tree-cone.glb', 7.6, -8.2, 3.1], ['tree-oak.glb', -3.4, -10.6, 3.2],
    ['tree-fat.glb', -10.2, -3.2, 3.5], ['tree-detailed.glb', -8.4, 7.6, 3.0], ['tree-default.glb', 2.6, 10.8, 3.2],
    ['tree-small.glb', 10.8, -4.6, 2.9], ['tree-cone.glb', -6.6, -9.0, 2.7],
  ];
  for (let i = 0; i < parkTrees.length; i++) {
    const [f, x, z, s] = parkTrees[i];
    addTree(f, x, z, s, i * 1.3, GREENS[i % GREENS.length]);
  }

  /* 나무 (집 주변 + 안쪽 빈터) */
  const townTrees = [
    ['tree-oak.glb', -12.8, -21.6, 3.1], ['tree-cone.glb', -21.8, -12.6, 2.9],
    ['tree-default.glb', 12.9, -21.7, 3.2], ['tree-fat.glb', 21.9, -12.8, 3.3],
    ['tree-cone.glb', -13.2, 21.4, 3.1], ['tree-detailed.glb', -21.6, 13.1, 3.0],
    ['tree-default.glb', 12.9, 21.8, 3.2], ['tree-oak.glb', 21.9, 13.2, 2.9],
    ['tree-fat.glb', -5.6, -21.9, 3.0], ['tree-default.glb', 5.4, -21.8, 3.3],
    ['tree-small.glb', -10, 0.4, 2.8], ['tree-oak.glb', 10.9, -0.2, 3.0],
    ['tree-cone.glb', 0.4, 13.4, 2.9], ['tree-small.glb', -0.6, -13.4, 2.6],
  ];
  for (let i = 0; i < townTrees.length; i++) {
    const [f, x, z, s] = townTrees[i];
    addTree(f, x, z, s, i * 2.1, GREENS[(i + 2) % GREENS.length]);
  }

  /* 바깥 숲 (울타리 안팎) */
  const rnd = mulberry32(20261227);
  const outerTreeFiles = ['tree-default.glb', 'tree-oak.glb', 'tree-cone.glb', 'tree-fat.glb', 'tree-detailed.glb'];
  let placed = 0, guard = 0;
  while (placed < 54 && guard++ < 400) {
    const a = rnd() * Math.PI * 2;
    const rad = 35 + rnd() * 44;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    // 도로/도로 가장자리·울타리 근처는 피한다
    if (Math.max(Math.abs(x), Math.abs(z)) < 33.5) continue;
    if (Math.abs(Math.abs(x) - FENCE) < 2.2 && Math.abs(z) < FENCE + 3) continue;
    if (Math.abs(Math.abs(z) - FENCE) < 2.2 && Math.abs(x) < FENCE + 3) continue;
    let bad = false;
    for (const o of obstacles) { if (Math.hypot(x - o.x, z - o.z) < o.r + 1.2) { bad = true; break; } }
    if (bad) continue;
    const f = outerTreeFiles[Math.floor(rnd() * outerTreeFiles.length)];
    addTree(f, x, z, 2.8 + rnd() * 1.3, rnd() * 6.28, GREENS[Math.floor(rnd() * GREENS.length)]);
    placed++;
  }

  /* 꽃 · 풀 · 돌 (작고 귀여운 장식) */
  const flowerFiles = ['flower-yellowa.glb', 'flower-reda.glb'];
  // 공원 둘레 꽃
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.12;
    const rr = 11.2 + (i % 3) * 0.25;
    const f = flowerFiles[i % 2];
    addModel(f, Math.cos(a) * rr, Math.sin(a) * rr, 3.0 + (i % 2) * 0.4, a + 1.0, 0.0);
  }
  // 집 주변 꽃단지
  const beds = [[-15.4, -14.2], [-13.4, -15.6], [15.7, -14.4], [21.4, -14.6], [-21.6, 14.2], [-14.6, 15.0], [15.6, 15.2], [21.2, 14.4], [3.8, -22.2], [-3.4, -22.2]];
  beds.forEach(([bx, bz], k) => {
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.55, dz = (i % 2 ? 0.4 : -0.35);
      addModel(flowerFiles[(i + k) % 2], bx + dx, bz + dz, 2.8 + (i % 2) * 0.5, i * 1.7, 0.0);
    }
  });
  // 부시 · 풀 · 돌
  const bushSpots = [[-11.6, -11.6], [11.8, -11.4], [-11.5, 11.6], [11.6, 11.8], [-4.5, 12.4], [4.2, -12.6], [-12.8, -4.6], [12.7, 4.4], [-21.2, -21.4], [21.3, -21.5], [-21.3, 21.6], [21.2, 21.4]];
  bushSpots.forEach(([x, z], i) => addModel(i % 2 ? 'plant-bush.glb' : 'plant-bushdetailed.glb', x, z, 3.0 + (i % 3) * 0.5, i * 1.1, 0.03));
  const rockSpots = [[-12.4, 9.6], [12.2, 9.8], [-9.4, -12.9], [6.6, 12.2], [-31.5, 31.8], [33, -31]];
  rockSpots.forEach(([x, z], i) => addModel(i % 3 === 0 ? 'rock-largea.glb' : 'rock-smallb.glb', x, z, 2.6 + (i % 2) * 0.8, i * 1.9, 0.03));
  const grassSpots = [[-16, -11.4], [16.3, -11.2], [-16.2, 11.6], [16.4, 11.8], [-9.6, 8.4], [9.8, -8.2], [-9.8, -8.4], [9.6, 8.6]];
  grassSpots.forEach(([x, z], i) => addModel('grass-large.glb', x, z, 2.4 + (i % 2) * 0.6, i * 2.3, 0.02));

  /* 가로등 (도로 바깥 인도 옆) */
  const lights = [
    [31.2, 31.2, Math.PI / 4], [31.2, -31.2, Math.PI * 0.75], [-31.2, -31.2, -Math.PI * 0.75], [-31.2, 31.2, -Math.PI / 4],
    [0, -31.2, Math.PI], [31.2, 0, Math.PI / 2], [0, 31.2, 0], [-31.2, 0, -Math.PI / 2],
  ];
  lights.forEach(([x, z, r]) => addModel('light-curved.glb', x, z, 5.6, r, 0));

  /* 횡단보도 옆 표지판 · 신호등 */
  const signs = [
    ['road-sign-stop.glb', 5.2, -30.9, 4.4, Math.PI],
    ['road-sign-stop.glb', 30.9, 5.2, 4.4, Math.PI / 2],
    ['road-sign-stop.glb', -0.2, 30.9, 4.4, 0],
    ['road-sign-stop.glb', -30.9, -0.2, 4.4, -Math.PI / 2],
    ['traffic-light.glb', -0.6, -30.6, 5.0, Math.PI],
    ['traffic-light.glb', 30.6, -0.6, 5.0, Math.PI / 2],
    ['traffic-light.glb', 0.6, 30.6, 5.0, 0],
    ['traffic-light.glb', -30.6, 0.6, 5.0, -Math.PI / 2],
  ];
  signs.forEach(([f, x, z, s, r]) => addModel(f, x, z, s, r, 0));
}

/* ---------- 별 ---------- */
const stars = [];
let starsLeft = 0;
let celebrateTimer = 0;

function makeStarGeometry(outer = 0.52, inner = 0.24, depth = 0.15) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.05, bevelSegments: 2, curveSegments: 1 });
  geo.center();
  return geo;
}

function buildStars() {
  const geo = makeStarGeometry();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffc82e, emissive: 0xff9a00, emissiveIntensity: 0.5, metalness: 0.35, roughness: 0.22, envMapIntensity: 1.1,
  });
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.72, fog: false });
  const list = [];
  const xs = [-18, -6, 6, 18];
  xs.forEach(x => list.push([x, T0 + LANE]));           // 위 도로
  xs.forEach(z => list.push([-T0 - LANE, z]));           // 오른쪽 도로
  xs.forEach(x => list.push([x, -T0 - LANE]));           // 아래 도로
  xs.forEach(z => list.push([T0 + LANE, z]));            // 왼쪽 도로
  list.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    g.add(mesh);
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(2.2, 2.2, 1);
    glow.position.z = -0.05;
    g.add(glow);
    g.position.set(x, 1.3, z);
    g.userData = { baseY: 1.3, phase: i * 0.7, collected: false, pop: 0, mesh };
    world.add(g);
    stars.push(g);
  });
  starsLeft = stars.length;
  el.starTotal.textContent = String(stars.length);
}

function resetStars() {
  for (const s of stars) {
    s.userData.collected = false;
    s.userData.pop = 0;
    s.visible = true;
    s.scale.setScalar(1.5);
    s.userData.mesh.rotation.set(0, 0, 0);
  }
  starsLeft = stars.length;
}

/* ---------- 반짝이 파티클 ---------- */
const PC = 40;
const pPos = new Float32Array(PC * 3);
const pCol = new Float32Array(PC * 3);
const pVel = new Float32Array(PC * 3);
const pLife = new Float32Array(PC);
let pGeo, points;
function buildParticles() {
  for (let i = 0; i < PC; i++) { pPos[i * 3 + 1] = -999; pLife[i] = 0; }
  pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.42, map: glowTex, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
  });
  points = new THREE.Points(pGeo, mat);
  points.frustumCulled = false;
  world.add(points);
}
let pCursor = 0;
function burst(x, y, z, count = 14, colors = [[1, 0.82, 0.3], [1, 0.95, 0.6], [1, 0.65, 0.15]]) {
  for (let k = 0; k < count; k++) {
    const i = pCursor; pCursor = (pCursor + 1) % PC;
    const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
    const sp = 2.2 + Math.random() * 3.2;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pVel[i * 3] = Math.cos(a) * Math.cos(e) * sp;
    pVel[i * 3 + 1] = Math.abs(Math.sin(e)) * sp + 1.5;
    pVel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * sp;
    pLife[i] = 0.55 + Math.random() * 0.3;
    const c = colors[Math.floor(Math.random() * colors.length)];
    pCol[i * 3] = c[0]; pCol[i * 3 + 1] = c[1]; pCol[i * 3 + 2] = c[2];
  }
  pGeo.attributes.color.needsUpdate = true;
}
function updateParticles(dt) {
  let dirty = false;
  for (let i = 0; i < PC; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; dirty = true; continue; }
    pVel[i * 3 + 1] -= 8.5 * dt;
    pPos[i * 3] += pVel[i * 3] * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    dirty = true;
  }
  if (dirty) pGeo.attributes.position.needsUpdate = true;
}

/* ============================================================
 *  자동차
 * ============================================================ */
const carRoot = new THREE.Group();
const tilt = new THREE.Group();
carRoot.add(tilt);
scene.add(carRoot);

let currentModel = null;
const builtVehicles = [];

function buildVehicle(v) {
  const root = gltfs[v.file].scene.clone(true);
  const box = bboxOf(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = CAR_LEN / size.z;
  root.scale.setScalar(s);
  root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  root.updateMatrixWorld(true);

  const wheels = [];
  const wheelRe = /^wheel-(front|back)-(left|right)$/i;
  const seen = new Set();
  root.traverse(o => {
    if (seen.has(o) || !wheelRe.test(o.name || '')) return;
    seen.add(o);
    o.rotation.order = 'YXZ';
    const wb = new THREE.Box3().setFromObject(o);
    const ws = wb.getSize(new THREE.Vector3());
    wheels.push({ node: o, front: /^wheel-front/i.test(o.name), r: Math.max(0.08, Math.min(ws.y, ws.z) / 2) });
  });
  const wheelR = wheels.length ? Math.min(...wheels.map(w => w.r)) : 0.21;
  return { root, wheels, wheelR, height: size.y * s, width: size.x * s };
}

function setVehicle(index, announce = true) {
  const next = ((index % VEHICLES.length) + VEHICLES.length) % VEHICLES.length;
  state.vehicle = next;
  const v = VEHICLES[next];
  if (!builtVehicles[next]) builtVehicles[next] = buildVehicle(v);
  const m = builtVehicles[next];
  if (currentModel) tilt.remove(currentModel.root);
  tilt.add(m.root);
  currentModel = m;
  el.carLabel.textContent = v.name;
  el.chipCar.firstChild.textContent = v.emoji + ' ';
  syncSirenLights();
  popChip(el.chipCar);
  if (announce) toast(`${v.emoji} ${v.name} 등장!`);
}

/* ---------- 사이렌 경광등 ---------- */
const sirenGroup = new THREE.Group();
const sirenRed = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff2d2d, toneMapped: false }));
const sirenBlue = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshBasicMaterial({ color: 0x2f6bff, toneMapped: false }));
const sirenGlowR = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff3b30, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, fog: false }));
const sirenGlowB = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x3d7bff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, fog: false }));
sirenGlowR.scale.set(1.15, 1.15, 1); sirenGlowB.scale.set(1.15, 1.15, 1);
sirenRed.position.x = -0.26; sirenBlue.position.x = 0.26;
sirenRed.position.z = sirenBlue.position.z = 0.05;
sirenGlowR.position.copy(sirenRed.position); sirenGlowB.position.copy(sirenBlue.position);
sirenGroup.add(sirenRed, sirenBlue, sirenGlowR, sirenGlowB);
sirenGroup.traverse(o => { o.renderOrder = 5; });
sirenGroup.visible = false;
tilt.add(sirenGroup);

function syncSirenLights() {
  if (!currentModel) return;
  sirenGroup.position.set(0, currentModel.height + 0.12, currentModel.width * 0.08);
}

/* ============================================================
 *  상태 · 입력
 * ============================================================ */
const state = {
  x: -21.5, z: T0 + LANE, y: CAR_Y, vy: 0, grounded: true,
  heading: Math.PI / 2, speed: 0, steer: 0, roll: 0, pitch: 0,
  stars: 0, vehicle: 0, camMode: 0, siren: false, wheelSpin: 0,
  boundaryCooldown: 0,
};
const orbit = { yaw: 0, pitch: 0 };

const held = {
  left: { key: false, btn: false }, right: { key: false, btn: false },
  fwd: { key: false, btn: false }, back: { key: false, btn: false },
};
const isHeld = k => held[k].key || held[k].btn;

function resetHeld() {
  for (const k of Object.keys(held)) { held[k].key = false; held[k].btn = false; }
  document.querySelectorAll('.ctl.down').forEach(b => b.classList.remove('down'));
}

let jumpQueued = false;
function requestJump() {
  Sound.unlock();
  jumpQueued = true;
}
function toggleSiren() {
  state.siren = !state.siren;
  el.btnSiren.classList.toggle('on', state.siren);
  sirenGroup.visible = state.siren;
  if (state.siren) Sound.startSiren(); else Sound.stopSiren();
  toast(state.siren ? '🚨 삐뽀삐뽀!' : '사이렌 꺼짐', 1100);
}
function cycleCam() {
  state.camMode = (state.camMode + 1) % CAM_MODES.length;
  el.camLabel.textContent = CAM_MODES[state.camMode].label;
  popChip(el.chipCam);
  toast(`🎥 ${CAM_MODES[state.camMode].label}`, 1000);
}
function nextVehicle() {
  setVehicle(state.vehicle + 1, true);
  Sound.unlock();
}
function toggleSound() {
  const muted = !Sound.isMuted();
  Sound.setMuted(muted);
  el.soundLabel.textContent = muted ? '꺼짐' : '소리';
  el.chipSound.firstChild.textContent = muted ? '🔇 ' : '🔊 ';
  el.chipSound.classList.toggle('off', muted);
  if (muted) { if (state.siren) { /* 사이렌은 상태 유지, 소리만 꺼짐 */ } } else Sound.unlock();
}

/* ---------- 버튼 홀드 ---------- */
function bindHold(btn, key) {
  const down = e => {
    e.preventDefault();
    Sound.unlock();
    held[key].btn = true;
    btn.classList.add('down');
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  };
  const up = () => { held[key].btn = false; btn.classList.remove('down'); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
bindHold(el.btnLeft, 'left');
bindHold(el.btnRight, 'right');
bindHold(el.btnFwd, 'fwd');
bindHold(el.btnBack, 'back');

function bindTap(btn, fn) {
  const down = e => {
    e.preventDefault();
    Sound.unlock();
    btn.classList.add('down');
    fn();
  };
  const up = () => { setTimeout(() => btn.classList.remove('down'), 110); };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
bindTap(el.btnJump, requestJump);
bindTap(el.btnHorn, () => { Sound.horn(); });
bindTap(el.btnSiren, toggleSiren);
el.chipCam.addEventListener('click', cycleCam);
el.chipCar.addEventListener('click', nextVehicle);
el.chipSound.addEventListener('click', toggleSound);
el.chipStars.addEventListener('click', () => toast(`⭐ 별 ${state.stars}개 모았어요!`, 1100));

/* ---------- 키보드 ---------- */
const MOVE_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
window.addEventListener('keydown', e => {
  if (MOVE_CODES.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  Sound.unlock();
  switch (e.code) {
    case 'ArrowUp': case 'KeyW': held.fwd.key = true; break;
    case 'ArrowDown': case 'KeyS': held.back.key = true; break;
    case 'ArrowLeft': case 'KeyA': held.left.key = true; break;
    case 'ArrowRight': case 'KeyD': held.right.key = true; break;
    case 'Space': requestJump(); break;
    case 'KeyH': Sound.horn(); break;
    case 'KeyR': toggleSiren(); break;
    case 'KeyC': cycleCam(); break;
    case 'KeyV': nextVehicle(); break;
  }
});
window.addEventListener('keyup', e => {
  switch (e.code) {
    case 'ArrowUp': case 'KeyW': held.fwd.key = false; break;
    case 'ArrowDown': case 'KeyS': held.back.key = false; break;
    case 'ArrowLeft': case 'KeyA': held.left.key = false; break;
    case 'ArrowRight': case 'KeyD': held.right.key = false; break;
  }
});
window.addEventListener('blur', resetHeld);

/* ---------- 카메라 궤도 드래그 ---------- */
const drag = { id: null, x: 0, y: 0, lastT: 0 };
el.canvas.addEventListener('pointerdown', e => {
  if (drag.id !== null) return;
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
  try { el.canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
el.canvas.addEventListener('pointermove', e => {
  if (drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  orbit.yaw -= dx * 0.007;
  orbit.pitch = clamp(orbit.pitch + dy * 0.004, -0.04, 0.62);
  drag.lastT = performance.now();
});
const endDrag = e => { if (drag.id === e.pointerId) drag.id = null; };
el.canvas.addEventListener('pointerup', endDrag);
el.canvas.addEventListener('pointercancel', endDrag);
el.canvas.addEventListener('contextmenu', e => e.preventDefault());

/* ============================================================
 *  프레임 갱신
 * ============================================================ */
function isOnRoad(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  return (ax >= INNER - 0.4 && ax <= HALF + 0.4 && az <= HALF + 0.4) || (az >= INNER - 0.4 && az <= HALF + 0.4 && ax <= HALF + 0.4);
}

function updateCar(dt) {
  const s = state;
  const fwd = isHeld('fwd'), back = isHeld('back'), left = isHeld('left'), right = isHeld('right');
  const onRoad = isOnRoad(s.x, s.z);
  const maxF = onRoad ? MAX_F : 7.4;
  const acc = onRoad ? ACC : ACC * 0.82;

  if (fwd) {
    s.speed = Math.min(maxF, s.speed + acc * dt);
  } else if (back) {
    if (s.speed > 0.3) s.speed = Math.max(0, s.speed - BRAKE * dt);
    else s.speed = Math.max(-MAX_R, s.speed - ACC * 0.8 * dt);
  } else {
    const d = DRAG * dt * (onRoad ? 1 : 2.4);
    s.speed = Math.abs(s.speed) <= d ? 0 : s.speed - Math.sign(s.speed) * d;
  }

  const steerTarget = (left ? 1 : 0) - (right ? 1 : 0);
  s.steer += (steerTarget - s.steer) * (1 - Math.exp(-dt * 11));

  const sp = Math.abs(s.speed);
  const grip = Math.min(1, sp / 2.2);
  const turnScale = 0.55 + 0.45 * Math.min(1, sp / MAX_F);
  if (sp > 0.05 && Math.abs(s.steer) > 0.01) {
    s.heading += s.steer * TURN * grip * turnScale * Math.sign(s.speed) * dt;
  }

  s.x += Math.sin(s.heading) * s.speed * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;

  // 집·강아지집과 부드러운 충돌(미끄러지듯 밀려남, 속도는 거의 유지되어 끼이지 않음)
  for (const o of obstacles) {
    const dx = s.x - o.x, dz = s.z - o.z;
    const d = Math.hypot(dx, dz);
    const minD = o.r + 0.95;
    if (d < minD && d > 0.0001) {
      const nx = dx / d, nz = dz / d;
      s.x = o.x + nx * minD; s.z = o.z + nz * minD;
      s.speed *= Math.max(0, 1 - 0.5 * dt);
    }
  }

  // 부드러운 외곽 울타리: 막히지 않고 울타리를 따라 미끄러지듯 돌아 나간다
  let touched = false;
  if (Math.abs(s.x) > BOUND) {
    const sx = Math.sign(s.x);
    s.x = sx * BOUND; touched = true;
    if (Math.sin(s.heading) * s.speed * sx > 0) {
      const tA = 0, tB = Math.PI; // 울타리와 나란한 방향(+Z, -Z)
      const tgt = Math.abs(angDelta(s.heading, tA)) <= Math.abs(angDelta(s.heading, tB)) ? tA : tB;
      s.heading += clamp(angDelta(s.heading, tgt), -1, 1) * 2.0 * dt;
    }
  }
  if (Math.abs(s.z) > BOUND) {
    const sz = Math.sign(s.z);
    s.z = sz * BOUND; touched = true;
    if (Math.cos(s.heading) * s.speed * sz > 0) {
      const tA = Math.PI / 2, tB = -Math.PI / 2; // 울타리와 나란한 방향(±X)
      const tgt = Math.abs(angDelta(s.heading, tA)) <= Math.abs(angDelta(s.heading, tB)) ? tA : tB;
      s.heading += clamp(angDelta(s.heading, tgt), -1, 1) * 2.0 * dt;
    }
  }
  if (touched && s.boundaryCooldown <= 0) { toast('🚧 여기까지! 울타리 안에서 놀아요', 1500); s.boundaryCooldown = 4; }
  if (s.boundaryCooldown > 0) s.boundaryCooldown -= dt;

  // 점프
  if (jumpQueued) {
    jumpQueued = false;
    if (s.grounded) { s.vy = JUMP_V; s.grounded = false; Sound.jump(); }
  }
  if (!s.grounded) {
    s.vy -= GRAV * dt;
    s.y += s.vy * dt;
    if (s.y <= CAR_Y) {
      s.y = CAR_Y; s.vy = 0; s.grounded = true;
      burst(s.x, CAR_Y + 0.15, s.z, 6, [[0.85, 0.88, 0.8], [1, 1, 1]]);
    }
  }

  // 차 표현
  s.roll += (s.steer * Math.min(1, sp / MAX_F) * 0.13 - s.roll) * (1 - Math.exp(-dt * 9));
  let pitchT = 0;
  if (!s.grounded) pitchT = -s.vy * 0.024;
  else if (fwd) pitchT = -0.03 * Math.min(1, sp / MAX_F + 0.2);
  else if (back && s.speed > 0.5) pitchT = 0.05;
  s.pitch += (pitchT - s.pitch) * (1 - Math.exp(-dt * 10));

  carRoot.position.set(s.x, s.y, s.z);
  carRoot.rotation.y = s.heading;
  tilt.rotation.z = s.roll;
  tilt.rotation.x = s.pitch;

  if (currentModel) {
    s.wheelSpin += (s.speed * dt) / currentModel.wheelR;
    for (const w of currentModel.wheels) {
      w.node.rotation.x = s.wheelSpin * (w.r / currentModel.wheelR);
      w.node.rotation.y = w.front ? s.steer * 0.42 : 0;
    }
  }

  updateStars(dt);
}

/* ---------- 별 ---------- */
function updateStars(dt) {
  const t = performance.now() / 1000;
  for (const st of stars) {
    const u = st.userData;
    if (u.collected) {
      if (u.pop > 0) {
        u.pop -= dt;
        const k = 1 - Math.max(0, u.pop) / 0.38;
        st.scale.setScalar(1 + k * 0.85);
        st.position.y = u.baseY + k * 1.8;
        u.mesh.rotation.y += dt * 16;
        if (u.pop <= 0) st.visible = false;
      }
      continue;
    }
    u.mesh.rotation.y += dt * 2.0 + 0.02;
    u.mesh.rotation.z = Math.sin(t * 1.6 + u.phase) * 0.18;
    st.position.y = u.baseY + Math.sin(t * 2.2 + u.phase) * 0.16;
    const dx = state.x - st.position.x, dz = state.z - st.position.z;
    if (dx * dx + dz * dz < 1.6 * 1.6) {
      u.collected = true;
      u.pop = 0.38;
      state.stars++;
      starsLeft--;
      el.starCount.textContent = String(state.stars);
      popChip(el.chipStars);
      Sound.star();
      burst(st.position.x, st.position.y, st.position.z, 14);
      if (starsLeft === 0) {
        toast('🌟 별을 다 모았어요! 짝짝짝 🎉', 2800);
        Sound.fanfare();
        burst(state.x, 1.6, state.z, 26, [[1, 0.85, 0.3], [1, 0.5, 0.6], [0.5, 0.85, 1], [0.7, 1, 0.6]]);
        celebrateTimer = 2.8;
      } else if (starsLeft === 4) {
        toast('⭐ 4개 남았어요! 거의 다 모았어요', 1500);
      }
    }
  }
  if (celebrateTimer > 0) {
    celebrateTimer -= dt;
    if (celebrateTimer <= 0) { resetStars(); toast('⭐ 별이 다시 반짝반짝!', 1400); }
  }
}

/* ---------- 도래 ---------- */
function updateDog(dt) {
  if (!dog.group) return;
  dog.angle += dog.speed * dt;
  const a = dog.angle;
  const x = Math.cos(a) * dog.radius, z = Math.sin(a) * dog.radius;
  const tx = -Math.sin(a), tz = Math.cos(a);
  const hop = Math.abs(Math.sin(a * 7)) * 0.05;
  dog.group.position.set(x, 0.05 + hop, z);
  dog.group.rotation.y = Math.atan2(tx, tz);
  dog.group.rotation.z = Math.sin(a * 7) * 0.05;
  const t = performance.now() / 1000;
  for (const l of dog.legs) {
    l.node.rotation.x = Math.sin(t * 8 + (l.front ? 0 : Math.PI) + (l.left ? 0 : Math.PI)) * 0.55;
  }
  if (dog.label) dog.label.position.set(x, 1.62 + hop, z);
  // 강아지를 향해 다가오면 인사
  const dd = Math.hypot(state.x - x, state.z - z);
  if (dd < 2.6 && !dog.greetCool) { dog.greetCool = 1; toast('🐶 도래: 멍멍!', 1100); }
  if (dog.greetCool > 0) { dog.greetCool -= dt; if (dog.greetCool < 0) dog.greetCool = 0; }
}

/* ---------- 구름 ---------- */
function updateClouds(dt) {
  for (const c of clouds) {
    const u = c.userData;
    u.angle += u.speed * 0.012 * dt;
    c.position.x = Math.cos(u.angle) * u.radius;
    c.position.z = Math.sin(u.angle) * u.radius;
    c.rotation.y = -u.angle + Math.PI / 2;
  }
}

/* ---------- 사이렌 깜빡임 ---------- */
function updateSiren() {
  if (!state.siren) return;
  const phase = Math.floor(performance.now() / 180) % 2;
  sirenRed.visible = sirenGlowR.visible = phase === 0;
  sirenBlue.visible = sirenGlowB.visible = phase === 1;
}

/* ---------- 카메라 ---------- */
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const _v = new THREE.Vector3();
function desiredCamera(outPos, outLook) {
  const c = CAM_MODES[state.camMode];
  const h = state.heading;
  const cosP = Math.cos(orbit.pitch * 0.85);
  const bx = -Math.sin(h), bz = -Math.cos(h);
  const az = orbit.yaw + c.side;
  const rx = bx * Math.cos(az) + bz * Math.sin(az);
  const rz = -bx * Math.sin(az) + bz * Math.cos(az);
  // 세로가 긴 폰 화면에서도 '위에서' 시점이 넓게 보이도록 높이를 화면 비율에 맞춰 키운다
  let dist = c.dist, height = c.height;
  if (c.topWidth) {
    const aspect = Math.max(0.35, camera.aspect || 1);
    const halfFov = (c.fov * Math.PI) / 360;
    height = clamp((c.topWidth / 2) / (Math.tan(halfFov) * aspect), c.height, 70);
    dist = height * 0.36;
  }
  outPos.set(
    state.x + rx * dist * cosP,
    Math.max(0.9, state.y + height + orbit.pitch * 8.5),
    state.z + rz * dist * cosP,
  );
  outLook.set(state.x + Math.sin(h) * c.look, state.y + c.lookY, state.z + Math.cos(h) * c.look);
  if (state.camMode === 1) outLook.set(state.x, 0.3, state.z);
}
function snapCamera() {
  desiredCamera(camPos, camLook);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.fov = CAM_MODES[state.camMode].fov;
  camera.updateProjectionMatrix();
}
function updateCamera(dt, now) {
  // 손을 뗀 지 오래되고 차가 달리면 시점을 차 뒤로 되돌림
  if (drag.id === null && Math.abs(state.speed) > 1.2 && now - drag.lastT > 1400) {
    const k = Math.exp(-dt * 1.6);
    orbit.yaw *= k;
    orbit.pitch *= k;
  }
  desiredCamera(_v, camLook2);
  const kp = 1 - Math.exp(-dt * 7.5);
  camPos.lerp(_v, kp);
  const kl = 1 - Math.exp(-dt * 10);
  camLook.lerp(camLook2, kl);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  const fovT = CAM_MODES[state.camMode].fov;
  if (Math.abs(camera.fov - fovT) > 0.01) {
    camera.fov += (fovT - camera.fov) * (1 - Math.exp(-dt * 6));
    camera.updateProjectionMatrix();
  }
}
const camLook2 = new THREE.Vector3();

/* ============================================================
 *  리사이즈 · 시작
 * ============================================================ */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 120));

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  updateCar(dt);
  updateCamera(dt, now);
  updateDog(dt);
  updateClouds(dt);
  updateParticles(dt);
  updateSiren();
  renderer.render(scene, camera);
}

async function main() {
  try {
    await loadAllModels();
    prepareSources();
    buildGround();
    buildRoad();
    buildFence();
    buildClouds();
    buildPark();
    buildTown();
    buildStars();
    buildParticles();
    setVehicle(0, false);
    snapCamera();
    renderer.setAnimationLoop(frame);
    // 첫 프레임 렌더 후 로딩 화면을 걷는다
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    el.loading.classList.add('hide');
    setTimeout(() => { el.loading.style.display = 'none'; }, 600);
    setTimeout(() => toast('⭐ 별을 모으며 마을을 달려요!', 2800), 500);
    window.__garage3d.ready = true;
  } catch (e) {
    console.error('[garage-3d] 시작 실패', e);
    el.loadErr.style.display = 'block';
    el.loadErr.textContent = '앗, 장난감 마을을 준비하지 못했어요.\n' + (e && e.message ? e.message : e);
  }
}

window.__garage3d = {
  ready: false,
  state, orbit, held, stars, obstacles, sound: Sound,
  get vehicle() { return currentModel; },
  get starsLeft() { return starsLeft; },
  setVehicle, cycleCam, toggleSiren, toggleSound, requestJump, toast,
  camera, scene, renderer,
  modelFiles: GLB_FILES.slice(),
};

main();
