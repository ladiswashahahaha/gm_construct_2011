// The thing on the server. In-game text must never give it a name.
// It wears a suited man, then opens up into a heap of players that walks on their arms.
import * as THREE from 'three';
import { RAPIER, world, GROUP, owners } from './physics.js';
import { Character } from './characters.js';
import { Actor } from './actors.js';
import { findPath } from './map.js';
import { props, freeze } from './props.js';
import { mat } from './assets.js';
import { play, follow } from './sound.js';
import { fleshy } from './flesh.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const SUIT = { body: 'suit', suit: true, uncanny: true, pale: 0.9, tired: 1, skin: 0xb8b0aa, hair: 0x15110f, shirt: 0x24262c, pants: 0x202227, seed: 77, eyes: 1 };
const drained = (l) => ({ ...l, pale: 0.75, tired: 1 });
export class Thing {
  constructor(scene, player, x, z, victims, { grown = false, top = 9.8, leash = 28 } = {}) {
    this.scene = scene; this.player = player; this.pos = V(x, 0.05, z); this.prev = this.pos.clone(); this.state = 'stand'; this.t = 0; this.grow = 0; this.speed = 0; this.top = top; this.leash = leash; this.path = []; this.repath = 0; this.hold = 0; this.voice = 0; this.gait = 0; this.yaw = Math.atan2(player.pos.x - x, player.pos.z - z);
    this.char = new Character(SUIT); this.root = new THREE.Group(); this.root.add(this.char.root); scene.add(this.root); this.root.position.copy(this.pos);
    this.extra = [0, 1, 2, 3].map((i) => { const c = new Character({ ...drained(victims[i % victims.length]), seed: i * 3 + 1, bald: true }); c.root.visible = false; this.root.add(c.root); c.morph(i === 3 ? 0.3 : 0, i === 3 ? 1 : 0.5); return c; });
    // everything it is made of shares one skin. On him it creeps over the suit as he opens up.
    this.flesh = { value: grown ? 1 : 0 }; const full = { value: 1 };
    this.char.meshes.forEach((m, i) => { if (i !== 1 && i !== 2 && m !== this.char.face[3]) m.material = fleshy(m.material, this.flesh, { seed: 1, lump: i ? 0.035 : 0.012 }); });
    this.extra.forEach((c, k) => c.meshes.forEach((m, i) => { if (i !== 1 && i !== 2) m.material = fleshy(m.material, full, { keep: i ? 0.75 : 0, seed: k + 2, lump: i ? 0.05 : 0.014 }); }));
    // swollen joins where one body runs into the next
    const lumpMat = fleshy(new THREE.MeshStandardMaterial({ roughness: 0.4 }), full, { seed: 9, lump: 0.2, scale: 0.36 });
    this.lumps = [[0, 1.5, -0.38, 0.4, 0.36, 0.5], [0.24, 1.32, -0.05, 0.27, 0.25, 0.32], [-0.25, 1.36, -0.1, 0.27, 0.28, 0.32], [0, 1.14, -0.62, 0.32, 0.32, 0.36], [0.02, 1.85, -0.5, 0.26, 0.34, 0.27], [0.3, 1.0, -0.42, 0.2, 0.3, 0.24], [-0.3, 1.02, -0.44, 0.21, 0.32, 0.23], [0.02, 1.02, -0.12, 0.25, 0.3, 0.24]].map(([a, b, c, w, h, d], i) => { const g = new THREE.SphereGeometry(1, 48, 32); g.translate(i * 3, 0, 0); const m = new THREE.Mesh(g, lumpMat); m.userData = { p: V(a, b, c), s: V(w, h, d), o: i * 3 }; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = false; this.root.add(m); return m; });
    this.neck = new THREE.Mesh(new THREE.BufferGeometry(), fleshy(new THREE.MeshStandardMaterial({ roughness: 0.4 }), full, { seed: 4, lump: 0.02 })); this.neck.castShadow = true; this.neck.frustumCulled = false; this.neck.visible = false; this.char.root.add(this.neck);
    this.wrists = ['L', 'R'].map((S) => { const w = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 6, 14).translate(0, 0.17, 0), fleshy(new THREE.MeshStandardMaterial({ roughness: 0.4 }), full, { seed: 5, lump: 0.03 })); w.castShadow = true; this.char.bone['hand' + S].add(w); return w; });
    this.glow = new THREE.PointLight(0xff1a0c, 0, 13, 1.6); this.root.add(this.glow); this.glow.position.set(0, 2.6, -1.3);
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 1.2, z)); this.col = world.createCollider(RAPIER.ColliderDesc.capsule(0.7, 0.6).setCollisionGroups(GROUP.actor), this.body); if (grown) { this.grow = 1; this.state = 'chase'; }
  }
  get dist() { return Math.hypot(this.player.pos.x - this.pos.x, this.player.pos.z - this.pos.z); }
  mutate() { this.state = 'mutate'; this.t = 0; play('mutate', { pos: this.pos, vol: 2.2 }); }
  warp(x, z) { this.pos.set(x, 0.05, z); this.prev.copy(this.pos); this.path = []; this.repath = 0; }
  fixed(dt) {
    if (this.gone) return; this.prev.copy(this.pos); this.t += dt; const p = this.target || this.player.pos;
    if (this.state === 'mutate') { this.grow = sm(this.t / 6.2); this.player.shake = Math.max(this.player.shake, 0.12 + 0.5 * this.grow * Math.max(0, 1 - this.dist / 40)); if (this.t > 6.6) { this.state = 'chase'; this.t = 0; } }
    if (this.state === 'chase') this.chase(dt, p);
    if (this.state !== 'grab') { let a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); if (this.state === 'chase' && this.path[0]) a = Math.atan2(this.path[0][0] - this.pos.x, this.path[0][1] - this.pos.z); this.yaw += wrap(a - this.yaw) * Math.min(1, dt * (this.state === 'stand' ? 0.8 : 6)); }
    if (this.state === 'stand') { if (this.dist < 30) follow('wet', this.pos, 0.35, 0.8); } else follow('wet', this.pos, 0.5 + this.grow * 0.9);
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 1.3, z: this.pos.z });
  }
  chase(dt, p) {
    if ((this.repath -= dt) <= 0) { this.repath = 0.3; this.path = findPath(this.pos.x, this.pos.z, p.x, p.z); }
    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), want = Math.min(this.top, this.top - 1.8 + this.t * 0.15) + (d > this.leash ? this.top * 0.4 : 0), high = p.y > 2.2 && !this.target, above = p.y > 2.2 && d < 7; this.speed += ((high ? want * 0.6 : want) - this.speed) * Math.min(1, dt * 3);
    if ((this.voice -= dt) <= 0) { this.calls = (this.calls || 0) + 1; const loud = d < 16 ? this.calls % 2 === 0 : this.calls % 4 === 0; this.voice = loud ? 3.6 : 1.7 + Math.random() * 1.2; this.yell = loud ? 2.6 : 0; play(loud ? 'scream' : Math.random() < 0.3 ? 'gasp' : 'growl', { pos: this.pos, vol: loud ? 2 : 1.8, rate: loud ? 0.92 : 0.95 }); }
    this.yell = Math.max(0, (this.yell || 0) - dt);
    // it hauls itself along: each reach of the long arms pulls the rest of it forward
    if (this.hold > 0) this.hold -= dt; else this.move(this.speed * (0.96 + 0.2 * Math.sin(this.gait * 2)) * dt, p, above);
    this.pos.y += Math.max(-14 * dt, Math.min((high ? 1.7 : 6) * dt, (above ? p.y : 0.05) - this.pos.y));
    for (const q of props) { const n = q.np; if (!n || q.held) continue; const dx = n.x - this.pos.x, dz = n.z - this.pos.z, l = Math.hypot(dx, dz) || 1; if (l < 1.9 && Math.abs(n.y - this.pos.y) < 3) { if (q.frozen) { if (Math.random() > dt * 1.4) continue; freeze(q, false); } q.body.applyImpulse({ x: (dx / l) * q.def.mass * 9 * dt * 12, y: q.def.mass * dt * 30, z: (dz / l) * q.def.mass * 9 * dt * 12 }, true); } }
    const beat = Math.floor((this.gait += dt * this.speed * 0.62) / Math.PI); if (beat !== this.beat) { this.beat = beat; play('slap', { pos: this.pos, vol: 1.9, rate: 0.85 }); if (Math.random() < 0.16) play('crack', { pos: this.pos, vol: 0.8, rate: 0.8 }); if (d < 22 && !this.target) this.player.shake = Math.max(this.player.shake, 0.16 * (1 - d / 22)); }
  }
  move(step, p, direct) { const t = direct ? [p.x, p.z] : this.path[0]; if (!t) return; const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.3) { this.path.shift(); return; } const s = Math.min(d, step); this.pos.x += (dx / d) * s; this.pos.z += (dz / d) * s; }
  draw(a, dt) {
    this.root.position.lerpVectors(this.prev, this.pos, a); this.root.rotation.y = this.yaw; const c = this.char, b = c.bone, T = performance.now() / 1000, p = this.player.pos, turn = clamp(wrap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw), -1.2, 1.2);
    if (this.state === 'stand') { const first = !this.warm; this.warm = true; for (const x of [...this.extra.map((q) => q.root), ...this.lumps]) { x.visible = first; x.scale.setScalar(0.001); } /* one unseen frame, so nothing stutters when he opens up */ c.pose({ stiff: true, dt }); b.head.rotation.set(0, turn, Math.sin(T * 0.23) > 0.96 ? 0.5 : 0.1); return; }
    const e = sm(this.grow), still = this.hold > 0, W = this.gait, mv = !still && (this.state === 'chase' || this.state === 'wander') ? 1 : 0.25, twist = this.state === 'mutate' ? Math.sin(Math.PI * this.grow) : 0, j = (k) => twist * k * 0.16 * (Math.sin(T * 11 + k) + Math.sin(T * 17.3 + k * 2) * 0.6);
    this.flesh.value = clamp(this.grow * 1.25, 0, 1); this.root.scale.setScalar(mix(1, 1.55, e)); c.pose({ stiff: true, dt }); c.stretchArms(mix(1, 3, e), mix(1, 3.4, e));
    // the man folds forward and his arms become the front legs
    b.hips.position.set(0, mix(c.H, 1.5, e) + Math.abs(Math.sin(W)) * 0.07 * e, mix(0, -0.12, e)); b.hips.rotation.set(0.35 * e, Math.sin(W) * 0.12 * e, Math.sin(W) * 0.1 * e + j(1)); b.torso.rotation.set(0.75 * e + j(1), -Math.sin(W) * 0.2 * e, j(1));
    for (const [S, z] of [['L', 1], ['R', -1]]) { const s = Math.sin(W + (z > 0 ? 0 : Math.PI)), up = Math.max(0, Math.cos(W + (z > 0 ? 0 : Math.PI))); b['uarm' + S].rotation.set(mix(0, -1.22 + s * 0.52 * mv - up * 0.25, e) + j(2), 0, z * mix(0.06, 0.46 - up * 0.12, e)); b['farm' + S].rotation.set(mix(-0.16, -0.12 - up * 0.75 * mv, e) + j(2), 0, -z * 0.34 * e); b['hand' + S].rotation.set(mix(0, -0.95 + up * 0.9, e), 0, 0); b['thigh' + S].rotation.set(0.5 * e + Math.sin(T * 7 + z) * 0.35 * e, 0, -z * 0.15); b['shin' + S].rotation.x = mix(0, 1.1 + Math.sin(T * 9 + z * 2) * 0.4, e); }
    for (const n of c.fing) { const z = n[3] === 'L' ? -1 : 1, k = +n[1]; b[n].rotation.set((k - 3) * 0.16 * e, 0, z * mix(0.28, n[2] === 'b' ? 0.55 : -0.12 + Math.sin(T * 3 + k) * 0.12, e)); }
    // his head slides out on a long neck and turns over
    const qp = new THREE.Quaternion().setFromEuler(b.hips.rotation), tp = b.torso.position.clone().applyQuaternion(qp).add(b.hips.position), qt = qp.clone().multiply(new THREE.Quaternion().setFromEuler(b.torso.rotation)), base = b.head.userData.rest.clone().applyQuaternion(qt).add(tp), near = clamp(1 - (this.dist - 2) / 9, 0, 1);
    const tip = V(Math.sin(T * 1.3) * 0.16 + turn * 0.3, mix(1.62, 1.5, near) + Math.sin(T * 2.1) * 0.07, mix(0.85, 1.0, near)).lerp(base, 1 - e), inv = qt.clone().invert(); b.head.position.copy(tip).sub(tp).applyQuaternion(inv); const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, turn * 0.8, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI * e + Math.sin(T * 2.7) * 0.16 * e + j(3))); b.head.quaternion.copy(inv).multiply(face); this.char.morph(0.5 + 0.5 * e, clamp(near * 0.5 + (this.yell > 0 ? 0.6 : 0) + twist * 0.4, 0, 1) * e); for (const w of this.wrists) { w.visible = e > 0.15; w.scale.set(1.25, e, 1.25); } this.char.mask.visible = this.grow < 0.32;
    this.neck.visible = e > 0.05; if (this.neck.visible) { const end = V(0, 0.02, -0.02).applyQuaternion(face).add(tip), m1 = base.clone().lerp(end, 0.35).add(V(Math.sin(T * 1.7) * 0.05, 0.17 * e, 0)), m2 = base.clone().lerp(end, 0.72).add(V(0, 0.12 * e, 0)); this.neck.geometry.dispose(); const g = this.neck.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([base.clone().add(V(0, -0.08, -0.04)), m1, m2, end]), 24, 0.07, 14), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const r = 0.006 * Math.sin(((i / 15) | 0) * 2.1); P.setXYZ(i, P.getX(i) + N.getX(i) * r, P.getY(i) + N.getY(i) * r, P.getZ(i) + N.getZ(i) * r); } const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 0.47 + U.getY(i) * 0.05, 0.8 + U.getX(i) * 0.02); }
    this.limbs(W, T, mv);
    this.lumps.forEach((m, i) => { const u = sm(this.grow * 3 - 0.4 - i * 0.35); m.visible = u > 0; const s = m.userData; m.position.copy(s.p); m.position.y += Math.abs(Math.sin(W)) * 0.06; m.scale.copy(s.s).multiplyScalar(Math.max(0.01, u) * (1 + 0.05 * Math.sin(T * 2.6 + i * 2))); m.position.x -= s.o * m.scale.x; });
    this.glow.intensity = e * 30;
  }
  // four people it already has: two run underneath, one walks on its hands, one hangs out of the front
  limbs(W, T, mv) {
    const [A, B, C, D] = this.extra; this.extra.forEach((x, i) => { const u = sm(this.grow * 4 - i * 0.7 - 0.5); x.root.visible = u > 0.01; x.root.scale.setScalar(Math.max(0.01, u)); });
    for (const [x, s, o] of [[A, 1, 0], [B, -1, Math.PI]]) { x.root.position.set(0.24 * s, 0, -0.62); x.root.rotation.set(0, 0.12 * s, 0); x.phase = W * 1.2 + o; x.pose({ speed: 5.5 * mv }); x.stretchArms(1.75, 2); x.bone.torso.rotation.set(0.85, 0, -0.25 * s); x.bone.head.rotation.set(-0.5 + Math.sin(T * 9 + o) * 0.25, 0.9 * s, 0.6 * s); x.bone.uarmL.rotation.set(-1.9 + Math.sin(T * 3.1 + o) * 0.5, 0, 0.7 + 0.5 * s); x.bone.uarmR.rotation.set(-1.4 + Math.sin(T * 2.7 + o) * 0.6, 0, -0.7 + 0.5 * s); x.bone.farmL.rotation.x = -0.5 + Math.sin(T * 5 + o) * 0.4; x.bone.farmR.rotation.x = -0.7 + Math.sin(T * 4.4 + o) * 0.4; }
    C.root.position.set(0.05, 2.75, -0.6); C.root.rotation.set(0.35, 0.5, Math.PI + 0.1 * Math.sin(T)); C.pose({}); C.stretchArms(2.35, 2.6); C.bone.thighL.rotation.set(-0.5 + Math.sin(T * 6) * 0.5, 0, -0.35); C.bone.thighR.rotation.set(0.3 + Math.sin(T * 5 + 1) * 0.5, 0, 0.45); C.bone.shinL.rotation.x = 0.8 + Math.sin(T * 7) * 0.5; C.bone.shinR.rotation.x = 0.9; for (const [S, z] of [['L', 1], ['R', -1]]) { const s = Math.sin(W + (z > 0 ? 1.6 : 4.7)); C.bone['uarm' + S].rotation.set(Math.PI - 0.35 + s * 0.45 * mv, 0, -z * 0.5); C.bone['farm' + S].rotation.set(-0.15 - Math.max(0, s) * 0.5, 0, z * 0.35); C.bone['hand' + S].rotation.set(0.9, 0, 0); }
    D.root.position.set(0.03, 0.12, -0.42); D.root.rotation.set(0.62, 0.12, -0.05); D.pose({}); D.stretchArms(1.35, 1.7); D.bone.head.rotation.set(-0.7 + Math.sin(T * 12) * 0.12, Math.sin(T * 1.9) * 0.5, Math.sin(T * 8) * 0.2); D.bone.uarmL.rotation.set(-1.7 + Math.sin(T * 6) * 0.35, 0, 0.35); D.bone.uarmR.rotation.set(-1.5 + Math.sin(T * 5 + 2) * 0.4, 0, -0.35); D.bone.farmL.rotation.x = -0.3; D.bone.farmR.rotation.x = -0.5; for (const S of ['L', 'R']) { D.bone['thigh' + S].rotation.x = 0.9; D.bone['shin' + S].rotation.x = 1.6; }
  }
  remove() { if (this.gone) return; this.gone = true; owners.delete(this.col.handle); world.removeRigidBody(this.body); this.root.removeFromParent(); this.neck.geometry.dispose(); this.char.dispose(); this.extra.forEach((c) => c.dispose()); }
}
// A copy of a player: right clothes, wrong everything else. Heavy props thrown at it break it.
const HALF = { value: 0.55 };
export class Copy extends Actor {
  constructor(scene, name, look, x, z, player, { speed = 4.6, grin = true } = {}) { super(scene, name, { ...look, pale: 0.8, tired: 1, uncanny: grin, seed: x + z }, x, z); this.player = player; this.pace = speed; this.killable = true; this.char.stretchArms(1.45, 2.1); this.repath = 0; this.lurch = Math.random() * 6; this.hp = 1; this.char.meshes.forEach((m, i) => { if (i !== 1 && i !== 2 && i !== 3) m.material = fleshy(m.material, HALF, { keep: i ? 0.4 : 0, seed: x + z, lump: 0.02 }); }); }
  think(dt) {
    const p = this.goal || this.player.pos; if (this.paused > 0) { this.paused -= dt; this.speed *= Math.exp(-dt * 8); this.face(p, dt); return; }
    if ((this.repath -= dt) <= 0) { this.repath = 0.5 + Math.random() * 0.2; this.go(p.x, p.z); } this.lurch += dt; if (Math.random() < dt * 0.35) play('gasp', { pos: this.pos, vol: 1, rate: 0.9 }); this.follow(this.pace * (Math.sin(this.lurch * 3) > -0.6 ? 1 : 0.15), dt);
  }
  draw(a, dt) { super.draw(a, dt); const b = this.char.bone, T = performance.now() / 1000 + this.lurch; b.torso.rotation.x += 0.35; b.head.rotation.z = 0.5 * Math.sin(T * 1.7); b.uarmL.rotation.set(-1.1 + Math.sin(T * 4) * 0.4, 0, 0.3); b.uarmR.rotation.set(-0.9 + Math.sin(T * 3.4) * 0.4, 0, -0.3); }
}

