// Textures, materials and models. The single-file build fills window.__ASSETS with data URLs.
import * as THREE from 'three';
import { GLTFLoader } from './../vendor/jsm/loaders/GLTFLoader.js';
export const url = (p) => (window.__ASSETS && window.__ASSETS[p]) || p;
const PBR = ['grass', 'concfloor', 'concwall', 'plaster', 'brick', 'brick2', 'asphalt', 'corr', 'planks', 'planks2', 'ftile', 'metal', 'dirt', 'pave', 'carpet', 'wood', 'tiles', 'shutter', 'rust', 'metal2', 'cloth', 'suit', 'denim', 'ply', 'paint', 'facade'];
const PLAIN = ['sky_day.jpg', 'sky_grey.jpg', 'sky_dusk.jpg', 'tree0.webp', 'tree1.webp', 'tree2.webp'];
const MODELS = ['crowbar_01', 'wooden_crate_01', 'wooden_crate_02', 'barrel_01', 'barrel_02', 'barrel_03', 'sofa_01', 'woodenchair_01', 'plastic_monobloc_chair_01', 'concrete_road_barrier', 'street_lamp_01', 'street_lamp_02', 'classic_laptop', 'covered_car', 'metal_trash_can', 'trashbag', 'propane_tank', 'old_tyre', 'cardboard_box_01', 'metal_office_desk', 'television_01', 'shrub_02', 'portable_generator', 'power_box_01', 'utility_box_01', 'wooden_military_crate', 'painted_wooden_bench', 'security_light', 'metal_tool_chest', 'vintage_cabinet_01', 'old_bed_frame', 'wooden_picnic_table', 'exterior_aircon_unit', 'fire_hydrant'];
export const tex = {}, normal = {}, rough = {}, models = {};
export let sizes = {};
export async function loadAssets(onProgress) {
  const L = new THREE.TextureLoader(), GL = new GLTFLoader(), total = PBR.length * 3 + PLAIN.length + MODELS.length; let done = 0; const tick = () => onProgress(++done / total);
  const load = async (file, dst, key, srgb) => { const t = await L.loadAsync(url('assets/tex/' + file)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; dst[key] = t; tick(); };
  sizes = await fetch(url('assets/models/sizes.json')).then((r) => r.json());
  await Promise.all([...PBR.flatMap((n) => [load(n + '.jpg', tex, n, true), load(n + '_n.jpg', normal, n), load(n + '_r.jpg', rough, n)]), ...PLAIN.map((f) => load(f, tex, f.split('.')[0], true)),
    ...MODELS.map(async (n) => { const g = await GL.loadAsync(url(`assets/models/${n}.glb`)); g.scene.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; const a = m.material; if (a.transparent && a.alphaTest === 0) { a.alphaTest = 0.4; a.transparent = false; } a.envMapIntensity = 0.6; } }); models[n] = g.scene; tick(); })]);
}
export const model = (n) => models[n].clone();
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
const mats = {}, METAL = { corr: 0.45, metal: 0.7, shutter: 0.35, rust: 0.3, metal2: 0.4 };
export function mat(name, color = 0xffffff, extra) {
  const key = name + color + (extra ? JSON.stringify(extra) : '');
  return mats[key] ||= new THREE.MeshStandardMaterial({ map: tex[name] || null, normalMap: normal[name] || null, roughnessMap: rough[name] || null, metalness: METAL[name] || 0, color, envMapIntensity: 0.55, ...extra });
}
