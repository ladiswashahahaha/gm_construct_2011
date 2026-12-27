// First-person tools: crowbar, physgun and (when the server hands it to you) a revolver.
import * as THREE from 'three';
import { mat, model } from './assets.js';
import { Character } from './characters.js';
import { BONE_NAMES, geometry } from './people.js';
import { raycast, G, GROUP } from './physics.js';
import { freeze, props } from './props.js';
import { play, setLoop } from './sound.js';
import { Beam, glowTex } from './beam.js';
import { $ } from './hud.js';
const M = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.rotation.set(rx, ry, rz); return e; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, r2 = r, s = 14) => new THREE.CylinderGeometry(r2, r, h, s), X90 = Math.PI / 2;
// Your own arms: the forearm and hand of the same body you see when you fall over.
export const YOU = { body: 'avg', skin: 0xd09c7c, hair: 0x2b1d14, shirt: 0x8a5a34, pants: 0x3a4252, long: true, hoodie: true };
function arm(flip) {
  const S = flip > 0 ? 'R' : 'L', c = new Character(YOU), keep = new Set(c.skeleton.bones.map((_, i) => i).filter((i) => { const n = BONE_NAMES()[i]; return n === 'uarm' + S || n === 'farm' + S || n === 'hand' + S || (n[0] === 'f' && /^f\d/.test(n) && n[3] === S); }));
  for (const m of c.meshes) { if (m !== c.face[0] && m.geometry !== geometry(c.v, 'long')) { m.visible = false; continue; } const g = m.geometry.clone(), I = m.geometry.index.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, ok = (v) => { let s = 0; for (let k = 0; k < 4; k++) if (keep.has(si[v * 4 + k])) s += sw[v * 4 + k]; return s > 150; }, out = []; for (let i = 0; i < I.length; i += 3) if (ok(I[i]) && ok(I[i + 1]) && ok(I[i + 2])) out.push(I[i], I[i + 1], I[i + 2]); g.setIndex(out); m.geometry = g; m.castShadow = false; }
  c.pose({ hold: 'two' }); c.bone['uarm' + S].rotation.set(-Math.PI / 2, 0, 0); c.bone['farm' + S].rotation.set(0, 0, 0); c.root.rotation.y = Math.PI; const g = new THREE.Group(); g.add(c.root); g.updateMatrixWorld(true); const h = c.bone['f3a' + S].getWorldPosition(new THREE.Vector3()).lerp(c.bone['hand' + S].getWorldPosition(new THREE.Vector3()), 0.3); c.root.position.sub(h); return g;
}
export class Weapons {
  constructor(scene, player, hooks) {
    this.scene = scene; this.player = player; this.hooks = hooks; this.vm = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(54, 1, 0.01, 10); this.hemi = new THREE.HemisphereLight(0xdfe9f5, 0x6d6450, 2.1); this.sun = new THREE.DirectionalLight(0xfff0d8, 2); this.sun.position.set(-1, 2, 1); this.vm.add(this.hemi, this.sun); this.vm.environment = scene.environment; this.vm.environmentIntensity = 0.6;
    this.beam = new Beam(scene, 0x4cc6ff); this.models = { crowbar: this.mkCrowbar(), physgun: this.mkPhysgun(), revolver: this.mkRevolver() };
    this.have = ['crowbar', 'physgun']; this.muzzle = new THREE.PointLight(0xffc070, 0, 14, 1.5); scene.add(this.muzzle); this.cur = null; this.t = 9; this.sway = new THREE.Vector2(); this.kick = 0; this.draw_ = 0; this.cool = 0; this.held = null; this.decals = []; for (const m of Object.values(this.models)) { m.visible = false; this.vm.add(m); }
    this.select('physgun');
  }
  mkCrowbar() { const g = new THREE.Group(), b = new THREE.Group(), m = model('crowbar_01'); m.scale.setScalar(0.92); m.rotation.y = Math.PI; m.position.y = -0.13; m.traverse((e) => { if (e.isMesh) { e.material = e.material.clone(); e.material.color.set(0xff8a78); e.material.envMapIntensity = 1; } }); b.add(m); const a = arm(1); a.rotation.set(0.75, 0.3, 0); b.rotation.set(-0.35, 0, 0.12); g.add(b, a); g.userData.home = [0.24, -0.24, -0.5]; return g; }
  mkPhysgun() { const g = new THREE.Group(), d = mat('metal', 0xb4bac2), o = mat('paint', 0xe08a2a), k = mat('metal', 0x74787e); this.core = new THREE.MeshBasicMaterial({ color: 0x4cc6ff });
    g.add(M(cyl(0.062, 0.3, 0.055), d, 0, 0, -0.08, X90), M(cyl(0.075, 0.09), o, 0, 0, 0.02, X90), M(cyl(0.04, 0.2, 0.046), this.core, 0, 0, -0.17, X90), M(box(0.05, 0.16, 0.06), k, 0.01, -0.1, 0.1, 0.3), M(cyl(0.05, 0.16, 0.036), k, 0, 0.01, 0.14, X90), M(box(0.05, 0.03, 0.16), k, 0, 0.07, 0.0)); for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.5, p = new THREE.Group(); p.add(M(box(0.024, 0.035, 0.2), o, 0, 0.082, -0.27, -0.12), M(box(0.02, 0.06, 0.025), d, 0, 0.064, -0.37, 0.5)); p.rotation.z = a; g.add(p); } for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(0.05, 0.006, 6, 16), k, 0, 0, -0.12 - i * 0.032));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0x4cc6ff, blending: THREE.AdditiveBlending, depthWrite: false })); this.glow.position.z = -0.38; g.add(this.glow); const a = arm(1); a.position.set(0.02, -0.11, 0.12); a.rotation.x = 0.5; const b = arm(-1); b.position.set(-0.09, -0.05, -0.08); b.rotation.y = -0.5; g.add(a, b); g.userData.home = [0.25, -0.25, -0.62]; return g; }
  mkRevolver() { const g = new THREE.Group(), s = mat('metal', 0xb9bec4), d = mat('metal', 0x5a5e64), w = mat('ply', 0x6b3c20); this.cylm = M(cyl(0.024, 0.052, 0.024, 6), d, 0, 0.032, -0.035, X90); g.add(M(cyl(0.0115, 0.19), s, 0, 0.044, -0.155, X90), M(box(0.016, 0.018, 0.19), s, 0, 0.026, -0.155), M(box(0.022, 0.062, 0.1), s, 0, 0.03, -0.02), this.cylm, M(box(0.006, 0.014, 0.014), d, 0, 0.062, -0.24), M(box(0.01, 0.03, 0.014), d, 0, 0.066, 0.035, -0.5), M(box(0.024, 0.09, 0.032), w, 0, -0.035, 0.035, 0.32), M(new THREE.TorusGeometry(0.02, 0.003, 6, 14), s, 0, -0.012, -0.012, 0, X90)); const a = arm(1); a.position.set(0.005, -0.03, 0.055); a.rotation.x = 0.35; const b = arm(-1); b.position.set(-0.05, -0.05, 0.05); b.rotation.y = -0.55; g.add(a, b); this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc36b, blending: THREE.AdditiveBlending, depthWrite: false })); this.flash.position.set(0, 0.044, -0.3); this.flash.visible = false; g.add(this.flash); g.userData.home = [0.11, -0.13, -0.44]; return g; }
  slots() { const s = $('#slots'); s.replaceChildren(...this.have.map((n, i) => { const d = document.createElement('div'); d.textContent = `${i + 1}  ${n[0].toUpperCase() + n.slice(1)}`; d.className = n === this.cur ? 'cur' : ''; return d; })); s.classList.add('on'); clearTimeout(this.st); this.st = setTimeout(() => s.classList.remove('on'), 1600); $('#ammo').hidden = this.cur !== 'revolver'; }
  strip() { this.release(); if (this.cur) this.models[this.cur].visible = false; this.cur = null; this.have = []; this.slots(); }
  select(n) { if (!n || n === this.cur || !this.have.includes(n) || (this.forced && n !== this.forced)) return; this.release(); if (this.cur) this.models[this.cur].visible = false; this.cur = n; this.models[n].visible = true; this.draw_ = 1; this.cool = 0.35; play('click', { vol: 0.4 }); this.slots(); }
  cycle(d) { const i = this.have.indexOf(this.cur); this.select(this.have[(i + d + this.have.length) % this.have.length]); }
  give(n) { if (!this.have.includes(n)) this.have.push(n); this.select(n); }
  take(n) { this.have = this.have.filter((x) => x !== n); if (this.cur === n) { this.models[n].visible = false; this.cur = null; this.select('crowbar'); } }
  aim(max, mask) { const p = this.player; return raycast(p.eyePos(), p.dir(), max, mask); }
  primary(down) {
    if (this.player.dead || !this.cur) return; this.fire = down;
    if (this.cur === 'physgun') { if (down) this.grab(); else this.release(); } else if (this.cur === 'revolver' && down) this.shoot();
  }
  swing() {
    this.cool = 0.42; this.t = 0; play('swing', { vol: 0.5 }); const h = this.aim(2.1, G.STATIC | G.PROP | G.ACTOR | G.RAG); if (!h) return;
    const o = h.owner, d = this.player.dir(); this.player.shake = Math.max(this.player.shake, 0.12); play(o?.surf === 'glass' ? 'glass' : o?.surf === 'grass' ? 'step_grass' : o?.surf || 'concrete', { pos: h.point, vol: 1 });
    if (o?.type === 'prop') { if (!o.frozen) o.body.applyImpulseAtPoint(d.clone().multiplyScalar(Math.min(130, o.def.mass * 4)), h.point, true); if (o.kind === 'redbarrel') this.hooks.barrel(o); this.hooks.hitProp?.(o); } else if (o?.type === 'rag') o.body.applyImpulseAtPoint(d.clone().multiplyScalar(30), h.point, true); else if (o?.type === 'world') { this.decal(h, 0.03); this.hooks.hitWorld?.(h, o); } else if (o?.type === 'actor') this.hooks.hitActor(o, 'crowbar', d);
  }
  shoot() {
    if (this.cool > 0) return; if (this.ammo === 0) { this.cool = 0.3; play('click', { vol: 0.6 }); return; }
    this.ammo--; this.hooks.ammo?.(); this.cool = 0.7; this.kick = 1; this.player.pitch = Math.min(1.5, this.player.pitch + 0.05); this.player.shake = 0.5; play('shot', { vol: 1 }); this.flash.visible = true; this.flash.scale.setScalar(0.3 + Math.random() * 0.15); this.flashT = 0.05; this.muzzle.position.copy(this.player.eyePos()).addScaledVector(this.player.dir(), 0.8); this.muzzle.intensity = 60;
    const h = this.aim(300, G.STATIC | G.PROP | G.ACTOR | G.RAG), d = this.player.dir(); if (!h) return; const o = h.owner;
    if (o?.type === 'actor') this.hooks.hitActor(o, 'revolver', d); else if (o?.type === 'prop') { if (o.kind === 'redbarrel') this.hooks.barrel(o); else if (!o.frozen) o.body.applyImpulseAtPoint(d.multiplyScalar(140), h.point, true); play(o.surf, { pos: h.point }); } else if (o?.type === 'rag') o.body.applyImpulseAtPoint(d.multiplyScalar(50), h.point, true); else { this.decal(h, 0.05); play('concrete', { pos: h.point, vol: 0.7 }); }
  }
  decal(h, s) { this.dm ||= new THREE.MeshBasicMaterial({ color: 0x14120f, transparent: true, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -4 }); const m = M(new THREE.CircleGeometry(s, 7), this.dm); m.position.copy(h.point).addScaledVector(h.normal, 0.006); m.lookAt(h.point.clone().add(h.normal)); this.scene.add(m); this.decals.push(m); if (this.decals.length > 40) { const o = this.decals.shift(); o.removeFromParent(); o.geometry.dispose(); } }
  grab() {
    const h = this.aim(90, G.STATIC | G.PROP); setLoop('hum', 0.09, 0.05); const p = h?.owner; if (p?.type !== 'prop' || p.held) return; if (p.frozen) freeze(p, false);
    this.held = p; p.held = this; p.col.setCollisionGroups(GROUP.held); this.reach = Math.max(1.6, h.dist); this.off = h.point.clone().sub(new THREE.Vector3().copy(p.body.translation())).applyQuaternion(new THREE.Quaternion().copy(p.body.rotation()).invert()); this.rel = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -this.player.yaw).multiply(new THREE.Quaternion().copy(p.body.rotation()));
  }
  release() { setLoop('hum', 0, 0.05); this.beam.hide(); const p = this.held; this.held = null; if (p && !p.dead) { p.held = null; p.col.setCollisionGroups(GROUP.prop); } }
  secondary() { const p = this.held; if (this.cur !== 'physgun' || !p) return; this.release(); freeze(p, true); play('freeze', { vol: 0.5 }); this.hooks.froze?.(); }
  wheel(d) { if (this.held) this.reach = Math.max(1.4, Math.min(60, this.reach * (d < 0 ? 1.12 : 0.89))); else this.cycle(d > 0 ? 1 : -1); }
  rotate(dx, dy) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * 0.008, dx * 0.008, 0)); this.rel.premultiply(q); }
  fixed(dt) {
    this.cool -= dt; if (this.cur === 'crowbar' && this.fire && this.cool <= 0 && !this.player.dead) this.swing();
    const p = this.held; if (!p) return; if (p.dead) { this.release(); return; }
    const pl = this.player, q = new THREE.Quaternion().copy(p.body.rotation()), grip = this.off.clone().applyQuaternion(q), t = pl.eyePos().addScaledVector(pl.dir(), this.reach).sub(grip), b = p.body.translation();
    p.body.setLinvel(new THREE.Vector3(t.x - b.x, t.y - b.y, t.z - b.z).multiplyScalar(14).clampLength(0, 45), true);
    const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pl.yaw).multiply(this.rel), e = want.multiply(q.invert()); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w); const a = 2 * Math.acos(Math.min(1, e.w)), s = Math.sqrt(Math.max(0, 1 - e.w * e.w)); p.body.setAngvel(s < 0.001 ? { x: 0, y: 0, z: 0 } : { x: (e.x / s) * a * 14, y: (e.y / s) * a * 14, z: (e.z / s) * a * 14 }, true);
  }
  frame(dt, camera, aspect) {
    const m = this.models[this.cur], pl = this.player; this.t += dt; this.draw_ *= Math.exp(-dt * 10); this.kick *= Math.exp(-dt * 9); this.sway.multiplyScalar(Math.exp(-dt * 9)); if (this.flashT > 0 && (this.flashT -= dt) <= 0) { this.flash.visible = false; this.muzzle.intensity = 0; }
    if (this.cam.aspect !== aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    if (m) { const sp = Math.min(1, Math.hypot(pl.vel.x, pl.vel.z) / 10) * (pl.grounded ? 1 : 0); this.bt = (this.bt || 0) + dt * (4 + sp * 9); const b = sp * 0.013, h = m.userData.home; m.position.set(h[0] + Math.sin(this.bt) * b + this.sway.x, h[1] - Math.abs(Math.cos(this.bt)) * b - this.draw_ * 0.3 + this.sway.y - pl.land * 0.3, h[2] + this.kick * 0.09); m.rotation.set(this.kick * 0.5 - this.draw_ * 0.7 + this.sway.y * 2, this.sway.x * 2, 0);
      if (this.cur === 'crowbar' && this.t < 0.36) { const u = this.t / 0.36, s = Math.sin(Math.PI * Math.min(1, u * 1.5)); m.rotation.x -= s * 1.15; m.rotation.z += s * 0.7; m.position.x -= s * 0.16; m.position.z -= s * 0.1; } }
    const active = this.cur === 'physgun' && this.fire; this.glow.scale.setScalar((active ? 0.3 : 0.12) + Math.random() * 0.04);
    if (active) { const f = pl.dir(), r = new THREE.Vector3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw)), up = new THREE.Vector3().crossVectors(r, f), a = camera.position.clone().addScaledVector(f, 0.75).addScaledVector(r, 0.24).addScaledVector(up, -0.2); let e; if (this.held && !this.held.dead) e = this.off.clone().applyQuaternion(this.held.mesh.quaternion).add(this.held.mesh.position); else { const h = this.aim(60, G.STATIC | G.PROP); e = h ? h.point : camera.position.clone().addScaledVector(f, 60); } this.beam.show(a, f, e); } else this.beam.hide();
  }
  forget() { this.release(); this.fire = false; }
}
