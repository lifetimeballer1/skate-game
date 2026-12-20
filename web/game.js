// Rogersville Skate World: third-person 3D test build.
//
// The town is the real Rogersville footprint (town.json, exported from OpenStreetMap).
// The player kit is the Blender kit ported from src/rogersville_world: the same numbers,
// kept in the Blender local frame (+X forward, Y left, Z up) and mapped once on the way
// in, so the models here match the ones the world build makes.
//
// Camera: third person, behind and above the player, drag to look round, wheel to zoom.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readGamepadInput } from './gamepad_input.mjs';

const hudVeh = document.getElementById('hud-veh');
const hudSpeed = document.getElementById('hud-speed');
const hint = document.getElementById('hint');
const canvas = document.getElementById('c');
const IS_XBOX_WEBVIEW = new URLSearchParams(window.location.search).get('platform') === 'xbox';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Terrain height: the same bilinear DEM sampler the Blender world grades with
// (terrain_math.ElevationSampler reads these keys), carried in town.json by the exporter.
let groundHeight = () => 0;
let drapeOrigin = null;

function sampleElevation(grid, x, y) {
  const step = grid.step_m;
  let fx = (x - grid.grid_min_m) / step;
  let fy = (y - grid.grid_min_m) / step;
  fx = Math.max(0, Math.min(grid.cols - 1.000001, fx));
  fy = Math.max(0, Math.min(grid.rows - 1.000001, fy));
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const row0 = grid.heights_m[iy];
  const row1 = grid.heights_m[iy + 1];
  const h00 = row0[ix], h10 = row0[ix + 1];
  const h01 = row1[ix], h11 = row1[ix + 1];
  return (h00 * (1 - tx) + h10 * tx) * (1 - ty) + (h01 * (1 - tx) + h11 * tx) * ty;
}

// ---------------------------------------------------------------- vehicles --

// maxV m/s, accel/brake m/s^2, turn rad/s, cam chase distance in metres, fov degrees.
const VEH = {
  skate: { name: 'Skateboard', maxV: 8,  accel: 3.2, brake: 7.0,  drag: 0.55, turn: 2.7,
           len: 0.88, w: 0.26, cam: 4.2, fov: 68 },
  bike:  { name: 'Bicycle',    maxV: 11, accel: 2.6, brake: 8.0,  drag: 0.35, turn: 1.9,
           len: 1.72, w: 0.70, cam: 5.1, fov: 64 },
  car:   { name: 'Sedan',      maxV: 22, accel: 5.2, brake: 13.0, drag: 0.16, turn: 1.5,
           len: 4.90, w: 1.85, cam: 9.2, fov: 58 },
};

// Road width in metres by OSM highway class, as in the Blender road cross-sections.
const ROAD_W = {
  motorway: 14, trunk: 12, primary: 11, secondary: 9, tertiary: 7.5, residential: 6.5,
  living_street: 5, service: 4, unclassified: 6, track: 3.5, path: 2.5, footway: 2,
};

// Sun-bleached palette, taken from the trim atlas the Blender build paints with
// (src/rogersville_world/trim_atlas.py): pale asphalt, brick, siding, shingle.
const MAT = {
  body: '#8d979e', glass: '#283a48', tire: '#161a1c', dark: '#23272a', chrome: '#c7ccd1',
  deck: '#c2452a', grip: '#26262a', hub: '#7d858b', truck: '#8d9499',
  frame: '#1f6f73', seat: '#3a2f28',
  hoodie: '#2f5d8a', jeans: '#3b4a5a', skin: '#c99a72', shoe: '#e8e4da', cap: '#c4473a',
  asphalt: '#707276', asphaltWide: '#6a6c70', dash: '#c9aa56', dashFaded: '#b6a368',
  sidewalk: '#b6b4ae', kerb: '#a09e98',
  water: '#3f6d84', roof: '#444244', roofMetal: '#707c84',
};
// Brick red, brick tan, white siding, grey siding, concrete wall, wood deck.
const WALLS = ['#984436', '#c2a884', '#e4e2dc', '#949ca4', '#a8a6a0', '#8e6642'];
const WINDOW_GLASS = '#40607c';
const WINDOW_FRAME = '#f2f2f0';

// ------------------------------------------------------ renderer and scene --

// Conservative first-pass quality profile for the original Xbox One.
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_XBOX_WEBVIEW,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(IS_XBOX_WEBVIEW ? 1 : 2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = IS_XBOX_WEBVIEW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfd6d2, 260, 1500);

const camera = new THREE.PerspectiveCamera(VEH.skate.fov, 1, 0.1, 6000);

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#5b86ac');
  grad.addColorStop(0.42, '#a7c2d5');
  grad.addColorStop(0.60, '#dde5e3');
  grad.addColorStop(0.74, '#e2e4d2');
  grad.addColorStop(1.00, '#c3c8ac');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(2600, 24, 16),
  new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, depthWrite: false, fog: false })
);
scene.add(sky);

scene.add(new THREE.HemisphereLight(0xd6e6f4, 0x6b7050, 0.5));

const sun = new THREE.DirectionalLight(0xfff2dc, 3.1);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_XBOX_WEBVIEW ? 1024 : 2048, IS_XBOX_WEBVIEW ? 1024 : 2048);
sun.shadow.camera.left = -48;
sun.shadow.camera.right = 48;
sun.shadow.camera.top = 48;
sun.shadow.camera.bottom = -48;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 240;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.035;
scene.add(sun);
scene.add(sun.target);
// A high sun from the south-west, the way the world build lights it.
const SUN_OFFSET = new THREE.Vector3(-70, 118, 55);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ------------------------------------------------- the Blender-frame kit ----

// Blender local frame: +X forward, Y left, Z up. Three: X forward, Y up, Z right.
const to3 = (x, y, z) => [x, z, -y];

function unit(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1e-9;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

// Triangles grouped by colour, so one vehicle is a handful of meshes.
class Kit {
  constructor() { this.parts = new Map(); }
  add(colour, x, y, z) {
    let a = this.parts.get(colour);
    if (!a) { a = []; this.parts.set(colour, a); }
    a.push(x, y, z);
  }
  tri(colour, p0, p1, p2) {
    this.add(colour, p0[0], p0[1], p0[2]);
    this.add(colour, p1[0], p1[1], p1[2]);
    this.add(colour, p2[0], p2[1], p2[2]);
  }
  quad(colour, p0, p1, p2, p3) {
    this.tri(colour, p0, p1, p2);
    this.tri(colour, p0, p2, p3);
  }
  build(roughness) {
    const group = new THREE.Group();
    for (const [colour, arr] of this.parts) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colour),
        roughness: roughness === undefined ? 0.72 : roughness,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

// Extruded XZ side profile across Y with per-point half-widths, as vehicles.py.
function extrude(kit, colour, profile, widths) {
  const n = profile.length;
  const ring = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      ring.push(to3(profile[i][0], side * widths[i], profile[i][1]));
    }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    kit.quad(colour, ring[i], ring[n + i], ring[n + j], ring[j]);
  }
  for (const end of [0, 1]) {
    let cx = 0, cz = 0;
    for (let k = 0; k < n; k++) { cx += profile[k][0]; cz += profile[k][1]; }
    cx /= n; cz /= n;
    const off = end * n;
    const sy = end === 0 ? -widths[0] : widths[0];
    const centre = to3(cx, sy, cz);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (end === 0) kit.tri(colour, centre, ring[j], ring[i]);
      else kit.tri(colour, centre, ring[n + i], ring[n + j]);
    }
  }
}

// Cylinder wheel (axis Y), tire tread, dark annulus and chrome hub disc, as vehicles.py.
function wheelAt(kit, colourTire, colourHub, cx, cy, cz, radius, width) {
  const seg = 14;
  const ring = [[], []];
  for (let s = 0; s < 2; s++) {
    const side = s === 0 ? -1 : 1;
    for (let k = 0; k < seg; k++) {
      const a = 2 * Math.PI * k / seg;
      ring[s].push(to3(cx + radius * Math.cos(a), cy + side * width / 2, cz + radius * Math.sin(a)));
    }
  }
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    kit.quad(colourTire, ring[0][k], ring[1][k], ring[1][j], ring[0][j]);
  }
  for (let s = 0; s < 2; s++) {
    const sy = s === 0 ? cy - width / 2 : cy + width / 2;
    const inner = [];
    for (let k = 0; k < seg; k++) {
      const a = 2 * Math.PI * k / seg;
      inner.push(to3(cx + 0.52 * radius * Math.cos(a), sy, cz + 0.52 * radius * Math.sin(a)));
    }
    const hub = to3(cx, sy, cz);
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg;
      if (s === 0) {
        kit.quad(colourTire, ring[0][k], ring[0][j], inner[j], inner[k]);
        kit.tri(colourHub, hub, inner[j], inner[k]);
      } else {
        kit.quad(colourTire, ring[1][k], inner[k], inner[j], ring[1][j]);
        kit.tri(colourHub, hub, inner[k], inner[j]);
      }
    }
  }
}

// Round capped tube, as player_transport.py: frame tubes, limbs, axles.
function tube(kit, colour, p0, p1, radius, sides) {
  const n = sides || 8;
  const d = unit([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
  const ref = Math.abs(d[2]) < 0.95 ? [0, 0, 1] : [0, 1, 0];
  const u = unit(cross(d, ref));
  const v = cross(d, u);
  const rings = [];
  for (const end of [p0, p1]) {
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = 2 * Math.PI * k / n;
      const c = radius * Math.cos(a);
      const s = radius * Math.sin(a);
      pts.push(to3(end[0] + c * u[0] + s * v[0],
                   end[1] + c * u[1] + s * v[1],
                   end[2] + c * u[2] + s * v[2]));
    }
    rings.push(pts);
  }
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    kit.quad(colour, rings[0][k], rings[0][j], rings[1][j], rings[1][k]);
  }
  const c0 = to3(p0[0], p0[1], p0[2]);
  const c1 = to3(p1[0], p1[1], p1[2]);
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    kit.tri(colour, c0, rings[0][j], rings[0][k]);
    kit.tri(colour, c1, rings[1][k], rings[1][j]);
  }
}

// Low-poly latitude/longitude ball: heads, hands, knees, cap crowns.
function ball(kit, colour, c, radius, seg, rings) {
  const cols = seg || 8;
  const rows = [];
  for (let i = 1; i < (rings || 5); i++) {
    const th = Math.PI * i / (rings || 5);
    const rr = radius * Math.sin(th);
    const zz = c[2] + radius * Math.cos(th);
    const row = [];
    for (let k = 0; k < cols; k++) {
      const ph = 2 * Math.PI * k / cols;
      row.push(to3(c[0] + rr * Math.cos(ph), c[1] + rr * Math.sin(ph), zz));
    }
    rows.push(row);
  }
  const top = to3(c[0], c[1], c[2] + radius);
  const bot = to3(c[0], c[1], c[2] - radius);
  for (let k = 0; k < cols; k++) {
    const j = (k + 1) % cols;
    kit.tri(colour, top, rows[0][k], rows[0][j]);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < cols; k++) {
      const j = (k + 1) % cols;
      kit.quad(colour, rows[i][k], rows[i + 1][k], rows[i + 1][j], rows[i][j]);
    }
  }
  const last = rows[rows.length - 1];
  for (let k = 0; k < cols; k++) {
    const j = (k + 1) % cols;
    kit.tri(colour, bot, last[j], last[k]);
  }
}

// Axis-aligned box: centre and full sizes, as skate_kit._add_box.
function box(kit, colour, cx, cy, cz, sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const P = (x, y, z) => to3(cx + x * hx, cy + y * hy, cz + z * hz);
  const p = [];
  for (const z of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const x of [-1, 1]) p.push(P(x, y, z));
    }
  }
  // p order: z=-1: (-,-) (+,-) (-,+) (+,+) then z=+1 the same.
  kit.quad(colour, p[0], p[1], p[3], p[2]);
  kit.quad(colour, p[4], p[5], p[7], p[6]);
  kit.quad(colour, p[0], p[1], p[5], p[4]);
  kit.quad(colour, p[2], p[3], p[7], p[6]);
  kit.quad(colour, p[0], p[2], p[6], p[4]);
  kit.quad(colour, p[1], p[3], p[7], p[5]);
}

// ------------------------------------------------------- the player kit -----

function skateboardKit(kit) {
  // 0.88 m street deck with kicked nose and tail, from player_transport.py.
  const profile = [[-0.44, 0.12], [-0.36, 0.075], [0.36, 0.075], [0.44, 0.12],
                   [0.36, 0.105], [-0.36, 0.105]];
  const widths = [0.05, 0.09, 0.10, 0.05, 0.10, 0.10];
  extrude(kit, MAT.deck, profile, widths);
  box(kit, MAT.grip, 0.0, 0.0, 0.105, 0.72, 0.19, 0.002);
  for (const sx of [-0.25, 0.25]) {
    box(kit, MAT.truck, sx, 0.0, 0.058, 0.10, 0.20, 0.017);
    box(kit, MAT.truck, sx, 0.0, 0.030, 0.05, 0.18, 0.028);
    tube(kit, MAT.chrome, [sx, -0.12, 0.027], [sx, 0.12, 0.027], 0.007);
  }
}

function bicycleKit(kit) {
  // 1.72 m cruiser, 26 in wheels, diamond frame with riser bars.
  const radius = 0.34;
  const rear = [-0.52, 0.0, radius];
  const front = [0.52, 0.0, radius];
  const bb = [-0.02, 0.0, 0.30];
  const seatTop = [-0.20, 0.0, 0.92];
  const headLow = [0.42, 0.0, 0.90];
  const headTop = [0.40, 0.0, 1.02];

  tube(kit, MAT.frame, bb, seatTop, 0.017);
  tube(kit, MAT.frame, seatTop, headTop, 0.017);
  tube(kit, MAT.frame, bb, headLow, 0.019);
  tube(kit, MAT.frame, headTop, headLow, 0.024);
  for (const sy of [-0.04, 0.04]) {
    tube(kit, MAT.frame, [bb[0], sy, bb[2]], [rear[0], sy, rear[2]], 0.016);
    tube(kit, MAT.frame, [seatTop[0], sy, 0.88], [rear[0], sy, rear[2]], 0.014);
    tube(kit, MAT.frame, [headLow[0], sy, headLow[2]], [front[0], sy, front[2]], 0.016);
  }
  tube(kit, MAT.chrome, [rear[0], -0.04, rear[2]], [rear[0], 0.04, rear[2]], 0.012);
  tube(kit, MAT.chrome, [front[0], -0.04, front[2]], [front[0], 0.04, front[2]], 0.012);

  tube(kit, MAT.chrome, headTop, [0.42, 0.0, 1.12], 0.018);
  tube(kit, MAT.chrome, [0.42, -0.30, 1.12], [0.42, 0.30, 1.12], 0.014);
  for (const sy of [-1, 1]) {
    tube(kit, MAT.dark, [0.42, sy * 0.22, 1.12], [0.42, sy * 0.31, 1.12], 0.022);
  }
  box(kit, MAT.seat, seatTop[0], 0.0, seatTop[2], 0.26, 0.11, 0.05);

  tube(kit, MAT.chrome, [bb[0], -0.10, bb[2]], [bb[0], 0.10, bb[2]], 0.014);
  tube(kit, MAT.dark, [bb[0], 0.10, bb[2]], [0.15, 0.12, bb[2]], 0.012);
  tube(kit, MAT.dark, [bb[0], -0.10, bb[2]], [-0.19, -0.12, bb[2]], 0.012);
  box(kit, MAT.dark, 0.15, 0.12, 0.29, 0.10, 0.12, 0.02);
  box(kit, MAT.dark, -0.19, -0.12, 0.29, 0.10, 0.12, 0.02);
}

// Joint positions per pose, straight from player_transport._RIDER_POSES.
const RIDER_POSES = {
  skate: {
    hip: [0.0, 0.0, 0.98], chest: [0.0, 0.0, 1.40], head: [0.0, 0.0, 1.56],
    shoulder: { 1: [0.0, 0.20, 1.36], '-1': [0.0, -0.20, 1.36] },
    elbow: { 1: [0.08, 0.32, 1.16], '-1': [0.08, -0.32, 1.16] },
    hand: { 1: [0.14, 0.36, 1.00], '-1': [0.14, -0.36, 1.00] },
    hipSide: { 1: [0.0, 0.10, 0.98], '-1': [0.0, -0.10, 0.98] },
    knee: { 1: [0.08, 0.11, 0.58], '-1': [0.08, -0.11, 0.58] },
    ankle: { 1: [0.02, 0.11, 0.20], '-1': [0.02, -0.11, 0.20] },
    footZ: 0.13,
  },
  bike: {
    hip: [-0.16, 0.0, 1.02], chest: [0.08, 0.0, 1.34], head: [0.16, 0.0, 1.50],
    shoulder: { 1: [0.06, 0.20, 1.30], '-1': [0.06, -0.20, 1.30] },
    elbow: { 1: [0.26, 0.22, 1.16], '-1': [0.26, -0.22, 1.16] },
    hand: { 1: [0.40, 0.26, 1.10], '-1': [0.40, -0.26, 1.10] },
    hipSide: { 1: [-0.16, 0.10, 1.02], '-1': [-0.16, -0.10, 1.02] },
    knee: { 1: [0.10, 0.12, 0.72], '-1': [0.00, -0.12, 0.72] },
    ankle: { 1: [0.15, 0.12, 0.40], '-1': [-0.19, -0.12, 0.40] },
    footZ: 0.33,
  },
};

function riderKit(pose, kit) {
  const p = RIDER_POSES[pose];
  const hip = p.hip, chest = p.chest, head = p.head;

  tube(kit, MAT.jeans, p.hipSide[1], p.hipSide['-1'], 0.12);
  tube(kit, MAT.hoodie, hip, chest, 0.16);
  tube(kit, MAT.hoodie, p.shoulder[1], p.shoulder['-1'], 0.07);
  tube(kit, MAT.skin, chest, [head[0], head[1], head[2] - 0.12], 0.05);
  ball(kit, MAT.skin, head, 0.11);
  ball(kit, MAT.cap, [head[0] - 0.02, head[1], head[2] + 0.035], 0.118);
  box(kit, MAT.cap, head[0] + 0.07, head[1], head[2] + 0.05, 0.09, 0.16, 0.015);

  for (const side of [1, -1]) {
    const key = String(side);
    const sh = p.shoulder[key], el = p.elbow[key], hd = p.hand[key];
    tube(kit, MAT.hoodie, sh, el, 0.055);
    tube(kit, MAT.hoodie, el, hd, 0.05);
    ball(kit, MAT.skin, hd, 0.055, 6, 4);

    const hs = p.hipSide[key], kn = p.knee[key], an = p.ankle[key];
    tube(kit, MAT.jeans, hs, kn, 0.085);
    tube(kit, MAT.jeans, kn, an, 0.07);
    ball(kit, MAT.jeans, kn, 0.075);
    tube(kit, MAT.shoe, [an[0] - 0.06, an[1], p.footZ], [an[0] + 0.12, an[1], p.footZ], 0.045);
  }
}

function sedanKit(kit) {
  // Camry-class sedan, 4.9 x 1.85 x 1.44 m, from vehicles.build_sedan.
  const lower = [[2.45, 0.22], [2.47, 0.52], [2.30, 0.68], [1.30, 0.78],
                 [-1.60, 0.76], [-2.30, 0.68], [-2.47, 0.52], [-2.45, 0.22],
                 [-2.30, 0.18], [-1.86, 0.18], [-1.74, 0.46], [-1.50, 0.58],
                 [-1.26, 0.46], [-1.14, 0.18], [1.14, 0.18], [1.26, 0.46],
                 [1.50, 0.58], [1.74, 0.46], [1.86, 0.18], [2.30, 0.18]];
  const widths = [0.84, 0.92, 0.90, 0.88, 0.88, 0.90, 0.92, 0.84, 0.80, 0.80,
                  0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80, 0.80];
  extrude(kit, MAT.body, lower, widths);

  const cabin = [[1.35, 0.78], [0.95, 1.22], [0.45, 1.42], [-0.45, 1.38],
                 [-0.88, 1.12], [-1.15, 0.76]];
  extrude(kit, MAT.glass, cabin, [0.80, 0.70, 0.66, 0.66, 0.70, 0.80]);

  for (const px of [-0.45, 0.45]) {
    for (const sy of [-1, 1]) {
      box(kit, MAT.body, px, sy * 0.70, 1.02, 0.09, 0.07, 0.38);
    }
  }
  box(kit, MAT.body, 0.0, 0.0, 1.40, 1.05, 1.30, 0.07);
  for (const sy of [-1, 1]) {
    box(kit, MAT.body, 0.98, sy * 0.84, 1.08, 0.08, 0.12, 0.12);
  }

  const hl = 2.45, width = 1.85;
  box(kit, MAT.dark, hl - 0.02, 0.0, 0.34, 0.16, width * 0.92, 0.20);
  box(kit, MAT.dark, -hl + 0.02, 0.0, 0.34, 0.16, width * 0.92, 0.20);
  box(kit, MAT.dark, hl + 0.03, 0.0, 0.58, 0.06, width * 0.45, 0.20);
  for (const sy of [-1, 1]) {
    box(kit, MAT.chrome, hl + 0.02, sy * width * 0.30, 0.60, 0.06, width * 0.24, 0.15);
    box(kit, MAT.dark, -hl - 0.02, sy * width * 0.30, 0.62, 0.06, width * 0.24, 0.14);
  }
}

// --------------------------------------------------------------- the rigs ---

// One spinning wheel: its own group so it turns about the axle (three +Z).
function spinningWheel(radius, width, tire, hub, spokes) {
  const kit = new Kit();
  wheelAt(kit, tire, hub, 0, 0, 0, radius, width);
  if (spokes) {
    for (const sy of [-width * 0.45, width * 0.45]) {
      for (let k = 0; k < 12; k++) {
        const a = 2 * Math.PI * k / 12;
        tube(kit, hub, [0, sy, 0],
             [radius * 0.88 * Math.cos(a), sy, radius * 0.88 * Math.sin(a)], 0.004, 4);
      }
    }
  }
  return { group: kit.build(0.62), radius };
}

function makeRig(type) {
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);
  const wheels = [];

  const addWheel = (x, y, z, radius, width, tire, hub, spokes) => {
    const w = spinningWheel(radius, width, tire, hub, spokes);
    w.group.position.set(...to3(x, y, z));
    lean.add(w.group);
    wheels.push(w);
  };

  if (type === 'skate') {
    const kit = new Kit();
    skateboardKit(kit);
    lean.add(kit.build(0.55));
    const rider = new Kit();
    riderKit('skate', rider);
    lean.add(rider.build(0.9));
    for (const sx of [-0.25, 0.25]) {
      for (const sy of [-0.11, 0.11]) {
        addWheel(sx, sy, 0.027, 0.027, 0.032, MAT.tire, MAT.hub, false);
      }
    }
  } else if (type === 'bike') {
    const kit = new Kit();
    bicycleKit(kit);
    lean.add(kit.build(0.6));
    const rider = new Kit();
    riderKit('bike', rider);
    lean.add(rider.build(0.9));
    addWheel(-0.52, 0, 0.34, 0.34, 0.05, MAT.tire, MAT.chrome, true);
    addWheel(0.52, 0, 0.34, 0.34, 0.05, MAT.tire, MAT.chrome, true);
  } else {
    const kit = new Kit();
    sedanKit(kit);
    lean.add(kit.build(0.45));
    for (const sx of [1.50, -1.50]) {
      for (const sy of [-0.80, 0.80]) {
        addWheel(sx, sy, 0.33, 0.33, 0.24, MAT.tire, MAT.chrome, false);
      }
    }
  }

  root.visible = false;
  scene.add(root);
  return { root, lean, wheels };
}

const rigs = {
  skate: makeRig('skate'),
  bike: makeRig('bike'),
  car: makeRig('car'),
};

// ------------------------------------------- the Kenney cars (CC0, GLB) ------

// The repo's own car models, used where the Street View record puts them: the yards on
// Turner Lindsey Rd (build_stage_imported_assets) and the US-72 downtown lots. Positions,
// headings and body colours are the Blender stage's numbers, so the fleet lands in the
// same spots in both builds. Kenney models face local -Y, which is +Z once exported.

const CAR_COLORS = [
  [0.82, 0.82, 0.80], [0.30, 0.31, 0.33], [0.05, 0.05, 0.06],
  [0.16, 0.03, 0.025], [0.02, 0.03, 0.07], [0.58, 0.59, 0.61],
];
const CAR_FILES = {
  sedan: 'sedan.glb', truck: 'truck.glb', suv: 'suv.glb',
  luxury: 'suv-luxury.glb', van: 'van.glb', hatch: 'hatchback-sports.glb',
};
const CAR_LEN = { sedan: 4.9, truck: 5.9, suv: 5.2, luxury: 5.2, van: 5.4, hatch: 4.5 };
const CAR_KINDS = ['sedan', 'truck', 'suv'];

function svCars() {
  const cars = [];
  const add = (model, x, y, heading, rgb) => cars.push({ model, x, y, heading, rgb });

  // Turner Lindsey Rd yards, from the Street View panos.
  add('truck', 26.0, -578.0, 180, [0.03, 0.03, 0.035]);              // N1 black truck
  const a779 = -93.8 * Math.PI / 180;
  add('sedan',
      779.1 + (-3.0) * Math.cos(a779) - (-(26.3 / 2 + 2.6)) * Math.sin(a779),
      -884.1 + (-3.0) * Math.sin(a779) + (-(26.3 / 2 + 2.6)) * Math.cos(a779),
      -93.8, [0.32, 0.34, 0.37]);                                     // 779 carport sedan
  add('truck', 120.0, -698.0, Math.atan2(-1, 0.15) * 180 / Math.PI, [0.82, 0.83, 0.82]);
  add('suv', 167.0, -752.0, Math.atan2(0.85, -0.3) * 180 / Math.PI, [0.84, 0.84, 0.82]);
  add('suv', 22.0, -668.0, Math.atan2(0.15, 1.0) * 180 / Math.PI, [0.85, 0.85, 0.83]);
  add('truck', 2.0, -652.0, Math.atan2(1.0, 0.2) * 180 / Math.PI, [0.26, 0.035, 0.03]);
  add('truck', 547.0, -826.0, Math.atan2(0.1, -1.0) * 180 / Math.PI, [0.05, 0.05, 0.055]);
  add('luxury', -18.0, -556.0, Math.atan2(0.2, -1.0) * 180 / Math.PI, [0.12, 0.12, 0.13]);

  // US-72 downtown lots: stall rows, market, motels, pumps and tenants.
  for (let i = 0; i < 11; i++) {
    add(CAR_KINDS[i % 3], 2068.7 + 5.4 * i, -2556.0, 180, CAR_COLORS[i % 6]);
  }
  for (let i = 0; i < 6; i++) {
    add(CAR_KINDS[(i + 1) % 3], 2071.4 + 5.4 * i, -2544.0, 0, CAR_COLORS[(i + 3) % 6]);
  }
  for (let i = 0; i < 9; i++) {
    add(CAR_KINDS[i % 3], 2094.7 + 5.4 * i, -2666.0, 0, CAR_COLORS[(i + 2) % 6]);
  }
  add('sedan', 2055.0, -2620.0, 0, [0.16, 0.03, 0.025]);
  add('truck', 2070.0, -2620.0, 180, [0.82, 0.82, 0.80]);
  add('sedan', 1892.0, -2548.0, 90, [0.62, 0.63, 0.65]);
  add('truck', 1892.0, -2572.0, 90, [0.10, 0.10, 0.12]);
  add('suv', 1892.0, -2596.0, 90, [0.82, 0.82, 0.80]);
  add('sedan', 2252.0, -2682.0, 90, [0.35, 0.36, 0.38]);
  add('truck', 2268.0, -2682.0, 270, [0.82, 0.82, 0.80]);
  add('sedan', 2468.0, -2702.0, 180, [0.02, 0.03, 0.07]);
  add('truck', 1992.0, -2592.0, 0, [0.10, 0.10, 0.12]);
  add('sedan', 2005.0, -2592.0, 0, [0.58, 0.59, 0.61]);
  add('sedan', 2200.0, -2676.0, 0, [0.58, 0.59, 0.61]);
  return cars;
}

const carTemplates = new Map();

// Scale a car to its real length and stand it on the ground, centred on its origin.
function fitCar(holder, targetLen) {
  const box = new THREE.Box3().setFromObject(holder);
  const size = box.getSize(new THREE.Vector3());
  const s = targetLen / Math.max(size.x, size.z, 0.001);
  holder.scale.multiplyScalar(s);
  const fitted = new THREE.Box3().setFromObject(holder);
  const mid = fitted.getCenter(new THREE.Vector3());
  holder.position.set(-mid.x, -fitted.min.y, -mid.z);
}

function loadCars() {
  const loader = new GLTFLoader();
  const jobs = Object.keys(CAR_FILES).map(name => new Promise(resolve => {
    loader.load('assets/imported/' + CAR_FILES[name], gltf => {
      const holder = new THREE.Group();
      holder.add(gltf.scene);
      fitCar(holder, CAR_LEN[name]);
      carTemplates.set(name, holder);
      resolve();
    }, undefined, () => resolve());
  }));
  return Promise.all(jobs);
}

// Clone a template, tint its body by the recorded colour and park it on a stall pad.
function placeCars() {
  const group = new THREE.Group();
  const pads = new Paint();
  for (const car of svCars()) {
    const template = carTemplates.get(car.model) || carTemplates.get('sedan');
    if (!template) continue;
    const copy = template.clone(true);
    copy.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false;
      o.receiveShadow = true;
      const src = Array.isArray(o.material) ? o.material : [o.material];
      const mats = src.map(m => {
        const c = m.clone();
        if (c.color) c.color.setRGB(car.rgb[0], car.rgb[1], car.rgb[2]);
        return c;
      });
      o.material = Array.isArray(o.material) ? mats : mats[0];
    });
    copy.position.set(car.x, groundHeight(car.x, car.y) + 0.012, -car.y);
    copy.rotation.y = Math.PI - car.heading * Math.PI / 180;
    group.add(copy);
    lbox(pads, COL.asphalt, car.x, car.y,
         car.heading * Math.PI / 180, 0, 0, 0.004, 5.4, 2.7, 0.004);
  }
  scene.add(pads.mesh(paintMat));
  scene.add(group);
  return group;
}

// The player's car is the same sedan model as the parked fleet.
function installPlayerCar() {
  const template = carTemplates.get('sedan');
  if (!template) return;
  const rig = rigs.car;
  while (rig.lean.children.length) rig.lean.remove(rig.lean.children[0]);
  const copy = template.clone(true);
  copy.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  // The model faces +Z; the rig drives along its own +X.
  copy.rotation.y = Math.PI / 2;
  rig.lean.add(copy);
  rig.wheels.length = 0;
}

// ------------------------------------------------------------- the town -----

const player = { x: 0, y: 0, z: 0, h: 0, v: 0, type: 'skate' };
const input = { left: false, right: false, gas: false, brake: false };
const town = { roads: [], water: [], buildings: [], buildingBB: [], spawn: null };

// Merged geometry with per-vertex colour and UV: roads, water, buildings, props.
const UV0 = [0, 0];

class Paint {
  constructor() { this.pos = []; this.col = []; this.uv = []; }
  tri(a, b, c, colour, ua, ub, uc) {
    // Everything drapes onto the DEM: a building sets one height for all its faces.
    const ya = a[1] + (drapeOrigin !== null ? drapeOrigin : groundHeight(a[0], -a[2]));
    const yb = b[1] + (drapeOrigin !== null ? drapeOrigin : groundHeight(b[0], -b[2]));
    const yc = c[1] + (drapeOrigin !== null ? drapeOrigin : groundHeight(c[0], -c[2]));
    this.pos.push(a[0], ya, a[2], b[0], yb, b[2], c[0], yc, c[2]);
    const u0 = ua || UV0, u1 = ub || UV0, u2 = uc || UV0;
    this.col.push(colour.r, colour.g, colour.b, colour.r, colour.g, colour.b,
                  colour.r, colour.g, colour.b);
    this.uv.push(u0[0], u0[1], u1[0], u1[1], u2[0], u2[1]);
  }
  quad(a, b, c, d, colour, ua, ub, uc, ud) {
    this.tri(a, b, c, colour, ua, ub, uc);
    this.tri(a, c, d, colour, ua, uc, ud);
  }
  mesh(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// Map metres (x east, y north) to three: X east, Z south, Y up.
const P = (x, y, h) => [x, h, -y];

const paintMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide,
});
const roadMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.74, metalness: 0.02, side: THREE.DoubleSide,
});
const waterMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.14, metalness: 0.4, side: THREE.DoubleSide,
});

function ribbon(paint, pts, width, colour, height) {
  const half = width / 2;
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1e-6;
    dx /= l; dy /= l;
    const nx = -dy, ny = dx;
    left.push([pts[i][0] + nx * half, pts[i][1] + ny * half]);
    right.push([pts[i][0] - nx * half, pts[i][1] - ny * half]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    paint.quad(P(left[i][0], left[i][1], height), P(right[i][0], right[i][1], height),
               P(right[i + 1][0], right[i + 1][1], height), P(left[i + 1][0], left[i + 1][1], height),
               colour);
  }
}

// A ribbon offset sideways from a centreline: kerbs, sidewalks, shoulders.
function offsetRibbon(paint, pts, width, offset, colour, height) {
  const half = width / 2;
  const left = [], right = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1e-6;
    dx /= l; dy /= l;
    const nx = -dy, ny = dx;
    left.push([pts[i][0] + nx * (offset + half), pts[i][1] + ny * (offset + half)]);
    right.push([pts[i][0] + nx * (offset - half), pts[i][1] + ny * (offset - half)]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    paint.quad(P(left[i][0], left[i][1], height), P(right[i][0], right[i][1], height),
               P(right[i + 1][0], right[i + 1][1], height), P(left[i + 1][0], left[i + 1][1], height),
               colour);
  }
}

function pointAt(pts, cum, d) {
  let i = 1;
  while (i < cum.length && cum[i] < d) i++;
  if (i >= pts.length) return pts[pts.length - 1];
  const span = cum[i] - cum[i - 1];
  const t = span > 1e-6 ? (d - cum[i - 1]) / span : 0;
  const a = pts[i - 1], b = pts[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

// Lane dashes along the centreline of the wide roads, every 6 m.
function centreDashes(paint, pts, colour, height) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  if (total < 8) return;
  const STEP = 6, DASH = 2.8, HALF = 0.09;
  for (let d = 2.5; d + DASH < total; d += STEP) {
    const a = pointAt(pts, cum, d);
    const b = pointAt(pts, cum, d + DASH);
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1e-6;
    dx /= l; dy /= l;
    const nx = -dy * HALF, ny = dx * HALF;
    paint.quad(P(a[0] + nx, a[1] + ny, height), P(a[0] - nx, a[1] - ny, height),
               P(b[0] - nx, b[1] - ny, height), P(b[0] + nx, b[1] + ny, height), colour);
  }
}

function grassTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#607a3e';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const t = Math.random();
    g.fillStyle = t < 0.4 ? '#546e34' : (t < 0.75 ? '#677f3c' : '#788444');
    g.fillRect(Math.random() * size, Math.random() * size, 1.7, 1.7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ------------------------------------------------- world detail -------------

// Colours for the detail the world build gets from its trim atlas, the CC0 trees and the
// skate kit: the same family, flat, so they read at skate speed.
const COL = {
  trunk: new THREE.Color('#5b4632'), bark: new THREE.Color('#6d5b48'),
  cypress: new THREE.Color('#2f4a34'), oak: new THREE.Color('#4a6234'),
  oakLight: new THREE.Color('#556f3c'),
  steel: new THREE.Color('#8d9499'), dark: new THREE.Color('#4a4d52'),
  wood: new THREE.Color('#8a6b4a'), lamp: new THREE.Color('#f3e2b0'),
  concrete: new THREE.Color('#b9b4a8'),
  glass: new THREE.Color(WINDOW_GLASS), frame: new THREE.Color(WINDOW_FRAME),
  lit: new THREE.Color('#e8c98c'), cornice: new THREE.Color('#c8c6c0'),
  roof: new THREE.Color(MAT.roof), roofMetal: new THREE.Color(MAT.roofMetal),
  asphalt: new THREE.Color(MAT.asphalt), sidewalk: new THREE.Color(MAT.sidewalk),
  awning: [new THREE.Color('#9c3d33'), new THREE.Color('#3f6b52'), new THREE.Color('#37566f')],
};

const FASCIA_SIGNS = ['shellfascia.png', 'bd_storefront.png', 'foodland.png', 'mcd_sign.png',
  'dgmarket.png', 'firstnational.png', 'insurance.png', 'jwsp_sign.png', 'nailspa.png',
  'sports_sign.png'];
const STREET_SIGNS = ['street_sign_lee.png', 'street_sign_hannah.png', 'street_sign_co92.png',
  'street_sign_spring.png', 'street_sign_thornton.png', 'street_sign_townview.png',
  'street_sign_church.png'];

let seedState = 1;
function rnd() {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
}

// Coarse uniform grid, so placement can ask "what is within r metres?" cheaply.
class Grid {
  constructor(cell) { this.cell = cell; this.cells = new Map(); }
  _key(i, j) { return i * 73856093 + j * 19349663; }
  add(x, y, item) {
    const k = this._key(Math.floor(x / this.cell), Math.floor(y / this.cell));
    let a = this.cells.get(k);
    if (!a) { a = []; this.cells.set(k, a); }
    a.push(item);
  }
  forNear(x, y, r, cb) {
    const c = this.cell;
    const i0 = Math.floor((x - r) / c), i1 = Math.floor((x + r) / c);
    const j0 = Math.floor((y - r) / c), j1 = Math.floor((y + r) / c);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const a = this.cells.get(this._key(i, j));
        if (a) for (const it of a) cb(it);
      }
    }
  }
}

function bboxDist(bb, x, y) {
  const dx = Math.max(bb[0] - x, 0, x - bb[1]);
  const dy = Math.max(bb[2] - y, 0, y - bb[3]);
  return Math.hypot(dx, dy);
}

// Placement guard from AGENTS.md: keep trees and props >11 m from a building footprint.
function clearOfBuildings(index, x, y, r) {
  let clear = true;
  index.forNear(x, y, r, bb => { if (clear && bboxDist(bb, x, y) < r) clear = false; });
  return clear;
}

// Nearest road sample within maxR: [x, y, width, distance], or null.
function nearestRoadPoint(index, x, y, maxR) {
  let best = null;
  let bd = maxR;
  index.forNear(x, y, maxR, p => {
    const d = Math.hypot(p[0] - x, p[1] - y);
    if (d < bd) { bd = d; best = p; }
  });
  return best ? [best[0], best[1], best[2], bd] : null;
}

// OSM building kinds, grouped the way the world build's archetypes group them. Each
// building is built as the kind it is: a shed is not a shop, a barn is not a house.
const KIND_SETS = {
  garage: ['garage', 'garages', 'shed', 'carport', 'storage', 'hangar', 'silo',
           'greenhouse', 'roof'],
  barn: ['barn', 'farm_auxiliary', 'stable', 'cowshed', 'sty'],
  church: ['church', 'chapel', 'cathedral', 'mosque', 'shrine', 'religious'],
  civic: ['school', 'college', 'university', 'civic', 'public', 'government',
          'townhall', 'museum', 'library', 'hospital', 'community_centre',
          'fire_station', 'police', 'courthouse'],
  retail: ['retail', 'commercial', 'shop', 'supermarket', 'convenience', 'restaurant',
           'fast_food', 'fuel', 'kiosk', 'hotel', 'motel', 'office', 'bank',
           'pharmacy', 'department_store', 'mall', 'marketplace', 'bakery', 'cafe',
           'bar', 'warehouse'],
  industrial: ['industrial', 'factory', 'works', 'manufacture', 'storage_tank',
               'shed_industrial'],
  house: ['house', 'residential', 'detached', 'semidetached_house', 'apartments',
          'terrace', 'bungalow', 'cabin', 'hut', 'yes', 'roof_line', 'static_caravan',
          'mobile_home', 'trailer', 'dormitory', 'farm'],
};

// Named landmarks, which the Street View record identifies by name.
const NAME_CLASSES = [
  ['town hall', 'civic'], ['city hall', 'civic'], ['school', 'civic'],
  ['church', 'church'], ['chapel', 'church'], ['cemetery', 'church'],
  ['foodland', 'retail'], ['market', 'retail'], ['shell', 'retail'],
  ["mcdonald", 'retail'], ['dollar', 'retail'], ['advance', 'retail'],
  ['subway', 'retail'], ['marathon', 'retail'], ['insurance', 'retail'],
  ['nail', 'retail'], ['brickdriven', 'retail'], ['jwsp', 'retail'],
];

function kindClass(kind, name) {
  const n = (name || '').toLowerCase();
  if (n) {
    for (const [needle, cls] of NAME_CLASSES) {
      if (n.indexOf(needle) >= 0) return cls;
    }
  }
  const k = (kind || '').toLowerCase();
  for (const cls of Object.keys(KIND_SETS)) {
    if (KIND_SETS[cls].indexOf(k) >= 0) return cls;
  }
  return 'house';
}

// US-72 through town is the world build's 17 m ribbon, not the generic highway width.
function roadWidth(road) {
  const name = (road.name || '').toLowerCase();
  if (name.indexOf('72') >= 0) return 17;
  return ROAD_W[road.highway] || 6;
}

// Street View compare stations: the panos the world build audits against, with their
// project-metre position, the yaw the world records and the panoid to open.
const SV_SPOTS = [
  { name: '16060 AL-2, US-72 strip', pano: 'wZEPcZNNGQpiySGHbagjJw', x: 2081, y: -2598, yaw: 0 },
  { name: '1295 Turner Lindsey Rd', pano: 'NHTOGpp8CWcjpM_A4sNYnA', x: 163.5, y: -670.9, yaw: 0 },
  { name: '1295 at Coleman Dr', pano: 'klWRNsILAXg32G7ka4hhuQ', x: 26.1, y: -629.6, yaw: 0 },
  { name: 'S1 west yard', pano: '7nFaCwh3jU_s2Ld26S7G8Q', x: 112.1, y: -683.8, yaw: 195 },
];
const compare = { active: false, index: 0, spot: SV_SPOTS[0] };

function svThumb(spot) {
  return 'https://streetviewpixels-pa.clients6.google.com/v1/thumbnail?panoid=' + spot.pano +
    '&cb_client=maps_sv.tactile&w=1400&h=900&pitch=0&yaw=' + spot.yaw + '&fov=90';
}

// Leave the compare camera and snap the chase camera back behind the player.
function leaveCompare() {
  if (!compare.active) return;
  compare.active = false;
  camera.fov = VEH[player.type].fov;
  camera.updateProjectionMatrix();
  camReady = false;
  const link = document.getElementById('sv-link');
  if (link) link.style.display = 'none';
}

// Park the camera exactly at the recorded pano: same place, same yaw, 2.5 m eye height,
// so the game view and the Street View photo line up.
function compareSpot() {
  const spot = SV_SPOTS[compare.index % SV_SPOTS.length];
  compare.index += 1;
  compare.active = true;
  compare.spot = spot;
  player.x = spot.x;
  player.y = spot.y;
  player.h = spot.yaw * Math.PI / 180;
  player.v = 0;
  camLook.yaw = 0;
  camera.fov = 75;
  camera.updateProjectionMatrix();
  const link = document.getElementById('sv-link');
  if (link) {
    link.href = svThumb(spot);
    link.textContent = spot.name + ' \u00b7 yaw ' + spot.yaw + ' \u2014 open Street View';
    link.style.display = 'block';
  }
}

// Downtown: the point on a wide road with the most buildings around it. That is the
// storefront block, not the highway's outskirts, so it seeds the spawn and the shop fronts.
function findDowntown(index, data) {
  let best = null;
  let bestCount = 0;
  for (const r of data.roads) {
    const width = roadWidth(r);
    if (width < 9 || r.pts.length < 3) continue;
    for (let i = 1; i < r.pts.length - 1; i++) {
      const p = r.pts[i];
      let count = 0;
      index.forNear(p[0], p[1], 55, bb => { if (bboxDist(bb, p[0], p[1]) < 55) count++; });
      if (count > bestCount) {
        bestCount = count;
        best = { road: r, i };
      }
    }
  }
  if (!best) return null;
  const a = best.road.pts[best.i - 1];
  const b = best.road.pts[best.i + 1];
  const p = best.road.pts[best.i];
  return { x: p[0], y: p[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]), count: bestCount };
}

// Local prop frame: (along the wall, out from it) to map metres.
function at(x, y, ang, lx, ly) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [x + lx * c - ly * s, y + lx * s + ly * c];
}

function lbox(paint, colour, x, y, ang, lx, ly, z0, sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, z1 = z0 + sz;
  const c = [at(x, y, ang, lx - hx, ly - hy), at(x, y, ang, lx + hx, ly - hy),
             at(x, y, ang, lx + hx, ly + hy), at(x, y, ang, lx - hx, ly + hy)];
  const top = c.map(([px, py]) => P(px, py, z1));
  const bot = c.map(([px, py]) => P(px, py, z0));
  paint.quad(bot[0], bot[1], bot[2], bot[3], colour);
  paint.quad(top[0], top[1], top[2], top[3], colour);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    paint.quad(bot[k], bot[j], top[j], top[k], colour);
  }
}

// Round tube between two map points at heights z0/z1: poles, rails, bare branches.
function tube3(paint, colour, x0, y0, z0, x1, y1, z1, radius, sides) {
  const n = sides || 6;
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz) || 1e-6;
  const d = [dx / len, dy / len, dz / len];
  const ref = Math.abs(d[2]) < 0.95 ? [0, 0, 1] : [0, 1, 0];
  let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]];
  const ul = Math.hypot(u[0], u[1], u[2]) || 1e-6;
  u = [u[0] / ul, u[1] / ul, u[2] / ul];
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const rings = [];
  for (const p of [[x0, y0, z0], [x1, y1, z1]]) {
    const ring = [];
    for (let k = 0; k < n; k++) {
      const a = 2 * Math.PI * k / n;
      const c = radius * Math.cos(a), s = radius * Math.sin(a);
      ring.push(P(p[0] + c * u[0] + s * v[0], p[1] + c * u[1] + s * v[1],
                 p[2] + c * u[2] + s * v[2]));
    }
    rings.push(ring);
  }
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n;
    paint.quad(rings[0][k], rings[0][j], rings[1][j], rings[1][k], colour);
  }
}

function cone3(paint, colour, x, y, z0, r, h, seg) {
  const ring = [];
  for (let k = 0; k < seg; k++) {
    const a = 2 * Math.PI * k / seg;
    ring.push(P(x + r * Math.cos(a), y + r * Math.sin(a), z0));
  }
  const tip = P(x, y, z0 + h);
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    paint.tri(ring[k], ring[j], tip, colour);
  }
  const base = P(x, y, z0);
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    paint.tri(base, ring[j], ring[k], colour);
  }
}

function blob3(paint, colour, x, y, z, rx, ry, rz, seg, rings) {
  const rows = [];
  for (let i = 1; i < rings; i++) {
    const th = Math.PI * i / rings;
    const rr = Math.sin(th), zz = Math.cos(th);
    const row = [];
    for (let k = 0; k < seg; k++) {
      const ph = 2 * Math.PI * k / seg;
      row.push(P(x + rx * rr * Math.cos(ph), y + ry * rr * Math.sin(ph), z + rz * zz));
    }
    rows.push(row);
  }
  const top = P(x, y, z + rz), bot = P(x, y, z - rz);
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    paint.tri(top, rows[0][k], rows[0][j], colour);
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < seg; k++) {
      const j = (k + 1) % seg;
      paint.quad(rows[i][k], rows[i + 1][k], rows[i + 1][j], rows[i][j], colour);
    }
  }
  const last = rows[rows.length - 1];
  for (let k = 0; k < seg; k++) {
    const j = (k + 1) % seg;
    paint.tri(bot, last[j], last[k], colour);
  }
}

// The three species the world instances: gothic_oak, dark_cypress and dead_tree, at the
// same normalized heights (4.49 / 4.07 / 4.5 m) as their CC0 templates.
function cypressTree(paint, x, y, s, groundY) {
  const H = 4.07 * s;
  tube3(paint, COL.trunk, x, y, groundY, x, y, groundY + H * 0.3, 0.11 * s, 5);
  for (let i = 0; i < 3; i++) {
    const f = i / 3;
    cone3(paint, COL.cypress, x, y, groundY + H * (0.22 + f * 0.26),
          (1.15 - f * 0.6) * s, H * 0.42, 7);
  }
}

function oakTree(paint, x, y, s, groundY) {
  const H = 4.49 * s;
  tube3(paint, COL.trunk, x, y, groundY, x, y, groundY + H * 0.5, 0.14 * s, 5);
  blob3(paint, COL.oak, x, y, groundY + H * 0.6, 1.15 * s, 1.15 * s, 0.95 * s, 7, 4);
  blob3(paint, COL.oakLight, x + 0.55 * s, y + 0.35 * s, groundY + H * 0.5,
         0.8 * s, 0.8 * s, 0.7 * s, 6, 3);
}

function deadTree(paint, x, y, s, groundY) {
  tube3(paint, COL.bark, x, y, groundY, x, y, groundY + 3.1 * s, 0.13 * s, 5);
  for (let i = 0; i < 3; i++) {
    const a = 2.4 + i * 2.1;
    tube3(paint, COL.bark, x, y, groundY + (1.9 + i * 0.35) * s,
          x + Math.cos(a) * 0.9 * s, y + Math.sin(a) * 0.9 * s,
          groundY + (2.7 + i * 0.3) * s, 0.05 * s, 4);
  }
}

// Street light from skate_kit.build_light_pole: base, pole and an arm over the road.
function streetLight(paint, x, y, ang, height) {
  lbox(paint, COL.steel, x, y, ang, 0, 0, 0, 0.26, 0.26, 0.45);
  lbox(paint, COL.steel, x, y, ang, 0, 0, 0.45, 0.14, 0.14, height - 0.45);
  lbox(paint, COL.steel, x, y, ang, 0.6, 0, height - 0.16, 1.2, 0.12, 0.12);
  lbox(paint, COL.lamp, x, y, ang, 1.1, 0, height - 0.27, 0.5, 0.34, 0.16);
}

function benchProp(paint, x, y, ang) {
  for (const lx of [-0.7, 0.7]) lbox(paint, COL.dark, x, y, ang, lx, 0, 0, 0.08, 0.45, 0.41);
  lbox(paint, COL.wood, x, y, ang, 0, 0, 0.41, 1.8, 0.5, 0.04);
  lbox(paint, COL.wood, x, y, ang, 0, 0.23, 0.45, 1.8, 0.05, 0.36);
}

// Skate kit: a ledge with metal coping, and a grind handrail on two posts.
function ledgeProp(paint, x, y, ang, len) {
  lbox(paint, COL.concrete, x, y, ang, 0, 0, 0, len, 0.8, 0.43);
  lbox(paint, COL.steel, x, y, ang, 0, 0, 0.43, len + 0.04, 0.84, 0.03);
}

function handrailProp(paint, x, y, ang, len) {
  for (const lx of [-len / 2 + 0.3, len / 2 - 0.3]) {
    lbox(paint, COL.steel, x, y, ang, lx, 0, 0, 0.07, 0.07, 0.72);
  }
  lbox(paint, COL.steel, x, y, ang, 0, 0, 0.72, len, 0.06, 0.06);
}

// A quad on a wall: centred on the wall point, facing outward along its normal. UVs are
// passed in, so a tiled wall or a single window tile both work.
function facadeQuad(paint, colour, wx, wy, ux, uy, nx, ny, off, half, z0, z1, u0, u1, v0, v1) {
  const x0 = wx + nx * off - ux * half, y0 = wy + ny * off - uy * half;
  const x1 = wx + nx * off + ux * half, y1 = wy + ny * off + uy * half;
  paint.quad(P(x0, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y0, z1), colour,
             [u0 || 0, v0 || 0], [u1 || 0, v0 || 0], [u1 || 0, v1 || 0], [u0 || 0, v1 || 0]);
}

// Storefront awning: sloped cloth out from the wall with a short front lip.
function awning(paint, colour, wx, wy, ux, uy, nx, ny, half, z0) {
  const i0 = [wx - ux * half, wy - uy * half];
  const i1 = [wx + ux * half, wy + uy * half];
  const o0 = [i0[0] + nx * 1.05, i0[1] + ny * 1.05];
  const o1 = [i1[0] + nx * 1.05, i1[1] + ny * 1.05];
  paint.quad(P(i0[0], i0[1], z0), P(i1[0], i1[1], z0),
             P(o1[0], o1[1], z0 - 0.34), P(o0[0], o0[1], z0 - 0.34), colour);
  paint.quad(P(o0[0], o0[1], z0 - 0.46), P(o1[0], o1[1], z0 - 0.46),
             P(o1[0], o1[1], z0 - 0.34), P(o0[0], o0[1], z0 - 0.34), colour);
}

// A band on the outside of one wall edge: plinth, cornice, parapet.
function edgeBand(paint, colour, a, c, nx, ny, off, z0, z1) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  if (len < 1e-3) return;
  const ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len;
  facadeQuad(paint, colour, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, ux, uy, nx, ny,
             off, len / 2, z0, z1);
}

// --- the trim atlases: assets/textures/trim_*.png, the same tiles the Blender build
// paints walls, roofs and ground with (src/rogersville_world/trim_atlas.py).

const ATLAS_FILES = {
  trim_arch: 'assets/textures/trim_arch.png',
  trim_roads: 'assets/textures/trim_roads.png',
};

// Tile pixel boxes (x0, y0, x1, y1), y measured from the top.
const TILE_BOXES = {
  trim_arch: {
    brick_red: [0, 0, 256, 102], brick_tan: [256, 0, 512, 102],
    siding_white: [0, 102, 256, 204], siding_gray: [256, 102, 512, 204],
    window_storefront: [0, 204, 256, 306], window_residential: [256, 204, 512, 306],
    roof_shingle: [0, 306, 256, 408], roof_metal: [256, 306, 512, 408],
    concrete_wall: [0, 408, 256, 512], wood_deck: [256, 408, 512, 512],
  },
  trim_roads: {
    asphalt_plain: [0, 0, 512, 64], asphalt_dashed_yellow: [0, 64, 512, 128],
    asphalt_double_yellow: [0, 128, 512, 192], asphalt_white_edge: [0, 192, 512, 256],
    crosswalk: [0, 256, 512, 320], parking_stall: [0, 320, 512, 384],
    sidewalk_concrete: [0, 384, 512, 448], curb_concrete: [0, 448, 512, 512],
  },
};

// Metres of wall/roof/ground that one tile covers, so the courses and laps read real.
const TILE_METRES = {
  brick_red: [4.0, 3.2], brick_tan: [4.0, 3.2],
  siding_white: [3.0, 3.0], siding_gray: [3.0, 3.0],
  concrete_wall: [3.0, 3.0], wood_deck: [3.0, 2.4],
  roof_shingle: [3.0, 3.0], roof_metal: [3.0, 3.0],
  asphalt_plain: [6.0, 6.0], sidewalk_concrete: [3.0, 3.0],
};

const atlasImages = new Map();
const tileTextures = new Map();

function atlasImage(atlas) {
  let img = atlasImages.get(atlas);
  if (!img) {
    img = new Image();
    img.src = ATLAS_FILES[atlas];
    atlasImages.set(atlas, img);
  }
  return img;
}

// One texture per tile: the atlas sub-rect drawn into its own small canvas, so it can
// repeat freely without bleeding into the neighbouring tiles.
function tileTexture(atlas, tile) {
  const key = atlas + '/' + tile;
  let tex = tileTextures.get(key);
  if (tex) return tex;
  const box = TILE_BOXES[atlas][tile];
  const w = box[2] - box[0];
  const h = box[3] - box[1];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // A flat base colour, so a missing atlas shows plain walls rather than black ones.
  const base = canvas.getContext('2d');
  base.fillStyle = '#c8c2b6';
  base.fillRect(0, 0, w, h);
  const metres = TILE_METRES[tile];
  if (metres) tex.repeat.set(1 / metres[0], 1 / metres[1]);
  const draw = img => {
    if (!img.complete || !img.naturalWidth) return;
    const g = canvas.getContext('2d');
    g.drawImage(img, box[0], box[1], w, h, 0, 0, w, h);
    tex.needsUpdate = true;
  };
  const img = atlasImage(atlas);
  if (img.complete && img.naturalWidth) draw(img);
  else img.addEventListener('load', () => draw(img));
  tileTextures.set(key, tex);
  return tex;
}

// One merged mesh per tile, each with its own tiled texture.
class TileSet {
  constructor(atlas) { this.atlas = atlas; this.paints = new Map(); }
  paint(tile) {
    let paint = this.paints.get(tile);
    if (!paint) {
      paint = new Paint();
      this.paints.set(tile, paint);
    }
    return paint;
  }
  build() {
    for (const [tile, paint] of this.paints) {
      if (!paint.pos.length) continue;
      const mat = new THREE.MeshStandardMaterial({
        map: tileTexture(this.atlas, tile),
        vertexColors: true,
        roughness: tile.indexOf('roof') === 0 ? 0.85 : 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      scene.add(paint.mesh(mat));
    }
  }
}

// Flat roof, UVs in map metres so the tile repeats across it.
function roofFan(paint, pts, height, colour) {
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= pts.length;
  my /= pts.length;
  for (let k = 0; k < pts.length; k++) {
    const a = pts[k], c = pts[(k + 1) % pts.length];
    paint.tri(P(mx, my, height), P(a[0], a[1], height), P(c[0], c[1], height), colour,
              [mx, my], [a[0], a[1]], [c[0], c[1]]);
  }
}

// Gabled roof over the footprint's own longest edge: ranch, farmhouse, cabin, barn.
function gableRoof(paint, gablePaint, pts, eaveH, roofCol, gableCol) {
  let best = 0, dir = [1, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l > best) { best = l; dir = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; }
  }
  const nx = -dir[1], ny = dir[0];
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length;
  cy /= pts.length;
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const [x, y] of pts) {
    const u = (x - cx) * dir[0] + (y - cy) * dir[1];
    const v = (x - cx) * nx + (y - cy) * ny;
    if (u < a0) a0 = u;
    if (u > a1) a1 = u;
    if (v < b0) b0 = v;
    if (v > b1) b1 = v;
  }
  const uMid = (a0 + a1) / 2, vMid = (b0 + b1) / 2;
  const L = (a1 - a0) / 2 + 0.3, W = (b1 - b0) / 2 + 0.3;
  const ridge = Math.min(2.6, W * 0.62);
  const rc = [cx + dir[0] * uMid + nx * vMid, cy + dir[1] * uMid + ny * vMid];
  const at = (u, v) => [rc[0] + dir[0] * u + nx * v, rc[1] + dir[1] * u + ny * v];
  const e0 = at(-L, -W), e1 = at(L, -W), e2 = at(L, W), e3 = at(-L, W);
  const r0 = at(-L, 0), r1 = at(L, 0);
  const hi = eaveH + ridge;
  paint.quad(P(e0[0], e0[1], eaveH), P(e1[0], e1[1], eaveH), P(r1[0], r1[1], hi),
             P(r0[0], r0[1], hi), roofCol, e0, e1, r1, r0);
  paint.quad(P(e3[0], e3[1], eaveH), P(e2[0], e2[1], eaveH), P(r1[0], r1[1], hi),
             P(r0[0], r0[1], hi), roofCol, e3, e2, r1, r0);
  gablePaint.tri(P(e1[0], e1[1], eaveH), P(e2[0], e2[1], eaveH), P(r1[0], r1[1], hi),
                 gableCol, [0, 0], [3, 0], [1.5, 2]);
  gablePaint.tri(P(e0[0], e0[1], eaveH), P(e3[0], e3[1], eaveH), P(r0[0], r0[1], hi),
                 gableCol, [0, 0], [3, 0], [1.5, 2]);
}

// Hipped roof: four slopes, the ridge pulled in from both ends (Town Hall, the halls).
function hipRoof(paint, pts, eaveH, roofCol) {
  let best = 0, dir = [1, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], c = pts[(i + 1) % pts.length];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (l > best) { best = l; dir = [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; }
  }
  const nx = -dir[1], ny = dir[0];
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length;
  cy /= pts.length;
  let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
  for (const [x, y] of pts) {
    const u = (x - cx) * dir[0] + (y - cy) * dir[1];
    const v = (x - cx) * nx + (y - cy) * ny;
    if (u < a0) a0 = u;
    if (u > a1) a1 = u;
    if (v < b0) b0 = v;
    if (v > b1) b1 = v;
  }
  const uMid = (a0 + a1) / 2, vMid = (b0 + b1) / 2;
  const L = (a1 - a0) / 2 + 0.4, W = (b1 - b0) / 2 + 0.4;
  const ridge = Math.min(2.8, W * 0.7);
  const rc = [cx + dir[0] * uMid + nx * vMid, cy + dir[1] * uMid + ny * vMid];
  const at = (u, v) => [rc[0] + dir[0] * u + nx * v, rc[1] + dir[1] * u + ny * v];
  const e0 = at(-L, -W), e1 = at(L, -W), e2 = at(L, W), e3 = at(-L, W);
  const r0 = at(-L + W, 0), r1 = at(L - W, 0);
  const hi = eaveH + ridge;
  paint.quad(P(e0[0], e0[1], eaveH), P(e1[0], e1[1], eaveH), P(r1[0], r1[1], hi),
             P(r0[0], r0[1], hi), roofCol, e0, e1, r1, r0);
  paint.quad(P(e3[0], e3[1], eaveH), P(e2[0], e2[1], eaveH), P(r1[0], r1[1], hi),
             P(r0[0], r0[1], hi), roofCol, e3, e2, r1, r0);
  paint.tri(P(e0[0], e0[1], eaveH), P(e3[0], e3[1], eaveH), P(r0[0], r0[1], hi),
            roofCol, e0, e3, r0);
  paint.tri(P(e1[0], e1[1], eaveH), P(e2[0], e2[1], eaveH), P(r1[0], r1[1], hi),
            roofCol, e1, e2, r1);
}

const signLoader = new THREE.TextureLoader();
const signCache = new Map();

function signTexture(name) {
  let tex = signCache.get(name);
  if (!tex) {
    tex = signLoader.load('assets/textures/signs/' + name);
    tex.colorSpace = THREE.SRGBColorSpace;
    signCache.set(name, tex);
  }
  return tex;
}

// Sign boards: fascia signs over storefronts and street-name blades on their poles.
// One material per texture, shared by every board that uses it.
function addSigns(spots) {
  const group = new THREE.Group();
  const mats = new Map();
  for (const spot of spots) {
    let mat = mats.get(spot.tex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: signTexture(spot.tex), roughness: 0.76, metalness: 0.04, side: THREE.DoubleSide,
      });
      mats.set(spot.tex, mat);
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spot.w, spot.h), mat);
    mesh.position.set(...P(spot.x, spot.y, spot.z));
    mesh.rotation.y = Math.PI / 2 + spot.ang;
    group.add(mesh);
  }
  scene.add(group);
}

function dataBounds(data) {
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  const hit = pts => {
    for (const [x, y] of pts) {
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
    }
  };
  for (const r of data.roads) hit(r.pts);
  for (const w of data.water) hit(w);
  for (const b of data.buildings) hit(Array.isArray(b) ? b : b.pts);
  if (!isFinite(minx)) {
    const f = data.focus_rect || [-700, 3900, -3500, 1900];
    return { minx: f[0], maxx: f[1], miny: f[2], maxy: f[3] };
  }
  return { minx, maxx, miny, maxy };
}

function buildWorld(data) {
  const b = dataBounds(data);
  const pad = 260;
  const w = b.maxx - b.minx + pad * 2;
  const d = b.maxy - b.miny + pad * 2;
  const cx = (b.minx + b.maxx) / 2;
  const cy = (b.miny + b.maxy) / 2;

  // Buildings arrive with their OSM levels, kind and name; an older export carried bare
  // footprints, so both shapes are accepted.
  const buildings = data.buildings.map(rec => (Array.isArray(rec)
    ? { pts: rec, levels: 0, kind: 'yes', name: '' }
    : { pts: rec.pts, levels: rec.levels || 0, kind: rec.kind || 'yes', name: rec.name || '' }));

  const grass = grassTexture();
  grass.repeat.set(w / 9, d / 9);
  if (data.elevation) {
    const grid = data.elevation;
    groundHeight = (x, y) => sampleElevation(grid, x, y);
  }
  // The terrain mesh: the DEM sampled across the same extent the world grades, about
  // a 24 m grid, so the hills, creek valleys and lake beds are the real ones.
  const segX = Math.min(220, Math.max(60, Math.round(w / 24)));
  const segY = Math.min(220, Math.max(60, Math.round(d / 24)));
  const groundGeo = new THREE.PlaneGeometry(w, d, segX, segY);
  groundGeo.rotateX(-Math.PI / 2);
  const groundPos = groundGeo.attributes.position;
  for (let i = 0; i < groundPos.count; i++) {
    const lx = groundPos.getX(i);
    const lz = groundPos.getZ(i);
    groundPos.setY(i, groundHeight(cx + lx, cy - lz));
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
    map: grass, color: 0xffffff, roughness: 0.95,
  }));
  ground.position.set(cx, 0, -cy);
  ground.receiveShadow = true;
  scene.add(ground);

  // Building collision in map metres.
  town.roads = data.roads;
  town.water = data.water;
  town.buildings = buildings.map(rec => rec.pts);
  town.buildingBB = town.buildings.map(pts => {
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const [x, y] of pts) {
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
    }
    return [minx, maxx, miny, maxy];
  });

  // Placement indexes: building footprints (guards) and road samples (frontages).
  const bGrid = new Grid(28);
  for (const bb of town.buildingBB) bGrid.add((bb[0] + bb[1]) / 2, (bb[2] + bb[3]) / 2, bb);
  const rGrid = new Grid(28);
  for (const r of data.roads) {
    const width = roadWidth(r);
    for (let i = 0; i < r.pts.length; i += 2) {
      rGrid.add(r.pts[i][0], r.pts[i][1], [r.pts[i][0], r.pts[i][1], width]);
    }
  }

  // Downtown: the storefront block, which seeds both the spawn and the shop fronts.
  const anchor = findDowntown(bGrid, data);
  town.spawn = anchor;
  const dc = anchor || { x: 0, y: 0 };
  const DOWNTOWN_R = 420;
  const downtownAt = (x, y) => Math.hypot(x - dc.x, y - dc.y) < DOWNTOWN_R;

  // Water first, just under the road surface so a causeway still reads as a road.
  const water = new Paint();
  const waterCol = new THREE.Color(MAT.water);
  const waterY = 0.008;
  for (const line of data.water) {
    const n = line.length;
    const closed = n > 2 && Math.hypot(line[0][0] - line[n - 1][0], line[0][1] - line[n - 1][1]) < 2;
    if (closed) {
      const pts = line.slice(0, n - 1);
      let mx = 0, my = 0;
      for (const [x, y] of pts) { mx += x; my += y; }
      mx /= pts.length; my /= pts.length;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length];
        water.tri(P(mx, my, waterY), P(a[0], a[1], waterY), P(c[0], c[1], waterY), waterCol);
      }
    } else {
      ribbon(water, line, 12, waterCol, waterY);
    }
  }
  scene.add(water.mesh(waterMat));

  // Roads: sun-bleached asphalt, the faded double yellow, and downtown sidewalks.
  const roads = new Paint();
  const asphalt = new THREE.Color(MAT.asphalt);
  const asphaltWide = new THREE.Color(MAT.asphaltWide);
  const dashCol = new THREE.Color(MAT.dash);
  for (const r of data.roads) {
    const width = roadWidth(r);
    ribbon(roads, r.pts, width, width >= 9 ? asphaltWide : asphalt, 0.02);
    if (width >= 9) centreDashes(roads, r.pts, dashCol, 0.03);
    const mid = r.pts[(r.pts.length / 2) | 0];
    if (width >= 9 && mid && downtownAt(mid[0], mid[1])) {
      offsetRibbon(roads, r.pts, 1.9, width / 2 + 1.0, COL.sidewalk, 0.024);
      offsetRibbon(roads, r.pts, 1.9, -(width / 2 + 1.0), COL.sidewalk, 0.024);
    }
  }
  scene.add(roads.mesh(roadMat));

  const city = new Paint();
  const arch = new TileSet('trim_arch');
  const props = new Paint();
  const trees = new Paint();
  const signSpots = [];
  const white = new THREE.Color('#ffffff');
  // Rogersville's walls: siding and brick houses, brick and concrete shops.
  const HOUSE_WALLS = ['siding_white', 'siding_gray', 'brick_tan', 'siding_white', 'brick_red'];
  const SHOP_WALLS = ['siding_white', 'siding_white', 'brick_tan'];
  let signIndex = 0;

  for (let i = 0; i < buildings.length; i++) {
    const rec = buildings[i];
    const pts = rec.pts;
    if (pts.length < 3) continue;
    let signed = 0, mx = 0, my = 0;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], c = pts[(k + 1) % pts.length];
      signed += a[0] * c[1] - c[0] * a[1];
      mx += a[0];
      my += a[1];
    }
    signed /= 2;
    const area = Math.abs(signed);
    mx /= pts.length;
    my /= pts.length;
    let cls = kindClass(rec.kind, rec.name);
    // OSM types only 87 of these 1,518 buildings (the rest are "yes"), so where the tag is
    // silent the footprint and the frontage decide: sheds are small, the wide-road frontage
    // is the commercial strip, halls are large, everything else is a house.
    if (!rec.kind || rec.kind === 'yes' || rec.kind === 'roof') {
      const near = nearestRoadPoint(rGrid, mx, my, 45);
      const onStrip = near && near[2] >= 9 && near[3] < 45;
      if (onStrip && area > 120) cls = 'retail';
      else if (area > 900) cls = 'civic';
      else if (area < 55) cls = 'garage';
      else cls = 'house';
    }
    const downtown = downtownAt(mx, my);
    // Storeys: the OSM levels tag is the real building; otherwise the kind's own rule.
    const tagged = rec.levels > 0 && rec.levels < 8;
    let storeys = tagged ? Math.min(rec.levels, 4) : (downtown ? 1 : area > 700 ? 2 : 1);
    if (cls === 'garage') storeys = 1;
    const storeyH = (cls === 'civic' || cls === 'retail') ? 3.7 : 3.3;
    const eaveH = (cls === 'garage' ? 2.7 : cls === 'barn' ? 4.6
                    : cls === 'church' ? 5.6 : cls === 'industrial' ? 5.4
                    : storeys * storeyH) + ((i * 37) % 7) * 0.08;
    // Roof shape: what that kind of building has — shops flat, barns gabled, halls hipped.
    const roofKind = cls === 'garage' ? 'flat'
                   : (cls === 'barn' || cls === 'church') ? 'gable'
                   : cls === 'civic' ? 'hip'
                   : (cls === 'retail' || cls === 'industrial' || downtown) ? 'flat'
                   : (area > 45 && area < 900 ? 'gable' : 'hip');
    const gable = roofKind === 'gable';
    const topH = gable ? (cls === 'church' ? 4.4 : 3.4) : eaveH;
    const base = Math.min(0.55, topH * 0.13);
    const sgn = signed > 0 ? 1 : -1;
    const windows = cls !== 'garage' && cls !== 'industrial';
    const wallPaint = arch.paint(cls === 'barn' ? 'wood_deck'
                   : cls === 'industrial' ? 'concrete_wall'
                   : cls === 'garage' ? ((i % 2) ? 'concrete_wall' : 'siding_gray')
                   : cls === 'church' ? ((i % 2) ? 'siding_white' : 'brick_tan')
                   : cls === 'retail' ? SHOP_WALLS[i % SHOP_WALLS.length]
                   : HOUSE_WALLS[i % HOUSE_WALLS.length]);
    const plinthPaint = arch.paint('concrete_wall');
    const roofPaint = arch.paint((cls === 'barn' || cls === 'industrial') ? 'roof_metal'
                                 : (i % 3 === 0) ? 'roof_metal' : 'roof_shingle');
    // One ground height for the whole building, so its walls stay true on a slope.
    const g0 = groundHeight(mx, my);
    drapeOrigin = g0;

    // Brick, siding and concrete, tiled in metres; the plinth band is concrete.
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], c = pts[(k + 1) % pts.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 1e-3) continue;
      plinthPaint.quad(P(a[0], a[1], 0), P(c[0], c[1], 0),
                       P(c[0], c[1], base), P(a[0], a[1], base), white,
                       [0, 0], [len, 0], [len, base], [0, base]);
      wallPaint.quad(P(a[0], a[1], base), P(c[0], c[1], base),
                     P(c[0], c[1], topH), P(a[0], a[1], topH), white,
                     [0, base], [len, base], [len, topH], [0, topH]);
    }

    // A window grid on every facade; downtown keeps its ground floor for shops.
    let street = null;
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], c = pts[(k + 1) % pts.length];
      const ex = c[0] - a[0], ey = c[1] - a[1];
      const len = Math.hypot(ex, ey);
      if (len < 1.8) continue;
      const ux = ex / len, uy = ey / len;
      const nx = sgn * uy, ny = -sgn * ux;
      const bays = Math.max(1, Math.round(len / 3.4));
      const bayW = len / bays;

      if ((downtown || cls === 'retail') && area > 70) {
        const road = nearestRoadPoint(rGrid, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, 42);
        if (road && (!street || road[3] < street.gap)) {
          street = { a, c, ux, uy, nx, ny, len, bayW, bays, gap: road[3] };
        }
      }

      const first = downtown ? base + 2.9 : base + 1.0;
      for (let b = 0; b < bays; b++) {
        const t = (b + 0.5) / bays;
        const wx = a[0] + ex * t, wy = a[1] + ey * t;
        const half = Math.min(0.62, bayW * 0.27);
        for (let s = 0; s < storeys; s++) {
          const z0 = first + s * 3.3;
          if (!windows || z0 + 1.35 > topH - 0.25) continue;
          const lit = ((i * 31 + k * 17 + b * 7 + s * 3) % 11) === 0;
          facadeQuad(arch.paint('window_residential'), lit ? COL.lit : white,
                     wx, wy, ux, uy, nx, ny, 0.05, half, z0, z0 + 1.35,
                     0, 1, 0, 1);
        }
      }
    }

    // Storefront glass, awnings, a fascia sign and street furniture on the road side.
    if (street) {
      const a = street.a, c = street.c;
      const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      for (let b = 0; b < street.bays; b++) {
        const t = (b + 0.5) / street.bays;
        const wx = a[0] + (c[0] - a[0]) * t, wy = a[1] + (c[1] - a[1]) * t;
        const half = street.bayW * 0.4;
        facadeQuad(arch.paint('window_storefront'), white, wx, wy, street.ux, street.uy,
                   street.nx, street.ny, 0.05, half, base + 0.35, base + 2.7,
                   0, 1, 0, 1);
        // The white fascia band over the shop fronts, as the strip shows in Street View.
        facadeQuad(arch.paint('siding_white'), white, wx, wy, street.ux, street.uy,
                   street.nx, street.ny, 0.05, half + 0.08, base + 2.74, base + 3.5,
                   0, 1, 0, 1);
        if (cls !== 'retail') {
          awning(city, COL.awning[i % COL.awning.length], wx, wy, street.ux, street.uy,
                 street.nx, street.ny, half, base + 2.95);
        }
      }
      signSpots.push({
        tex: FASCIA_SIGNS[signIndex++ % FASCIA_SIGNS.length],
        x: mid[0] + street.nx * 0.09, y: mid[1] + street.ny * 0.09,
        ang: Math.atan2(street.ny, street.nx),
        w: Math.min(3.2, street.len * 0.55), h: 0.62, z: base + 3.45 + g0,
      });
      if (rnd() < 0.34) {
        const ang = Math.atan2(street.uy, street.ux) + (sgn > 0 ? 0 : Math.PI);
        benchProp(props, mid[0] + street.nx * 2.3, mid[1] + street.ny * 2.3, ang);
      }
      if (rnd() < 0.16) {
        const sx = mid[0] + street.nx * 2.6, sy = mid[1] + street.ny * 2.6;
        const ang = Math.atan2(street.uy, street.ux);
        if (rnd() < 0.5) handrailProp(props, sx, sy, ang, 4.0);
        else ledgeProp(props, sx, sy, ang, 4.0);
      }
    }

    if (roofKind === 'gable') {
      gableRoof(roofPaint, wallPaint, pts, topH, white, white);
    } else if (roofKind === 'hip') {
      hipRoof(roofPaint, pts, topH, white);
    } else {
      roofFan(roofPaint, pts, topH, white);
      for (let k = 0; k < pts.length; k++) {
        const a = pts[k], c = pts[(k + 1) % pts.length];
        const ex = c[0] - a[0], ey = c[1] - a[1];
        const len = Math.hypot(ex, ey);
        if (len < 1.8) continue;
        const nx = sgn * (ey / len), ny = -sgn * (ex / len);
        edgeBand(city, COL.cornice, a, c, nx, ny, 0.08, topH - 0.34, topH + 0.26);
      }
    }
    drapeOrigin = null;
  }
  scene.add(city.mesh(paintMat));
  arch.build();

  // --- the environment: trees along the roadsides, lights along the arterials and
  // street-name blades downtown, sparse and placed with the world's guards ---
  let streetSign = 0;
  for (const r of data.roads) {
    const width = roadWidth(r);
    if (r.pts.length < 2) continue;
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    }
    const total = cum[cum.length - 1];
    if (total < 40) continue;
    const plant = width < 12;
    const lit = width >= 9;
    for (let along = 14; along < total; along += 30) {
      const p = pointAt(r.pts, cum, along);
      const q = pointAt(r.pts, cum, Math.min(total, along + 2));
      let dx = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dx, dy) || 1e-6;
      dx /= l;
      dy /= l;
      const nx = -dy, ny = dx;
      const side = ((along / 30) | 0) % 2 === 0 ? 1 : -1;

      if (plant) {
        if (rnd() < 0.34) continue;
        const off = width / 2 + 4.2 + rnd() * 6;
        const tx = p[0] + nx * off * side, ty = p[1] + ny * off * side;
        if (!clearOfBuildings(bGrid, tx, ty, 11)) continue;
        const s = 0.85 + rnd() * 0.55;
        const kind = rnd();
        if (kind < 0.45) cypressTree(trees, tx, ty, s, 0);
        else if (kind < 0.93) oakTree(trees, tx, ty, s, 0);
        else deadTree(trees, tx, ty, s, 0);
      } else if (lit) {
        const off = width / 2 + 1.5;
        streetLight(props, p[0] + nx * off * side, p[1] + ny * off * side,
                    Math.atan2(-nx * side, -ny * side), 6.5);
      }
    }

    const ends = [r.pts[0], r.pts[r.pts.length - 1]];
    const midRoad = [(ends[0][0] + ends[1][0]) / 2, (ends[0][1] + ends[1][1]) / 2];
    if (Math.hypot(midRoad[0] - dc.x, midRoad[1] - dc.y) < DOWNTOWN_R && total > 60) {
      for (let along = 30; along < total; along += 150) {
        if (rnd() < 0.45) continue;
        const p = pointAt(r.pts, cum, along);
        const q = pointAt(r.pts, cum, Math.min(total, along + 2));
        let dx = q[0] - p[0], dy = q[1] - p[1];
        const l = Math.hypot(dx, dy) || 1e-6;
        dx /= l;
        dy /= l;
        const side = rnd() < 0.5 ? 1 : -1;
        const off = width / 2 + 1.2;
        const sx = p[0] - dy * off * side, sy = p[1] + dx * off * side;
        const ang = Math.atan2(dx, dy);
        lbox(props, COL.steel, sx, sy, ang, 0, 0, 0, 0.06, 0.06, 2.3);
        signSpots.push({
          tex: STREET_SIGNS[streetSign++ % STREET_SIGNS.length],
          x: sx, y: sy, ang: ang + Math.PI / 2, w: 1.3, h: 0.34, z: 2.35,
        });
      }
    }
  }
  // The strip's frontage trees: the big broadleaf row along US-72 (SV yaw0 canopies).
  for (const r of data.roads) {
    if ((r.name || '').indexOf('72') < 0 || r.pts.length < 2) continue;
    const cum = [0];
    for (let i = 1; i < r.pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    }
    const total = cum[cum.length - 1];
    for (let along = 22; along < total; along += 34) {
      const p = pointAt(r.pts, cum, along);
      const q = pointAt(r.pts, cum, Math.min(total, along + 2));
      let dx = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dx, dy) || 1e-6;
      dx /= l;
      dy /= l;
      const side = (((along / 34) | 0) % 2) ? 1 : -1;
      const off = 17 / 2 + 3.5;
      const tx = p[0] - dy * off * side, ty = p[1] + dx * off * side;
      if (!clearOfBuildings(bGrid, tx, ty, 9)) continue;
      oakTree(trees, tx, ty, 1.5 + rnd() * 0.7, 0);
    }
  }
  scene.add(props.mesh(paintMat));
  const treeMesh = trees.mesh(paintMat);
  treeMesh.castShadow = false;
  scene.add(treeMesh);
  addSigns(signSpots);

  return { cx, cy };
}

// ------------------------------------------------------------- collision ----

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1];
    const xj = pts[j][0], yj = pts[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Push a circle of radius r out of every building it overlaps: [dx, dy, hit].
function pushOut(x, y, r) {
  let dx = 0, dy = 0, hit = false;
  for (let b = 0; b < town.buildings.length; b++) {
    const bb = town.buildingBB[b];
    const cx = x + dx, cy = y + dy;
    if (cx < bb[0] - r || cx > bb[1] + r || cy < bb[2] - r || cy > bb[3] + r) continue;
    const pts = town.buildings[b];
    const inside = pointInPoly(cx, cy, pts);
    let bx = 0, by = 0, bd = Infinity;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length];
      const ex = c[0] - a[0], ey = c[1] - a[1];
      const l2 = ex * ex + ey * ey || 1e-9;
      const t = clamp(((cx - a[0]) * ex + (cy - a[1]) * ey) / l2, 0, 1);
      const qx = a[0] + ex * t, qy = a[1] + ey * t;
      const dist = Math.hypot(cx - qx, cy - qy);
      if (dist < bd) { bd = dist; bx = qx; by = qy; }
    }
    if (inside || bd < r) {
      hit = true;
      let nx = cx - bx, ny = cy - by;
      const nl = Math.hypot(nx, ny) || 1e-9;
      let push = r - bd;
      if (inside) { nx = -nx; ny = -ny; push = bd + r; }
      dx += nx / nl * push;
      dy += ny / nl * push;
    }
  }
  return [dx, dy, hit];
}

// --------------------------------------------------------------- playing ----

function setVeh(type) {
  player.type = type;
  player.v = Math.min(player.v, VEH[type].maxV);
  for (const key of Object.keys(rigs)) rigs[key].root.visible = key === type;
  camera.fov = VEH[type].fov;
  camera.updateProjectionMatrix();
  document.querySelectorAll('[data-v]').forEach(b => {
    b.classList.toggle('on', b.dataset.v === type);
  });
}

const VEHICLE_ORDER = ['skate', 'bike', 'car'];
function cycleVehicle(direction) {
  const current = VEHICLE_ORDER.indexOf(player.type);
  const next = (current + direction + VEHICLE_ORDER.length) % VEHICLE_ORDER.length;
  setVeh(VEHICLE_ORDER[next]);
}
const gamepadButtonState = {};

const KEYS = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'gas', w: 'gas', W: 'gas',
  ArrowDown: 'brake', s: 'brake', S: 'brake', ' ': 'brake',
};

window.addEventListener('keydown', e => {
  if (KEYS[e.key]) { input[KEYS[e.key]] = true; e.preventDefault(); }
  if (e.key === '1') setVeh('skate');
  if (e.key === '2') setVeh('bike');
  if (e.key === '3') setVeh('car');
  if (e.key === 'c' || e.key === 'C') compareSpot();
});
window.addEventListener('keyup', e => {
  if (KEYS[e.key]) input[KEYS[e.key]] = false;
});

document.querySelectorAll('[data-k]').forEach(b => {
  const on = e => { e.preventDefault(); input[b.dataset.k] = true; b.classList.add('on'); };
  const off = e => { e.preventDefault(); input[b.dataset.k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('pointerleave', off);
});
document.querySelectorAll('[data-v]').forEach(b => {
  b.addEventListener('click', () => setVeh(b.dataset.v));
});
document.querySelectorAll('[data-cmp]').forEach(b => {
  b.addEventListener('click', () => compareSpot());
});

// Drag to look round the player, wheel to zoom.
const camLook = { yaw: 0, pitch: 0.12, zoom: 1 };
let dragAt = null;
canvas.addEventListener('pointerdown', e => {
  dragAt = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
  if (hint) hint.style.opacity = '0';
});
canvas.addEventListener('pointermove', e => {
  if (!dragAt) return;
  camLook.yaw -= (e.clientX - dragAt.x) * 0.005;
  camLook.pitch = clamp(camLook.pitch + (e.clientY - dragAt.y) * 0.0032, -0.12, 0.85);
  dragAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', () => { dragAt = null; });
canvas.addEventListener('pointercancel', () => { dragAt = null; });
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  camLook.zoom = clamp(camLook.zoom * (1 + e.deltaY * 0.0012), 0.65, 1.9);
}, { passive: false });

function update(dt) {
  const nativeXboxPad = typeof window !== 'undefined' ? window.__nativeXboxGamepad : null;
  const browserPads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
    ? navigator.getGamepads()
    : [];
  const controller = readGamepadInput(
    nativeXboxPad ? [nativeXboxPad] : browserPads,
    gamepadButtonState
  );
  if (controller.comparePressed) compareSpot();
  if (controller.previousVehiclePressed) cycleVehicle(-1);
  if (controller.nextVehiclePressed) cycleVehicle(1);

  const gas = input.gas || controller.gas;
  const brake = input.brake || controller.brake;
  const steer = clamp(
    (input.right ? 1 : 0) - (input.left ? 1 : 0) + controller.steer,
    -1,
    1
  );
  if (gas || brake || Math.abs(steer) > 0.05) leaveCompare();

  if (controller.lookX || controller.lookY) {
    camLook.yaw -= controller.lookX * 2.1 * dt;
    camLook.pitch = clamp(camLook.pitch + controller.lookY * 1.4 * dt, -0.12, 0.85);
  }

  const V = VEH[player.type];
  if (gas) player.v += V.accel * dt;
  if (brake) player.v -= V.brake * dt;
  player.v -= V.drag * player.v * dt;
  player.v = clamp(player.v, 0, V.maxV);

  const fx = Math.sin(player.h), fy = Math.cos(player.h);
  player.x += fx * player.v * dt;
  player.y += fy * player.v * dt;

  // Collide with the body's front, middle and rear so long vehicles don't clip corners.
  const r = Math.max(0.3, V.w / 2);
  const offs = V.len > 2 * r ? [-V.len / 2 + r, 0, V.len / 2 - r] : [0];
  let hitAny = false;
  for (const o of offs) {
    const push = pushOut(player.x + fx * o, player.y + fy * o, r);
    if (push[2]) {
      player.x += push[0];
      player.y += push[1];
      hitAny = true;
    }
  }
  if (hitAny) player.v *= 0.5;

  player.z = groundHeight(player.x, player.y);

  const rig = rigs[player.type];
  rig.root.position.set(player.x, player.z, -player.y);
  rig.root.rotation.y = Math.PI / 2 - player.h;
  const lean = steer * Math.min(1, player.v / 4) * (player.type === 'car' ? 0.05 : 0.2);
  rig.lean.rotation.x = lerp(rig.lean.rotation.x, lean, 1 - Math.exp(-dt * 6));
  for (const w of rig.wheels) w.group.rotation.z -= (player.v / w.radius) * dt;

  const mph = Math.round(player.v * 2.237);
  hudVeh.textContent = V.name;
  hudSpeed.textContent = mph + ' mph';
}

const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
let camReady = false;

function updateCamera(dt) {
  if (compare.active) {
    const spot = compare.spot;
    const h = spot.yaw * Math.PI / 180;
    const fx = Math.sin(h), fz = -Math.cos(h);
    const gy = groundHeight(spot.x, spot.y);
    camera.position.set(spot.x, gy + 2.5, -spot.y);
    camera.lookAt(spot.x + fx * 10, gy + 2.35, -spot.y + fz * 10);
    sky.position.copy(camera.position);
    sun.position.set(spot.x + SUN_OFFSET.x, SUN_OFFSET.y, -spot.y + SUN_OFFSET.z);
    sun.target.position.set(spot.x, 0, -spot.y);
    sun.target.updateMatrixWorld();
    return;
  }
  const V = VEH[player.type];
  const dist = V.cam * camLook.zoom;
  const h = player.h + camLook.yaw;
  const fx = Math.sin(h), fz = -Math.cos(h);
  const px = player.x, pz = -player.y;

  const back = dist * (1 - camLook.pitch * 0.3);
  const up = 0.85 + dist * (0.2 + camLook.pitch * 0.6);
  const base = player.z;
  const wantPos = [px - fx * back, base + Math.max(0.65, up), pz - fz * back];
  const fhx = Math.sin(player.h), fhz = -Math.cos(player.h);
  const wantLook = [px + fhx * dist * 0.35, base + 1.05, pz + fhz * dist * 0.35];

  if (!camReady) {
    camPos.set(wantPos[0], wantPos[1], wantPos[2]);
    camTarget.set(wantLook[0], wantLook[1], wantLook[2]);
    camReady = true;
  } else {
    const k = 1 - Math.exp(-dt * 7.5);
    camPos.set(lerp(camPos.x, wantPos[0], k), lerp(camPos.y, wantPos[1], k), lerp(camPos.z, wantPos[2], k));
    const k2 = 1 - Math.exp(-dt * 11);
    camTarget.set(lerp(camTarget.x, wantLook[0], k2), lerp(camTarget.y, wantLook[1], k2),
                  lerp(camTarget.z, wantLook[2], k2));
  }
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  // Recentre the look when rolling.
  if (player.v > 1) camLook.yaw *= Math.exp(-dt * 0.9);

  sky.position.copy(camera.position);
  sun.position.set(player.x + SUN_OFFSET.x, SUN_OFFSET.y, -player.y + SUN_OFFSET.z);
  sun.target.position.set(player.x, 0, -player.y);
  sun.target.updateMatrixWorld();
}

// Start downtown, in the street, facing along it; fall back to the widest road nearest
// the OSM origin if the data has no downtown block.
function placePlayer() {
  if (town.spawn) {
    player.x = town.spawn.x;
    player.y = town.spawn.y;
    player.h = town.spawn.h;
    player.z = groundHeight(player.x, player.y);
    return;
  }
  let best = null;
  let bd = Infinity;
  for (const r of town.roads) {
    const width = roadWidth(r);
    if (width < 9 || r.pts.length < 3) continue;
    for (let i = 1; i < r.pts.length - 1; i++) {
      const d = Math.hypot(r.pts[i][0], r.pts[i][1]);
      if (d < bd) { bd = d; best = { road: r, i }; }
    }
  }
  if (!best) {
    player.x = 0;
    player.y = 0;
    player.h = 0;
    return;
  }
  const a = best.road.pts[best.i - 1];
  const b = best.road.pts[best.i + 1];
  player.x = best.road.pts[best.i][0];
  player.y = best.road.pts[best.i][1];
  player.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
  player.z = groundHeight(player.x, player.y);
}

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - (last || t)) / 1000);
  last = t;
  try {
    update(dt);
    updateCamera(dt);
    renderer.render(scene, camera);
  } catch (err) {
    hudVeh.textContent = 'Game error: ' + err.message;
    throw err;
  }
  requestAnimationFrame(frame);
}

hudVeh.textContent = 'Building the town…';
hudSpeed.textContent = '';

fetch('town.json')
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then(data => {
    buildWorld(data);
    placePlayer();
    setVeh('skate');
    loadCars().then(() => {
      installPlayerCar();
      placeCars();
    }).catch(err => {
      hudSpeed.textContent = 'Cars: ' + err.message;
    });
    requestAnimationFrame(frame);
    if (hint) setTimeout(() => { hint.style.opacity = '0'; }, 9000);
  })
  .catch(err => {
    hudVeh.textContent = 'Could not load the town map: ' + err.message;
  });
