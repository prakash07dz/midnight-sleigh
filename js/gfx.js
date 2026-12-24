// Shared rendering helpers: the curved-world bend, the storybook material, geometry builder, instance pools.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BEND = 0.0005;
// Pushes far geometry down so the village rolls over the horizon like a snow globe.
export const BEND_GLSL = `
vec3 bendView(vec3 mv){
  if(projectionMatrix[2][3] < -0.5){
    float d = max(0., -mv.z - 20.);
    mv += (viewMatrix * vec4(0., -d*d*${BEND.toFixed(6)}, 0., 0.)).xyz;
  }
  return mv;
}`;
const SC = THREE.ShaderChunk;
SC.project_vertex = SC.project_vertex.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  `if(projectionMatrix[2][3] < -0.5){
     float bd = max(0., -mvPosition.z - 20.);
     mvPosition.xyz += (viewMatrix * vec4(0., -bd*bd*${BEND.toFixed(6)}, 0., 0.)).xyz;
   }
   gl_Position = projectionMatrix * mvPosition;`);

export const rimColor = { value: new THREE.Color(0x9cc4ff) };
export const twinkle = { value: 0 };

// Vertex-coloured PBR with per-vertex glow (windows, bulbs) and a moonlit rim.
export function paint(opts = {}) {
  const { rim = 0.5, fade = false, ...rest } = opts;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, ...rest });
  m.customProgramCacheKey = () => `paint${rim}${fade}`;
  m.onBeforeCompile = s => {
    s.uniforms.uRim = rimColor;
    s.uniforms.uTw = twinkle;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow; vSeed = floor(position.x*3.)+floor(position.y*3.)*7.;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying float vSeed; uniform vec3 uRim; uniform float uTw;')
      .replace('#include <clipping_planes_fragment>', fade ? `#include <clipping_planes_fragment>
        { float nf = smoothstep(4., 12.5, vViewPosition.z); vec2 pc = floor(gl_FragCoord.xy); // dissolve props that pass right in front of the camera
          if(nf < .995 && nf < fract(52.9829189*fract(dot(pc, vec2(.06711056,.00583715))))) discard; }` : '#include <clipping_planes_fragment>')
      .replace('#include <emissivemap_fragment>', `
        float gl = vGlow > 3.5 ? vGlow*(.62+.38*sin(uTw*3.+vSeed*2.1)) : vGlow;
        totalEmissiveRadiance += vColor.rgb * gl;
        float rimF = pow(1. - clamp(dot(normal, normalize(vViewPosition)),0.,1.), 3.2);
        totalEmissiveRadiance += uRim * rimF * ${rim.toFixed(2)} * (.25+vColor.rgb*.75);`);
  };
  return m;
}

const _c = new THREE.Color();
export class Build {
  constructor() { this.parts = []; }
  // o: p position, r rotation, s scale, g glow, grad: [topColour] vertical blend
  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(o.p || [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))),
      typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...(o.s || [1, 1, 1])));
    if (o.flat) g.computeVertexNormals();
    let top = null, y0 = 0, y1 = 1;
    if (o.top !== undefined) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; top = new THREE.Color(o.top); }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), gl = new Float32Array(n).fill(o.g || 0);
    const base = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      _c.copy(base);
      if (top) _c.lerp(top, (g.attributes.position.getY(i) - y0) / (y1 - y0));
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    }
    g.applyMatrix4(m);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
    this.parts.push(g);
    return this;
  }
  geo() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
}

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
// Fixed-capacity instanced mesh with slot reuse; keeps every prop type to one draw call.
export class Pool {
  constructor(scene, geo, mat, cap, { cast = true, receive = false, order = 0 } = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = cast; this.mesh.receiveShadow = receive; this.mesh.renderOrder = order;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.free = [];
    for (let i = cap - 1; i >= 0; i--) { this.free.push(i); this.mesh.setMatrixAt(i, ZERO); }
    this.used = new Set(); this.mesh.count = 0;
    scene.add(this.mesh);
  }
  alloc() { if (!this.free.length) return -1; const k = this.free.indexOf(Math.min(...this.free)), i = this.free.splice(k, 1)[0]; this.used.add(i); this.mesh.count = Math.max(this.mesh.count, i + 1); return i; }
  set(i, m) { if (i < 0) return; this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true; }
  release(i) { if (i < 0 || !this.used.delete(i)) return; this.set(i, ZERO); this.free.push(i); while (this.mesh.count && !this.used.has(this.mesh.count - 1)) this.mesh.count--; }
}

export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
