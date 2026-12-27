// Final image: ambient occlusion, bloom, film grain, vignette and the tape glitches.
import * as THREE from 'three';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, uniforms, defines) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, ...(defines && { defines }), depthTest: false, depthWrite: false });
const v = (x) => ({ value: x });
export class Post {
  constructor(renderer) {
    this.r = renderer; this.high = true; this.grain = 0.035; this.glitch = 0; this.vig = 0.35; this.sat = 1; this.tint = new THREE.Color(1, 1, 1); this.exposure = 1; this.none = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); this.mesh = new THREE.Mesh(tri); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera();
    this.ao = pass(`varying vec2 u;uniform sampler2D d;uniform vec2 px,nf,tan_;uniform float t;
      float z(vec2 p){float x=texture2D(d,p).x;return nf.x*nf.y/(nf.y-x*(nf.y-nf.x));}
      vec3 P(vec2 p){float q=z(p);return vec3((p*2.-1.)*tan_*q,-q);}
      void main(){vec3 p=P(u);if(-p.z>90.){gl_FragColor=vec4(1.);return;}vec3 r=P(u+vec2(px.x,0.))-p,l=p-P(u-vec2(px.x,0.)),a=P(u+vec2(0.,px.y))-p,b=p-P(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(a.z)<abs(b.z)?a:b));
      float R=.55+.012*-p.z,s=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,g=s+float(i)*2.4;vec2 q=u+vec2(cos(g),sin(g))*sqrt(k)*R/(-p.z)/tan_*.5;vec3 e=P(q)-p;float L=dot(e,e);o+=max(0.,dot(e,n)-.012*-p.z*.25)/(L+.02)*max(0.,1.-L/(R*R));}
      gl_FragColor=vec4(clamp(1.-o*.21,0.,1.));}`, { d: v(null), px: v(new THREE.Vector2()), nf: v(new THREE.Vector2()), tan_: v(new THREE.Vector2()), t: v(0) });
    this.down = pass('varying vec2 u;uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.);c+=min(texture2D(a,u+o*px).rgb,vec3(12.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*max(0.,l-th)/max(l,.001),1.);}', { a: v(null), px: v(new THREE.Vector2()), th: v(1.05) });
    this.blur = pass('varying vec2 u;uniform sampler2D a;uniform vec2 px;void main(){vec3 c=texture2D(a,u).rgb*.2;for(int i=1;i<5;i++){float w=i==1?.17:i==2?.12:i==3?.07:.04;c+=(texture2D(a,u+px*float(i)*1.4).rgb+texture2D(a,u-px*float(i)*1.4).rgb)*w;}gl_FragColor=vec4(c,1.);}', { a: v(null), px: v(new THREE.Vector2()) });
    this.out = pass(`varying vec2 u;uniform sampler2D a,b,o,m;uniform float t,gr,gl,vg,sat,ex,hi;uniform vec3 tint;uniform vec2 px;
      float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 q=u;float T=floor(t*14.);if(gl>0.){float y=floor(u.y*(18.+20.*h(vec2(T,3.))));float k=h(vec2(y,T));if(k>1.-gl*.45)q.x+=(h(vec2(y,T+7.))-.5)*.09*gl;}
      float c=.0011*gl+.0004;vec3 s=vec3(texture2D(a,q+vec2(c,0.)).r,texture2D(a,q).g,texture2D(a,q-vec2(c,0.)).b);
      if(hi>.5){float x=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)x+=texture2D(o,q+(vec2(float(i),float(j))-1.5)*px*2.).r;s*=x/16.;}
      vec4 g=texture2D(m,q);s=s*(1.-g.a)+g.rgb;if(hi>.5)s+=texture2D(b,q).rgb*.55;s=aces(s*ex*.82*tint);
      float L=dot(s,vec3(.3,.59,.11));s=mix(vec3(L),s,sat);s=pow(s,vec3(1./2.2));vec2 e=u-.5;s*=1.-vg*smoothstep(.25,.95,length(e)*1.35);
      s+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*gr*(1.3-L);if(gl>.0)s+=.035*gl*sin(u.y*900.);gl_FragColor=vec4(s,1.);}`, { a: v(null), b: v(null), o: v(null), m: v(null), t: v(0), gr: v(0), gl: v(0), vg: v(0), sat: v(1), ex: v(1), hi: v(1), tint: v(this.tint), px: v(new THREE.Vector2()) });
  }
  resize(w, h) {
    for (const t of [this.main, this.vm, this.aoT, this.b1, this.b2]) t?.dispose(); const H = { type: THREE.HalfFloatType, samples: this.high ? 4 : 0 }; this.w = w; this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, H); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.vm = new THREE.WebGLRenderTarget(w, h, H); const a = [Math.ceil(w / 2), Math.ceil(h / 2)], b = [Math.ceil(w / 4), Math.ceil(h / 4)]; this.aoT = new THREE.WebGLRenderTarget(...a); this.b1 = new THREE.WebGLRenderTarget(...b, { type: THREE.HalfFloatType }); this.b2 = this.b1.clone();
  }
  run(m, target) { this.mesh.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, vm, vmCam, time) {
    const r = this.r, O = this.out.uniforms; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); r.setRenderTarget(this.vm); const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(); r.setClearColor(0, 0); r.clear(); if (vm) r.render(vm, vmCam); r.setClearColor(old, oa);
    if (this.high) {
      const A = this.ao.uniforms, th = Math.tan((camera.fov * Math.PI) / 360); A.d.value = this.main.depthTexture; A.px.value.set(1 / this.w, 1 / this.h); A.nf.value.set(camera.near, camera.far); A.tan_.value.set(th * camera.aspect, th); this.run(this.ao, this.aoT);
      const px = [1 / this.b1.width, 1 / this.b1.height]; this.down.uniforms.a.value = this.main.texture; this.down.uniforms.px.value.set(px[0] / 2, px[1] / 2); this.run(this.down, this.b1); for (let i = 0; i < 3; i++) { this.blur.uniforms.a.value = this.b1.texture; this.blur.uniforms.px.value.set(px[0] * (1 + i), 0); this.run(this.blur, this.b2); this.blur.uniforms.a.value = this.b2.texture; this.blur.uniforms.px.value.set(0, px[1] * (1 + i)); this.run(this.blur, this.b1); }
    }
    O.a.value = this.main.texture; O.b.value = this.b1.texture; O.o.value = this.aoT.texture; O.m.value = vm ? this.vm.texture : this.none; O.t.value = time % 100; O.gr.value = this.grain; O.gl.value = this.glitch; O.vg.value = this.vig; O.sat.value = this.sat; O.ex.value = this.exposure; O.hi.value = this.high ? 1 : 0; O.px.value.set(1 / this.aoT.width / 2, 1 / this.aoT.height / 2); this.run(this.out, null);
  }
}
