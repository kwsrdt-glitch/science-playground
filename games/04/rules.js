// 감염병 막기 규칙(그림 없이 계산만). 게임과 점검 도구가 함께 쓴다. 운은 없다: 같은 수를 두면 늘 같은 결과가 나온다
export const OK = 0, SICK = 1, SAFE = 2, WAIT = 3, WELL = 4; // WAIT: 백신을 맞았지만 항체가 아직 안 생김, WELL: 앓고 나음

/* 길로 이어진 마을. l = { at: [[x, y]], roads: [[a, b, 휨]], sick: [번호] } 에 아래를 더하면 규칙이 바뀐다
   nurse 간호사가 선 집, late [[차례, 집]] 그 차례가 끝나면 그 집에서 병이 또 시작됨, baby [집] 백신을 못 맞고 아프면 실패,
   doc [집] 건강한 의사 수만큼 한 차례에 백신을 놓음, bus [집] 버스가 차례로 들르는 집, delay 백신이 한 차례 뒤에 효과,
   wind [0 오른쪽, 1 아래, 2 왼쪽, 3 위] 차례마다 그쪽 길로만 번짐, fence 길에 치는 울타리가 버티는 차례, rest 아픈 뒤 낫기까지의 차례,
   pud [[x, y, [집]]] 길 대신 같은 웅덩이를 쓰는 집끼리 모기가 옮김 */
export const links = l => l.links ||= l.at.map((_, i) => l.roads.flatMap(([a, b], k) => a === i ? [[b, k]] : b === i ? [[a, k]] : []));
const side = (l, a, b) => { const x = l.at[b][0] - l.at[a][0], y = l.at[b][1] - l.at[a][1]; return Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3; };
export const gust = (l, t) => l.wind[t % l.wind.length];
const open = v => v === OK || v === WAIT;
const ways = (l, s, i) => l.pud ? l.pud.flatMap((p, k) => !s.F[k] && p[2].includes(i) ? p[2].filter(u => u !== i).map(u => [u, k]) : []) : l.wind ? links(l)[i].filter(([u]) => side(l, i, u) === gust(l, s.t)) : links(l)[i];
const hands = (l, I) => l.doc ? l.doc.filter(i => I[i] !== SICK).length : 1; // 이번 차례에 둘 수 있는 수
export const begin = l => { const I = l.at.map((_, i) => l.sick.includes(i) ? SICK : OK), s = { I, t: 0, n: 0 }; if (l.nurse != null) { s.w = l.nurse; I[l.nurse] = SAFE; } if (l.fence || l.pud) s.F = {}; if (l.rest) s.D = I.map(() => 0); if (l.bus) s.b = false; s.n = hands(l, I); return s; };
export const stop = (l, s) => l.bus[s.t % l.bus.length];
export const next = (l, s) => { const o = new Set(); s.I.forEach((v, i) => { if (v === SICK) for (const [u, k] of ways(l, s, i)) if (open(s.I[u]) && !(l.fence && s.F[k])) o.add(u); }); if (s.b && open(s.I[stop(l, s)])) o.add(stop(l, s)); return o; };
export const moves = (l, s) => l.nurse != null ? [s.w, ...links(l)[s.w].map(x => x[0]).filter(u => s.I[u] !== SICK)] : l.pud ? l.pud.flatMap((_, k) => s.F[k] ? [] : [k]) : l.fence ? l.roads.flatMap(([a, b], k) => s.F[k] || !open(s.I[a]) && !open(s.I[b]) ? [] : [k]) : s.n ? s.I.flatMap((v, i) => v === OK && !l.baby?.includes(i) ? [i] : []) : [];
export const treat = (l, s, m) => { if (m == null) return { ...s, n: 0 }; if (l.pud || l.fence) return { ...s, F: { ...s.F, [m]: l.fence || 99 }, n: 0 }; const I = [...s.I]; if (I[m] === OK && !l.baby?.includes(m)) I[m] = l.delay ? WAIT : SAFE; return { ...s, I, n: l.nurse != null ? 0 : s.n - 1, ...(l.nurse != null ? { w: m } : {}) }; };
export function spread(l, s) { // 아픈 집마다 이어진 길로 재채기가 날아간다. 백신을 맞은 집이나 울타리에서는 튕겨 나간다
  const fly = [], I = [...s.I], o = { ...s, I, t: s.t + 1 }, hit = u => { if (open(I[u])) I[u] = SICK; };
  s.I.forEach((v, i) => { if (v === SICK) for (const [u, k] of ways(l, s, i)) if (open(s.I[u]) || s.I[u] === SAFE) { const wall = !!(l.fence && s.F[k]); fly.push({ from: i, to: u, road: k, wall, hit: !wall && open(s.I[u]) }); if (!wall) hit(u); } });
  if (l.bus) { const u = stop(l, s); if (s.b && s.I[u] !== SICK) { fly.push({ bus: true, to: u, hit: open(s.I[u]) }); hit(u); } if (s.I[u] === SICK) o.b = true; }
  if (l.rest) { o.D = s.D.map((d, i) => s.I[i] === SICK ? d + 1 : d); o.D.forEach((d, i) => { if (s.I[i] === SICK && d >= l.rest) I[i] = WELL; }); }
  I.forEach((v, i) => { if (v === WAIT) I[i] = SAFE; }); o.boom = [];
  for (const [t, u] of l.late || []) if (t === o.t && I[u] === OK) { I[u] = SICK; o.boom.push(u); }
  if (l.fence) { o.F = {}; for (const k in s.F) if (s.F[k] > 1) o.F[k] = s.F[k] - 1; }
  o.n = hands(l, I); return { s: o, fly };
}
export function over(l, s) { // 이제 아무것도 안 해도 더 번지지 않으면 끝
  if (l.baby?.some(i => s.I[i] === SICK)) return true; if (next(l, s).size) return false; const due = (l.late || []).some(([t, u]) => t > s.t && s.I[u] === OK); if (due) return false; if (!l.bus && !l.wind && !l.fence) return true; if (!s.I.includes(SICK) && !s.b) return true;
  const n = s.I.filter(v => v === SICK || v === WELL).length; for (let i = (l.bus || l.wind || []).length + 3; i--;) { s = spread(l, s).s; if (s.I.filter(v => v === SICK || v === WELL).length > n) return false; } return true;
}
export const play = (l, s, m) => { s = treat(l, s, m); return s.n > 0 && moves(l, s).length ? s : spread(l, s).s; };
export const healthy = s => s.I.filter(v => v !== SICK && v !== WELL).length;
export const saved = (l, s) => l.baby?.some(i => s.I[i] === SICK) ? 0 : healthy(s); // 아기가 아프면 실패
// 별: 가장 좋은 답이면 3개, 한 마리 모자라면 2개, 통과 기준을 넘으면 1개
export const stars = (l, n) => n >= l.best ? 3 : n >= (l.two ?? l.best - 1) ? 2 : n >= l.pass ? 1 : 0;

/* 미리 골라 놓고 지켜보는 마을. mode: 'laugh' 고른 집에서 웃음이 turns 번 퍼짐, 'river' 물이 a→b 로만 흐르고 거름망에서 맑아짐(sick 이 더러운 샘, spring 이 맑은 샘),
   'early' 백신을 먼저 놓으면 가장 많이 번질 집에서 병이 시작됨. picks 는 고를 수 있는 수 */
export function plan(l, P) {
  const I = l.at.map((_, i) => P.includes(i) ? l.mode === 'laugh' ? SICK : SAFE : OK), flow = l.mode === 'river', out = i => links(l)[i].filter(([, k]) => !flow || l.roads[k][0] === i);
  const run = (I, src) => { I = [...I]; for (const i of src) I[i] = SICK; const waves = [], from = [...I]; for (let t = 0; t < (l.turns || 99); t++) { const fly = []; I.forEach((v, i) => { if (v === SICK) for (const [u, k] of out(i)) if (I[u] !== SICK) fly.push({ from: i, to: u, road: k, hit: I[u] === OK }); }); if (!fly.some(f => f.hit)) break; waves.push(fly); I = I.map((v, i) => fly.some(f => f.hit && f.to === i) ? SICK : v); } return { from, waves, I }; };
  let r; if (l.mode === 'early') { const all = I.flatMap((v, i) => v === OK ? [run(I, [i])] : []), n = r => r.I.filter(v => v === SICK).length; r = all.reduce((a, b) => n(b) > n(a) ? b : a); } else r = run(I, l.sick || []);
  r.n = r.I.filter((v, i) => l.mode === 'laugh' ? v === SICK : v !== SICK && !(l.spring || []).includes(i)).length; return r;
}
export const can = (l, i) => !(l.sick || []).includes(i) && !(l.spring || []).includes(i);

/* 첫 환자 찾기: 첫 환자에게서 하루에 한 칸씩 번졌다. see 에 든 집은 첫 환자보다 며칠 뒤에 아파졌는지 보인다 */
export const far = (l, s) => { const d = l.at.map(() => 99), q = [s]; d[s] = 0; for (const i of q) for (const [u] of links(l)[i]) if (d[u] === 99) { d[u] = d[i] + 1; q.push(u); } return d; };
export const fits = l => { const D = far(l, l.first); return l.at.flatMap((_, s) => l.see.every(i => far(l, s)[i] === D[i]) ? [s] : []); };

/* 교실: l = { w, h, seats: '.'(빈자리) 'o'(건강) 'x'(아픔) 글, swaps } */
export const sit = l => [...l.seats].map(c => c === 'x' ? SICK : c === 'o' ? OK : null);
export const beside = (l, i) => { const x = i % l.w, y = i / l.w | 0; return [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => x + a >= 0 && x + a < l.w && y + b >= 0 && y + b < l.h ? [(y + b) * l.w + x + a] : []); };
export const shift = (S, [a, b]) => { const n = [...S]; n[b] = n[a]; n[a] = null; return n; };
export const wave = (l, S) => S.flatMap((v, i) => v === SICK ? beside(l, i).filter(u => S[u] === OK).map(u => [i, u]) : []);
export const cough = (l, S) => { const n = [...S]; for (const [, u] of wave(l, S)) n[u] = SICK; return n; };
export const settle = (l, S) => { while (wave(l, S).length) S = cough(l, S); return S; };
export const well = S => S.filter(v => v === OK).length;

/* 광장: 몬스터가 곧게 걷다 벽에 튕긴다. 금을 그으면 그 칸이 끝에서 끝까지 둘로 나뉜다. l = { mon: [[x, y, 방향, 아픔]], cuts, time, guests?: [[초, x, y, 방향, 아픔]] 문으로 들어오는 손님 }
   울타리를 하나 세우면 REST 초 뒤에야 다음 것을 세울 수 있다 */
export const W = 16, H = 8, R = .5, V = 1.05, GAP = 1.5, REST = 3, DT = 1 / 60;
export class Plaza {
  constructor(l) { this.l = l; this.t = 0; this.ready = 0; this.left = l.cuts; this.rooms = [[0, 0, W, H]]; this.fence = []; this.ev = []; this.g = 0; this.M = l.mon.map(([x, y, a, s]) => ({ x, y, vx: Math.cos(a) * V, vy: Math.sin(a) * V, s: !!s })); }
  copy() { const c = Object.create(Plaza.prototype); return Object.assign(c, this, { rooms: this.rooms.map(r => [...r]), fence: [...this.fence], ev: [], M: this.M.map(m => ({ ...m })) }); }
  room(x, y) { return this.rooms.findIndex(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]); }
  home(m) { const i = this.room(m.x, m.y); return i < 0 ? 0 : i; }
  get mixed() { const a = new Set(), b = new Set(); for (const m of this.M) (m.s ? a : b).add(this.home(m)); return [...a].some(i => b.has(i)); }
  get more() { return (this.l.guests || []).length - this.g; }
  get done() { return this.t >= this.l.time - 1e-6 || !this.mixed && !this.more; }
  get safe() { return this.M.filter(m => !m.s).length; }
  can(x, y, tall) { const q = this.rooms[this.room(x, y)]; if (!q || !this.left || this.t < this.ready - 1e-6) return null; const p = tall ? x : y, lo = tall ? q[0] : q[1], hi = tall ? q[2] : q[3]; return p - lo >= GAP && hi - p >= GAP ? (tall ? [x, q[1], x, q[3]] : [q[0], y, q[2], y]) : null; }
  cut(x, y, tall) { // 금에 걸친 몬스터는 몸이 더 많이 걸친 쪽으로 밀려난다
    const f = this.can(x, y, tall); if (!f) return false; const i = this.room(x, y), q = this.rooms[i]; this.left--; this.ready = this.t + REST; this.fence.push(f);
    this.rooms.splice(i, 1, ...(tall ? [[q[0], q[1], x, q[3]], [x, q[1], q[2], q[3]]] : [[q[0], q[1], q[2], y], [q[0], y, q[2], q[3]]])); for (const m of this.M) this.wall(m, this.rooms[this.home(m)]); return true;
  }
  wall(m, q) { if (m.x < q[0] + R) { m.x = q[0] + R; m.vx = Math.abs(m.vx); } if (m.x > q[2] - R) { m.x = q[2] - R; m.vx = -Math.abs(m.vx); } if (m.y < q[1] + R) { m.y = q[1] + R; m.vy = Math.abs(m.vy); } if (m.y > q[3] - R) { m.y = q[3] - R; m.vy = -Math.abs(m.vy); } }
  step() { this.t += DT; while (this.more && this.l.guests[this.g][0] <= this.t) { const [, x, y, a, k] = this.l.guests[this.g++], m = { x, y, vx: Math.cos(a) * V, vy: Math.sin(a) * V, s: !!k, guest: true, in: 0 }; this.M.push(m); this.wall(m, this.rooms[this.home(m)]); this.ev.push(m); }
    for (const m of this.M) { const q = this.rooms[m.r = this.home(m)]; m.x += m.vx * DT; m.y += m.vy * DT; this.wall(m, q); }
    for (const a of this.M) if (a.s) for (const b of this.M) if (!b.s && a.r === b.r && (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < 4 * R * R) { b.s = true; this.ev.push(b); } }
  run(T = 99) { const e = Math.min(this.l.time, this.t + T); while (this.t < e - 1e-6 && !this.done) this.step(); return this; }
}
