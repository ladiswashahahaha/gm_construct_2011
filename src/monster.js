// The thing on the server. In-game text must never give it a name.
import * as THREE from 'three';
import { RAPIER, world, GROUP } from './physics.js';
import { Character, BONES } from './characters.js';
import { findPath } from './map.js';
import { DEFS, props, freeze } from './props.js';
import { play } from './sound.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export class Thing {
  constructor(scene, player, x, z, victims) {
    this.scene = scene; this.player = player; this.pos = V(x, 0.05, z); this.prev = this.pos.clone(); this.state = 'stand'; this.t = 0; this.grow = 0; this.speed = 0; this.path = []; this.repath = 0; this.glitch = 2; this.hold = 0; this.voice = 0; this.yaw = Math.atan2(player.pos.x - x, player.pos.z - z);
    this.char = new Character({ skin: 0xc9b3a0, hair: 0x2a2320, shirt: 0x3a3f4a, pants: 0x343842, suit: true, seed: 77, eye: '#8fa39a' }); this.root = new THREE.Group(); this.root.add(this.char.root); scene.add(this.root); this.root.position.copy(this.pos);
    this.extra = victims.map((look, i) => { const c = new Character(look); c.root.visible = false; this.char.bone.torso.add(c.root); return c; });
    this.stuck = ['chair', 'fence', 'barrel'].map((k, i) => { const g = new THREE.Group(); DEFS[k].build().forEach((m) => { m.castShadow = true; g.add(m); }); g.position.set(...[[-0.3, 0.42, -0.35], [0.28, 0.2, -0.3], [0, -0.1, -0.42]][i]); g.rotation.set(i * 1.3 + 0.7, i + 0.4, 0.8 - i); g.visible = false; this.char.bone.torso.add(g); return g; });
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 1.2, z)); this.col = world.createCollider(RAPIER.ColliderDesc.capsule(0.7, 0.6).setCollisionGroups(GROUP.actor), this.body); this.jit = {}; for (const n of BONES) this.jit[n] = [Math.random() * 9, Math.random() * 9, Math.random() * 9];
  }
  get dist() { return Math.hypot(this.player.pos.x - this.pos.x, this.player.pos.z - this.pos.z); }
  mutate() { this.state = 'mutate'; this.t = 0; play('scream', { pos: this.pos, vol: 1.6 }); }
  fixed(dt) {
    this.prev.copy(this.pos); this.t += dt; const p = this.player.pos;
    if (this.state === 'mutate') { this.grow = Math.min(1, this.t / 3.6); if (Math.random() < dt * 7) play('snap', { pos: this.pos, vol: 1.3 }); if (this.t > 3.8) { this.state = 'chase'; this.t = 0; } }
    if (this.state === 'chase') this.chase(dt, p);
    if (this.state !== 'grab') { let a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); if (this.state === 'chase' && this.path[0]) a = Math.atan2(this.path[0][0] - this.pos.x, this.path[0][1] - this.pos.z); a -= this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += a * Math.min(1, dt * (this.state === 'stand' ? 0.8 : 9)); }
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 1.3, z: this.pos.z });
  }
  chase(dt, p) {
    if ((this.repath -= dt) <= 0) { this.repath = 0.3; this.path = findPath(this.pos.x, this.pos.z, p.x, p.z); }
    const d = this.dist, want = Math.min(9.8, 8 + this.t * 0.15) + (d > 28 ? 4 : 0), above = p.y > 2.2 && d < 7; this.speed += (want - this.speed) * Math.min(1, dt * 3);
    if ((this.voice -= dt) <= 0) { this.voice = 1.2 + Math.random() * 1.4; play('voice', { pos: this.pos, vol: 1.5 }); }
    // it doesn't run so much as get corrected: a stall, then a snap forward
    if ((this.glitch -= dt) <= 0) { this.glitch = 1.4 + Math.random() * 1.8; this.hold = 0.16; play('snap', { pos: this.pos, vol: 0.9 }); }
    if (this.hold > 0) { this.hold -= dt; if (this.hold <= 0 && d > 9) { this.move(1.6, p); this.prev.copy(this.pos); } } else this.move(this.speed * dt, p, above);
    this.pos.y += Math.max(-14 * dt, Math.min(6 * dt, (above ? p.y : 0.05) - this.pos.y));
    for (const q of props) { const n = q.np; if (!n || q.held) continue; const dx = n.x - this.pos.x, dz = n.z - this.pos.z, l = Math.hypot(dx, dz); if (l < 1.7 && Math.abs(n.y - this.pos.y) < 2.5) { if (q.frozen) { if (Math.random() > dt * 1.4) continue; freeze(q, false); } q.body.applyImpulse({ x: (dx / l) * q.def.mass * 9 * dt * 12, y: q.def.mass * dt * 30, z: (dz / l) * q.def.mass * 9 * dt * 12 }, true); } }
    if (this.t - (this.lastStep || 0) > 0.27) { this.lastStep = this.t; play('step_concrete', { pos: this.pos, vol: 1.2, rate: 0.6 }); }
  }
  move(step, p, direct) { const t = direct ? [p.x, p.z] : this.path[0]; if (!t) return; const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.3) { this.path.shift(); return; } const s = Math.min(d, step); this.pos.x += (dx / d) * s; this.pos.z += (dz / d) * s; }
  draw(a, dt) {
    this.root.position.lerpVectors(this.prev, this.pos, a); this.root.rotation.y = this.yaw; const c = this.char, b = c.bone, g = this.grow, T = performance.now() / 1000;
    if (this.state === 'stand') { c.pose({ stiff: true, dt }); const p = this.player.pos, h = Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw; b.head.rotation.y = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(h), Math.cos(h)))); return; }
    const frozen = this.hold > 0; c.pose({ speed: this.state === 'chase' && !frozen ? this.speed : 0.1, dt: frozen ? 0 : dt }); const e = g * g; this.root.scale.setScalar(1 + e * 0.35); c.stretchArms(1 + e * 1.5, 1 + e * 0.9); b.head.scale.set(1, 1 + e * 0.35, 1);
    b.torso.rotation.x += e * 0.5; b.hips.position.y -= e * 0.12; b.head.rotation.x -= e * 0.55; b.head.rotation.z = Math.sin(T * 2.1) * e * 0.5 + (Math.random() < 0.06 ? e * 0.7 : 0);
    if (this.state !== 'mutate') { b.uarmL.rotation.set(-1.75 + Math.sin(T * 7) * 0.5, 0, 0.35); b.uarmR.rotation.set(-1.6 + Math.sin(T * 6.1 + 2) * 0.6, 0, -0.35); b.farmL.rotation.x = -0.35 + Math.sin(T * 9) * 0.3; b.farmR.rotation.x = -0.45 + Math.sin(T * 8) * 0.35; }
    const j = this.state === 'mutate' ? 0.55 * Math.sin(Math.PI * Math.min(1, g * 1.05)) + 0.12 : 0.1; if (!frozen) for (const n of BONES) { const k = this.jit[n]; if (Math.random() < 0.25) for (let i = 0; i < 3; i++) k[i] = (Math.random() - 0.5) * j; b[n].rotation.x += k[0]; b[n].rotation.y += k[1]; b[n].rotation.z += k[2]; }
    this.extra.forEach((x, i) => { const u = Math.max(0, Math.min(1, g * 4 - i - 0.6)); x.root.visible = u > 0; if (!u) return; x.root.scale.setScalar(0.35 + 0.5 * u); const P = [[-0.12, 0.35, -0.15, 1.9, 0.4, 0.9], [0.18, 0.2, -0.12, 2.3, -0.7, -1], [0, 0.05, 0.02, -2.2, 0.2, 2.6]][i]; x.root.position.set(P[0] * 1, P[1], P[2]).add(V(0, -0.1, 0)); x.root.rotation.set(P[3], P[4], P[5]); x.pose({ speed: 3, dt: frozen ? 0 : dt * 1.6 }); x.bone.uarmL.rotation.set(-2 + Math.sin(T * 5 + i) * 0.7, 0, 0.9); x.bone.uarmR.rotation.set(-1 + Math.sin(T * 4.3 + i * 2) * 0.8, 0, -1); x.bone.head.rotation.set(Math.sin(T * 11 + i) * 0.4, Math.sin(T * 3 + i) * 0.9, 0); });
    this.stuck.forEach((m, i) => { m.visible = g > 0.4 + i * 0.2; m.scale.setScalar(0.62); });
  }
  remove() { world.removeRigidBody(this.body); this.root.removeFromParent(); this.char.dispose(); this.extra.forEach((c) => c.dispose()); }
}
