// All sound is synthesised: a music box, pads, bass and sleigh bells playing traditional carols.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const note = s => { if (s === '-') return 0; const m = /^([A-G])(#|b)?(\d)$/.exec(s); return 12 * (+m[3] + 1) + N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const tune = s => s.trim().split(/\s+/).map(x => { const [n, d] = x.split(':'); return [note(n), +(d || 1)]; });
const chords = s => s.trim().split(/\s+/);
const CH = { C: [48, 55, 64, 67], F: [53, 57, 60, 69], G: [43, 55, 59, 62], D: [50, 57, 62, 66], Dm: [50, 57, 62, 65], Am: [45, 57, 60, 64], Em: [52, 55, 59, 64], G7: [43, 53, 59, 62], Gm: [43, 55, 58, 62], Eb: [51, 55, 58, 63], F2: [41, 57, 60, 65], Cm: [48, 55, 60, 63] };
export const SONGS = {
  silent: { bpm: 84, beats: 3, soft: 1, mel: tune('G4:1.5 A4:.5 G4 E4:3 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 A4:2 A4 C5:1.5 B4:.5 A4 G4:1.5 A4:.5 G4 E4:3 D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:.5 D4 C4:3 -:3'), ch: chords('C C C C G G C C F F C C F F C C G G C C C G C C') },
  jingle: { bpm: 176, beats: 4, mel: tune('E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 E5 D5 D5 E5 D5:2 G5:2 E5 E5 E5:2 E5 E5 E5:2 E5 G5 C5:1.5 D5:.5 E5:4 F5 F5 F5:1.5 F5:.5 F5 E5 E5 E5:.5 E5:.5 G5 G5 F5 D5 C5:4'), ch: chords('C C C C F C D G C C C C F C G C') },
  halls: { bpm: 168, beats: 4, mel: tune('G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5 B4 C5:2 D5:1.5 E5:.5 F5 D5 E5:1.5 F5:.5 G5 D5 E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6 B5 A5 G5:2 G5:1.5 F5:.5 E5 D5 C5 D5 E5 C5 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5 D5 C5:2'), ch: chords('C C G C C C G C G C G G C C F C') },
  king: { bpm: 172, beats: 4, mel: tune('G4 G4 G4 A4 G4 G4 D4:2 E4 D4 E4 F#4 G4:2 G4:2 G4 G4 G4 A4 G4 G4 D4:2 E4 D4 E4 F#4 G4:2 G4:2 D5 C5 B4 A4 B4 A4 G4:2 E4 D4 E4 F#4 G4:2 G4:2 D4 D4 E4 F#4 G4 G4 A4:2 D5 C5 B4 A4 G4:2 C5:2 G4:4'), ch: chords('G G C G G G C G G G C G G D G C G') },
  bells: { bpm: 200, beats: 3, tense: 1, mel: tune('Bb4 A4:.5 Bb4:.5 G4 '.repeat(4) + 'Bb5 A5:.5 Bb5:.5 G5 '.repeat(4) + 'D5 C5:.5 D5:.5 Bb4 '.repeat(4) + 'D5 D5:.5 D5:.5 C5 Bb4 A4 G4 '.repeat(2)), ch: chords('Gm F2 Eb Dm Gm F2 Eb Dm Gm F2 Eb Dm Cm Dm Cm Dm') }
};

export class Audio {
  constructor() { this.ctx = null; this.music = true; this.sfx = true; this.song = null; this.want = 'silent'; this.rate = 1; this.heat = 0; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A();
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination);
    const len = c.sampleRate * 2.2 | 0, ir = c.createBuffer(2, len, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const rv = c.createConvolver(); rv.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; rv.connect(rg).connect(comp);
    this.mg = c.createGain(); this.mg.gain.value = this.music ? .5 : 0; this.mg.connect(comp); this.mg.connect(rv);
    this.sg = c.createGain(); this.sg.gain.value = this.sfx ? .8 : 0; this.sg.connect(comp); this.sg.connect(rv);
    this.nz = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // wind bed
    const w = c.createBufferSource(); w.buffer = this.nz; w.loop = true; this.wf = c.createBiquadFilter(); this.wf.type = 'bandpass'; this.wf.frequency.value = 380; this.wf.Q.value = .7; this.wg = c.createGain(); this.wg.gain.value = 0; w.connect(this.wf).connect(this.wg).connect(this.sg); w.start();
    this.play(this.want); setInterval(() => this.tick(), 60);
  }
  mute(kind, on) { this[kind] = on; const g = kind === 'music' ? this.mg : this.sg; if (g) g.gain.setTargetAtTime(on ? (kind === 'music' ? .5 : .8) : 0, this.ctx.currentTime, .05); }
  pause(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  wind(v) { if (this.wg) { this.wg.gain.setTargetAtTime(v * .16, this.ctx.currentTime, .3); this.wf.frequency.setTargetAtTime(280 + v * 500, this.ctx.currentTime, .3); } }
  play(k) { this.want = k; if (!this.ctx) return; this.song = SONGS[k]; this.key = k; const t = this.ctx.currentTime + .25; this.mt = this.bt = t; this.mi = this.bi = 0; }
  tick() {
    const c = this.ctx, s = this.song; if (!s || c.state !== 'running') return;
    const b = 60 / (s.bpm * this.rate), H = c.currentTime + .22;
    if (this.mt < c.currentTime - .5) this.mt = this.bt = c.currentTime + .05; // tab was asleep
    while (this.mt < H) {
      if (this.mi >= s.mel.length) { while (this.bt < this.mt - .01) this.beat(s, b); this.next(); return; }
      const [n, d] = s.mel[this.mi++]; if (n) { this.box(n + 12, this.mt, s.soft ? .17 : .15, s.soft ? 1.8 : 1); if (!s.soft) this.box(n, this.mt, .07, .7); } this.mt += d * b;
    }
    while (this.bt < H) this.beat(s, b);
  }
  beat(s, b) {
      const bar = Math.floor(this.bi / s.beats) % s.ch.length, bt = this.bi % s.beats, ch = CH[s.ch[bar]];
      if (bt === 0) { this.pad(ch, this.bt, b * s.beats, s.tense); this.bass(ch[0], this.bt, b * 1.5); }
      else if (bt === 2 && !s.soft) this.bass(ch[0] + 7, this.bt, b);
      if (s.soft) this.box(ch[1 + bt % 3] + 12, this.bt, .045, 1);
      else { this.jing(this.bt, bt % 2 ? .05 : .03); this.jing(this.bt + b / 2, .018); if (s.tense && bt === 0) this.boom(this.bt, .3); }
      if (!s.soft && this.heat > .3) { if (bt % 2 === 0) this.boom(this.bt, .22 + this.heat * .1); else this.noise(this.bt, .11, .05 + this.heat * .05, 1900, 'bandpass', this.mg); }
      if (!s.soft && this.heat > .6) for (const h of [0, .5]) this.box(ch[1 + (bt + h * 2) % 3] + 24, this.bt + b * h, .035, .3);
      this.bi++; this.bt += b;
  }
  next() { const L = ['jingle', 'halls', 'king'], i = L.indexOf(this.key), t = this.mt; if (i >= 0) { this.key = L[(i + 1) % 3]; this.song = SONGS[this.key]; } this.mi = this.bi = 0; this.mt = this.bt = t; }
  osc(type, f, t, dur, vol, out, f2, att = .004) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  noise(t, dur, vol, f, type, out, f2) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), q = c.createBiquadFilter(); s.buffer = this.nz; q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(q).connect(g).connect(out); s.start(t, Math.random() * .4); s.stop(t + dur + .02);
  }
  box(m, t, v, d) { const f = 440 * 2 ** ((m - 69) / 12); this.osc('sine', f, t, d, v, this.mg); this.osc('sine', f * 3.01, t, d * .35, v * .28, this.mg); this.osc('triangle', f * 2, t, d * .5, v * .16, this.mg); }
  pad(ch, t, d, tense) { for (const m of ch.slice(1)) this.osc(tense ? 'sawtooth' : 'triangle', 440 * 2 ** ((m - 69) / 12), t, d * 1.15, tense ? .02 : .042, this.mg, 0, .12); }
  bass(m, t, d) { this.osc('triangle', 440 * 2 ** ((m - 12 * (m > 47) - 69) / 12), t, d, .19, this.mg, 0, .012); }
  jing(t, v) { this.noise(t, .09, v, 7800, 'highpass', this.mg); this.osc('square', 5200 + Math.random() * 500, t, .05, v * .08, this.mg); }
  boom(t, v) { this.osc('sine', 110, t, .3, v, this.mg, 42); }
  fx(k, a = 0) {
    if (!this.ctx || !this.sfx) return; const t = this.ctx.currentTime, o = this.sg, S = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], hz = m => 440 * 2 ** ((m - 69) / 12);
    if (k === 'star') { const f = hz(84 + S[a % 11]); this.osc('sine', f, t, .28, .12, o); this.osc('sine', f * 2, t + .03, .22, .05, o); }
    if (k === 'drop') { this.noise(t, .18, .16, 1400, 'bandpass', o, 380); this.osc('sine', 520, t, .16, .1, o, 210); }
    if (k === 'deliver') { const r = 72 + S[Math.min(a, 7)]; [0, 4, 7, 12].forEach((i, j) => this.osc('triangle', hz(r + i), t + j * .055, .5, .13, o)); this.jing(t, .12); }
    if (k === 'miss') { this.noise(t, .22, .22, 700, 'lowpass', o, 180); }
    if (k === 'hit') { this.noise(t, .4, .5, 1600, 'lowpass', o, 160); this.osc('triangle', 210, t, .4, .35, o, 60); [0, .05, .1].forEach(d => this.jing(t + d, .12)); }
    if (k === 'throw') { this.noise(t, .25, .13, 500, 'bandpass', o, 1500); }
    if (k === 'bonk') { this.noise(t, .2, .35, 900, 'lowpass', o, 250); this.osc('sine', 330, t, .18, .2, o, 640); }
    if (k === 'power') { [0, 5, 9, 12, 17].forEach((i, j) => this.osc('triangle', hz(69 + i), t + j * .06, .4, .14, o)); }
    if (k === 'rush') { this.noise(t, 1.1, .3, 300, 'bandpass', o, 3800); [0, 7, 12, 16, 19, 24].forEach((i, j) => this.osc('triangle', hz(60 + i), t + j * .05, .6, .12, o)); }
    if (k === 'boss') { this.osc('sawtooth', 70, t, 1.2, .25, o, 44); this.noise(t, 1, .4, 300, 'lowpass', o, 90); }
    if (k === 'over') { [67, 64, 60, 55].forEach((m, j) => this.osc('triangle', hz(m), t + j * .2, .9, .16, o)); }
    if (k === 'roll') this.noise(t, .42, .3, 420, 'bandpass', o, 2600);
    if (k === 'bat') { this.osc('triangle', 300, t, .2, .3, o, 900); this.noise(t, .16, .35, 1800, 'bandpass', o); this.osc('sine', 1568, t + .04, .4, .12, o); }
    if (k === 'near') { this.noise(t, .3, .2, 2400, 'bandpass', o, 700); this.osc('sine', 1175, t, .22, .08, o); }
    if (k === 'whistle') for (const [d, l] of [[0, .28], [.36, .7]]) for (const f of [523, 659, 784]) { this.osc('triangle', f, t + d, l, .07, o, f * .97, .05); }
    if (k === 'boomer') { this.osc('sine', 150, t, .5, .22, o, 40); this.noise(t, .9, .16, 3400, 'bandpass', o, 900); }
    if (k === 'gate') [0, 4, 7, 11, 12, 16, 19].forEach((i, j) => this.osc('sine', hz(72 + i), t + j * .045, .9, .08, o));
    if (k === 'goal') [0, 4, 7, 12, 16].forEach((i, j) => { this.osc('triangle', hz(67 + i), t + j * .09, .5, .13, o); this.jing(t + j * .09, .08); });
    if (k === 'buy') { [0, 7, 12].forEach((i, j) => this.osc('triangle', hz(76 + i), t + j * .07, .4, .13, o)); this.jing(t, .15); }
    if (k === 'ui') { this.osc('sine', 880, t, .12, .08, o); }
  }
}
