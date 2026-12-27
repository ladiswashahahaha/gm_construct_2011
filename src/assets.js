// Texture loading. The single-file build fills window.__ASSETS with data URLs.
import * as THREE from 'three';
const url = (p) => (window.__ASSETS && window.__ASSETS[p]) || p;
const NAMES = ['grass', 'dirt', 'concfloor', 'concwall', 'plaster', 'brick', 'brick2', 'asphalt', 'corr', 'rust', 'metal2',
  'planks', 'planks2', 'ply', 'ftile', 'bark', 'tiles', 'shutter', 'box', 'metal', 'cloth', 'suit', 'denim', 'paint', 'sky'];
export const tex = {};
export async function loadTextures(onProgress) {
  const loader = new THREE.TextureLoader();
  let done = 0;
  await Promise.all(NAMES.map(async (n) => {
    const t = await loader.loadAsync(url(`assets/tex/${n}.jpg`));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    tex[n] = t;
    onProgress(++done / NAMES.length);
  }));
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const mats = {};
export function mat(name, color = 0xffffff, extra) {
  const key = name + color + (extra ? JSON.stringify(extra) : '');
  return mats[key] ||= new THREE.MeshLambertMaterial({ map: tex[name] || null, color, ...extra });
}
