// Chapter 1 as a script. Times are in game seconds, so pausing the game pauses the story.
import * as THREE from 'three';
import { Bot, Actor, actors } from './actors.js';
import { Thing } from './monster.js';
import { spawnProp, removeProp, props, blast } from './props.js';
import { randomSpot, isFree, findPath } from './map.js';
import { raycast, G } from './physics.js';
import { play, setLoop, setMaster } from './sound.js';
import * as hud from './hud.js';

const LOOKS = [
  { name: 'soupdealer', skin: 0xd9a383, hair: 0x3b2618, shirt: 0x3d6ea8, pants: 0x4a5a78, logo: 'SOUP', beam: 0x4cc6ff },
  { name: 'xX_melonkat_Xx', skin: 0x8a5a3c, hair: 0x15110f, shirt: 0xb03434, pants: 0x35373d, logo: '64', beam: 0xff5c4c },
  { name: 'Dr. Toast', skin: 0xe8bd9c, hair: 0xa0713a, shirt: 0xd8d6cc, pants: 0x6b5a45, long: true, beam: 0x7dff6a },
  { name: 'BoxFort Kevin', skin: 0xc98f6c, hair: 0x5a3a20, shirt: 0x4f8a48, pants: 0x3c4656, stubble: true, beam: 0xffd84a },
  { name: 'NotACrate', skin: 0x6b452e, hair: 0x0d0b0a, shirt: 0xd08a2c, pants: 0x55606e, logo: 'LOL', beam: 0xc77dff },
  { name: 'jimothy', skin: 0xecc4a8, hair: 0x8a3f1c, shirt: 0x6a4a8c, pants: 0x2c3038, stubble: true, beam: 0xff8ad0 },
  { name: 'gravel enjoyer', skin: 0xb87f5c, hair: 0x2a2220, shirt: 0x55585c, pants: 0x4a5a78, beam: 0x5affd6 },
];
const HIM = { name: 'toaster2009', skin: 0xd2a88e, hair: 0x2b1d14, shirt: 0x2b2d30, pants: 0x3a4252, long: true, stubble: true, seed: 5 };
const ECHO = { name: 'soupdealer', text: 'anyone wanna build a boat' };
const TALK = [
  ['jimothy', 'yo'], ['soupdealer', 'hi new guy'], ['BoxFort Kevin', 'nobody touch my fort'], ['xX_melonkat_Xx', 'im gonna touch the fort'],
  [ECHO.name, ECHO.text], ['Dr. Toast', 'there is no water'], ['soupdealer', 'land boat'], ['NotACrate', 'who keeps spawning bathtubs'], ['jimothy', 'its for the boat'],
  ['gravel enjoyer', 'this map never gets old'], ['BoxFort Kevin', 'KEVIN FORT DOWN'], ['xX_melonkat_Xx', 'lmaooo'], ['Dr. Toast', 'brb'], ['NotACrate', 'the couch flies if you believe'],
  ['jimothy', 'how long has this server been up'], ['gravel enjoyer', 'since like 2011'], ['soupdealer', 'who even hosts it'], ['Dr. Toast', 'idk hes always afk'], ['BoxFort Kevin', 'wait who is that by the'],
];

export class Story {
  constructor(game) { this.g = game; this.time = 0; this.waiters = []; this.stage = 'join'; this.roster = [{ name: game.name, ping: 5 }]; this.bots = []; this.typed = []; this.said = 0; hud.chatBox.onsend = (t) => this.playerSays(t); }
  // --- tiny scheduler ---
  wait(s) { return new Promise((r) => this.waiters.push({ at: this.time + s, r })); }
  until(f, max = Infinity) { return new Promise((r) => this.waiters.push({ f, at: this.time + max, r })); }
  fixed(dt) { this.time += dt; for (const w of [...this.waiters]) if (this.time >= w.at || w.f?.()) { this.waiters.splice(this.waiters.indexOf(w), 1); w.r(); } this.tick?.(dt); }
  playerSays(t) {
    hud.say(this.g.name, t); this.typed.push(t); this.said++;
    if (this.stage === 'lively' && this.bots.length && Math.random() < 0.7) { const b = this.bots[(Math.random() * this.bots.length) | 0]; this.wait(1.4 + Math.random()).then(() => { if (this.stage === 'lively') hud.say(b.name, ['lol', 'real', 'ok', 'true', 'what', 'haha yeah', '??'][(Math.random() * 7) | 0]); }); }
    this.onSay?.(t);
  }
  // the game opens your chat box and types by itself
  async typeForYou(text) { const c = hud.chatBox; c.show(true); c.auto = true; await this.wait(0.7); for (let i = 1; i <= text.length; i++) { c.set(text.slice(0, i)); play('click', { vol: 0.12, rate: 1.5 }); await this.wait(0.07 + Math.random() * 0.09); } await this.wait(0.55); c.auto = false; c.show(false); hud.say(this.g.name, text); }
  async choose(list, max) { hud.choices(list); this.pick = null; this.picking = list.length; await this.until(() => this.pick !== null, max); hud.choices(null); this.picking = 0; return this.pick; }

  async run(from) {
    const g = this.g, P = g.player;
    if (!from) { await this.lively(); await this.empty(); await this.him(); await this.shot(); await this.suit(); }
    await this.chase();
  }

  async lively() {
    const g = this.g; hud.sys(`Player ${g.name} has joined the game`); hud.hint('Hold Q for props. Left click grabs with the physgun, right click freezes.', 11);
    await this.wait(2.5); hud.hint('Shift to sprint, Y to chat, Tab for players', 9); await this.wait(2.5);
    this.stage = 'lively';
    for (const l of LOOKS) { const [x, z] = randomSpot(g.player.pos.x, g.player.pos.z, 15); hud.sys(`Player ${l.name} has joined the game`); const b = new Bot(g.scene, l.name, { seed: l.name.length * 91 + 3, ...l }, x, z, g.player, l.beam); this.bots.push(b); this.roster.push({ name: l.name, ping: 20 + ((Math.random() * 90) | 0) }); play('pop', { pos: b.pos, vol: 0.5 }); await this.wait(0.7 + Math.random() * 1.1); }
    for (const [n, t] of TALK) { await this.wait(1.7 + Math.random() * 2.2 + t.length * 0.035); hud.say(n, t); }
  }
  async empty() {
    await this.wait(0.5); this.stage = 'empty'; const g = this.g; for (const b of this.bots) b.remove(); this.bots = []; for (const r of this.roster.slice(1)) r.ping = 0;
    g.setMood(0.55, 0); setLoop('birds', 0, 0.02); setLoop('wind', 0.03, 0.02); play('click', { vol: 0.5, rate: 0.5 }); await this.wait(5); setLoop('drone', 0.05, 8); setLoop('wind', 0.09, 6); await this.wait(5);
  }
  async him() {
    const g = this.g, P = g.player; this.stage = 'him'; this.roster.push({ name: HIM.name, ping: 0 }); hud.say(HIM.name, 'kys'); await this.wait(3.2); await this.typeForYou('piss off bro'); await this.wait(3); hud.say(HIM.name, 'look behind you');
    const a = this.actor = new Actor(g.scene, HIM.name, HIM, P.pos.x, P.pos.z); a.stiff = true; a.shootable = false; let seen = false, spam = 0; a.char.root.visible = false;
    const behind = () => { const back = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw)), h = raycast({ x: P.pos.x, y: 1, z: P.pos.z }, back, 3.2, G.STATIC), d = Math.max(1, Math.min(2.4, (h ? h.dist : 9) - 0.5)); a.pos.set(P.pos.x + back.x * d, Math.max(0.05, P.pos.y), P.pos.z + back.z * d); a.prev.copy(a.pos); };
    behind(); a.char.root.visible = true;
    a.think = (dt) => { a.face(P.eyePos(), dt, 12); if (!seen) { const to = a.pos.clone().sub(P.pos).setY(0).normalize(), d = P.dir(); d.y = 0; d.normalize(); if (d.dot(to) > 0.62) { seen = true; play('beat', { vol: 1 }); P.shake = 0.4; } else behind(); } else { const d = a.pos.distanceTo(P.pos); if (d > 5.5 && !a.path.length) { const u = Math.atan2(a.pos.x - P.pos.x, a.pos.z - P.pos.z); a.go(P.pos.x + Math.sin(u) * 2.6, P.pos.z + Math.cos(u) * 2.6); } if (a.path.length) { a.follow(9.5, dt); if (d < 2.6) a.path = []; } else a.speed *= Math.exp(-dt * 10); if (Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z) > 25) behind(); } };
    await this.until(() => seen); this.tick = (dt) => { if ((spam -= dt) < 0) { spam = 0.42; hud.say(HIM.name, 'kys'); } }; await this.wait(4);
    const c = await this.choose(['why', '(say nothing)'], 14); if (c === 0) this.playerSays('why'); this.answeredHim = c === 0; await this.wait(1.2); this.tick = null; await this.wait(2.4); hud.say(HIM.name, "it's not too late"); await this.wait(2.8); hud.say(HIM.name, 'you just gotta die'); await this.wait(2.6);
  }
  async shot() {
    const g = this.g, W = g.weapons, a = this.actor; this.stage = 'shot'; W.ammo = 1; W.forced = 'revolver'; W.give('revolver'); g.updateAmmo(); a.shootable = true; play('beat', { vol: 0.9 }); let nag = 9; const lines = ['do it', 'before he sees you', 'please', 'do it']; let i = 0;
    this.tick = (dt) => { if (W.ammo === 0) { this.empty_ = (this.empty_ || 0) + dt; if (this.empty_ > 2.2) { this.empty_ = 0; W.ammo = 1; g.updateAmmo(); play('click'); } } if ((nag -= dt) < 0) { nag = 9; hud.say(HIM.name, lines[i++ % lines.length]); } };
    await this.until(() => a.gone); this.tick = null; hud.kill(g.name, 'revolver', HIM.name); await this.wait(1.1); hud.sys(`Player ${HIM.name} left the game (Disconnect by user.)`); this.roster = this.roster.filter((r) => r.name !== HIM.name); await this.wait(2.2); W.forced = null; W.take('revolver'); g.updateAmmo(); await this.wait(1.6); this.corpse?.remove(); this.corpse = null; play('undo', { vol: 0.3, rate: 0.6 }); await this.wait(4);
  }
  spotFar() {
    const P = this.g.player, e = { x: P.pos.x, y: Math.max(1.6, P.pos.y + 1.6), z: P.pos.z }; let best = null, bs = -9;
    for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, r = 42 + Math.random() * 26, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r; if (!isFree(x, z)) continue; const d = new THREE.Vector3(x - e.x, 1.3 - e.y, z - e.z), l = d.length(); d.normalize(); if (raycast(e, d, l, G.STATIC)) continue; const f = P.dir(); const s = f.x * d.x + f.z * d.z - Math.abs(r - 50) * 0.008; if (s > bs) { bs = s; best = [x, z]; } }
    return best || randomSpot(P.pos.x, P.pos.z, 45);
  }
  async suit() {
    const g = this.g, P = g.player; this.stage = 'suit'; const [x, z] = this.spotFar(); const m = this.thing = new Thing(g.scene, P, x, z, LOOKS.slice(0, 3)); g.setMood(0.62, 3); setLoop('drone', 0.14, 6); hud.say(ECHO.name, ECHO.text); let gap = 5.5, t = gap, look = 0;
    this.tick = (dt) => { if ((t -= dt) < 0) { gap = Math.max(1.1, gap * 0.86); t = gap; hud.say(ECHO.name, ECHO.text); if (gap < 3) play('voice', { pos: m.pos, vol: 0.5 }); } const d = new THREE.Vector3().subVectors(m.pos, P.pos).normalize(); if (P.dir().dot(d) > 0.93) look += dt; };
    const t0 = this.time; await this.until(() => m.dist < 17 || look > 13 || this.time - t0 > 42); this.tick = null;
  }
  async chase() {
    const g = this.g, P = g.player; let m = this.thing, spam = 0; this.stage = 'mutate';
    if (!m) { const [x, z] = this.spotFar(); m = this.thing = new Thing(g.scene, P, x, z, LOOKS.slice(0, 3)); }
    const lines = [ECHO.text, 'anyone wanna', 'boat', 'build a boat', 'anyone', ...this.typed.slice(-6), 'hi new guy']; const names = LOOKS.map((l) => l.name);
    this.tick = (dt) => { if ((spam -= dt) < 0) { spam = this.stage === 'chase' ? 0.55 : 0.25; hud.say(names[(Math.random() * names.length) | 0], this.stage === 'chase' ? lines[(Math.random() * lines.length) | 0] : ECHO.text, true); } if (this.stage === 'chase' && !P.dead && m.dist < 1.7 && Math.abs(m.pos.y - P.pos.y) < 2.6) this.caught(); };
    m.mutate(); setLoop('drone', 0.2, 1); P.shake = 0.7; g.setMood(1, 3.6); await this.until(() => m.state === 'chase'); this.stage = 'chase'; setLoop('chase', 0.34, 0.2); hud.hint('RUN. Hold Shift.', 5);
    this.placeBarrel(); await this.wait(3.5); if (this.stage === 'chase') hud.hint('There is a red barrel out there. Hit it with your crowbar (1).', 14);
  }
  placeBarrel() {
    const g = this.g, P = g.player, m = this.thing; let best = [0, 0], bs = -1e9;
    for (let i = 0; i < 120; i++) { const [x, z] = randomSpot(0, 0, 88); const dp = Math.hypot(x - P.pos.x, z - P.pos.z), dm = Math.hypot(x - m.pos.x, z - m.pos.z); if (raycast({ x, y: 1, z }, { x: 0, y: 1, z: 0 }, 30, G.STATIC)) continue; const s = -Math.abs(dp - 82) + Math.min(30, dm - dp) * 0.8; if (s > bs) { bs = s; best = [x, z]; } }
    this.barrel = spawnProp('redbarrel', new THREE.Vector3(best[0], 0.6, best[1]), { silent: true }); g.beacon(this.barrel);
  }
  explode(p) {
    if (this.stage !== 'chase' || this.g.player.dead) return; this.stage = 'done'; const g = this.g, P = g.player, pos = new THREE.Vector3().copy(p.body.translation()); g.beacon(null); removeProp(p); blast(pos, 14, 13); g.explosion(pos); play('boom', { vol: 1.6 }); P.dead = true; P.shake = 2; g.weapons.forget(); this.tick = null; hud.kill(g.name, 'explosion', g.name); g.die(pos); this.finish();
  }
  async finish() {
    const g = this.g; setLoop('chase', 0, 0.05); await this.wait(1.5); for (const n of ['drone', 'wind', 'hum', 'birds']) setLoop(n, 0, 0.02); await this.wait(0.35); this.thing.remove(); this.thing = null; try { localStorage.setItem('chapter1', JSON.stringify({ said: this.said, typed: this.typed, askedWhy: !!this.answeredHim })); } catch { /* private mode */ } g.end();
  }
  async caught() {
    const g = this.g, P = g.player, m = this.thing; this.stage = 'caught'; P.locked = true; g.weapons.forget(); m.state = 'grab'; play('scream', { vol: 0.8, rate: 0.7 }); play('snap', { vol: 1 }); P.shake = 1.4;
    this.tick = (dt) => { const a = Math.atan2(-(m.pos.x - P.pos.x), -(m.pos.z - P.pos.z)); let d = a - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 14); P.pitch += (0.32 - P.pitch) * Math.min(1, dt * 10); P.shake = 0.7; };
    await this.wait(1.5); setLoop('chase', 0, 0.05); setMaster(0.25); hud.say(g.name, ECHO.text); hud.tint('#000', 1, 0.1); await this.wait(1.2); hud.say(g.name, ECHO.text); await this.wait(1.4); this.tick = null; g.caught();
  }
  retry() { const g = this.g, P = g.player; this.thing?.remove(); this.thing = null; if (this.barrel && !this.barrel.dead) removeProp(this.barrel); g.beacon(null); P.locked = false; P.teleport(0, 0.1, 10, 0); P.shake = 0; hud.tint(null, 0, 0.6); setMaster(0.8); this.run('chase'); }
}
