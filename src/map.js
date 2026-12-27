// Level building blocks: axis-aligned boxes with world-space texture tiling (the brushwork look),
// placed models, trees, grass, signs, and the walking grid used by bots and the monster.
import * as THREE from 'three';
import { mat, tex, canvasTex, model, sizes } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';

export const HALF = 95; // playable half-size in metres
let batches = new Map(), group, trees = [], flat = [], seed = 7;
export let solids = []; // {x0,x1,y0,y1,z0,z1,surf}
export let lights = []; // {x,y,z,color,power}: the nearest few get real lights
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function beginMap(scene) { batches = new Map(); solids = []; lights = []; trees = []; flat = []; seed = 7; group = new THREE.Group(); scene.add(group); return group; }
const SURF = { grass: 'grass', dirt: 'grass', planks: 'wood', planks2: 'wood', wood: 'wood', ply: 'wood', corr: 'metal', shutter: 'metal', metal: 'metal', metal2: 'metal', rust: 'metal', carpet: 'carpet' };
export function addSolid(x, y, z, w, h, d, surf = 'concrete', nav = true) {
  const c = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y + h / 2, z).setFriction(0.8).setCollisionGroups(GROUP.static)), s = { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h, z0: z - d / 2, z1: z + d / 2 };
  owners.set(c.handle, { type: 'world', surf }); if (nav) solids.push(s); return { c, s };
}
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
export function box(name, x, y, z, w, h, d, { color = 0xffffff, scale = 2.6, solid = true, ...extra } = {}) {
  pushBox(mat(name, color, Object.keys(extra).length ? extra : undefined), x, y, z, w, h, d, scale);
  if (!solid) return;
  addSolid(x, y, z, w, h, d, SURF[name] || 'concrete'); if (y <= 0 && y + h < 0.5 && name !== 'grass' || y <= 0 && h > 0.5 && name !== 'grass') flat.push([x, z, w, d]);
}
// A wall along x or z with rectangular openings [{at, w, y0, y1}] measured from the wall centre.
export function wall(name, axis, x, z, len, h, t, holes = [], y = 0, o = {}) {
  const put = (c, w, y0, hh) => { if (w > 0.01 && hh > 0.01) (axis === 'x' ? box(name, x + c, y + y0, z, w, hh, t, o) : box(name, x, y + y0, z + c, t, hh, w, o)); };
  let cur = -len / 2;
  for (const q of [...holes].sort((a, b) => a.at - b.at)) {
    const a = q.at - q.w / 2, b = q.at + q.w / 2;
    put((cur + a) / 2, a - cur, 0, h);
    put(q.at, q.w, 0, q.y0 || 0);
    put(q.at, q.w, q.y1, h - q.y1);
    if (q.glass) {
      const g = mat('metal2', 0x8fa8b4, { transparent: true, opacity: 0.32, metalness: 0.2, roughness: 0.08, roughnessMap: null, normalMap: null, map: null, envMapIntensity: 1.6 });
      const fr = (o, a, b, c, e) => (axis === 'x' ? box('metal2', x + q.at + a, y + b, z, c, e, 0.12, { color: 0x3a3f44, solid: false }) : box('metal2', x, y + b, z + q.at + a, 0.12, e, c, { color: 0x3a3f44, solid: false })); fr(0, 0, q.y0, q.w, 0.07); fr(0, 0, q.y1 - 0.07, q.w, 0.07); fr(0, -q.w / 2 + 0.035, q.y0, 0.07, q.y1 - q.y0); fr(0, q.w / 2 - 0.035, q.y0, 0.07, q.y1 - q.y0); fr(0, 0, q.y0, 0.05, q.y1 - q.y0);
      const cx = axis === 'x' ? x + q.at : x, cz = axis === 'x' ? z : z + q.at;
      pushBox(g, cx, y + q.y0, cz, axis === 'x' ? q.w : 0.04, q.y1 - q.y0, axis === 'x' ? 0.04 : q.w, 3);
      addSolid(cx, y + q.y0, cz, axis === 'x' ? q.w : 0.06, q.y1 - q.y0, axis === 'x' ? 0.06 : q.w, 'glass');
    }
    cur = b;
  }
  put((cur + len / 2) / 2, len / 2 - cur, 0, h);
}
export function stairs(name, x, z, dx, dz, w, rise, y = 0) {
  const n = Math.round(rise / 0.25), T = 0.36, pts = [];
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * (rise / n), sx = dx ? T : w, sz = dz ? T : w, cx = x + dx * i * T, cz = z + dz * i * T;
    box(name, cx, y, cz, sx, h, sz, { solid: false });
    solids.push({ x0: cx - sx / 2, x1: cx + sx / 2, y0: y, y1: y + h, z0: cz - sz / 2, z1: cz + sz / 2, surf: 'concrete' });
  }
  // what you walk on is a smooth ramp along the step edges, so feet never catch
  for (const [a, h] of [[-1.5 * T, 0], [(n - 1.5) * T, rise], [(n - 0.5) * T, rise], [(n - 0.5) * T, 0]]) for (const s of [-w / 2, w / 2]) pts.push(x + dx * a + (dx ? 0 : s), y + h, z + dz * a + (dz ? 0 : s));
  const c = world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(pts)).setFriction(0.8).setCollisionGroups(GROUP.static)); owners.set(c.handle, { type: 'world', surf: 'concrete' });
}


// A model standing on y. yaw in quarter turns keeps its box collider exact.
export function put(name, x, y, z, { yaw = 0, scale = 1, solid = true, pitch = 0 } = {}) {
  const m = model(name), [w, h, d] = sizes[name].map((v) => v * scale), t = Math.abs(Math.sin(yaw)) > 0.5; m.position.set(x, y, z); m.rotation.set(pitch, yaw, 0, 'YXZ'); m.scale.setScalar(scale); group.add(m); if (solid) m.userData.col = addSolid(x, y, z, t ? d : w, h, t ? w : d, /chair|crate|bench|table|cabinet|desk|sofa/.test(name) ? 'wood' : 'metal'); return m;
}
export function add(mesh, x, y, z, yaw = 0) { mesh.position.set(x, y, z); mesh.rotation.y = yaw; group.add(mesh); return mesh; }
// Text on a flat board, facing +z before yaw.
export function sign(text, x, y, z, yaw, w, h, { bg = '#1d2a44', fg = '#f2efe4', glow = 0, font = 'Arial', size = 0.62 } = {}) {
  const W = 512, H = Math.max(32, Math.round((W * h) / w)), lines = text.split('\n'), t = canvasTex(W, H, (c) => { if (bg) { c.fillStyle = bg; c.fillRect(0, 0, W, H); } c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = (H / lines.length) * size; c.font = `bold ${s}px ${font}`; const m = Math.max(...lines.map((l) => c.measureText(l).width)); if (m > W * 0.92) c.font = `bold ${(s *= (W * 0.92) / m)}px ${font}`; lines.forEach((l, i) => c.fillText(l, W / 2, (H * (i + 0.5)) / lines.length)); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: !bg, emissive: glow ? 0xffffff : 0, emissiveMap: glow ? t : null, emissiveIntensity: glow })); return add(m, x, y, z, yaw);
}
export const lamp = (x, y, z, color = 0xffd9a0, power = 30, bulb = true) => { const l = { x, y, z, color, power, k: 1 }; lights.push(l); if (bulb) { l.mesh = add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(4) })), x, y, z); } return l; };
export function streetLamp(x, z, yaw = 0, on = true) { put('street_lamp_01', x, 0, z, { yaw, scale: 1.5, solid: false }); addSolid(x, 0, z, 0.25, 5, 0.25, 'metal'); return on ? lamp(x, 5.25, z, 0xffc07a, 70) : null; }
export function tree(x, z, s = 1, solid = true) { trees.push([x, z, s]); if (!solid) return; const c = world.createCollider(RAPIER.ColliderDesc.cylinder(3, 0.3).setTranslation(x, 3, z).setCollisionGroups(GROUP.static)); owners.set(c.handle, { type: 'world', surf: 'wood' }); solids.push({ x0: x - 0.4, x1: x + 0.4, y0: 0, y1: 6, z0: z - 0.4, z1: z + 0.4 }); }
export function borders(wallTex = 'concwall', h = 5.5) {
  for (const s of [-1, 1]) {
    if (h) { box(wallTex, 0, 0, s * (HALF + 1), 2 * HALF + 4, h, 1.2, { scale: 4 }); box(wallTex, s * (HALF + 1), 0, 0, 1.2, h, 2 * HALF, { scale: 4 }); }
    for (const [x, z, w, d] of [[0, s * HALF, 2 * HALF, 0.5], [s * HALF, 0, 0.5, 2 * HALF]]) world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, 40, d / 2).setTranslation(x, 45, z).setCollisionGroups(GROUP.static));
  }
}
const camera = { value: new THREE.Vector3() }, clock = { value: 0 }; let tuft;
export function windFrame(cam, t) { camera.value.copy(cam); clock.value = t; }
// Trees are photographed models on cards that turn to face you, in two different views.
function plantTrees() {
  for (let k = 0; k < 3; k++) {
    const list = trees.filter((_, i) => i % 3 === k); if (!list.length) continue; const t = tex['tree' + k], g = new THREE.PlaneGeometry(12, 12); g.translate(0, 5.85, 0); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6);
    const chunk = 'vec3 b=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 f=normalize(cam.xz-b.xz+vec2(.0001));float sc=length(instanceMatrix[0].xyz);float sway=sin(clk*1.1+b.x)*.012*position.y;vec3 transformed=vec3((position.x+sway)*f.y,position.y,-(position.x+sway)*f.x);', fix = (s) => { s.uniforms.cam = camera; s.uniforms.clk = clock; s.vertexShader = 'uniform vec3 cam;uniform float clk;\n' + s.vertexShader.replace('#include <begin_vertex>', chunk).replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x=vMapUv.x*.5+(fract(instanceMatrix[3].x*.37)>.5?.5:0.);\n#endif'); };
    const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, roughness: 1, envMapIntensity: 0.5, color: 0xd0d0d0, side: THREE.DoubleSide }), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.45 }); m.onBeforeCompile = fix; dm.onBeforeCompile = fix;
    const inst = new THREE.InstancedMesh(g, m, list.length), M = new THREE.Matrix4(); list.forEach(([x, z, s], i) => { M.makeScale(s, s, s).setPosition(x, 0, z); inst.setMatrixAt(i, M); }); inst.customDepthMaterial = dm; inst.castShadow = true; inst.frustumCulled = false; group.add(inst);
  }
}
// Grass blades live in a small square that wraps around the camera; a painted mask keeps them off floors.
function plantGrass(count, color) {
  const S = 1024, k = S / (2 * HALF), mask = canvasTex(S, S, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = '#000'; for (const [x, z, w, d] of flat) c.fillRect((x - w / 2 + HALF) * k - 1, (z - d / 2 + HALF) * k - 1, w * k + 2, d * k + 2); }); mask.flipY = false; mask.colorSpace = THREE.NoColorSpace; mask.generateMipmaps = false; mask.minFilter = THREE.LinearFilter;
  tuft ||= canvasTex(128, 128, (c) => { for (let i = 0; i < 46; i++) { const x = 10 + Math.random() * 108, h = 30 + Math.random() * 90, b = (Math.random() - 0.5) * 50, l = 34 + Math.random() * 22; c.strokeStyle = `hsl(${62 + Math.random() * 26},${22 + Math.random() * 14}%,${l}%)`; c.lineWidth = 1.4 + Math.random() * 1.6; c.beginPath(); c.moveTo(x, 128); c.quadraticCurveTo(x, 128 - h * 0.6, x + b, 128 - h); c.stroke(); } });
  const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let q = 0; q < 2; q++) { const a = q * 1.57, o = p.length / 3; for (const [x, y] of [[-0.26, 0], [0.26, 0], [0.26, 0.24], [-0.26, 0.24]]) { p.push(x * Math.cos(a), y, x * Math.sin(a)); u.push(x > 0 ? 1 : 0, y ? 1 : 0); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const m = new THREE.MeshStandardMaterial({ map: tuft, color, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.5 }); m.onBeforeCompile = (s) => { s.uniforms.cam = camera; s.uniforms.clk = clock; s.uniforms.mask = { value: mask }; s.vertexShader = 'uniform vec3 cam;uniform float clk;uniform sampler2D mask;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 o=instanceMatrix[3].xyz;vec2 w=mod(o.xz-cam.xz,44.)-22.+cam.xz;float far=smoothstep(21.,13.,length(w-cam.xz));float on=step(.6,texture2D(mask,(w+${HALF}.)/${2 * HALF}.).r);float hh=.55+.6*fract(o.x*7.3);vec3 transformed=position*far*on*hh;transformed.x+=sin(clk*1.7+w.x*.6+w.y*.4)*.05*uv.y;transformed.xz+=w-o.xz;`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  const inst = new THREE.InstancedMesh(g, m, count), M = new THREE.Matrix4(); for (let i = 0; i < count; i++) { M.makeTranslation(rnd() * 44, 0.02, rnd() * 44); inst.setMatrixAt(i, M); } inst.frustumCulled = false; inst.receiveShadow = true; group.add(inst);
}
export function finishMap({ grass = 0, tint = 0xffffff } = {}) {
  for (const [m, b] of batches) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i);
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = !m.transparent && m.map !== tex.grass; group.add(mesh);
  }
  plantTrees(); if (grass) plantGrass(grass, tint); buildNav();
}

// ---------- navigation: a flat grid good enough for bots and the monster ----------
const CELL = 1.25, N = Math.ceil((2 * HALF) / CELL);
let blocked;
const idx = (x, z) => z * N + x;
const toCell = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
const toWorld = (c) => (c + 0.5) * CELL - HALF;
export function buildNav() {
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
