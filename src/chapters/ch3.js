// Chapter 3: a roleplay city at night where everyone is still playing their part.
import { Actor } from '../actors.js';
import { Thing, Copy } from '../monster.js';
import { spawnProp } from '../props.js';
import { isFree } from '../map.js';

import { raycast, G } from '../physics.js';
import { play, setLoop } from '../sound.js';
import * as hud from '../hud.js';
import { Base, LOOKS, DAN, V, pick } from './base.js';
const D = DAN.name, TOWN = [['mayor_hank', 0, -14, -12], ['Baker Bill', 5, 12, 9], ['taxi 4 u', 2, -34, -9], ['CITIZEN_08', 3, 34, 10], ['paramedic jo', 1, 40, -12], ['hobo (vip)', 6, 60, -22], ['Baker Bill (1)', 5, -40, 12], ['new_citizen', 4, -30, -14]];
const ACTS = ['Welcome to Evergreen City!', '/me waves', 'Need a job? Talk to the mayor.', '/advert fresh bread', 'nice weather tonight', 'Welcome to Evergreen City!', 'no RDM please', '/me waves', 'Have you talked to the mayor?'];
const ODD = ['/me waves', '/me waves', 'Welcome to Evergreen City', 'are you staying', '/me waves', 'you could live here', 'Welcome', '/me stands closer'];
// Perfectly normal while you look at them. When you don't, they turn and take a few steps.
export class Citizen extends Actor {
  constructor(st, name, look, x, z) { super(st.g.scene, name, { ...look, pale: 0.25, seed: x }, x, z); this.st = st; this.face(V(0, 1.6, 0), 1, 9); this.near = 4; }
  think(dt) { const P = this.st.g.player, vis = this.st.sees(this.pos, 0.55); if (vis || P.dead) { this.speed = 0; this.stiff = true; this.path = []; return; } this.face(P.eyePos(), dt, 20); const d = this.pos.distanceTo(P.pos); if (this.st.hunt && d > this.near && d < 45) { if (!this.path.length) this.go(P.pos.x, P.pos.z); this.follow(3.4, dt); } }
}
export class Ch3 extends Base {
  static level = 'city'; static env = 'night';
  static setup(g) { g.allowProps = true; hud.server('Evergreen City RP | new players welcome', 'rp_evergreen'); for (const [k, x, z] of [['trash', 10, 8], ['carton', 15, -14], ['crate', 30, -16], ['tyre', 28, -13], ['chair', 18, 37], ['barrel', -34, 40], ['pallet', -33, 36]]) spawnProp(k, V(x, 1, z), { silent: true, yaw: x }); setLoop('birds', 0, 0.1); setLoop('night', 0.35, 1); setLoop('wind', 0.04, 1); }
  async run(from) {
    const g = this.g, L = g.lvl; this.babble = { names: [...LOOKS.map((l) => l.name), ...TOWN.map((t) => t[0])], lines: [...this.lines(), ...ODD] }; this.note(1, L.registry); this.town = TOWN.map(([n, l, x, z]) => new Citizen(this, n, LOOKS[l], x, z)); for (const c of this.town) this.roster.push({ name: c.name, ping: 0 });
    this.dan = new Actor(g.scene, D, DAN, L.cell.x, L.cell.z); this.dan.think = (dt) => { if (!this.dan.sit) this.dan.face(g.player.eyePos(), dt, 5); this.dan.speed = 0; }; this.roster.push({ name: D, ping: 41 });
    this.gate = this.door(-14, 0.18, 30, 2, 2.7, 0.14, 'metal', 0x6a7278); if (from === 'power') { this.hunt = true; g.player.teleport(-14, 0.3, 25, 0); await this.wait(1); await this.power(); await this.cell(); return; } if (from) { this.gate.open(); if (from === 'chase') { this.dan.remove(); g.player.teleport(-14, 0.3, 25, 0); await this.wait(1); return this.chase(); } g.player.teleport(-14, 0.3, 27, Math.PI); return this.cell(); }
    await this.arrive(); await this.hall(); await this.cell();
  }
  async arrive() {
    const g = this.g, L = g.lvl; this.stage = 'arrive'; let t = 6; this.chatter = this.every((dt) => { if ((t -= dt) < 0) { t = 5 + Math.random() * 6; this.say(pick(this.town).name, pick(this.hunt ? ODD : ACTS)); } }); hud.sys(`Player ${g.name} has joined the game`); await this.wait(3); hud.hint('F for flashlight', 8); this.goal('Look around the city');
    g.use(L.tv, 'Watch TV', () => { hud.note.show('CHANNEL 1', ['Good evening, Evergreen City. The time is now.', 'Tonight: nothing. Tomorrow: nothing. The population is stable at nine.', 'We welcome our tenth.'], 'E to close'); }); g.use(L.board, 'Read the board', () => { hud.note.show('Case board', ['Missing: the mayor. Missing: the baker. Missing: the other baker.', 'Seen since: all of them. Every night. In the same spots.', 'They only move when nobody is watching. Tested it 40 times. - Dan'], 'E to close'); });
    await this.until(() => g.player.pos.z < 17, 60); await this.wait(8); await this.talk([[D, 'hello'], [D, 'are you typing or is it doing you'], [D, 'say something it wouldnt']]); const c = await this.reply(['im real. where are you', 'who is this'], 25);
    if (c >= 0) await this.talk([[D, 'oh thank god'], [D, 'ok ok listen']]); else await this.talk([[D, 'ok not talking. smart'], [D, 'it cant copy what you dont say']]); await this.talk([[D, 'im in the police station. locked in a cell'], [D, 'the others are not players. dont get close to them']]);
    this.goal('Find the police station'); let told = false; const u = g.use(V(-14, 1.6, 29.8), 'Open door', () => { play('metal', { vol: 0.6, rate: 0.7 }); hud.hint('Locked. It needs a keycard.', 4); told = true; }, { once: false, r: 3.4 }); await this.until(() => told || g.player.pos.distanceTo(V(-14, 0, 26)) < 3); await this.wait(1); await this.talk([[D, 'thats you at the door right'], [D, 'keycard is in the town hall across the road. back office, on the desk'], [D, 'hes usually walking the west side about now. be quick']]); g.unuse(u);
  }
  async hall() {
    const g = this.g, L = g.lvl, P = g.player; this.stage = 'hall'; this.hunt = true; this.goal('Get the keycard from the town hall back office'); let got = false; g.use(L.keycard, 'Take keycard', () => { got = true; }); await this.until(() => got); play('beat', { vol: 0.8 }); hud.hint('Picked up a police keycard', 4); this.goal(null); await this.wait(1.5);
    // the lights go one after another, and someone has come in
    L.officeLamp.k = 0; play('click', { rate: 0.4 }); await this.wait(0.8); for (const l of this.lamps((q) => q.x > -30 && q.x < 2 && q.z < -18)) { l.k = 0; play('click', { rate: 0.4, vol: 0.8 }); await this.wait(0.7); } setLoop('drone', 0.16, 2); g.setMood(0.45, 4); this.goal('Leave the town hall');
    const m = this.thing = new Thing(g.scene, P, -14, -13, LOOKS.slice(1, 5)); m.harmless = true; this.town.slice(0, 6).forEach((c, i) => { c.pos.set([-25, -20, -8, -3, -17, -11][i], 0.05, -16.6); c.prev.copy(c.pos); c.path = []; c.near = 3; }); let look = 0; const off = this.every((dt) => { if (this.sees(m.pos, 0.88)) look += dt; });
    await this.until(() => look > 1.6 || m.dist < 9, 60); off(); play('beat', { vol: 1 }); this.say(pick(this.town).name, 'Welcome to Evergreen City!'); await this.wait(1.2); g.forceGlitch = 0.8; for (const l of g.lvl.streets || []) l.k = 0; await this.wait(0.35); m.remove(); this.thing = null; g.forceGlitch = 0; await this.wait(1.5); this.say(D, 'did you see him'); await this.wait(2); this.say(D, 'when hes in the suit hes only looking'); await this.wait(2.2); this.say(D, 'run back here'); this.goal('Bring the keycard to the police station');
    let open = false; g.use(V(-14, 1.6, 29.8), 'Use keycard', () => { open = true; }, { r: 3.4 }); await this.until(() => open); play('click', { rate: 0.4 }); hud.hint('The lock has no power.', 4); await this.power();
  }
  // Crossing the city again, with it walking the road between you and the breaker.
  async power() {
    const g = this.g, P = g.player, L = g.lvl; this.stage = 'power'; this.checkpoint = 'power'; g.setMood(0.5, 2); await this.talk([[D, 'no light on the lock?'], [D, 'he pulled the breaker. he does that when someone gets close'], [D, 'its in the gas station. inside, back wall'], [D, 'hes out of the suit now. dont shine the light at him. dont stand in the open near him']]);
    const m = this.thing = new Thing(g.scene, P, -44, -2, [LOOKS[1], LOOKS[4], DAN, LOOKS[2]], { grown: true, top: 4.4, leash: 999 }), way = [V(44, 0, 2), V(48, 0, 40), V(48, 0, -40), V(-44, 0, 2), V(-48, 0, -40), V(0, 0, -3)]; let w = 0, lost = 0; const calm = () => { m.harmless = true; m.target = way[w]; m.top = 4.4; setLoop('chase', 0, 2); }; calm(); setLoop('drone', 0.16, 3);
    this.prowl = this.every((dt) => { if (this.stage !== 'power') return; if (m.harmless) { if (Math.hypot(m.pos.x - way[w].x, m.pos.z - way[w].z) < 3) { w = (w + 1) % way.length; m.target = way[w]; } const d = m.dist; if (d < 9 || (d < (g.torch.on ? 32 : 14) && this.sees2(m))) { m.harmless = false; m.target = null; m.top = 7.8; m.t = 0; lost = 0; play('scream', { pos: m.pos, vol: 1.6 }); setLoop('chase', 0.3, 0.3); hud.hint('It saw you. Run.', 3); } } else { lost = m.dist > 30 ? lost + dt : Math.max(0, lost - dt); if (lost > 5) { calm(); hud.hint('It lost you', 3); } } });
    this.goal('Switch the breaker on, inside the gas station'); let on = false; g.use(L.breaker, 'Reset breaker', () => { on = true; }); await this.until(() => on); play('metal', { vol: 1 }); for (const l of L.lights) l.k = 1; this.goal('Go back and open the police station'); await this.wait(1); this.say(D, 'light just came on. come on come on'); let open = false; g.use(V(-14, 1.6, 29.8), 'Use keycard', () => { open = true; }, { r: 3.4 }); await this.until(() => open); this.gate.open(); this.goal(null); this.prowl(); m.remove(); this.thing = null; setLoop('chase', 0, 1); await this.wait(0.8); this.say(D, 'close enough. it doesnt like the lights in here');
  }
  sees2(m) { const P = this.g.player, e = P.eyePos(), d = m.pos.clone().setY(1.8).sub(e), l = d.length(); return !raycast(e, d.normalize(), l - 0.5, G.STATIC); }
  lamps(f) { return this.g.lvl.lights.filter(f); }
  async cell() {
    const g = this.g, P = g.player, L = g.lvl, dan = this.dan, S = g.save; this.stage = 'cell'; this.checkpoint = 'cell'; this.hunt = true; g.setMood(0.45, 1); await this.until(() => P.pos.z > 30.8, 40); await this.talk([[D, 'a person. an actual person'], [D, 'ive been in here since april'], [D, 'the button does nothing. alt f4 does nothing. i pulled the plug and it kept going'], [D, 'you got out of one of these. how']]);
    const c = await this.reply(['you have to die in the game. its the only way out', 'wait here. ill get help'], 30);
    if (c === 0) {
      await this.talk([[D, 'what'], [D, 'wait'], [D, 'thats what that guy meant. he just kept typing kys at me'], [D, 'i reported him'], [D, 'ok'], [D, 'do it. dont tell me when']]);
      spawnProp('barrel', V(-18.6, 0.8, 31.6)); spawnProp('tv', V(-26.2, 0.8, 31.4)); spawnProp('barrel', V(-21.4, 0.8, 34.2)); this.bars(); dan.killable = true; dan.friendly = true; this.goal('Free officer_dan: throw something heavy at him with the physgun'); hud.hint('Grab a prop, swing it hard into him. Scroll moves it closer or further.', 10); let nag = 0; const lines = ['heavier', 'hes outside. i can hear the steps', 'just swing it', 'please']; const off = this.every((dt) => { if ((nag += dt) > 14) { nag = 0; this.say(D, lines.shift() || 'please'); } }); this.wait(35).then(() => this.stage === 'cell' && (setLoop('drone', 0.22, 6), play('scream', { pos: V(-14, 1, 0), vol: 0.5 })));
      await this.until(() => dan.gone, 95); off(); if (dan.gone) { S.saved.cop = true; hud.kill(g.name, 'physics', D); await this.wait(1.4); this.left(D); await this.wait(2); hud.sys(`${D} sent you a friend request`, '#8bc46a'); this.goal(null); await this.wait(2.5); }
    } else { if (c === 1) await this.talk([[D, 'there is no help'], [D, 'dont leave the door open. they come in']]); else await this.talk([[D, 'say something'], [D, 'please'], [D, 'ok. i get it. you dont know either']]); }
    if (!dan.gone) { this.goal(null); L.cellLamp.k = 0; play('scream', { pos: dan.pos, vol: 1.2 }); this.say(D, 'hes in the wall hes in the'); await this.wait(1); dan.remove(); this.left(D, 'officer_dan is staying'); this.babble.names.push(D, D, D); this.babble.lines.push('say something', 'please', 'wait here'); await this.wait(2.2); this.say(D, 'Welcome to Evergreen City!'); await this.wait(2); }
    await this.chase();
  }
  bars() { if (this.g.lvl.bars) this.g.lvl.bars(); play('metal', { pos: V(-24, 1, 32), vol: 1, rate: 0.6 }); }
  async chase() {
    const g = this.g, P = g.player; this.stage = 'chase'; this.checkpoint = 'chase'; this.chatter?.(); this.hunt = false; this.goal('Get out. Break a gas pump with your crowbar'); hud.hint('The gas station is across the road, to the east', 7);
    for (const c of this.town) { const i = this.town.indexOf(c); c.remove(); if (i > 4) continue; const [a, b] = [[-60, 6], [-44, -20], [60, 10], [44, 30], [70, -4]][i]; if (isFree(a, b)) { const k = new Copy(g.scene, c.name, LOOKS[TOWN[i][1]], a, b, P, { speed: 4.4 }); this.wild ||= []; this.wild.push(k); } }
    this.every(() => { for (const k of this.wild) if (!k.gone && !P.dead && !P.locked && k.pos.distanceTo(P.pos) < 1.15) { this.caught(k); return; } }); const m = this.thing = new Thing(g.scene, P, -48, 62, [LOOKS[4], DAN, LOOKS[2], LOOKS[1]], { grown: true, top: 9 }); m.state = 'chase'; play('scream', { pos: m.pos, vol: 1.6 }); g.setMood(1, 5); setLoop('chase', 0.34, 0.5); setLoop('drone', 0.2, 1); setLoop('night', 0, 1);
    let i = 0; const s = this.lamps((l) => l.color === 0xffc07a), h = s.sort((a, b) => a.x - b.x); this.every(() => { if (i < h.length - 4 && Math.random() < 0.006) h[i++].flicker = 0.4; });
  }
  hitWorld(h) { if (this.stage !== 'chase' || this.g.player.dead) return; const p = this.g.lvl.pumps.find((q) => Math.abs(q.x - h.point.x) < 0.8 && Math.abs(q.z - h.point.z) < 1.2 && h.point.y > 0.3); if (p) this.out(p); }
  async out(p) { const g = this.g; await this.boom(p, 'gas pump', 1.5); g.end('Disconnected from server.', (el) => { const r = el('div', 'row'); r.append(el('span', '', 'Evergreen City RP | new players welcome'), el('span', '', 'rp_evergreen'), el('span', '', '10')); return [el('h1', '', 'Population: ten'), el('p', '', g.save.saved.cop ? 'officer_dan is online. He is in the menu. He says it is very quiet and he loves it.' : 'officer_dan is online. In-game: rp_evergreen.'), r]; }); }
}
