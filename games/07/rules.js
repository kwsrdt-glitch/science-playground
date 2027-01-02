// 별 살리기 규칙. 화면과 점검 도구가 함께 쓴다. 1/60초마다 같은 계산을 한다(운이 없다)
// 공 { t: 0 H, 1 He, 2 C, 3 O, 4 Si, 5 Fe, x, y, vx, vy, w: 합쳐지기까지 달아오른 정도 }. 좌표는 별의 가운데가 (0, 0)
// 합치기는 실제 핵융합의 앞뒤 무게(질량수)가 맞는 것만 쓴다: 1×4=4, 4×3=12, 12+4=16, 16+16=28+4, 28+28=56
export const MASS = [1, 4, 12, 16, 28, 56], SYM = ['H', 'He', 'C', 'O', 'Si', 'Fe'], NAME = ['수소', '헬륨', '탄소', '산소', '규소', '철'], RAD = [14, 18, 22, 25, 29, 33];
// need 모여야 하는 수, heat 필요한 뜨거움(1~3), push 별을 밀어내는 힘
export const FUSE = [{ from: [0, 0, 0, 0], to: 1, heat: 1, push: 20 }, { from: [1, 1, 1], to: 2, heat: 2, push: 13 }, { from: [2, 1], to: 3, heat: 2, push: 9 }, { from: [3, 3], to: 4, heat: 3, push: 7, out: 1 }, { from: [4, 4], to: 5, heat: 3, push: 4 }];
export const DIM = 50, HOT = 88, HOTTER = 74; // 꺼지는 크기, 뜨거운 크기, 아주 뜨거운 크기
export const heat = R => R <= HOTTER ? 3 : R <= HOT ? 2 : 1;
export const pull = (L, t) => { const w = L.wave ? ((t / L.wave[1]) % 1) : 0; return L.pull + (L.grow || 0) * t + (L.wave ? L.wave[0] * (w < .5 ? 16 * w * (.5 - w) : -16 * (w - .5) * (1 - w)) : 0); }; // wave [세기, 초]: 숨 쉬듯 빨라졌다 느려졌다
const K = 1 / 60, WARM = .25, len = (x, y) => Math.sqrt(x * x + y * y), rnd = v => Math.round(v * 1000) / 1000;
export const begin = L => ({ b: L.init.map(([t, x, y]) => ({ t, x, y, vx: 0, vy: 0, w: 0 })), R: L.R, P: 0, t: 0, n: 0, made: [0, 0, 0, 0, 0, 0], end: '', chain: 0, calm: 9, best: 0 });
export const copy = S => ({ ...S, b: S.b.map(o => ({ ...o })), made: [...S.made] });
export function put(S, t, a) { const c = rnd(Math.cos(a * Math.PI / 180)), d = rnd(Math.sin(a * Math.PI / 180)), r = S.R + 16; S.b.push({ t, x: rnd(c * r), y: rnd(d * r), vx: -c * 120, vy: -d * 120, w: 0, fresh: true }); S.n++; }
// 닿아 있는 같은 공 무리
function group(b, i, t, used) { const g = [i], seen = new Set(g); for (let k = 0; k < g.length; k++) for (let j = 0; j < b.length; j++) if (b[j].t === t && !seen.has(j) && !used.has(j) && len(b[j].x - b[g[k]].x, b[j].y - b[g[k]].y) < RAD[t] * 2 + 1.5) { seen.add(j); g.push(j); } return g; }
// 한 걸음. 생긴 일들을 돌려준다: { k: 'fuse', i: FUSE 번호, x, y, was } | { k: 'lost', o } | { k: 'end', why }
export function step(L, S, slow = 1) {
  if (S.end) return []; const b = S.b, ev = []; S.t += K; S.calm += K; if (S.calm > 1.1) S.chain = 0;
  const give = S.P * Math.min(1, 7 * K); S.P -= give; const fe = b.filter(o => o.t === 5).length; S.R += give - pull(L, S.t) * slow * (1 + .1 * Math.max(0, fe - (L.fe || 0))) * K;
  for (const o of b) { const d = len(o.x, o.y) || 1e-6, g = 800 * Math.min(1, d / 22); o.vx = (o.vx - o.x / d * g * K) * .955; o.vy = (o.vy - o.y / d * g * K) * .955; o.px = o.x; o.py = o.y; o.x += o.vx * K; o.y += o.vy * K; }
  for (let it = 0; it < 6; it++) for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const p = b[i], q = b[j], dx = q.x - p.x, dy = q.y - p.y, r = RAD[p.t] + RAD[q.t]; if (dx > r || dx < -r || dy > r || dy < -r) continue; const d = len(dx, dy) || 1e-6; if (d < r) { const A = RAD[p.t] ** 2, C = RAD[q.t] ** 2, f = (r - d) / d / (A + C); p.x -= dx * f * C; p.y -= dy * f * C; q.x += dx * f * A; q.y += dy * f * A; } }
  for (const o of b) { o.vx = (o.x - o.px) * 60; o.vy = (o.y - o.py) * 60; if (len(o.x, o.y) < S.R - 4) o.fresh = false; }
  // 달아오르기와 합쳐지기
  const h = heat(S.R), ready = new Set(), used = new Set(); let fire = null;
  for (let i = 0; i < b.length; i++) { const o = b[i]; for (let f = 0; f < 5 && !fire; f++) { const F = FUSE[f]; if (L.mix && !L.mix.includes(f) || F.heat > h || F.from[0] !== o.t) continue; let g = null;
    if (f === 2) { const j = b.findIndex((q, j) => q.t === 1 && len(q.x - o.x, q.y - o.y) < RAD[1] + RAD[2] + 1.5); if (j >= 0) g = [i, j]; } else { g = group(b, i, o.t, used); g = g.length >= F.from.length ? g.slice(0, F.from.length) : null; }
    if (!g) continue; for (const j of g) ready.add(j); if (g.every(j => b[j].w >= WARM)) fire = [f, g]; } }
  b.forEach((o, i) => { o.w = ready.has(i) ? o.w + K : 0; });
  if (fire) { const [f, g] = fire, F = FUSE[f], m = g.map(i => b[i]), x = m.reduce((a, o) => a + o.x, 0) / m.length, y = m.reduce((a, o) => a + o.y, 0) / m.length; for (const i of [...g].sort((a, c) => c - a)) b.splice(i, 1);
    const o = { t: F.to, x, y, vx: 0, vy: 0, w: 0 }; for (const q of b) { const dx = q.x - x, dy = q.y - y, d = len(dx, dy) || 1, e = Math.max(0, d - RAD[q.t]); if (e < 80) { const v = (110 + F.push * 6) * (1 - e / 80); q.vx += dx / d * v; q.vy += dy / d * v; } } b.push(o);
    S.made[F.to]++; S.chain = S.calm < 1.1 ? S.chain + 1 : 1; S.calm = 0; S.best = Math.max(S.best, S.chain); S.P += F.push * (L.power || 1); ev.push({ k: 'fuse', i: f, x, y, was: m.map(o => ({ ...o })), o }); }
  for (let i = b.length - 1; i >= 0; i--) { const o = b[i]; if (!o.fresh && len(o.x, o.y) > S.R + RAD[o.t] * .6) { b.splice(i, 1); ev.push({ k: 'lost', o }); } }
  if (L.goal ? L.goal.every((v, t) => S.made[t] >= v) : S.t >= L.time) S.end = 'win'; else if (S.R <= DIM) S.end = 'dim'; else if (S.R >= L.orbit) S.end = 'big';
  if (S.end) ev.push({ k: 'end', why: S.end }); return ev;
}
// 겨눈 공이 처음 닿는 자리
export function path(S, t, a) { const c = Math.cos(a * Math.PI / 180), d = Math.sin(a * Math.PI / 180); let best = S.R + 16, hit = null; for (const o of S.b) { const along = o.x * c + o.y * d, off = Math.abs(o.x * d - o.y * c), r = RAD[t] + RAD[o.t]; if (along > 0 && off < r) { const at = along + Math.sqrt(r * r - off * off); if (!hit || at > best) { best = at; hit = o; } } } return { r: hit ? Math.min(best, S.R + 16) : 0, hit }; }
export const mirror = L => ({ ...L, init: L.init.map(([t, x, y]) => [t, -x, y]) });
