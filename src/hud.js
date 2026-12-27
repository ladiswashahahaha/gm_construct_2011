// All the 2D interface: chat, kill feed, hints, scoreboard, spawn menu and full-screen panels.
import { play } from './sound.js';
export const $ = (s) => document.querySelector(s);
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const COLORS = ['#ffdc5e', '#7fd0ff', '#9be88a', '#ff9d7a', '#d9a6ff', '#ffb3d1', '#8de8d6'];
const colorOf = (n) => COLORS[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const history = []; // {name, text}
export function say(name, text, silent) {
  const d = el('div'), n = el('span', '', name); n.style.color = colorOf(name); d.append(n, `: ${text}`); push(d); history.push({ name, text }); if (!silent) play('chat', { vol: 0.25 });
}
export function sys(text, color = '#a8c8a0') { const d = el('div', '', text); d.style.color = color; push(d); }
function push(d) { const l = $('#log'); l.append(d); while (l.children.length > 60) l.firstChild.remove(); setTimeout(() => d.classList.add('old'), 11000); }
export function kill(a, how, b) { const d = el('div'); const x = el('span', '', a); x.style.color = colorOf(a); const y = el('span', '', b); y.style.color = colorOf(b); d.append(x, el('i', '', `[${how}]`), y); $('#feed').append(d); setTimeout(() => d.remove(), 7200); }
export function hint(text, time = 7) { const d = el('div', '', text); $('#hints').append(d); play('click', { vol: 0.3 }); setTimeout(() => d.remove(), time * 1000); }
export function goal(text) { const g = $('#goal'); if (g.textContent === (text || '')) return; g.textContent = text || ''; g.hidden = !text; if (text) { g.classList.remove('new'); void g.offsetWidth; g.classList.add('new'); play('click', { vol: 0.25 }); } }
// a typed note on an old computer; E or a click closes it
export const note = { open: false, show(title, lines, foot) { this.open = true; const d = el('div', 'note'); d.append(el('h3', '', title), ...lines.map((l) => el('p', '', l)), el('small', '', foot || 'E to close')); $('#note').replaceChildren(d); $('#note').hidden = false; play('click', { vol: 0.5, rate: 0.7 }); }, close() { this.open = false; $('#note').hidden = true; play('click', { vol: 0.3 }); this.onclose?.(); this.onclose = null; } };
export function reset() { for (const s of ['#log', '#feed', '#hints']) $(s).replaceChildren(); goal(null); choices(null); chatBox.show(false); chatBox.auto = false; $('#note').hidden = true; note.open = false; board([], false); $('#hp b').textContent = '100'; $('#hud').hidden = false; tint(null, 0, 0.6); }
let title = 'build whatever 24/7 | no rules', map = 'gm_construct'; export const server = (t, m) => { title = t; map = m; };
export function board(players, show) { const b = $('#board'); b.hidden = !show; if (!show) return; b.replaceChildren(el('h2', '', title), el('p', '', `${map}, ${players.length} players`)); for (const p of players) { const r = el('div'); r.append(el('span', '', p.name), el('span', '', p.ping)); b.append(r); } }
export const chatBox = {
  open: false, text: '', onsend: null,
  show(on) { this.open = on; this.text = ''; $('#entry').hidden = !on; $('#chat').classList.toggle('open', on); $('#typed').textContent = ''; },
  set(t) { this.text = t; $('#typed').textContent = t; },
  key(e) { if (e.key === 'Enter') { const t = this.text.trim(); this.show(false); if (t) this.onsend?.(t); } else if (e.key === 'Escape') this.show(false); else if (e.key === 'Backspace') this.set(this.text.slice(0, -1)); else if (e.key.length === 1 && this.text.length < 100) this.set(this.text + e.key); e.preventDefault(); },
};
export function choices(list) { const c = $('#choice'); c.hidden = !list; if (!list) return; c.replaceChildren(...list.map((t, i) => { const d = el('div'); d.append(el('kbd', '', String(i + 1)), t); return d; })); }
export function screen(node, cls = '') { const s = $('#screen'); if (!node) { s.replaceChildren(); return; } const f = el('div', 'full ' + cls); f.append(node); s.replaceChildren(f); return f; }
export function button(text, fn, cls) { const b = el('button', cls, text); b.addEventListener('click', fn); return b; }
export function tint(css, opacity, time = 0) { const f = $('#fx'); f.style.transition = `opacity ${time}s`; if (css) f.style.background = css; f.style.opacity = opacity; }
