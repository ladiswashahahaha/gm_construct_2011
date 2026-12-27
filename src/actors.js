// Other "players" on the server: a kinematic body with a name, plus the simple brain that makes the server feel busy.
import * as THREE from 'three';
import { RAPIER, world, GROUP, owners, GRAVITY } from './physics.js';
import { Character, Ragdoll } from './characters.js';
import { findPath, randomSpot, isFree } from './map.js';
import { spawnProp, removeProp, freeze, halfHeight, props } from './props.js';
import { play } from './sound.js';
import { Beam } from './beam.js';
export const actors = [];
export const resetActors = () => { actors.length = 0; };
const pick = (a) => a[(Math.random() * a.length) | 0], FLOOR = 0.05;
export class Actor {
  constructor(scene, name, look, x, z) {
    this.type = 'actor'; this.surf = 'flesh'; this.scene = scene; this.name = name; this.char = new Character(look); scene.add(this.char.root);
    this.pos = new THREE.Vector3(x, FLOOR, z); this.prev = this.pos.clone(); this.yaw = Math.random() * 6; this.vy = 0; this.speed = 0; this.crouch = 0; this.pitch = 0; this.hold = null; this.look = 0; this.path = []; this.shootable = false; this.health = 100;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 1, z));
    this.col = world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.32).setCollisionGroups(GROUP.actor), this.body); owners.set(this.col.handle, this); actors.push(this); this.char.root.position.copy(this.pos);
  }
  face(p, dt, rate = 8) { const a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); let d = a - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * rate); const h = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); this.pitch = Math.atan2((p.y || 1.6) - this.pos.y - 1.6, Math.max(0.5, h)); }
  go(x, z) { this.path = findPath(this.pos.x, this.pos.z, x, z); }
  follow(speed, dt) {
    const t = this.path[0]; if (!t) { this.speed *= Math.exp(-dt * 10); return true; }
    const dx = t[0] - this.pos.x, dz = t[1] - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.4) { this.path.shift(); return !this.path.length; }
    this.speed += (speed - this.speed) * Math.min(1, dt * 8); const s = Math.min(d, this.speed * dt); this.pos.x += (dx / d) * s; this.pos.z += (dz / d) * s;
    let a = Math.atan2(dx, dz) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.yaw += a * Math.min(1, dt * 9); this.pitch = 0; return false;
  }
  jump() { if (this.pos.y <= FLOOR + 0.01) this.vy = 5.4; }
  fixed(dt) { this.prev.copy(this.pos); this.think?.(dt); if (this.vy || this.pos.y > FLOOR) { this.vy -= GRAVITY * dt; this.pos.y += this.vy * dt; if (this.pos.y <= FLOOR) { this.pos.y = FLOOR; this.vy = 0; } } this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + 0.88, z: this.pos.z }); }
  draw(a, dt) { this.char.root.position.lerpVectors(this.prev, this.pos, a); this.char.root.rotation.y = this.yaw; this.char.pose({ speed: this.speed, dt, air: this.pos.y > FLOOR + 0.05, crouch: this.crouch, hold: this.hold, pitch: this.pitch, look: this.look, stiff: this.stiff, sit: this.sit }); }
  detach() { if (this.gone) return; const i = actors.indexOf(this); if (i >= 0) actors.splice(i, 1); owners.delete(this.col.handle); world.removeRigidBody(this.body); this.drop?.(); this.gone = true; }
  remove() { if (this.gone) return; this.detach(); this.char.dispose(); }
  die(kick) { this.draw(1, 0); this.detach(); const v = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(this.speed); return new Ragdoll(this.char, this.scene, v, kick); }
}
const KINDS = ['crate', 'barrel', 'pallet', 'chair', 'tub', 'sofa', 'fence', 'ball', 'plate', 'tyre', 'tv'];
export class Bot extends Actor {
  constructor(scene, name, look, x, z, player, color) { super(scene, name, look, x, z); this.player = player; this.wait = Math.random() * 2; this.beam = new Beam(scene, color); this.mode = 'idle'; this.mine = []; }
  think(dt) {
    this.wait -= dt; const m = this.mode; this.crouch += ((m === 'bob' && Math.sin(performance.now() / 75) > 0 ? 1 : 0) - this.crouch) * Math.min(1, dt * 18);
    if (m === 'roam') { if (Math.random() < dt * 0.7) this.jump(); if (this.follow(this.run, dt)) this.next(); }
    else if (m === 'carry') { this.carry(dt); if (this.wait < 0) { this.drop(); this.next(); } }
    else { this.speed *= Math.exp(-dt * 10); if (m === 'bob' || m === 'stare') this.face(this.player.pos.clone().setY(this.player.pos.y + 1.5), dt); if (m === 'hop' && Math.random() < dt * 4) this.jump(); if (this.wait < 0) this.next(); }
  }
  next() {
    this.hold = null; const r = Math.random(), near = this.pos.distanceTo(this.player.pos) < 9;
    if (r < 0.4) { this.mode = 'roam'; this.run = Math.random() < 0.7 ? 9.5 : 5; const [x, z] = Math.random() < 0.6 ? randomSpot(this.player.pos.x, this.player.pos.z, 16) : randomSpot(0, 0, 45); this.go(x, z); }
    else if (r < 0.8) { this.mode = 'carry'; this.wait = 4 + Math.random() * 5; this.grab(); }
    else if (near && r < 0.9) { this.mode = 'bob'; this.wait = 1.6; } else { this.mode = pick(['hop', 'stare', 'idle']); this.wait = 1 + Math.random() * 2; }
  }
  grab() {
    let p = props.find((q) => !q.held && !q.frozen && q.owner !== 'you' && q.body.translation().y < 3 && Math.hypot(q.np?.x - this.pos.x, q.np?.z - this.pos.z) < 7);
    if (!p || Math.random() < 0.5) { const f = [Math.sin(this.yaw), Math.cos(this.yaw)], x = this.pos.x + f[0] * 2.6, z = this.pos.z + f[1] * 2.6; if (!isFree(x, z)) { this.mode = 'idle'; this.wait = 0.5; return; } const k = pick(KINDS); p = spawnProp(k, { x, y: 0.2 + halfHeight(k), z }, { yaw: this.yaw, owner: this.name }); this.mine.push(p); if (this.mine.length > 4) { const o = this.mine.shift(); if (!o.held) removeProp(o); } }
    this.prop = p; p.held = this; this.hold = 'two'; this.turn = Math.random() * 2 - 1; this.reach = 3 + Math.random() * 2; this.t = 0;
  }
  carry(dt) {
    const p = this.prop; if (!p || p.dead) { this.prop = null; this.wait = -1; return; } this.t += dt; this.speed *= Math.exp(-dt * 10); this.yaw += this.turn * dt; this.pitch = 0.25 + 0.35 * Math.sin(this.t * 1.3);
    const c = Math.cos(this.pitch), t = { x: this.pos.x + Math.sin(this.yaw) * c * this.reach, y: this.pos.y + 1.4 + Math.sin(this.pitch) * this.reach, z: this.pos.z + Math.cos(this.yaw) * c * this.reach }, b = p.body.translation(), k = 8;
    const v = new THREE.Vector3(t.x - b.x, t.y - b.y, t.z - b.z).multiplyScalar(k).clampLength(0, 16); p.body.setLinvel(v, true); const w = p.body.angvel(); p.body.setAngvel({ x: w.x * 0.9, y: w.y * 0.9, z: w.z * 0.9 }, true);
  }
  drop() { const p = this.prop; this.beam.hide(); this.prop = null; this.hold = null; if (!p || p.dead) return; p.held = null; if (!this.gone && Math.random() < 0.35) { freeze(p, true); play('freeze', { pos: p.np, vol: 0.4 }); } }
  draw(a, dt) { super.draw(a, dt); if (this.prop?.np && !this.prop.dead) { const s = this.char.root.position, o = new THREE.Vector3(s.x + Math.sin(this.yaw) * 0.75, s.y + 1.42 + this.pitch * 0.5, s.z + Math.cos(this.yaw) * 0.75); this.beam.show(o, new THREE.Vector3(Math.sin(this.yaw), this.pitch, Math.cos(this.yaw)), this.prop.mesh.position); } }
  remove() { if (this.gone) return; super.remove(); this.beam.dispose(); }
}
