// First-person movement using the classic Source rules: ground friction, acceleration, air control.
import * as THREE from 'three';
import { RAPIER, world, GROUP, GRAVITY, raycast, G } from './physics.js';
import { play } from './sound.js';
const U = 0.0254; // one unit is one inch
const WALK = 200 * U, RUN = 400 * U, DUCK = 100 * U, JUMP = 212 * U, ACCEL = 10, AIR_ACCEL = 10, AIR_CAP = 30 * U, FRICTION = 8, STOP = 100 * U;
const R = 0.36, STAND = 1.83, CROUCH = 0.95;
export class Player {
  constructor(camera, spawn = [0, 0.1, 10, 0]) {
    this.camera = camera; this.pos = new THREE.Vector3(0, 0.1, 10); this.prev = this.pos.clone(); this.vel = new THREE.Vector3(); this.yaw = 0; this.pitch = 0;
    this.duck = 0; this.grounded = false; this.keys = {}; this.locked = false; this.dead = false; this.health = 100; this.step = 0; this.bob = 0; this.shake = 0; this.noclip = false; this.land = 0; this.rise = 0;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 10));
    this.col = world.createCollider(RAPIER.ColliderDesc.capsule(STAND / 2 - R, R).setCollisionGroups(GROUP.player), this.body);
    this.teleport(...spawn);
    const c = this.ctl = world.createCharacterController(0.02); c.enableAutostep(18 * U, 0.15, true); c.enableSnapToGround(0.3); c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(60); c.setMaxSlopeClimbAngle(0.8); c.setMinSlopeSlideAngle(0.85);
  }
  get eye() { return (1.63 - this.duck * 0.75); }
  eyePos(a = 1) { return new THREE.Vector3().lerpVectors(this.prev, this.pos, a).add(new THREE.Vector3(0, this.eye, 0)); }
  dir() { return new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  look(dx, dy) { if (this.dead) return; const s = 0.0022; this.yaw -= dx * s; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - dy * s)); }
  teleport(x, y, z, yaw) { this.pos.set(x, y, z); this.prev.copy(this.pos); this.vel.set(0, 0, 0); if (yaw !== undefined) this.yaw = yaw; this.sync(); }
  sync() { const h = this.duck > 0.5 ? CROUCH : STAND; this.body.setTranslation({ x: this.pos.x, y: this.pos.y + h / 2, z: this.pos.z }, true); }
  fixed(dt) {
    this.prev.copy(this.pos); if (this.dead) return;
    const k = this.keys, L = this.locked, f = L ? 0 : (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = L ? 0 : (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const wantDuck = !L && (k.ControlLeft || k.KeyC);
    if (wantDuck && this.duck < 0.5) this.setHull(true); else if (!wantDuck && this.duck > 0.5 && !this.ducked) this.setHull(false);
    this.duck += ((this.ducked ? 1 : 0) - this.duck) * Math.min(1, dt * 14); if (!wantDuck && this.ducked && this.roomToStand()) this.setHull(false);
    const wish = new THREE.Vector3(-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s, 0, -Math.cos(this.yaw) * f - Math.sin(this.yaw) * s);
    const max = this.ducked ? DUCK : k.ShiftLeft ? RUN : WALK; if (wish.lengthSq()) wish.normalize();
    if (this.noclip) { const d = this.dir().multiplyScalar(f).addScaledVector(new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), s); if (k.Space) d.y += 1; this.pos.addScaledVector(d, (k.ShiftLeft ? 28 : 13) * dt); this.pos.y = Math.max(0.1, this.pos.y); this.vel.set(0, 0, 0); this.sync(); return; }
    const v = this.vel; let jumped = false;
    if (this.grounded && !L && k.Space && !this.held) { v.y = JUMP; this.grounded = false; jumped = true; this.held = true; play('step_' + this.surface(), { vol: 0.35 }); }
    if (!k.Space) this.held = false;
    if (this.grounded) {
      const sp = Math.hypot(v.x, v.z); if (sp > 0) { const n = Math.max(0, sp - Math.max(sp, STOP) * FRICTION * dt) / sp; v.x *= n; v.z *= n; }
      this.accel(wish, max, ACCEL, max, dt); v.y = Math.min(v.y, 0) - GRAVITY * dt * 0.5;
    } else { this.accel(wish, Math.min(max, AIR_CAP), AIR_ACCEL, max, dt); v.y -= GRAVITY * dt; }
    if (jumped) this.ctl.disableSnapToGround(); else if (this.grounded) this.ctl.enableSnapToGround(0.3); else this.ctl.disableSnapToGround();
    const move = { x: v.x * dt, y: v.y * dt, z: v.z * dt };
    this.ctl.computeColliderMovement(this.col, move, undefined, GROUP.player);
    const m = this.ctl.computedMovement(), was = this.grounded, fall = v.y; this.grounded = this.ctl.computedGrounded() && !jumped;
    // clip velocity against whatever we slid along
    const ax = m.x / dt, az = m.z / dt, climb = was && this.grounded && m.y > 0.002; if (!climb && Math.abs(ax) < Math.abs(v.x) * 0.98) v.x = ax; if (!climb && Math.abs(az) < Math.abs(v.z) * 0.98) v.z = az;
    if (v.y > 0 && m.y < move.y * 0.5) v.y = 0; if (this.grounded && v.y < 0) v.y = 0;
    this.pos.x += m.x; this.pos.y += m.y; this.pos.z += m.z; this.sync();
    if (!was && this.grounded && fall < -4) { this.land = Math.min(0.16, -fall * 0.012); play('step_' + this.surface(), { vol: Math.min(1, -fall / 10) }); }
    if (was && this.grounded && m.y > 0.08) this.rise = Math.min(0.5, this.rise + m.y); this.rise *= Math.exp(-dt * 14); // glide up steps
    this.land *= Math.exp(-dt * 9);
    const sp = Math.hypot(v.x, v.z); if (this.grounded && sp > 1) { this.step += sp * dt; if (this.step > (sp > 7 ? 2.9 : 1.75)) { this.step = 0; play('step_' + this.surface(), { vol: sp > 7 ? 0.42 : this.ducked ? 0.1 : 0.24 }); } }
    this.shake *= Math.exp(-dt * 3);
  }
  accel(w, wishspeed, a, full, dt) { const cur = this.vel.x * w.x + this.vel.z * w.z, add = wishspeed - cur; if (add <= 0) return; const s = Math.min(add, a * full * dt); this.vel.x += w.x * s; this.vel.z += w.z * s; }
  setHull(d) { this.ducked = d; this.col.setHalfHeight((d ? CROUCH : STAND) / 2 - R); this.sync(); if (!d) this.duck = Math.min(this.duck, 0.49); }
  roomToStand() { return !raycast({ x: this.pos.x, y: this.pos.y + CROUCH - 0.05, z: this.pos.z }, { x: 0, y: 1, z: 0 }, STAND - CROUCH + 0.08, G.STATIC); }
  surface() { const h = raycast({ x: this.pos.x, y: this.pos.y + 0.4, z: this.pos.z }, { x: 0, y: -1, z: 0 }, 1, G.STATIC | G.PROP); const s = h?.owner?.surf; return s === 'grass' || s === 'metal' || s === 'wood' ? s : 'concrete'; }
  view(a) {
    const c = this.camera, p = this.eyePos(a), n = this.shake; c.position.copy(p); c.position.y -= this.land + this.rise;
    c.rotation.set(this.pitch + (Math.random() - 0.5) * n * 0.05, this.yaw + (Math.random() - 0.5) * n * 0.05, (Math.random() - 0.5) * n * 0.05 - (this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)) * 0.0012, 'YXZ');
  }
}
