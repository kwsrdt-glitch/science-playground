// 별 속 핵융합 규칙. 화면과 점검 도구가 함께 쓴다. 운이 없고, 어느 기기에서나 같은 결과가 나오게 사칙연산과 제곱근만 쓴다
// 공 { t: 0 H, 1 He, 2 C, 3 O, 4 Si, 5 Fe, 6 빛, x, y, s: 어느 별 }. 좌표는 그 별의 가운데가 (0, 0)
export const NUM = [1, 2, 6, 8, 14, 26]; // 원자번호
export const SYM = ['H', 'He', 'C', 'O', 'Si', 'Fe'], NAME = ['수소', '헬륨', '탄소', '산소', '규소', '철', '빛'], RAD = [18, 23, 28, 33, 39, 45, 15], LIGHT = 6;
const K = 1 / 60, ABC = [[0, 0, 1], [1, 1, 2], [2, 1, 3], [3, 3, 4, 1], [4, 4, 5, 1]]; // 마지막 1: 뜨거운 가운데에서만
export const MIX = ABC;
export const pair = (a, b) => ABC.find(m => m[0] === a && m[1] === b || m[0] === b && m[1] === a);
export const size = (L, n = 0) => L.R - (L.shrink || 0) * n; // 공을 n개 놓은 뒤의 별 크기
export const hot = L => L.R * .42;
export const blocked = (L, a) => (L.block || []).some(([from, to]) => { a = (a % 360 + 360) % 360; return from <= to ? a >= from && a <= to : a >= from || a <= to; });
const len = (x, y) => Math.sqrt(x * x + y * y), rnd = v => Math.round(v * 1000) / 1000;
export const begin = L => ({ b: L.init.map(([t, x, y, s = 0]) => ({ t, x, y, vx: 0, vy: 0, s })), n: 0, out: false, chain: 0, best: 0 });
export const copy = S => ({ ...S, b: S.b.map(o => ({ ...o })) });
// 공 하나를 별 둘레의 각도 a(1도 단위)에 놓는다
export function put(L, S, t, a, s = 0) { const c = rnd(Math.cos(a * Math.PI / 180)), d = rnd(Math.sin(a * Math.PI / 180)), r = size(L, S.n) + 14, v = L.spin || 0; S.b.push({ t, x: rnd(c * r), y: rnd(d * r), vx: rnd(-d * v), vy: rnd(c * v), s, fresh: true }); S.n++; S.still = false; S.chain = 0; S.quiet = 0; S.tick = 0; }
// 1/60초 나아간다. 생긴 일을 돌려준다: { k: 'mix', a, b, t, x, y, s } | { k: 'split', from, x, y, s } | null. 다 멈추면 S.still
export function step(L, S) {
  const b = S.b, H = hot(L); S.still = false; S.tick++;
  for (const o of b) { const d = len(o.x, o.y) || 1e-6, g = 700 * Math.min(1, d / 25); o.vx = (o.vx - o.x / d * g * K) * .965; o.vy = (o.vy - o.y / d * g * K) * .965; o.px = o.x; o.py = o.y; o.x += o.vx * K; o.y += o.vy * K; }
  let m = null, near = 1e9, ray = null;
  for (let it = 0; it < 6; it++) for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    const p = b[i], q = b[j]; if (p.s !== q.s) continue; const dx = q.x - p.x, dy = q.y - p.y, r = RAD[p.t] + RAD[q.t]; if (dx > r + 1 || dx < -r - 1 || dy > r + 1 || dy < -r - 1) continue; const d = len(dx, dy) || 1e-6; if (d >= r + .6) continue;
    if (!it) { if (p.t === LIGHT || q.t === LIGHT) { if (!ray) ray = [i, j]; } else { const w = pair(p.t, q.t); if (w && d - r < near) { const X = (p.x + q.x) / 2, Y = (p.y + q.y) / 2; if (!w[3] || len(X, Y) < H) { near = d - r; m = [i, j, w[2], X, Y]; } } } }
    if (d < r) { const a = RAD[p.t] ** 2, c = RAD[q.t] ** 2, f = (r - d) / d / (a + c); p.x -= dx * f * c; p.y -= dy * f * c; q.x += dx * f * a; q.y += dy * f * a; p.hit = q.hit = true; }
  }
  let top = 0;
  for (const o of b) { o.vx = (o.x - o.px) * 60; o.vy = (o.y - o.py) * 60; if (o.hit) { o.fresh = false; o.hit = false; } const v = len(o.vx, o.vy); if (v < 7) { o.x = o.px; o.y = o.py; o.vx = o.vy = 0; } if (v > top) top = v; }
  if (ray) { const [i, j] = ray, k = b[i].t === LIGHT ? j : i, l = k === j ? i : j, o = b[k], from = o.t, ev = { k: 'split', from, x: o.x, y: o.y, s: o.s }; if (from > 0 && from !== LIGHT) o.t = from - 1; b.splice(l, 1); blast(b, o, 120); S.quiet = 0; return ev; }
  if (m) { const [i, j, t, x, y] = m, s = b[i].s, ev = { k: 'mix', a: { ...b[i] }, b: { ...b[j] }, t, x, y, s }; b.splice(j, 1); b.splice(i, 1); const o = { t, x, y, vx: 0, vy: 0, s }; blast(b, o, 230); b.push(o); S.chain++; if (S.chain > S.best) S.best = S.chain; S.quiet = 0; return ev; }
  S.quiet = top < 9 ? S.quiet + 1 : 0;
  if (S.quiet > 8 || S.tick > 900) { S.still = true; const R = size(L, S.n); S.out = b.some(o => len(o.x, o.y) + RAD[o.t] > R); }
  return null;
}
function blast(b, c, p) { for (const o of b) { if (o === c || o.s !== c.s) continue; const dx = o.x - c.x, dy = o.y - c.y, d = len(dx, dy) || 1, e = Math.max(0, d - RAD[o.t]); if (e < 90) { const v = p * (1 - e / 90) * Math.min(1.3, 30 / RAD[o.t]); o.vx += dx / d * v; o.vy += dy / d * v; } } }
export function shoot(L, S0, t, a, s = 0) { const S = copy(S0); put(L, S, t, a, s); while (!S.still) step(L, S); return S; }
export const count = S => { const n = [0, 0, 0, 0, 0, 0]; for (const o of S.b) if (o.t < 6) n[o.t]++; return n; };
export const done = (L, S) => { const n = count(S); return L.goal.every((g, t) => g < 0 ? !n[t] : n[t] >= g); };
// 공이 처음 무엇에 닿을 때까지의 길. 다른 공은 멈춰 있는 것으로 본다
export function path(L, S0, t, a, s = 0) { const S = { ...copy(S0), b: [] }, rest = S0.b.filter(o => o.s === s); put(L, S, t, a, s); const o = S.b[0], out = [[o.x, o.y]]; for (let i = 0; i < 240; i++) { step(L, S); if (!S.b.length) break; out.push([o.x, o.y]); const h = rest.find(q => len(q.x - o.x, q.y - o.y) < RAD[q.t] + RAD[t] + 1); if (h) return { pts: out, hit: h }; if (S.still) break; } return { pts: out, hit: null }; }
export const mirror = L => ({ ...L, init: L.init.map(([t, x, y, s = 0]) => [t, -x, y, L.twin ? 1 - s : s]), spin: L.spin ? -L.spin : 0, block: L.block?.map(([a, b]) => [(540 - b) % 360, (540 - a) % 360]), sol: L.sol?.map(m => [m[0], (540 - m[1]) % 360, L.twin ? 1 - m[2] : 0]) });
