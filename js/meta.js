// Progress that lasts between flights: the star bank, workshop upgrades and three rolling goals.
export const UPGRADES = [
  { k: 'heart', name: 'Thicker coat', note: 'One more heart', cost: [150, 500] },
  { k: 'rush', name: 'Carrot rations', note: 'Rush lasts 1.2 s longer', cost: [60, 140, 280, 500] },
  { k: 'magnet', name: 'Star bells', note: 'Stars reach you from farther away', cost: [50, 120, 240, 420] },
  { k: 'aim', name: 'Steady hands', note: 'Presents snap to chimneys from farther', cost: [80, 200, 400] },
  { k: 'roll', name: 'Loose reins', note: 'Barrel roll recharges faster', cost: [70, 180, 360] },
  { k: 'shield', name: 'Snow globe', note: 'Start every flight with a shield', cost: [400] }];

// run: must happen in a single flight; otherwise progress adds up across flights
export const GOALS = [
  { k: 'give', text: n => `Deliver ${n} presents`, base: 15, grow: 10, pay: 40 },
  { k: 'perfect', text: n => `Land ${n} perfect drops`, base: 8, grow: 6, pay: 50 },
  { k: 'stars', run: 1, text: n => `Collect ${n} stars in one flight`, base: 25, grow: 15, pay: 40 },
  { k: 'streak', run: 1, text: n => `Reach a streak of ${n}`, base: 6, grow: 3, pay: 50 },
  { k: 'dist', run: 1, text: n => `Fly ${n.toLocaleString('en-US')} m in one flight`, base: 900, grow: 500, pay: 45 },
  { k: 'bonk', text: n => `Bonk ${n} snowmen`, base: 4, grow: 3, pay: 50 },
  { k: 'bat', text: n => `Bat away ${n} snowballs with a roll`, base: 3, grow: 3, pay: 55 },
  { k: 'near', text: n => `Make ${n} close calls`, base: 5, grow: 4, pay: 45 },
  { k: 'train', text: n => `Load ${n} train wagons`, base: 3, grow: 3, pay: 60 },
  { k: 'boss', text: n => n > 1 ? `Melt Grumblefrost ${n} times` : 'Melt Old Grumblefrost', base: 1, grow: .34, pay: 120 }];

export class Meta {
  constructor(store) {
    this.store = store; const s = store.get('meta', {}) || {};
    this.bank = Math.max(0, s.bank | 0); this.up = {}; for (const u of UPGRADES) this.up[u.k] = Math.min(u.cost.length, Math.max(0, s.up?.[u.k] | 0));
    this.level = s.level || {}; this.goals = (Array.isArray(s.goals) ? s.goals : []).filter(g => GOALS.some(t => t.k === g.k) && g.n > 0).slice(0, 3); this.deal(['give', 'stars', 'near']);
  }
  save() { this.store.set('meta', { bank: this.bank, up: this.up, level: this.level, goals: this.goals }); }
  def(g) { return GOALS.find(t => t.k === g.k); }
  deal(first = []) {
    this.goals = this.goals.filter(g => !g.done);
    while (this.goals.length < 3) {
      const free = GOALS.filter(t => !this.goals.some(g => g.k === t.k) && t.k !== this.lastDone), t = free.find(t => first.includes(t.k) && !this.level[t.k]) || free[Math.random() * free.length | 0], l = this.level[t.k] || 0;
      this.goals.push({ k: t.k, n: Math.round(t.base + t.grow * l), have: 0, pay: t.pay + 15 * l });
    }
  }
  // Returns the goals this event completed.
  track(k, v = 1) {
    const out = [];
    for (const g of this.goals) if (g.k === k && !g.done) { g.have = this.def(g).run ? Math.max(g.have, v) : g.have + v; if (g.have >= g.n) { g.have = g.n; g.done = true; this.bank += g.pay; this.level[k] = (this.level[k] || 0) + 1; this.lastDone = k; out.push(g); this.save(); } }
    return out;
  }
  newRun() { this.deal(); for (const g of this.goals) if (this.def(g).run) g.have = 0; this.save(); }
  price(u) { return u.cost[this.up[u.k]]; }
  buy(u) { const c = this.price(u); if (c === undefined || c > this.bank) return false; this.bank -= c; this.up[u.k]++; this.save(); return true; }
}
