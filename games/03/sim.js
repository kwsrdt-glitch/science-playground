// 내진 탑 계산. 길이는 칸(1칸 = 1.5), 위로 갈수록 y가 커진다. 화면 없이도 돌아가 단계 점검에 그대로 쓴다.
// 마디는 점, 막대는 늘어나는 힘(f)과 양 끝이 꺾이지 않으려는 힘(휨)을 함께 받는다.
// 어느 쪽이든 한계를 넘으면 끝이 꺾이거나(관절처럼 헐거워짐) 막대가 부러진다.
export const DT = 1 / 960, SUB = 16, C = 1.5, G = 10;
const BAR = { k: 300000, c: 60, m: .35, kr: 1500, mb: 60, cap: 600 }, DAMP = { k: 80, c: 70, m: .5, kr: 0, mb: 1e9, cap: 140 };
// 벽은 X자 막대 두 개로, 다리는 튼튼한 막대로 셈한다. 속이 상한 막대(bad)는 겉은 같지만 잘 휘고 잘 꺾인다
const WALL = { ...BAR, m: 1 }, BRIDGE = { ...BAR, mb: 150, m: .5 }, BAD = { ...BAR, k: 9000, cap: 110, mb: 30 };
const TYPE = { damp: DAMP, wall: WALL, bridge: BRIDGE, bad: BAD };
export const TMD = [1.6, 1.3, 1.05, .87, .72, .6, .5]; // 추의 줄 길이(짧은 것부터)마다 1초에 흔들리는 횟수
const REST = 1.1, GAP = 1, HOLD = .8; // 무게 싣기, 본진과 여진 사이, 끝나고 지켜보는 시간
const B0 = a => a.length > 1 && a.every(r => Math.abs(Math.sin(r - a[0])) < .01);
export const key = (x, y) => x + ',' + y;

export class Sim {
  // design: { bars: [[x1, y1, x2, y2, 'damp'?]], pad: 고무 받침, tmd: [x, y, 줄 길이 번호] 점 (x, y)와 (x + 1, y) 사이 가로 막대의 한가운데에 단다 }
  constructor(level, design, opt = {}) {
    Object.assign(this, { level, t: 0, N: [], B: [], id: {}, broke: 0, ev: [], scare: 0, fell: 0, first: null, peakScare: 0, quiet: !!opt.quiet });
    const nd = (x, y) => this.id[key(x, y)] ??= this.N.push({ x: x * C, y: y * C, gx: x, gy: y, vx: 0, vy: 0, m: .15, fix: y === 0, th: 0 }) - 1;
    const add = (a, b, type, room) => { const A = this.N[a], B = this.N[b], L = Math.hypot(B.x - A.x, B.y - A.y), p = TYPE[type] || BAR; A.m += p.m * L / 2; B.m += p.m * L / 2;
      const o = { a, b, L, type, room, p, r: Math.atan2(B.y - A.y, B.x - A.x), ang: 0, ha: 0, hb: 0, now: 0, peak: 0, dead: 0, f: 0, l: L, ux: 1, uy: 0, w: 0 }; this.B.push(o); return o; };
    this.bars = design.bars.map(b => add(nd(b[0], b[1]), nd(b[2], b[3]), b[4] || 'bar'));
    design.bars.forEach((b, i) => { if (b[4] === 'wall') { const o = add(nd(b[2], b[1]), nd(b[0], b[3]), 'wall'); o.twin = this.bars[i]; this.bars[i].twin = o; } });
    this.rooms = level.rooms.map(([x, y, w = 3]) => { const c = [nd(x, y), nd(x + 1, y), nd(x + 1, y + 1), nd(x, y + 1)], first = [0, 1, 2, 3].map(i => add(c[i], c[(i + 1) % 4], 'bar', 1))[0]; add(c[0], c[2], 'bar', 1); add(c[1], c[3], 'bar', 1); c.forEach(i => this.N[i].m += w / 4); return { goal: level.goal?.[0] === x && level.goal[1] === y, c, first, y0: (y + .5) * C, v: 0, a: 0, jolt: 0 }; });
    if (design.tmd) { const [x, y] = design.tmd, a = this.id[key(x, y)], b = this.id[key(x + 1, y)]; if (a != null && b != null) this.T = { a, b, x: (x + .5) * C, v: 0, m: level.tm || 1.5, f: TMD[design.tmd[2]] }; }
    if (design.pad) this.S = { x: 0, v: 0, W: this.N.reduce((s, n) => s + n.m, 0) + 3 };
    // 이음매: 곧게 이은 막대뿐이고 옆에서 잡아 주는 막대가 없는 마디는 쉽게 꺾인다(가로 막대 없이 기둥만 길게 세우는 지름길 막기)
    this.N.forEach((n, i) => { const a = B0(this.B.filter(b => b.p !== DAMP && (b.a === i || b.b === i)).map(b => b.r)); n.soft = !n.fix && a ? .04 : 1; });
    const [q, q2] = level.q; this.at = [REST, REST + q.T + GAP]; this.end = [REST + q.T + HOLD, this.at[1] + q2.T + HOLD]; this.stars = 0;
  }
  // 땅의 자리. 처음과 끝은 서서히. 큰 흔들림(A, f)에 잔떨림(B, g)을 섞을 수 있다
  wave(t) { for (let i = 0; i < 2; i++) { const q = this.level.q[i], s = t - this.at[i]; if (s > 0 && s < q.T) { const e = Math.min(1, s / .7, (q.T - s) / .7); return (this.level.dir || 1) * e * (q.A * Math.sin(2 * Math.PI * q.f * s) + (q.B || 0) * Math.sin(2 * Math.PI * (q.g || 0) * s)); } } return 0; }
  get shaking() { return [0, 1].findIndex(i => this.t > this.at[i] && this.t < this.at[i] + this.level.q[i].T); }
  index(b) { const i = this.bars.indexOf(b); return i < 0 && b.twin ? this.bars.indexOf(b.twin) : i; }
  snap(b) { this.first ??= this.index(b); this.broke++; }
  step() {
    const { N, B, t } = this, load = Math.min(1, t / 1), weak = this.fell ? .35 : 1; for (const n of N) { n.fx = 0; n.fy = -G * n.m * load; n.s = 0; n.c = 0; }
    const g1 = this.quiet ? 0 : this.wave(t), g2 = this.quiet ? 0 : this.wave(t + DT), gv = (g2 - g1) / DT;
    for (const b of B) { if (b.dead) continue; const P = N[b.a], Q = N[b.b], dx = Q.x - P.x, dy = Q.y - P.y, l = Math.sqrt(dx * dx + dy * dy) || 1e-6, p = b.p, ux = b.ux = dx / l, uy = b.uy = dy / l; b.l = l;
      let a = Math.atan2(dy, dx) - b.r; a -= 2 * Math.PI * Math.round(a / 2 / Math.PI); b.ang = a; b.w = ((Q.vy - P.vy) * ux - (Q.vx - P.vx) * uy) / l;
      if (p.kr) { if (!b.ha) { P.s += a; P.c++; } if (!b.hb) { Q.s += a; Q.c++; } }
      const f = b.f = p.k * (l - b.L) / (p !== DAMP ? b.L : 1) + p.c * ((Q.vx - P.vx) * ux + (Q.vy - P.vy) * uy); P.fx += f * ux; P.fy += f * uy; Q.fx -= f * ux; Q.fy -= f * uy; }
    for (const n of N) n.th = n.fix ? 0 : n.c ? n.s / n.c : 0;
    for (const b of B) { if (b.dead) continue; const p = b.p, P = N[b.a], Q = N[b.b]; let now = 0;
      if (p.kr) { const kr = p.kr * (b.room ? 4 : 1); let m = 0;
        for (const [h, n] of [['ha', P], ['hb', Q]]) if (!b[h]) { const x = kr * n.soft * (b.ang - n.th) + .6 * b.w; m += x; if (!b.room) { const s = Math.abs(x) / p.mb / n.soft; if (s > now) now = s; if (s > weak && t > .3 && !this.quiet) { b[h] = 1; this.snap(b); this.ev.push(['crack', this.index(b)]); } } }
        const F = m / b.l; P.fx -= F * b.uy; P.fy += F * b.ux; Q.fx += F * b.uy; Q.fy -= F * b.ux; }
      if (!b.room) { const s = Math.abs(b.f) / (b.f < 0 ? p.cap / Math.max(1, b.L / 1.5) : p.cap); if (s > now) now = s; if (s > weak && t > .3 && !this.quiet) { b.dead = 1; if (b.twin) b.twin.dead = 1; this.snap(b); this.ev.push(['break', this.index(b)]); } b.now += (now - b.now) * .02; if (now > b.peak) b.peak = now; } }
    if (this.T) { const T = this.T, n = N[T.a], o = N[T.b], k = T.m * (2 * Math.PI * T.f) ** 2, c = .3 * Math.sqrt(k * T.m), f = k * ((n.x + o.x) / 2 - T.x) + c * ((n.vx + o.vx) / 2 - T.v); T.v += f / T.m * DT; T.x += T.v * DT; for (const e of [n, o]) { e.fx -= f / 2; e.fy -= T.m * G * load / 2; } }
    if (this.S) { const S = this.S; let f = 0, m = 3; for (const n of N) if (n.fix) { f += n.fx; m += n.m; } const k = S.W * (2 * Math.PI * .35) ** 2, c = .4 * Math.sqrt(k * S.W), e = g1 - S.x, o = Math.abs(e) - .3; if (o > 0) f += Math.sign(e) * o * k * 40; f += k * e + c * (gv - S.v); S.v += f / m * DT; S.x += S.v * DT; }
    for (const n of N) { if (n.fix) { n.x = n.gx * C + (this.S ? this.S.x : g2); n.vx = this.S ? this.S.v : gv; n.vy = 0; continue; }
      n.vx = (n.vx + n.fx / n.m * DT) * .9995; n.vy = (n.vy + n.fy / n.m * DT) * .9995; n.x += n.vx * DT; n.y += n.vy * DT; if (n.y < 0) { n.y = 0; n.vy *= -.15; n.vx *= .97; } }
    this.t += DT; this.watch();
  }
  watch() {
    const { N, t } = this; let j = 0;
    for (const r of this.rooms) { let v = 0, y = 0; for (const i of r.c) { v += N[i].vx / 4; y += N[i].y / 4; } const a = t > DT * 1.5 ? (v - r.v) / DT : 0; r.v = v; r.a += (a - r.a) * DT / .03; if (t > 1.2) r.jolt = Math.max(Math.abs(r.a), r.jolt - DT * 6); j = Math.max(j, r.jolt);
      const low = y < r.y0 - .7 || Math.abs(r.first.ang) > .5; if (r.goal) { if (low && !this.down) { this.down = t; this.ev.push(['down']); } } else if (!this.fell && low) { this.fell = t; this.ev.push(['fell']); } }
    // 놀람: 방이 정해진 세기보다 세게 떨리는 동안 차오르고, 가라앉으면 조금씩 빠진다. 여진 때는 기절해도 통과는 그대로
    if (j > this.peakScare) this.peakScare = j; const lim = this.level.lim; if (lim && !this.fell) { this.scare = Math.max(0, this.scare + DT * (j > lim ? (j / lim - 1) * 1.2 + .25 : -.25)); if (this.scare >= 1) { this.scare = 1; this.fell = t; this.faint = 1; this.ev.push(['faint']); } }
    if (this.level.goal && !this.down && !this.fell && t > this.end[0]) { this.fell = t; this.stood = 1; this.ev.push(['stood']); } // 거꾸로 단계: 무너뜨릴 건물이 끝까지 서 있으면 실패
    if (!this.pass && !this.fell && t > this.end[0]) { this.pass = true; this.ev.push(['pass']); }
    if (!this.done && (this.fell || t > this.end[1])) { this.done = true; this.calm = !this.fell; }
  }
  run(all = true) { while (!this.done && (all || !this.pass)) this.step(); return this; }
}

// 방의 양쪽 아래가 모두 받쳐지고 막대가 땅까지 이어졌는지. 이어지지 않은 막대 번호도 함께 돌려준다
export function joined(level, bars) {
  const adj = {}, link = (a, b) => { (adj[a] ||= []).push(b); (adj[b] ||= []).push(a); }; for (const b of bars) if (b[4] !== 'damp') link(key(b[0], b[1]), key(b[2], b[3]));
  const held = ([x, y]) => [x, x + 1].every(a => bars.some(b => b[4] !== 'damp' && (b[0] === a && b[1] === y || b[2] === a && b[3] === y)));
  for (const [x, y] of level.rooms) { const c = [key(x, y), key(x + 1, y), key(x + 1, y + 1), key(x, y + 1)]; c.forEach((k, i) => link(k, c[(i + 1) % 4])); }
  const seen = new Set(level.feet.map(x => key(x, 0))), q = [...seen]; while (q.length) for (const k of adj[q.pop()] || []) if (!seen.has(k)) { seen.add(k); q.push(k); }
  return { ok: level.rooms.every(r => seen.has(key(r[0], r[1])) && held(r)), loose: bars.flatMap((b, i) => seen.has(key(b[0], b[1])) || seen.has(key(b[2], b[3])) ? [] : [i]) };
}
// 추를 달 수 있는 곳: 방 바닥과, 줄을 늘어뜨릴 높이가 있는 가로 막대
export const hooks = (level, bars) => [...level.rooms.map(r => [r[0], r[1]]), ...bars.filter(b => b[4] !== 'damp' && b[1] === b[3] && b[1] > 1).map(b => [Math.min(b[0], b[2]), b[1]])];
// 놓을 수 있는 막대인지: 이웃한 점끼리, 땅은 돌 받침에만, 방 안쪽은 지나지 못함
export function allowed(level, x, y, X, Y) {
  if (Math.max(Math.abs(X - x), Math.abs(Y - y)) !== 1) return false; if (!y && !Y) return false;
  for (const [a, b] of [[x, y], [X, Y]]) if (a < 0 || a > level.w || b < 0 || b > level.h || !b && !level.feet.includes(a)) return false;
  if (level.span != null && Math.min(x, X) === level.span && x !== X) return false; // 두 건물 사이에는 막대가 아니라 다리만
  if (level.gap?.some(([p, q]) => x !== X && y !== Y && Math.min(x, X) === p && Math.min(y, Y) === q)) return false; // 버스가 지나가는 칸
  return !level.rooms.some(([p, q]) => [x, X].every(v => v >= p && v <= p + 1) && [y, Y].every(v => v >= q && v <= q + 1));
}
// tries: 이번 건물에서 지진을 몇 번째 일으켰는지
export const count = (level, design) => design.bars.slice(level.built?.length || 0).filter(b => !b[4]).length;
export const result = (level, design, sim, tries = 1) => { if (level.tries) return sim.pass ? [1, +(tries < 3), +(tries < 2)] : [0, 0, 0]; const used = count(level, design); return sim.pass ? [1, +(level.bars - used >= level.save), +!!sim.calm] : [0, 0, 0]; };
