// Spawnable physics props. Each is built from simple shapes with real mass and a sound material.
import * as THREE from 'three';
import { mat, canvasTex } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';
import { play } from './sound.js';

const B = (w, h, d, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); e.position.set(x, y, z); return e; };
const C = (r, h, m, x = 0, y = 0, z = 0, r2 = r, seg = 16) => { const e = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), m); e.position.set(x, y, z); return e; };
let hazard;
export const DEFS = {
  crate: { name: 'Wooden crate', surf: 'wood', mass: 40, box: [1, 1, 1], build: () => {
    const p = mat('planks2'), e = mat('planks2', 0xb08a60), out = [B(0.94, 0.94, 0.94, p)];
    for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) out.push(B(0.1, 1, 0.1, e, a, 0, b), B(1, 0.1, 0.1, e, 0, a, b), B(0.1, 0.1, 1, e, a, b, 0));
    for (const s of [-0.48, 0.48]) { const d = B(0.09, 1.22, 0.03, e, 0, 0, s); d.rotation.z = Math.PI / 4; out.push(d); }
    return out; } },
  barrel: { name: 'Oil drum', surf: 'metal', mass: 45, cyl: [0.3, 0.9], build: () => { const m = mat('metal2'), k = mat('metal', 0x7a8a96); return [C(0.29, 0.9, m), ...[-0.44, -0.15, 0.15, 0.44].map((y) => C(0.305, 0.035, k, 0, y))]; } },
  redbarrel: { name: 'Explosive barrel', surf: 'metal', mass: 45, cyl: [0.3, 0.9], build: () => {
    hazard ||= new THREE.MeshLambertMaterial({ map: canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#d8b21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1a17'; c.font = 'bold 58px Arial'; c.textAlign = 'center'; for (const x of [128, 384]) { c.beginPath(); c.moveTo(x - 96, 104); c.lineTo(x - 50, 22); c.lineTo(x - 4, 104); c.fill(); c.fillStyle = '#d8b21c'; c.fillText('!', x - 50, 96); c.fillStyle = '#1b1a17'; c.font = 'bold 30px Arial'; c.fillText('FLAMMABLE', x + 90, 76); c.font = 'bold 58px Arial'; } }) });
    const m = mat('rust', 0xff7a66), k = mat('metal', 0x8c2c22); return [C(0.29, 0.9, m), C(0.294, 0.26, hazard, 0, 0.02), ...[-0.44, -0.17, 0.2, 0.44].map((y) => C(0.305, 0.035, k, 0, y))]; } },
  pallet: { name: 'Pallet', surf: 'wood', mass: 20, box: [1.2, 0.16, 1.2], build: () => { const p = mat('planks'), out = []; for (let i = -2; i <= 2; i++) out.push(B(0.17, 0.03, 1.2, p, i * 0.255, 0.065, 0)); for (const z of [-0.52, 0, 0.52]) out.push(B(1.2, 0.09, 0.1, p, 0, 0, z)); for (const i of [-2, 0, 2]) out.push(B(0.17, 0.03, 1.2, p, i * 0.255, -0.065, 0)); return out; } },
  plate: { name: 'Metal plate', surf: 'metal', mass: 70, box: [2.4, 0.08, 2.4], build: () => [B(2.4, 0.08, 2.4, mat('metal', 0xb8c0c4))] },
  chair: { name: 'Chair', surf: 'wood', mass: 9, box: [0.46, 0.92, 0.46], build: () => { const m = mat('ply', 0xc08a58), o = [B(0.46, 0.04, 0.46, m, 0, 0, 0), B(0.46, 0.2, 0.03, m, 0, 0.36, -0.21), B(0.46, 0.08, 0.03, m, 0, 0.16, -0.21)]; for (const a of [-0.2, 0.2]) { o.push(B(0.04, 0.46, 0.04, m, a, -0.23, 0.2), B(0.04, 0.92, 0.04, m, a, 0, -0.21)); } return o; } },
  tub: { name: 'Bathtub', surf: 'metal', mass: 80, box: [0.8, 0.55, 1.7], build: () => { const m = mat('paint', 0xf4f4ee), o = [B(0.7, 0.05, 1.6, m, 0, -0.2, 0)]; for (const s of [-1, 1]) o.push(B(0.06, 0.45, 1.7, m, s * 0.37, 0.02, 0), B(0.8, 0.45, 0.06, m, 0, 0.02, s * 0.82), B(0.12, 0.05, 1.74, m, s * 0.38, 0.25, 0), B(0.07, 0.1, 0.07, m, s * 0.28, -0.24, 0.6), B(0.07, 0.1, 0.07, m, s * 0.28, -0.24, -0.6)); return o; } },
  sofa: { name: 'Couch', surf: 'wood', mass: 45, box: [1.9, 0.85, 0.85], build: () => { const m = mat('cloth', 0x7d5a3c), k = mat('cloth', 0x94704e); return [B(1.9, 0.3, 0.85, m, 0, -0.27, 0), B(1.9, 0.75, 0.22, m, 0, 0.05, -0.31), B(0.22, 0.6, 0.85, m, -0.84, -0.12, 0), B(0.22, 0.6, 0.85, m, 0.84, -0.12, 0), B(0.7, 0.16, 0.6, k, -0.36, -0.04, 0.1), B(0.7, 0.16, 0.6, k, 0.36, -0.04, 0.1)]; } },
  fence: { name: 'Barricade', surf: 'wood', mass: 25, box: [2, 1.2, 0.14], build: () => { const m = mat('planks2', 0xd8c09a), o = []; for (const y of [-0.4, 0, 0.4]) { const b = B(2, 0.24, 0.05, m, 0, y, 0.03); b.rotation.z = y * 0.09; o.push(b); } for (const x of [-0.75, 0.75]) o.push(B(0.13, 1.2, 0.07, m, x, 0, -0.03)); return o; } },
  ball: { name: 'Melon', surf: 'flesh', mass: 7, ball: 0.24, build: () => { const t = mats.melon ||= new THREE.MeshLambertMaterial({ map: canvasTex(256, 64, (c) => { c.fillStyle = '#2e5a24'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 9; i++) { c.strokeStyle = '#7fae4c'; c.lineWidth = 7; c.beginPath(); for (let y = 0; y <= 64; y += 4) c.lineTo(i * 28.4 + 12 + Math.sin(y * 0.5 + i) * 4, y); c.stroke(); } }) }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), t); m.scale.y = 1.12; return [m]; } },
};
const mats = {};
export const props = [];
let scene, noiseCb = () => {};
export const initProps = (s, onNoise) => { scene = s; noiseCb = onNoise || noiseCb; };

export function spawnProp(kind, pos, { yaw = 0, owner = null, silent = false } = {}) {
  const d = DEFS[kind], g = new THREE.Group();
  d.build().forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); });
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)).setCcdEnabled(true).setAngularDamping(0.35).setLinearDamping(0.05));
  const cd = d.box ? RAPIER.ColliderDesc.cuboid(...d.box.map((v) => v / 2)) : d.ball ? RAPIER.ColliderDesc.ball(d.ball) : RAPIER.ColliderDesc.cylinder(d.cyl[1] / 2, d.cyl[0]);
  const col = world.createCollider(cd.setMass(d.mass).setFriction(0.75).setRestitution(d.surf === 'metal' ? 0.18 : 0.12).setCollisionGroups(GROUP.prop), body);
  const p = { type: 'prop', kind, def: d, surf: d.surf, body, col, mesh: g, owner, frozen: false, held: null, vel: new THREE.Vector3(), pp: new THREE.Vector3().copy(pos), pq: new THREE.Quaternion().copy(body.rotation()), quiet: 0 };
  owners.set(col.handle, p); props.push(p); scene.add(g); g.position.copy(pos); g.quaternion.copy(p.pq);
  if (!silent) play('pop', { pos, vol: 0.5 });
  return p;
}
export const halfHeight = (kind) => { const d = DEFS[kind]; return d.box ? d.box[1] / 2 : d.ball || d.cyl[1] / 2; };
export function removeProp(p) { const i = props.indexOf(p); if (i < 0) return; props.splice(i, 1); owners.delete(p.col.handle); world.removeRigidBody(p.body); scene.remove(p.mesh); p.dead = true; }
export function freeze(p, on) { p.frozen = on; p.body.setBodyType(on ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.Dynamic, true); }

// after each physics step: a sudden change of speed is an impact, so make its sound
export function stepProps(dt) {
  for (const p of props) {
    p.pp.copy(p.np || p.body.translation()); p.pq.copy(p.nq || p.body.rotation());
    (p.np ||= new THREE.Vector3()).copy(p.body.translation()); (p.nq ||= new THREE.Quaternion()).copy(p.body.rotation());
    const v = p.body.linvel(), jump = Math.hypot(v.x - p.vel.x, v.y - p.vel.y + (p.frozen ? 0 : 15.24 * dt), v.z - p.vel.z);
    p.vel.set(v.x, v.y, v.z); p.quiet -= dt;
    if (jump > 1.3 && p.quiet <= 0 && !p.frozen && !p.held) { p.quiet = 0.09; const vol = Math.min(1, jump / 9); play(p.surf, { pos: p.np, vol: vol * 0.9, rate: 1.15 - Math.min(0.4, p.def.mass / 200) }); noiseCb(p.np, vol); }
    if (p.np.y < -20) p.body.setTranslation({ x: 0, y: 5, z: 0 }, true);
  }
}
export function drawProps(a) { for (const p of props) if (p.np) { p.mesh.position.lerpVectors(p.pp, p.np, a); p.mesh.quaternion.slerpQuaternions(p.pq, p.nq, a); } }
export function blast(pos, radius, power) {
  for (const p of [...props]) { if (p.frozen) freeze(p, false); const t = p.body.translation(), d = new THREE.Vector3(t.x - pos.x, t.y - pos.y + 0.6, t.z - pos.z), l = d.length(); if (l > radius) continue; d.normalize().multiplyScalar(power * (1 - l / radius) * p.def.mass); p.body.applyImpulse(d, true); p.body.applyTorqueImpulse({ x: d.z * 0.2, y: 0, z: -d.x * 0.2 }, true); }
}
