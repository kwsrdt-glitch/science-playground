// 다리 건설 계산. 길이는 칸, 길의 높이가 y = 0, 위로 갈수록 y가 커진다. 화면 없이도 돌아가 단계 점검에 그대로 쓴다.
// 이음매는 자유롭게 돌고, 막대는 당기거나 누르는 힘만 받는다. 그래서 세모가 아니면 찌그러진다. 눌리는 막대는 길수록 쉽게 꺾인다
export const DT = 1 / 960, G = 10, MIN = .4;
// max 한 번에 놓는 길이, k 늘어나는 정도, t·c 견디는 당김·눌림, m 한 칸 무게, cost 한 칸 값
export const MAT = { road: { max: 1.5, k: 6000, t: 90, c: 90, m: .25, cost: 0 }, wood: { max: 2, k: 6000, t: 95, c: 95, m: .15, cost: 1 }, steel: { max: 2, k: 12000, t: 200, c: 200, m: .4, cost: 3 }, rope: { max: 5, k: 5000, t: 110, c: 0, m: .03, cost: .5 },
  ball: { max: 0, k: 0, t: 1, c: 1, m: 0, cost: 0, w: 1 } }; // ball 이음매에 매다는 쇠공(길이 없음, 무게 w)
export const key = (x, y) => x.toFixed(2) + ',' + y.toFixed(2), len = b => Math.hypot(b[2] - b[0], b[3] - b[1]);
export const spent = bars => bars.reduce((s, b) => s + MAT[b[4]].cost * len(b), 0);
const WAIT = .9, GAP = .6, SAG = .4, STEEP = .4, FROM = -1.3; // 첫 차가 떠나기 전, 다음 손님 사이, 길이 처져도 되는 깊이, 오를 수 있는 기울기, 차가 기다리는 자리

export class Sim {
  constructor(level, bars, opt = {}) {
    Object.assign(this, { level, t: 0, N: [], id: {}, ev: [], first: null, fail: '', k: 0, lt: -WAIT, quiet: !!opt.quiet, sag: 0, cars: [], after: 0 });
    const on = (list, x, y) => list?.some(a => key(...a) === key(x, y));
    const nd = (x, y) => this.id[key(x, y)] ??= this.N.push({ x, y, x0: x, y0: y, vx: 0, vy: 0, m: .1, fix: on(level.anchors, x, y), slide: on(level.slide, x, y) }) - 1;
    const add = (b, i) => { const p = b[4] === 'rope' && level.soft ? { ...MAT.rope, k: level.soft } : MAT[b[4]]; if (p.w) { this.N[nd(b[0], b[1])].m += p.w; return { i, dead: 0, ball: 1, now: 0, peak: 0, a: nd(b[0], b[1]), c: nd(b[0], b[1]), type: b[4] }; } const a = nd(b[0], b[1]), c = nd(b[2], b[3]), L = len(b); this.N[a].m += p.m * L / 2; this.N[c].m += p.m * L / 2; return { i, at: b, lane: +(level.lane != null && b[1] === level.lane && b[3] === level.lane), a, c, L, p, type: b[4], cap: (b[4] === 'road' ? level.hard || 1 : 1) * p.c / Math.max(1, (L / 1.2) ** 2), ten: p.t * (b[4] === 'road' ? level.hard || 1 : 1), now: 0, peak: 0, f: 0, dead: 0 }; };
    // 쇠공이 오는 단계에서는 줄을 여러 마디로 나누어 휘게 한다
    const soft = level.loads.some(l => l.ball), chain = (b, i) => { const n = Math.ceil(len(b) / .6); if (!soft || b[4] !== 'rope' || n < 2) return add(b, i); const seg = Array.from({ length: n }, (_, j) => { const at = u => [b[0] + (b[2] - b[0]) * u, b[1] + (b[3] - b[1]) * u].map((v, k) => u === 0 || u === 1 ? v : v + 1e-4 * (i + 1)), s = add([...at(j / n), ...at((j + 1) / n), 'rope'], i); s.at = b; return s; });
      return { i, seg, a: seg[0].a, c: seg.at(-1).c, type: 'rope', at: b, get now() { return Math.max(...seg.map(s => s.now)); }, get peak() { return Math.max(...seg.map(s => s.peak)); }, get dead() { return +seg.some(s => s.dead); } }; };
    this.base = (level.base || []).map(b => add(b, -1)); this.bars = bars.map(chain); this.B = [...this.base, ...this.bars].flatMap(b => b.seg || b).filter(b => !b.ball); this.roads = this.B.filter(b => b.type === 'road'); this.balls = []; this.goal = (level.goal || []).map(g => nd(...g));
  }
  get load() { return this.level.loads[this.k]; }
  // 길 위의 높이. 길 밖은 땅, 끊어진 곳은 null. 길이 여러 겹이면 차에 가장 가까운 길
  ground(x, lane = 0, near = 0) {
    const { x0, x1 } = this.level, land = lane ? this.level.lane : 0; if (x <= x0 || x >= x1) return { y: x >= x1 && !lane && this.level.y1 || land, s: 0 }; let best = null, m = 1e9;
    for (const b of this.roads) { if (b.dead || b.lane !== lane) continue; const P = this.N[b.a], Q = this.N[b.c], lo = P.x < Q.x ? P : Q, hi = lo === P ? Q : P; if (x >= lo.x && x <= hi.x && hi.x - lo.x > .05) { const u = (x - lo.x) / (hi.x - lo.x), y = lo.y + (hi.y - lo.y) * u, d = Math.abs(y - near); if (d < m) { m = d; best = { y, s: (hi.y - lo.y) / (hi.x - lo.x), lo, hi, u }; } } }
    return best || ((x > x1 - .3 || x < x0 + .3) && !this.level.own && this.roads.every(b => !b.dead) ? { y: land, s: 0 } : null);
  }
  lose(why) { if (this.fail || this.quiet || this.level.reverse === this.k && why !== 'fall') return; this.fail = why; if (this.level.reverse === this.k) { this.pass = this.trap = true; const c = this.cars[this.k]; this.calm = !!c && c.x > this.level.spot[0] && c.x < this.level.spot[1]; this.ev.push(['trap']); } else this.ev.push(['fail', why]); }
  drive(q, i, now) { // 차: 바퀴마다 무게가 길을 누른다. 길이 끊기면 바퀴가 그대로 떨어진다
    const car = this.cars[i] ||= { q, x: q.from ?? FROM, w: q.axles.map(a => ({ x: (q.from ?? FROM) + a[0], y: q.lane ? this.level.lane : 0, vx: 0, vy: 0 })), free: false }, stop = q.stop ?? 1e9;
    if (now) car.x = Math.min(stop, car.x + (this.fail ? car.slip || 0 : q.v) * DT); if (this.fail && !car.free) car.slip = (car.slip ?? q.v) * .999;
    if (!car.free) car.w.forEach((w, j) => { const x = car.x + q.axles[j][0], h = this.ground(x, q.lane, w.y);
      if (q.fly && !this.fail && (!h || w.air)) { if (!w.air) { w.air = 1; this.flew = 1; } w.vx = q.v; w.vy -= G * DT; w.x = x; w.y += w.vy * DT; if (!h || w.y > h.y) { if (w.y < -1) { car.free = true; this.lose('short'); } return; } if (h.y - w.y > .2) { car.free = true; this.lose('short'); return; } w.air = 0; if (!j) this.ev.push(['land', x, h.y]); }
      if (!h) { car.free = true; this.lose('fall'); return; } w.vx = (x - w.x) / DT; w.vy = q.fly ? h.s * q.v : (h.y - w.y) / DT; w.x = x; w.y = h.y;
      if (h.lo) { const f = q.axles[j][1] * G * (q.hop && this.held ? Math.max(0, 1 + q.hop[1] * Math.sin(6.2832 * q.hop[0] * this.held)) : 1); h.lo.fy -= f * (1 - h.u); h.hi.fy -= f * h.u; h.lo.e += f / G * (1 - h.u); h.hi.e += f / G * h.u; if (Math.abs(h.s) > (this.level.steep || STEEP)) this.lose('steep'); } });
    if (car.free) { if (!car.cut) { car.cut = 1; for (const w of car.w) { w.vx = Math.min(1.5, Math.max(-1.5, w.vx)); w.vy = Math.max(-2, Math.min(1, w.vy)); } }
      const L = this.level, fl = L.floor; for (const w of car.w) { w.vy -= G * DT; w.x += w.vx * DT; w.y += w.vy * DT; if (w.x <= L.x0 || w.x >= L.x1) { if (w.y < 0 && w.y > -.3) { w.y = 0; w.vy = 0; } else if (w.y < 0) w.x = Math.min(L.x1 - .01, Math.max(L.x0 + .01, w.x)); } if (w.y < fl) { w.y = fl; if (!car.hit) { car.hit = 1; this.ev.push(['splash', w.x, fl]); } w.vy *= -.1; w.vx *= .98; } }
      for (let n = 0; n < 2; n++) for (let j = 1; j < car.w.length; j++) { const a = car.w[j - 1], b = car.w[j], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1e-6, d = (l - Math.abs(q.axles[j][0] - q.axles[j - 1][0])) / l / 2; a.x += dx * d; a.y += dy * d; b.x -= dx * d; b.y -= dy * d; } }
    return q.stop != null ? car.x >= stop : car.x + q.axles.at(-1)[0] > this.level.x1 + 1;
  }
  crossed() { this.fail = 'crossed'; this.ev.push(['fail', 'crossed']); }
  // 쇠공: 막대와 땅에 부딪친다. 막대가 받은 힘은 양 끝 이음매로 나뉜다
  roll(o, now) {
    if (!now && !o.on) return; o.on = 1; o.t = (o.t || 0) + DT; let fx = 0, fy = -G * o.m; const hit = (px, py, A, C, u, b) => { let dx = o.x - px, dy = o.y - py, d = Math.hypot(dx, dy) || 1e-6; if (d >= o.r) return; dx /= d; dy /= d; const vx = A ? A.vx * (1 - u) + C.vx * u : 0, vy = A ? A.vy * (1 - u) + C.vy * u : 0, f = Math.max(0, 5000 * (o.r - d) - 14 * ((o.vx - vx) * dx + (o.vy - vy) * dy)); fx += f * dx; fy += f * dy; if (A) { A.fx -= f * dx * (1 - u); A.fy -= f * dy * (1 - u); C.fx -= f * dx * u; C.fy -= f * dy * u; if (b.p.c && f * u * (1 - u) * b.L > (b.type === 'steel' ? 70 : 30)) { b.dead = 1; this.first ??= { at: b.at, i: b.i, type: b.type, bend: true, L: b.L }; this.ev.push(['break', b]); } if (!o.touch) { o.touch = 1; this.ev.push(['hit', px, py]); } } };
    for (const b of this.B) { if (b.dead) continue; const A = this.N[b.a], C = this.N[b.c], dx = C.x - A.x, dy = C.y - A.y, u = Math.max(0, Math.min(1, ((o.x - A.x) * dx + (o.y - A.y) * dy) / (dx * dx + dy * dy || 1))); hit(A.x + dx * u, A.y + dy * u, A, C, u, b); }
    for (const [a, b, c, d] of this.level.land) hit(Math.max(a, Math.min(c, o.x)), Math.max(b, Math.min(d, o.y)));
    o.vx += fx / o.m * DT; o.vy += fy / o.m * DT; o.x += o.vx * DT; o.y += o.vy * DT;
    if (o.y < this.level.floor + o.r) { o.y = this.level.floor + o.r; o.vy = Math.abs(o.vy) * .2; if (!o.down) { o.down = 1; this.ev.push(['splash', o.x, this.level.floor]); } }
  }
  step() {
    const { N, B, t, level } = this, g = G * Math.min(1, t); for (const n of N) { n.fx = 0; n.fy = -g * n.m; n.e = 0; }
    if (!this.quiet) { this.lt += DT; let over = false; const q0 = this.load;
      const sh = level.quake; this.shift = 0; if (sh) { const q = level.loads[this.k]; this.qt = (this.qt || 0) + (this.lt > 0 && q?.shake ? DT : 0); this.shift = q?.shake && this.lt > 0 ? q.shake * Math.min(1, this.lt) * Math.sin(6.2832 * sh * this.qt) : 0; for (const n of N) if (n.fix) { const x = n.x0 + this.shift; n.vx = (x - n.x) / DT; if (!n.slide) n.x = x; } }
      for (let i = 0; i <= this.k && i < level.loads.length; i++) { const q = level.loads[i], now = i < this.k ? q.stop == null : this.lt > 0; if (q.axles) { const end = this.drive(q, i, now); if (i === this.k && end) { this.held = (this.held || 0) + DT; over = this.held > (q.hold || 0); } } }
      if (q0?.ball) { const o = this.balls[this.k] ||= { ...q0.ball, vx: q0.ball.vx || 0, vy: q0.ball.vy || 0 }; }
      this.balls.forEach((o, i) => { this.roll(o, this.lt > 0 || i < this.k); if (i !== this.k || this.fail) return; if (level.bin) { const [a, b, c, d] = level.bin; if (o.x > a && o.x < c && o.y > b && o.y < d) over = true; else if (o.y < level.low || this.lt > 11) this.lose('miss'); } else if (o.y < level.low) this.lose('miss'); else if (this.lt > q0.hold) over = true; });
      if (q0?.rest && this.lt > q0.rest) over = true;
      if (level.goal) { const q = level.loads.slice(0, this.k + 1), u = Math.min(1, Math.max(0, this.lt) / (this.load?.ramp || 2)); this.put = q.reduce((s, l, i) => s + (l.put || 0) * (i < this.k ? 1 : u), 0); const all = level.loads[0].put || 1; this.goal.forEach(i => { N[i].fy -= this.put * G; N[i].fx += (level.wind || 0) * this.put / all / this.goal.length; N[i].e += this.put; }); if (q0?.put && this.lt > q0.ramp + q0.hold) over = true; }
      if (over && !this.fail && level.reverse === this.k) this.crossed(); else if (over && !this.fail) { this.k++; this.lt = -GAP; this.held = 0; if (this.k === (level.need || 1) && level.reverse == null) { this.pass = true; this.ev.push(['pass']); } if (this.k >= level.loads.length) { this.calm = this.done = true; } } }
    for (const b of B) { if (b.dead) continue; const P = N[b.a], Q = N[b.c], dx = Q.x - P.x, dy = Q.y - P.y, l = Math.sqrt(dx * dx + dy * dy) || 1e-6, ux = dx / l, uy = dy / l, p = b.p; let f = p.k * (l - b.L) / b.L; if (!p.c && f < 0) f = 0;
      const s = f >= 0 ? f / b.ten : -f / b.cap; b.f = f; b.now += (s - b.now) * .03; if (s > b.peak) { b.peak = s; b.push = f < 0; }
      if (s > (this.fail ? .7 : 1) && t > .3 && !this.quiet) { b.dead = 1; if (this.first === null) this.first = { at: b.at, i: b.i, type: b.type, push: f < 0, L: b.L }; this.ev.push(['break', b]); continue; }
      f += 12 * ((Q.vx - P.vx) * ux + (Q.vy - P.vy) * uy); P.fx += f * ux; P.fy += f * uy; Q.fx -= f * ux; Q.fy -= f * uy; }
    for (const n of N) { if (n.fix && !n.slide) continue; const m = n.m + n.e; n.vx = (n.vx + n.fx / m * DT) * .9985; n.vy = (n.vy + n.fy / m * DT) * .9985; n.x += n.vx * DT; if (n.slide) n.vy = 0; else n.y += n.vy * DT;
      if (n.y < level.floor) { n.y = level.floor; n.vy *= -.1; n.vx *= .97; if (this.fail && !n.hit) { n.hit = 1; this.ev.push(['dust', n.x, n.y]); } } if (level.x1 != null && n.y < -.1 && !n.fix) n.x = Math.min(level.x1, Math.max(level.x0, n.x)); }
    if (t > 1.2 || this.quiet) { for (const b of this.roads) for (const i of [b.a, b.c]) { const d = N[i].y0 - N[i].y; if (d > this.sag) this.sag = d; if (d > SAG) this.lose('sag'); } for (const i of this.goal) { const d = Math.hypot(N[i].x - N[i].x0, N[i].y - N[i].y0); if (d > this.sag) this.sag = d; if (d > (level.tilt || .8)) this.lose('fall'); } }
    this.t += DT; if (this.fail && (this.after += DT) > 2.6) this.done = true;
  }
  run(all = true) { while (!this.done && !this.fail && (all || !this.pass) && this.t < 60) this.step(); return this; }
}

// 놓을 수 있는 막대인지. 안 되면 까닭을 돌려준다
export function refuse(level, bars, b) {
  const L = len(b), p = MAT[b[4]]; if (p.w) return bars.filter(e => e[4] === b[4]).length >= (level.max?.[b[4]] ?? 9) ? 'count' : bars.some(e => e[4] === b[4] && e[0] === b[0] && e[1] === b[1]) ? 'twin' : ''; if (L < MIN - 1e-6) return 'short'; if (L > p.max + .011) return 'long';
  for (let i = 0; i <= 24; i++) { const x = b[0] + (b[2] - b[0]) * i / 24, y = b[1] + (b[3] - b[1]) * i / 24; if (level.land.some(([a, c, d, e]) => x > a + .03 && x < d - .03 && y > c + .03 && y < e - .03)) return 'land'; if (level.clear?.some(([a, c, d, e]) => x > a && x < d && y > c && y < e)) return 'clear'; }
  if (b[3] > level.top || b[1] > level.top) return 'high';
  if (level.max?.[b[4]] && bars.filter(e => e[4] === b[4]).length >= level.max[b[4]]) return 'count';
  // 겹쳐 쌓기: 같은 자리이거나, 한 이음매에서 거의 같은 쪽으로 뻗거나, 나란히 포개지는 막대
  for (const e of [...(level.base || []), ...bars]) { if (e[4] === 'ball') continue; const a1 = Math.atan2(b[3] - b[1], b[2] - b[0]), a2 = Math.atan2(e[3] - e[1], e[2] - e[0]); let d = Math.abs(a1 - a2) % Math.PI; d = Math.min(d, Math.PI - d); if (d > .09) continue;
    const ux = Math.cos(a2), uy = Math.sin(a2), s = [0, 2].map(i => [(b[i] - e[0]) * ux + (b[i + 1] - e[1]) * uy, -(b[i] - e[0]) * uy + (b[i + 1] - e[1]) * ux]); const lo = Math.max(0, Math.min(s[0][0], s[1][0])), hi = Math.min(len(e), Math.max(s[0][0], s[1][0])); if (hi - lo > .25 && Math.abs((s[0][1] + s[1][1]) / 2) < .1) return 'twin'; }
  return '';
}
export const linked = (level, bars) => { const s = new Set((level.anchors || []).map(a => key(...a))), all = [...(level.base || []), ...bars]; for (let go = true; go;) { go = false; for (const b of all) { const a = key(b[0], b[1]), c = key(b[2], b[3]); if (s.has(a) !== s.has(c)) { s.add(a); s.add(c); go = true; } } } return b => s.has(key(b[0], b[1])); };
// 둘째 별: 돈을 남기거나(기본), 더 덜어내거나(cut), 더 적게 바꾸거나(swap), 더 적게 더한다(add)
export const used = (level, bars) => level.mode === 'cut' ? level.start.length - bars.length : level.mode === 'swap' ? bars.filter(b => b[4] === 'steel').length : bars.length;
export const thrift = (level, bars) => level.mode === 'cut' ? used(level, bars) >= level.best : level.best ? used(level, bars) <= level.best : level.money - spent(bars) >= level.save - 1e-6;
// 출발해도 되는지: 덜어내기는 정한 만큼 빼야 한다
export const ready = (level, bars) => level.mode !== 'cut' || used(level, bars) >= level.cut;
export const stars = (level, bars, sim) => sim.pass ? [1, +thrift(level, bars), +!!sim.calm] : [0, 0, 0];
