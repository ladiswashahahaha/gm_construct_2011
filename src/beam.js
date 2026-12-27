// The bendy glowing beam between a physgun and whatever it is holding.
import * as THREE from 'three';
const N = 22;
export class Beam {
  constructor(scene, color = 0x44ccff) {
    this.scene = scene; const g = this.g = new THREE.BufferGeometry(), ix = [], uv = []; for (let i = 0; i < N; i++) { uv.push(0, i / (N - 1), 1, i / (N - 1)); if (i < N - 1) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float t;void main(){float d=abs(u.x-.5)*2.;float w=.55+.45*sin(u.y*40.-t*26.);float a=pow(1.-d,2.5)*.55*(.6+.4*w)+pow(1.-d,14.)*.9;gl_FragColor=vec4(mix(c,vec3(1.),pow(1.-d,10.)*.8)*a,a);}' });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.glow.visible = false; scene.add(this.glow);
  }
  show(a, dir, b) {
    this.mesh.visible = this.glow.visible = true; this.m.uniforms.t.value = performance.now() / 1000; const d = a.distanceTo(b), mid = a.clone().addScaledVector(dir.clone().normalize(), d * 0.55), P = this.g.attributes.position, cam = Beam.camera.position, q = new THREE.Vector3(), l = null || new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(); l.copy(a);
    for (let i = 0; i < N; i++) { const u = i / (N - 1), v = 1 - u; q.set(0, 0, 0).addScaledVector(a, v * v).addScaledVector(mid, 2 * u * v).addScaledVector(b, u * u); t.set(0, 0, 0).addScaledVector(a, -2 * v).addScaledVector(mid, 2 - 4 * u).addScaledVector(b, 2 * u); s.copy(cam).sub(q).cross(t).normalize().multiplyScalar(0.07 + 0.03 * Math.sin(i + performance.now() / 60)); P.setXYZ(i * 2, q.x + s.x, q.y + s.y, q.z + s.z); P.setXYZ(i * 2 + 1, q.x - s.x, q.y - s.y, q.z - s.z); }
    P.needsUpdate = true; this.glow.position.copy(b); this.glow.scale.setScalar(0.7 + 0.2 * Math.random());
  }
  hide() { this.mesh.visible = this.glow.visible = false; }
  dispose() { this.mesh.removeFromParent(); this.glow.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
let gt; export function glowTex() { if (gt) return gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return gt = new THREE.CanvasTexture(c); }
