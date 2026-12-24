import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BEND, clamp, damp, lerp, rand, twinkle } from './gfx.js';
import { World, Particles, Ribbon, ZONES } from './world.js';
import { Sleigh, LIVERIES } from './models.js';
import { Level } from './level.js';
import { Audio } from './audio.js';
import { Meta, UPGRADES } from './meta.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('sleigh.' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('sleigh.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };

// ---------------------------------------------------------------- renderer
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'This game needs WebGL. Please turn on graphics acceleration in your browser and reload.'; throw e; }
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 700);
const world = new World(scene, touch), spark = new Particles(scene, touch ? 700 : 1500, true), puff = new Particles(scene, touch ? 300 : 500, false);
const sleigh = new Sleigh(); scene.add(sleigh.root);
const glow = new THREE.PointLight(0xffa64d, 9, 16, 1.6); scene.add(glow);
const trails = [new Ribbon(scene, 0xffb84d), new Ribbon(scene, 0xffb84d)];
const audio = new Audio(); audio.music = store.get('music', true); audio.sfx = store.get('sfx', true);

const Grade = { uniforms: { tDiffuse: { value: null }, rush: { value: 0 }, hurt: { value: 0 }, asp: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform float rush,hurt,asp;
    void main(){ vec2 c=v-vec2(.5,.46); float r=length(c*vec2(min(asp,1.4),1.)); vec3 o=texture2D(tDiffuse,v).rgb;
      if(rush>.01){ vec3 a=o; for(int i=1;i<7;i++) a+=texture2D(tDiffuse,v-c*float(i)*.017*rush*smoothstep(.1,.6,r)).rgb; o=a/7.; }
      o=mix(o,o*o*(3.-2.*o),.16); o*=1.-smoothstep(.42,1.02,r)*.42; o=mix(o,vec3(.75,.9,1.),hurt*smoothstep(.28,.85,r)*.75);
      gl_FragColor=vec4(o,1.); }` };
let composer = null, bloom, grade, tier = -1, slow = 0, fast = 0, W = 1, H = 1, pxScale = 600;
const TIERS = [{ pr: .8 }, { pr: 1, post: 1, ms: 0 }, { pr: 1.35, post: 1, ms: 2, sh: 1 }, { pr: 2, post: 1, ms: 4, sh: 1 }];
function setTier(n) {
  n = clamp(n, 0, 3); if (n === tier) return; tier = n; const q = TIERS[n];
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr)); world.sun.castShadow = !!q.sh;
  if (composer) { composer.dispose(); composer = null; }
  if (q.post) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.ms }));
    composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .62, 1)); composer.addPass(new OutputPass()); composer.addPass(grade = new ShaderPass(Grade));
  }
  size();
}
function size() {
  W = innerWidth || 1; H = innerHeight || 1; renderer.setSize(W, H, false); cam.aspect = W / H;
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H); grade.uniforms.asp.value = W / H; }
}
addEventListener('resize', size);
let gfx = store.get('gfx', 'auto');
const applyGfx = () => setTier(gfx === 'high' ? 3 : gfx === 'low' ? 0 : touch ? 2 : 3);

// ---------------------------------------------------------------- state
const meta = new Meta(store);
const p = { max: 3, roll: 0, rollCd: 0, rollDir: 1, rushMax: 5, snap: 1, pull: 0, x: 0, y: 13, z: 0, vx: 0, vy: 0, tx: 0, ty: 13, speed: 13, hearts: 3, rush: 0, magnet: 0, double: 0, shield: false, inv: 0, live: false };
const g = { mode: 'menu', score: 0, shown: 0, combo: 0, mult: 1, bestCombo: 0, given: 0, stars: 0, bonks: 0, meter: 0, dist: 0, cd: 0, shake: 0, hurt: 0, view: 0, t: 0, kick: 0, slowmo: 1, overT: 0 };
let best = store.get('best', 0), total = store.get('total', 0), ride = store.get('ride', 0), tut = store.get('tut', 0), tutRoll = store.get('tutRoll', 0);
if (!LIVERIES[ride] || LIVERIES[ride].need > total) ride = 0;
sleigh.livery(ride);

// ---------------------------------------------------------------- HUD
const cls = (id, c, on) => $(id).classList.toggle(c, !!on), show = (id, on) => { $(id).hidden = !on; };
const fmt = n => Math.round(n).toLocaleString('en-US');
const say = t => { if ($('live').textContent !== t) $('live').textContent = t; };
const pops = Array.from({ length: 10 }, () => { const e = document.createElement('div'); e.className = 'pop'; $('pops').append(e); return { e, t: 0, v: new THREE.Vector3() }; }); let popI = 0;
function pop(text, v, kind = '') { const o = pops[popI++ % pops.length]; o.e.textContent = text; o.e.className = 'pop ' + kind; o.v.set(v.x, v.y, v.z); o.t = 1.1; }
const _v = new THREE.Vector3();
function drawPops(dt) {
  for (const o of pops) { if (o.t <= 0) continue; o.t -= dt; if (o.t <= 0) { o.e.style.opacity = 0; continue; }
    o.v.z -= p.speed * dt * .82; o.v.y += dt * 2; _v.copy(o.v).applyMatrix4(cam.matrixWorldInverse); const d = Math.max(0, -_v.z - 20); _v.y -= d * d * BEND; _v.applyMatrix4(cam.projectionMatrix);
    const u = 1.1 - o.t, s = u < .16 ? .5 + u * 4 : 1.14 - Math.min(.14, (u - .16) * .8);
    o.e.style.opacity = Math.min(1, o.t * 3); o.e.style.transform = `translate(${((_v.x * .5 + .5) * W).toFixed(1)}px,${((-_v.y * .5 + .5) * H).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)})`; }
}
let bannerT = 0; function banner(a, b, t = 3) { $('bA').textContent = a; $('bB').textContent = b; cls('banner', 'on', true); bannerT = t; say(a + '. ' + b); }
let tipT = 0; function tip(t, s = 5) { $('tip').textContent = t; cls('tip', 'on', !!t); tipT = s; if (t) say(t); }
function hearts() { const H = $('hearts'); while (H.children.length < p.max) H.append(H.firstElementChild.cloneNode(true)); while (H.children.length > p.max) H.lastElementChild.remove(); [...H.children].forEach((h, i) => h.classList.toggle('off', i >= p.hearts)); $('hearts').setAttribute('aria-label', `${p.hearts} of ${p.max} hearts`); }
function comboUi(bump) { $('mult').textContent = '×' + g.mult * (p.double > 0 ? 2 : 1); cls('mult', 'hot', g.mult > 1 || p.double > 0); [...$('pips').children].forEach((x, i) => x.classList.toggle('on', g.mult >= 8 || i < g.combo % 3)); if (bump) { $('mult').classList.remove('bump'); void $('mult').offsetWidth; $('mult').classList.add('bump'); } }
function add(n, v, label, kind) { n = Math.round(n * g.mult * (p.double > 0 ? 2 : 1)); g.score += n; if (v) pop(label ? `${label} +${n}` : `+${n}`, v, kind); }
function fill(n) { if (p.rush > 0) return; const was = g.meter; g.meter = Math.min(1, g.meter + n); if (was < 1 && g.meter >= 1) { audio.fx('power'); if (!tut || g.rushTip !== 1) { g.rushTip = 1; tip(touch ? 'Rush is ready. Tap the reindeer button.' : 'Rush is ready. Press Shift or right-click.', 4); } } }
// goals and spectacle
function did(k, v) { for (const q of meta.track(k, v)) { toasts.push(q); audio.fx('goal'); } }
const toasts = []; let toastT = 0, toastNow = null;
function toast(dt) {
  // banners and goal cards share the top of small screens, so they take turns
  if (bannerT > 0) { if (toastNow) { if (toastT > 1.2) toasts.unshift(toastNow); toastNow = null; toastT = 0; cls('toast', 'on', false); } return; }
  if (toastT > 0) { if ((toastT -= dt) <= 0) { toastNow = null; cls('toast', 'on', false); } return; } if ((toastT -= dt) > -.5 || !toasts.length) return; const q = toastNow = toasts.shift(); $('toastA').textContent = meta.def(q).text(q.n); $('toastB').textContent = `Goal complete. +${q.pay} stars`; cls('toast', 'on', true); say(`Goal complete: ${meta.def(q).text(q.n)}`); toastT = 3.2; }
const FW = [[[1.7, .45, .25], [1.7, 1.2, .4]], [[.35, 1.5, .7], [1.4, 1.5, .9]], [[.4, .8, 1.8], [1.2, 1.4, 1.8]], [[1.7, 1.1, .3], [1.7, 1.5, 1]]]; let fw = [];
function fireworks(n) { for (let i = 0; i < n; i++) fw.push({ t: i * .22 + rand(.1), x: rand(-34, 34), y: rand(25, 40) }); }
function runFireworks(dt) { for (const f of fw) if ((f.t -= dt) <= 0 && !f.done) { f.done = true; const c = FW[Math.random() * 4 | 0], z = p.z - rand(75, 100); spark.burst(touch ? 34 : 70, f.x, f.y, z, 17, 2.6, c, { life: 1.5, g: 5, d: 1.3, vz: -p.speed * 1.35 }); audio.fx('boomer'); } fw = fw.filter(f => !f.done); }
function roll(dir) {
  if (g.mode !== 'play' || p.rollCd > 0) return; p.rollDir = dir || (Math.abs(p.vx) > 1 ? Math.sign(p.vx) : p.x > 0 ? -1 : 1); p.roll = .6; p.rollCd = 1.5 - meta.up.roll * .28; p.vx += p.rollDir * 34; if (mode !== 'mouse') p.tx = clamp(p.tx + p.rollDir * 4.5, -15, 15); audio.fx('roll'); g.kick = .8; g.rolled = 1;
}
function breakCombo() { if (g.combo > 2) say('Streak lost'); g.combo = 0; g.mult = 1; comboUi(); }

// ---------------------------------------------------------------- events from the level
function ev(k, a) {
  if (k === 'star') { g.stars++; meta.bank++; did('stars', g.stars); add(10); fill(.028); g.sc = (g.t - (g.st || 0) < .6 ? (g.sc || 0) + 1 : 0); g.st = g.t; audio.fx('star', Math.min(10, g.sc)); }
  if (k === 'deliver') {
    g.given++; g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo); const m = Math.min(8, 1 + (g.combo / 3 | 0)), up = m > g.mult; g.mult = m; comboUi(true);
    add(a.perfect ? 150 : 100, a, a.perfect ? 'Perfect' : '', a.perfect ? 'gold' : 'good'); fill(a.perfect ? .13 : .09); did('give'); did('streak', g.combo); if (a.perfect) did('perfect'); if (up && m === 8) { fireworks(9); banner('Eight times points', 'Keep the streak alive', 2.4); }
    audio.fx('deliver', g.mult - 1); g.kick = .6; if (up) say('Multiplier ' + m);
    if (!tut) { if (g.given === 2) tip('Three deliveries in a row raise your multiplier. A miss resets it.', 5); if (g.given === 5) { tut = 1; store.set('tut', 1); } }
  }
  if (k === 'train') {
    g.given++; g.combo++; g.bestCombo = Math.max(g.bestCombo, g.combo); g.mult = Math.min(8, 1 + (g.combo / 3 | 0)); comboUi(true); add(200, a, 'Wagon', 'gold'); fill(.12); audio.fx('deliver', g.mult - 1); did('train'); did('give'); did('streak', g.combo); g.kick = .6;
    if (a.full) { add(1000); meta.bank += 25; fireworks(8); banner('Full train', '1,000 points and 25 bonus stars', 3); audio.fx('whistle'); }
  }
  if (k === 'whistle') { audio.fx('whistle'); pop('Fill the wagons', { x: p.x, y: p.y + 5, z: p.z - 12 }, 'gold'); }
  if (k === 'gate') { audio.fx('gate'); fill(.15); g.kick = 1; }
  if (k === 'near') { add(40, a, 'Close call', 'ice'); fill(.05); audio.fx('near'); did('near'); }
  if (k === 'wall') { audio.fx('boss'); g.shake = .5; tip('Find the gap', 1.8); }
  if (k === 'miss') { pop('Missed', a, 'bad'); breakCombo(); audio.fx('miss'); }
  if (k === 'bonk') { g.bonks++; did('bonk'); add(75, a, 'Snowman', 'ice'); fill(.08); audio.fx('bonk'); g.kick = .5; }
  if (k === 'throw') { audio.fx('throw'); if (!tutRoll && !g.rolled) { tutRoll = 1; store.set('tutRoll', 1); tip(touch ? 'Tap the spin button to roll and bat snowballs away' : 'Press Q or E to roll and bat snowballs away', 4); } }
  if (k === 'power') {
    const n = { heart: 'Heart restored', magnet: 'Star magnet', shield: 'Snow globe shield', double: 'Double points' }[a]; audio.fx('power'); pop(n, { x: p.x, y: p.y + 4, z: p.z - 8 }, 'gold');
    if (a === 'heart') { p.hearts = Math.min(p.max, p.hearts + 1); hearts(); } if (a === 'magnet') p.magnet = 10; if (a === 'shield') p.shield = true; if (a === 'double') { p.double = 12; comboUi(); }
  }
  if (k === 'hurt') hurt(a);
  if (k === 'zone') { world.setZone(a); const z = ZONES[a]; if (a !== 4) banner(z.name, z.note, 3.2); if (a !== 4 && audio.key === 'bells') audio.play('jingle'); audio.wind(z.key === 'storm' ? 1 : .25); }
  if (k === 'boss') { banner('Old Grumblefrost', touch ? 'Tap to throw presents. Dodge the red rings.' : 'Click or press Space to throw presents. Dodge the red rings.', 4); audio.fx('boss'); audio.play('bells'); show('boss', true); $('bossBar').style.transform = 'scaleX(1)'; g.shake = .7; }
  if (k === 'bosshit') { $('bossBar').style.transform = `scaleX(${Math.max(0, a.hp / a.max)})`; add(60, { x: a.x, y: 15, z: a.z }, '', 'ice'); audio.fx('bonk'); g.kick = .7; }
  if (k === 'bossend') { show('boss', false); if (a) { did('boss'); fireworks(14); add(1500); p.hearts = Math.min(p.max, p.hearts + 1); hearts(); g.meter = 1; g.shake = 1; g.slowmo = .35; audio.fx('power'); audio.fx('hit'); banner('Grumblefrost melts away', 'Bonus points and a heart are yours', 3.5); } else banner('He slinks off', 'You will meet again', 3); }
}
function hurt(kind) {
  if (kind === 'ball' && p.roll > 0 && p.live) { add(50, { x: p.x, y: p.y + 3, z: p.z - 6 }, 'Batted', 'ice'); fill(.06); audio.fx('bat'); did('bat'); spark.burst(14, p.x, p.y + 1, p.z - 2, 9, .7, FW[2], { vz: -p.speed }); return; }
  if (p.inv > 0 || p.rush > 0 || !p.live) return;
  p.inv = 2.1; g.shake = 1; g.hurt = 1; g.slowmo = .45; audio.fx('hit'); puff.burst(24, p.x, p.y + 1, p.z - 1, 7, .9, [[1, 1, 1.05]], { up: 2, vz: -p.speed * .7 }); if (navigator.vibrate) try { navigator.vibrate(60); } catch { /* no haptics */ }
  if (p.shield) { p.shield = false; pop('Shield broke', { x: p.x, y: p.y + 4, z: p.z - 8 }, 'ice'); return; }
  p.hearts--; hearts(); breakCombo(); if (p.hearts <= 0) over();
}

// ---------------------------------------------------------------- flow
const level = new Level(scene, spark, puff, ev);
function start() {
  audio.start(); audio.fx('ui'); document.activeElement?.blur();
  Object.assign(g, { mode: 'play', score: 0, shown: 0, combo: 0, mult: 1, bestCombo: 0, given: 0, stars: 0, bonks: 0, meter: 0, cd: .3, shake: 0, hurt: 0, slowmo: 1, rushTip: 0, beat: 0, rolled: 0 });
  meta.newRun(); toasts.length = 0; fw = []; Object.assign(p, { max: 3 + meta.up.heart, roll: 0, rollCd: 0, rushMax: 5 + 1.2 * meta.up.rush, snap: 1 + .18 * meta.up.aim, pull: 1.1 * meta.up.magnet, hearts: 3 + meta.up.heart, rush: 0, magnet: 0, double: 0, shield: meta.up.shield > 0, inv: 0, live: true, tx: 0, ty: 13 });
  if (g.fresh) { level.reset(p.z, false); world.setZone(0, true); level.ice = null; } else level.begin(p.z);
  g.fresh = true; mode = null; keys.clear();
  hearts(); comboUi(); show('menu', false); show('over', false); show('hud', true); show('boss', false); audio.play('jingle'); root.classList.add('playing');
  if (!tut) { setTimeout(() => g.mode === 'play' && tip(touch ? 'Drag anywhere to steer' : 'Steer with the mouse, or W A S D', 4.5), 900); setTimeout(() => g.mode === 'play' && tip(touch ? 'Put the ring on a glowing chimney, then tap to drop' : 'Put the ring on a glowing chimney, then click or press Space', 6), 5600); }
}
function over() {
  p.live = false; g.mode = 'over'; g.overT = 0; audio.fx('over'); audio.play('silent'); audio.wind(.15); tip(''); cls('banner', 'on', false); show('boss', false); level.boss.on = false; level.boss.m.visible = false;
  const had = total; total += g.given; store.set('total', total); const rec = g.score > best; if (rec) { best = Math.round(g.score); store.set('best', best); }
  $('oScore').textContent = '0'; $('oHead').textContent = rec ? 'New best flight' : g.given > 24 ? 'What a night' : 'Safe landing'; $('oBest').textContent = rec ? 'Your highest score so far' : 'Best ' + fmt(best);
  meta.save(); toasts.length = 0; g.count = 0; $('oStars').textContent = `+${fmt(g.stars)} stars`; goalList();
  $('oGiven').textContent = fmt(g.given); $('oStreak').textContent = fmt(g.bestCombo); $('oDist').textContent = (g.dist / 1000).toFixed(1) + ' km'; $('oBonk').textContent = fmt(g.bonks);
  const nw = LIVERIES.find(l => l.need > had && l.need <= total); $('oNew').textContent = nw ? `${nw.name} sleigh unlocked` : ''; show('oNew', !!nw);
  setTimeout(() => { if (g.mode !== 'over') return; show('hud', false); show('over', true); rides(); $('again').focus({ preventScroll: true }); root.classList.remove('playing'); }, 1300);
}
function home() { show('over', false); show('pause', false); show('hud', false); show('menu', true); root.classList.remove('playing'); p.live = false; g.mode = 'menu'; g.fresh = false; level.reset(p.z, true); level.ice = null; world.setZone(0); audio.pause(false); audio.play('silent'); rides(); }
function pause(on) { goalList(); if (on && g.mode !== 'play' || !on && g.mode !== 'pause') return; g.mode = on ? 'pause' : 'play'; show('pause', on); audio.pause(on); root.classList.toggle('playing', !on); if (on) $('resume').focus({ preventScroll: true }); else document.activeElement?.blur(); }
function goalList() {
  for (const box of document.querySelectorAll('.goals')) box.replaceChildren(...meta.goals.map(q => { const li = document.createElement('li'), t = document.createElement('span'), r = document.createElement('b'), bar = document.createElement('i'), have = Math.min(q.n, Math.floor(q.have)); li.className = q.done ? 'done' : ''; t.textContent = meta.def(q).text(q.n); r.textContent = q.done ? 'Done' : `${fmt(have)}/${fmt(q.n)}`; bar.style.setProperty('--w', have / q.n); li.append(t, r, bar); return li; }));
  for (const e of document.querySelectorAll('.bank')) e.textContent = fmt(meta.bank);
}
function shop() {
  $('ups').replaceChildren(...UPGRADES.map(u => {
    const l = meta.up[u.k], c = meta.price(u), li = document.createElement('li'), d = document.createElement('div'), n = document.createElement('b'), t = document.createElement('span'), pips = document.createElement('i'), b = document.createElement('button');
    n.textContent = u.name; t.textContent = u.note; pips.className = 'lv'; pips.setAttribute('aria-label', `Level ${l} of ${u.cost.length}`); pips.append(...u.cost.map((_, i) => { const x = document.createElement('u'); if (i < l) x.className = 'on'; return x; })); d.append(n, t, pips);
    b.type = 'button'; b.dataset.k = u.k; b.textContent = c === undefined ? 'Full' : fmt(c); b.className = c === undefined ? 'full' : 'cost'; b.disabled = c === undefined || c > meta.bank; if (c !== undefined) b.setAttribute('aria-label', `Buy ${u.name} for ${c} stars`);
    b.onclick = () => { if (meta.buy(u)) { audio.fx('buy'); say(`${u.name} upgraded`); shop(); document.querySelector(`#ups [data-k=${u.k}]`)?.focus({ preventScroll: true }); } }; li.append(d, b); return li; })); goalList();
}
let shopFrom = 'menu';
function openShop(from) { shopFrom = from; audio.start(); audio.fx('ui'); if (from === 'over') meta.deal(); show(from, false); shop(); show('shop', true); $('shopX').focus({ preventScroll: true }); }
function closeShop() { show('shop', false); show(shopFrom, true); goalList(); $(shopFrom === 'over' ? 'again' : 'play').focus({ preventScroll: true }); }
function rides() { goalList();
  $('best').textContent = best ? `Best flight ${fmt(best)}` : 'Three hearts. One long night.';
  for (const box of document.querySelectorAll('.rides')) { box.replaceChildren(...LIVERIES.map((l, i) => { const b = document.createElement('button'), lock = l.need > total; b.type = 'button'; b.className = 'ride'; b.setAttribute('aria-pressed', i === ride); b.disabled = lock; b.style.setProperty('--a', '#' + l.body.toString(16).padStart(6, '0')); b.style.setProperty('--b', '#' + l.trim.toString(16).padStart(6, '0')); const s = document.createElement('i'), t = document.createElement('span'); t.textContent = lock ? `${l.need - total} to go` : l.name; b.append(s, t); b.setAttribute('aria-label', lock ? `${l.name} sleigh, locked. Deliver ${l.need - total} more presents` : `${l.name} sleigh`); b.onclick = () => { ride = i; store.set('ride', i); sleigh.livery(i); audio.fx('ui'); rides(); }; return b; })); }
}
function drop() { if (g.mode !== 'play' || g.cd > 0) return; g.cd = .26; level.drop(p); audio.fx('drop'); g.toss = 1; }
function rush() { if (g.mode !== 'play' || g.meter < 1 || p.rush > 0) return; p.rush = p.rushMax; g.meter = 0; if (tipT > 0) { tipT = 0; cls('tip', 'on', false); } audio.fx('rush'); g.shake = .4; pop('Rush!', { x: p.x, y: p.y + 4, z: p.z - 8 }, 'gold'); }

// ---------------------------------------------------------------- input
const keys = new Set(); let mode = null, mx = 0, my = 0, drag = null;
const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const m = MAP[e.code];
  if (g.mode === 'play') { if (m) { keys.add(m); mode = 'keys'; e.preventDefault(); } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) drop(); } if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') rush(); if (!e.repeat && e.code === 'KeyQ') roll(-1); if (!e.repeat && e.code === 'KeyE') roll(1); }
  if (e.code === 'Escape' && !$('shop').hidden) { closeShop(); return; }
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pause(g.mode === 'play'); if (e.code === 'KeyM' && !e.repeat) toggle('music');
  if (e.code === 'Enter' && document.activeElement === document.body) { if (!$('shop').hidden) return; if (g.mode === 'menu') start(); else if (g.mode === 'over' && !$('over').hidden) start(); }
});
addEventListener('keyup', e => keys.delete(MAP[e.code])); addEventListener('blur', () => { keys.clear(); if (g.mode === 'play') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (g.mode === 'play') pause(true); else audio.pause(true); } else if (g.mode !== 'pause') audio.pause(false); });
const view = $('view');
addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0) { mx = e.clientX / W * 2 - 1; my = 1 - e.clientY / H * 2; if (g.mode === 'play') mode = 'mouse'; } }
  else if (drag && drag.id === e.pointerId) { const k = 30 / Math.min(W, 620); p.tx = clamp(p.tx + (e.clientX - drag.x) * k, -15, 15); p.ty = clamp(p.ty - (e.clientY - drag.y) * k * .85, 9, 19); drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(e.movementX) + Math.abs(e.movementY); mode = 'touch'; }
});
view.addEventListener('pointerdown', e => { if (g.mode !== 'play') return; e.preventDefault(); if (e.pointerType === 'touch') { if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, t: performance.now() }; else drop(); } else if (e.button === 2) rush(); else drop(); });
const lift = e => { if (drag && drag.id === e.pointerId) { if (e.type === 'pointerup' && drag.far < 12 && performance.now() - drag.t < 260) drop(); drag = null; } };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => { if (g.mode === 'play') e.preventDefault(); });
$('bDrop').addEventListener('pointerdown', e => { e.preventDefault(); drop(); }); $('bRush').addEventListener('pointerdown', e => { e.preventDefault(); rush(); });
$('bRoll').addEventListener('pointerdown', e => { e.preventDefault(); roll(0); }); $('toShop').onclick = () => openShop('menu'); $('oShop').onclick = () => openShop('over'); $('shopClose').onclick = $('shopX').onclick = closeShop;
$('play').onclick = start; $('again').onclick = start; $('resume').onclick = () => pause(false); $('bPause').onclick = () => pause(true); $('quit').onclick = home; $('toMenu').onclick = home; $('restart').onclick = () => { show('pause', false); audio.pause(false); g.fresh = true; start(); };
function toggle(k) { audio.start(); audio.mute(k, !audio[k]); store.set(k, audio[k]); opts(); }
function opts() { for (const b of document.querySelectorAll('[data-opt]')) { const k = b.dataset.opt; if (k === 'gfx') b.querySelector('b').textContent = { auto: 'Auto', high: 'High', low: 'Low' }[gfx]; else { b.setAttribute('aria-pressed', audio[k]); b.querySelector('b').textContent = audio[k] ? 'On' : 'Off'; } } }
for (const b of document.querySelectorAll('[data-opt]')) b.onclick = () => { const k = b.dataset.opt; if (k === 'gfx') { gfx = { auto: 'high', high: 'low', low: 'auto' }[gfx]; store.set('gfx', gfx); applyGfx(); opts(); } else toggle(k); };
addEventListener('pointerdown', () => { if (g.mode === 'menu') audio.start(); }, { once: true });

// ---------------------------------------------------------------- camera
const cp = new THREE.Vector3(), cl = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), m0 = new THREE.Vector3(-.74, .16, -.65).normalize(), m1 = new THREE.Vector3(-.34, .235, -.9).normalize();
let fov = 50, tilt = 0;
function camera(dt) {
  const play = g.mode === 'play' || g.mode === 'pause' || (g.mode === 'over' && g.overT < 1.2), tall = clamp((1.15 - W / H) / .6, 0, 1), wide = 1 - tall;
  g.view = clamp(g.view + (play ? dt / 1.7 : -dt / 2.2), 0, 1); const e = g.view * g.view * (3 - 2 * g.view), s = Math.sin(g.t * .16) * .8;
  // title: the team silhouetted against a low moon; in play: chase view
  a1.set(p.x + lerp(12, 21, tall) + s, p.y + 1.1 + s * .5, p.z + lerp(8.5, 14, tall)); a2.set(p.x + 0, p.y + lerp(1.2, .4, tall), p.z - lerp(3.2, 2.1, tall));
  // slide the subject right on wide screens to clear the title
  const off = wide * -3.6; a1.x += off * .73; a1.z -= off * .68; a2.x += off * .73; a2.z -= off * .68;
  cp.set(p.x * .76, p.y * .72 + 10, p.z + lerp(13.5, 16.5, tall)); cl.set(p.x * .84, p.y * .66 + .5, p.z - 19);
  cp.lerpVectors(a1, cp, e); cl.lerpVectors(a2, cl, e);
  g.shake = Math.max(0, g.shake - dt * 2.4); const k = calm ? 0 : g.shake * g.shake * .7; cp.x += Math.sin(g.t * 71) * k; cp.y += Math.sin(g.t * 83 + 1) * k;
  cam.position.copy(cp); cam.lookAt(cl); tilt = damp(tilt, play && !calm ? -p.vx * .0028 : 0, 5, dt); cam.rotateZ(tilt);
  g.kick = damp(g.kick, 0, 8, dt); fov = damp(fov, lerp(46, lerp(58, 72, tall), e) + (p.rush > 0 && !calm ? 17 : 0) - g.kick * 1.6, 5, dt); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  m0.y = lerp(.16, -.03, tall); world.skyU.md.value.lerpVectors(m0, m1, e).normalize(); world.skyU.ms.value = lerp(lerp(3, 1.75, tall), 1, e);
  pxScale = H * renderer.getPixelRatio() / (2 * Math.tan(fov * Math.PI / 360));
}

// ---------------------------------------------------------------- loop
let last = performance.now(), hudN = 0;
function step(dt) {
  g.t += dt; const playing = g.mode === 'play'; twinkle.value = g.t; g.slowmo = damp(g.slowmo, 1, 3.2, dt); dt *= g.slowmo;
  if (g.mode === 'over') { g.overT += dt; if (!$('over').hidden && g.count < 1) { g.count = Math.min(1, g.count + dt / .9); $('oScore').textContent = fmt(g.score * (1 - (1 - g.count) ** 3)); } }
  g.dist = level.menu ? 0 : playing ? level.z0 - p.z : g.dist;
  const base = playing ? 27 + Math.min(25, g.dist * .0036) : 13; p.speed = damp(p.speed, p.rush > 0 ? base * 1.7 : base, playing ? 1.8 : 1.1, dt);
  if (playing) {
    if (mode === 'mouse') { p.tx = clamp(mx * 1.25, -1, 1) * 15; p.ty = 13.8 + clamp(my * 1.35, -1, 1) * 5.1; }
    else if (mode === 'keys') { const kx = keys.has('r') - keys.has('l'), ky = keys.has('u') - keys.has('d'); p.tx = clamp(p.tx + kx * 27 * dt, -15, 15); p.ty = clamp(p.ty + ky * 17 * dt, 9, 19); }
    g.cd -= dt; for (const k of ['rush', 'magnet', 'inv', 'roll', 'rollCd']) p[k] = Math.max(0, p[k] - dt); if (p.double > 0 && (p.double -= dt) <= 0) comboUi(); g.score += p.speed * dt * .5; did('dist', g.dist);
    if (best > 500 && !g.beat && g.score > best) { g.beat = 1; fireworks(10); banner('New best flight', 'Every point from here is a record', 3); audio.fx('goal'); }
  } else if (g.mode !== 'pause') { p.tx = Math.sin(g.t * .3) * 1.5; p.ty = (g.mode === 'over' && g.overT < 1.3 ? 9.6 : 13.5) + Math.sin(g.t * .5) * .5; p.rush = p.inv = 0; }
  // critically damped spring keeps steering silky at any frame rate
  const w = playing ? 9.5 : 1.6; for (const [a, v, t] of [['x', 'vx', 'tx'], ['y', 'vy', 'ty']]) { const d = p[a] - p[t], tmp = (p[v] + w * d) * dt, e = Math.exp(-w * dt); p[v] = (p[v] - w * tmp) * e; p[a] = p[t] + (d + tmp) * e; }
  p.z -= p.speed * dt;
  const R = sleigh.root; R.position.set(p.x, p.y, p.z); R.rotation.set(clamp(p.vy * .02, -.35, .35), clamp(-p.vx * .012, -.3, .3), clamp(-p.vx * .024, -.6, .6) - (p.roll > 0 ? p.rollDir * 6.2832 * (u => u * u * (3 - 2 * u))(1 - p.roll / .6) : 0), 'YXZ'); sleigh.animate(g.t, dt, p.speed, p.vx, p.vy);
  R.visible = !(p.inv > 0 && !calm && Math.sin(g.t * 38) > .35); const B = sleigh.bubble; B.visible = p.shield || p.rush > 0; if (B.visible) { B.material.uniforms.t.value = g.t; B.material.uniforms.a.value = p.shield ? 1 : .55; }
  glow.position.set(p.x, p.y + .4, p.z + 3.6);
  R.updateMatrixWorld(); trails.forEach((r, i) => { _v.set(i ? .84 : -.84, .05, 1.9).applyMatrix4(R.matrixWorld); r.update(_v.x, _v.y, _v.z); r.u.k.value = damp(r.u.k.value, p.rush > 0 ? 1.3 : .42, 4, dt); r.w = p.rush > 0 ? .13 : .045; });
  const n = (p.rush > 0 ? 90 : 26) * dt; for (let i = 0; i < Math.floor(n + Math.random()); i++) spark.emit(p.x + rand(-1, 1), p.y + rand(-.1, .9), p.z + 2, rand(-1.2, 1.2), rand(-1.5, .6), -p.speed * .55, rand(.5, 1.2), rand(.18, .55), 1.5, rand(.8, 1.2), .35, 1.5, .4);
  level.update(dt, p); level.aimUpdate(p, playing);
  if (level.ice) world.gU.ice.value.set(...level.ice); else world.gU.ice.value.set(1e6, 1e6);
  camera(dt); world.snowU.px.value = pxScale; world.update(dt, cam, p.x, p.z, p.rush); spark.update(dt, pxScale); puff.update(dt, pxScale); drawPops(dt); toast(dt); runFireworks(dt); audio.heat = playing ? clamp((g.mult - 1) / 5 + (p.rush > 0 ? .5 : 0), 0, 1) : 0; audio.rate = playing ? 1 + Math.min(.22, g.dist / 26000) + (p.rush > 0 ? .1 : 0) : 1;
  g.hurt = damp(g.hurt, 0, 3, dt); if (composer) { grade.uniforms.rush.value = damp(grade.uniforms.rush.value, p.rush > 0 && !calm ? 1 : 0, 6, dt); grade.uniforms.hurt.value = g.hurt; }
  if (bannerT > 0 && (bannerT -= dt) <= 0) cls('banner', 'on', false); if (tipT > 0 && (tipT -= dt) <= 0) cls('tip', 'on', false);
  if (playing && hudN++ % 2 === 0) { g.shown = Math.abs(g.score - g.shown) < 2 ? g.score : damp(g.shown, g.score, 14, dt * 2); $('score').textContent = fmt(g.shown); const m = p.rush > 0 ? p.rush / p.rushMax : g.meter; $('meter').style.transform = `scaleX(${m.toFixed(3)})`; cls('rushBox', 'ready', g.meter >= 1); cls('bRush', 'ready', g.meter >= 1); cls('bRoll', 'ready', p.rollCd <= 0); cls('fMag', 'on', p.magnet > 0); cls('fDbl', 'on', p.double > 0); cls('fShd', 'on', p.shield); }
}
function render() { if (composer) composer.render(); else renderer.render(scene, cam); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (g.mode === 'pause') return;
  step(clamp(raw, .001, .05)); render();
  if (gfx === 'auto' && raw < .5 && now > settle) { slow = raw > .0235 ? slow + raw : Math.max(0, slow - raw * .8); if (slow > 1.6 && tier > 0) { setTier(tier - 1); slow = 0; settle = now + 1500; } }
}
let settle = 0;
applyGfx(); opts(); rides(); step(.016);
Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1500))]).then(async () => {
  try { await renderer.compileAsync(scene, cam); } catch { /* compile on first draw instead */ }
  render(); $('load').classList.add('gone'); setTimeout(() => $('load').remove(), 900); show('menu', true); last = performance.now(); settle = last + 2500; requestAnimationFrame(frame);
});
// used by the automated play test
window.__sleigh = { g, p, level, world, start, drop, rush, step, render, setTier, over, ev, cam, meta, roll, openShop, renderer };
