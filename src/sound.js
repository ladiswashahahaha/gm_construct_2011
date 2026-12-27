// Every sound is synthesised here at load, so nothing is taken from another game.
import * as THREE from 'three';
let ctx, master, lively, buffers = {};
const SR = 44100;
const make = (dur, fn) => { const n = Math.floor(dur * SR), b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0); fn(d, n); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < n; i++) d[i] *= 0.9 / m; return b; };
const noise = () => Math.random() * 2 - 1;
// one-pole filtered noise burst
const puff = (dur, cut, decay, click = 0) => make(dur, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (noise() - y) * cut; d[i] = y * Math.exp(-t * decay) + (i < 60 ? click * noise() : 0); } });
// struck object: a stack of decaying modes plus a short noise hit
const struck = (freqs, decay, dur, hit, cut) => make(dur, (d, n) => {
  let y = 0; const ph = freqs.map(() => Math.random() * 6);
  for (let i = 0; i < n; i++) { const t = i / SR; let s = 0; freqs.forEach((f, k) => { s += Math.sin(6.2832 * f * t + ph[k]) * Math.exp(-t * decay * (1 + k * 0.45)) / (1 + k * 0.35); }); y += (noise() - y) * cut; d[i] = s + y * hit * Math.exp(-t * 60); }
});
const vary = (n, f) => Array.from({ length: n }, (_, i) => f(i));

export function initSound() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
  const r = () => 0.85 + Math.random() * 0.3;
  buffers = {
    wood: vary(4, () => struck([145, 262, 418, 690, 1130].map((f) => f * r()), 34, 0.35, 5, 0.25)),
    metal: vary(4, () => struck([312, 531, 897, 1423, 2210, 3390].map((f) => f * r()), 9, 0.9, 3, 0.5)),
    plastic: vary(3, () => struck([410, 770, 1210].map((f) => f * r()), 48, 0.2, 4, 0.4)),
    concrete: vary(3, () => puff(0.2, 0.35, 38, 0.6)),
    flesh: vary(3, () => puff(0.22, 0.07, 24)),
    step_grass: vary(4, () => puff(0.16, 0.22, 30)), step_concrete: vary(4, () => puff(0.11, 0.3, 55, 0.35)),
    step_wood: vary(4, () => struck([120, 210, 340].map((f) => f * r()), 48, 0.16, 3, 0.2)), step_metal: vary(4, () => struck([270, 640, 1180].map((f) => f * r()), 26, 0.25, 2.5, 0.4)),
    shot: [make(1.1, (d, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (noise() - y) * (0.75 * Math.exp(-t * 14) + 0.06); z = Math.sin(6.28 * 62 * t * Math.exp(-t * 2)) * Math.exp(-t * 13); d[i] = Math.tanh(3 * (y * (Math.exp(-t * 16) + 0.22 * Math.exp(-t * 4)) + z)); } })],
    boom: [make(3, (d, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (noise() - y) * (0.4 * Math.exp(-t * 5) + 0.02); z += (y - z) * 0.5; d[i] = Math.tanh(4 * z * Math.exp(-t * 1.7) + 1.4 * Math.sin(6.28 * 44 * t * Math.exp(-t)) * Math.exp(-t * 3)); } })],
    swing: vary(2, () => make(0.24, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const e = Math.sin((Math.PI * i) / n) ** 2; y += (noise() - y) * (0.08 + 0.3 * e); d[i] = y * e; } })),
    pop: [make(0.12, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(6.28 * (420 + 2600 * t) * t) * Math.exp(-t * 34); } })],
    undo: [make(0.16, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(6.28 * (900 - 2600 * t) * t) * Math.exp(-t * 24); } })],
    click: [make(0.05, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (noise() * 0.6 + Math.sin(6.28 * 2300 * t)) * Math.exp(-t * 130); } })],
    chat: [make(0.09, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(6.28 * 1180 * t) * Math.exp(-t * 52); } })],
    freeze: [make(0.4, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = (Math.sin(6.28 * 1650 * t) + Math.sin(6.28 * 2480 * t) * 0.6) * Math.exp(-t * 13); } })],
    glass: [struck([2210, 3140, 4400, 5870], 18, 0.4, 3, 0.7)],
    snap: vary(4, () => make(0.3, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (noise() - y) * 0.5; const k = [0, 0.05 * r(), 0.12 * r()].reduce((a, q) => a + (t > q ? Math.exp(-(t - q) * 150) : 0), 0); d[i] = y * k; } })),
    // a voice that is several voices: pitch-bent buzz through moving formants, bit-crushed
    voice: vary(5, () => make(1.5, (d, n) => { const f0 = 70 + Math.random() * 60; let p = [0, 0, 0], a = 0, b = 0, h = 0; for (let i = 0; i < n; i++) { const t = i / SR, w = f0 * (1 + 0.3 * Math.sin(t * 9 + f0) + (Math.sin(t * 31) > 0.7 ? 0.5 : 0)); let s = 0; p = p.map((q, k) => { q = (q + (w * [1, 1.51, 0.75][k]) / SR) % 1; s += q * 2 - 1; return q; }); const fc = 0.06 + 0.05 * Math.sin(t * 13) ** 2; a += (s - a) * fc; b += (a - b) * fc; if (i % 7 === 0) h = Math.round((a - b) * 14) / 14; d[i] = h * Math.sin((Math.PI * i) / n) ** 0.4 * (Math.sin(t * 17 + f0) > -0.5 ? 1 : 0.15); } })),
    scream: [make(3.4, (d, n) => { let p = 0, q = 0, y = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = 190 + 620 * Math.min(1, t * 0.8) + 90 * Math.sin(t * 43) + 60 * noise(); p += f / SR; q += (f * 1.47) / SR; y += (noise() - y) * 0.6; d[i] = Math.tanh(2.2 * (Math.sin(6.28 * p + 2.5 * Math.sin(6.28 * q)) + 0.7 * y)) * Math.min(1, t * 2.5) * Math.min(1, (3.4 - t) * 3); } })],
    beat: [make(0.5, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(6.28 * 50 * t * Math.exp(-t * 3)) * Math.exp(-t * 11); } })],
  };
  lively = ctx.createGain(); lively.connect(master);
  loop('wind', make(6, (d, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { y += (noise() - y) * 0.035; z += (y - z) * 0.2; d[i] = z * (0.6 + 0.4 * Math.sin((6.2832 * i) / n)) * Math.min(1, i / 9000, (n - i) / 9000); } }), 0.10);
  loop('birds', make(9, (d, n) => { for (let k = 0; k < 13; k++) { const s = Math.random() * 8, f = 2600 + Math.random() * 1900, c = 2 + ((Math.random() * 4) | 0), a = 0.2 + Math.random() * 0.6; for (let j = 0; j < c; j++) { const o = Math.floor((s + j * 0.13) * SR); for (let i = 0; i < 3800 && o + i < n; i++) { const t = i / SR; d[o + i] += a * Math.sin(6.28 * (f + 900 * Math.sin(t * 60)) * t) * Math.sin((Math.PI * i) / 3800); } } } }), 0.05);
  loop('drone', make(8, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = [41, 41.375, 61.75, 87.125].reduce((s, f, k) => s + Math.sin(6.2832 * f * t + 1.6 * Math.sin(6.2832 * 0.125 * (k + 1) * t)) / (k + 1), 0); } }), 0);
  // far traffic and a mains hum for the city
  loop('night', make(8, (d, n) => { let y = 0, z = 0; for (let i = 0; i < n; i++) { const t = i / SR; y += (noise() - y) * 0.012; z += (y - z) * 0.05; d[i] = z * (1.4 + Math.sin(6.2832 * 0.125 * t)) * Math.min(1, i / 9000, (n - i) / 9000) * 5 + 0.05 * Math.sin(6.2832 * 100 * t) + 0.02 * Math.sin(6.2832 * 300 * t); } }), 0);
  loop('engine', make(3, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { y += (noise() - y) * 0.09; d[i] = Math.tanh(y * 6) + 0.4 * Math.sin((6.2832 * 38 * i) / SR); } }), 0);
  loop('chase', make(2, (d, n) => { let y = 0; for (let i = 0; i < n; i++) { const t = i / SR, b = t % 0.5, h = t % 0.25; y += (noise() - y) * 0.25; const f = Math.floor(t / 0.5) === 3 ? 58 : 49; d[i] = Math.tanh(2 * Math.sin(6.28 * 48 * b * Math.exp(-b * 5)) * Math.exp(-b * 9) + 0.55 * y * Math.exp(-h * 40) + 0.45 * Math.sign(Math.sin(6.2832 * f * t)) * (0.4 + 0.6 * Math.exp(-h * 9))); } }), 0);
  loop('hum', make(1, (d, n) => { for (let i = 0; i < n; i++) { const t = i / SR; d[i] = Math.sin(6.2832 * 120 * t) + 0.6 * Math.sin(6.2832 * 241 * t) + 0.35 * Math.sin(6.2832 * 482 * t + 2 * Math.sin(6.2832 * 7 * t)); } }), 0);
}
const loops = {};
function loop(name, buf, vol) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = vol; s.connect(g).connect(master); s.start(); loops[name] = { s, g }; }
export function setLoop(name, vol, time = 0.3, rate) { if (!ctx) return; const l = loops[name]; if (!l) return; l.g.gain.cancelScheduledValues(ctx.currentTime); l.g.gain.setTargetAtTime(vol, ctx.currentTime, Math.max(0.005, time / 3)); if (rate) l.s.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.1); }
export function setMaster(v) { if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
export function resumeSound() { ctx?.resume(); }
export function play(name, { pos = null, vol = 1, rate = 1 } = {}) {
  if (!ctx) return; const set = buffers[name]; if (!set) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = set[(Math.random() * set.length) | 0]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g);
  if (pos) { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 4; p.rolloffFactor = 1.1; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p).connect(master); } else g.connect(master);
  s.start();
}
const f = new THREE.Vector3();
export function listen(cam) { if (!ctx) return; const l = ctx.listener; cam.getWorldDirection(f); if (l.positionX) { l.positionX.value = cam.position.x; l.positionY.value = cam.position.y; l.positionZ.value = cam.position.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; } else { l.setPosition(cam.position.x, cam.position.y, cam.position.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
