// 다리 건설 계산. 길이는 칸, 길의 높이가 y = 0, 위로 갈수록 y가 커진다. 화면 없이도 돌아가 단계 점검에 그대로 쓴다.
// 이음매는 자유롭게 돌고, 막대는 당기거나 누르는 힘만 받는다. 그래서 세모가 아니면 찌그러진다. 눌리는 막대는 길수록 쉽게 꺾인다
export const DT = 1 / 960, G = 10, MIN = .4;
// max 한 번에 놓는 길이, k 늘어나는 정도, t·c 견디는 당김·눌림, m 한 칸 무게, cost 한 칸 값
export const MAT = { road: { max: 1.5, k: 6000, t: 90, c: 90, m: .25, cost: 0 }, wood: { max: 2, k: 6000, t: 95, c: 95, m: .15, cost: 1 }, steel: { max: 2, k: 12000, t: 200, c: 200, m: .4, cost: 3 }, rope: { max: 5, k: 5000, t: 110, c: 0, m: .03, cost: .5 } };
export const key = (x, y) => x.toFixed(2) + ',' + y.toFixed(2), len = b => Math.hypot(b[2] - b[0], b[3] - b[1]);
export const spent = bars => bars.reduce((s, b) => s + MAT[b[4]].cost * len(b), 0);
const WAIT = .9, GAP = .6, SAG = .4, STEEP = .4, FROM = -1.3; // 첫 차가 떠나기 전, 다음 손님 사이, 길이 처져도 되는 깊이, 오를 수 있는 기울기, 차가 기다리는 자리

export class Sim {
  constructor(level, bars, opt = {}) {
    Object.assign(this, { level, t: 0, N: [], id: {}, ev: [], first: null, fail: '', k: 0, lt: -WAIT, quiet: !!opt.quiet, sag: 0, cars: [], after: 0 });
    const on = (list, x, y) => list?.some(a => key(...a) === key(x, y));
    const nd = (x, y) => this.id[key(x, y)] ??= this.N.push({ x, y, x0: x, y0: y, vx: 0, vy: 0, m: .1, fix: on(level.anchors, x, y), slide: on(level.slide, x, y) }) - 1;
    const add = (b, i) => { const p = MAT[b[4]], a = nd(b[0], b[1]), c = nd(b[2], b[3]), L = len(b); this.N[a].m += p.m * L / 2; this.N[c].m += p.m * L / 2; return { i, a, c, L, p, type: b[4], cap: p.c / Math.max(1, (L / 1.2) ** 2), now: 0, peak: 0, f: 0, dead: 0 }; };
    this.base = (level.base || []).map(b => add(b, -1)); this.bars = bars.map(add); this.B = [...this.base, ...this.bars]; this.roads = this.base.filter(b => b.type === 'road'); this.goal = (level.goal || []).map(g => nd(...g));
  }
  get load() { return this.level.loads[this.k]; }
  // 길 위의 높이. 길 밖은 땅(0), 끊어진 곳은 null
  ground(x) {
    const { x0, x1 } = this.level; if (x <= x0 || x >= x1) return { y: 0, s: 0 };
    for (const b of this.roads) { if (b.dead) continue; const P = this.N[b.a], Q = this.N[b.c], lo = P.x < Q.x ? P : Q, hi = lo === P ? Q : P; if (x >= lo.x && x <= hi.x && hi.x - lo.x > .05) { const u = (x - lo.x) / (hi.x - lo.x); return { y: lo.y + (hi.y - lo.y) * u, s: (hi.y - lo.y) / (hi.x - lo.x), lo, hi, u }; } }
    return x > x1 - .3 && this.roads.every(b => !b.dead) ? { y: 0, s: 0 } : null;
  }
  lose(why) { if (this.fail || this.quiet) return; this.fail = why; this.ev.push(['fail', why]); }
  drive(q, i, now) { // 차: 바퀴마다 무게가 길을 누른다. 길이 끊기면 바퀴가 그대로 떨어진다
    const car = this.cars[i] ||= { q, x: q.from ?? FROM, w: q.axles.map(a => ({ x: (q.from ?? FROM) + a[0], y: 0, vx: 0, vy: 0 })), free: false }, stop = q.stop ?? 1e9;
    if (now) car.x = Math.min(stop, car.x + (this.fail ? car.slip || 0 : q.v) * DT); if (this.fail && !car.free) car.slip = (car.slip ?? q.v) * .999;
    if (!car.free) car.w.forEach((w, j) => { const x = car.x + q.axles[j][0], h = this.ground(x); if (!h) { car.free = true; this.lose('fall'); return; } w.vx = (x - w.x) / DT; w.vy = (h.y - w.y) / DT; w.x = x; w.y = h.y;
      if (h.lo) { const f = q.axles[j][1] * G; h.lo.fy -= f * (1 - h.u); h.hi.fy -= f * h.u; h.lo.e += f / G * (1 - h.u); h.hi.e += f / G * h.u; if (Math.abs(h.s) > STEEP) this.lose('steep'); } });
    if (car.free) { if (!car.cut) { car.cut = 1; for (const w of car.w) { w.vx = Math.min(1.5, Math.max(-1.5, w.vx)); w.vy = Math.max(-2, Math.min(1, w.vy)); } }
      const L = this.level, fl = L.floor; for (const w of car.w) { w.vy -= G * DT; w.x += w.vx * DT; w.y += w.vy * DT; if (w.x <= L.x0 || w.x >= L.x1) { if (w.y < 0 && w.y > -.3) { w.y = 0; w.vy = 0; } else if (w.y < 0) w.x = Math.min(L.x1 - .01, Math.max(L.x0 + .01, w.x)); } if (w.y < fl) { w.y = fl; if (!car.hit) { car.hit = 1; this.ev.push(['splash', w.x, fl]); } w.vy *= -.1; w.vx *= .98; } }
      for (let n = 0; n < 2; n++) for (let j = 1; j < car.w.length; j++) { const a = car.w[j - 1], b = car.w[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1e-6, d = (l - Math.abs(q.axles[j][0] - q.axles[j - 1][0])) / l / 2; a.x += dx * d; a.y += dy * d; b.x -= dx * d; b.y -= dy * d; } }
    return q.stop != null ? car.x >= stop : car.x + q.axles.at(-1)[0] > this.level.x1 + 1;
  }
  step() {
    const { N, B, t, level } = this, g = G * Math.min(1, t); for (const n of N) { n.fx = 0; n.fy = -g * n.m; n.e = 0; }
    if (!this.quiet) { this.lt += DT; let over = false;
      for (let i = 0; i <= this.k && i < level.loads.length; i++) { const q = level.loads[i], now = i < this.k ? q.stop == null : this.lt > 0; if (q.axles) { const end = this.drive(q, i, now); if (i === this.k && end) { this.held = (this.held || 0) + DT; over = this.held > (q.hold || 0); } } }
      if (level.goal) { const q = level.loads.slice(0, this.k + 1), u = Math.min(1, Math.max(0, this.lt) / (this.load?.ramp || 2)); this.put = q.reduce((s, l, i) => s + (i < this.k ? l.put : l.put * u), 0); const all = level.loads[0].put; this.goal.forEach(i => { N[i].fy -= this.put * G; N[i].fx += (level.wind || 0) * this.put / all / this.goal.length; N[i].e += this.put; }); if (this.load && this.lt > this.load.ramp + this.load.hold) over = true; }
      if (over && !this.fail) { this.k++; this.lt = -GAP; this.held = 0; if (this.k === 1) { this.pass = true; this.ev.push(['pass']); } if (this.k >= level.loads.length) { this.calm = this.done = true; } } }
    for (const b of B) { if (b.dead) continue; const P = N[b.a], Q = N[b.c], dx = Q.x - P.x, dy = Q.y - P.y, l = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / l, uy = dy / l, p = b.p; let f = p.k * (l - b.L) / b.L; if (!p.c && f < 0) f = 0;
      const s = f >= 0 ? f / p.t : -f / b.cap; b.f = f; b.now += (s - b.now) * .03; if (s > b.peak) b.peak = s;
      if (s > (this.fail ? .7 : 1) && t > .3 && !this.quiet) { b.dead = 1; if (this.first === null) this.first = { i: b.i, type: b.type, push: f < 0, L: b.L }; this.ev.push(['break', b]); continue; }
      f += 12 * ((Q.vx - P.vx) * ux + (Q.vy - P.vy) * uy); P.fx += f * ux; P.fy += f * uy; Q.fx -= f * ux; Q.fy -= f * uy; }
    for (const n of N) { if (n.fix && !n.slide) continue; const m = n.m + n.e; n.vx = (n.vx + n.fx / m * DT) * .9985; n.vy = (n.vy + n.fy / m * DT) * .9985; n.x += n.vx * DT; if (n.slide) n.vy = 0; else n.y += n.vy * DT;
      if (n.y < level.floor) { n.y = level.floor; n.vy *= -.1; n.vx *= .97; if (this.fail && !n.hit) { n.hit = 1; this.ev.push(['dust', n.x, n.y]); } } if (level.x1 != null && n.y < -.1 && !n.fix) n.x = Math.min(level.x1, Math.max(level.x0, n.x)); }
    if (t > 1.2 || this.quiet) { for (const b of this.roads) for (const i of [b.a, b.c]) { const d = N[i].y0 - N[i].y; if (d > this.sag) this.sag = d; if (d > SAG) this.lose('sag'); } for (const i of this.goal) { const d = Math.hypot(N[i].x - N[i].x0, N[i].y - N[i].y0); if (d > this.sag) this.sag = d; if (d > .8) this.lose('fall'); } }
    this.t += DT; if (this.fail && (this.after += DT) > 2.6) this.done = true;
  }
  run(all = true) { while (!this.done && !this.fail && (all || !this.pass) && this.t < 60) this.step(); return this; }
}

// 놓을 수 있는 막대인지. 안 되면 까닭을 돌려준다
export function refuse(level, bars, b) {
  const L = len(b), p = MAT[b[4]]; if (L < MIN - 1e-6) return 'short'; if (L > p.max + .011) return 'long';
  for (let i = 0; i <= 24; i++) { const x = b[0] + (b[2] - b[0]) * i / 24, y = b[1] + (b[3] - b[1]) * i / 24; if (level.land.some(([a, c, d, e]) => x > a + .03 && x < d - .03 && y > c + .03 && y < e - .03)) return 'land'; if (level.clear?.some(([a, c, d, e]) => x > a && x < d && y > c && y < e)) return 'clear'; }
  if (b[3] > level.top || b[1] > level.top) return 'high';
  if (level.max?.[b[4]] && bars.filter(e => e[4] === b[4]).length >= level.max[b[4]]) return 'count';
  // 겹쳐 쌓기: 같은 자리이거나, 한 이음매에서 거의 같은 쪽으로 뻗거나, 나란히 포개지는 막대
  for (const e of [...(level.base || []), ...bars]) { const a1 = Math.atan2(b[3] - b[1], b[2] - b[0]), a2 = Math.atan2(e[3] - e[1], e[2] - e[0]); let d = Math.abs(a1 - a2) % Math.PI; d = Math.min(d, Math.PI - d); if (d > .09) continue;
    const ux = Math.cos(a2), uy = Math.sin(a2), s = [0, 2].map(i => [(b[i] - e[0]) * ux + (b[i + 1] - e[1]) * uy, -(b[i] - e[0]) * uy + (b[i + 1] - e[1]) * ux]); const lo = Math.max(0, Math.min(s[0][0], s[1][0])), hi = Math.min(len(e), Math.max(s[0][0], s[1][0])); if (hi - lo > .25 && Math.abs((s[0][1] + s[1][1]) / 2) < .1) return 'twin'; }
  return '';
}
export const linked = (level, bars) => { const s = new Set((level.anchors || []).map(a => key(...a))), all = [...(level.base || []), ...bars]; for (let go = true; go;) { go = false; for (const b of all) { const a = key(b[0], b[1]), c = key(b[2], b[3]); if (s.has(a) !== s.has(c)) { s.add(a); s.add(c); go = true; } } } return b => s.has(key(b[0], b[1])); };
// 별: 통과, 돈 남기기, 더 무거운 손님까지
export const stars = (level, bars, sim) => sim.pass ? [1, +(level.money - spent(bars) >= level.save - 1e-6), +!!sim.calm] : [0, 0, 0];
