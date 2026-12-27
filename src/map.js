// The construct-style map. Everything is axis-aligned boxes with world-space texture tiling,
// which is what gives it the brushwork look.
import * as THREE from 'three';
import { mat, tex, canvasTex } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';

export const HALF = 95; // playable half-size in metres
const batches = new Map();
export const solids = []; // {x0,x1,y0,y1,z0,z1,surf}
const SURF = { grass: 'grass', dirt: 'grass', planks: 'wood', planks2: 'wood', ply: 'wood', corr: 'metal', shutter: 'metal', box: 'metal', metal: 'metal', metal2: 'metal', rust: 'metal' };

function pushBox(material, x, y, z, w, h, d, scale) {
  let b = batches.get(material);
  if (!b) batches.set(material, b = { p: [], n: [], u: [], i: [] });
  const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2];
  const face = (pts, n, uv) => {
    const o = b.p.length / 3;
    pts.forEach((p) => { b.p.push(...p); b.n.push(...n); b.u.push(uv(p)[0] / scale, uv(p)[1] / scale); });
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const [a, A] = X, [c, C] = Y, [e, E] = Z;
  face([[a, C, E], [A, C, E], [A, C, e], [a, C, e]], [0, 1, 0], (p) => [p[0], -p[2]]);
  if (y > 0.05) face([[a, c, e], [A, c, e], [A, c, E], [a, c, E]], [0, -1, 0], (p) => [p[0], p[2]]);
  face([[a, c, E], [A, c, E], [A, C, E], [a, C, E]], [0, 0, 1], (p) => [p[0], p[1]]);
  face([[A, c, e], [a, c, e], [a, C, e], [A, C, e]], [0, 0, -1], (p) => [-p[0], p[1]]);
  face([[A, c, E], [A, c, e], [A, C, e], [A, C, E]], [1, 0, 0], (p) => [-p[2], p[1]]);
  face([[a, c, e], [a, c, E], [a, C, E], [a, C, e]], [-1, 0, 0], (p) => [p[2], p[1]]);
}
// x,z = centre, y = bottom
export function box(name, x, y, z, w, h, d, { color = 0xffffff, scale = 2.6, solid = true } = {}) {
  pushBox(mat(name, color), x, y, z, w, h, d, scale);
  if (!solid) return;
  const c = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setFriction(0.8).setCollisionGroups(GROUP.static));
  owners.set(c.handle, { type: 'world', surf: SURF[name] || 'concrete' });
  solids.push({ x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2 });
}
// A wall along x or z with rectangular openings [{at, w, y0, y1}] measured from the wall centre.
function wall(name, axis, x, z, len, h, t, holes = [], y = 0, o = {}) {
  const put = (c, w, y0, hh) => { if (w > 0.01 && hh > 0.01) (axis === 'x' ? box(name, x + c, y + y0, z, w, hh, t, o) : box(name, x, y + y0, z + c, t, hh, w, o)); };
  let cur = -len / 2;
  for (const q of [...holes].sort((a, b) => a.at - b.at)) {
    const a = q.at - q.w / 2, b = q.at + q.w / 2;
    put((cur + a) / 2, a - cur, 0, h);
    put(q.at, q.w, 0, q.y0 || 0);
    put(q.at, q.w, q.y1, h - q.y1);
    if (q.glass) {
      const g = mat('metal2', 0x9fb4c0, { transparent: true, opacity: 0.45 });
      const cx = axis === 'x' ? x + q.at : x, cz = axis === 'x' ? z : z + q.at;
      pushBox(g, cx, y + q.y0, cz, axis === 'x' ? q.w : 0.04, q.y1 - q.y0, axis === 'x' ? 0.04 : q.w, 3);
      const c = world.createCollider(RAPIER.ColliderDesc.cuboid(axis === 'x' ? q.w / 2 : 0.03, (q.y1 - q.y0) / 2, axis === 'x' ? 0.03 : q.w / 2).setTranslation(cx, y + (q.y0 + q.y1) / 2, cz).setCollisionGroups(GROUP.static));
      owners.set(c.handle, { type: 'world', surf: 'glass' });
      solids.push({ x0: cx - 0.1, x1: cx + 0.1, y0: y + q.y0, y1: y + q.y1, z0: cz - 0.1, z1: cz + 0.1 });
    }
    cur = b;
  }
  put((cur + len / 2) / 2, len / 2 - cur, 0, h);
}
function stairs(name, x, z, dx, dz, w, rise, y = 0) {
  const n = Math.round(rise / 0.25);
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * (rise / n);
    box(name, x + dx * i * 0.36, y, z + dz * i * 0.36, dx ? 0.36 : w, h, dz ? 0.36 : w);
  }
}

export function buildMap(scene) {
  // ground
  box('grass', 0, -2, 0, 420, 2, 420, { scale: 3.2 });
  box('concfloor', 0, 0, 0, 46, 0.08, 34, { scale: 3.5 });
  for (const s of [-1, 1]) { box('concwall', 0, 0, s * 17.1, 46.4, 0.22, 0.3); box('concwall', s * 23.1, 0, 0, 0.3, 0.22, 34); }
  // road
  box('asphalt', 0, 0, 34, 190, 0.05, 9, { scale: 5 });
  box('asphalt', 40, 0, -8, 8, 0.05, 75, { scale: 5 });
  for (let i = -90; i < 90; i += 7) box('paint', i, 0.05, 34, 3, 0.012, 0.16, { color: 0xd8d2b8, solid: false });

  // white building with an open ground floor and a roof you can reach
  const W = { x: -52, z: -10, w: 26, d: 20, h: 4.4 };
  box('ftile', W.x, 0, W.z, W.w, 0.12, W.d, { scale: 2.4 });
  for (let f = 0; f < 3; f++) {
    const y = f * W.h, win = (at) => ({ at, w: 2.6, y0: 1.1, y1: 3.2, glass: true });
    const door = { at: 0, w: 3.2, y0: 0, y1: 2.9 };
    wall('plaster', 'z', W.x + W.w / 2, W.z, W.d, W.h, 0.4, f ? [win(-6), win(0), win(6)] : [win(-6), door, win(6)], y);
    wall('plaster', 'z', W.x - W.w / 2, W.z, W.d, W.h, 0.4, [win(-6), win(6)], y);
    wall('plaster', 'x', W.x, W.z - W.d / 2, W.w - 0.4, W.h, 0.4, [win(-8), win(0), win(8)], y);
    wall('plaster', 'x', W.x, W.z + W.d / 2, W.w - 0.4, W.h, 0.4, f ? [win(-8), win(0), win(8)] : [win(-8), { at: 4, w: 2.4, y0: 0, y1: 2.9 }], y);
    if (f < 2) box('concfloor', W.x, y + W.h - 0.3, W.z, W.w - 0.4, 0.3, W.d - 0.4);
    box('concwall', W.x, y + W.h - 0.25, W.z + W.d / 2 + 0.28, W.w + 0.6, 0.3, 0.2, { solid: false });
    box('concwall', W.x + W.w / 2 + 0.28, y + W.h - 0.25, W.z, 0.2, 0.3, W.d + 0.6, { solid: false });
  }
  box('concfloor', W.x, 13.2, W.z, W.w + 0.6, 0.35, W.d + 0.6);
  for (const s of [-1, 1]) { box('plaster', W.x, 13.55, W.z + s * (W.d / 2 + 0.1), W.w + 0.6, 0.8, 0.3); }
  box('plaster', W.x + W.w / 2 + 0.1, 13.55, W.z, 0.3, 0.8, W.d);
  for (const [i, j] of [[-6, 0], [6, 0]]) box('plaster', W.x + i, 0.12, W.z + j, 0.8, 4, 0.8);
  // outside stair up the back
  stairs('concwall', W.x + W.w / 2 - 1, W.z - W.d / 2 - 1.5, -1, 0, 2.2, 6.6);
  box('concfloor', W.x - 11.7, 6.3, W.z - W.d / 2 - 2.6, 5, 0.3, 4.6);
  stairs('concwall', W.x - 9, W.z - W.d / 2 - 3.8, 1, 0, 2.2, 7, 6.6);
  box('concfloor', W.x + 3, 13.2, W.z - W.d / 2 - 2, 4, 0.35, 5);

  // warehouse, open to the west
  const H = { x: 68, z: -14, w: 30, d: 24, h: 9 };
  box('concfloor', H.x, 0, H.z, H.w, 0.1, H.d, { scale: 4 });
  wall('corr', 'z', H.x - H.w / 2, H.z, H.d, H.h, 0.3, [{ at: 0, w: 12, y0: 0, y1: 6 }]);
  wall('corr', 'z', H.x + H.w / 2, H.z, H.d, H.h, 0.3, [{ at: 7, w: 2, y0: 0, y1: 2.8 }]);
  wall('corr', 'x', H.x, H.z - H.d / 2, H.w, H.h, 0.3);
  wall('corr', 'x', H.x, H.z + H.d / 2, H.w, H.h, 0.3, [{ at: 8, w: 3, y0: 0, y1: 3 }]);
  box('shutter', H.x, H.h, H.z, H.w + 1.2, 0.3, H.d + 1.2, { scale: 3 });
  for (const i of [-8, 0, 8]) for (const j of [-7, 7]) box('metal', H.x + i, 0.1, H.z + j, 0.35, 8.9, 0.35, { scale: 1 });
  box('rust', 76, 0.1, -22.5, 6, 2.6, 2.5); box('metal2', 76, 2.7, -22.5, 6, 2.6, 2.5); box('metal2', 60, 0.1, -23, 6, 2.6, 2.5);

  // brick flats to the north, solid, with painted-on dark windows
  const flats = (name, x, z, w, d, h) => {
    box(name, x, 0, z, w, h, d, { scale: 2.2 });
    box('concwall', x, h, z, w + 0.5, 0.5, d + 0.5);
    for (let y = 1.4; y < h - 2; y += 3.4) for (let i = -w / 2 + 2.2; i < w / 2 - 1; i += 3.6) {
      box('metal2', x + i, y, z + d / 2 + 0.02, 1.5, 1.8, 0.06, { color: 0x4a5560, solid: false });
      box('concwall', x + i, y - 0.15, z + d / 2 + 0.06, 1.8, 0.15, 0.2, { solid: false });
    }
  };
  flats('brick', -18, -68, 34, 14, 17); flats('brick2', 20, -72, 26, 14, 12); flats('brick', 78, -66, 24, 16, 20);

  // dark concrete tunnel to the south
  for (const s of [-1, 1]) box('concwall', -40, 0, 58 + s * 4, 44, 4, 0.6);
  box('concwall', -40, 4, 58, 44, 0.6, 8.6); box('grass', -40, 4.6, 58, 44, 0.4, 8.6);
  wall('concwall', 'z', -61.7, 58, 7.4, 4, 0.6, [{ at: 0, w: 3, y0: 0, y1: 2.8 }]);

  // painted build walls
  [0x9c2f2a, 0x2f5f9c, 0x3c8a45, 0xd2cf49, 0xe6e6e2, 0x3a3a3c].forEach((c, i) => box('paint', 18 + i * 7, 0, 62, 7, 7, 0.8, { color: c, scale: 4 }));
  // ramps and blocks to climb
  box('concwall', -14, 0, -36, 9, 1.4, 6); box('concwall', -8, 0, -36, 3, 2.8, 6); box('concwall', -3, 0, -36, 7, 4.2, 6);
  stairs('concwall', -24.4, -36, 1, 0, 3, 1.25);
  // shallow pool with a raised rim
  for (const s of [-1, 1]) { box('tiles', 24, 0, -40 + s * 6.2, 18.8, 0.7, 0.4); box('tiles', 24 + s * 9.2, 0, -40, 0.4, 0.7, 12); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshLambertMaterial({ color: 0x3f6f78, transparent: true, opacity: 0.72 }));
  water.rotation.x = -Math.PI / 2; water.position.set(24, 0.5, -40); scene.add(water);
  box('tiles', 24, 0.0, -40, 18, 0.06, 12, { color: 0x9fc4c8 });

  // edge of the map: banks, wall and invisible blockers
  for (const s of [-1, 1]) {
    box('concwall', 0, 0, s * (HALF + 1), 2 * HALF + 4, 5.5, 1.2, { scale: 4 });
    box('concwall', s * (HALF + 1), 0, 0, 1.2, 5.5, 2 * HALF, { scale: 4 });
    for (const [x, z, w, d] of [[0, s * HALF, 2 * HALF, 0.5], [s * HALF, 0, 0.5, 2 * HALF]]) {
      world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, 40, d / 2).setTranslation(x, 45, z).setCollisionGroups(GROUP.static));
    }
  }
  for (const [m, b] of batches) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    g.setIndex(b.i);
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true; mesh.castShadow = !m.transparent && m.map !== tex.grass;
    scene.add(mesh);
  }
  trees(scene);
  buildNav();
}

function trees(scene) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = canvasTex(256, 384, (c, w, h) => {
    c.fillStyle = '#4a3b2a'; c.beginPath(); c.moveTo(118, h); c.lineTo(138, h); c.lineTo(131, 120); c.lineTo(125, 120); c.fill();
    for (let i = 0; i < 2600; i++) {
      const y = 20 + rnd() * 270, r = 105 * Math.sin(Math.PI * Math.min(1, (y + 25) / 330)) ** 0.8;
      const x = w / 2 + (rnd() + rnd() - 1) * r, l = 16 + rnd() * 18 - (y / 300) * 6;
      c.fillStyle = `hsl(${78 + rnd() * 22},${28 + rnd() * 14}%,${l}%)`;
      c.beginPath(); c.ellipse(x, y, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 7); c.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
  const g = new THREE.PlaneGeometry(8, 12); g.translate(0, 6, 0);
  // light both sides like a flat sprite
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  const spots = [];
  for (let i = 0; i < 150; i++) { const a = rnd() * 7, r = 106 + rnd() * 40; spots.push([Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 1.1 + rnd() * 0.8]); }
  for (const p of [[-70, 20], [-80, -50], [-75, 75], [10, 50], [85, 50], [50, -45], [-30, 22], [55, 48], [-88, 0], [0, 80], [70, 78], [-45, -45]]) {
    spots.push([p[0], p[1], 0.8 + rnd() * 0.3]);
    const c = world.createCollider(RAPIER.ColliderDesc.cylinder(3, 0.3).setTranslation(p[0], 3, p[1]).setCollisionGroups(GROUP.static));
    owners.set(c.handle, { type: 'world', surf: 'wood' });
    solids.push({ x0: p[0] - 0.4, x1: p[0] + 0.4, y0: 0, y1: 6, z0: p[1] - 0.4, z1: p[1] + 0.4 });
  }
  const inst = new THREE.InstancedMesh(g, m, spots.length * 2), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, z, s], i) => { for (let k = 0; k < 2; k++) { q.setFromAxisAngle(up, x + k * Math.PI / 2); M.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s)); inst.setMatrixAt(i * 2 + k, M); } });
  inst.castShadow = true; inst.frustumCulled = false; scene.add(inst);
}

// ---------- navigation: a flat grid good enough for bots and the monster ----------
const CELL = 1.25, N = Math.ceil((2 * HALF) / CELL);
let blocked;
const idx = (x, z) => z * N + x;
const toCell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
const toWorld = (c) => (c + 0.5) * CELL - HALF;
function buildNav() {
  blocked = new Uint8Array(N * N);
  const R = 0.55;
  for (const s of solids) {
    if (s.y1 < 0.45 || s.y0 > 1.9) continue;
    for (let z = toCell(s.z0 - R); z <= toCell(s.z1 + R); z++) for (let x = toCell(s.x0 - R); x <= toCell(s.x1 + R); x++) {
      const wx = toWorld(x), wz = toWorld(z);
      if (wx > s.x0 - R && wx < s.x1 + R && wz > s.z0 - R && wz < s.z1 + R) blocked[idx(x, z)] = 1;
    }
  }
}
export const isFree = (x, z) => Math.abs(x) < HALF - 1 && Math.abs(z) < HALF - 1 && !blocked[idx(toCell(x), toCell(z))];
function nearestFree(cx, cz) {
  for (let r = 0; r < 14; r++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
    if (Math.max(Math.abs(x), Math.abs(z)) !== r) continue;
    const X = cx + x, Z = cz + z;
    if (X >= 0 && Z >= 0 && X < N && Z < N && !blocked[idx(X, Z)]) return [X, Z];
  }
  return [cx, cz];
}
function lineFree(x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.5);
  for (let i = 1; i <= n; i++) if (!isFree(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)) return false;
  return true;
}
// A* with string pulling. Returns [[x,z],...]
export function findPath(ax, az, bx, bz) {
  if (lineFree(ax, az, bx, bz)) return [[bx, bz]];
  const [sx, sz] = nearestFree(toCell(ax), toCell(az)), [gx, gz] = nearestFree(toCell(bx), toCell(bz));
  const g = new Float32Array(N * N).fill(Infinity), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
  const heap = [], push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break;[heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (;;) { let k = 2 * c + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[c][0] <= heap[k][0]) break;[heap[k], heap[c]] = [heap[c], heap[k]]; c = k; } } return t; };
  const goal = idx(gx, gz); g[idx(sx, sz)] = 0; push(0, idx(sx, sz));
  while (heap.length) {
    const [, i] = pop(); if (i === goal) break; if (closed[i]) continue; closed[i] = 1;
    const x = i % N, z = (i / N) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const X = x + dx, Z = z + dz;
      if (X < 0 || Z < 0 || X >= N || Z >= N || blocked[idx(X, Z)]) continue;
      if (dx && dz && (blocked[idx(X, z)] || blocked[idx(x, Z)])) continue;
      const j = idx(X, Z), c = g[i] + (dx && dz ? 1.414 : 1);
      if (c < g[j]) { g[j] = c; from[j] = i; push(c + Math.hypot(X - gx, Z - gz), j); }
    }
  }
  if (from[goal] < 0) return [[bx, bz]];
  const raw = []; for (let i = goal; i >= 0; i = from[i]) raw.push([toWorld(i % N), toWorld((i / N) | 0)]); raw.reverse();
  const out = []; let cx = ax, cz = az, k = 0;
  while (k < raw.length) { let far = k; for (let j = Math.min(raw.length - 1, k + 40); j > k; j--) if (lineFree(cx, cz, ...raw[j])) { far = j; break; } out.push(raw[far]);[cx, cz] = raw[far]; k = far + 1; }
  return out;
}
export function randomSpot(cx = 0, cz = 0, r = 60) {
  for (let i = 0; i < 60; i++) { const x = cx + (Math.random() * 2 - 1) * r, z = cz + (Math.random() * 2 - 1) * r; if (isFree(x, z)) return [x, z]; }
  return [0, 0];
}
