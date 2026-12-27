// Boots the game, owns the renderer and input, and swaps one chapter's world for the next.
import * as THREE from 'three';
import { loadAssets, tex } from './assets.js';
import { loadPeople } from './people.js';
import { initPhysics, resetPhysics, world, raycast, G } from './physics.js';
import { lights, windFrame } from './map.js';
import * as levels from './levels.js';
import { initProps, props, resetProps, spawnProp, removeProp, stepProps, drawProps, DEFS, halfHeight } from './props.js';
import { Player } from './player.js';
import { Weapons, YOU } from './weapons.js';
import { actors, resetActors } from './actors.js';
import { Character, Ragdoll, ragdolls } from './characters.js';
import { Beam, glowTex } from './beam.js';
import { Post } from './post.js';
import { chapters } from './story.js';
import { initSound, resumeSound, listen, play, setLoop, setMaster } from './sound.js';
import * as hud from './hud.js';
const { $, el } = hud, TEST = new URLSearchParams(location.search).has('test'), STEP = 1 / 60;
const canvas = $('#view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false; renderer.info.autoReset = true;
const post = new Post(renderer), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.05, 700); Beam.camera = camera;
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const color = (h) => new THREE.Color(h);
// Each place has a normal look and a "wrong" look; mood slides between them.
const ENV = {
  day: { sky: 'sky_day', tint: [0xffffff, 0x8a8680], sun: [0xfff0d8, 3.6, 1.0], dir: [-0.55, 0.72, 0.42], hemi: [0.75, 0.55], env: [0.8, 0.5], fog: [0xb4c6d8, 0x4c4846, 70, 460, 8, 90], exp: [1, 0.72], sat: [1, 0.62] },
  old: { sky: 'sky_day', tint: [0xffe9c0, 0x6a5a4a], sun: [0xffe0a8, 3.4, 0.8], dir: [-0.7, 0.5, 0.2], hemi: [0.8, 0.5], env: [0.8, 0.45], fog: [0xd0bf98, 0x3a3028, 50, 300, 6, 70], exp: [1.02, 0.72], sat: [0.72, 0.5] },
  dusk: { sky: 'sky_dusk', tint: [0xffffff, 0x605868], sun: [0xffb070, 2.2, 0.5], dir: [0.8, 0.28, 0.5], hemi: [0.55, 0.3], env: [0.7, 0.35], fog: [0x9a90a4, 0x2e2830, 60, 380, 10, 95], exp: [1, 0.8], sat: [0.95, 0.7] },
  night: { sky: 'sky_grey', tint: [0x141a28, 0x140e10], sun: [0x8fa8d8, 0.34, 0.2], dir: [0.4, 0.8, -0.3], hemi: [0.1, 0.07], env: [0.1, 0.06], fog: [0x10141c, 0x140c0c, 18, 150, 6, 60], exp: [1.35, 1.2], sat: [0.85, 0.6] },
  grey: { sky: 'sky_grey', tint: [0xb8bcc0, 0x4a4240], sun: [0xe8ecf0, 1.3, 0.7], dir: [-0.4, 0.8, 0.3], hemi: [0.8, 0.45], env: [0.8, 0.4], fog: [0x8c9094, 0x322c2c, 25, 220, 6, 80], exp: [0.95, 0.75], sat: [0.6, 0.5] },
};
const pmrem = new THREE.PMREMGenerator(renderer), envs = {}; let sky, sun, hemi, torch, pool, lvl;
function skyMesh(name) { const m = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24, 0, Math.PI * 2, 0, (Math.PI * 560) / 1024), new THREE.MeshBasicMaterial({ map: tex[name], side: THREE.BackSide, fog: false, depthWrite: false })); m.renderOrder = -1; m.frustumCulled = false; return m; }
function envFor(name) { if (envs[name]) return envs[name]; const s = new THREE.Scene(), m = skyMesh(name), g = new THREE.Mesh(new THREE.CircleGeometry(480, 24), new THREE.MeshBasicMaterial({ color: 0x5c574a })); g.rotation.x = -Math.PI / 2; g.position.y = -4; s.add(m, g); return envs[name] = pmrem.fromScene(s, 0.02, 0.1, 1000).texture; }

const fresh = () => ({ chapter: 1, best: 1, said: 0, typed: [], saved: {}, notes: [], warned: null, endings: [] });
const game = window.G = {
  scene, camera, renderer, post, name: 'Player', state: 'title', mood: 0, moodTo: 0, moodRate: 0, undoList: [], usable: [], save: fresh(), TEST, YOU,
  persist() { store('save', JSON.stringify(this.save)); },
  // 0 = the place as it should be, 1 = the chase
  setMood(v, time) { this.moodTo = v; this.moodRate = time ? Math.abs(v - this.mood) / time : 1e9; },
  applyMood(dt) {
    const d = this.moodTo - this.mood; this.mood += Math.sign(d) * Math.min(Math.abs(d), this.moodRate * dt); const m = this.mood, E = this.env, l = (a) => a[0] + (a[1] - a[0]) * m, f = E.fog, c = color(f[0]).lerp(color(f[1]), Math.min(1, m * 1.15));
    scene.fog.color.copy(c); scene.fog.near = f[2] + (f[4] - f[2]) * m; scene.fog.far = f[3] + (f[5] - f[3]) * Math.min(1, m * 1.3) ** 0.8; sun.intensity = E.sun[1] + (E.sun[2] - E.sun[1]) * m; hemi.intensity = l(E.hemi); scene.environmentIntensity = l(E.env); sky.material.color.copy(color(E.tint[0])).lerp(color(E.tint[1]), m); if (m > 0.55) sky.material.color.lerp(c, (m - 0.55) * 1.9); renderer.setClearColor(c);
    post.exposure = l(E.exp); post.sat = l(E.sat); post.grain = 0.03 + 0.05 * m; post.vig = 0.3 + 0.45 * m; const W = this.weapons; W.sun.intensity = Math.min(1.9, sun.intensity * 0.55 + 0.15); W.hemi.intensity = hemi.intensity + 0.3 + (torch.on ? 0.5 : 0); W.vm.environmentIntensity = scene.environmentIntensity;
  },
  updateAmmo() { $('#ammo b').textContent = this.weapons.ammo ?? 0; this.weapons.slots(); },
  beacon(p) { this.beaconProp = p; this.lampS.visible = !!p; this.lamp.intensity = 0; },
  use(pos, label, fn, { r = 2.6, once = true } = {}) { const u = { pos, label, fn, r, once }; this.usable.push(u); return u; },
  unuse(u) { const i = this.usable.indexOf(u); if (i >= 0) this.usable.splice(i, 1); },
  explosion(pos, size = 1) {
    this.booms ||= []; for (let i = 0; i < 34; i++) { const fire = i < 18, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: fire ? color(0xff9a30).multiplyScalar(3) : color(0x2a2624), blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, fog: false })); s.position.copy(pos); s.userData = { t: 0, k: size, v: new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar((4 + Math.random() * 13) * size) }; scene.add(s); this.booms.push(s); }
    const L = this.lamp; L.position.copy(pos).setY(pos.y + 1); L.intensity = 900; this.boomLight = 0.5; const near = pos.distanceTo(camera.position); if (near < 9) { hud.tint('#fff2cf', 0.95, 0); setTimeout(() => hud.tint('#fff2cf', 0, 0.5), 60); } this.player.shake = Math.max(this.player.shake, 2.2 / (1 + near * 0.15));
  },
  die(pos, power = 13) { const P = this.player, c = new Character(YOU); P.dead = true; this.weapons.forget(); c.root.position.copy(P.pos); c.root.rotation.y = P.yaw + Math.PI; scene.add(c.root); const k = P.pos.clone().sub(pos).setY(0.9).normalize().multiplyScalar(power); this.corpse = new Ragdoll(c, scene, P.vel, k); if (this.weapons.cur) this.weapons.models[this.weapons.cur].visible = false; $('#hp b').textContent = '0'; },
  caught() { this.state = 'over'; document.exitPointerLock?.(); const p = el('div', 'panel'); p.append(el('h1', '', 'You are still connected.'), el('p', '', 'It has your name now.'), hud.button('Try again', () => { lock(); this.load(this.save.chapter, this.story.checkpoint); })); hud.screen(p, 'black'); },
  // the "Disconnected" box that ends each chapter
  end(text = 'Disconnected from server.', rows = null) {
    this.state = 'over'; document.exitPointerLock?.(); $('#hud').hidden = true; play('click', { vol: 0.6 }); const n = this.save.chapter + 1; this.save.chapter = n; this.save.best = Math.max(this.save.best, n); this.snapshot(); this.persist();
    const d = el('div', 'dialog'), b = el('div'); b.append(el('p', '', text), hud.button('OK', () => { if (!rows) { this.go(n); return; } const p = el('div', 'panel'); p.append(...rows(el), hud.button('Continue', () => this.go(n))); hud.screen(p, 'black'); })); d.append(el('h3', '', 'Disconnected'), b); hud.screen(d, 'black');
  },
  // remember how each chapter began, so chapter select replays it with the choices made before it
  snapshot() { const s = { ...this.save, starts: undefined, best: undefined, endings: undefined }; (this.save.starts ||= {})[this.save.chapter] = JSON.parse(JSON.stringify(s)); },
  ending(key, title, lines) {
    this.state = 'over'; document.exitPointerLock?.(); setMaster(0.8); if (!this.save.endings.includes(key)) this.save.endings.push(key); this.persist(); $('#hud').hidden = true; const p = el('div', 'panel ending'); p.append(el('h1', '', title), ...lines.map((l) => el('p', '', l)), el('p', 'foot', `Endings found: ${this.save.endings.length} of 3`), hud.button('Main menu', () => location.reload())); hud.screen(p, 'black');
  },
  go(n) { if (!chapters[n].menu) lock(); this.load(n); },
  load(n, from) {
    const C = chapters[n]; this.save.chapter = n; hud.screen(null); hud.tint('#000', 1, 0); hud.note.onclose = null; this.story?.stop?.(); clearWorld(); this.story = new C(this); this.story.checkpoint = from; buildWorld(C.level, C.env, C.opts); hud.reset(); this.state = 'play'; for (const [k, v] of [['wind', 0.1], ['birds', 0.05], ['drone', 0], ['chase', 0], ['hum', 0], ['night', 0]]) setLoop(k, v, 0.3); setMaster(0.8); this.weapons.slots(); if (C.setup) C.setup(this); this.story.start(from); if (!TEST && !document.pointerLockElement && this.state === 'play' && !C.menu) pause();
  },
  envs: ENV,
  // the last chapter swaps the weather without reloading the map
  reSky() { const E = this.env; sky.material.map = tex[E.sky]; sky.material.needsUpdate = true; scene.environment = envFor(E.sky); sun.color.set(E.sun[0]); },
};
function clearWorld() { game.usable = []; game.undoList = []; game.beaconProp = game.corpse = game.booms = null; for (const c of actors) c.char?.dispose(); resetActors(); ragdolls.length = 0; resetProps(); lvl?.root?.traverse((o) => { if (o.isMesh && o.geometry.index && !o.geometry.userData.shared && o.parent === lvl.root) o.geometry.dispose(); }); scene.clear(); }
function buildWorld(name, env, opts) {
  resetPhysics(); const E = game.env = ENV[env]; scene.fog = new THREE.Fog(E.fog[0], E.fog[2], E.fog[3]); scene.environment = envFor(E.sky); sky = skyMesh(E.sky); scene.add(sky);
  hemi = new THREE.HemisphereLight(0xcfe0f2, 0x8a8468, 1); sun = new THREE.DirectionalLight(E.sun[0], 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(post.high ? 3072 : 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5; Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260 }); sun.userData.dir = new THREE.Vector3(...E.dir).normalize(); scene.add(hemi, sun, sun.target);
  torch = new THREE.SpotLight(0xfff4e0, 0, 38, 0.46, 0.55, 1.3); torch.castShadow = true; torch.shadow.mapSize.setScalar(1024); torch.shadow.camera.near = 0.3; torch.shadow.autoUpdate = false; torch.shadow.bias = -0.002; torch.on = false; scene.add(torch, torch.target); game.torch = torch;
  pool = [0, 1, 2, 3, 4].map(() => { const l = new THREE.PointLight(0xffffff, 0, 24, 1.7); scene.add(l); return l; }); game.lamp = new THREE.PointLight(0xff3a1c, 0, 26, 1.4); game.lampS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff4020, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); game.lampS.visible = false; scene.add(game.lamp, game.lampS);
  const before = scene.children.length; lvl = levels[name](scene, opts); lvl.root = scene.children[before]; lvl.name = name; game.lvl = lvl; initProps(scene); const P = game.player = new Player(camera, lvl.spawn), S = () => game.story;
  game.weapons = new Weapons(scene, P, { barrel: (b) => S().explode?.(b), hitProp: (p) => S().hitProp?.(p), ammo: () => game.updateAmmo(), hitWorld: (h) => S().hitWorld?.(h), hitActor: (a, how, d) => S().hitActor(a, how, d) }); game.mood = game.moodTo = 0; game.boomLight = 0;
}
function lock() { if (TEST) return; try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch { /* shown as paused */ } }

async function boot() {
  const p = el('div', 'panel'), bar = el('div', 'load'), fill = el('i'); bar.append(fill); p.append(el('p', '', 'Loading...'), bar); hud.screen(p);
  await Promise.all([loadAssets((v) => { fill.style.width = v * 95 + '%'; }), loadPeople(), initPhysics()]);
  if (store('quality') === 'low') post.high = false; try { const s = JSON.parse(store('save')); if (s?.chapter) game.save = { ...fresh(), ...s }; } catch { /* no save yet */ }
  game.story = { stage: 'title' }; buildWorld('construct', 'day'); icons(); resize(); title();
}
const NAMES = ['', 'Construct', 'Main menu', 'Roleplay', 'Build server', '2011', 'Last stand'];
function title() {
  const p = el('div', 'panel'); p.append(el('h1', '', 'gm_construct'));
  const w = el('p', 'warn', 'Content warning: this is a horror game. It has loud scares, flashing light, gun violence, death themes, and a character who repeatedly types "kys" in chat.');
  const l = el('label', '', 'Your name'), i = el('input'); i.type = 'text'; i.maxLength = 24; i.value = store('name') || 'Player'; l.append(i);
  const go = (n) => { game.name = i.value.trim() || 'Player'; store('name', game.name); if (!(chapters[n || 1]).menu) lock(); initSound(); if (n === 0) { const e = game.save.endings, b = game.save.best, st = game.save.starts; game.save = { ...fresh(), endings: e, best: b, starts: st }; n = 1; game.snapshot(); join(n); } else { const s = game.save.starts?.[n]; if (n !== game.save.chapter && s) Object.assign(game.save, JSON.parse(JSON.stringify(s)), { chapter: n }); join(n); } game.persist(); };
  p.append(w, l, slider(), quality());
  const S = game.save; if (S.best > 1 && S.chapter <= 6) p.append(hud.button(`Continue: ${S.chapter}. ${NAMES[S.chapter]}`, () => go(S.chapter))); p.append(hud.button(S.best > 1 ? 'New game' : 'Join server', () => go(0), S.best > 1 ? 'plain' : ''));
  if (S.best > 1) { const c = el('div', 'chapters'); for (let n = 1; n <= 6; n++) { const b = hud.button(`${n}. ${NAMES[n]}`, () => go(n), 'plain'); b.disabled = n > S.best || (n > 1 && !S.starts?.[n]); c.append(b); } p.append(c); }
  const k = el('div', 'keys'); for (const [a, b] of [['WASD', 'move, Shift to sprint, Space to jump, Ctrl or C to crouch'], ['1 2 or wheel', 'switch tools'], ['Left click', 'grab or swing'], ['Right click', 'freeze what you are holding'], ['Q / Z', 'spawn props / undo'], ['E', 'use things, or hold and move the mouse to rotate a prop'], ['F', 'flashlight'], ['Y / Tab / V', 'chat / players / noclip']]) k.append(el('b', '', a), el('span', '', b));
  p.append(k, el('p', 'foot', 'Unofficial fan project, not affiliated with or endorsed by Facepunch or Valve. Inspired by the work of Two Idiot Germans. People made with MakeHuman, props and surfaces from Poly Haven (all CC0). Headphones recommended.')); hud.screen(p, 'see');
}
function slider() { const s = el('label', '', 'Mouse speed'), si = el('input'); si.type = 'range'; si.min = 0.3; si.max = 3; si.step = 0.1; si.value = store('sens') || 1; s.append(si); si.addEventListener('input', () => { store('sens', si.value); sens = +si.value; }); return s; }
function quality() { const l = el('label', '', 'Graphics'), b = hud.button(post.high ? 'High' : 'Low', () => { setQuality(!post.high); store('quality', post.high ? 'high' : 'low'); b.textContent = post.high ? 'High' : 'Low'; }, 'plain'); b.style.margin = 0; l.append(b); return l; }
function setQuality(high) { post.high = high; if (sun) { sun.shadow.mapSize.setScalar(high ? 3072 : 1536); sun.shadow.map?.dispose(); sun.shadow.map = null; } resize(); }
function join(n) {
  const p = el('div', 'panel'), t = el('p', '', 'Retrieving server info...'), bar = el('div', 'load'), f = el('i'); bar.append(f); p.append(el('h1', '', n === 1 ? 'build whatever 24/7 | no rules' : NAMES[n]), el('p', '', 'gm_construct'), t, bar); hud.screen(p);
  ['Mounting addons...', 'Precaching resources...', 'Sending client info...'].forEach((s, i) => setTimeout(() => { t.textContent = s; f.style.width = (i + 1) * 33 + '%'; }, 450 * (i + 1))); setTimeout(() => game.load(n), TEST ? 0 : 1900);
}
function pause() {
  if (game.state !== 'play' || game.story.menu) return; game.state = 'pause'; setMaster(0.12); keysUp(); const p = el('div', 'panel');
  const dis = hud.button('Disconnect', () => { if (['join', 'lively'].includes(game.story.stage)) location.reload(); else { play('click', { rate: 0.4 }); dis.textContent = 'Failed to disconnect'; setTimeout(() => { dis.textContent = 'Disconnect'; }, 1600); } }, 'plain');
  p.append(el('h1', '', 'Paused'), slider(), quality(), hud.button('Resume', () => lock()), dis, hud.button('Save and quit to title', () => { game.persist(); location.reload(); }, 'plain'), el('p', 'foot', 'Your progress is kept at the start of each chapter.')); hud.screen(p, 'see');
}
function resume() { if (game.state === 'pause') { game.state = 'play'; hud.screen(null); setMaster(0.8); resumeSound(); last = performance.now(); } }
game.lock = lock; game.pause = pause;
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) resume(); else pause(); });

// ---------- spawn menu, driven by a virtual cursor so the mouse stays captured ----------
const menu = { open: false, x: 0, y: 0, kinds: Object.keys(DEFS).filter((k) => !['redbarrel', 'cone', 'tank'].includes(k)) }; game.allowProps = true;
function icons() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, 0.1, 50), h = new THREE.HemisphereLight(0xffffff, 0x777766, 2.4), l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(2, 4, 3); s.add(h, l); s.environment = scene.environment; renderer.setPixelRatio(1); renderer.setSize(128, 128, false); renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.SRGBColorSpace;
  for (const k of menu.kinds) { const g = new THREE.Group(); DEFS[k].build().forEach((m) => g.add(m)); s.add(g); const r = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).length() * 0.5; c.position.set(1, 0.75, 1.4).normalize().multiplyScalar(r / 0.24); c.lookAt(0, 0, 0); renderer.clear(); renderer.render(s, c); const t = document.createElement('canvas'); t.width = t.height = 128; t.getContext('2d').drawImage(canvas, 0, 0); s.remove(g); const d = el('div'), i = el('img'); i.src = t.toDataURL(); i.alt = ''; d.append(i, DEFS[k].name); d.dataset.kind = k; $('#grid').append(d); }
}
function setMenu(on) { if (on === menu.open) return; menu.open = on; $('#spawn').hidden = $('#cursor').hidden = !on; menu.x = innerWidth / 2; menu.y = innerHeight / 2; moveCursor(0, 0); }
function moveCursor(dx, dy) { menu.x = Math.max(0, Math.min(innerWidth, menu.x + dx)); menu.y = Math.max(0, Math.min(innerHeight, menu.y + dy)); const c = $('#cursor'); c.style.left = menu.x + 'px'; c.style.top = menu.y + 'px'; const h = document.elementFromPoint(menu.x, menu.y)?.closest('#grid div'); $('#grid .hot')?.classList.remove('hot'); h?.classList.add('hot'); menu.hot = h?.dataset.kind; }
game.spawnFromMenu = (kind) => { const P = game.player, e = P.eyePos(), d = P.dir(), h = raycast(e, d, 60, G.STATIC | G.PROP), at = h ? h.point.addScaledVector(h.normal, halfHeight(kind) + 0.05) : e.addScaledVector(d, 8); if (h && h.normal.y > 0.5) at.y = h.point.y + 0.02 + halfHeight(kind) * 0.02 + halfHeight(kind); const p = spawnProp(kind, at, { yaw: P.yaw, owner: 'you' }); game.undoList.push(p); game.story.onSpawn?.(p); if (game.undoList.length > (game.maxProps || 40)) { const o = game.undoList.shift(); if (!o.dead && !o.keep) removeProp(o); } return p; };
function undo() { let p; do p = game.undoList.pop(); while (p?.dead || p?.keep); if (!p) return; if (p.held) game.weapons.release(); removeProp(p); play('undo', { vol: 0.5 }); hud.hint(`Undone ${p.def.name.toLowerCase()}`, 2); }

// ---------- input ----------
let sens = +(store('sens') || 1); const active = () => game.state === 'play' && !game.story.menu && (TEST || document.pointerLockElement);
function keysUp() { const P = game.player; if (!P) return; P.keys = {}; game.weapons.forget(); setMenu(false); }
function looked() { const P = game.player, e = P.eyePos(), d = P.dir(); let best = null, b = 0.8; for (const u of game.usable) { const v = u.pos.clone().sub(e), l = v.length(); if (l > u.r) continue; const k = l < 0.8 ? 0.95 : v.dot(d) / l; if (k > b) { b = k; best = u; } } return best; }
game.interact = () => { if (hud.note.open) { hud.note.close(); return true; } const u = !game.player.dead && !game.player.locked && looked(); if (!u) return false; if (u.once) game.unuse(u); play('click', { vol: 0.5 }); u.fn(); return true; };
addEventListener('blur', keysUp);
addEventListener('keydown', (e) => {
  if (!active()) return; const P = game.player, W = game.weapons, S = game.story, C = hud.chatBox; if (e.code === 'Tab' || e.code === 'Space' || e.ctrlKey) e.preventDefault(); if (C.open) { if (!C.auto) C.key(e); return; } if (e.repeat) return;
  if (S.picking && /^Digit[1-9]$/.test(e.code) && +e.code[5] <= S.picking) { S.pick = +e.code[5] - 1; return; }
  if (e.code === 'KeyE' && !W.held && game.interact()) return;
  P.keys[e.code] = true; const n = /^Digit([1-9])$/.exec(e.code); if (n) W.select(W.have[n[1] - 1]);
  if (e.code === 'KeyQ' && !P.dead && !P.locked) { if (game.allowProps) setMenu(true); else { play('click', { rate: 0.5 }); hud.hint('Props are disabled on this server', 3); } } if (e.code === 'KeyZ') undo(); if (e.code === 'Tab') hud.board(S.roster, true); if (e.code === 'KeyF') { torch.on = !torch.on; play('click', { vol: 0.5, rate: 1.3 }); }
  if (e.code === 'KeyY' && !P.dead) { e.preventDefault(); P.keys = {}; C.show(true); }
  if (e.code === 'KeyV' && !P.dead) { if (S.stage === 'lively' || S.stage === 'join') P.noclip = !P.noclip; else { P.noclip = false; play('click', { rate: 0.5 }); hud.hint('Noclip is disabled on this server', 3); } }
});
addEventListener('keyup', (e) => { const P = game.player; if (!P) return; P.keys[e.code] = false; if (e.code === 'KeyQ') setMenu(false); if (e.code === 'Tab') hud.board([], false); });
addEventListener('mousemove', (e) => { if (!active()) return; const x = e.movementX, y = e.movementY; if (menu.open) return moveCursor(x, y); const P = game.player, W = game.weapons; if (P.locked) return; if (W.held && P.keys.KeyE) return W.rotate(x, y); P.look(x * sens, y * sens); W.sway.x = Math.max(-0.04, Math.min(0.04, W.sway.x - x * 0.0002)); W.sway.y = Math.max(-0.04, Math.min(0.04, W.sway.y + y * 0.0002)); });
addEventListener('mousedown', (e) => { if (!active()) return; if (hud.note.open) return hud.note.close(); if (menu.open) { if (menu.hot) game.spawnFromMenu(menu.hot); return; } if (game.player.locked) return; if (e.button === 0) game.weapons.primary(true); if (e.button === 2) game.weapons.secondary(); });
addEventListener('mouseup', (e) => { if (e.button === 0) game.weapons?.primary(false); });
addEventListener('wheel', (e) => { if (active() && !menu.open) game.weapons.wheel(e.deltaY); }, { passive: true }); addEventListener('contextmenu', (e) => e.preventDefault());
function resize() { const r = Math.min(devicePixelRatio, post.high ? 1.5 : 1) * (post.high ? 1 : 0.8), w = Math.round(innerWidth * r), h = Math.round(innerHeight * r); renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', resize);

// ---------- loop ----------
game.fixed = () => {
  const P = game.player, S = game.story; if (P.noclip && !['join', 'lively'].includes(S.stage)) P.noclip = false;
  S.fixed(STEP); if (game.state !== 'play' || S !== game.story) return; P.fixed(STEP); for (const a of [...actors]) a.fixed(STEP); S.thing?.fixed(STEP); game.weapons.fixed(STEP); world.step(); stepProps(STEP); for (const r of ragdolls) r.sync(); propHits();
};
// a heavy prop at speed breaks whatever it hits, the way it always has
function propHits() { for (const a of [...actors]) { if (!a.killable) continue; for (const p of props) { if (p.frozen || p.def.mass < 6) continue; const n = p.np, r = Math.max(...(p.def.box || [p.def.ball * 2 || p.def.cyl[1]])) / 2 + 0.4; if (!n || Math.abs(n.x - a.pos.x) > r || Math.abs(n.z - a.pos.z) > r || n.y - a.pos.y > 1.9 + r || n.y < a.pos.y - 0.4) continue; const v = p.vel.length(); if (v * Math.min(1, p.def.mass / 25) > 5) { game.story.propKill?.(a, p, p.vel.clone().clampLength(0, 14).multiplyScalar(0.7)); break; } } } }
const bright = new THREE.Vector3();
function lightPool(dt) { const c = camera.position, L = lights.filter((l) => l.k > 0).map((l) => [(l.x - c.x) ** 2 + (l.z - c.z) ** 2 + ((l.y - c.y) * 2) ** 2, l]).sort((a, b) => a[0] - b[0]).slice(0, pool.length).map((q) => q[1]); for (const p of pool) if (p.src && !L.includes(p.src)) { p.intensity -= dt * p.src.power * 4; if (p.intensity <= 0) { p.src = null; p.intensity = 0; } } for (const l of L) { let p = pool.find((q) => q.src === l) || pool.find((q) => !q.src); if (!p) continue; p.src = l; p.position.set(l.x, l.y - 0.15, l.z); p.color.set(l.color); const want = l.power * l.k * (l.flicker && Math.random() < l.flicker ? 0.15 : 1); p.intensity += (want - p.intensity) * Math.min(1, l.flicker ? 1 : dt * 6); } for (const l of lights) if (l.mesh) l.mesh.visible = l.k > 0; }
game.draw = (a, dt) => {
  const P = game.player, T = performance.now() / 1000; for (const x of actors) x.draw(a, dt); game.story?.thing?.draw(a, dt); drawProps(a); game.applyMood(dt);
  if (game.camera2) { game.camera2(camera, dt); } else if (P.dead && game.corpse) { const h = game.corpse.parts.head.o.position; camera.position.lerp(bright.set(h.x, Math.max(0.35, h.y + 0.5), h.z), Math.min(1, dt * 5)); camera.rotation.z += (1.1 - camera.rotation.z) * Math.min(1, dt * 2); } else P.view(a);
  if (game.beaconProp && !game.beaconProp.dead) { const p = game.beaconProp.mesh.position, on = Math.sin(T * 7.7) > -0.2 ? 1 : 0.25; game.lamp.position.set(p.x, p.y + 1, p.z); game.lamp.intensity = 40 * on; game.lampS.position.copy(game.lamp.position); game.lampS.scale.setScalar((0.35 + camera.position.distanceTo(p) * 0.075) * on); } else if (game.boomLight > 0) { game.boomLight -= dt; game.lamp.intensity = Math.max(0, game.boomLight * 1800); }
  if (game.booms) { for (const s of game.booms) { const d = s.userData; d.t += dt; const u = d.t / 1.5; s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * 2.5)); s.scale.setScalar((2 + u * 9) * d.k); s.material.opacity = Math.max(0, 1 - u); if (u > 1) s.removeFromParent(); } game.booms = game.booms.filter((s) => s.parent); }
  sky.position.copy(camera.position); const tx = 96 / sun.shadow.mapSize.x, sn = (v) => Math.round(v / (tx * 16)) * tx * 16; sun.target.position.set(sn(camera.position.x), 0, sn(camera.position.z)); sun.position.copy(sun.target.position).addScaledVector(sun.userData.dir, 130);
  camera.updateMatrixWorld(); if (torch.on) { camera.getWorldDirection(bright); torch.position.copy(camera.position); torch.position.y -= 0.15; torch.target.position.copy(torch.position).addScaledVector(bright, 5); torch.shadow.needsUpdate = true; } torch.intensity = torch.on ? 95 : 0; lightPool(dt); windFrame(camera.position, T);
  const th = game.story?.thing, near = th && th.state !== 'stand' ? Math.max(0, 1 - th.dist / 26) : 0; post.glitch += ((game.forceGlitch || 0) + near * 0.42 - post.glitch) * Math.min(1, dt * 5);
  game.weapons.frame(dt, camera, camera.aspect); listen(camera); target(); const show = !P.dead && !game.camera2 && game.weapons.cur; post.render(scene, camera, show ? game.weapons.vm : null, game.weapons.cam, T);
};
function target() { const P = game.player, t = $('#target'), n = $('#use'); if (P.dead || game.state !== 'play') { t.textContent = n.textContent = ''; return; } const h = raycast(P.eyePos(), P.dir(), 60, G.STATIC | G.PROP | G.ACTOR), o = h?.owner; t.textContent = o?.type === 'actor' && o.name ? `${o.name}\n${o.health}%` : ''; t.style.whiteSpace = 'pre'; const u = !hud.note.open && !P.locked && looked(), k = u?.label || ''; if (n.dataset.k !== k) { n.dataset.k = k; n.replaceChildren(...(k ? [el('kbd', '', 'E'), k] : [])); } }
let last = 0, acc = 0, slow = 0, seen = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(0.1, raw); last = now;
  if (game.state === 'title') { const a = now / 20000; camera.position.set(Math.sin(a) * 26, 4.5, Math.cos(a) * 26 + 4); camera.lookAt(-16, 3, -6); game.camera2 = () => {}; game.draw(1, dt); return; }
  game.camera2 = game.story.camera || null; if (game.state !== 'play') { acc = 0; return; } acc += dt; let n = 0; while (acc >= STEP && n++ < 6) { game.fixed(); acc -= STEP; if (game.state !== 'play') break; } if (n > 6) acc = 0; if (game.state !== 'play' && game.state !== 'over') return; game.draw(Math.min(1, acc / STEP), dt);
  // drop to the light renderer on machines that can't keep up, unless a choice was made by hand
  if (post.high && !store('quality') && raw < 0.5 && ++seen > 90) { slow = slow * 0.98 + raw * 0.02; if (seen > 260 && slow > 1 / 32) { setQuality(false); store('quality', 'low'); hud.hint('Graphics set to Low to keep the game smooth. Change it in the pause menu.', 8); } }
}
boot().then(() => { game.ready = true; if (!TEST) requestAnimationFrame(frame); }).catch((e) => { console.error(e); const p = el('div', 'panel'); p.append(el('h1', '', 'The game could not start'), el('p', '', String(e.message || e))); hud.screen(p); });
