// People: a skinned body from people.js, a bone rig with a walk cycle, and a physics ragdoll on the same bones.
import * as THREE from 'three';
import { mat, tex, canvasTex } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';
import { variant, BONE_NAMES, PARENT_OF, geometry, hairGeometry, hairMaterial, skinMaterial, eyeMaterial, mouthMaterial, foldMap } from './people.js';
const hex = (c) => '#' + c.toString(16).padStart(6, '0'), cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// canvas layout: torso fills the lower 74% (front centre at x = 50%), sleeves the top 24%
function topTex(o) {
  return canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = hex(o.shirt); c.fillRect(0, 0, w, h); c.globalAlpha = 0.5; c.globalCompositeOperation = 'multiply'; const k = tex[o.suit ? 'suit' : 'cloth'].image; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.drawImage(k, i * 256, j * 256, 256, 256); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; const m = w / 2;
    if (o.suit) {
      c.fillStyle = '#cfccc2'; c.beginPath(); c.moveTo(m - 74, 262); c.lineTo(m + 74, 262); c.lineTo(m, 590); c.fill(); c.fillStyle = o.tie || '#2b0d10'; c.beginPath(); c.moveTo(m - 15, 290); c.lineTo(m + 15, 290); c.lineTo(m + 24, 500); c.lineTo(m, 585); c.lineTo(m - 24, 500); c.fill(); c.beginPath(); c.moveTo(m - 22, 262); c.lineTo(m + 22, 262); c.lineTo(m + 13, 306); c.lineTo(m - 13, 306); c.fill();
      for (const s of [-1, 1]) { c.fillStyle = hex(o.shirt); c.globalAlpha = 0.9; c.beginPath(); c.moveTo(m + s * 72, 262); c.lineTo(m + s * 128, 400); c.lineTo(m + s * 98, 424); c.lineTo(m + s * 3, 598); c.closePath(); c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 5; c.stroke(); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(m + s * 130 - 34, 720, 68, 6); }
      c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(m, 596); c.lineTo(m + 14, h); c.stroke(); c.fillStyle = '#0a0a0a'; for (const y of [625, 700]) { c.beginPath(); c.arc(m - 14, y, 8, 0, 7); c.fill(); }
    } else {
      if (o.logo) { c.fillStyle = o.logoColor || '#e8e6df'; c.font = '900 74px Arial Black, Arial'; c.textAlign = 'center'; c.fillText(o.logo, m, 505); c.globalAlpha = 0.25; c.globalCompositeOperation = 'destination-out'; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
      if (o.hoodie) { c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 5; c.beginPath(); c.moveTo(m, 262); c.lineTo(m, h); c.stroke(); c.strokeStyle = '#b8b8b0'; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 26, 275); c.lineTo(m + s * 32, 430); c.stroke(); } }
      if (o.stripe) { c.fillStyle = hex(o.stripe); c.fillRect(0, 430, w, 70); }
      if (o.vest) { c.fillStyle = hex(o.vest); c.fillRect(0, 380, w, 520); c.fillStyle = '#d8dcd8'; c.font = '900 60px Arial'; c.textAlign = 'center'; c.fillText(o.badge || '', m, 520); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 8; c.strokeRect(-10, 380, w + 20, 520); }
    }
    const g = c.createLinearGradient(0, 258, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); c.fillStyle = g; c.fillRect(0, 258, w, h);
  });
}
export const BONES = ['hips', 'torso', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'thighL', 'thighR', 'shinL', 'shinR'];
const lookMats = (o) => once('look' + JSON.stringify(o), () => ({ skin: skinMaterial(o), eyes: eyeMaterial(o), hair: hairMaterial(o.hair), top: new THREE.MeshStandardMaterial({ map: topTex(o), normalMap: foldMap(1.3, 1.1), normalScale: new THREE.Vector2(o.suit ? 0.08 : 0.12, o.suit ? 0.08 : 0.12), roughness: 0.92 }), legs: (() => { const t = mat(o.suit ? 'suit' : 'denim', o.pants).clone(); for (const k of ['map', 'normalMap', 'roughnessMap']) { t[k] = t[k].clone(); t[k].repeat.set(1.6, 3.4); t[k].needsUpdate = true; } t.normalMap = foldMap(1, 1.6); t.normalScale.set(o.suit ? 0.08 : 0.14, o.suit ? 0.08 : 0.14); return t; })(), shoes: new THREE.MeshStandardMaterial({ color: o.shoes || 0x1d1b1a, roughness: o.suit ? 0.25 : 0.8 }), mouth: once('mouth', mouthMaterial) }));
let uncanny;
function uncannyFace() { // our own drawn-on look: perfectly round lamp eyes and a smile that goes too far
  return uncanny ||= canvasTex(512, 512, (c) => {
    for (const x of [172, 340]) { const g = c.createRadialGradient(x, 176, 30, x, 176, 92); g.addColorStop(0, 'rgba(8,6,10,.95)'); g.addColorStop(1, 'rgba(8,6,10,0)'); c.fillStyle = g; c.fillRect(x - 95, 80, 190, 190); c.fillStyle = '#f3f2ec'; c.beginPath(); c.ellipse(x, 176, 47, 52, 0, 0, 7); c.fill(); c.lineWidth = 6; c.strokeStyle = '#0a080a'; c.stroke(); c.fillStyle = '#060506'; c.beginPath(); c.arc(x + (x < 256 ? 6 : -6), 180, 9, 0, 7); c.fill(); }
    c.beginPath(); c.moveTo(60, 268); c.quadraticCurveTo(256, 420, 452, 268); c.quadraticCurveTo(420, 470, 256, 480); c.quadraticCurveTo(92, 470, 60, 268); c.closePath(); c.save(); c.clip(); c.fillStyle = '#120708'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#e9e4d2'; for (let i = 0; i < 17; i++) { const u = i / 16, x = 62 + u * 376, y = 268 + 4 * 76 * u * (1 - u) * 0.98; c.beginPath(); c.roundRect(x, y - 14, 20, 52, 6); c.fill(); } for (let i = 0; i < 13; i++) { const u = i / 12, x = 104 + u * 292, y = 402 + 4 * 64 * u * (1 - u); c.beginPath(); c.roundRect(x, y - 26, 20, 60, 6); c.fill(); } c.restore(); c.lineWidth = 8; c.strokeStyle = '#0c0607'; c.stroke();
    for (const s of [[60, 268, -1], [452, 268, 1]]) { c.lineWidth = 5; c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[0] + s[2] * 18, s[1] - 18, s[0] + s[2] * 14, s[1] - 48); c.stroke(); }
  });
}
export class Character {
  constructor(o) {
    this.opts = o; const v = this.v = variant(o.body || 'avg'), names = BONE_NAMES(), par = PARENT_OF(), J = v.joints; this.root = new THREE.Group(); this.bone = {}; this.skin = {}; this.phase = (o.seed || 1) * 1.7;
    for (const n of names) { const b = new THREE.Group(), s = new THREE.Group(), p = par[n], a = J[n], q = p ? J[p] : [0, 0, 0]; b.position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); b.userData.rest = b.position.clone(); b.add(s); (p ? this.bone[p] : this.root).add(b); this.bone[n] = b; this.skin[n] = s; }
    this.H = J.hips[1]; const sk = new THREE.Skeleton(names.map((n) => this.skin[n]), names.map((n) => new THREE.Matrix4().makeTranslation(-J[n][0], -J[n][1], -J[n][2]))), M = lookMats(o); this.skeleton = sk; this.meshes = [];
    const top = o.suit ? 'jacket' : o.long ? 'long' : 'tee', put = (g, m) => { const e = new THREE.SkinnedMesh(g, m); e.bind(sk, new THREE.Matrix4()); e.frustumCulled = false; e.castShadow = e.receiveShadow = true; this.root.add(e); this.meshes.push(e); return e; };
    this.face = [put(geometry(v, o.suit || o.long ? 'skin_long' : 'skin_tee'), M.skin), put(geometry(v, 'eyes'), M.eyes), put(geometry(v, 'mouth'), M.mouth)]; if (!o.bald) this.face.push(put(hairGeometry(v, o.hairLen || 0.02, o.woman ? 10 : 8), M.hair)); put(geometry(v, top), M.top); put(geometry(v, 'pants'), M.legs); put(geometry(v, 'shoes'), M.shoes); this.face[3] && (this.face[3].castShadow = false);
    if (o.uncanny) { const g = new THREE.PlaneGeometry(0.175, 0.185, 12, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -(P.getX(i) ** 2) * 7.5); this.mask = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: uncannyFace(), transparent: true, alphaTest: 0.05, roughness: 0.9, emissive: 0xffffff, emissiveMap: uncannyFace(), emissiveIntensity: 0.16 })); const e = this.eyeC(); this.mask.position.set(0, e.y - J.head[1] - 0.034, e.z - J.head[2] + 0.052); this.bone.head.add(this.mask); this.morph(0.5, 0); }
    if (o.grin) this.morph(o.grin, 0); this.fing = names.filter((n) => /^f\d/.test(n));
  }
  eyeC() { const g = geometry(this.v, 'eyes'); g.computeBoundingBox(); return g.boundingBox.getCenter(new THREE.Vector3()); }
  morph(grin, scream) { for (const m of this.face) if (m.morphTargetInfluences) { m.morphTargetInfluences[0] = grin; m.morphTargetInfluences[1] = scream; } this.bone.jaw.rotation.x = scream * 0.35 + grin * 0.06; }
  pose({ speed = 0, dt = 0, air = false, crouch = 0, hold = null, pitch = 0, look = 0, stiff = false, sit = false, back = 1 } = {}) {
    const b = this.bone, run = Math.min(1, speed / 9), k = Math.min(1, speed / 2.5); this.phase += dt * back * (speed > 0.3 ? 4.2 + speed * 0.95 : 1.5);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), idle = stiff ? 0 : Math.sin(this.phase) * 0.018 * (1 - k), amp = k * (0.42 + 0.55 * run), H = this.H;
    b.hips.position.y = H - crouch * H * 0.42 + k * Math.abs(c) * 0.045 - k * 0.03 - (sit ? H * 0.48 : 0); b.hips.rotation.set(run * 0.12 + crouch * 0.18, s * 0.1 * k, s * 0.03 * k); b.torso.rotation.set(run * 0.12 + idle + crouch * 0.35, -s * 0.2 * k + (stiff ? 0 : Math.sin(this.phase * 0.37) * 0.04 * (1 - k)), 0); b.head.rotation.set(-pitch * 0.7 - run * 0.2 - crouch * 0.45, look, 0);
    for (const [S, d, e, z] of [['L', s, c, 1], ['R', -s, -c, -1]]) {
      const kn = air ? 1.1 : Math.max(0, e) * (0.5 + run) * k + 0.05 + crouch * 1.85, th = air ? (S === 'L' ? -0.9 : -0.25) : -d * amp - crouch * 1.45;
      b['thigh' + S].rotation.set(sit ? -1.5 : th, 0, -z * (0.075 - crouch * 0.2)); b['shin' + S].rotation.set(sit ? 1.5 : kn, 0, 0); b['foot' + S].rotation.set(sit ? 0 : air ? 0.5 : -(th + kn) * 0.75 - run * 0.12, 0, z * 0.06);
      b['uarm' + S].rotation.set(d * amp * 0.9 + idle, 0, z * (stiff ? 0.06 : 0.1 + run * 0.1)); b['farm' + S].rotation.set(-0.16 - k * (0.4 + run * 0.95), 0, 0); b['hand' + S].rotation.set(0, 0, 0);
    }
    const curl = hold ? 1.0 : 0.28 + run * 0.6; for (const n of this.fing) { const z = n[3] === 'L' ? -1 : 1; b[n].rotation.set(0, 0, z * curl * (n[1] === '1' ? 0.35 : 1) * (n[2] === 'b' ? 1.3 : 0.8)); }
    if (hold) { const p = -1.42 - pitch; b.uarmR.rotation.set(p, 0.12, 0); b.farmR.rotation.set(-0.12, 0, 0); if (hold === 'two') { b.uarmL.rotation.set(p + 0.1, -0.62, 0, 'YXZ'); b.farmL.rotation.set(-0.35, 0, 0); } }
    if (air && !hold) { b.uarmL.rotation.z = 0.9; b.uarmR.rotation.z = -0.9; }
  }
  // lengthen arms by f and fingers by g without skewing what hangs off them
  stretchArms(f, g = 1) {
    for (const S of ['L', 'R']) { const th = 1 + (f - 1) * 0.16; for (const n of ['uarm', 'farm']) { this.skin[n + S].scale.set(th, f, th); } this.skin['hand' + S].scale.setScalar(1 + (g - 1) * 0.34); this.bone['farm' + S].position.copy(this.bone['farm' + S].userData.rest).multiplyScalar(f); this.bone['hand' + S].position.copy(this.bone['hand' + S].userData.rest).multiplyScalar(f); }
    for (const n of this.fing) { const b = this.bone[n], h = 1 + (g - 1) * 0.34; this.skin[n].scale.set(1 + (g - 1) * 0.18, g, 1 + (g - 1) * 0.18); b.position.copy(b.userData.rest).multiplyScalar(n[2] === 'b' ? g : h); }
  }
  dispose() { this.root.removeFromParent(); this.skeleton.dispose(); }
}
const SHAPE = { hips: [0, 0, 0.06, 0.13, 10], torso: [1, 0.2, 0.13, 0.15, 24], head: [1, 0.1, 0.03, 0.1, 5], uarm: [0, -0.13, 0.08, 0.05, 3], farm: [0, -0.18, 0.13, 0.042, 2.6], thigh: [0, -0.21, 0.14, 0.075, 8], shin: [0, -0.24, 0.17, 0.055, 5] };
const PARENT = { torso: 'hips', head: 'torso', uarmL: 'torso', uarmR: 'torso', farmL: 'uarmL', farmR: 'uarmR', thighL: 'hips', thighR: 'hips', shinL: 'thighL', shinR: 'thighR' };
export const ragdolls = [];
export class Ragdoll {
  constructor(char, scene, vel, kick) {
    this.char = char; this.parts = {}; char.root.updateWorldMatrix(true, true); const rest = {}; for (const n of BONES) rest[n] = char.bone[n].position.clone(); for (const n of BONES) scene.attach(char.bone[n]);
    for (const n of BONES) {
      const o = char.bone[n], [, y, hh, r, m] = SHAPE[n.replace(/[LR]$/, '')], body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.position.x, o.position.y, o.position.z).setRotation(o.quaternion).setLinvel(vel.x, vel.y, vel.z).setAngularDamping(1.6).setLinearDamping(0.1).setCcdEnabled(true));
      const col = world.createCollider(RAPIER.ColliderDesc.capsule(hh, r).setTranslation(0, y, 0).setMass(m).setFriction(0.9).setCollisionGroups(GROUP.rag), body); owners.set(col.handle, { type: 'rag', rag: this, body, surf: 'flesh' }); this.parts[n] = { body, o, col, m };
    }
    for (const [n, p] of Object.entries(PARENT)) { const z = { x: 0, y: 0, z: 0 }, hinge = /farm|shin/.test(n), j = world.createImpulseJoint(hinge ? RAPIER.JointData.revolute(rest[n], z, { x: 1, y: 0, z: 0 }) : RAPIER.JointData.spherical(rest[n], z), this.parts[p].body, this.parts[n].body, true); if (hinge) j.setLimits(...(n[0] === 's' ? [0, 2.3] : [-2.3, 0])); }
    if (kick) for (const n of ['torso', 'head']) { const q = this.parts[n]; q.body.applyImpulse({ x: kick.x * q.m, y: kick.y * q.m, z: kick.z * q.m }, true); } ragdolls.push(this);
  }
  sync() { for (const n of BONES) { const { body, o } = this.parts[n]; o.position.copy(body.translation()); o.quaternion.copy(body.rotation()); } }
  remove() { const i = ragdolls.indexOf(this); if (i < 0) return; ragdolls.splice(i, 1); for (const n of BONES) { const { body, o, col } = this.parts[n]; owners.delete(col.handle); world.removeRigidBody(body); o.removeFromParent(); } this.char.dispose(); }
}

