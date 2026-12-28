// Turns any person's skin and clothes into one lumpy, wet mass of flesh, growing over them in patches.
import * as THREE from 'three';
const NOISE = `
float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return fn(p)*.55+fn(p*2.1+3.)*.28+fn(p*4.3+7.)*.17;}
`;
// grow is a shared {value}: 0 leaves the person alone, 1 covers them. keep is how much old clothing still shows.
export function fleshy(src, grow, { keep = 0, seed = 0, lump = 0.03, scale = 1 } = {}) {
  const m = src.clone(); m.onBeforeCompile = (s) => {
    s.uniforms.uGrow = grow; s.uniforms.uSeed = { value: seed * 3.7 }; s.uniforms.uKeep = { value: keep }; s.uniforms.uLump = { value: lump }; s.uniforms.uScale = { value: scale };
    s.vertexShader = 'uniform float uGrow,uSeed,uLump,uScale;varying vec3 vF;\n' + NOISE + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vF=position*uScale+uSeed;float fl=fb(vF*7.)-.42;transformed+=objectNormal*uGrow*uLump*(fl*2.2+.25);`);
    s.fragmentShader = 'uniform float uGrow,uKeep;varying vec3 vF;float fW,fH;\n' + NOISE + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
      float fe=fb(vF*5.+11.);fW=smoothstep(0.,.10,uGrow*(1.25-uKeep*.62)-fe);
      float fr=fb(vF*9.),fv=1.-abs(fn(vF*15.+fr*3.)*2.-1.),fs=fb(vF*34.);
      vec3 fc=mix(vec3(.50,.30,.235),vec3(.27,.075,.055),smoothstep(.42,.66,fr));fc=mix(fc,vec3(.60,.43,.33),smoothstep(.56,.72,fb(vF*4.+5.))*.6);
      fc=mix(fc,vec3(.13,.03,.05),smoothstep(.86,.99,fv)*.65);fc*=.72+.5*fs;
      float rim=fW*(1.-fW)*4.;diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.45,uGrow),fc,fW);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.012,.01),clamp(rim,0.,1.)*.85);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.30+.35*fb(vF*18.),fW);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      fH=(fb(vF*26.)*.010+fb(vF*70.)*.0035+abs(fn(vF*15.+fb(vF*9.)*3.)*2.-1.)*-.004)*fW;
      {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 g=sign(dt)*(dFdx(fH)*r1+dFdy(fH)*r2);normal=normalize(abs(dt)*normal-g*1.6);}`);
  }; m.customProgramCacheKey = () => 'flesh' + (src.customProgramCacheKey?.toString().length || 0); return m;
}
