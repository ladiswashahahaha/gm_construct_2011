// Loads the people built by tools/build-people.py and assembles skinned characters from them.
import * as THREE from 'three';
import { url } from './assets.js';
let meta, bin, skinA, skinB, skinN, hairTex, folds; const geoCache = new Map();
const img = (p) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + p)); i.src = url(p); });
const pixels = (i) => { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; };
export async function loadPeople() {
  const [m, b, a, d, n, w] = await Promise.all([fetch(url('assets/people/people.json')).then((r) => r.json()), fetch(url('assets/people/people.bin')).then((r) => r.arrayBuffer()), img('assets/people/skin_a.png'), img('assets/people/skin_b.png'), img('assets/people/skin_n.jpg'), img('assets/people/folds_n.jpg')]);
  meta = m; bin = b; skinA = pixels(a); skinB = pixels(d); skinN = new THREE.Texture(n); skinN.needsUpdate = true; folds = new THREE.Texture(w); folds.wrapS = folds.wrapT = THREE.RepeatWrapping; folds.needsUpdate = true;
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = 90 + Math.random() * 165; x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 0.6 + Math.random() * 0.9, 0, 7); x.fill(); }
  hairTex = new THREE.CanvasTexture(c); hairTex.wrapS = hairTex.wrapT = THREE.RepeatWrapping; hairTex.repeat.set(9, 9);
}
export const variant = (n) => meta.variants.find((v) => v.name === n) || meta.variants[0];
export const BONE_NAMES = () => meta.bones; export const PARENT_OF = () => meta.parent;
export function geometry(v, part) {
  const k = v.name + part; if (geoCache.has(k)) return geoCache.get(k);
  const p = meta.parts[part], n = p.n, g = new THREE.BufferGeometry(), S = 1 / meta.scale, f = (a, s) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * s; return new THREE.BufferAttribute(o, 3); };
  g.setAttribute('position', f(new Int16Array(bin, v.pos[part], n * 3), S)); g.setAttribute('normal', f(new Int8Array(bin, v.nrm[part], n * 3), 1 / 127)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bin, p.uv, n * 2), 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(bin, p.joints, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(bin, p.weights, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.index, p.i), 1));
  if (v.morph[part]) { g.morphAttributes.position = v.morph[part].map((o) => f(new Int16Array(bin, o, n * 3), S)); g.morphTargetsRelative = true; }
  geoCache.set(k, g); return g;
}
// short hair: stacked shells of the scalp with a strand texture that thins out toward the tips
export function hairGeometry(v, len = 0.022, layers = 9) {
  const k = `${v.name}hair${len}`;  if (geoCache.has(k)) return geoCache.get(k); const b = geometry(v, 'hair'), n = b.attributes.position.count, P = b.attributes.position, Q = b.attributes.normal, g = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], si = [], sw = [], lay = [], ix = [], bi = b.index.array, mo = b.morphAttributes.position.map(() => []);
  const cnt = new Map(), edge = new Float32Array(n).fill(1); for (let t = 0; t < bi.length; t += 3) for (const [a, c] of [[0, 1], [1, 2], [2, 0]]) { const q = [bi[t + a], bi[t + c]].sort((x, y) => x - y).join(); cnt.set(q, (cnt.get(q) || 0) + 1); } for (const [q, c] of cnt) if (c === 1) for (const i of q.split(',')) edge[i] = 0; let top = -9; for (let i = 0; i < n; i++) top = Math.max(top, P.getY(i));
  for (let l = 0; l < layers; l++) { const t = l / (layers - 1); for (let i = 0; i < n; i++) { const h = Math.min(1, Math.max(0.12, 1 - (top - P.getY(i)) * 5.5)), d = 0.0015 + len * h * t; pos.push(P.getX(i) + Q.getX(i) * d, P.getY(i) + Q.getY(i) * d - len * t * t * 0.25 * h, P.getZ(i) + Q.getZ(i) * d); nor.push(Q.getX(i), Q.getY(i), Q.getZ(i)); uv.push(b.attributes.uv.getX(i) , b.attributes.uv.getY(i)); for (let j = 0; j < 4; j++) { si.push(b.attributes.skinIndex.array[i * 4 + j]); sw.push(b.attributes.skinWeight.array[i * 4 + j]); } lay.push(t, edge[i]); mo.forEach((a, m) => { const s = b.morphAttributes.position[m]; a.push(s.getX(i), s.getY(i), s.getZ(i)); }); } for (const i of bi) ix.push(i + l * n); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true)); g.setAttribute('layer', new THREE.Float32BufferAttribute(lay, 2)); g.setIndex(ix); g.morphAttributes.position = mo.map((a) => new THREE.Float32BufferAttribute(a, 3)); g.morphTargetsRelative = true; geoCache.set(k, g); return g;
}
export function hairMaterial(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.strand = { value: hairTex }; s.vertexShader = 'attribute vec2 layer;varying vec2 vL;varying vec2 vH;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvL=layer;vH=uv*9.;'); s.fragmentShader = 'uniform sampler2D strand;varying vec2 vL;varying vec2 vH;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat st=texture2D(strand,vH).g;if(st<vL.x*.82+(vL.x>.05?.12:0.)+(1.-smoothstep(0.,.3,vL.y))*.9)discard;diffuseColor.rgb*=.35+.75*vL.x;'); }; return m;
}
const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export function skinMaterial(o) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), I = x.createImageData(S, S), D = I.data, b = lin(o.skin), hr = lin(o.hair), lum = (b[0] + b[1] + b[2]) / 765, lip = [b[0] * 0.80, b[1] * 0.55, b[2] * 0.55], stub = o.stubble ? 0.5 : o.woman ? 0 : 0.14, gray = o.pale || 0;
  for (let i = 0; i < S * S * 4; i += 4) {
    const sh = (skinA[i] / 255) * 1.22, rd = skinA[i + 1] / 255, lp = skinA[i + 2] / 255, bw = (skinB[i] / 255) * (o.woman ? 0.75 : 0.95), st = (skinB[i + 1] / 255) * stub, ld = skinB[i + 2] / 255;
    for (let k = 0; k < 3; k++) { let v = b[k]; v *= 1 - rd * [0.03, 0.26, 0.24][k] * (0.5 + lum); v += (lip[k] - v) * lp * 0.75; v *= 1 - (o.tired || 0) * ld * [0.42, 0.5, 0.4][k]; v += (hr[k] * 0.7 - v) * st; v += (hr[k] * 0.8 - v) * bw; v *= sh; D[i + k] = v; }
    if (gray) { const m = (D[i] + D[i + 1] + D[i + 2]) / 3; for (let k = 0; k < 3; k++) D[i + k] += (m * [1, 1.01, 1.04][k] - D[i + k]) * gray; } D[i + 3] = 255;
  }
  x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, normalMap: skinN, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.58 });
}
export function eyeMaterial(o) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = o.cartoon ? '#f4f2ea' : '#e2dbd2'; x.fillRect(0, 0, 256, 256);
  if (!o.cartoon) for (let i = 0; i < 26; i++) { const a = Math.random() * 7; x.strokeStyle = 'rgba(170,60,50,.22)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60); x.lineTo(128 + Math.cos(a + 0.2) * 36, 128 + Math.sin(a + 0.2) * 36); x.stroke(); }
  const R = o.cartoon ? 11 : 21; x.fillStyle = '#1a1210'; x.beginPath(); x.arc(128, 128, R + 1.5, 0, 7); x.fill(); if (!o.cartoon) { const g = x.createRadialGradient(128, 128, 7, 128, 128, R); g.addColorStop(0, o.eye || '#6b4a2c'); g.addColorStop(1, '#1d140d'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, R, 0, 7); x.fill(); } x.fillStyle = '#050404'; x.beginPath(); x.arc(128, 128, o.cartoon ? 11 : 8.5, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.12, emissive: o.cartoon ? 0xffffff : 0, emissiveMap: o.cartoon ? t : null, emissiveIntensity: o.cartoon ? 0.22 : 0 });
}
export function mouthMaterial() { const c = document.createElement('canvas'); c.width = 4; c.height = 1; const x = c.getContext('2d'); x.fillStyle = '#e8e0cc'; x.fillRect(0, 0, 2, 1); x.fillStyle = '#8a3a38'; x.fillRect(2, 0, 2, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }); }
export function foldMap(x, y) { const t = folds.clone(); t.repeat.set(x, y); t.needsUpdate = true; return t; }

