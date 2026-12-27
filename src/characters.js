// Procedural people: a small bone rig, a walk cycle, and a physics ragdoll made from the same bones.
import * as THREE from 'three';
import { mat, tex, canvasTex } from './assets.js';
import { RAPIER, world, GROUP, owners } from './physics.js';

// A tube of elliptical rings. rings: [y, radiusX, radiusZ, offsetZ, offsetX]. +z is the front, at u = 0.5.
function loft(rings, seg = 14, pow = 1) {
  const p = [], uv = [], ix = [];
  const y0 = rings[0][0], y1 = rings.at(-1)[0];
  rings.forEach(([y, rx, rz, oz = 0, ox = 0]) => {
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, s = -Math.sin(a), c = -Math.cos(a), q = (v) => Math.sign(v) * Math.abs(v) ** pow;
      p.push(ox + q(s) * rx, y, oz + q(c) * rz); uv.push(i / seg, (y - y0) / (y1 - y0));
    }
  });
  const w = seg + 1;
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * w + i, b = a + 1, c = a + w, d = c + 1; ix.push(a, b, c, b, d, c); }
  for (const [r, f] of [[0, 1], [rings.length - 1, 0]]) { const c = p.length / 3, [y, , , oz = 0, ox = 0] = rings[r]; p.push(ox, y, oz); uv.push(0.5, f ? 0 : 1); for (let i = 0; i < seg; i++) f ? ix.push(c, r * w + i + 1, r * w + i) : ix.push(c, r * w + i, r * w + i + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
const geo = {};
function geometry() {
  if (geo.head) return geo;
  geo.head = loft([[0, .052, .055, -.012], [.06, .05, .055, -.01], [.075, .05, .066, .012], [.095, .064, .084, .014], [.13, .074, .094, .008], [.17, .078, .1, .002], [.21, .08, .104, -.002], [.25, .074, .097, -.006], [.28, .052, .07, -.01], [.295, .02, .03, -.012]], 20, .92);
  geo.nose = loft([[-.028, .017, .012], [-.02, .02, .022, .004], [.0, .013, .016, 0], [.035, .008, .006, -.008]], 8);
  geo.hair = loft([[.15, .083, .06, -.05], [.2, .087, .1, -.014], [.235, .087, .112, -.008], [.27, .072, .096, -.01], [.3, .046, .066, -.012], [.312, .012, .02, -.012]], 16);
  geo.ear = new THREE.SphereGeometry(.022, 8, 6).scale(.4, 1.2, .8);
  geo.torso = loft([[-.06, .15, .1], [.05, .142, .096], [.18, .15, .104, .004], [.3, .178, .12, .008], [.4, .192, .116, .002], [.46, .165, .092, -.004], [.5, .075, .066, -.008], [.52, .056, .056, -.01]], 20, .86);
  geo.hips = loft([[-.1, .13, .1, -.004], [-.03, .162, .116, -.006], [.05, .14, .094], [.08, .11, .08]], 16, .86);
  geo.uarm = loft([[-.3, .043, .043], [-.2, .049, .05], [-.08, .058, .06], [.0, .066, .066], [.05, .05, .052], [.07, .018, .02]], 12);
  geo.farm = loft([[-.27, .029, .033], [-.2, .036, .038], [-.08, .046, .047], [.0, .044, .045], [.03, .03, .03]], 12);
  geo.palm = loft([[-.36, .016, .036, .004], [-.32, .02, .043], [-.27, .024, .033], [-.25, .022, .028]], 10, .8);
  geo.finger = loft([[-.078, .007, .008], [-.04, .0095, .01], [0, .0105, .011]], 6);
  geo.thigh = loft([[-.45, .058, .062, .002], [-.3, .068, .074], [-.12, .086, .092], [.0, .09, .1, -.004], [.05, .07, .085]], 14);
  geo.shin = loft([[-.42, .05, .056, -.004], [-.36, .047, .052, -.006], [-.16, .058, .066, -.012], [0, .06, .064], [.03, .04, .045]], 14);
  geo.shoe = loft([[-.49, .046, .13, .055], [-.465, .05, .135, .055], [-.44, .046, .118, .046], [-.41, .045, .075, .012], [-.38, .042, .05, -.004]], 14, .62);
  return geo;
}
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function faceTex(o, r) {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = hex(o.skin); c.fillRect(0, 0, w, h);
    const Y = (y) => h - (y / .295) * h, X = (x) => w / 2 + x * 830; // metres on the face -> pixels
    const blot = (x, y, rx, ry, col) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.save(); c.translate(x, y); c.scale(rx, ry); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > .5 ? '90,40,20' : '255,220,190'},.05)`; c.fillRect(r() * w, r() * h, 3, 3); }
    blot(w / 2, Y(.03), 150, 34, 'rgba(60,25,10,0.5)');
    for (const s of [-1, 1]) {
      const x = X(s * .034), y = Y(.18);
      blot(x, y - 3, 34, 19, 'rgba(70,30,20,0.55)'); blot(X(s * .055), Y(.135), 34, 24, 'rgba(190,80,60,0.22)');
      c.fillStyle = '#e9e4da'; c.beginPath(); c.ellipse(x, y, 15, 6.5, 0, 0, 7); c.fill();
      c.fillStyle = o.eye || '#46301f'; c.beginPath(); c.arc(x, y - .5, 6, 0, 7); c.fill(); c.fillStyle = '#080605'; c.beginPath(); c.arc(x, y - .5, 3, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.fillRect(x + 1, y - 4, 2, 2);
      c.strokeStyle = 'rgba(40,18,10,.85)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y + 1, 16, 8, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
      c.strokeStyle = hex(o.hair); c.lineWidth = 5; c.beginPath(); c.moveTo(X(s * .016), Y(.198) + 2); c.quadraticCurveTo(X(s * .034), Y(.207) - 1, X(s * .056), Y(.197) + 1); c.stroke();
      blot(X(s * .009), Y(.128), 6, 4, 'rgba(50,15,10,0.8)');
    }
    blot(w / 2, Y(.125), 26, 9, 'rgba(80,30,20,0.4)');
    c.fillStyle = 'rgba(150,72,62,.75)'; c.beginPath(); c.ellipse(w / 2, Y(.104), 23, 6.5, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(50,14,12,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2 - 23, Y(.105)); c.quadraticCurveTo(w / 2, Y(.105) + (o.suit ? 0 : 3), w / 2 + 23, Y(.105)); c.stroke();
    blot(w / 2, Y(.092), 26, 5, 'rgba(70,30,20,0.35)');
    if (o.stubble) for (let i = 0; i < 1500; i++) { const a = (r() + r() - 1) * 120, y = Y(.125 - r() * .06); if (Math.abs(a) > 24 || Math.abs(y - Y(.104)) > 8) { c.fillStyle = 'rgba(30,22,18,.3)'; c.fillRect(w / 2 + a, y, 1.6, 1.6); } }
    if (o.suit) for (const s of [-1, 1]) { blot(X(s * .05), Y(.12), 12, 34, 'rgba(50,30,30,0.45)'); blot(X(s * .034), Y(.165), 18, 7, 'rgba(40,20,40,0.5)'); }
  });
}
function torsoTex(o) {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = hex(o.shirt); c.fillRect(0, 0, w, h);
    c.globalAlpha = .35; c.globalCompositeOperation = 'multiply'; c.drawImage(tex[o.suit ? 'suit' : 'cloth'].image, 0, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    const m = w / 2;
    if (o.suit) {
      c.fillStyle = '#d9d7cf'; c.beginPath(); c.moveTo(m - 40, 0); c.lineTo(m + 40, 0); c.lineTo(m, 140); c.fill();
      c.fillStyle = '#4a1518'; c.beginPath(); c.moveTo(m - 9, 14); c.lineTo(m + 9, 14); c.lineTo(m + 13, 110); c.lineTo(m, 138); c.lineTo(m - 13, 110); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 40, 0); c.lineTo(m + s * 58, 60); c.lineTo(m + s * 38, 68); c.lineTo(m, 142); c.stroke(); }
      c.beginPath(); c.moveTo(m, 140); c.lineTo(m + 4, h); c.stroke(); c.fillStyle = '#111'; for (const y of [158, 190]) { c.beginPath(); c.arc(m - 6, y, 4, 0, 7); c.fill(); }
    } else if (o.logo) { c.fillStyle = o.logoColor || '#f0f0f0'; c.font = 'bold 46px Arial Black, Arial'; c.textAlign = 'center'; c.fillText(o.logo, m, 120); }
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

export const BONES = ['hips', 'torso', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'thighL', 'thighR', 'shinL', 'shinR'];
export class Character {
  constructor(o) {
    const G = geometry(); let s = o.seed || 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4; i++) r();
    this.opts = o; this.root = new THREE.Group(); this.bone = {}; this.phase = r() * 6;
    const bone = (n, parent, x, y, z) => { const b = new THREE.Group(); b.position.set(x, y, z); b.userData.rest = b.position.clone(); parent.add(b); this.bone[n] = b; return b; };
    const put = (b, g, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = true; e.receiveShadow = true; b.add(e); return e; };
    const skin = new THREE.MeshLambertMaterial({ color: o.skin }), face = new THREE.MeshLambertMaterial({ map: faceTex(o, r) }), hair = new THREE.MeshLambertMaterial({ color: o.hair });
    const top = new THREE.MeshLambertMaterial({ map: torsoTex(o) }), sleeve = mat(o.suit ? 'suit' : 'cloth', o.shirt), legs = mat(o.suit ? 'suit' : 'denim', o.pants), shoe = new THREE.MeshLambertMaterial({ color: o.shoes || 0x1c1a18 });
    this.mats = [skin, face, hair, top];
    const hips = bone('hips', this.root, 0, .95, 0), torso = bone('torso', hips, 0, .08, 0), head = bone('head', torso, 0, .5, 0);
    put(hips, G.hips, legs); put(torso, G.torso, top); put(head, G.head, face); put(head, G.nose, skin, 0, .143, .098); put(head, G.hair, hair);
    for (const k of [-1, 1]) {
      put(head, G.ear, skin, k * .08, .165, -.004); const S = k > 0 ? 'L' : 'R';
      const ua = bone('uarm' + S, torso, k * .205, .425, 0), fa = bone('farm' + S, ua, 0, -.28, 0);
      put(ua, G.uarm, sleeve); put(fa, G.farm, o.suit || o.long ? sleeve : skin); put(fa, G.palm, skin);
      for (let i = 0; i < 4; i++) put(fa, G.finger, skin, 0, -.352, -.026 + i * .0185).userData.finger = true;
      const th = put(fa, G.finger, skin, -k * .004, -.3, .036); th.rotation.x = -.6; th.userData.finger = true;
      const t = bone('thigh' + S, hips, k * .092, -.03, 0), sh = bone('shin' + S, t, 0, -.43, 0);
      put(t, G.thigh, legs); put(sh, G.shin, legs); put(sh, G.shoe, shoe);
    }
  }
  // speed in m/s, along = forward component, for a readable run cycle
  pose({ speed = 0, dt = 0, air = false, crouch = 0, hold = null, pitch = 0, look = 0, stiff = false } = {}) {
    const b = this.bone, run = Math.min(1, speed / 9), k = Math.min(1, speed / 2.5);
    this.phase += dt * (speed > .3 ? 4.5 + speed * .95 : 1.6);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), idle = stiff ? 0 : Math.sin(this.phase) * .02 * (1 - k);
    const amp = k * (.45 + .55 * run);
    b.hips.position.y = .95 - crouch * .38 + k * Math.abs(c) * .05 - k * .03;
    b.hips.rotation.set(run * .12 + crouch * .15, s * .1 * k, 0); b.torso.rotation.set(run * .14 + idle + crouch * .3, -s * .22 * k, 0);
    b.head.rotation.set(-pitch * .7 - run * .2 - crouch * .4, look, 0);
    for (const [S, d] of [['L', s], ['R', -s]]) {
      const e = S === 'L' ? c : -c;
      b['thigh' + S].rotation.set(air ? (S === 'L' ? -.9 : -.25) : -d * amp - crouch * 1.35, 0, 0); b['shin' + S].rotation.set(air ? 1.1 : Math.max(0, e) * (.5 + run) * k + .06 + crouch * 1.75, 0, 0);
      const z = S === 'L' ? 1 : -1; b['uarm' + S].rotation.set(d * amp * .9 + idle, 0, z * (stiff ? .05 : .1 + run * .1)); b['farm' + S].rotation.set(-.12 - k * (.4 + run * .9), 0, 0);
    }
    if (hold) { const p = -1.42 - pitch; b.uarmR.rotation.set(p, .12, 0); b.farmR.rotation.set(-.12, 0, 0); if (hold === 'two') { b.uarmL.rotation.set(p + .1, -.62, 0, 'YXZ'); b.farmL.rotation.set(-.35, 0, 0); } }
    if (air && !hold) { b.uarmL.rotation.z = .9; b.uarmR.rotation.z = -.9; }
  }
  stretchArms(f, hand = 1) {
    for (const S of ['L', 'R']) for (const n of ['uarm', 'farm']) {
      const b = this.bone[n + S];
      for (const m of b.children) if (m.isMesh) { m.userData.y ??= m.position.y; m.scale.y = m.userData.finger ? f * hand : f; m.scale.x = m.scale.z = m.userData.finger ? hand : 1 + (hand - 1) * (n === 'farm' ? .25 : 0); m.position.y = m.userData.y * f; }
      if (n === 'farm') b.position.y = -.28 * f;
    }
  }
  dispose() { this.root.removeFromParent(); this.mats.forEach((m) => { m.map?.dispose(); m.dispose(); }); }
}

const SHAPE = { hips: [0, 0, .06, .13, 10], torso: [1, .24, .13, .15, 24], head: [1, .16, .03, .1, 5], uarm: [0, -.14, .09, .05, 3], farm: [0, -.18, .12, .045, 2.6], thigh: [0, -.2, .13, .08, 8], shin: [0, -.24, .17, .06, 5] };
const PARENT = { torso: 'hips', head: 'torso', uarmL: 'torso', uarmR: 'torso', farmL: 'uarmL', farmR: 'uarmR', thighL: 'hips', thighR: 'hips', shinL: 'thighL', shinR: 'thighR' };
export const ragdolls = [];
export class Ragdoll {
  constructor(char, scene, vel, kick) {
    this.char = char; this.parts = {}; char.root.updateWorldMatrix(true, true);
    const rest = {}; for (const n of BONES) rest[n] = char.bone[n].position.clone();
    for (const n of BONES) scene.attach(char.bone[n]);
    for (const n of BONES) {
      const o = char.bone[n], [, y, hh, r, m] = SHAPE[n.replace(/[LR]$/, '')];
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.position.x, o.position.y, o.position.z).setRotation(o.quaternion).setLinvel(vel.x, vel.y, vel.z).setAngularDamping(1.6).setLinearDamping(.1).setCcdEnabled(true));
      const col = world.createCollider(RAPIER.ColliderDesc.capsule(hh, r).setTranslation(0, y, 0).setMass(m).setFriction(.9).setCollisionGroups(GROUP.rag), body);
      owners.set(col.handle, { type: 'rag', rag: this, body, surf: 'flesh' }); this.parts[n] = { body, o, col, m };
    }
    for (const [n, p] of Object.entries(PARENT)) {
      const a = rest[n], z = { x: 0, y: 0, z: 0 }, hinge = /farm|shin/.test(n);
      const jd = hinge ? RAPIER.JointData.revolute(a, z, { x: 1, y: 0, z: 0 }) : RAPIER.JointData.spherical(a, z);
      const j = world.createImpulseJoint(jd, this.parts[p].body, this.parts[n].body, true);
      if (hinge) j.setLimits(...(n[0] === 's' ? [0, 2.3] : [-2.3, 0]));
    }
    if (kick) for (const n of ['torso', 'head']) { const q = this.parts[n]; q.body.applyImpulse({ x: kick.x * q.m, y: kick.y * q.m, z: kick.z * q.m }, true); }
    ragdolls.push(this);
  }
  sync() { for (const n of BONES) { const { body, o } = this.parts[n]; o.position.copy(body.translation()); o.quaternion.copy(body.rotation()); } }
  remove() { ragdolls.splice(ragdolls.indexOf(this), 1); for (const n of BONES) { const { body, o, col } = this.parts[n]; owners.delete(col.handle); world.removeRigidBody(body); o.removeFromParent(); } this.char.dispose(); }
}
