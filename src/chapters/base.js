// What every chapter shares: a scheduler in game time, chat helpers, and the ways to die.
import * as THREE from 'three';
import { Bot } from '../actors.js';
import { removeProp, blast, props } from '../props.js';
import { isFree, randomSpot, addSolid } from '../map.js';
import { raycast, G, world, owners } from '../physics.js';
import { play, setLoop, setMaster } from '../sound.js';
import { mat } from '../assets.js';
import * as hud from '../hud.js';
export const LOOKS = [
  { name: 'soupdealer', body: 'avg', skin: 0xd9a383, hair: 0x3b2618, shirt: 0x3d6ea8, pants: 0x4a5a78, logo: 'SOUP', beam: 0x4cc6ff },
  { name: 'xX_melonkat_Xx', body: 'dark', skin: 0x7a4d34, hair: 0x15110f, shirt: 0xa83232, pants: 0x35373d, logo: '64', beam: 0xff5c4c },
  { name: 'Dr. Toast', body: 'heavy', skin: 0xe0b293, hair: 0xa0713a, shirt: 0xd0cec4, pants: 0x6b5a45, long: true, beam: 0x7dff6a },
  { name: 'BoxFort Kevin', body: 'avg', skin: 0xc98f6c, hair: 0x5a3a20, shirt: 0x4a7a44, pants: 0x3c4656, stubble: true, beam: 0xffd84a },
  { name: 'NotACrate', body: 'dark', skin: 0x6b452e, hair: 0x0d0b0a, shirt: 0xb8792c, pants: 0x55606e, logo: 'LOL', beam: 0xc77dff },
  { name: 'jimothy', body: 'thin', skin: 0xe2ba9e, hair: 0x8a3f1c, shirt: 0x5e4480, pants: 0x2c3038, stubble: true, long: true, hoodie: true, beam: 0xff8ad0 },
  { name: 'gravel enjoyer', body: 'heavy', skin: 0xb87f5c, hair: 0x2a2220, shirt: 0x55585c, pants: 0x4a5a78, stripe: 0x9a4038, beam: 0x5affd6 },
];
export const KYS = { name: 'toaster2009', body: 'thin', skin: 0xd2a88e, hair: 0x2b1d14, shirt: 0x2b2d30, pants: 0x3a4252, long: true, hoodie: true, stubble: true, tired: 0.8, seed: 5 };
export const DAN = { name: 'officer_dan', body: 'heavy', skin: 0xcf9f80, hair: 0x3a2a1c, shirt: 0x2c3c5c, vest: 0x15191f, badge: 'POLICE', pants: 0x20242c, long: true, stubble: true, beam: 0x6fa8ff };
export const PAM = { name: 'plywood_pam', body: 'woman', woman: true, skin: 0xdca887, hair: 0x6a2f18, hairLen: 0.045, shirt: 0xc07a2c, vest: 0xd0a030, badge: 'PLY', pants: 0x4a4238, beam: 0xffb04a };
export const MILK = { name: 'milkcrate', body: 'avg', skin: 0xe0b090, hair: 0x1c1512, shirt: 0xe4e2da, pants: 0x38465a, logo: '2%', logoColor: '#3a62a0', beam: 0xffffff };
export const ECHO = { name: 'soupdealer', text: 'anyone wanna build a boat' };
// The owner's four notes. The last line of each is the one worth remembering.
export const NOTES = [
  ['readme.txt   14 March 2011', ['Got the server running today. Eleven people came. We built a boat with no water under it and sat in it until four in the morning.', 'I want it to be like this every night.']],
  ['readme.txt   9 October 2013', ['Four names on the list tonight. Two of them were me on a second account, so it would look busy.', 'When the last one leaves, the map unloads and goes black. I hate that part.']],
  ['readme.txt   2 January 2016', ['Wrote something that fills the empty slots. It learns how people talk and stands where they used to stand. From the road you honestly cannot tell.', 'It keeps them, so nobody has to leave.']],
  ['readme.txt   (no date)', ['I went to turn it off and could not find the disconnect button either. It is not angry. It is only doing the one thing I asked.', 'I asked it to never let the server be empty.']],
];
const V = (x, y, z) => new THREE.Vector3(x, y, z), pick = (a) => a[(Math.random() * a.length) | 0];
export { V, pick };
export class Base {
  constructor(game) { this.g = game; this.time = 0; this.waiters = []; this.stage = 'start'; this.roster = [{ name: game.name, ping: 5 }]; this.ticks = new Set(); hud.chatBox.onsend = (t) => this.playerSays(t); }
  // --- tiny scheduler: times are game seconds, so pausing the game pauses the story ---
  wait(s) { return new Promise((r) => this.waiters.push({ at: this.time + s, r })); }
  until(f, max = Infinity) { return new Promise((r) => this.waiters.push({ f, at: this.time + max, r })); }
  every(f) { this.ticks.add(f); return () => this.ticks.delete(f); }
  fixed(dt) { this.time += dt; for (const w of [...this.waiters]) if (this.time >= w.at || w.f?.()) { const i = this.waiters.indexOf(w); if (i < 0) continue; this.waiters.splice(i, 1); w.r(this.time < w.at); } for (const f of [...this.ticks]) f(dt); this.shared(dt); }
  start(from) { this.run(from).catch((e) => console.error('story', e)); }
  stop() { this.waiters = []; this.ticks.clear(); this.stopped = true; }
  // --- talking ---
  say(n, t, quiet) { hud.say(n, t, quiet); }
  async talk(list, gap = 1) { for (const [n, t] of list) { await this.wait((1.1 + t.length * 0.045) * gap); this.say(n, t); } await this.wait(0.8); }
  record(t) { const S = this.g.save; S.typed.push(t); if (S.typed.length > 40) S.typed.shift(); S.said++; }
  playerSays(t) { this.say(this.g.name, t); this.record(t); this.onSay?.(t); }
  joined(n, ping = 20 + ((Math.random() * 90) | 0)) { hud.sys(`Player ${n} has joined the game`); this.roster.push({ name: n, ping }); }
  left(n, why = 'Disconnect by user.') { hud.sys(`Player ${n} left the game${why ? ` (${why})` : ''}`); this.roster = this.roster.filter((r) => r.name !== n); }
  // the game opens your chat box and types by itself
  async typeForYou(text) { const c = hud.chatBox; c.show(true); c.auto = true; await this.wait(0.7); for (let i = 1; i <= text.length; i++) { c.set(text.slice(0, i)); play('click', { vol: 0.12, rate: 1.5 }); await this.wait(0.07 + Math.random() * 0.09); } await this.wait(0.55); c.auto = false; c.show(false); this.say(this.g.name, text); }
  async choose(list, max) { hud.choices(list); this.pick = null; this.picking = list.length; await this.until(() => this.pick !== null, max); hud.choices(null); this.picking = 0; return this.pick; }
  // a reply picked with a number key; anything in brackets is silence. Returns -1 for silence.
  async reply(list, max = 22) { const c = await this.choose([...list, '(say nothing)'], max); if (c === null || c >= list.length) return -1; this.playerSays(list[c]); return c; }
  goal(t) { hud.goal(t); }
  note(i, pos) { const g = this.g; if (!pos) return; g.use(pos, 'Read the screen', () => { if (!g.save.notes.includes(i)) g.save.notes.push(i); g.persist(); hud.note.show(NOTES[i][0], NOTES[i][1], `File ${i + 1} of 4. E to close.`); }, { once: false }); }
  // --- places ---
  spotFar(min = 42, span = 26) {
    const P = this.g.player, e = { x: P.pos.x, y: Math.max(1.6, P.pos.y + 1.6), z: P.pos.z }; let best = null, bs = -9;
    for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, r = min + Math.random() * span, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r; if (!isFree(x, z)) continue; const d = V(x - e.x, 1.3 - e.y, z - e.z), l = d.length(); d.normalize(); if (raycast(e, d, l, G.STATIC)) continue; const f = P.dir(), s = f.x * d.x + f.z * d.z - Math.abs(r - min - 8) * 0.008; if (s > bs) { bs = s; best = [x, z]; } }
    return best || randomSpot(P.pos.x, P.pos.z, min);
  }
  sees(pos, cone = 0.62) { const P = this.g.player, e = P.eyePos(), d = pos.clone().setY(pos.y + 1.4).sub(e), l = d.length(); d.normalize(); return P.dir().dot(d) > cone && !raycast(e, d, Math.max(0.1, l - 0.4), G.STATIC); }
  bot(look, x, z) { const g = this.g, b = new Bot(g.scene, look.name, { seed: look.name.length * 91 + 3, ...look }, x, z, g.player, look.beam); play('pop', { pos: b.pos, vol: 0.5 }); return b; }
  // stands still, looks at you, comes along if told to
  friend(look, x, z) { const b = this.bot(look, x, z); b.follows = false; b.think = (dt) => { const P = this.g.player; if (b.goal) { if (b.follow(b.run || 5, dt)) b.goal = null; return; } const d = b.pos.distanceTo(P.pos); if (b.follows && d > 4 && !b.path.length) { b.go(P.pos.x, P.pos.z); } if (b.path.length && d > 2.6) b.follow(d > 8 ? 9.8 : 5.2, dt); else { b.path = []; b.speed *= Math.exp(-dt * 10); b.face(P.eyePos(), dt, 5); } }; b.walk = (x2, z2, s = 5) => { b.run = s; b.go(x2, z2); b.goal = true; return this.until(() => !b.goal, 25); }; return b; }
  door(x, y, z, w, h, d, tex = 'metal', color = 0x8a9298) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(tex, color)); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; this.g.scene.add(m); const s = addSolid(x, y, z, w, h, d, 'metal', false); return { mesh: m, open: () => { owners.delete(s.c.handle); world.removeCollider(s.c, true); play('metal', { pos: m.position, vol: 1, rate: 0.6 }); let t = 0; const off = this.every((dt) => { t += dt; m.position.y += dt * h * 1.4; if (t > 0.75) { off(); m.removeFromParent(); } }); } }; }
  // --- the one that follows you ---
  shared(dt) {
    const m = this.thing, P = this.g.player; if (!m || m.state !== 'chase' || P.dead || P.locked || m.harmless) return; if (m.dist < 1.9 && Math.abs(m.pos.y - P.pos.y) < 2.6) this.caught();
    // its chat: everyone it has, all at once
    if (this.babble && (this.spam = (this.spam ?? 0) - dt) < 0) { this.spam = 0.55 + Math.random() * 0.4; this.say(pick(this.babble.names), pick(this.babble.lines), true); }
  }
  lines() { const S = this.g.save, a = ['anyone wanna', 'boat', ECHO.text, 'hi new guy', 'dont leave', 'stay', ...S.typed.slice(-8)]; return a; }
  async caught(m = this.thing) {
    if (this.stage === 'caught') return; const g = this.g, P = g.player; this.stage = 'caught'; this.stopWaiting(); P.locked = true; g.weapons.forget(); if (m.state) m.state = 'grab'; if (m.char && m.morphed === undefined) { m.morphed = 1; m.char.morph(1, 1); } play('scream', { vol: 0.8, rate: 0.7 }); play('snap', { vol: 1 }); P.shake = 1.4; g.forceGlitch = 0.9;
    const off = this.every((dt) => { const a = Math.atan2(-(m.pos.x - P.pos.x), -(m.pos.z - P.pos.z)); let d = a - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 14); P.pitch += ((m.root ? 0.28 : 0) - P.pitch) * Math.min(1, dt * 10); P.shake = 0.7; });
    await this.wait(1.6); setLoop('chase', 0, 0.05); setMaster(0.25); this.say(g.name, ECHO.text); hud.tint('#000', 1, 0.1); await this.wait(1.2); this.say(g.name, ECHO.text); await this.wait(1.4); off(); g.forceGlitch = 0; g.caught();
  }
  stopWaiting() { this.waiters = []; this.ticks.clear(); hud.choices(null); this.picking = 0; hud.goal(null); if (hud.note.open) hud.note.close(); }
  // blowing yourself up is how you leave
  async boom(pos, how = 'explosion', size = 1) { const g = this.g; if (g.player.dead) return; this.stage = 'done'; this.stopWaiting(); g.beacon(null); blast(pos, 14 * size, 13); g.explosion(pos, size); play('boom', { vol: 1.6 }); g.die(pos); hud.kill(g.name, how, g.name); if (this.thing) this.thing.harmless = true; setLoop('chase', 0, 0.05); await this.wait(1.6); for (const n of ['drone', 'wind', 'hum', 'birds', 'night']) setLoop(n, 0, 0.02); await this.wait(0.4); }
  hitActor(a, how, d) { if (how === 'revolver' && a.shootable) { this.corpse = a.die(d.clone().multiplyScalar(5).setY(1.6)); return; } play('flesh', { pos: a.pos }); if (how === 'crowbar' && a.killable && !a.friendly) { a.paused = 0.7; if ((a.hits = (a.hits || 0) + 1) >= 2) this.propKill(a, null, d.clone().multiplyScalar(5).setY(2)); } }
  propKill(a, p, v) { play('snap', { pos: a.pos, vol: 1 }); play('flesh', { pos: a.pos, vol: 1 }); const r = a.die(v); this.onKill?.(a, p, r); this.wait(7).then(() => r.remove()); }
  clearProps(f) { for (const p of [...props]) if (f(p)) removeProp(p); }
}
