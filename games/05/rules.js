// 회로 연결 규칙. 화면과 점검 도구(tools/check-circuit.mjs)가 같이 쓴다. 학생에게는 숫자를 보이지 않는다
// 밝기: 0 꺼짐, 1 어두움, 2 밝음, 3 터짐. 전구 하나를 전지 하나에 이은 밝기가 2
export const shine = x => { x = Math.abs(x); return x < .08 ? 0 : x < .85 ? 1 : x < 1.5 ? 2 : 3; };

/* 1. 조건 맞추기. 단자(동그라미) 번호는 전지 -, +, 스위치마다 둘, 갈림 스위치마다 셋(a 가운데, b 위, c 아래), 전구마다 둘 차례. 전선은 단자 두 개를 잇는 한 가닥 [가, 나]
   조건 { say: 화면 글, on: [누른 스위치], out: [빠진 전구], want: [전구마다 0꺼짐 1어두움 2밝음] } */
export function circuit(l) { const P = [], owner = []; let n = 0; const put = t => { owner.push(P.length, P.length); P.push({ t, a: n, b: n + 1 }); n += 2; }; put('bat'); for (let i = 0; i < l.sw; i++) put('sw'); for (let i = 0; i < (l.two || 0); i++) { owner.push(P.length); put('two'); P.at(-1).c = n++; } for (let i = 0; i < l.bulb; i++) put('bulb'); return { P, owner, n }; }
export function test(c, l, wires, q) { // → { lit, flow, hot, ok, bad: 조건과 다른 첫 전구 }
  const N = c.n, G = Array.from({ length: N }, () => new Float64Array(N + 1)), rs = .03, big = 2000; for (let i = 0; i < N; i++) G[i][i] = 1e-7; const add = (a, b, g) => { G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g; };
  for (const [a, b] of wires) add(a, b, big); let s = 0, k = 0; const B = []; for (const p of c.P) { if (p.t === 'bat') { add(p.a, p.b, 1 / rs); G[p.b][N] += 1 / rs; G[p.a][N] -= 1 / rs; } else if (p.t === 'sw') { if (q.on.includes(s++)) add(p.a, p.b, big); } else if (p.t === 'two') add(p.a, q.on.includes(s++) ? p.c : p.b, big); else { const off = q.out?.includes(k++); B.push([p, off]); if (!off) add(p.a, p.b, 1); } }
  for (let m = 0; m < N; m++) { let p = m; for (let r = m + 1; r < N; r++) if (Math.abs(G[r][m]) > Math.abs(G[p][m])) p = r; if (p !== m) [G[m], G[p]] = [G[p], G[m]]; for (let r = m + 1; r < N; r++) { const f = G[r][m] / G[m][m]; if (f) for (let j = m; j <= N; j++) G[r][j] -= f * G[m][j]; } }
  const V = new Float64Array(N); for (let r = N - 1; r >= 0; r--) { let t = G[r][N]; for (let j = r + 1; j < N; j++) t -= G[r][j] * V[j]; V[r] = t / G[r][r]; }
  const lit = B.map(([p, off]) => off ? 0 : shine(V[p.a] - V[p.b])), hot = (1 - (V[1] - V[0])) / rs > 8, bad = lit.findIndex((v, i) => v !== q.want[i]); return { lit, flow: wires.map(([a, b]) => (V[a] - V[b]) * big), hot, bad, ok: !hot && bad < 0 };
}

export const edge = (a, b) => a < b ? a + '-' + b : b + '-' + a; // 몰기의 벽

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
