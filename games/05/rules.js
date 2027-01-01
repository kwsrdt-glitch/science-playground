// 회로 연결 규칙. 화면과 점검 도구(tools/check-circuit.mjs)가 같이 쓴다. 학생에게는 숫자를 보이지 않는다
// 밝기: 0 꺼짐, 1 어두움, 2 밝음, 3 터짐. 전구 하나를 전지 하나에 이은 밝기가 2
export const shine = x => { x = Math.abs(x); return x < .08 ? 0 : x < .85 ? 1 : x < 1.5 ? 2 : 3; };

/* 1. 전선 긋기. 점판의 점 번호 = 줄 * W + 칸. 전선은 이웃한 두 점 사이 한 칸씩이고, 같은 점에 닿으면 이어진다 */
export const edge = (a, b) => a < b ? a + '-' + b : b + '-' + a;
// 전구는 끌어서 옮길 수 있다. 자리 [칸, 줄]은 왼쪽 끝이고 오른쪽 끝은 두 칸 옆. 전구와 몬스터가 서 있는 가운데 점 두 개로는 전선이 못 지나간다
export const boardOf = (l, at = l.at) => ({ ...l, bulbs: at.map(([c, r]) => ({ ends: [[c, r], [c + 2, r]] })), block: [[5, 6], ...at.flatMap(([c, r]) => [[c + 1, r], [c + 1, r - 1]])] });
export const fits = (l, at, i, [c, r]) => c >= 0 && c <= l.W - 3 && r >= 1 && r <= l.H - 2 && at.every(([C, R], j) => j === i || Math.abs(C - c) > 2 || Math.abs(R - r) > 1);
export const blocked = l => new Set(l.block.map(([x, y]) => y * l.W + x));
export const node = (l, [x, y]) => y * l.W + x;
export function power(l, wires) { // → { lit: 전구마다 밝기, flow: 전선마다 흐름, hot: 합선 }
  const N = l.W * l.H, G = Array.from({ length: N }, () => new Float64Array(N + 1)), W = [...wires].map(e => e.split('-').map(Number)); for (let i = 0; i < N; i++) G[i][i] = 1e-7;
  const add = (a, b, g) => { G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g; }, B = l.bulbs.map(b => b.ends.map(p => node(l, p))), [m, p] = l.battery.ends.map(q => node(l, q)), rs = .03, v = l.volt || 1;
  for (const [a, b] of W) add(a, b, 2000); for (const [a, b] of B) add(a, b, 1); add(m, p, 1 / rs); G[p][N] += v / rs; G[m][N] -= v / rs;
  for (let c = 0; c < N; c++) { let q = c; for (let r = c + 1; r < N; r++) if (Math.abs(G[r][c]) > Math.abs(G[q][c])) q = r; if (q !== c) [G[c], G[q]] = [G[q], G[c]]; for (let r = c + 1; r < N; r++) { const f = G[r][c] / G[c][c]; if (f) for (let k = c; k <= N; k++) G[r][k] -= f * G[c][k]; } }
  const V = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let s = G[r][N]; for (let k = r + 1; k < N; k++) s -= G[r][k] * V[k]; V[r] = s / G[r][r]; }
  return { lit: B.map(([a, b]) => shine(V[a] - V[b])), flow: W.map(([a, b]) => (V[a] - V[b]) * 2000), hot: (v - (V[p] - V[m])) / rs > 8 };
}
export const wireStars = (l, used) => { const left = l.wires - used; return left >= l.three ? 3 : left >= l.two ? 2 : 1; };

/* 2. 밤길 배웅. 몬스터는 정해진 길(방 번호 차례)을 걷는다. 지금 방과 다음 방이 켜져 있어야 나아가고, 켜진 방마다 전지가 닳는다 */
export class Night {
  constructor(l) { this.l = l; this.on = Array(l.rooms).fill(false); this.e = l.energy; this.k = 0; this.u = .5; this.t = 0; this.stop = ''; this.done = ''; } // k: 길의 몇째 방, u: 방 안에서 나아간 정도(.5가 한가운데)
  get room() { return this.l.path[this.k]; } get next() { return this.l.path[this.k + 1]; }
  tap(i) { if (!this.done) this.on[i] = !this.on[i]; }
  step(dt = 1 / 60) {
    if (this.done) return; const l = this.l; this.t += dt; this.e -= this.on.filter(Boolean).length * dt; if (this.e <= 0) { this.e = 0; this.on.fill(false); this.done = 'out'; return; }
    this.stop = !this.on[this.room] ? 'dark' : this.u >= .82 && this.next != null && !this.on[this.next] ? 'ahead' : ''; if (this.stop) return;
    this.u += dt / (this.k < l.slow ? l.pace[0] : l.pace[1]); if (this.u >= 1) { this.u -= 1; this.k++; } if (this.next == null && this.u >= .5) this.done = 'home';
  }
}
export const nightStars = (l, e) => e / l.energy >= l.three ? 3 : e / l.energy >= l.two ? 2 : 1;

/* 3. 심술쟁이 몰기. 스위치 하나가 같은 색 방 두 곳을 켜고 끈다. 불 켜진 방에 있으면 위·오른쪽·아래·왼쪽 차례로 살펴 처음 만나는 어두운 옆방으로 달아난다 */
export const nearby = (l, r) => { const x = r % l.W, y = r / l.W | 0, o = []; for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const X = x + dx, Y = y + dy, u = Y * l.W + X; if (X >= 0 && Y >= 0 && X < l.W && Y < l.H && !l.walls.includes(edge(r, u))) o.push(u); } return o; };
export const isLit = (l, s, r) => l.pairs.some((p, k) => s >> k & 1 && p.includes(r));
export const flee = (l, s, r) => nearby(l, r).find(u => !isLit(l, s, u)) ?? r;
export const press = (l, st, k) => { const s = st.s ^ 1 << k; return { s, r: isLit(l, s, st.r) ? flee(l, s, st.r) : st.r, n: st.n + 1 }; };
export function shortest(l, from = { s: 0, r: l.start, n: 0 }) { const q = [{ ...from, n: 0, p: [] }], seen = new Set([from.r * 64 + from.s]); for (const a of q) { if (a.r === l.cage) return a.p; for (let k = 0; k < l.pairs.length; k++) { const b = press(l, a, k), key = b.r * 64 + b.s; if (!seen.has(key)) { seen.add(key); q.push({ ...b, p: [...a.p, k] }); } } } return null; }
export const herdStars = (l, n) => l.limit - n >= l.three ? 3 : l.limit - n >= l.two ? 2 : 1;

/* 4. 상자 속 비밀. 속 그림은 ['S', 가, 나](한 줄) ['P', 가, 나](갈래) 전구 번호로 적는다 */
const ohm = (x, off) => { if (typeof x === 'number') return x === off ? Infinity : 1; const R = x.slice(1).map(y => ohm(y, off)); return x[0] === 'S' ? R.reduce((a, b) => a + b) : 1 / R.reduce((a, b) => a + 1 / b, 0); };
const flow = (x, I, off, o) => { if (typeof x === 'number') o[x] = I; else if (x[0] === 'S') x.slice(1).forEach(y => flow(y, I, off, o)); else { const r = ohm(x, off); x.slice(1).forEach(y => { const q = ohm(y, off); flow(y, I && q !== Infinity ? I * r / q : 0, off, o); }); } return o; };
export const look = (x, off = -1, n = 4) => { const r = ohm(x, off); return flow(x, r === Infinity ? 0 : 1 / r, off, Array(n).fill(0)).map(shine); };
export const same = (a, b) => [-1, 0, 1, 2, 3].every(o => String(look(a, o)) === String(look(b, o)));
