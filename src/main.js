import * as THREE from 'three';
import { loadTextures, tex } from './assets.js';
import { initPhysics, world, RAPIER } from './physics.js';
import { buildMap } from './map.js';
import { initProps, props, spawnProp, removeProp, stepProps, drawProps, DEFS, halfHeight } from './props.js';
import { raycast, G } from './physics.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { actors } from './actors.js';
import { Character, Ragdoll, ragdolls } from './characters.js';
import { Beam, glowTex } from './beam.js';
import { Story } from './story.js';
import { initSound, resumeSound, listen, play, setMaster } from './sound.js';
import * as hud from './hud.js';
const { $, el } = hud, TEST = new URLSearchParams(location.search).has('test'), STEP = 1 / 60;
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.05, 700); Beam.camera = camera;
const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x8a8468, 1.75), sun = new THREE.DirectionalLight(0xfff1d6, 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 260 }); scene.add(hemi, sun, sun.target);
scene.fog = new THREE.Fog(0xb9cde0, 60, 420); let sky;
const SUN = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

const game = window.G = {
  scene, camera, name: 'Player', state: 'title', mood: 0, moodTo: 0, moodRate: 0, undoList: [], spawned: 0,
  // 0 = sunny day on construct, 1 = the chase
  setMood(v, time) { this.moodTo = v; this.moodRate = time ? Math.abs(v - this.mood) / time : 1e9; },
  applyMood(dt) { const d = this.moodTo - this.mood; this.mood += Math.sign(d) * Math.min(Math.abs(d), this.moodRate * dt); const m = this.mood, c = new THREE.Color(0xb9cde0).lerp(new THREE.Color(0x8d8f8a), Math.min(1, m * 1.6)).lerp(new THREE.Color(0x3a3232), Math.max(0, m - 0.62) * 2.6); scene.fog.color.copy(c); scene.fog.near = 60 - 52 * m; scene.fog.far = 420 - 325 * Math.min(1, m * 1.35) ** 0.8; sun.intensity = 2.7 - 2.1 * m; hemi.intensity = 1.75 - 0.75 * m; sky.material.color.setScalar(1).lerp(c, Math.min(1, m * 1.5)); if (m > 0.6) sky.material.color.multiplyScalar(1 - (m - 0.6) * 1.5); renderer.setClearColor(c); this.weapons.sun.intensity = 2 - 1.3 * m; this.weapons.hemi.intensity = 2.1 - 0.9 * m; },
  updateAmmo() { $('#ammo b').textContent = this.weapons.ammo ?? 0; this.weapons.slots(); },
  beacon(p) { this.beaconProp = p; if (!this.lamp) { this.lamp = new THREE.PointLight(0xff3a1c, 0, 16, 1.4); this.lampS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff4020, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); scene.add(this.lamp, this.lampS); } this.lampS.visible = !!p; this.lamp.intensity = 0; },
  explosion(pos) { this.booms = []; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: i < 15 ? 0xffa030 : 0x3a3430, blending: i < 15 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, fog: false })); s.position.copy(pos); s.userData.v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(4 + Math.random() * 13); scene.add(s); this.booms.push(s); } this.boomT = 0; hud.tint('#fff2cf', 0.95, 0); setTimeout(() => hud.tint('#fff2cf', 0, 0.5), 60); },
  die(pos) { const P = this.player, look = { name: 'you', skin: 0xc89878, hair: 0x2b1d14, shirt: 0xb5651d, pants: 0x3a4252 }, c = new Character(look); c.root.position.copy(P.pos); c.root.rotation.y = P.yaw + Math.PI; scene.add(c.root); const k = P.pos.clone().sub(pos).setY(0.9).normalize().multiplyScalar(13); this.corpse = new Ragdoll(c, scene, P.vel, k); this.deathCam = P.eyePos(); this.weapons.models[this.weapons.cur].visible = false; $('#hp b').textContent = '0'; },
  caught() { this.state = 'over'; document.exitPointerLock?.(); const p = el('div', 'panel'); p.append(el('h1', '', 'You are still connected.'), el('p', '', 'It has your name now.'), hud.button('Try again', () => { hud.screen(null); this.state = 'play'; lock(); this.story.retry(); })); hud.screen(p, 'black'); },
  end() {
    this.state = 'over'; document.exitPointerLock?.(); $('#hud').hidden = true; play('click', { vol: 0.6 });
    const d = el('div', 'dialog'), b = el('div'); b.append(el('p', '', 'Disconnected from server.'), hud.button('OK', () => { const p = el('div', 'panel'); p.append(el('h1', '', 'End of Chapter 1')); const r = el('div', 'row'); r.append(el('span', '', 'build whatever 24/7 | no rules'), el('span', '', 'gm_construct'), el('span', '', '1/16')); p.append(el('p', '', 'The server is still up. One player is online:'), r, el('p', '', this.name), hud.button('Play again', () => location.reload())); hud.screen(p, 'black'); })); d.append(el('h3', '', 'Disconnected'), b); hud.screen(d, 'black');
  },
};
function lock() { if (TEST) return; try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch { /* shown as paused */ } }

async function boot() {
  const p = el('div', 'panel'), bar = el('div', 'load'), fill = el('i'); bar.append(fill); p.append(el('p', '', 'Loading...'), bar); hud.screen(p);
  await Promise.all([loadTextures((v) => { fill.style.width = v * 90 + '%'; }), initPhysics()]); fill.style.width = '100%';
  sky = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 20, 0, Math.PI * 2, 0, (Math.PI * 560) / 1024), new THREE.MeshBasicMaterial({ map: tex.sky, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  buildMap(scene); initProps(scene); const P = game.player = new Player(camera);
  game.weapons = new Weapons(scene, P, { barrel: (b) => game.story.explode(b), hitActor: (a, how, d) => { if (how === 'revolver' && a.shootable) game.story.corpse = a.die(d.clone().multiplyScalar(5).setY(1.6)); else play('flesh', { pos: a.pos }); } });
  for (const [k, x, z, r] of [['crate', 7, -6, 0.3], ['crate', 8.2, -5.4, 0], ['crate', 7.6, -5.8, 0.5, 1], ['barrel', -8, -4, 0], ['barrel', -8.8, -3.4, 0], ['pallet', -6, 6, 0.4], ['sofa', 12, 5, -1.2], ['tub', -14, -9, 0.7], ['fence', 4, -12, 0.1], ['chair', 11, 8, 2], ['crate', 60, -8, 0.2], ['crate', 62, -10, 0], ['barrel', 63, -20, 0], ['sofa', -50, -5, 0], ['chair', -55, -6, 1]]) spawnProp(k, new THREE.Vector3(x, 0.6 + (k === 'crate' && r === 0.5 ? 1.05 : 0), z), { yaw: r, silent: true });
  icons(); resize(); title();
}
function title() {
  const p = el('div', 'panel'); p.append(el('h1', '', 'gm_construct'));
  const w = el('p', 'warn', 'Content warning: this is a horror game. It has loud scares, flashing light, gun violence, death themes, and a character who repeatedly types "kys" in chat.');
  const l = el('label', '', 'Your name'), i = el('input'); i.type = 'text'; i.maxLength = 24; i.value = store('name') || 'Player'; l.append(i);
  const s = el('label', '', 'Mouse speed'), si = el('input'); si.type = 'range'; si.min = 0.3; si.max = 3; si.step = 0.1; si.value = store('sens') || 1; s.append(si); si.addEventListener('input', () => store('sens', si.value));
  const go = () => { game.name = i.value.trim() || 'Player'; store('name', game.name); lock(); initSound(); join(); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const k = el('div', 'keys'); for (const [a, b] of [['WASD', 'move, Shift to sprint, Space to jump, Ctrl or C to crouch'], ['1 2 or wheel', 'switch tools'], ['Left click', 'grab or swing'], ['Right click', 'freeze what you are holding'], ['Q / Z', 'spawn props / undo'], ['E + mouse', 'rotate what you are holding'], ['Y / Tab / V', 'chat / players / noclip']]) k.append(el('b', '', a), el('span', '', b));
  p.append(w, l, s, hud.button('Join server', go), k, el('p', 'foot', 'Unofficial fan project, not affiliated with or endorsed by Facepunch or Valve. Inspired by the work of Two Idiot Germans. Headphones recommended.')); hud.screen(p);
}
function join() {
  const p = el('div', 'panel'), t = el('p', '', 'Retrieving server info...'), bar = el('div', 'load'), f = el('i'); bar.append(f); p.append(el('h1', '', 'build whatever 24/7 | no rules'), el('p', '', 'gm_construct'), t, bar); hud.screen(p);
  const steps = ['Mounting addons...', 'Precaching resources...', 'Sending client info...']; steps.forEach((s, i) => setTimeout(() => { t.textContent = s; f.style.width = (i + 1) * 33 + '%'; }, 450 * (i + 1)));
  setTimeout(() => { hud.screen(null); $('#hud').hidden = false; game.state = 'play'; game.story = new Story(game); game.story.run(); game.weapons.slots(); if (!TEST && !document.pointerLockElement) pause(); }, TEST ? 0 : 2100);
}
function pause() {
  if (game.state !== 'play') return; game.state = 'pause'; setMaster(0.12); keysUp(); const p = el('div', 'panel'); const s = el('label', '', 'Mouse speed'), si = el('input'); si.type = 'range'; si.min = 0.3; si.max = 3; si.step = 0.1; si.value = store('sens') || 1; s.append(si); si.addEventListener('input', () => { store('sens', si.value); sens = +si.value; });
  const dis = hud.button('Disconnect', () => { if (['join', 'lively'].includes(game.story.stage)) location.reload(); else { play('click', { rate: 0.4 }); dis.textContent = 'Failed to disconnect'; setTimeout(() => { dis.textContent = 'Disconnect'; }, 1600); } }, 'plain');
  p.append(el('h1', '', 'Paused'), s, hud.button('Resume', () => lock()), dis); hud.screen(p, 'see');
}
function resume() { if (game.state === 'pause') { game.state = 'play'; hud.screen(null); setMaster(0.8); resumeSound(); last = performance.now(); } }
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) resume(); else pause(); });

// ---------- spawn menu, driven by a virtual cursor so the mouse stays captured ----------
const menu = { open: false, x: 0, y: 0, kinds: Object.keys(DEFS).filter((k) => k !== 'redbarrel') };
function icons() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 50), h = new THREE.HemisphereLight(0xffffff, 0x777766, 2.4), l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(2, 4, 3); s.add(h, l); const old = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0, 0);
  for (const k of menu.kinds) { const g = new THREE.Group(); DEFS[k].build().forEach((m) => g.add(m)); s.add(g); const r = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).length() * 0.5; c.position.set(1, 0.75, 1.4).normalize().multiplyScalar(r / 0.24); c.lookAt(0, 0, 0); renderer.clear(); renderer.render(s, c); const t = document.createElement('canvas'); t.width = t.height = 128; t.getContext('2d').drawImage(canvas, 0, 0); s.remove(g); const d = el('div'), i = el('img'); i.src = t.toDataURL(); i.alt = ''; d.append(i, DEFS[k].name); d.dataset.kind = k; $('#grid').append(d); }
  renderer.setPixelRatio(old);
}
function setMenu(on) { if (on === menu.open) return; menu.open = on; $('#spawn').hidden = $('#cursor').hidden = !on; menu.x = innerWidth / 2; menu.y = innerHeight / 2; moveCursor(0, 0); }
function moveCursor(dx, dy) { menu.x = Math.max(0, Math.min(innerWidth, menu.x + dx)); menu.y = Math.max(0, Math.min(innerHeight, menu.y + dy)); const c = $('#cursor'); c.style.left = menu.x + 'px'; c.style.top = menu.y + 'px'; const h = document.elementFromPoint(menu.x, menu.y)?.closest('#grid div'); $('#grid .hot')?.classList.remove('hot'); h?.classList.add('hot'); menu.hot = h?.dataset.kind; }
game.spawnFromMenu = (kind) => { const P = game.player, e = P.eyePos(), d = P.dir(), h = raycast(e, d, 60, G.STATIC | G.PROP), at = h ? h.point.addScaledVector(h.normal, halfHeight(kind) + 0.05) : e.addScaledVector(d, 8); if (h && h.normal.y > 0.5) at.y = h.point.y + 0.02; const p = spawnProp(kind, at, { yaw: P.yaw, owner: 'you' }); game.undoList.push(p); game.spawned++; if (game.undoList.length > 40) { const o = game.undoList.shift(); if (!o.dead) removeProp(o); } };
function undo() { let p; do p = game.undoList.pop(); while (p?.dead); if (!p) return; if (p.held) game.weapons.release(); removeProp(p); play('undo', { vol: 0.5 }); hud.hint(`Undone ${p.def.name.toLowerCase()}`, 2); }

// ---------- input ----------
let sens = +(store('sens') || 1); const active = () => game.state === 'play' && (TEST || document.pointerLockElement);
function keysUp() { const P = game.player; if (!P) return; P.keys = {}; game.weapons.forget(); setMenu(false); }
addEventListener('blur', keysUp);
addEventListener('keydown', (e) => {
  if (!active()) return; const P = game.player, W = game.weapons, S = game.story, C = hud.chatBox; if (e.code === 'Tab' || e.code === 'Space' || e.ctrlKey) e.preventDefault(); if (C.open) { if (!C.auto) C.key(e); return; } if (e.repeat) return;
  if (S.picking && /^Digit[1-9]$/.test(e.code) && +e.code[5] <= S.picking) { S.pick = +e.code[5] - 1; return; }
  P.keys[e.code] = true; const n = /^Digit([1-9])$/.exec(e.code); if (n) W.select(W.have[n[1] - 1]);
  if (e.code === 'KeyQ' && !P.dead && !P.locked) setMenu(true); if (e.code === 'KeyZ') undo(); if (e.code === 'Tab') hud.board(S.roster, true);
  if (e.code === 'KeyY' && !P.dead) { e.preventDefault(); P.keys = {}; C.show(true); }
  if (e.code === 'KeyV' && !P.dead) { if (S.stage === 'lively' || S.stage === 'join') P.noclip = !P.noclip; else { P.noclip = false; play('click', { rate: 0.5 }); hud.hint('Noclip is disabled on this server', 3); } }
});
addEventListener('keyup', (e) => { const P = game.player; if (!P) return; P.keys[e.code] = false; if (e.code === 'KeyQ') setMenu(false); if (e.code === 'Tab') hud.board([], false); });
addEventListener('mousemove', (e) => { if (!active()) return; const x = e.movementX, y = e.movementY; if (menu.open) return moveCursor(x, y); const P = game.player, W = game.weapons; if (P.locked) return; if (W.held && P.keys.KeyE) return W.rotate(x, y); P.look(x * sens, y * sens); W.sway.x = Math.max(-0.04, Math.min(0.04, W.sway.x - x * 0.0002)); W.sway.y = Math.max(-0.04, Math.min(0.04, W.sway.y + y * 0.0002)); });
addEventListener('mousedown', (e) => { if (!active()) return; if (menu.open) { if (menu.hot) game.spawnFromMenu(menu.hot); return; } if (game.player.locked) return; if (e.button === 0) game.weapons.primary(true); if (e.button === 2) game.weapons.secondary(); });
addEventListener('mouseup', (e) => { if (e.button === 0) game.weapons?.primary(false); });
addEventListener('wheel', (e) => { if (active() && !menu.open) game.weapons.wheel(e.deltaY); }, { passive: true }); addEventListener('contextmenu', (e) => e.preventDefault());
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', resize);

// ---------- loop ----------
game.fixed = () => {
  const P = game.player; if (P.noclip && !['join', 'lively'].includes(game.story.stage)) P.noclip = false;
  game.story.fixed(STEP); P.fixed(STEP); for (const a of [...actors]) a.fixed(STEP); game.story.thing?.fixed(STEP); game.weapons.fixed(STEP); world.step(); stepProps(STEP); for (const r of ragdolls) r.sync();
};
game.draw = (a, dt) => {
  const P = game.player; for (const x of actors) x.draw(a, dt); game.story?.thing?.draw(a, dt); drawProps(a); game.applyMood(dt);
  if (P.dead && game.corpse) { const h = game.corpse.parts.head.o.position; camera.position.lerp(new THREE.Vector3(h.x, Math.max(0.35, h.y + 0.5), h.z), Math.min(1, dt * 5)); camera.rotation.z += (1.1 - camera.rotation.z) * Math.min(1, dt * 2); } else P.view(a);
  if (game.beaconProp && !game.beaconProp.dead) { const p = game.beaconProp.mesh.position, on = Math.sin(performance.now() / 130) > -0.2 ? 1 : 0.25; game.lamp.position.set(p.x, p.y + 1, p.z); game.lamp.intensity = 40 * on; game.lampS.position.copy(game.lamp.position); game.lampS.scale.setScalar((1.6 + camera.position.distanceTo(p) * 0.05) * on); }
  if (game.booms) { game.boomT += dt; const u = game.boomT / 1.5; for (const s of game.booms) { s.position.addScaledVector(s.userData.v, dt); s.userData.v.multiplyScalar(Math.exp(-dt * 2.5)); s.scale.setScalar(2 + u * 9); s.material.opacity = Math.max(0, 1 - u); } if (u > 1) { game.booms.forEach((s) => s.removeFromParent()); game.booms = null; } }
  sky.position.copy(camera.position); sun.target.position.set(Math.round(P.pos.x / 4) * 4, 0, Math.round(P.pos.z / 4) * 4); sun.position.copy(sun.target.position).addScaledVector(SUN, 130); camera.updateMatrixWorld();
  game.weapons.frame(dt, camera, camera.aspect); listen(camera); target();
  renderer.clear(); renderer.render(scene, camera); if (!P.dead) { renderer.clearDepth(); renderer.render(game.weapons.vm, game.weapons.cam); }
};
function target() { const P = game.player, t = $('#target'); if (P.dead) { t.textContent = ''; return; } const h = raycast(P.eyePos(), P.dir(), 60, G.STATIC | G.PROP | G.ACTOR), o = h?.owner; t.textContent = o?.type === 'actor' ? `${o.name}\n${o.health}%` : ''; t.style.whiteSpace = 'pre'; }
let last = 0, acc = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (game.state !== 'play') { if (game.state === 'title' || !game.story) return; acc = 0; if (game.state === 'pause') return; return; } acc += dt; let n = 0; while (acc >= STEP && n++ < 6) { game.fixed(); acc -= STEP; if (game.state !== 'play') break; } if (n > 6) acc = 0; game.draw(Math.min(1, acc / STEP), dt); }
boot().then(() => { game.ready = true; if (!TEST) requestAnimationFrame(frame); }).catch((e) => { console.error(e); const p = el('div', 'panel'); p.append(el('h1', '', 'The game could not start'), el('p', '', String(e.message || e))); hud.screen(p); });
