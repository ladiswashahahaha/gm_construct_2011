// Chapter 2: the main menu. Nothing here is a level, but the server is still running behind it.
import { Actor } from '../actors.js';

import { play, setLoop } from '../sound.js';
import * as hud from '../hud.js';
import { Base, ECHO } from './base.js';
import { YOU } from '../weapons.js';
const { $, el, button } = hud, M = 'milkcrate';
const SERVERS = [['24/7 Sandbox | noob friendly', 'gm_flatgrass', 31], ['Trouble in the Terrorist House', 'ttt_apartment', 44], ['prop hunt but its good', 'ph_office', 27], ['[EU] Deathrun', 'deathrun_factory', 52], ['Cinema | bring popcorn', 'cinema_lobby', 19], ['build whatever 24/7 | no rules', 'gm_construct', 0], ['Murder 24/7', 'mu_mansion', 61], ['Evergreen City RP | new players welcome', 'rp_evergreen', 12], ['Zombie survival, no pay to win', 'zs_mall', 48]];
export class Ch2 extends Base {
  static level = 'construct'; static env = 'grey'; static menu = true; menu = true;
  constructor(g) { super(g); this.cam = 0; this.near = 26; this.camera = (c, dt) => { this.cam += dt; const a = Math.sin(this.cam * 0.045) * 0.35; c.position.set(2 + Math.sin(a) * 3, 1.75, 16); c.rotation.set(0.02, a * 0.8 + 0.18, 0, 'YXZ'); }; }
  start(from) { $('#hud').hidden = true; this.g.weapons.strip(); document.exitPointerLock?.(); this.build(); super.start(from); }
  stop() { super.stop(); $('#screen').replaceChildren(); }
  build() {
    const root = this.ui = el('div', 'menu'); root.style.background = 'linear-gradient(90deg,#0b0d10d0,#0b0d1030 60%)'; const nav = el('nav'); this.quit = button('Quit', () => this.tryQuit()); nav.append(button('Find multiplayer game', () => this.browse()), button('Start new game', () => { this.shake(); this.bump('Failed to start: already connected.'); }), button('Options', () => this.bump('Options are managed by the server.')), this.quit); this.msg = el('p'); this.msg.style.cssText = 'margin-top:18px;color:#ff9d7a;min-height:22px'; root.append(el('h1', '', 'sandbox'), nav, this.msg);
    const fr = this.friends = el('div', 'win friends'), fb = el('div', 'body'); fr.append(el('h3', '', 'Friends'), fb); this.fr = {}; for (const [n, s, on] of [[M, 'In-game: gm_construct', 1], ['BoxFort Kevin', 'Offline', 0], ['jimothy', 'Offline', 0], ['toaster2009', 'Last online 15 years ago', 0], ['soupdealer', 'Offline', 0]]) { const d = el('div', 'f' + (on ? '' : ' off')); d.append(el('span', '', n), this.fr[n] = el('i', '', s)); fb.append(d); }
    const dm = this.dm = el('div', 'win dm'); this.log = el('div', 'body'); this.opts = el('div', 'opts'); dm.append(el('h3', '', M), this.log, this.opts); dm.hidden = true; root.append(fr, dm); $('#screen').replaceChildren(root);
  }
  bump(t) { play('click', { rate: 0.5 }); this.msg.textContent = t; }
  shake() { this.g.forceGlitch = 0.6; this.wait(0.3).then(() => { this.g.forceGlitch = 0; }); }
  tryQuit() { this.quits = (this.quits || 0) + 1; this.shake(); this.bump(['Failed to quit.', 'Failed to quit: 1 player would be left.', 'Please do not quit.', 'please'][Math.min(3, this.quits - 1)]); if (this.quits > 2) this.quit.textContent = 'Stay'; }
  line(who, t) { const d = el('div', who === M ? '' : 'me'); d.append(el('b', '', who), `: ${t}`); this.log.append(d); while (this.log.children.length > 9) this.log.firstChild.remove(); play('chat', { vol: 0.3 }); }
  async msgs(list) { for (const t of list) { this.opts.textContent = `${M} is typing...`; await this.wait(1.1 + t.length * 0.05); this.opts.textContent = ''; this.line(M, t); await this.wait(0.5); } }
  async ask(list) { let got = null; this.opts.replaceChildren(...list.map((t, i) => button(t, () => { got = i; }, 'plain')), button('(say nothing)', () => { got = -1; }, 'plain')); await this.until(() => got !== null, 40); this.opts.replaceChildren(); if (got === null) got = -1; if (got >= 0) { this.line(this.g.name, list[got]); this.record(list[got]); } else await this.wait(1.5); return got; }
  // the one who logged in when you left
  closer(z) { if (!this.me) { this.me = new Actor(this.g.scene, '', { ...YOU, uncanny: false, pale: 0.4 }, -1.2, -14); this.me.stiff = true; this.me.think = () => { this.me.yaw = Math.atan2(2 - this.me.pos.x, 16 - this.me.pos.z); }; } this.me.pos.z = z; this.me.prev.copy(this.me.pos); }
  async run() {
    const g = this.g, S = g.save; g.setMood(0.35, 0); setLoop('birds', 0, 0.1); setLoop('drone', 0.05, 3); const heard = S.typed.filter((t) => t !== 'why').pop() || ECHO.text; await this.wait(5); this.closer(-14); this.dm.hidden = false; play('chat', { vol: 0.6 });
    await this.msgs(['yo', 'why are you just standing there lol']); let c = await this.ask(['standing where', 'im in the menu']); await this.msgs(c < 0 ? ['hello??', 'im looking right at you'] : ['dude ur in the server', 'gm_construct. im looking right at you']); this.closer(-6);
    await this.msgs([`you keep saying "${heard}"`, 'is this a bit']); await this.wait(2); this.fr['soupdealer'].textContent = 'In-game: gm_construct'; this.fr['soupdealer'].parentNode.className = 'f'; this.shake();
    c = await this.ask(['thats not me. get out of that server', 'lol yeah its a bit']); S.warned = c === 0;
    if (c === 0) { await this.msgs(['ok thats not funny', 'he just turned around when you said that']); this.closer(2); c = await this.ask(['dont talk to it. hit something red with a crowbar', 'just leave the game']); await this.msgs(c === 0 ? ['what', 'ok im looking for something red'] : ['i pressed disconnect', 'it says failed']); await this.msgs(['if i get weird on you later', 'ask me something only i would know']); }
    else if (c === 1) { await this.msgs(['lmao ok', 'ur good at not blinking']); this.closer(2); await this.msgs(['why is your smile like that']); await this.wait(2); await this.msgs(['stop doing that']); }
    else { await this.msgs(['ok ignore me then', 'he is walking over', 'finally']); this.closer(2); }
    await this.wait(3); this.closer(8); this.shake(); for (const n of ['BoxFort Kevin', 'jimothy']) { this.fr[n].textContent = 'In-game: gm_construct'; this.fr[n].parentNode.className = 'f'; await this.wait(0.8); }
    await this.msgs(['wait there are two of', 'anyone wanna build a boat']); setLoop('drone', 0.14, 4); g.setMood(0.7, 6); await this.wait(1.5); for (let i = 0; i < 4; i++) { this.line(M, ECHO.text); await this.wait(0.7 - i * 0.12); } this.fr[M].textContent = 'Online for 15 years'; this.opts.textContent = `${M} is typing...`; this.leave = true; this.bump('There is another server that answered. Find multiplayer game.'); this.turn?.();
    // it is patient. If you wait in the menu it comes to the glass.
    await this.wait(40); this.closer(12); this.me.char.morph(1, 0); await this.wait(25); this.closer(14.2); play('beat', { vol: 1 });
  }
  browse() {
    if (this.win) { this.win.remove(); this.win = null; return; } play('click'); const w = this.win = el('div', 'win browser'), b = el('div', 'body'), h = el('h3', '', 'Internet servers'), x = button('Close', () => this.browse(), 'plain'); x.style.cssText = 'margin:8px 14px 12px;align-self:flex-start;padding:7px 16px'; w.append(h, b, x); this.ui.append(w);
    const rows = SERVERS.map(([n, m, p]) => { const r = el('div', 'srv'); r.append(el('span', '', n), el('span', '', m), el('span', '', p)); r.tabIndex = 0; b.append(r); r.join = () => { if (r.bad || p === 0) { this.shake(); this.bump('You are already connected to this server.'); return; } if (!this.leave) { this.bump('Server is not responding.'); return; } if (m !== 'rp_evergreen') { r.turn(); this.bump('You are already connected to this server.'); return; } this.go(); }; r.turn = () => { r.bad = true; r.children[0].textContent = 'build whatever 24/7 | no rules'; r.children[1].textContent = 'gm_construct'; r.children[2].textContent = '0'; play('click', { vol: 0.2, rate: 0.5 }); }; r.addEventListener('click', r.join); r.addEventListener('keydown', (e) => { if (e.key === 'Enter') r.join(); }); return r; });
    this.turn = async () => { for (const i of [3, 0, 8, 2, 6, 4, 1]) { await this.wait(0.55); if (!rows[i].bad) rows[i].turn(); } }; if (this.leave) this.turn();
  }
  go() { const g = this.g; if (this.gone) return; this.gone = true; const n = g.save.chapter + 1; g.save.chapter = n; g.save.best = Math.max(g.save.best, n); g.snapshot(); g.persist(); g.lock(); g.load(n); }
}
