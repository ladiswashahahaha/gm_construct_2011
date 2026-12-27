// Spawnable physics props. Each is built from simple shapes with real mass and a sound material.
import * as THREE from 'three';
import { mat, canvasTex, model, sizes } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';
import { play } from './sound.js';

const B = (w, h, d, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); e.position.set(x, y, z); return e; };
const C = (r, h, m, x = 0, y = 0, z = 0, r2 = r, seg = 16) => { const e = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), m); e.position.set(x, y, z); return e; };
const glb = (file, name, surf, mass, { scale = 1, cyl = false, yaw = 0, hp } = {}) => { const d = { name, surf, mass, hp, build: () => { const m = model(file); m.scale.setScalar(scale); m.rotation.y = yaw; const g = new THREE.Group(); g.add(m); m.position.y = -(sizes[file][1] * scale) / 2; return [g]; } }; Object.defineProperty(d, cyl ? 'cyl' : 'box', { enumerable: true, get: () => { const [w, h, l] = sizes[file].map((v) => v * scale); return cyl ? [w / 2, h] : [w, h, l]; } }); return d; };
export const DEFS = {
  crate: { name: 'Wooden crate', surf: 'wood', mass: 40, box: [1, 1, 1], build: () => {
    const p = mat('planks2'), e = mat('planks2', 0xb08a60), out = [B(0.94, 0.94, 0.94, p)];
    for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) out.push(B(0.1, 1, 0.1, e, a, 0, b), B(1, 0.1, 0.1, e, 0, a, b), B(0.1, 0.1, 1, e, a, b, 0));
    for (const s of [-0.48, 0.48]) { const d = B(0.09, 1.22, 0.03, e, 0, 0, s); d.rotation.z = Math.PI / 4; out.push(d); }
    return out; } },
  barrel: glb('barrel_01', 'Oil drum', 'metal', 45, { cyl: true }),
  tyre: glb('old_tyre', 'Tyre', 'plastic', 12, { scale: 1.15 }),
  carton: glb('cardboard_box_01', 'Cardboard box', 'plastic', 4, { scale: 1.4 }),
  desk: glb('metal_office_desk', 'Desk', 'metal', 60),
  trash: glb('metal_trash_can', 'Trash can', 'metal', 18),
  tv: glb('television_01', 'Television', 'plastic', 16),
  cone: { name: 'Nose cone', surf: 'metal', mass: 40, cyl: [0.75, 1.3], build: () => [C(0.75, 1.3, mat('paint', 0xb8372c), 0, 0, 0, 0.05, 24)] },
  tank: glb('propane_tank', 'Fuel tank', 'metal', 55, { scale: 2.4, cyl: true }),
  redbarrel: glb('barrel_03', 'Explosive barrel', 'metal', 45, { cyl: true }),
  pallet: { name: 'Pallet', surf: 'wood', mass: 20, box: [1.2, 0.16, 1.2], build: () => { const p = mat('planks'), out = []; for (let i = -2; i <= 2; i++) out.push(B(0.17, 0.03, 1.2, p, i * 0.255, 0.065, 0)); for (const z of [-0.52, 0, 0.52]) out.push(B(1.2, 0.09, 0.1, p, 0, 0, z)); for (const i of [-2, 0, 2]) out.push(B(0.17, 0.03, 1.2, p, i * 0.255, -0.065, 0)); return out; } },
  plate: { name: 'Metal plate', surf: 'metal', mass: 70, box: [2.4, 0.08, 2.4], build: () => [B(2.4, 0.08, 2.4, mat('metal', 0xb8c0c4))] },
  chair: glb('plastic_monobloc_chair_01', 'Chair', 'plastic', 7),
  tub: { name: 'Bathtub', surf: 'metal', mass: 80, box: [0.8, 0.55, 1.7], build: () => { const m = mat('paint', 0xf4f4ee), o = [B(0.7, 0.05, 1.6, m, 0, -0.2, 0)]; for (const s of [-1, 1]) o.push(B(0.06, 0.45, 1.7, m, s * 0.37, 0.02, 0), B(0.8, 0.45, 0.06, m, 0, 0.02, s * 0.82), B(0.12, 0.05, 1.74, m, s * 0.38, 0.25, 0), B(0.07, 0.1, 0.07, m, s * 0.28, -0.24, 0.6), B(0.07, 0.1, 0.07, m, s * 0.28, -0.24, -0.6)); return o; } },
  sofa: glb('sofa_01', 'Couch', 'wood', 45, { scale: 1.2 }),
  fence: { name: 'Barricade', surf: 'wood', mass: 25, box: [2, 1.2, 0.14], build: () => { const m = mat('planks2', 0xd8c09a), o = []; for (const y of [-0.4, 0, 0.4]) { const b = B(2, 0.24, 0.05, m, 0, y, 0.03); b.rotation.z = y * 0.09; o.push(b); } for (const x of [-0.75, 0.75]) o.push(B(0.13, 1.2, 0.07, m, x, 0, -0.03)); return o; } },
  ball: { name: 'Melon', surf: 'flesh', mass: 7, ball: 0.24, build: () => { const t = mats.melon ||= new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c) => { c.fillStyle = '#2e5a24'; c.fillRect(0, 0, 256, 64); for (let i = 0; i < 9; i++) { c.strokeStyle = '#7fae4c'; c.lineWidth = 7; c.beginPath(); for (let y = 0; y <= 64; y += 4) c.lineTo(i * 28.4 + 12 + Math.sin(y * 0.5 + i) * 4, y); c.stroke(); } }) }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), t); m.scale.y = 1.12; return [m]; } },
};
const mats = {};
export const props = [];
export const resetProps = () => { props.length = 0; };
let scene;
export const initProps = (s) => { scene = s; };

export function spawnProp(kind, pos, { yaw = 0, owner = null, silent = false } = {}) {
  const d = DEFS[kind], g = new THREE.Group();
  d.build().forEach((m) => { m.traverse((e) => { e.castShadow = e.receiveShadow = true; }); g.add(m); });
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
    if (jump > 1.3 && p.quiet <= 0 && !p.frozen && !p.held) { p.quiet = 0.09; const vol = Math.min(1, jump / 9); play(p.surf, { pos: p.np, vol: vol * 0.9, rate: 1.15 - Math.min(0.4, p.def.mass / 200) }); }
    if (p.np.y < -20) p.body.setTranslation({ x: 0, y: 5, z: 0 }, true);
  }
}
export function drawProps(a) { for (const p of props) if (p.np) { p.mesh.position.lerpVectors(p.pp, p.np, a); p.mesh.quaternion.slerpQuaternions(p.pq, p.nq, a); } }
export function blast(pos, radius, power) {
  for (const p of [...props]) { if (p.frozen) freeze(p, false); const t = p.body.translation(), d = new THREE.Vector3(t.x - pos.x, t.y - pos.y + 0.6, t.z - pos.z), l = d.length(); if (l > radius) continue; d.normalize().multiplyScalar(power * (1 - l / radius) * p.def.mass); p.body.applyImpulse(d, true); p.body.applyTorqueImpulse({ x: d.z * 0.2, y: 0, z: -d.x * 0.2 }, true); }
}
