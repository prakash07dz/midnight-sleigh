// Every model in the game, sculpted in code. Units are metres; props face +z (towards the player).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Build, paint } from './gfx.js';

const SNOW = 0xf4f8ff, WOOD = 0x6b4027, GOLD = 0xf0b13c, WARM = 0xffb454, RED = 0xc4202c;
const BULBS = [0xff4538, 0xffc53d, 0x3fd47a, 0x4aa8ff];
const ball = (r, w = 18, h = 14) => new THREE.SphereGeometry(r, w, h);
// thin pieces stay plain boxes; only chunky forms pay for rounded corners
const box = (w, h, d, r = 0.12) => Math.min(w, h, d) < .2 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 2 ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cone = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n);
const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (pts, r, seg = 24, n = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n);

function gable(w, h, d) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}
function windowAt(b, x, y, z, w = 0.9, h = 1.1, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c], r = [0, ry, 0];
  b.add(box(w + .3, h + .3, .16, .05), 0xf5e9d6, { p: at(0, 0, 0), r });
  b.add(box(w, h, .1, .02), WARM, { p: at(0, 0, .08), r, g: 2.1 });
  b.add(box(.08, h, .08, .02), 0x6b4027, { p: at(0, 0, .13), r }).add(box(w, .08, .08, .02), 0x6b4027, { p: at(0, 0, .13), r });
  b.add(box(w + .44, .17, .34, .08), SNOW, { p: at(0, -h / 2 - .1, .1), r });
}
function roof(b, w, h, d, y, col) {
  const a = Math.atan2(h, w / 2), len = Math.hypot(w / 2, h) + .55;
  for (const s of [-1, 1]) {
    const cx = s * w / 4 + s * .14, cy = y + h / 2 - .1, r = [0, 0, -s * a];
    b.add(box(len, .22, d + .9, .08), col, { p: [cx, cy, 0], r });
    b.add(box(len + .04, .42, d + 1.02, .2), SNOW, { p: [cx + s * Math.sin(a) * .24, cy + Math.cos(a) * .24, 0], r });
  }
  b.add(new THREE.CapsuleGeometry(.3, d + .5, 5, 10), SNOW, { p: [0, y + h + .22, 0], r: [Math.PI / 2, 0, 0] });
  // icicles and bulbs along the front eaves
  for (let i = 0; i < 12; i++) {
    const t = (i + .5) / 12, x = (t - .5) * (w + .5), yy = y + h * (1 - Math.abs(t - .5) * 2) - .28, z = d / 2 + .48;
    b.add(ball(.13, 8, 6), BULBS[i % 4], { p: [x, yy, z], g: 3.8 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add(cone(.07, .3 + (i * 37 % 5) * .08, 5), 0xcfe6ff, { p: [s * (w / 2 + .3), y - .32, -d / 2 + i * d / 5], r: [Math.PI, 0, 0], g: .12 });
}
function chimney(b, x, z, y0, top) {
  const h = top - y0;
  b.add(box(1.25, h, 1.25, .06), 0x9c4a38, { p: [x, y0 + h / 2, z] });
  for (let i = 0; i < 4; i++) b.add(box(.5, .16, .06, .02), 0xb9604a, { p: [x + (i % 2 ? .25 : -.25), top - .5 - i * .3, z + .63] });
  b.add(box(1.6, .28, 1.6, .08), 0x7d392b, { p: [x, top, z] });
  b.add(new THREE.TorusGeometry(.72, .17, 8, 16), SNOW, { p: [x, top + .16, z], r: [Math.PI / 2, 0, 0], s: [1, 1, .8] });
  b.add(cyl(.5, .5, .06), 0xff8a35, { p: [x, top + .16, z], g: 1.1 });
}
function wreath(b, x, y, z) {
  b.add(new THREE.TorusGeometry(.3, .11, 8, 16), 0x2c6b3c, { p: [x, y, z] });
  b.add(ball(.1, 8, 6), 0xe02b35, { p: [x, y - .3, z + .08], g: .4 });
}
function door(b, x, z, col) {
  b.add(box(1.4, 2.2, .16, .05), 0xf5e9d6, { p: [x, 1.05, z] }).add(box(1.1, 1.95, .16, .05), col, { p: [x, .98, z + .06] });
  b.add(ball(.07, 8, 6), GOLD, { p: [x + .38, .95, z + .18] });
  b.add(box(1.9, .3, 1, .12), SNOW, { p: [x, 2.35, z + .3] }).add(box(1.7, .16, 1, .06), 0x8a5a38, { p: [x, .08, z + .5] });
  wreath(b, x, 1.45, z + .18);
}

function house(wall, roofC, doorC, w = 6.6, d = 6, bh = 3.4, rh = 2.7) {
  const b = new Build(), top = 7.3, cx = w * .24;
  b.add(box(w, bh, d, .1), wall, { p: [0, bh / 2, 0], top: new THREE.Color(wall).lerp(new THREE.Color(0xffffff), .12).getHex() });
  b.add(gable(w, rh, d), wall, { p: [0, bh, 0], flat: true });
  for (const s of [-1, 1]) b.add(box(.24, bh, .24, .05), 0x5b3522, { p: [s * w / 2, bh / 2, d / 2] });
  b.add(box(w + .1, .22, .16, .04), 0x5b3522, { p: [0, bh, d / 2] });
  roof(b, w, rh, d, bh, roofC);
  door(b, 0, d / 2 + .02, doorC);
  windowAt(b, -w * .32, 1.6, d / 2 + .02); windowAt(b, w * .32, 1.6, d / 2 + .02);
  windowAt(b, 0, bh + rh * .36, d / 2 + .02, .8, .8);
  for (const s of [-1, 1]) for (const z of [-1.4, 1.4]) windowAt(b, s * (w / 2 + .02), 1.7, z, .9, 1.1, s * Math.PI / 2);
  chimney(b, cx, -.8, bh, top);
  b.add(ball(1), SNOW, { p: [-w / 2 - .2, 0, d / 2 - .4], s: [1.2, .45, 1] }).add(ball(1), SNOW, { p: [w / 2 + .1, 0, d / 2], s: [1, .4, 1.2] });
  return { geo: b.geo(), chim: [cx, top, -.8] };
}
function cabin() {
  const b = new Build(), w = 6, d = 5.4, bh = 2.8, rh = 3, top = 7;
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    b.add(cyl(.23, .23, w + .7, 8), i % 2 ? 0x7d4c2c : 0x8c5833, { p: [0, .22 + i * .4, s * d / 2], r: [0, 0, Math.PI / 2] });
    b.add(cyl(.23, .23, d + .7, 8), i % 2 ? 0x8c5833 : 0x7d4c2c, { p: [s * w / 2, .3 + i * .4, 0], r: [Math.PI / 2, 0, 0] });
  }
  b.add(box(w, bh, d), 0x5e3820, { p: [0, bh / 2, 0] }).add(gable(w, rh, d), 0x7d4c2c, { p: [0, bh, 0], flat: true });
  roof(b, w, rh, d, bh, 0x4a2c1c);
  door(b, -1.1, d / 2 + .25, 0x2f5b46); windowAt(b, 1.4, 1.5, d / 2 + .26, 1.3, 1.1); windowAt(b, 0, bh + 1, d / 2 + .02, .8, .8);
  b.add(box(1.2, top - .2, 1.3), 0x7c8292, { p: [1.5, (top - .2) / 2, -.6] });
  chimney(b, 1.5, -.6, bh, top);
  return { geo: b.geo(), chim: [1.5, top, -.6] };
}
function church() {
  const b = new Build(), wall = 0xcbb9a6;
  b.add(box(6, 5, 8), wall, { p: [0, 2.5, -4] }).add(gable(6, 3, 8), wall, { p: [0, 5, -4], flat: true });
  { const n = new Build(); roof(n, 6, 3, 8, 5, 0x4c5a78); const g = n.geo().translate(0, 0, -4); b.parts.push(g); }
  b.add(box(3.2, 10.5, 3.2), wall, { p: [0, 5.25, 1.2], top: 0xe6d8c6 });
  for (const y of [3.4, 10.4]) b.add(box(3.7, .4, 3.7, .15), SNOW, { p: [0, y, 1.2] });
  b.add(cone(2.35, 5.6, 4), 0x4c5a78, { p: [0, 13.3, 1.2], r: [0, Math.PI / 4, 0], flat: true });
  b.add(cone(1.45, 3.4, 4), SNOW, { p: [0, 14.52, 1.2], r: [0, Math.PI / 4, 0], flat: true });
  b.add(ball(.26), GOLD, { p: [0, 16.2, 1.2], g: 2.6 });
  b.add(cyl(1, 1, .16, 24), 0xfff0cf, { p: [0, 8.3, 2.84], r: [Math.PI / 2, 0, 0], g: 1.25 });
  b.add(new THREE.TorusGeometry(1.02, .12, 8, 28), GOLD, { p: [0, 8.3, 2.9] });
  b.add(box(.1, .75, .06, .02), 0x3a2418, { p: [0, 8.6, 2.96] }).add(box(.1, .55, .06, .02), 0x3a2418, { p: [.04, 8.52, 2.98], r: [0, 0, -.12] });
  b.add(box(1.5, 2.5, .2), 0x7a2e28, { p: [0, 1.25, 2.82] }); wreath(b, 0, 1.9, 2.98);
  windowAt(b, 0, 5.5, 2.84, .8, 1.5);
  return b.geo();
}
function pine(h, lit) {
  const b = new Build(), n = 5, cs = [0x0f4a3c, 0x145a47, 0x1a6a52, 0x217a5e, 0x2a8a6a];
  b.add(cyl(h * .025, h * .035, h * .2, 7), WOOD, { p: [0, h * .09, 0] });
  for (let i = 0; i < n; i++) {
    const t = i / n, r = h * .235 * (1 - t * .8), y = h * (.13 + t * .74), ch = h * .3 * (1 - t * .3);
    b.add(cone(r, ch, 11), cs[i], { p: [0, y + ch / 2, 0], r: [0, i * .7, 0] });
    b.add(cone(r * .74, ch * .72, 11), 0xc9dcf2, { p: [0, y + ch * .665, 0], r: [0, i * .7, 0], top: SNOW });
    if (lit) for (let k = 0; k < 9 - i; k++) {
      const a = k / (9 - i) * 6.283 + i * .5;
      b.add(ball(h * .014, 8, 6), BULBS[(k + i) % 4], { p: [Math.cos(a) * r * .97, y + .1, Math.sin(a) * r * .97], g: 4 });
    }
  }
  if (lit) b.add(starGeo(h * .055), 0xffd45a, { p: [0, h * 1.03, 0], g: 2.6 });
  return b.geo();
}
function starGeo(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * .5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(s, { depth: r * .22, bevelEnabled: true, bevelSize: r * .13, bevelThickness: r * .13, bevelSegments: 2 }).translate(0, 0, -r * .11);
}
function snowman(b = new Build(), boss = false) {
  b.add(ball(1.05, 24, 18), 0xdce8f8, { p: [0, .85, 0], s: [1, .9, 1], top: SNOW }).add(ball(.78, 24, 18), 0xe4eefb, { p: [0, 2.15, 0], top: SNOW }).add(ball(.56, 24, 18), 0xeaf2fc, { p: [0, 3.15, 0], top: 0xffffff });
  for (const s of [-1, 1]) {
    b.add(ball(boss ? .1 : .075, 10, 8), boss ? 0x59d2ff : 0x15171f, { p: [s * .2, 3.27, .49], g: boss ? 4 : 0 });
    b.add(box(.27, .06, .07, .03), 0x2b1a12, { p: [s * .21, 3.44, .5], r: [0, 0, s * (boss ? .55 : .38)] });
    b.add(tube([[s * .6, 2.3, .1], [s * 1.1, 2.65, .25], [s * 1.55, 3.05, .4]], .055, 8, 6), 0x4a2c1a);
    b.add(tube([[s * 1.35, 2.88, .33], [s * 1.6, 2.8, .5]], .035, 4, 5), 0x4a2c1a);
    b.add(ball(.17, 10, 8), RED, { p: [s * 1.56, 3.06, .4] });
  }
  b.add(cone(.1, .62, 10), 0xff7a22, { p: [0, 3.13, .82], r: [Math.PI / 2, 0, 0], g: .15 });
  for (let i = 0; i < 5; i++) b.add(ball(.042, 8, 6), 0x15171f, { p: [(i - 2) * .1, 2.9 + (i - 2) ** 2 * (boss ? -.014 : .014) + (boss ? .05 : 0), .53] });
  for (let i = 0; i < 3; i++) b.add(ball(.08, 8, 6), 0x15171f, { p: [0, 1.78 + i * .32, .74 + (i === 1 ? .04 : 0)] });
  b.add(new THREE.TorusGeometry(.5, .15, 10, 20), RED, { p: [0, 2.74, 0], r: [Math.PI / 2, 0, 0] });
  b.add(box(.27, .95, .13, .06), RED, { p: [.34, 2.32, .66], r: [-.18, 0, .12] }).add(box(.28, .12, .15, .03), 0xffe9cf, { p: [.37, 2, .72], r: [-.18, 0, .12] });
  if (boss) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; b.add(cone(.13, .75 + (i % 2) * .4, 5), 0x9fe2ff, { p: [Math.cos(a) * .42, 3.85, Math.sin(a) * .42], r: [Math.sin(a) * .3, 0, -Math.cos(a) * .3], g: .55, flat: true }); }
  else b.add(cyl(.66, .66, .08, 20), 0x1d2233, { p: [0, 3.55, -.04], r: [-.08, 0, .06] }).add(cyl(.42, .38, .62, 20), 0x232941, { p: [.02, 3.87, -.06], r: [-.08, 0, .06] }).add(cyl(.41, .41, .13, 20), RED, { p: [.01, 3.66, -.05], r: [-.08, 0, .06] });
  return b.geo();
}
function present(c, rib) {
  return new Build().add(box(1, .85, 1, .07), c, { g: .12 }).add(box(.22, .89, 1.04, .03), rib, { g: .25 }).add(box(1.04, .89, .22, .03), rib, { g: .25 })
    .add(new THREE.TorusGeometry(.18, .065, 7, 12), rib, { p: [-.17, .53, 0], r: [0, 0, .7], g: .25 }).add(new THREE.TorusGeometry(.18, .065, 7, 12), rib, { p: [.17, .53, 0], r: [0, 0, -.7], g: .25 }).geo();
}
function balloon() {
  const b = new Build(), g = new THREE.SphereGeometry(2.7, 24, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 - .5 * (y / 2.7) ** 2; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.25); } }
  g.computeVertexNormals();
  b.add(g, 0xd02c38, { p: [0, 1.6, 0], g: .16 });
  for (let i = 0; i < 6; i++) { // cream gores
    const s = new THREE.SphereGeometry(2.735, 5, 18, i * Math.PI / 3, Math.PI / 6), q = s.attributes.position;
    for (let k = 0; k < q.count; k++) { const y = q.getY(k); if (y < 0) { const f = 1 - .5 * (y / 2.735) ** 2; q.setX(k, q.getX(k) * f); q.setZ(k, q.getZ(k) * f); q.setY(k, y * 1.25); } }
    s.computeVertexNormals(); b.add(s, 0xfff0d8, { p: [0, 1.6, 0], g: .2 });
  }
  b.add(ball(1.6), SNOW, { p: [0, 3.4, 0], s: [1.05, .62, 1.05] });
  b.add(cyl(.62, .48, .85, 14), 0x9b6435, { p: [0, -3.4, 0] }).add(new THREE.TorusGeometry(.62, .09, 8, 18), 0x6b4027, { p: [0, -2.98, 0], r: [Math.PI / 2, 0, 0] });
  b.add(ball(.24, 10, 8), 0xff9a3a, { p: [0, -2.2, 0], g: 3.4 });
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; b.add(cyl(.025, .025, 1.5, 5), 0x5b3522, { p: [Math.cos(a) * .75, -2.3, Math.sin(a) * .75], r: [Math.sin(a) * .2, 0, -Math.cos(a) * .2] }); }
  return b.geo();
}
function spire() {
  const b = new Build();
  [[0, 0, 16, 2.2, 0], [1.7, .4, 9, 1.4, -.13], [-1.6, .5, 11, 1.5, .12], [.5, 1.6, 6, 1.1, -.05], [-.9, -1.3, 7, 1.2, .1]].forEach(([x, z, h, r, t]) =>
    b.add(cone(r, h, 6), 0x3f8fd0, { p: [x, h / 2 - .2, z], r: [0, x, t], top: 0xd8f5ff, g: .2, flat: true }));
  for (let i = 0; i < 7; i++) b.add(ball(1), SNOW, { p: [Math.cos(i * .9) * 2.4, 0, Math.sin(i * .9) * 2.2], s: [1.2, .5, 1.1] });
  return b.geo();
}
function cloud() {
  const b = new Build();
  [[0, 0, 0, 2], [1.9, -.2, .3, 1.5], [-1.9, -.1, .2, 1.6], [.8, .9, -.2, 1.5], [-.9, 1, 0, 1.4], [3, -.5, 0, .95], [-3.1, -.45, 0, 1]].forEach(([x, y, z, r]) => b.add(ball(r, 16, 12), 0x343b57, { p: [x, y, z], s: [1, .8, 1], top: 0x8691b5 }));
  const s = new THREE.Shape([[.3, 0], [-.55, -1.5], [0, -1.4], [-.35, -3], [.75, -1], [.2, -1.05], [.9, 0]].map(p => new THREE.Vector2(...p)));
  b.add(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: false }), 0xffe07a, { p: [0, -1.1, 1], g: 3.8 });
  return b.geo();
}
function lamp() {
  const b = new Build();
  b.add(cyl(.08, .12, 3.4, 8), 0x232b3f, { p: [0, 1.7, 0] }).add(box(.5, .62, .5, .08), 0xffc36b, { p: [0, 3.65, 0], g: 2.6 }).add(cone(.5, .36, 4), 0x232b3f, { p: [0, 4.1, 0], r: [0, .785, 0], flat: true }).add(ball(.38, 12, 8), SNOW, { p: [0, 4.18, 0], s: [1, .45, 1] });
  b.add(new THREE.TorusGeometry(.26, .08, 8, 14), 0x2c6b3c, { p: [0, 2.7, .12] }).add(ball(.09, 8, 6), 0xe02b35, { p: [0, 2.46, .2], g: .5 }).add(ball(.6), SNOW, { s: [1, .4, 1] });
  return b.geo();
}
function heart() {
  const s = new THREE.Shape(); s.moveTo(0, -.8); s.bezierCurveTo(-1.4, .1, -.9, 1.1, 0, .45); s.bezierCurveTo(.9, 1.1, 1.4, .1, 0, -.8);
  return new Build().add(new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .14, bevelThickness: .14, bevelSegments: 3 }).translate(0, 0, -.15), 0xff3b4d, { g: .9 }).geo();
}
function magnet() {
  return new Build().add(new THREE.TorusGeometry(.62, .24, 10, 20, Math.PI), 0xe02b35, { p: [0, .1, 0], g: .6 })
    .add(cyl(.24, .24, .5), 0xe02b35, { p: [-.62, -.13, 0], g: .6 }).add(cyl(.24, .24, .5), 0xe02b35, { p: [.62, -.13, 0], g: .6 })
    .add(cyl(.25, .25, .34), 0xf4f8ff, { p: [-.62, -.54, 0], g: .7 }).add(cyl(.25, .25, .34), 0xf4f8ff, { p: [.62, -.54, 0], g: .7 }).geo();
}
function globe() {
  return new Build().add(ball(.8, 20, 16), 0x7fd0ff, { p: [0, .25, 0], g: .55 }).add(cyl(.62, .78, .4, 18), 0xb5792e, { p: [0, -.6, 0] }).add(cone(.3, .7, 8), 0x2a7053, { p: [0, .3, .62] }).add(cone(.2, .4, 8), SNOW, { p: [0, .48, .66] }).geo();
}

// Candy-cane arch that marks each new stretch of the journey.
function gate() {
  const b = new Build(), n = 34, R = 22, K = 1.18;
  const at = a => V(Math.cos(a) * R, Math.sin(a) * R * K, 0);
  for (let i = 0; i < n; i++) {
    const p = at(i / n * Math.PI), q = at((i + 1) / n * Math.PI), m = p.clone().add(q).multiplyScalar(.5), l = p.distanceTo(q) + .12, d = q.sub(p);
    b.add(cyl(.85, .85, l, 14), i % 2 ? 0xf7f2ea : 0xd3202f, { p: m.toArray(), r: [0, 0, Math.atan2(d.y, d.x) - Math.PI / 2], g: .14 });
    if (i % 2) b.add(ball(.36, 10, 8), BULBS[(i >> 1) % 4], { p: [m.x * .952, m.y * .952, .55], g: 3.6 });
  }
  for (const s of [-1, 1]) b.add(ball(2.6), SNOW, { p: [s * R, 0, 0], s: [1.3, .6, 1.1] }).add(new THREE.TorusGeometry(1.15, .3, 8, 20), 0x1f6b45, { p: [s * 20.6, 12.4, .8] }).add(ball(.3), 0xe02b35, { p: [s * 20.6, 11.3, 1.1], g: .8 });
  b.add(starGeo(2), 0xffcf4a, { p: [0, R * K + 1.6, 0], g: 1.7 });
  return b.geo();
}
// Toy train; models face -z, the direction of travel.
function engine() {
  const b = new Build();
  b.add(box(1.9, .4, 4.6, .1), 0x232b3f, { p: [0, .75, 0] }).add(cyl(.82, .82, 2.7, 20), 0xb3152a, { p: [0, 1.75, -.75], r: [Math.PI / 2, 0, 0] });
  for (const z of [-2, -1, .1]) b.add(new THREE.TorusGeometry(.83, .07, 8, 24), GOLD, { p: [0, 1.75, z] });
  b.add(cyl(.72, .72, .16, 20), 0x232b3f, { p: [0, 1.75, -2.12], r: [Math.PI / 2, 0, 0] }).add(ball(.3, 12, 10), 0xfff0c0, { p: [0, 2.05, -2.25], g: 3.2 });
  b.add(cyl(.42, .24, 1, 14), 0x232b3f, { p: [0, 2.95, -1.5] }).add(ball(.32, 12, 8), GOLD, { p: [0, 2.6, -.4] });
  b.add(box(1.95, 1.9, 1.5, .1), 0xb3152a, { p: [0, 1.9, 1.35] }).add(box(2.3, .22, 1.9, .08), 0x14603f, { p: [0, 2.95, 1.35] }).add(box(2.35, .3, 1.95, .14), SNOW, { p: [0, 3.18, 1.35] });
  b.add(box(1.1, .7, .1), WARM, { p: [0, 2.2, 2.12], g: 2 }); for (const s of [-1, 1]) b.add(box(.1, .7, .8), WARM, { p: [s * .99, 2.2, 1.35], g: 2 });
  for (const s of [-1, 1]) { for (const z of [-1.5, -.3, 1.3]) b.add(cyl(.5, .5, .2, 16), GOLD, { p: [s * .95, .55, z], r: [0, 0, Math.PI / 2] }); b.add(box(.1, .12, 2.9), 0xd9dde8, { p: [s * 1.1, .55, -.1] }); }
  b.add(cone(1.05, 1, 4), 0xd9962a, { p: [0, .5, -2.5], r: [-.6, Math.PI / 4, 0], flat: true }); wreath(b, 0, 1.6, 2.2);
  return b.geo();
}
function wagon(c) {
  const b = new Build();
  b.add(box(1.8, .3, 3.9, .08), 0x232b3f, { p: [0, .75, 0] }).add(box(1.8, .2, 3.8), 0x5b3522, { p: [0, 1, 0] });
  for (const s of [-1, 1]) { b.add(box(.2, 1.2, 4, .06), c, { p: [s * .95, 1.55, 0] }).add(box(2.1, 1.2, .2, .06), c, { p: [0, 1.55, s * 1.95] }).add(box(.32, .2, 4.2, .08), SNOW, { p: [s * .95, 2.2, 0] }).add(box(2.2, .2, .32, .08), SNOW, { p: [0, 2.2, s * 1.95] });
    for (const z of [-1.2, 1.2]) b.add(cyl(.44, .44, .2, 14), GOLD, { p: [s * .92, .5, z], r: [0, 0, Math.PI / 2] });
    for (let i = 0; i < 6; i++) b.add(ball(.13, 8, 6), BULBS[i % 4], { p: [s * 1.08, 1.95, -1.6 + i * .64], g: 3.6 }); }
  b.add(starGeo(.34), GOLD, { p: [0, 1.5, 2.12], g: .7 });
  return b.geo();
}
function rail() {
  const b = new Build(); for (const s of [-1, 1]) b.add(box(.16, .2, 6.3), 0x9fb0cc, { p: [s * .75, .32, 0] });
  for (let i = 0; i < 5; i++) b.add(box(2.3, .16, .4), 0x5b3522, { p: [0, .2, -2.5 + i * 1.26] });
  return b.geo();
}

export function buildProps() {
  return { gate: gate(), engine: engine(), wagons: [wagon(0x14603f), wagon(0xb3152a)], rail: rail(),
    houses: [house(0xb5493c, 0x5a3026, 0x2f5b46), house(0xd9a052, 0x6b4027, 0xa3262e), house(0x4f7f8f, 0x33435e, 0xc98a2c, 6, 5.6, 3.7, 2.4), house(0xe3d3bb, 0x6e2f2a, 0x31506f, 7, 6, 3.2, 2.9), cabin()],
    church: church(), pines: [pine(6.5), pine(9.5), pine(15.5)], tree: pine(8.5, true), snowman: snowman(), boss: snowman(new Build(), true),
    presents: [present(0xd3242f, 0xffd45a), present(0x2c8a55, 0xfff3dc), present(0x2f6fc4, 0xffd45a), present(0xf7ead2, 0xd3242f)],
    balloon: balloon(), spire: spire(), cloud: cloud(), lamp: lamp(),
    star: new Build().add(starGeo(.62), 0xffc832, { g: 1.5 }).geo(),
    ball: new Build().add(ball(.75, 14, 10), 0xe4f2ff, { g: .45 }).geo(),
    power: { heart: heart(), magnet: magnet(), shield: globe(), double: new Build().add(box(1.1, .95, 1.1), 0xffb820, { g: .7 }).add(box(.24, 1, 1.15, .03), 0xd3242f, { g: .6 }).add(box(1.15, 1, .24, .03), 0xd3242f, { g: .6 }).add(new THREE.TorusGeometry(.22, .07, 7, 12), 0xd3242f, { p: [-.2, .6, 0], g: .6 }).add(new THREE.TorusGeometry(.22, .07, 7, 12), 0xd3242f, { p: [.2, .6, 0], g: .6 }).geo() }
  };
}

export const LIVERIES = [
  { name: 'Velvet', body: 0xb3152a, trim: 0xf0b13c, need: 0 },
  { name: 'Evergreen', body: 0x14603f, trim: 0xf3dfb0, need: 40 },
  { name: 'Midnight', body: 0x1d3a8c, trim: 0xcfe0f5, need: 120 },
  { name: 'Gilded', body: 0xd9962a, trim: 0xb3152a, need: 250 }];

function sleighBody(l) {
  const b = new Build(), s = new THREE.Shape();
  s.moveTo(-1.35, .35); s.bezierCurveTo(-1.7, .9, -1.65, 1.5, -1.95, 1.95); s.bezierCurveTo(-1.5, 1.95, -1.2, 1.6, -1, 1.2);
  s.bezierCurveTo(-.4, .85, .3, .8, .9, 1.15); s.bezierCurveTo(1.25, 1.4, 1.7, 1.45, 1.85, 1.15); s.bezierCurveTo(1.95, .7, 1.5, .3, 1, .25); s.lineTo(-1.35, .35);
  for (const z of [-.78, .78]) b.add(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .06, bevelThickness: .05, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, z - .05), l.body, { r: [0, Math.PI / 2, 0] });
  // profile above is drawn with +x = front; rotating by +90deg puts the front at -z
  b.add(box(1.5, .16, 2.7, .06), l.body, { p: [0, .42, .1] });
  b.add(box(1.6, 1.35, .16, .08), l.body, { p: [0, 1.2, 1.55], r: [.22, 0, 0] }).add(box(1.6, .75, .16, .08), l.body, { p: [0, .95, -1.45], r: [-.55, 0, 0] });
  b.add(box(1.4, .3, .6, .12), 0x6e1220, { p: [0, .95, .35] }).add(box(1.4, .7, .2, .1), 0x6e1220, { p: [0, 1.3, .72], r: [.15, 0, 0] });
  for (const x of [-.84, .84]) {
    b.add(tube([[x, 1.95, 1.95], [x, 1.62, 1.45], [x, 1.22, 1], [x, .92, .2], [x, .98, -.5], [x, 1.18, -.95], [x, 1.42, -1.4], [x, 1.2, -1.85], [x, .9, -1.75]], .06, 40), l.trim);
    b.add(tube([[x, .5, 2.05], [x, .1, 1.9], [x, -.02, 1.4], [x, -.02, -1.3], [x, .1, -2], [x, .55, -2.45], [x, .95, -2.3], [x, .9, -2.05], [x, .72, -2.12]], .065, 44), l.trim);
    for (const z of [-1, .2, 1.3]) b.add(cyl(.045, .045, .5, 6), l.trim, { p: [x, .2, z] });
    b.add(new THREE.TorusGeometry(.2, .035, 6, 18), l.trim, { p: [x * 1.09, .74, 1], r: [0, Math.PI / 2, 0] });
  }
  b.add(tube([[-.84, 1.92, 1.92], [0, 2.02, 1.95], [.84, 1.92, 1.92]], .07, 14), l.trim);
  b.add(starGeo(.3), l.trim, { p: [0, 1.3, 1.67], r: [-.22, 0, 0], g: .5 });
  for (const x of [-.7, .7]) b.add(box(.2, .26, .2, .04), 0xffb347, { p: [x, .72, 1.72], g: 3 }).add(cone(.17, .14, 4), l.trim, { p: [x, .92, 1.72], r: [0, .785, 0] });
  // sack and gifts
  b.add(ball(.72, 20, 16), 0x7a4a26, { p: [0, 1.35, 1.12], s: [1, 1.05, .72], top: 0xa86f3d }).add(ball(.4, 14, 10), 0x8d5a30, { p: [.1, 2.02, 1.12], s: [1.3, .5, .95] });
  b.add(box(.45, .45, .45, .05), 0x2c8a55, { p: [-.25, 2.2, 1.12], r: [.2, .5, .2] }).add(box(.47, .1, .47, .03), 0xffd45a, { p: [-.25, 2.2, 1.12], r: [.2, .5, .2] });
  b.add(box(.38, .5, .38, .05), 0x2f6fc4, { p: [.26, 2.22, 1.05], r: [-.1, .3, -.25] }).add(box(.1, .52, .4, .03), 0xfff3dc, { p: [.26, 2.22, 1.05], r: [-.1, .3, -.25] });
  b.add(cyl(.045, .045, .6, 8), 0xffffff, { p: [.05, 2.45, 1.2], r: [.1, 0, .15] }).add(new THREE.TorusGeometry(.13, .045, 6, 12, Math.PI), 0xd3242f, { p: [-.13, 2.74, 1.23], r: [0, 0, .15] });
  return b.geo();
}
function santa() {
  const b = new Build(), S = 0xc81e2d, F = 0xf7f5ef, K = 0xf2b794;
  b.add(ball(.56, 20, 16), S, { p: [0, 1.45, .2], s: [1, 1.08, .9] });
  b.add(new THREE.TorusGeometry(.52, .075, 8, 24), 0x1a1512, { p: [0, 1.3, .2], r: [Math.PI / 2, 0, 0], s: [1.02, .93, 1] }).add(box(.2, .17, .06, .03), GOLD, { p: [0, 1.3, -.32], g: .3 });
  b.add(new THREE.TorusGeometry(.32, .11, 8, 18), F, { p: [0, 1.93, .18], r: [Math.PI / 2, 0, 0] });
  b.add(ball(.35, 18, 14), K, { p: [0, 2.2, .14] });
  b.add(ball(.32, 16, 12), F, { p: [0, 1.98, -.1], s: [1.05, 1.05, .72] }).add(ball(.2, 12, 10), F, { p: [0, 1.75, -.18], s: [1, 1, .7] });
  for (const s of [-1, 1]) {
    b.add(ball(.17, 12, 8), F, { p: [s * .25, 2.05, 0] }).add(ball(.12, 10, 8), F, { p: [s * .11, 2.09, -.24], s: [1.5, .7, .7], r: [0, 0, -s * .3] });
    b.add(ball(.045, 8, 6), 0x1a1512, { p: [s * .12, 2.27, -.185] }).add(ball(.075, 8, 6), 0xe88a78, { p: [s * .2, 2.18, -.13] }).add(box(.13, .045, .05, .02), F, { p: [s * .13, 2.36, -.18], r: [0, 0, s * .15] });
    b.add(tube([[s * .45, 1.72, .15], [s * .66, 1.48, -.1], [s * .42, 1.38, -.52]], .165, 10, 10), S).add(new THREE.TorusGeometry(.14, .07, 8, 12), F, { p: [s * .42, 1.39, -.52], r: [0, s * .6, 0] }).add(ball(.16, 12, 10), 0x1f4a35, { p: [s * .38, 1.38, -.66] });
  }
  b.add(ball(.075, 10, 8), 0xe88a78, { p: [0, 2.19, -.22] });
  b.add(new THREE.TorusGeometry(.32, .095, 10, 22), F, { p: [0, 2.42, .15], r: [Math.PI / 2 - .12, 0, 0] });
  b.add(cone(.33, .55, 16), S, { p: [0, 2.7, .2], r: [.25, 0, 0] }).add(cone(.17, .5, 12), S, { p: [.05, 2.92, .4], r: [1.1, 0, -.2] }).add(ball(.13, 12, 10), F, { p: [.1, 2.96, .7] });
  return b.geo();
}
function deerBody(red) {
  const b = new Build(), C = 0x8a5632, D = 0x5e3820;
  b.add(new THREE.CapsuleGeometry(.29, .78, 8, 16), C, { r: [Math.PI / 2, 0, 0], p: [0, 1.05, 0] }).add(ball(.27, 14, 10), 0xc29468, { p: [0, .93, .02], s: [.85, .8, 1.7] });
  b.add(tube([[0, 1.12, -.42], [0, 1.42, -.62], [0, 1.74, -.72]], .165, 10, 10), C).add(ball(.23, 14, 12), C, { p: [0, 1.84, -.8], s: [.88, .9, 1.1] });
  b.add(ball(.15, 12, 10), 0xb98a62, { p: [0, 1.77, -1.04], s: [.85, .8, 1.15] }).add(ball(red ? .095 : .06, 12, 8), red ? 0xff2a20 : 0x241611, { p: [0, 1.81, -1.21], g: red ? 6 : 0 });
  b.add(ball(.12, 10, 8), 0xf4efe6, { p: [0, 1.2, .68], s: [.8, 1.2, 1] });
  for (const s of [-1, 1]) {
    b.add(ball(.04, 8, 6), 0x140d0a, { p: [s * .17, 1.89, -.93] }).add(cone(.075, .24, 8), C, { p: [s * .25, 1.99, -.7], r: [0, 0, -s * 1.1] });
    b.add(tube([[s * .09, 2.02, -.72], [s * .24, 2.3, -.66], [s * .36, 2.5, -.74], [s * .34, 2.74, -.86]], .032, 12, 6), 0xd9bb8e).add(tube([[s * .24, 2.3, -.66], [s * .2, 2.46, -.84]], .026, 4, 5), 0xd9bb8e).add(tube([[s * .34, 2.46, -.72], [s * .5, 2.62, -.62]], .026, 4, 5), 0xd9bb8e);
  }
  b.add(new THREE.TorusGeometry(.31, .045, 8, 20), RED, { p: [0, 1.06, -.25] }).add(new THREE.TorusGeometry(.2, .045, 8, 18), RED, { p: [0, 1.4, -.6], r: [1.1, 0, 0] }).add(box(.5, .06, .5, .03), RED, { p: [0, 1.35, .05] });
  for (let i = -1; i < 2; i++) b.add(ball(.06, 8, 6), GOLD, { p: [i * .13, 1.28 - (i ? 0 : .05), -.77], g: .5 });
  const leg = new Build().add(cyl(.085, .055, .46, 8), C, { p: [0, -.2, 0] }).add(cyl(.05, .04, .42, 8), D, { p: [0, -.58, .05], r: [-.16, 0, 0] }).add(cyl(.055, .065, .1, 8), 0x241611, { p: [0, -.8, .09] });
  return [b.geo(), leg.geo()];
}

export class Sleigh {
  constructor() {
    this.root = new THREE.Group(); this.car = new THREE.Group(); this.root.add(this.car);
    const mat = paint({ roughness: .5, rim: .8 }), soft = paint({ roughness: .75, rim: .8 }), M = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = true; return x; };
    this.bodies = LIVERIES.map(l => { const m = M(sleighBody(l), mat); m.visible = false; this.car.add(m); return m; });
    this.santa = M(santa(), soft); this.car.add(this.santa);
    const [bg, lg] = deerBody(false), [rg] = deerBody(true);
    this.deer = [[-.62, -3.3], [.62, -3.3], [-.62, -5.3], [.62, -5.3], [0, -7.2]].map(([x, z], i) => {
      const g = new THREE.Group(); g.add(M(i === 4 ? rg : bg, soft)); g.scale.setScalar(.92);
      const legs = [[-.16, -.38], [.16, -.38], [-.16, .4], [.16, .4]].map(([lx, lz]) => { const l = M(lg, soft); l.position.set(lx, .92, lz); g.add(l); return l; });
      this.root.add(g); return { g, legs, x, z, ph: i * 1.3 };
    });
    const rein = new THREE.CylinderGeometry(.022, .022, 1, 5).rotateX(Math.PI / 2), rm = new THREE.MeshStandardMaterial({ color: 0x9c2230, roughness: .6 });
    this.reins = [[-1, 0], [-1, 1], [0, 2], [1, 3], [2, 4], [3, 4]].map(([a, b]) => { const m = new THREE.Mesh(rein, rm); this.root.add(m); return { m, a, b }; });
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(3.1, 32, 24), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, t: { value: 0 } },
      vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 q; void main(){ q=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 q; uniform float a; uniform float t; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.4); float s=.5+.5*sin(q.y*4.+q.x*3.+t*3.); gl_FragColor=vec4(vec3(.35,.75,1.)*(f*1.5+s*.05),a); }' }));
    this.bubble.scale.set(.85, .85, 1.5); this.bubble.position.set(0, 1.1, -2.2); this.bubble.visible = false; this.root.add(this.bubble);
    this.livery(0);
  }
  livery(i) { this.bodies.forEach((b, k) => b.visible = k === i); }
  // vx, vy steer the lead reindeer first so the team snakes through turns
  animate(t, dt, speed, vx, vy) {
    const gait = t * (6.5 + speed * .07);
    this.car.position.y = Math.sin(t * 2.1) * .07; this.car.rotation.x = Math.sin(t * 1.7) * .018;
    this.santa.rotation.z = -vx * .008; this.santa.rotation.y = -vx * .012; this.santa.position.y = Math.abs(Math.sin(t * 4)) * .025;
    for (const d of this.deer) {
      const k = -d.z / 7.2, lag = k * k;
      d.g.position.set(damp1(d.g.position.x, d.x + vx * .075 * lag, dt), damp1(d.g.position.y, .1 + Math.sin(gait + d.ph) * .1 + vy * .075 * lag, dt), d.z);
      d.g.rotation.set(Math.sin(gait + d.ph + 1) * .055 + vy * .018 * k, -vx * .017 * k, 0);
      d.legs.forEach((l, i) => l.rotation.x = Math.sin(gait + d.ph + (i > 1 ? 2.5 : 0) + (i % 2) * .5) * .8 + (i > 1 ? .15 : -.25));
    }
    for (const r of this.reins) {
      const B = this.deer[r.b].g.position, A = r.a < 0 ? { x: this.deer[r.b].x * .55, y: .35 + this.car.position.y, z: -2 } : this.deer[r.a].g.position;
      a.set(A.x, A.y + 1.1, A.z + (r.a < 0 ? 0 : -.3)); b.set(B.x, B.y + 1.02, B.z + .1);
      r.m.position.lerpVectors(a, b, .5); r.m.scale.z = a.distanceTo(b); c.copy(b).sub(a).normalize(); r.m.quaternion.setFromUnitVectors(Z, c);
    }
  }
}
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const damp1 = (p, q, dt) => p + (q - p) * (1 - Math.exp(-9 * dt));
