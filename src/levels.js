// The places the story happens in. Each builder returns spawn points and spots the script needs.
import * as THREE from 'three';
import { beginMap, finishMap, box, wall, stairs, put, sign, lamp, streetLamp, tree, borders, add, addSolid, rnd, lights } from './map.js';
import { mat } from './assets.js';
import { world, owners } from './physics.js';
const Q = Math.PI / 2;
const forest = (n, r0 = 106, r1 = 150) => { for (let i = 0; i < n; i++) { const a = rnd() * 7, r = r0 + rnd() * (r1 - r0); tree(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, 0.95 + rnd() * 0.75, false); } };

export function construct(scene, { old = false, last = false } = {}) {
  const group = beginMap(scene);
  // ground
  box('grass', 0, -2, 0, 420, 2, 420, { scale: 3.2 });
  box('concfloor', 0, 0, 0, 46, 0.08, 34, { scale: 3.5 });
  for (const s of [-1, 1]) { box('concwall', 0, 0, s * 17.1, 46.4, 0.22, 0.3); box('concwall', s * 23.1, 0, 0, 0.3, 0.22, 34); }
  // road
  box('asphalt', 0, 0, 34, 190, 0.05, 9, { scale: 5 });
  box('asphalt', 40, 0, -8, 8, 0.05, 75, { scale: 5 });
  for (let i = -90; i < 90; i += 7) box('paint', i, 0.05, 34, 3, 0.012, 0.16, { color: 0xd8d2b8, solid: false });

  // white building with an open ground floor and a roof you can reach
  const W = { x: -52, z: -10, w: 26, d: 20, h: 4.4 };
  box('ftile', W.x, 0, W.z, W.w, 0.12, W.d, { scale: 2.4 });
  for (let f = 0; f < 3; f++) {
    const y = f * W.h, win = (at) => ({ at, w: 2.6, y0: 1.1, y1: 3.2, glass: true });
    const door = { at: 0, w: 3.2, y0: 0, y1: 2.9 };
    wall('plaster', 'z', W.x + W.w / 2, W.z, W.d, W.h, 0.4, f ? [win(-6), win(0), win(6)] : [win(-6), door, win(6)], y);
    wall('plaster', 'z', W.x - W.w / 2, W.z, W.d, W.h, 0.4, [win(-6), win(6)], y);
    wall('plaster', 'x', W.x, W.z - W.d / 2, W.w - 0.4, W.h, 0.4, [win(-8), win(0), win(8)], y);
    wall('plaster', 'x', W.x, W.z + W.d / 2, W.w - 0.4, W.h, 0.4, f ? [win(-8), win(0), win(8)] : [win(-8), { at: 4, w: 2.4, y0: 0, y1: 2.9 }], y);
    if (f < 2) box('concfloor', W.x, y + W.h - 0.3, W.z, W.w - 0.4, 0.3, W.d - 0.4);
    box('concwall', W.x, y + W.h - 0.25, W.z + W.d / 2 + 0.28, W.w + 0.6, 0.3, 0.2, { solid: false });
    box('concwall', W.x + W.w / 2 + 0.28, y + W.h - 0.25, W.z, 0.2, 0.3, W.d + 0.6, { solid: false });
  }
  box('concfloor', W.x, 13.2, W.z, W.w + 0.6, 0.35, W.d + 0.6);
  box('plaster', W.x, 13.55, W.z + W.d / 2 + 0.1, W.w + 0.6, 0.8, 0.3);
  // the back edge has a gap where the outside stair comes up
  box('plaster', W.x - 5.75, 13.55, W.z - W.d / 2 - 0.1, 15.1, 0.8, 0.3); box('plaster', W.x + 8.75, 13.55, W.z - W.d / 2 - 0.1, 9.1, 0.8, 0.3);
  box('plaster', W.x + W.w / 2 + 0.1, 13.55, W.z, 0.3, 0.8, W.d);
  for (const [i, j] of [[-6, 0], [6, 0]]) box('plaster', W.x + i, 0.12, W.z + j, 0.8, 4, 0.8);
  // outside stair up the back
  stairs('concwall', W.x + W.w / 2 - 1, W.z - W.d / 2 - 1.5, -1, 0, 2.2, 6.6);
  box('concfloor', W.x - 3.1, 6.3, W.z - W.d / 2 - 1.5, 12.2, 0.3, 2.2);
  box('concfloor', W.x - 11.7, 6.3, W.z - W.d / 2 - 2.6, 5, 0.3, 4.6);
  stairs('concwall', W.x - 9, W.z - W.d / 2 - 3.8, 1, 0, 2.2, 7, 6.6);
  box('concfloor', W.x + 3, 13.2, W.z - W.d / 2 - 2, 4, 0.35, 5);

  // warehouse, open to the west
  const H = { x: 68, z: -14, w: 30, d: 24, h: 9 };
  box('concfloor', H.x, 0, H.z, H.w, 0.1, H.d, { scale: 4 });
  wall('corr', 'z', H.x - H.w / 2, H.z, H.d, H.h, 0.3, [{ at: 0, w: 12, y0: 0, y1: 6 }]);
  wall('corr', 'z', H.x + H.w / 2, H.z, H.d, H.h, 0.3, [{ at: 7, w: 2, y0: 0, y1: 2.8 }]);
  wall('corr', 'x', H.x, H.z - H.d / 2, H.w, H.h, 0.3);
  wall('corr', 'x', H.x, H.z + H.d / 2, H.w, H.h, 0.3, [{ at: 8, w: 3, y0: 0, y1: 3 }]);
  box('shutter', H.x, H.h, H.z, H.w + 1.2, 0.3, H.d + 1.2, { scale: 3 });
  for (const i of [-8, 0, 8]) for (const j of [-7, 7]) box('metal', H.x + i, 0.1, H.z + j, 0.35, 8.9, 0.35, { scale: 1 });
  box('rust', 76, 0.1, -22.5, 6, 2.6, 2.5); box('metal2', 76, 2.7, -22.5, 6, 2.6, 2.5); box('metal2', 60, 0.1, -23, 6, 2.6, 2.5);

  // brick flats to the north, solid, with painted-on dark windows
  const flats = (name, x, z, w, d, h) => {
    box(name, x, 0, z, w, h, d, { scale: 2.2 });
    box('concwall', x, h, z, w + 0.5, 0.5, d + 0.5);
    for (let y = 1.4; y < h - 2; y += 3.4) for (let i = -w / 2 + 2.2; i < w / 2 - 1; i += 3.6) {
      box('metal2', x + i, y, z + d / 2 + 0.02, 1.5, 1.8, 0.06, { color: 0x4a5560, solid: false });
      box('concwall', x + i, y - 0.15, z + d / 2 + 0.06, 1.8, 0.15, 0.2, { solid: false });
    }
  };
  flats('brick', -18, -68, 34, 14, 17); flats('brick2', 20, -72, 26, 14, 12); flats('brick', 78, -66, 24, 16, 20);

  // dark concrete tunnel to the south
  for (const s of [-1, 1]) box('concwall', -40, 0, 58 + s * 4, 44, 4, 0.6);
  box('concwall', -40, 4, 58, 44, 0.6, 8.6); box('grass', -40, 4.6, 58, 44, 0.4, 8.6);
  wall('concwall', 'z', -61.7, 58, 7.4, 4, 0.6, [{ at: 0, w: 3, y0: 0, y1: 2.8 }]);

  // painted build walls
  [0x8f3a34, 0x3a5f8c, 0x4a7a4e, 0xb8aa4c, 0xd2d0c8, 0x3c3c3e].forEach((c, i) => box('paint', 18 + i * 7, 0, 62, 7, 7, 0.8, { color: c, scale: 4 }));
  // ramps and blocks to climb
  box('concwall', -14, 0, -36, 9, 1.4, 6); box('concwall', -8, 0, -36, 3, 2.8, 6); box('concwall', -3, 0, -36, 7, 4.2, 6);
  stairs('concwall', -24.4, -36, 1, 0, 3, 1.25);
  // shallow pool with a raised rim
  for (const s of [-1, 1]) { box('tiles', 24, 0, -40 + s * 6.2, 18.8, 0.7, 0.4); box('tiles', 24 + s * 9.2, 0, -40, 0.4, 0.7, 12); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshStandardMaterial({ color: 0x2c5058, transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.1, normalMap: null, envMapIntensity: 1.5 }));
  water.rotation.x = -Math.PI / 2; water.position.set(24, 0.5, -40); group.add(water);
  box('tiles', 24, 0.0, -40, 18, 0.06, 12, { color: 0x9fc4c8 });


  borders();
  forest(old ? 40 : 150); for (const p of old ? [[-70, 20], [85, 50], [0, 80]] : [[-70, 20], [-80, -50], [-75, 75], [10, 50], [85, 50], [50, -45], [-30, 22], [55, 48], [-88, 0], [0, 80], [70, 78], [-45, -45], [-66, 34], [-60, 78], [30, 74], [88, 10]]) tree(p[0], p[1], 0.75 + rnd() * 0.3);
  // the owner's hut on the roof of the white building
  wall('plaster', 'x', -60, -14, 6.4, 2.9, 0.25, [], 13.55); wall('plaster', 'x', -60, -8, 6.4, 2.9, 0.25, [], 13.55); wall('plaster', 'z', -63.1, -11, 6, 2.9, 0.25, [], 13.55); wall('plaster', 'z', -56.9, -11, 6, 2.9, 0.25, [{ at: 0, w: 1.6, y0: 0, y1: 2.3 }], 13.55); box('concfloor', -60, 16.45, -11, 6.9, 0.25, 6.9);
  put('metal_office_desk', -61.8, 13.55, -11, { yaw: Q }); put('classic_laptop', -61.8, 14.34, -11, { yaw: Q, solid: false }); put('plastic_monobloc_chair_01', -60.4, 13.55, -10.8, { yaw: -Q, solid: false }); lamp(-60, 16.2, -11, 0xdfe8ff, 12);
  if (last) { put('metal_office_desk', 78, 0.1, -3.6); put('classic_laptop', 78, 0.89, -3.6, { solid: false }); put('metal_office_desk', -56, 0, 60.6); put('classic_laptop', -56, 0.79, 60.6, { solid: false }); lamp(78, 3, -4, 0x9fd0ff, 14); lamp(-56, 3.2, 59, 0x9fd0ff, 14); }
  if (!old) {
    for (const [x, z, y] of [[-24.5, 12, 0], [24.5, 12, 0], [-24.5, -14, 0], [24.5, -14, 0], [-20, 28.6, 0], [20, 28.6, 0], [60, 28.6, 0], [-60, 28.6, 0]]) streetLamp(x, z, y, false);
    for (const [n, x, z, yaw, s] of [['painted_wooden_bench', -20, 15.6, Math.PI, 1.3], ['painted_wooden_bench', 14, 15.6, Math.PI, 1.3], ['metal_trash_can', -17, 15.6, 0, 1], ['concrete_road_barrier', 36, 27.6, 0, 1.4], ['concrete_road_barrier', 39, 27.6, 0, 1.4], ['concrete_road_barrier', 44, 27.6, 0, 1.4], ['covered_car', -30, 36, Q, 1], ['utility_box_01', -37.8, -2, Q, 1.2], ['wooden_picnic_table', -30, 6, 0, 1], ['metal_tool_chest', 81, -20, 0, 1.4], ['portable_generator', 80, -9, 0, 1.3], ['wooden_military_crate', 56, -24, 0, 1.2]]) put(n, x, 0.05, z, { yaw, scale: s });
    for (const [x, y] of [[-46, 5], [-58, 9.5], [-50, 9.5]]) put('exterior_aircon_unit', x, y, 0.42, { solid: false });
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.3, r = 30 + rnd() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - 34) < 6 || Math.abs(x - 40) < 6 || (x < -36 && z > -26 && z < 4) || (x > 50 && z < 2) || z < -54 || (z > 50 && z < 66)) continue; put('shrub_02', x, -0.05, z, { yaw: rnd() * 6, scale: 0.7 + rnd() * 0.5, solid: false }); }
  } else for (const [t, x, z, w] of [['gm_construct\n2011', 0, -17.3, 6]]) { box('ply', x, 0, z, w, 3, 0.2); sign(t, x, 1.6, z + 0.12, 0, w - 0.4, 2.4, { bg: '#f0e6c8', fg: '#37506a' }); }
  finishMap({ grass: old ? 0 : 5200 });
  return { spawn: [0, 0.1, 10, 0], desk: new THREE.Vector3(-61.7, 14.5, -11), consoles: [[-61.7, 14.5, -11], [78, 1.1, -3.6], [-56, 1, 60.6]].map((p) => new THREE.Vector3(...p)) };
}

// ---- a roleplay city at night ----
export function city(scene) {
  beginMap(scene); const at = {};
  box('grass', 0, -2, 0, 420, 2, 420, { scale: 3.2 }); box('pave', 0, 0, 0, 188, 0.12, 188, { scale: 3 });
  const road = (x, z, w, d) => box('asphalt', x, 0, z, w, 0.14, d, { scale: 5 }); road(0, 0, 188, 11); road(-48, 0, 11, 188); road(48, 0, 11, 188);
  for (let i = -90; i < 90; i += 6) { box('paint', i, 0.14, 0, 2.4, 0.012, 0.15, { color: 0xc9c4ac, solid: false }); for (const x of [-48, 48]) if (Math.abs(i) > 6) box('paint', x, 0.14, i, 0.15, 0.012, 2.4, { color: 0xc9c4ac, solid: false }); }
  const block = (x, z, w, d, h, c) => { box('facade', x, 0, z, w, h, d, { scale: 7, color: c }); box('concwall', x, h, z, w + 0.7, 0.6, d + 0.7); box('concwall', x, 0, z, w + 0.24, 0.7, d + 0.24, { solid: false }); for (let y = 2.4; y < h - 2; y += 3.4) for (const [ax, s, len] of [['x', 1, w], ['x', -1, w], ['z', 1, d], ['z', -1, d]]) for (let i = -len / 2 + 2.4; i < len / 2 - 1.5; i += 3.7) { const lit = rnd() < 0.16, c = lit ? [0xffd08a, 0xffe6bc, 0xbcd4ff][(rnd() * 3) | 0] : 0x10161c, o = lit ? { color: 0x000000, emissive: c, emissiveIntensity: 0.55, solid: false } : { color: c, solid: false }; if (ax === 'x') box(lit ? 'glow' : 'metal2', x + i, y, z + s * (d / 2 + 0.02), 1.5, 1.7, 0.08, o); else box(lit ? 'glow' : 'metal2', x + s * (w / 2 + 0.02), y, z + i, 0.08, 1.7, 1.5, o); if (y < 8) { if (ax === 'x') box('concwall', x + i, y - 0.16, z + s * (d / 2 + 0.08), 1.8, 0.16, 0.24, { solid: false }); else box('concwall', x + s * (w / 2 + 0.08), y - 0.16, z + i, 0.24, 0.16, 1.8, { solid: false }); } }
    for (let k = 0; k < 2; k++) put('exterior_aircon_unit', x + (rnd() - 0.5) * w * 0.6, h + 0.6, z + (rnd() - 0.5) * d * 0.5, { scale: 1.6, solid: false }); };
  for (const [x, z, w, d, h, c] of [[-76, -30, 34, 40, 21, 0xc8b8a8], [-76, 34, 34, 44, 26, 0xa8a8b4], [-24, 72, 32, 30, 24, 0xb8a090], [20, 74, 36, 28, 18, 0xa0a8a8], [76, 40, 34, 50, 28, 0xb4a898], [76, -72, 34, 30, 24, 0xa8a0a8], [-76, -76, 34, 28, 30, 0xb0a8a0], [0, -76, 60, 24, 34, 0x9c9ca8], [76, 82, 34, 20, 20, 0xb8b0a4], [-76, 78, 34, 24, 18, 0xa89c94]]) block(x, z, w, d, h, c);
  // a room: outer walls, floor, ceiling and lamps
  const room = (x, z, w, d, h, o) => { box(o.floor || 'ftile', x, 0, z, w, 0.18, d, { scale: 2.4 }); box(o.roof || 'concwall', x, h, z, w + 0.8, 0.5, d + 0.8); for (const [a, c, l, k] of [['x', z - d / 2, w, 'n'], ['x', z + d / 2, w, 's'], ['z', x - w / 2, d, 'w'], ['z', x + w / 2, d, 'e']]) { const out = o.out || 'brick'; if (a === 'x') wall(out, 'x', x, c, l + 0.4, h, 0.4, o[k] || []); else wall(out, 'z', c, z, l - 0.4, h, 0.4, o[k] || []); } };
  const win = (at, w = 2.4) => ({ at, w, y0: 1.1, y1: 3, glass: true });
  // town hall, north side
  room(-14, -30, 30, 22, 5.4, { out: 'plaster', floor: 'tiles', s: [win(-11), win(-6), { at: 0, w: 3, y0: 0, y1: 3 }, win(6), win(11)], w: [win(0)], e: [win(4)] });
  for (const i of [-3, 3]) box('concfloor', -14 + i, 0, -17.6, 0.8, 5.2, 0.8); box('concfloor', -14, 5.2, -17.6, 9, 0.5, 2.4); box('concfloor', -14, 0, -17.4, 9, 0.22, 3); sign('TOWN HALL', -14, 6.3, -18.6, 0, 7, 1.1, { bg: '#3b3126', fg: '#e8d6a4', glow: 0.5 });
  wall('plaster', 'x', -14, -32, 29.6, 5.4, 0.25, [{ at: -9, w: 1.8, y0: 0, y1: 2.6 }, { at: 9, w: 1.8, y0: 0, y1: 2.6 }]); wall('plaster', 'z', -14, -36.5, 8.6, 5.4, 0.25);
  put('metal_office_desk', -23, 0.18, -38, { yaw: 0 }); put('classic_laptop', -23.4, 0.97, -38, { solid: false }); put('vintage_cabinet_01', -27.4, 0.18, -34, { yaw: Q }); put('metal_office_desk', -5, 0.18, -38); put('television_01', -5.4, 0.97, -38, { solid: false }); put('vintage_cabinet_01', -2, 0.18, -40.2); box('wood', -14, 0.18, -27, 7, 1.1, 0.8); box('carpet', -14, 0.18, -23, 3, 0.02, 9, { color: 0x9a4a44, solid: false }); for (const [x, y] of [[-24, 0], [-20, 0], [-8, 0], [-4, 0]]) put('painted_wooden_bench', x, 0.18, -20.4, { yaw: Math.PI, scale: 1.2 });
  lamp(-14, 4.9, -25, 0xffe2b8, 46); lamp(-22, 4.9, -37, 0xffe2b8, 28); at.officeLamp = lamp(-6, 4.9, -37, 0xffe2b8, 25); at.keycard = new THREE.Vector3(-22.4, 1.0, -37.9); at.registry = new THREE.Vector3(-5.4, 1.2, -38);
  // police station, south side, with two cells at the back
  room(-14, 30, 28, 22, 4.6, { out: 'brick2', floor: 'concfloor', n: [win(-10), win(-5), { at: 0, w: 2.4, y0: 0, y1: 2.8 }, win(5), win(10)] }); sign('POLICE', -14, 3.75, 18.72, Math.PI, 5, 0.9, { bg: '#16264a', fg: '#dfe8ff', glow: 0.9 }); sign('AUTHORISED ONLY', -14, 2.4, 29.8, Math.PI, 2, 0.35, { bg: '#7a1f1a' });
  wall('plaster', 'x', -14, 30, 27.6, 4.6, 0.25, [{ at: 0, w: 2, y0: 0, y1: 2.7 }]); box('wood', -20, 0.18, 24, 6, 1.1, 0.8); put('metal_office_desk', -5, 0.18, 24, { yaw: Q }); put('classic_laptop', -5, 0.97, 24, { yaw: Q, solid: false }); put('metal_tool_chest', -1.4, 0.18, 28, { yaw: -Q, scale: 1.3 }); put('painted_wooden_bench', -26.6, 0.18, 24, { yaw: Q, scale: 1.2 });
  for (const x of [-20.5, -7.5]) box('concwall', x, 0.18, 36.4, 0.3, 4.4, 9); const bars = (x0, x1, open) => { const g = new THREE.Group(), m = mat('metal', 0x6a6f74); for (let x = x0; x <= x1; x += 0.22) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.4, 8), m); b.position.set(x, 1.88, 32.6); b.castShadow = true; g.add(b); } add(g, 0, 0, 0); box('metal', (x0 + x1) / 2, 3.5, 32.6, x1 - x0, 0.1, 0.1, { solid: false }); const s = addSolid((x0 + x1) / 2, 0.18, 32.6, x1 - x0, 4.4, 0.12, 'metal', false); if (open) at.bars = () => { g.visible = false; owners.delete(s.c.handle); world.removeCollider(s.c, true); at.bars = null; }; }; bars(-27.6, -20.7, true); bars(-7.3, -0.4); put('old_bed_frame', -26.4, 0.18, 38.4, { solid: false }); put('old_bed_frame', -1.8, 0.18, 38.4); lamp(-14, 4.2, 24, 0xdfe9ff, 39); at.cellLamp = lamp(-24, 4.2, 36, 0xdfe9ff, 28); lamp(-14, 4.2, 35, 0xdfe9ff, 21); at.cell = new THREE.Vector3(-24, 0.2, 36.5); at.cellDoor = new THREE.Vector3(-14, 0.18, 30); at.weights = new THREE.Vector3(-4, 0.2, 36.5);
  at.board = new THREE.Vector3(-22, 1.9, 29.8); box('ply', -22, 1.1, 29.82, 3, 1.7, 0.06, { solid: false }); sign('CITIZENS\nthat still blink:\n(nobody)', -22, 1.95, 29.77, Math.PI, 1.6, 1.2, { bg: '#e8e2d0', fg: '#2a2620', font: 'Georgia' });
  // gas station
  box('concfloor', 22, 0, -28, 30, 0.16, 26, { scale: 3.5 }); box('metal', 22, 4.8, -21, 16, 0.5, 8, { color: 0xd8d8d4 }); box('paint', 22, 4.75, -16.96, 16.1, 0.6, 0.1, { color: 0xa83228, solid: false }); for (const x of [16, 28]) box('metal', x, 0, -21, 0.35, 4.8, 0.35); sign('GAS 24/7', 22, 5.05, -16.88, 0, 5, 0.5, { bg: '#a83228', glow: 1 }); at.pumps = [];
  for (const x of [19.5, 24.5]) { box('concfloor', x, 0, -21, 1.3, 0.34, 3); box('paint', x, 0.34, -21, 0.62, 1.7, 1.0, { color: 0xb8372c, scale: 2 }); box('metal2', x + 0.32, 1.35, -21, 0.03, 0.45, 0.7, { color: 0x222c30, solid: false }); box('metal2', x - 0.32, 1.35, -21, 0.03, 0.45, 0.7, { color: 0x222c30, solid: false }); at.pumps.push(new THREE.Vector3(x, 1.1, -21)); }
  room(22, -37, 18, 9, 3.8, { out: 'plaster', s: [win(-6, 3.4), { at: 0, w: 2, y0: 0, y1: 2.6 }, win(6, 3.4)] }); box('wood', 27, 0.18, -37, 0.8, 1.05, 4); for (const z of [-39.5, -36.5]) for (const y of [0.18, 0.9, 1.6]) box('metal', 17.5, y, z, 5, 0.06, 0.6, { color: 0xc8c8c8 }); for (let i = 0; i < 9; i++) put('cardboard_box_01', 15.6 + (i % 5) * 0.95, 0.96 + (i > 4 ? 0.7 : 0), i % 2 ? -39.5 : -36.5, { solid: false, yaw: i }); put('power_box_01', 24, 1.1, -41.1, { solid: false, scale: 1.2 }); at.breaker = new THREE.Vector3(24, 1.4, -40.9); lamp(22, 4.6, -21, 0xf4f8ff, 60, false); lamp(22, 3.4, -37, 0xf4f8ff, 32);
  // apartment stoop where you start, small park, clutter
  room(22, 30, 24, 20, 4.2, { out: 'brick', floor: 'planks', n: [win(-8), { at: 0, w: 2.2, y0: 0, y1: 2.8 }, win(8)] }); sign('APARTMENTS', 22, 3.6, 19.72, Math.PI, 4, 0.6, { bg: '#20242a', glow: 0.5 }); put('sofa_01', 13, 0.18, 37, { yaw: Q, scale: 1.2 }); put('television_01', 17.4, 0.18, 37, { yaw: -Q }); put('old_bed_frame', 31, 0.18, 37); put('vintage_cabinet_01', 26, 0.18, 39.4, { yaw: Math.PI }); lamp(22, 3.8, 30, 0xffcf96, 36); at.tv = new THREE.Vector3(17.4, 0.4, 37);
  box('dirt', 74, 0, -26, 28, 0.17, 34, { scale: 4 }); for (const [x, z] of [[66, -36], [82, -34], [68, -16], [84, -14], [75, -26]]) tree(x, z, 0.6 + rnd() * 0.2); for (const [x, z, y] of [[72, -18, 0], [72, -34, Math.PI]]) put('painted_wooden_bench', x, 0.17, z, { yaw: y, scale: 1.3 });
  for (const [x, z, y] of [[-40, 7.4, 0], [-8, 7.4, 0], [30, 7.4, 0], [-26, -7.4, Math.PI], [8, -7.4, Math.PI], [40, -7.4, Math.PI], [-56, 30, Q], [-56, -34, Q], [56, 34, -Q], [56, -34, -Q], [-40, 60, 0], [40, 60, 0], [-40, -60, 0], [40, -60, 0], [75, 7.4, 0], [-76, 7.4, 0]]) streetLamp(x, z, y, true);
  for (const [n, x, z, yaw, s] of [['covered_car', -36, 4, Q, 1], ['covered_car', 4, -4, -Q, 1], ['covered_car', -51.5, 22, 0, 1], ['covered_car', 44.5, -44, 0, 1], ['metal_trash_can', -30, 8, 0, 1], ['trashbag', -31, 8.4, 1, 1], ['trashbag', 36, 21, 2, 1.2], ['fire_hydrant', -2, 7, 0, 1.1], ['fire_hydrant', 41, -8, 0, 1.1], ['utility_box_01', 2, -20, 0, 1.3], ['power_box_01', 36.6, 12, 0, 1.4], ['concrete_road_barrier', -91, -3, Q, 1.4], ['concrete_road_barrier', -91, 0, Q, 1.4], ['concrete_road_barrier', -91, 3, Q, 1.4], ['concrete_road_barrier', 91, -3, Q, 1.4], ['concrete_road_barrier', 91, 0, Q, 1.4], ['concrete_road_barrier', 91, 3, Q, 1.4]]) put(n, x, 0.12, z, { yaw, scale: s });
  borders('concwall', 7); finishMap({}); at.spawn = [22, 0.3, 36, 0]; at.lights = lights; return at;
}

// ---- a flat build server at dusk: one bunker, one rocket ----
export function build(scene) {
  const g = beginMap(scene), at = {}; box('grass', 0, -2, 0, 420, 2, 420, { scale: 3.2 }); box('concfloor', 0, 0, 0, 44, 0.08, 44, { scale: 3.5 }); box('asphalt', 0, 0, 60, 7, 0.05, 70, { scale: 5 });
  const door = (at, w = 2.2) => ({ at, w, y0: 0, y1: 2.6 }), hole = (at) => ({ at, w: 1.8, y0: 1.1, y1: 2.5 });
  // the bunker, kept low so it reads as something a player made
  box('ply', 0, 0, 10, 12, 0.14, 9, { scale: 2.4 }); wall('concwall', 'x', 0, 5.5, 12.4, 3.2, 0.4, [door(0, 2.4)]); wall('concwall', 'x', 0, 14.5, 12.4, 3.2, 0.4, [door(3.4), hole(-3)]); wall('corr', 'z', -6, 10, 8.6, 3.2, 0.3, [hole(0)]); wall('corr', 'z', 6, 10, 8.6, 3.2, 0.3); box('corr', 0, 3.2, 10, 13, 0.2, 10); at.openings = [[0, 5.5], [3.4, 14.5], [-3, 14.5], [-6, 10]].map((p) => new THREE.Vector3(p[0], 1.3, p[1])); lamp(0, 2.9, 10, 0xffc98a, 18);
  put('metal_office_desk', 4.6, 0.14, 8, { yaw: Q }); put('classic_laptop', 4.6, 0.93, 8, { yaw: -Q, solid: false }); put('metal_tool_chest', -5.2, 0.14, 7, { yaw: Q, scale: 1.3 }); put('portable_generator', -5, 0.14, 13, { yaw: Q, scale: 1.3 }); at.desk = new THREE.Vector3(4.6, 1.1, 8);
  // launch pad and gantry
  box('concwall', 0, 0, -14, 9, 0.5, 9); at.pad = new THREE.Vector3(0, 0.5, -14); for (const x of [-3.6, -2.4]) for (const z of [-14.6, -13.4]) box('rust', x, 0.5, z, 0.12, 9, 0.12, { scale: 1 }); for (let y = 1.6; y < 9.6; y += 1.5) { box('rust', -3, y, -14, 1.4, 0.1, 1.4, { scale: 1, solid: false }); }
  // hangar, crate yard, scrap field: one rocket part in each
  const H = { x: 62, z: -30, w: 26, d: 20, h: 8 }; box('concfloor', H.x, 0, H.z, H.w, 0.1, H.d); wall('corr', 'z', H.x - 13, H.z, 20, 8, 0.3, [{ at: 0, w: 9, y0: 0, y1: 5.5 }]); wall('corr', 'z', H.x + 13, H.z, 20, 8, 0.3); wall('corr', 'x', H.x, H.z - 10, 26, 8, 0.3); wall('corr', 'x', H.x, H.z + 10, 26, 8, 0.3, [door(6)]); box('shutter', H.x, 8, H.z, 27, 0.3, 21, { scale: 3 }); lamp(62, 7, -30, 0xffd9a0, 40); put('covered_car', 66, 0.1, -35, { yaw: 0.3 }); put('metal_tool_chest', 73.5, 0.1, -26, { yaw: -Q, scale: 1.4 }); at.part1 = [70, 1, -30];
  for (let i = 0; i < 30; i++) { const x = -70 + (i % 6) * 5 + (rnd() - 0.5), z = -56 + ((i / 6) | 0) * 6 + (rnd() - 0.5) * 2; if (rnd() < 0.75) box(rnd() < 0.5 ? 'rust' : 'metal2', x, 0, z, 3.4, 2.5 + (rnd() < 0.3 ? 2.5 : 0), 2.4); } at.part2 = [-57, 1, -46];
  for (const [n, x, z, y, s] of [['covered_car', -60, 46, 0.4, 1], ['covered_car', -70, 56, 1.4, 1], ['old_tyre', -56, 50, 0, 1.2], ['old_tyre', -57, 51, 1, 1.2], ['concrete_road_barrier', -50, 44, 0.2, 1.4], ['concrete_road_barrier', -48, 60, Q, 1.4], ['wooden_military_crate', -66, 62, 0, 1.4], ['portable_generator', -62, 64, 1, 1.4]]) put(n, x, 0, z, { yaw: y, scale: s }); at.part3 = [-64, 1, 58];
  // things people left standing here years ago
  for (const [x, z, h] of [[30, 40, 5], [34, 44, 8], [38, 48, 11]]) box('concwall', x, 0, z, 4, h, 4); sign('flat build server\nbuild anything', 0, 3, 88, Math.PI, 8, 3, { bg: '#2c3a4c' }); box('ply', 0, 0, 88.3, 9, 5, 0.3);
  for (const [x, z] of [[14, 24], [-14, 24], [20, -20], [-20, -20]]) { box('metal', x, 0, z, 0.2, 6, 0.2, { scale: 1 }); lamp(x, 6.1, z, 0xffe8c8, 60); }
  forest(150); for (const p of [[-30, 80], [50, 60], [80, 20], [-85, 10], [40, -75], [-20, -80]]) tree(p[0], p[1], 0.8 + rnd() * 0.3); borders('concwall', 0); finishMap({ grass: 7500, tint: 0xf0dcc0 }); at.spawn = [0, 0.1, 80, 0]; at.group = g; return at;
}
