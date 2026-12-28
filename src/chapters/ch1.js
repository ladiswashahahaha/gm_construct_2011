// Chapter 1: a normal evening on construct, until it isn't.
import { Actor } from '../actors.js';
import { Thing, SUIT } from '../monster.js';
import { spawnProp, removeProp, props } from '../props.js';
import { randomSpot, isFree, findPath } from '../map.js';
import { raycast, G } from '../physics.js';
import { play, setLoop } from '../sound.js';
import * as hud from '../hud.js';
import { Base, LOOKS, KYS, ECHO, V } from './base.js';
const [SOUP, KAT, TOAST, KEVIN, CRATE, JIM, GRAVEL] = LOOKS.map((l) => l.name), BOAT = [-9, 5];
const EARLY = [[JIM, 'yo'], [SOUP, 'hi new guy'], [KEVIN, 'nobody touch my fort'], [KAT, 'im gonna touch the fort'], [SOUP, ECHO.text], [TOAST, 'there is no water'], [SOUP, 'land boat'], [CRATE, 'who keeps spawning bathtubs'], [JIM, 'its for the boat']];
const LATE = [[SOUP, 'ok its beautiful'], [TOAST, 'it has no floor'], [SOUP, 'thats a feature'], [GRAVEL, 'this map never gets old'], [KEVIN, 'KEVIN FORT DOWN'], [KAT, 'lmaooo'], [CRATE, 'the couch flies if you believe'], [JIM, 'how long has this server been up'], [GRAVEL, 'since like 2011'], [SOUP, 'who even hosts it'], [TOAST, 'idk hes always afk']];
export class Ch1 extends Base {
  static level = 'construct'; static env = 'day';
  static setup(g) { for (const [k, x, z, r] of [['crate', 7, -6, 0.3], ['crate', 8.2, -5.4, 0], ['barrel', -13, -7, 0], ['barrel', -13.8, -6.4, 0], ['pallet', 3, 6, 0.4], ['sofa', 12, 5, -1.2], ['tyre', -14, -10, 0.7], ['fence', 4, -12, 0.1], ['chair', 11, 8, 2], ['crate', 60, -8, 0.2], ['crate', 62, -10, 0], ['barrel', 63, -20, 0], ['sofa', -50, -5, 0], ['chair', -55, -6, 1], ['tv', 9, 1, 2]]) spawnProp(k, V(x, 0.7, z), { yaw: r, silent: true }); g.allowProps = true; hud.server('build whatever 24/7 | no rules', 'gm_construct'); }
  playerSays(t) { super.playerSays(t); if (this.stage === 'lively' && this.bots.length && Math.random() < 0.7) { const b = this.bots[(Math.random() * this.bots.length) | 0]; this.wait(1.4 + Math.random()).then(() => { if (this.stage === 'lively') this.say(b.name, ['lol', 'real', 'ok', 'true', 'what', 'haha yeah', '??'][(Math.random() * 7) | 0]); }); } }
  async run(from) {
    this.bots = []; this.note(0, this.g.lvl.desk); this.babble = { names: LOOKS.map((l) => l.name), lines: this.lines() };
    if (!from) { await this.lively(); await this.leaving(); await this.him(); await this.shot(); await this.suit(); } await this.chase();
  }
  async lively() {
    const g = this.g; this.stage = 'join'; hud.sys(`Player ${g.name} has joined the game`); hud.hint('Hold Q for props. Left click grabs with the physgun, right click freezes.', 11); await this.wait(2.5); hud.hint('Shift to sprint, Y to chat, Tab for players', 9); await this.wait(2); this.stage = 'lively';
    for (const l of LOOKS) { const [x, z] = l === LOOKS[0] ? [BOAT[0] + 2, BOAT[1]] : randomSpot(g.player.pos.x, g.player.pos.z, 15); this.joined(l.name); this.bots.push(this.bot(l, x, z)); await this.wait(0.7 + Math.random() * 1.1); }
    for (const [n, t] of EARLY) { await this.wait(1.6 + Math.random() * 1.8 + t.length * 0.035); this.say(n, t); }
    // the first thing anyone asks of you
    const soup = this.bots[0]; soup.drop(); soup.mode = 'idle'; soup.wait = 1e9; soup.go(BOAT[0], BOAT[1]); const th = soup.think; soup.think = (dt) => { if (!soup.follow(5, dt)) return; soup.hold = null; soup.speed *= Math.exp(-dt * 10); soup.face(g.player.eyePos(), dt); };
    this.say(SOUP, `${g.name} bring stuff over here`); await this.wait(1.8); this.say(SOUP, 'crates couches whatever floats'); const near = () => props.filter((p) => p.owner === 'you' && p.np && Math.hypot(p.np.x - soup.pos.x, p.np.z - soup.pos.z) < 7).length;
    let shown = -1; const off = this.every(() => { const n = Math.min(4, near()); if (n !== shown) { shown = n; this.goal(`Bring props to soupdealer's boat (${n}/4)`); } }); const hint = this.wait(20).then(() => { if (this.stage === 'lively' && near() < 1) hud.hint('Hold Q and click a prop to spawn it, near soupdealer', 9); }); await this.until(() => near() >= 4, 80); off(); this.goal(null); void hint;
    this.say(SOUP, near() >= 2 ? 'YES. perfect. thats a boat' : 'fine ill do it myself'); soup.think = th; soup.wait = 0; soup.mode = 'idle';
    await this.fort(); await this.photo();
    for (const [n, t] of LATE) { await this.wait(1.5 + Math.random() * 1.8 + t.length * 0.035); this.say(n, t); }
  }
  async fort() {
    const g = this.g; await this.wait(3); const at = V(15, 0, -9), parts = []; for (const [x, y, z] of [[0, 0, 0], [1.05, 0, 0], [2.1, 0, 0], [0, 1, 0], [1.05, 1, 0], [2.1, 1, 0], [0.5, 2, 0], [1.6, 2, 0], [0, 0, 1.6], [2.1, 0, 1.6]]) { const p = spawnProp('crate', V(at.x + x, 0.62 + y * 1.02, at.z + z), { owner: KEVIN }); parts.push([p, V(at.x + x, 0.6 + y, at.z + z)]); await this.wait(0.35); }
    this.say(KEVIN, 'FORT IS BACK UP'); this.say(KEVIN, 'its perfect. nobody breathe on it'); await this.wait(2.5); this.say(KAT, `${g.name}. crowbar. fort. do it`); const down = () => parts.filter(([p, o]) => p.dead || (p.np && p.np.distanceTo(o) > 0.9)).length; let shown = -1; const off = this.every(() => { const n = Math.min(6, down()); if (n !== shown) { shown = n; this.goal(`Knock over BoxFort Kevin's fort (${n}/6)`); } }); hud.hint('1 for the crowbar, 2 for the physgun', 6); await this.until(() => down() >= 6, 75); off(); this.goal(null);
    const you = down() >= 6; for (const [n, t] of you ? [[KEVIN, 'NOOOOO'], [KAT, 'LMAOOO'], [KEVIN, 'im telling the admin'], [GRAVEL, 'what admin'], [KEVIN, 'there has to be one']] : [[KAT, 'coward'], [KEVIN, 'thank you. a person of honor'], [GRAVEL, 'someone should tell the admin'], [KEVIN, 'have you ever seen him']]) { await this.wait(1.4 + t.length * 0.04); this.say(n, t); }
  }
  async photo() {
    const g = this.g, P = g.player; await this.wait(4); this.say(JIM, 'everyone group photo by the wall. north side'); await this.wait(1.5); this.goal('Stand with the others for a group photo, by the north edge of the concrete'); this.bots.forEach((b, i) => { b.drop(); b.hold = null; b.mode = 'pose'; b.old = b.think; b.go(-7 + i * 2.2, -14.5); b.think = (dt) => { b.crouch = 0; if (b.follow(6.5, dt)) { b.speed *= Math.exp(-dt * 10); b.face(V(0, 1.6, 6), dt); } }; }); await this.until(() => Math.hypot(P.pos.x, P.pos.z + 13) < 8, 60); this.goal(null); await this.until(() => this.bots.every((b) => !b.path.length), 9);
    for (const t of ['ok look at the camera', '3', '2', '1']) { this.say(JIM, t); await this.wait(1.2); } hud.tint('#fff', 0.9, 0); play('click', { vol: 1, rate: 0.8 }); this.wait(0.08).then(() => hud.tint(null, 0, 0.7)); await this.wait(2.5); this.say(JIM, 'nice'); for (const b of this.bots) { b.think = b.old; b.mode = 'idle'; b.wait = 0; } await this.wait(3); this.say(JIM, 'wait'); await this.wait(2); this.say(JIM, 'theres 9 people in this'); await this.wait(2.6); this.say(TOAST, 'theres 8 of us'); await this.wait(2.4); this.say(JIM, 'yeah'); await this.wait(4);
  }
  // they go one at a time, and the server gets quieter each time
  async leaving() {
    const g = this.g; this.stage = 'leaving'; let n = 0;
    const go = async (name, why) => { const b = this.bots.find((q) => q.name === name); if (b) { b.drop(); b.beam.hide(); b.stiff = true; b.hold = null; b.crouch = 0; b.think = () => { b.speed = 0; }; await this.wait(1.6); play(n < 2 ? 'crack' : 'tear', { pos: b.pos, vol: 0.5 + n * 0.25 }); if (n > 2) play('gasp', { pos: b.pos, vol: 0.9 }); await this.wait(n < 2 ? 0.12 : 0.5); b.remove(); this.bots.splice(this.bots.indexOf(b), 1); } this.left(name, why); n++; if (n >= 3) this.far(n); g.setMood(n * 0.085, 3); setLoop('birds', Math.max(0, 0.05 - n * 0.012), 2); setLoop('drone', n * 0.012, 4); setLoop('wind', 0.1 - n * 0.008, 3); };
    await this.wait(2.5); this.say(KEVIN, 'wait who is that by the'); await go(KEVIN); await this.wait(3); this.say(KAT, 'kevin?'); await this.wait(2.4); this.say(JIM, 'mid sentence lol'); await this.wait(3);
    this.say(TOAST, 'brb'); await go(TOAST, 'Dr. Toast timed out'); await this.wait(4.5); this.say(GRAVEL, 'did it just get quiet'); await this.wait(4); await go(GRAVEL, 'Disconnect by user'); await this.wait(2.5); this.say(CRATE, 'is the server dying'); await this.wait(3); this.say(CRATE, 'my game just'); await go(CRATE, 'Connection'); await this.wait(4.5);
    this.say(KAT, 'guys the disconnect button isnt doing anything'); await this.wait(3.5); this.say(KAT, 'ok it worke'); await go(KAT, ''); await this.wait(4); const jim = this.bots.find((b) => b.name === JIM); let man = null; if (jim) { jim.drop(); jim.think = () => { jim.speed = 0; }; const w = jim.yaw || 0; man = new Actor(g.scene, '', SUIT, jim.pos.x + Math.cos(w) * 0.95, jim.pos.z - Math.sin(w) * 0.95); man.stiff = true; man.yaw = w; man.think = (dt) => { man.speed = 0; man.face(g.player.eyePos(), dt, 1.2); }; } this.say(JIM, 'who is standing next to me'); await this.wait(4.5); await go(JIM, 'by user by user by user'); man?.remove(); await this.wait(5);
    this.say(SOUP, `${g.name}`); await this.wait(2.5); this.say(SOUP, 'anyone wanna'); await go(SOUP, 'boat'); setLoop('birds', 0, 0.02); setLoop('wind', 0.03, 2); await this.wait(6); setLoop('drone', 0.11, 6);
    // nobody left, but something is moving about, always behind you and a little closer each time
    for (const [d, s] of [[26, 'growl'], [17, 'tear'], [10, 'gasp']]) { const P = g.player, a = P.yaw + (Math.random() - 0.5); play(s, { pos: V(P.pos.x + Math.sin(a) * d, 1.4, P.pos.z + Math.cos(a) * d), vol: 1.5 }); play('slap', { pos: V(P.pos.x + Math.sin(a) * d, 0, P.pos.z + Math.cos(a) * d), vol: 1.4 }); await this.wait(3.6); }
  }
  // out past the trees, whoever left is still being worked on
  far(n) { const P = this.g.player, a = Math.random() * 6.28, d = 70 - n * 6; this.wait(1.4).then(() => { if (this.stage === 'leaving') play(n % 2 ? 'scream' : 'growl', { pos: V(P.pos.x + Math.sin(a) * d, 2, P.pos.z + Math.cos(a) * d), vol: 2.4, rate: 0.72 }); }); }
  async him() {
    const g = this.g, P = g.player; this.stage = 'him'; this.roster.push({ name: KYS.name, ping: 0 }); this.say(KYS.name, 'kys'); await this.wait(3.2); await this.typeForYou('piss off bro'); await this.wait(3);
    const a = this.actor = new Actor(g.scene, KYS.name, KYS, P.pos.x, P.pos.z); a.stiff = true; a.char.root.visible = false; let seen = false, calm = 0;
    // stands him behind you once. He only moves again if you walk away without ever having seen him.
    const behind = (side = 0) => { let best = null; for (const o of [0, 0.5, -0.5, 1, -1]) { const w = P.yaw + side + o, b = V(Math.sin(w), 0, Math.cos(w)), h = raycast({ x: P.pos.x, y: P.pos.y + 1, z: P.pos.z }, b, 3.4, G.STATIC), d = Math.min(2.5, (h ? h.dist : 9) - 0.5); if (!best || d > best.d + 0.3) best = { b, d }; if (d > 1.8) break; } a.pos.copy(P.pos).addScaledVector(best.b, Math.max(0.9, best.d)); a.pos.y = Math.max(0.05, P.pos.y); a.prev.copy(a.pos); a.path = []; };
    behind(); this.say(KYS.name, 'look behind you'); a.char.root.visible = true; const t0 = this.time;
    a.think = (dt) => {
      a.face(P.eyePos(), dt, 12); const d = Math.hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z), to = a.pos.clone().sub(P.pos).setY(0).normalize(), f = P.dir(); f.y = 0; f.normalize(); const vis = f.dot(to) > 0.6;
      if (!seen) { if (vis) { seen = true; play('beat', { vol: 1 }); P.shake = 0.4; } else if (d > 5) behind(); else if (this.time - t0 > 14) { behind(Math.PI); hud.hint('Turn around', 4); } return; }
      calm += dt; if (d > 5.5 && !a.path.length) a.go(P.pos.x + to.x * 2.6, P.pos.z + to.z * 2.6); if (a.path.length) { a.follow(9.5, dt); if (d < 2.6) a.path = []; } else a.speed *= Math.exp(-dt * 10); if (d > 25) behind();
    };
    await this.until(() => seen); let spam = 0; const off = this.every((dt) => { if ((spam -= dt) < 0) { spam = 0.42; this.say(KYS.name, 'kys'); } }); await this.wait(4);
    const c = await this.reply(['why'], 14); g.save.askedWhy = c === 0; await this.wait(1.2); off(); await this.wait(2.4); this.say(KYS.name, "it's not too late"); await this.wait(2.8); this.say(KYS.name, 'you just gotta die'); await this.wait(2.6);
  }
  async shot() {
    const g = this.g, W = g.weapons, a = this.actor; this.stage = 'shot'; W.ammo = 1; W.give('revolver'); W.forced = 'revolver'; g.updateAmmo(); a.shootable = true; play('beat', { vol: 0.9 }); let nag = 9, dry = 0, i = 0; const lines = ['do it', 'before he sees you', 'please', 'do it'];
    const off = this.every((dt) => { if (W.ammo === 0 && !a.gone) { dry += dt; if (dry > 2.2) { dry = 0; W.ammo = 1; g.updateAmmo(); play('click'); } } if ((nag -= dt) < 0) { nag = 9; this.say(KYS.name, lines[i++ % lines.length]); } });
    await this.until(() => a.gone); off(); hud.kill(g.name, 'revolver', KYS.name); await this.wait(1.1); this.left(KYS.name); await this.wait(2.2); W.forced = null; W.take('revolver'); g.updateAmmo(); await this.wait(1.6); this.corpse?.remove(); this.corpse = null; play('tear', { vol: 0.35, rate: 0.8 }); await this.wait(4);
  }
  async suit() {
    const g = this.g, P = g.player; this.stage = 'suit'; const [x, z] = this.spotFar(), m = this.thing = new Thing(g.scene, P, x, z, LOOKS.slice(0, 4)); this.roster = [this.roster[0], ...LOOKS.map((l) => ({ name: l.name, ping: 0 }))]; g.setMood(0.66, 3); setLoop('drone', 0.14, 6); this.say(ECHO.name, ECHO.text); let gap = 5.5, t = gap, look = 0, away = 0;
    const off = this.every((dt) => { if ((t -= dt) < 0) { gap = Math.max(1.1, gap * 0.86); t = gap; this.say(ECHO.name, ECHO.text); if (gap < 3.4) play(gap < 1.8 ? 'crack' : 'growl', { pos: m.pos, vol: 1.6, rate: 0.85 }); } const dot = P.dir().dot(V(0, 0, 0).subVectors(m.pos, P.pos).normalize());
      // look away and he is closer. Keep staring and he comes anyway, without moving his legs.
      if (dot < 0.2) { if ((away += dt) > 0.7 && m.dist > 15) { away = 0; for (const q of [0.66, 0.56, 0.78]) { const k = Math.max(12.5 / m.dist, q), x = P.pos.x + (m.pos.x - P.pos.x) * k, z = P.pos.z + (m.pos.z - P.pos.z) * k; if (!isFree(x, z)) continue; m.warp(x, z); play('slap', { pos: m.pos, vol: 1.6 }); break; } } } else { away = 0; if (dot > 0.93) look += dt; if (look > 4 && m.dist > 10) { if ((m.repath -= dt) <= 0) { m.repath = 0.5; m.path = findPath(m.pos.x, m.pos.z, P.pos.x, P.pos.z); } m.move(4.4 * dt, P.pos); } } });
    await this.until(() => m.dist < 11, 45); off();
  }
  async chase() {
    const g = this.g, P = g.player; let m = this.thing; this.stage = 'mutate'; this.checkpoint = 'chase'; if (!m) { await this.wait(1); const [x, z] = this.spotFar(); m = this.thing = new Thing(g.scene, P, x, z, LOOKS.slice(0, 4)); }
    let s = 0; const off = this.every((dt) => { if ((s -= dt) < 0) { s = 0.25; this.say(LOOKS[(Math.random() * 7) | 0].name, ECHO.text, true); } }); m.mutate(); setLoop('drone', 0.2, 1); P.shake = 0.7; g.setMood(1, 4); this.wait(4.2).then(() => { if (this.stage === 'mutate') hud.hint('RUN. Hold Shift.', 6); }); await this.until(() => m.state === 'chase'); off(); this.stage = 'chase'; setLoop('chase', 0.34, 0.2); this.placeBarrel(); await this.wait(3.5); this.goal('Hit the red barrel with your crowbar (1)');
  }
  placeBarrel() {
    const P = this.g.player, m = this.thing; let best = [0, 0], bs = -1e9;
    for (let i = 0; i < 120; i++) { const [x, z] = randomSpot(0, 0, 88); if (!isFree(x, z)) continue; const dp = Math.hypot(x - P.pos.x, z - P.pos.z), dm = Math.hypot(x - m.pos.x, z - m.pos.z); if (raycast({ x, y: 1, z }, { x: 0, y: 1, z: 0 }, 30, G.STATIC)) continue; const s = -Math.abs(dp - 82) + Math.min(30, dm - dp) * 0.8; if (s > bs) { bs = s; best = [x, z]; } }
    this.barrel = spawnProp('redbarrel', V(best[0], 0.6, best[1]), { silent: true }); this.g.beacon(this.barrel);
  }
  async explode(p) {
    if (this.stage !== 'chase' || this.g.player.dead) return; const g = this.g, pos = V(0, 0, 0).copy(p.body.translation()); removeProp(p); await this.boom(pos);
    g.end('Disconnected from server.', (el) => { const r = el('div', 'row'); r.append(el('span', '', 'build whatever 24/7 | no rules'), el('span', '', 'gm_construct'), el('span', '', '1/16')); return [el('h1', '', 'You are out.'), el('p', '', 'The server is still up. One player is online:'), r, el('p', '', g.name)]; });
  }
}
