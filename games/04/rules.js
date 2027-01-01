// 감염병 막기 규칙(그림 없이 계산만). 게임과 점검 도구가 함께 쓴다. 운은 없다: 같은 수를 두면 늘 같은 결과가 나온다
export const OK = 0, SICK = 1, SAFE = 2;

/* 길로 이어진 마을(백신, 간호사): l = { at: [[x, y]], roads: [[a, b, 휨]], sick: [번호], nurse?: 번호 } */
export const links = l => l.links ||= l.at.map((_, i) => l.roads.flatMap(([a, b], k) => a === i ? [[b, k]] : b === i ? [[a, k]] : []));
export const begin = l => { const I = l.at.map((_, i) => l.sick.includes(i) ? SICK : OK), s = { I, t: 0 }; if (l.nurse != null) { s.w = l.nurse; I[l.nurse] = SAFE; } return s; };
export const next = (l, s) => { const o = new Set(); s.I.forEach((v, i) => { if (v === SICK) for (const [u] of links(l)[i]) if (s.I[u] === OK) o.add(u); }); return o; };
export const over = (l, s) => !next(l, s).size;
export const moves = (l, s) => l.nurse != null ? [s.w, ...links(l)[s.w].map(x => x[0]).filter(u => s.I[u] !== SICK)] : s.I.flatMap((v, i) => v === OK ? [i] : []);
export const treat = (l, s, m) => { const I = [...s.I]; if (I[m] === OK) I[m] = SAFE; return { ...s, I, ...(l.nurse != null ? { w: m } : {}) }; };
export function spread(l, s) { // 아픈 집마다 이어진 길로 재채기가 날아간다. 백신을 맞은 집에서는 튕겨 나간다
  const fly = [], I = [...s.I]; s.I.forEach((v, i) => { if (v === SICK) for (const [u, k] of links(l)[i]) if (s.I[u] !== SICK) { fly.push({ from: i, to: u, road: k, hit: s.I[u] === OK }); if (I[u] === OK) I[u] = SICK; } });
  return { s: { ...s, I, t: s.t + 1 }, fly };
}
export const play = (l, s, m) => spread(l, treat(l, s, m)).s;
export const saved = s => s.I.filter(v => v !== SICK).length;
// 별: 가장 좋은 답이면 3개, 한 마리 모자라면 2개, 통과 기준을 넘으면 1개
export const stars = (l, n) => n >= l.best ? 3 : n >= (l.two ?? l.best - 1) ? 2 : n >= l.pass ? 1 : 0;

/* 교실: l = { w, h, seats: '.'(빈자리) 'o'(건강) 'x'(아픔) 글, swaps } */
export const sit = l => [...l.seats].map(c => c === 'x' ? SICK : c === 'o' ? OK : null);
export const beside = (l, i) => { const x = i % l.w, y = i / l.w | 0; return [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([a, b]) => x + a >= 0 && x + a < l.w && y + b >= 0 && y + b < l.h ? [(y + b) * l.w + x + a] : []); };
export const shift = (S, [a, b]) => { const n = [...S]; n[b] = n[a]; n[a] = null; return n; };
export const wave = (l, S) => S.flatMap((v, i) => v === SICK ? beside(l, i).filter(u => S[u] === OK).map(u => [i, u]) : []);
export const cough = (l, S) => { const n = [...S]; for (const [, u] of wave(l, S)) n[u] = SICK; return n; };
export const settle = (l, S) => { while (wave(l, S).length) S = cough(l, S); return S; };
export const well = S => S.filter(v => v === OK).length;

/* 광장: 몬스터가 곧게 걷다 벽에 튕긴다. 금을 그으면 그 칸이 끝에서 끝까지 둘로 나뉜다. l = { mon: [[x, y, 방향, 아픔]], cuts, time }
   울타리를 하나 세우면 REST 초 뒤에야 다음 것을 세울 수 있다 */
export const W = 16, H = 8, R = .5, V = 1.05, GAP = 1.5, REST = 3, DT = 1 / 60;
export class Plaza {
  constructor(l) { this.l = l; this.t = 0; this.ready = 0; this.left = l.cuts; this.rooms = [[0, 0, W, H]]; this.fence = []; this.ev = []; this.M = l.mon.map(([x, y, a, s]) => ({ x, y, vx: Math.cos(a) * V, vy: Math.sin(a) * V, s: !!s })); }
  copy() { const c = Object.create(Plaza.prototype); return Object.assign(c, this, { rooms: this.rooms.map(r => [...r]), fence: [...this.fence], ev: [], M: this.M.map(m => ({ ...m })) }); }
  room(x, y) { return this.rooms.findIndex(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]); }
  home(m) { const i = this.room(m.x, m.y); return i < 0 ? 0 : i; }
  get mixed() { const a = new Set(), b = new Set(); for (const m of this.M) (m.s ? a : b).add(this.home(m)); return [...a].some(i => b.has(i)); }
  get done() { return this.t >= this.l.time - 1e-6 || !this.mixed; }
  get safe() { return this.M.filter(m => !m.s).length; }
  can(x, y, tall) { const q = this.rooms[this.room(x, y)]; if (!q || !this.left || this.t < this.ready - 1e-6) return null; const p = tall ? x : y, lo = tall ? q[0] : q[1], hi = tall ? q[2] : q[3]; return p - lo >= GAP && hi - p >= GAP ? (tall ? [x, q[1], x, q[3]] : [q[0], y, q[2], y]) : null; }
  cut(x, y, tall) { // 금에 걸친 몬스터는 몸이 더 많이 걸친 쪽으로 밀려난다
    const f = this.can(x, y, tall); if (!f) return false; const i = this.room(x, y), q = this.rooms[i]; this.left--; this.ready = this.t + REST; this.fence.push(f);
    this.rooms.splice(i, 1, ...(tall ? [[q[0], q[1], x, q[3]], [x, q[1], q[2], q[3]]] : [[q[0], q[1], q[2], y], [q[0], y, q[2], q[3]]])); for (const m of this.M) this.wall(m, this.rooms[this.home(m)]); return true;
  }
  wall(m, q) { if (m.x < q[0] + R) { m.x = q[0] + R; m.vx = Math.abs(m.vx); } if (m.x > q[2] - R) { m.x = q[2] - R; m.vx = -Math.abs(m.vx); } if (m.y < q[1] + R) { m.y = q[1] + R; m.vy = Math.abs(m.vy); } if (m.y > q[3] - R) { m.y = q[3] - R; m.vy = -Math.abs(m.vy); } }
  step() { this.t += DT; for (const m of this.M) { const q = this.rooms[m.r = this.home(m)]; m.x += m.vx * DT; m.y += m.vy * DT; this.wall(m, q); }
    for (const a of this.M) if (a.s) for (const b of this.M) if (!b.s && a.r === b.r && (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < 4 * R * R) { b.s = true; this.ev.push(b); } }
  run(T = 99) { const e = Math.min(this.l.time, this.t + T); while (this.t < e - 1e-6 && this.mixed) this.step(); return this; }
}
