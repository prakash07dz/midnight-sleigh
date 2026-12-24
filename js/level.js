// Spawns the endless village and owns everything the sleigh can touch.
import * as THREE from 'three';
import { Pool, paint, rand, pick, clamp, lerp } from './gfx.js';
import { hills, pathX, ZONES } from './world.js';
import { buildProps } from './models.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
const mat = (x, y, z, s = 1, rx = 0, ry = 0, rz = 0, sy = s) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(s, sy, s));
export const ZONE_LEN = 700, AHEAD = 235, DROP_Y = 7.7, G = 26;
const GOLD = [[1.6, 1.05, .3], [1.5, .8, .2], [1.6, 1.4, .9]], ICE = [[.95, .98, 1.05], [.8, .9, 1.05]], PARTY = [[1.6, .3, .25], [.3, 1.3, .5], [1.6, 1.1, .3], [.35, .7, 1.7]];

export class Level {
  constructor(scene, fxA, fxS, ev) {
    this.scene = scene; this.spark = fxA; this.puff = fxS; this.ev = ev;
    const g = buildProps(), solid = paint({ fade: true }), shiny = paint({ roughness: .35, metalness: .15, rim: 1 }), ice = paint({ roughness: .18, rim: 1.6, fade: true }), dark = paint({ roughness: 1, rim: .8, fade: true });
    const add = (geo, m, n, o) => new Pool(scene, geo, m, n, o), glowMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
    this.k = {
      houses: g.houses.map(h => add(h.geo, solid, 16, { receive: true })), church: add(g.church, solid, 10, { receive: true }),
      pines: g.pines.map(p => add(p, solid, 90)), tree: add(g.tree, solid, 8), snowman: add(g.snowman, solid, 14), presents: g.presents.map(p => add(p, shiny, 12)),
      balloon: add(g.balloon, solid, 26), spire: add(g.spire, ice, 28), cloud: add(g.cloud, dark, 30, { cast: false }), lamp: add(g.lamp, solid, 26, { cast: false }),
      gate: add(g.gate, shiny, 3), engine: add(g.engine, solid, 2), wagons: g.wagons.map(w => add(w, solid, 5)), rail: add(g.rail, solid, 90, { cast: false }),
      star: add(g.star, shiny, 110, { cast: false }), ball: add(g.ball, solid, 44), power: Object.fromEntries(Object.entries(g.power).map(([k, v]) => [k, add(v, shiny, 3)]))
    };
    this.chim = g.houses.map(h => h.chim);
    const fade = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); c.set(v, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
    this.k.beam = add(fade(new THREE.CylinderGeometry(1.15, .62, 10, 20, 8, true).translate(0, 5, 0), (x, y) => { const t = (1 - y / 10) ** 2 * .5; return [t * .95, t * .55, t * .16]; }), glowMat(), 40, { cast: false, order: 5 });
    this.k.halo = add(fade(new THREE.TorusGeometry(1.35, .07, 8, 40).rotateX(Math.PI / 2), () => [1.25, .78, .2]), glowMat(), 40, { cast: false, order: 5 });
    this.k.pool = add(fade(new THREE.RingGeometry(.001, 1, 28, 6).rotateX(-Math.PI / 2), (x, y, z) => { const t = Math.max(0, 1 - Math.hypot(x, z)) ** 1.6 * .62; return [t * 1.25, t * .62, t * .2]; }), glowMat(), 80, { cast: false, order: 1 });
    this.k.warn = add(fade(new THREE.TorusGeometry(1.5, .075, 6, 36), () => [.95, .03, .05]), Object.assign(glowMat(), { blending: THREE.NormalBlending, opacity: .85 }), 44, { cast: false, order: 10 });
    this.k.aim = add(fade(new THREE.SphereGeometry(.13, 8, 6), () => [1.3, .9, .4]), glowMat(), 7, { cast: false, order: 6 });
    this.aim = Array.from({ length: 7 }, () => this.k.aim.alloc());
    this.reticle = new THREE.Group();
    const rm = this.retMat = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, depthWrite: false, fog: false });
    this.reticle.add(new THREE.Mesh(new THREE.TorusGeometry(1.05, .085, 8, 40).rotateX(Math.PI / 2), rm));
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.13, .13, .55), rm); t.position.set(Math.sin(i * Math.PI / 2) * 1.35, 0, Math.cos(i * Math.PI / 2) * 1.35); t.rotation.y = i * Math.PI / 2; this.reticle.add(t); }
    this.reticle.visible = false; scene.add(this.reticle);
    this.boss = { m: new THREE.Mesh(g.boss, paint({ rim: 1.1 })), on: false }; this.boss.m.castShadow = true; this.boss.m.visible = false; this.boss.m.frustumCulled = false; scene.add(this.boss.m);
    this.ents = []; this.reset(0, true);
  }
  reset(z, menu) {
    for (const e of this.ents) this.kill(e);
    this.ents = []; this.track = null; this.lastTrain = 0; this.menu = menu; this.z0 = z; this.next = z - (menu ? -30 : 0) - (menu ? 0 : 20); this.lap = 0; this.seg = { zone: 0, start: 0, end: ZONE_LEN }; this.segs = [this.seg];
    this.rowN = 0; this.lastPow = 0; this.boss.on = false; this.boss.m.visible = false; this.starLane = 0; this.t = this.t || 0;
  }
  // The title scene keeps flying; playing simply starts putting things in the way.
  begin(z) { this.menu = false; this.track = null; this.lastTrain = 0; this.z0 = z; this.seg = { zone: 0, start: 0, end: ZONE_LEN }; this.segs = [this.seg]; this.rowN = 0; this.lastPow = 0; }
  kill(e) { e.dead = true; for (const [p, i] of e.slots) p.release(i); e.slots.length = 0; }
  ent(type, x, y, z, o = {}) { const e = { type, x, y, z, slots: [], ...o }; this.ents.push(e); return e; }
  place(e, pool, m) { const i = pool.alloc(); if (i < 0) { e.dead = true; return -1; } // never leave an invisible hazard behind
    pool.set(i, m); e.slots.push([pool, i]); return i; }

  house(x, z, kind, want) {
    const y = hills(x, z) - .1, ry = -Math.sign(x) * rand(.05, .38), e = this.ent('house', x, y, z, { want });
    this.place(e, this.k.houses[kind], mat(x, y, z, 1, 0, ry));
    this.place(e, this.k.pool, mat(x - Math.sign(x) * .8, .42, z + 5, 7.5));
    const [cx, cy, cz] = this.chim[kind], c = Math.cos(ry), s = Math.sin(ry);
    e.cx = x + cx * c + cz * s; e.cz = z - cx * s + cz * c; e.cy = y + cy;
    if (want) { e.beam = this.place(e, this.k.beam, mat(e.cx, e.cy, e.cz)); e.halo = this.place(e, this.k.halo, mat(e.cx, e.cy + .5, e.cz)); }
  }
  pine(x, z, size, solid) {
    const s = rand(.85, 1.15), y = hills(x, z) - .3, h = [6.5, 9.5, 15.5][size] * s, e = this.ent('pine', x, y, z);
    this.place(e, this.k.pines[size], mat(x, y, z, s, 0, rand(6.28)));
    if (solid) e.hit = { shape: 'cone', r: h * .235, y0: y + h * .13, y1: y + h * 1.02 };
  }
  lamps(z) { for (const s of [-1, 1]) if (Math.random() < .75) { const x = pathX(z) + s * 4.2, y = hills(x, z), e = this.ent('lamp', x, y, z); this.place(e, this.k.lamp, mat(x, y, z)); this.place(e, this.k.pool, mat(x, .42, z, 3.6)); } }
  obstacle(kind, x, z) {
    const y = hills(x, z);
    if (kind === 'pine') return this.pine(x, z, 2, true);
    if (kind === 'church') { const e = this.ent('church', x, y, z); this.place(e, this.k.church, mat(x, y - .1, z, 1, 0, -Math.sign(x) * .12)); this.place(e, this.k.pool, mat(x, .42, z + 5, 8)); e.hit = { shape: 'tower', r: 1.7, y1: 16.4, yT: 10.6 }; e.z += 1.2; }
    if (kind === 'spire') { const s = rand(.9, 1.15), e = this.ent('spire', x, y, z); this.place(e, this.k.spire, mat(x, y - .3, z, s, 0, rand(6.28))); e.hit = { shape: 'cone', r: 2.5 * s, y0: 0, y1: 16.6 * s }; }
    if (kind === 'balloon') { const e = this.ent('balloon', x, rand(11, 16), z, { x0: x, sway: rand(1.5, 4), ph: rand(6.28) }); e.slot = this.place(e, this.k.balloon, mat(x, e.y, z)); e.hit = { shape: 'ball', r: 2.9, dy: 1.2 }; }
    if (kind === 'cloud') { const e = this.ent('cloud', x, rand(9.5, 17), z, { x0: x, sway: rand(.5, 3), ph: rand(6.28) }); e.slot = this.place(e, this.k.cloud, mat(x, e.y, z)); e.hit = { shape: 'wide', r: 3.1, h: 1.7 }; }
  }
  star(x, y, z) { const e = this.ent('star', x, y, z); e.slot = this.place(e, this.k.star, mat(x, y, z)); }
  blocked(x, y, z, pad = 2.2) { return this.ents.some(e => e.hit && Math.abs(e.z - z) < 7 && Math.abs(e.x - x) < (e.hit.r || 2) + pad + (e.sway || 0)); }

  row() {
    const z = this.next, d = this.z0 - z;
    let sg = this.seg;
    if (d > sg.end && !this.menu) {
      const zn = (sg.zone + 1) % 5; if (zn === 0) this.lap++;
      sg = this.seg = { zone: zn, start: sg.end, end: zn === 4 ? 1e9 : sg.end + ZONE_LEN }; this.segs.push(sg);
      { const e = this.ent('gate', 0, 0, z + 13); this.place(e, this.k.gate, mat(0, -.5, z + 13)); }
    }
    const zone = ZONES[sg.zone].key, hard = clamp(d / 5200, 0, 1), n = this.rowN++, k = this.k, boss = zone === 'boss', intro = d < 190;
    // scenery on the flanks
    const trees = zone === 'forest' ? 8 : zone === 'lake' ? 4 : 5;
    for (let i = 0; i < trees; i++) { const s = i % 2 ? 1 : -1, x = s * (zone === 'lake' ? rand(37, 80) : 20 + Math.random() ** 1.5 * 58); this.pine(x, z + rand(-12, 12), pick(zone === 'forest' ? [1, 2, 2, 1] : [0, 1, 1, 2])); }
    if (zone !== 'lake' && !boss) this.lamps(z + 11);
    this.next -= boss ? 24 : lerp(27, 23, hard);
    if (!boss && zone !== 'lake' && !this.menu && !this.track && d > 330 && d - this.lastTrain > 800 && sg.end - d > 440) this.startTrain(z);
    if (this.track && z < this.track.end) this.track = null;
    const rails = !!this.track;
    if (boss) { if (n % 2) this.starArc(z, 4); return; }

    // homes: always somewhere worth aiming for
    const kinds = zone === 'village' ? [0, 1, 2, 3] : zone === 'storm' ? [4, 0, 3] : [4], dens = { village: .92, forest: .5, lake: .55, storm: .6 }[zone];
    const sideFirst = n % 2 ? 1 : -1; let homes = 0;
    for (const s of [sideFirst, -sideFirst]) if (Math.random() < (homes ? dens * .8 : dens) || (intro && s === sideFirst)) {
      const near = intro ? 7.5 : Math.random() < .4 ? rand(6.6, 8) : rand(8.5, 13);
      if (Math.abs(s * near - pathX(z)) < 5) continue;
      this.house(s * near, z + rand(-3, 3), pick(kinds), !this.menu && (homes === 0 || Math.random() < .45)); homes++;
    }
    if (zone === 'village' && n % 4 === 1 ) { const s = pick([-1, 1]), x = s * rand(16.5, 19), zz = z - 12, e = this.ent('tree', x, 0, zz); this.place(e, k.tree, mat(x, hills(x, zz) - .2, zz, 1, 0, rand(6))); this.place(e, k.pool, mat(x, .45, zz, 5)); }
    if (zone === 'village' && Math.random() < .5) this.house(pick([-1, 1]) * rand(21, 25), z - 9, pick([0, 1, 2, 3]), false);
    if (this.menu) return;

    // hazards sit between house rows so the delivery line stays readable
    if (!intro) {
      const zz = z - 12.5, dodge = rails ? .55 : 1, p = dodge * lerp(.36, .92, hard) * (this.lastHaz ? .8 : 1.15);
      this.lastHaz = false;
      if (Math.random() < p) {
        this.lastHaz = true; const x = rand(-11.5, 11.5);
        const kind = rails ? (zone === 'storm' ? 'cloud' : 'balloon') : { village: pick(['church', 'balloon', 'balloon']), forest: pick(['pine', 'pine', 'pine', 'balloon']), lake: pick(['spire', 'spire', 'balloon']), storm: pick(['cloud', 'cloud', 'cloud', 'pine']) }[zone];
        this.obstacle(kind, x, zz);
        if (Math.random() < .1 + hard * .7) { const x2 = x > 0 ? x - rand(10, 14) : x + rand(10, 14); if (Math.abs(x2) < 15) this.obstacle(kind === 'church' ? 'balloon' : kind, x2, zz + rand(-3, 3)); }
      }
      if (!rails && d > 420 && Math.random() < lerp(.2, .7, hard)) { const s = pick([-1, 1]), x = pathX(z) + s * rand(2, 3.4), y = hills(x, z), e = this.ent('snowman', x, y, z - 4, { wind: 0, thrown: false, ph: rand(6) }); e.slot = this.place(e, k.snowman, mat(x, y, z - 4, 1.35)); }
      if (d - this.lastPow > (this.hurt ? 230 : 320) && Math.random() < .6) this.power(z - 6, d);
    }
    if (n % 3 !== 0 || intro) this.starArc(z, intro ? 5 : 6);
  }
  // A toy train the sleigh slowly overtakes; every open wagon is a moving delivery.
  startTrain(z) {
    this.track = { end: z - 420 }; this.lastTrain = this.z0 - z;
    for (let i = 0; i < 71; i++) { const zz = z + 6 - i * 6, x = pathX(zz), e = this.ent('rail', x, 0, zz); this.place(e, this.k.rail, mat(x, .12, zz, 1, 0, this.bend(zz))); }
    const t = { loaded: 0, n: 4, whistled: false, stop: z - 408 };
    for (let i = 0; i < 5; i++) { const e = this.ent('car', 0, .2, z - 40 + i * 4.9, { t, i, want: i > 0, v: 0 }); e.pool = i ? this.k.wagons[i % 2] : this.k.engine; e.slot = this.place(e, e.pool, mat(0, -99, 0)); if (i) { e.beam = this.place(e, this.k.beam, mat(0, -99, 0)); e.halo = this.place(e, this.k.halo, mat(0, -99, 0)); } }
  }
  bend(z) { return Math.atan(3.2 * .021 * Math.cos(z * .021)); }
  unlight(t) { for (const s of [this.k.beam, this.k.halo]) { const id = s === this.k.beam ? t.beam : t.halo, i = t.slots.findIndex(q => q[0] === s && q[1] === id); if (i >= 0) { s.release(id); t.slots.splice(i, 1); } } }
  power(z, d) { this.lastPow = d; const x = rand(-9, 9), y = rand(11, 15); if (this.blocked(x, y, z, 3)) return; const kind = pick(this.hurt ? ['heart', 'heart', 'shield', 'magnet', 'double'] : ['shield', 'magnet', 'double']), e = this.ent('power', x, y, z, { kind }); e.slot = this.place(e, this.k.power[kind], mat(x, y, z)); }
  starArc(z, n) {
    const x0 = this.starLane, x1 = clamp(x0 + rand(-9, 9), -11, 11), y0 = rand(11, 14), y1 = rand(10.5, 16), hump = rand(-1.5, 2.5); this.starLane = x1;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), x = lerp(x0, x1, t * t * (3 - 2 * t)), y = lerp(y0, y1, t) + Math.sin(t * Math.PI) * hump, zz = z - t * 21; if (!this.blocked(x, y, zz)) this.star(x, y, zz); }
  }

  // ---- presents ------------------------------------------------------------------------------
  fall(h) { return (-4 + Math.sqrt(16 + 2 * G * Math.max(.05, h))) / G; }
  // Where a present released right now would land, snapped to a chimney or snowman within reach.
  solve(p) {
    const y0 = p.y - .3, z0 = p.z - 1, vz = -7; // presents fall almost straight down, so the ring sits in clear view under the runners
    if (this.boss.on && this.boss.hp > 0) return { boss: true, x: this.boss.x, y: 9, z: this.boss.z, t: .55 };
    let t = this.fall(y0 - DROP_Y), x = p.x, z = z0 + vz * t, best = null, bs = 1;
    for (const e of this.ents) {
      if (e.type === 'house' && e.want && !e.done) { const a = Math.abs(e.cx - x) / (3.7 * (p.snap || 1)), b = Math.abs(e.cz - z) / 8.5, s = Math.hypot(a, b); if (s < bs) { bs = s; best = { e, x: e.cx, y: e.cy + .3, z: e.cz, perfect: Math.abs(e.cx - x) < 1.6 && Math.abs(e.cz - z) < 4 }; } }
      if (e.type === 'car' && e.want && !e.done) { const s = Math.hypot((e.x - x) / (3.4 * (p.snap || 1)), (e.z - z) / 5); if (s < bs) { bs = s; best = { e, x: e.x, y: 1.9, z: e.z, perfect: Math.abs(e.x - x) < 1.3, follow: true }; } }
      if (e.type === 'snowman' && !e.done) { const ty = this.fall(y0 - 3), zz = z0 + vz * ty, s = Math.hypot((e.x - x) / 3.2, (e.z - zz) / 8) + .15; if (s < bs) { bs = s; best = { e, x: e.x, y: e.y + 3, z: e.z }; } }
    }
    if (best) { best.t = this.fall(y0 - best.y); return best; }
    return { x, y: DROP_Y, z, t };
  }
  drop(p) {
    const s = this.solve(p), y0 = p.y - .3, z0 = p.z - 1, i = Math.random() * 4 | 0, e = this.ent('present', p.x, y0, z0, { tgt: s.e, perfect: s.perfect, boss: s.boss, age: 0, T: s.t, sx: p.x, sy: y0, sz: z0, tx: s.x, ty: s.y, tz: s.z, vy: -4, rx: rand(6), ry: rand(6) });
    e.follow = s.follow; e.vx = (s.x - p.x) / s.t; e.vz = (s.z - z0) / s.t; if (s.e) s.e.done = true;
    e.slot = this.place(e, this.k.presents[i], mat(e.x, e.y, e.z)); e.pool = this.k.presents[i];
  }
  land(e) {
    const { spark, puff } = this, t = e.tgt;
    if (e.boss) { this.hitBoss(e); this.kill(e); return; }
    if (t && t.type === 'house') {
      this.unlight(t); t.given = true;
      spark.burst(e.perfect ? 34 : 22, t.cx, t.cy + .5, t.cz, 6.5, .75, e.perfect ? GOLD : PARTY, { up: 7, life: 1, g: 11 });
      this.ev('deliver', { x: t.cx, y: t.cy + 2, z: t.cz, perfect: e.perfect }); this.kill(e);
    } else if (t && t.type === 'car') {
      this.unlight(t); t.given = true; t.t.loaded++; spark.burst(26, t.x, 3, t.z, 6, .75, GOLD, { up: 7, life: 1, g: 11, vz: -t.v });
      this.ev('train', { x: t.x, y: 5, z: t.z, perfect: e.perfect, full: t.t.loaded === t.t.n }); this.kill(e);
    } else if (t && t.type === 'snowman') { this.pop(t); this.ev('bonk', { x: t.x, y: t.y + 4, z: t.z }); this.kill(e); }
    else if (e.y <= hills(e.x, e.z) + .3) { puff.burst(14, e.x, e.y + .3, e.z, 4, .7, ICE, { up: 3, life: .6 }); this.ev('miss', { x: e.x, y: e.y + 1.5, z: e.z }); this.kill(e); }
  }
  pop(t) { this.puff.burst(34, t.x, t.y + 2.4, t.z, 7, 1, ICE, { up: 5, life: .9 }); this.spark.burst(10, t.x, t.y + 3, t.z, 6, .6, GOLD, { up: 4 }); this.kill(t); }

  // ---- the boss ------------------------------------------------------------------------------
  startBoss(p) { const b = this.boss; b.max = b.hp = 30 + Math.min(this.lap, 6) * 6; b.on = true; b.m.visible = true; b.x = 0; b.z = p.z - 90; b.rise = 0; b.t = 0; b.cd = 2.6; b.flash = 0; b.pat = 0; b.off = 90; this.ev('boss', b); }
  hitBoss(e) {
    const b = this.boss; if (!b.on || b.hp <= 0) return; b.hp--; b.flash = 1;
    this.puff.burst(20, e.x, e.y, e.z + 2.5, 8, 1.3, ICE, { up: 3, life: .7, vz: -20 }); this.spark.burst(14, e.x, e.y, e.z + 3, 8, .8, GOLD, { up: 3, vz: -20 }); this.ev('bosshit', b);
    if (b.hp <= 0) this.endBoss(true);
  }
  endBoss(win) {
    const b = this.boss; b.hp = 0; b.dying = win ? 1.6 : 2.4; b.win = win;
    if (win) { for (let i = 0; i < 5; i++) { this.puff.burst(40, b.x + rand(-3, 3), 3 + i * 3, b.z, 14, 2.4, ICE, { up: 6, life: 1.5, vz: -26 }); this.spark.burst(40, b.x, 4 + i * 2.6, b.z, 17, 1.2, PARTY, { up: 9, life: 1.7, vz: -26 }); } for (let i = 0; i < 22; i++) this.star(rand(-10, 10), rand(10, 16), b.z - 14 - i * 3); }
    this.seg.end = this.z0 - this.next; this.ev('bossend', win);
  }
  updateBoss(dt, p) {
    const b = this.boss; if (!b.on) return; b.t += dt; b.flash = Math.max(0, b.flash - dt * 4);
    b.off = lerp(b.off, 37, 1 - Math.exp(-dt * 1.6)); b.z = p.z - b.off; b.x = Math.sin(b.t * .75) * 6.5; b.rise = Math.min(1, b.rise + dt * .7);
    let y = lerp(-16, -.6, b.rise * b.rise * (3 - 2 * b.rise)) + Math.abs(Math.sin(b.t * 3)) * .8, s = 3.7, sq = 1 + Math.sin(b.t * 6) * .025 - b.flash * .13;
    if (b.dying) { b.dying -= dt; if (b.win) s *= Math.max(.001, (b.dying / 1.6) ** 3 * .0 + (b.dying > 1.45 ? 1 : 0)); else y -= (2.4 - b.dying) * 9; if (b.dying <= 0) { b.on = false; b.dying = 0; b.m.visible = false; return; } }
    b.m.position.set(b.x, y, b.z); b.m.scale.set(s * (2 - sq), s * sq, s * (2 - sq)); b.m.rotation.set(-.05 + b.flash * .25, Math.sin(b.t * .75 + 1) * .2, Math.sin(b.t * 1.5) * .05);
    if (Math.random() < dt * 26) this.puff.emit(b.x + rand(-4, 4), .6, b.z + 2, rand(-5, 5), rand(3, 8), -18, .8, 1.6, .92, .96, 1.05, 12, 1);
    if (b.hp <= 0) return;
    if ((b.cd -= dt) <= 0) {
      const rage = 1 - b.hp / b.max; b.pat++; const sx = b.x + 5 * (b.pat % 2 ? 1 : -1), T = 1.35 - rage * .2 - Math.min(.2, this.lap * .06);
      if (b.pat % 5 === 0) { // a wall of snow with one gap to slip through
        const gap = Math.floor(rand(1, 6)); for (let i = 0; i < 7; i++) if (i !== gap) for (const dy of [-2.6, 2.2]) this.throwBall(b.x + (i - 3) * 1.6, 9 + dy, b.z + 2, p, T + .75, -15 + i * 5 - p.x, 13.4 + dy - p.y, 0, 1.35);
        b.cd = 2.6; this.ev('wall'); return;
      }
      if (b.pat % 3 === 0) for (let i = -2; i <= 2; i++) this.throwBall(sx, 11, b.z + 2, p, T + .15, i * 5.2 - p.x * .35, 13 - p.y, 0, 1.25);
      else { this.throwBall(sx, 11, b.z + 2, p, T, 0, 0, 0, 1.5); if (rage > .45) this.throwBall(-sx, 11, b.z + 2, p, T + .3, p.vx * .4, 0, 0, 1.5); }
      b.cd = lerp(1.75, 1.05, rage); this.ev('throw');
    }
    if (b.t > 42) this.endBoss(false);
  }
  throwBall(x, y, z, p, T, ox, oy, grav, size) {
    const tx = clamp(p.x + ox, -16, 16), ty = p.y + .8 + oy, tz = p.z - p.speed * T, e = this.ent('ball', x, y, z, { vx: (tx - x) / T, vy: (ty - y) / T + .5 * grav * T, vz: (tz - z) / T, grav, T, age: 0, size, tx, ty });
    e.slot = this.place(e, this.k.ball, mat(x, y, z, size)); e.warn = this.place(e, this.k.warn, mat(0, -99, 0));
  }

  // ---- frame ---------------------------------------------------------------------------------
  update(dt, p) {
    this.t += dt; const t = this.t, { spark, puff, k } = this; this.hurt = p.hearts < (p.max || 3);
    while (this.next > p.z - AHEAD) this.row();
    if (!this.menu) {
      const d = this.z0 - p.z, s = this.segs[0];
      if (s && !s.seen && d >= s.start) { s.seen = true; this.ev('zone', s.zone); if (s.zone === 4) this.startBoss(p); }
      if (this.segs.length > 1 && d >= this.segs[1].start) this.segs.shift();
      const lk = this.segs.find(q => q.zone === 2); this.ice = lk ? [this.z0 - lk.start, this.z0 - lk.end] : this.ice; if (this.ice && this.ice[1] > p.z + 40) this.ice = null;
    }
    this.updateBoss(dt, p);
    const playing = p.live, mag = p.magnet > 0 || p.rush > 0 ? 9.5 + (p.pull || 0) : 2.3 + (p.pull || 0), py = p.y + .8;
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.z > p.z + 16) { this.kill(e); continue; }
      const dz = e.z - p.z, dx = e.x - p.x;
      switch (e.type) {
        case 'gate': if (playing && !e.passed && dz > -1) { e.passed = true; for (let i = 0; i < 46; i++) { const a = i / 45 * Math.PI; spark.emit(Math.cos(a) * 21, Math.sin(a) * 25, e.z, rand(-3, 3) - Math.cos(a) * 9, rand(-3, 3) - Math.sin(a) * 7, -p.speed * .9, rand(.7, 1.3), rand(.6, 1.2), ...PARTY[i % 4], 5, .8); } this.ev('gate'); } break;
        case 'car': {
          const near = p.z - e.z < 165; const lead = e.z - (e.i * 4.9), go = near && lead > e.t.stop ? p.speed * (p.rush > 0 ? .3 : .52) : 0; e.v = lerp(e.v, go, 1 - Math.exp(-dt * 1.5)); e.z -= e.v * dt;
          e.x = pathX(e.z); e.y = .25 + Math.abs(Math.sin(t * 9 + e.i)) * .04; const ry = this.bend(e.z); e.pool.set(e.slot, mat(e.x, e.y, e.z, 1.12, 0, ry, Math.sin(t * 7 + e.i) * .012));
          if (e.want && !e.given) { k.beam.set(e.beam, mat(e.x, 2, e.z)); k.halo.set(e.halo, mat(e.x, 2.9, e.z, 1.15 + Math.sin(t * 5 + e.i) * .1)); }
          if (!e.i) { if (Math.random() < dt * 16) puff.emit(e.x, 4.2, e.z - 1.6, rand(-.5, .5), rand(2.5, 4), -e.v * .4, 1.6, 1.9, .82, .84, .95, -1, .8); if (playing && !e.t.whistled && -dz < 85) { e.t.whistled = true; this.ev('whistle'); } }
          break;
        }
        case 'house': if (e.given && Math.random() < dt * 9) spark.emit(e.cx + rand(-.4, .4), e.cy + .4, e.cz, rand(-.8, .8), rand(2, 4.5), 0, 1.1, .5, ...GOLD[Math.random() * 3 | 0], 1.5, .5); if (e.want && !e.done) { const s = 1 + Math.sin(t * 4 + e.x) * .09; k.halo.set(e.halo, mat(e.cx, e.cy + .45, e.cz, s)); } break;
        case 'star': {
          if (playing) { const dy = e.y - py, D = Math.hypot(dx, dy, Math.max(0, Math.abs(dz + 1.5) - 2.5)); if (D < mag) { const q = 1 - Math.exp(-dt * 13); e.x -= dx * q; e.y -= dy * q; if (dz < -2) e.z += -dz * q * .6; if (D < 1.7) { spark.burst(5, e.x, e.y, e.z, 4, .45, GOLD, { life: .4, g: 2, vz: -p.speed * .7 }); this.kill(e); this.ev('star'); break; } } }
          k.star.set(e.slot, mat(e.x, e.y + Math.sin(t * 2.4 + e.z * .3) * .18, e.z, 1, 0, t * 2.6 + e.z * .12)); break;
        }
        case 'power': { const Y = e.y + Math.sin(t * 2) * .3; k.power[e.kind].set(e.slot, mat(e.x, Y, e.z, 1.45, 0, t * 1.8)); if (Math.random() < dt * 14) spark.emit(e.x + rand(-1, 1), Y + rand(-1, 1), e.z, 0, 1.5, 0, .7, .5, 1.5, 1.2, .6); if (playing && Math.hypot(dx, Y - py, Math.max(0, Math.abs(dz + 1.5) - 3)) < 2.7) { spark.burst(26, e.x, Y, e.z, 8, .7, GOLD, { vz: -p.speed * .6 }); this.kill(e); this.ev('power', e.kind); } break; }
        case 'balloon': case 'cloud': e.x = e.x0 + Math.sin(t * .7 + e.ph) * e.sway; k[e.type].set(e.slot, mat(e.x, e.y + Math.sin(t + e.ph) * .4, e.z, 1, 0, e.type === 'balloon' ? t * .2 : 0, Math.sin(t * .8 + e.ph) * .05)); break;
        case 'snowman': {
          const R = 34 + p.speed * .95; if (playing && !e.thrown && -dz < R && -dz > 18 && !e.done) { e.wind += dt * 2.6; if (e.wind >= 1) { e.thrown = true; this.throwBall(e.x + 1.8, e.y + 4.4, e.z + .8, p, 1.3, p.vx * .35, 0, 9, .85); this.ev('throw'); } } else if (e.thrown) e.wind = Math.max(0, e.wind - dt * 6);
          const w = e.wind; k.snowman.set(e.slot, mat(e.x, e.y, e.z, 1.35, -w * .3, Math.atan2(-dx, -dz) * .6, Math.sin(t * 3 + e.ph) * .05 + w * .15, 1.35 * (1 + Math.sin(t * 3 + e.ph) * .02 - w * .1))); break;
        }
        case 'ball': {
          e.age += dt; e.vy -= e.grav * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
          k.ball.set(e.slot, mat(e.x, e.y, e.z, e.size, e.age * 9, e.age * 5)); if (Math.random() < dt * 60) puff.emit(e.x + rand(-.3, .3), e.y + rand(-.3, .3), e.z, 0, .4, -p.speed * .4, .5, .8 * e.size, .75, .9, 1.1, 1);
          const left = Math.max(0, 1 - e.age / e.T); k.warn.set(e.warn, left > 0 ? mat(e.tx, e.ty, p.z - 2.5, .55 + left * 1.5) : mat(0, -99, 0));
          if (playing && Math.abs(dz + .3) < 2.1 && Math.hypot(e.x - p.x, e.y - py) < 1.15 + e.size * .75) { puff.burst(26, e.x, e.y, e.z, 8, 1, ICE, { up: 2, vz: -p.speed * .6 }); this.kill(e); this.ev('hurt', 'ball'); }
          else if (e.y < hills(e.x, e.z)) { puff.burst(10, e.x, e.y + .4, e.z, 4, .8, ICE, { up: 3 }); this.kill(e); } break;
        }
        case 'present': {
          e.age += dt; const u = e.age / e.T;
          if (e.boss) { const b = this.boss; if (!b.on || b.hp <= 0) { this.kill(e); break; } e.x = lerp(e.sx, b.x, u); e.y = lerp(e.sy, 9, u) + Math.sin(u * Math.PI) * 3; e.z = lerp(p.z - 2, b.z + 4, u); }
          else if (e.follow) { const c = e.tgt; e.x = lerp(e.sx, c.x, u); e.z = lerp(e.sz, c.z, u); e.y = lerp(e.sy, e.ty, u * u); }
          else { e.x += e.vx * dt; e.z += e.vz * dt; e.vy -= G * dt; e.y += e.vy * dt; }
          if (e.tgt && u >= 1 || e.boss && u >= 1) { this.land(e); break; } if (!e.tgt && !e.boss && e.y <= hills(e.x, e.z) + .3) { this.land(e); break; }
          e.pool.set(e.slot, mat(e.x, e.y, e.z, 1.05, e.rx + e.age * 5, e.ry + e.age * 3)); if (Math.random() < dt * 70) spark.emit(e.x, e.y + .3, e.z, rand(-1, 1), rand(0, 1), e.vz * .3, .5, .4, 1.5, 1, .4, 1); break;
        }
      }
      if (!e.dead && e.hit && playing && dz > -6 && dz < 5) this.collide(e, p, dz);
    }
    if (this.ents.length > 40) this.ents = this.ents.filter(e => { if (e.dead) this.kill(e); return !e.dead; });
  }
  collide(e, p, dz) {
    const h = e.hit, y = p.y + .7; let r = -1, d = Math.hypot(e.x - p.x, Math.max(0, Math.abs(dz) - 1.4));
    const near = gap => { e.gap = Math.min(e.gap ?? 9, gap); if (dz > 2 && !e.scored) { e.scored = true; if (e.gap > 0 && e.gap < 1.5) this.ev('near', { x: (e.x + p.x) / 2, y: p.y + 3, z: p.z - 5 }); } };
    if (h.shape === 'cone') { if (y < h.y1) r = h.r * (1 - (y - h.y0) / (h.y1 - h.y0)); }
    else if (h.shape === 'tower') { if (y < h.y1) r = y < h.yT ? h.r : h.r * (1 - (y - h.yT) / (h.y1 - h.yT)); }
    else if (h.shape === 'ball') { d = Math.hypot(d, y - e.y - h.dy); r = h.r - .2; }
    else if (h.shape === 'wide') { d = Math.hypot(d / h.r, (y - e.y) / h.h); near((d - 1.12) * 2.4); if (d < 1.12) this.ev('hurt', e.type); return; }
    if (r > 0 || e.gap !== undefined) near(r > 0 ? d - r - .75 : 9);
    if (r > 0 && d < r + .75) this.ev('hurt', e.type);
  }
  aimUpdate(p, on) {
    this.reticle.visible = on; if (!on) { for (const i of this.aim) this.k.aim.set(i, mat(0, -99, 0)); return null; }
    const s = this.solve(p), R = this.reticle, lock = !!(s.e || s.boss);
    const kx = lock ? .45 : 1; R.position.set(lerp(R.position.x, s.x, kx), lerp(R.position.y, s.y + .55, kx), lerp(R.position.z, s.z + (s.boss ? 5 : 0), lock ? .7 : 1));
    this.retMat.color.setHex(s.perfect ? 0x4dff94 : lock ? 0xa8ffc4 : 0xffc65c); this.retMat.color.multiplyScalar(lock ? 1.15 : .95);
    R.rotation.set(s.boss ? Math.PI / 2 : 0, this.t * (lock ? 3 : .8), 0); R.scale.setScalar(lerp(R.scale.x, s.boss ? 2 : s.perfect ? 1.25 : lock ? 1.5 : 1, .3));
    this.aim.forEach((i, n) => { const u = (n + 1.2) / 8.5; this.k.aim.set(i, s.boss ? mat(0, -99, 0) : mat(lerp(p.x, s.x, u), p.y - .3 - 4 * u * s.t - .5 * G * (u * s.t) ** 2, lerp(p.z - 1, s.z, u), 1)); });
    return s;
  }
}
