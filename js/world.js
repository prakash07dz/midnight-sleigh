// Sky, ground, snowfall, light and the four weather zones.
import * as THREE from 'three';
import { BEND_GLSL, rimColor, smooth, lerp } from './gfx.js';

export const ZONES = [
  { key: 'village', name: 'Candlewick Village', note: 'Chimneys are lit and waiting', top: 0x050d30, mid: 0x1d3a86, hor: 0xa3647e, sky: 0x7f9cf0, gnd: 0x4a4684, sun: 0xc9d8ff, sunI: 1.75, aA: 0x59e0c0, aB: 0x5a7dff, aI: .12, snow: .55, wind: 1.5, fog: .0062 },
  { key: 'forest', name: 'Whispering Pines', note: 'Mind the tall trees', top: 0x020a18, mid: 0x072c40, hor: 0x1b5a66, sky: 0x62b8c8, gnd: 0x24465e, sun: 0xb4f0e4, sunI: 1.45, aA: 0x3dffa0, aB: 0x4fb8ff, aI: 1, snow: .4, wind: .8, fog: .0070 },
  { key: 'lake', name: 'Frostmere Lake', note: 'Ice spires ahead', top: 0x040c2c, mid: 0x123a7c, hor: 0x5088b8, sky: 0x82b0ff, gnd: 0x335890, sun: 0xd6e8ff, sunI: 1.9, aA: 0x6fd8ff, aB: 0xb48cff, aI: .5, snow: .3, wind: 2.4, fog: .0058 },
  { key: 'storm', name: 'Blizzard Pass', note: 'Storm clouds drop your guard', top: 0x0c1228, mid: 0x28345c, hor: 0x5b6b92, sky: 0x8ea4d8, gnd: 0x3c486c, sun: 0xc8d6ff, sunI: 1.1, aA: 0x8fb0ff, aB: 0x8fb0ff, aI: 0, snow: 1, wind: 11, fog: .0105 },
  { key: 'boss', name: 'Old Grumblefrost', note: 'Throw presents at him', top: 0x0c0418, mid: 0x3a1038, hor: 0x86322f, sky: 0x9a86dc, gnd: 0x40285c, sun: 0xffc0ac, sunI: 1.35, aA: 0xff5a6a, aB: 0xffa04a, aI: .4, snow: .8, wind: 6, fog: .0072 }];

const HGLSL = `
float hills(vec2 p){
  float a = smoothstep(26., 95., abs(p.x));
  float h = a*(7.+6.*sin(p.x*.05+p.y*.021)+4.5*sin(p.y*.047-p.x*.03));
  return h + .32*sin(p.x*.21+p.y*.13)*sin(p.y*.17-p.x*.11);
}`;
export const hills = (x, z) => smooth(26, 95, Math.abs(x)) * (7 + 6 * Math.sin(x * .05 + z * .021) + 4.5 * Math.sin(z * .047 - x * .03)) + .32 * Math.sin(x * .21 + z * .13) * Math.sin(z * .17 - x * .11);
export const pathX = z => Math.sin(z * .021) * 3.2;
const NOISE = `
float hash(vec2 p){ p=mod(p,289.); p=fract(p*vec2(.12334,.45621)+.1); p+=dot(p,p.yx+45.32); return fract((p.x+p.y)*p.x*13.7); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3+9.)*.15+vn(p*8.7)*.08; }`;

export class World {
  constructor(scene, mobile) {
    this.scene = scene; this.t = 0;
    const C = h => new THREE.Color(h), z = ZONES[0];
    this.cur = { top: C(z.top), mid: C(z.mid), hor: C(z.hor), sky: C(z.sky), gnd: C(z.gnd), sun: C(z.sun), aA: C(z.aA), aB: C(z.aB), sunI: z.sunI, aI: z.aI, snow: z.snow, wind: z.wind, fog: z.fog };
    this.target = z; this._c = C(0);
    scene.fog = new THREE.FogExp2(z.hor, z.fog);
    this.hemi = new THREE.HemisphereLight(z.sky, z.gnd, 1.5); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(z.sun, z.sunI);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(s.camera, { left: -42, right: 42, top: 62, bottom: -40, near: 1, far: 190 }); s.bias = -.0006; s.normalBias = .06; s.radius = 3;
    scene.add(this.sun, this.sun.target);

    this.skyU = { top: { value: this.cur.top }, mid: { value: this.cur.mid }, hor: { value: this.cur.hor }, aA: { value: this.cur.aA }, aB: { value: this.cur.aB }, aI: { value: z.aI }, t: { value: 0 }, flash: { value: 0 }, storm: { value: 0 }, scroll: { value: 0 }, md: { value: new THREE.Vector3(-.34, .235, -.9).normalize() }, ms: { value: 1 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,aA,aB; uniform float aI,t,flash,storm,scroll,ms; uniform vec3 md; ${NOISE}
      void main(){
        vec3 n=normalize(d); float y=n.y+.1; float az=atan(n.x,-n.z);
        vec3 c=mix(hor,mid,smoothstep(0.,.24,y)); c=mix(c,top,smoothstep(.16,.62,y));
        float clear=1.-storm;
        // stars
        vec2 sp=vec2(az*34.,n.y*42.); vec2 id=floor(sp), f=fract(sp)-.5; float r=hash(id);
        vec2 o=(vec2(hash(id+7.),hash(id+13.))-.5)*.7; float sd=length((f-o)*vec2(cos(asin(clamp(n.y,-1.,1.))),1.));
        float st=step(.72,r)*smoothstep(.075*(r*1.2),0.,sd)*(.6+.4*sin(t*(1.+r*3.)+r*60.));
        c+=vec3(1.,.95,.88)*st*1.7*smoothstep(.12,.4,y)*clear;
        // moon
        float mdot=dot(n,md); float ang=acos(clamp(mdot,-1.,1.));
        vec2 mp=vec2(n.x-md.x,n.y-md.y)*26./ms; ang/=ms; float disc=smoothstep(.083,.080,ang);
        float cr=.86+.2*vn(mp*2.2+4.)-.14*smoothstep(.55,.7,vn(mp*3.5));
        c+=vec3(1.,.9,.74)*(exp(-ang*8.)*.26+exp(-ang*30.)*.3)*(.35+.65*clear);
        c=mix(c,vec3(1.,.93,.78)*cr,disc*(.12+.88*clear));
        // aurora curtains
        if(aI>.01 && y>.05){ float acc=0.; vec3 ac=vec3(0.);
          for(int i=0;i<3;i++){ float k=float(i); float x=az*(1.7+k*.6)+k*4.;
            float base=.2+k*.09+.09*sin(x*1.6+t*.11+k)+.05*sin(x*4.3-t*.17);
            float h=y-base; float ray=.45+.55*vn(vec2(x*13.+sin(t*.2+k)*2.,t*.35+k*9.)); ray*=.5+.7*vn(vec2(x*2.2-t*.08,k*3.));
            float g=smoothstep(-.025,.012,h)*exp(-max(h,0.)*(6.5+k*1.5))*ray;
            ac+=mix(aA,aB,clamp(h*4.2+k*.16,0.,1.))*g; }
          c+=ac*aI*1.05*smoothstep(.05,.2,y); }
        // storm ceiling
        c=mix(c,mix(mid,hor,.35)*(.2+.6*fbm(vec2(az*3.+t*.05,y*7.-t*.02))),storm*.65*smoothstep(.02,.5,y));
        c+=flash*vec3(.6,.7,1.)*(.4+fbm(vec2(az*4.,y*5.)));
        // two mountain ranges with moonlit snow
        for(int i=0;i<2;i++){ float k=float(i); float x=az*(3.2+k*1.9)+k*7.+scroll*(.4+k*.5);
          float rg=abs(fract(x*.8)-.5)*.5+abs(fract(x*1.73+.3)-.5)*.3+vn(vec2(x*9.,k))*.075; float h=.018+rg*(.30-k*.11);
          float e=smoothstep(.003,-.003,y-h); float up=clamp(y/h,0.,1.);
          float face=.5+.5*sin(x*17.+vn(vec2(x*20.,y*70.))*3.);
          vec3 mc=mix(hor,mix(mid,top,.35),(.38+k*.22)*up); mc=mix(mc,mix(hor,vec3(1.),.45),smoothstep(.42,.75,up+.3*(face-.5))*(.5-k*.12)*(.45+.55*face));
          c=mix(c,mc,e); }
        c=mix(hor,c,smoothstep(-.005,.055,y));
        gl_FragColor=vec4(c,1.);
      }` }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);

    // ground
    this.gU = { ice: { value: new THREE.Vector2(1e6, 1e6) }, gt: { value: 0 }, horC: { value: this.cur.hor }, midC: { value: this.cur.mid }, warm: { value: 1 } };
    const gm = this.groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .82 });
    gm.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.gU);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; ${HGLSL}`)
        .replace('#include <beginnormal_vertex>', `vec2 gp=(modelMatrix*vec4(position,1.)).xz; float h0=hills(gp);
          vec3 objectNormal=normalize(vec3(h0-hills(gp+vec2(.6,0.)),.6,h0-hills(gp+vec2(0.,.6))));`)
        .replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y+=h0; wp=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wp; uniform vec2 ice; uniform float gt,warm; uniform vec3 horC,midC; float vIce; ${NOISE}`)
        .replace('#include <color_fragment>', `
          float bank=vn(wp.xz*.06)*9.+vn(wp.xz*.3)*2.;
          vIce=smoothstep(ice.x+12.,ice.x-2.,wp.z+bank)*smoothstep(ice.y-12.,ice.y+2.,wp.z-bank)*smoothstep(35.,31.,abs(wp.x)+bank*.7);
          float dr=fbm(wp.xz*vec2(.22,.09)); vec3 snowC=mix(vec3(.80,.87,.98),vec3(1.),dr*1.15);
          float pc=sin(wp.z*.021)*3.2; float pw=1.-smoothstep(1.4,2.7,abs(wp.x-pc)+vn(wp.xz*.8)*.8);
          float rut=smoothstep(.22,.05,abs(abs(wp.x-pc)-.75)); snowC*=1.-pw*(.17+.12*rut)*(1.-vIce);
          vec2 q=wp.xz*.16+vn(wp.xz*.3)*1.2; float ck=min(abs(vn(q)-.5),abs(vn(q*1.9+7.)-.5)); float crack=smoothstep(.022,.0,ck);
          vec3 iceC=mix(vec3(.05,.17,.29),vec3(.14,.36,.5),fbm(wp.xz*.1)); iceC=mix(iceC,vec3(.62,.85,.96),crack*.6); iceC=mix(iceC,vec3(.85,.93,1.),smoothstep(.58,.78,fbm(wp.xz*.13+20.))*.8);
          diffuseColor.rgb=mix(snowC,iceC,vIce);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.24,vIce);')
        .replace('#include <emissivemap_fragment>', `
          vec3 vd=normalize(vViewPosition); float fr=pow(1.-clamp(dot(normal,vd),0.,1.),4.);
          totalEmissiveRadiance+=mix(vec3(0.),mix(midC,horC,.55)*fr*.8,vIce);
          vec2 sg=wp.xz*7.; float sh=hash(floor(sg)); float sp2=step(.985,sh)*smoothstep(.35,.05,length(fract(sg)-.5));
          float tw=pow(.5+.5*sin(sh*900.+dot(cameraPosition,vec3(.9,.7,.35))*1.4),6.);
          totalEmissiveRadiance+=vec3(.9,.95,1.)*sp2*tw*2.2*smoothstep(60.,12.,vViewPosition.z)*(1.-vIce);`);
    };
    const g = new THREE.PlaneGeometry(440, 330, 110, 110).rotateX(-Math.PI / 2);
    this.ground = new THREE.Mesh(g, gm); this.ground.receiveShadow = true; this.ground.frustumCulled = false; scene.add(this.ground);

    // snowfall: positions wrap around the camera inside the vertex shader
    const N = mobile ? 1700 : 4200, p = new Float32Array(N * 3), r = new Float32Array(N * 2);
    for (let i = 0; i < N * 3; i++) p[i] = Math.random();
    for (let i = 0; i < N * 2; i++) r[i] = Math.random();
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('rnd', new THREE.BufferAttribute(r, 2));
    this.snowU = { off: { value: new THREE.Vector3() }, t: { value: 0 }, px: { value: 600 }, amt: { value: .5 }, rush: { value: 0 } };
    this.snow = new THREE.Points(sg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.snowU,
      vertexShader: `attribute vec2 rnd; uniform vec3 off; uniform float t,px,amt,rush; varying float al;
        void main(){ vec3 B=vec3(76.,46.,84.); vec3 w=position*B+off*(.8+rnd.x*.45); w.x+=sin(t*.9+rnd.y*30.)*.9; w.z+=cos(t*.7+rnd.x*30.)*.6;
          w=mod(w-cameraPosition+vec3(38.,23.,76.),B)-vec3(38.,23.,76.);
          vec4 mv=viewMatrix*vec4(w+cameraPosition,1.); float d=-mv.z; float s=mix(.055,.17,rnd.x*rnd.x);
          gl_Position=projectionMatrix*mv; gl_PointSize=clamp(s*px/max(d,.5),1.,px*.028);
          al=step(rnd.y,amt)*smoothstep(80.,45.,d)*smoothstep(1.,7.,d)*mix(.95,.55,rnd.x); if(rnd.y>amt) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'varying float al; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,1.02,1.08),al*smoothstep(.5,.12,d)); }' }));
    this.snow.frustumCulled = false; this.snow.renderOrder = 8; scene.add(this.snow);
  }
  setZone(i, instant) { this.target = ZONES[i]; if (instant) this.blend(1); }
  blend(k) {
    const c = this.cur, z = this.target;
    for (const n of ['top', 'mid', 'hor', 'sky', 'gnd', 'sun', 'aA', 'aB']) c[n].lerp(this._c.set(z[n]), k);
    for (const n of ['sunI', 'aI', 'snow', 'wind', 'fog']) c[n] = lerp(c[n], z[n], k);
    this.skyU.storm.value = lerp(this.skyU.storm.value, z.key === 'storm' ? 1 : 0, k);
  }
  update(dt, cam, px, pz, rush) {
    this.t += dt; this.blend(1 - Math.exp(-dt * .9));
    const c = this.cur, u = this.skyU, f = u.flash.value;
    u.t.value = this.gU.gt.value = this.snowU.t.value = this.t; u.aI.value = c.aI; u.scroll.value = px * .002;
    u.flash.value = f > .01 ? f * Math.exp(-dt * 7) : 0;
    if (this.target.key === 'storm' && Math.random() < dt * .14) u.flash.value = .9;
    this.scene.fog.color.copy(c.hor); this.scene.fog.density = c.fog;
    this.hemi.color.copy(c.sky); this.hemi.groundColor.copy(c.gnd); this.hemi.intensity = .92 + u.flash.value * 1.5;
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI; rimColor.value.copy(c.sky).multiplyScalar(.75);
    this.sky.position.copy(cam.position);
    // snap the shadow frustum so edges do not shimmer
    const sz = Math.round((pz - 30) * 4) / 4; this.sun.target.position.set(0, 0, sz); this.sun.position.set(-46, 72, sz - 34);
    this.ground.position.set(0, 0, Math.round((pz - 120) / 3) * 3);
    const o = this.snowU.off.value; o.x += c.wind * dt; o.y -= (3.2 + c.snow * 4) * dt; o.z += c.wind * .25 * dt;
    this.snowU.amt.value = c.snow; this.snowU.rush.value = rush;
  }
}

// CPU-driven sparks and snow puffs in a single draw call each.
export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.i = 0;
    this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
    this.v = new Float32Array(max * 3); this.l = new Float32Array(max); this.L = new Float32Array(max); this.S = new Float32Array(max); this.g = new Float32Array(max); this.d = new Float32Array(max);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 1));
    this.u = { px: { value: 600 } };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u,
      vertexShader: `attribute vec4 col; attribute float sz; varying vec4 c; uniform float px; ${BEND_GLSL} void main(){ c=col; vec3 mv=bendView((viewMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*vec4(mv,1.); gl_PointSize=min(sz*px/max(-mv.z,.6),px*.2); }`,
      fragmentShader: additive
        ? 'varying vec4 c; void main(){ vec2 q=abs(gl_PointCoord-.5); float d=length(q); float s=exp(-d*d*42.)+max(0.,.045/(q.x*14.+.12)-.09)*max(0.,.5-q.y)*1.2+max(0.,.045/(q.y*14.+.12)-.09)*max(0.,.5-q.x)*1.2; gl_FragColor=vec4(c.rgb*s,c.a*smoothstep(.5,.35,d)); }'
        : 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.1,d)); }' }));
    pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
  }
  emit(x, y, z, vx, vy, vz, life, size, r, g, b, grav = 0, drag = 0) {
    const i = this.i; this.i = (i + 1) % this.max; const k = i * 3;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    this.l[i] = this.L[i] = life; this.S[i] = size; this.g[i] = grav; this.d[i] = drag; this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b;
  }
  burst(n, x, y, z, sp, size, cols, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, e = Math.acos(2 * Math.random() - 1), s = sp * (.35 + Math.random() * .8), c = cols[i % cols.length];
      this.emit(x, y, z, Math.sin(e) * Math.cos(a) * s, Math.cos(e) * s + (o.up || 0), Math.sin(e) * Math.sin(a) * s + (o.vz || 0), (o.life || .8) * (.6 + Math.random() * .7), size * (.6 + Math.random() * .8), c[0], c[1], c[2], o.g ?? 12, o.d ?? 1.4);
    }
  }
  update(dt, px) {
    this.u.px.value = px; const { p, v, l, L, S, s, c, g, d } = this;
    for (let i = 0; i < this.max; i++) {
      if (l[i] <= 0) { s[i] = 0; c[i * 4 + 3] = 0; continue; }
      l[i] -= dt; const k = i * 3, q = Math.exp(-d[i] * dt), t = Math.max(0, l[i] / L[i]);
      v[k] *= q; v[k + 1] = v[k + 1] * q - g[i] * dt; v[k + 2] *= q;
      p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; s[i] = S[i] * (.35 + .65 * t); c[i * 4 + 3] = Math.min(1, t * 1.8);
    }
    for (const a of ['position', 'col', 'sz']) this.geo.attributes[a].needsUpdate = true;
  }
}

// Silky light trail behind each runner.
export class Ribbon {
  constructor(scene, color, n = 20) {
    this.n = n; this.pts = null; this.w = .11;
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6); const a = new Float32Array(n * 2), ix = [];
    for (let i = 0; i < n; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (n - 1); if (i < n - 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    this.u = { col: { value: new THREE.Color(color) }, k: { value: .5 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 col; uniform float k; void main(){ gl_FragColor=vec4(col*1.2,v*v*k); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
  }
  update(x, y, z) {
    if (!this.pts) this.pts = Array.from({ length: this.n }, (_, i) => [x, y, z + i * .3]);
    const P = this.pts, last = P.pop(); last[0] = x; last[1] = y; last[2] = z; P.unshift(last);
    for (let i = 0; i < this.n; i++) { const q = P[i], w = this.w * (1 - i / this.n), k = i * 6; this.p[k] = q[0] - w; this.p[k + 3] = q[0] + w; this.p[k + 1] = this.p[k + 4] = q[1]; this.p[k + 2] = this.p[k + 5] = q[2]; }
    this.geo.attributes.position.needsUpdate = true;
  }
}
