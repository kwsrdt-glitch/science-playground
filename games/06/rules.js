// 레이저 퍼즐 규칙. 판은 가로 10칸, 세로 6칸. 칸 번호 = 줄 × 10 + 칸. 빛은 여덟 방향(0 오른쪽부터 시계 방향으로 45도씩)
// 색은 빨강 1, 초록 2, 파랑 4 를 더한 수: 노랑 3, 자홍 5, 청록 6, 하양 7
export const W = 10, H = 6, N = W * H;
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
export const step = (c, d) => { const x = c % W + DX[d], y = (c / W | 0) + DY[d]; return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
const NEXT = Array.from({ length: N }, (_, c) => DX.map((_, d) => step(c, d)));
// 부품: M 거울, H 반쪽 거울(막대 방향 o × 45도), P 프리즘, G 쐐기 유리(넓은 쪽이 아래에서 시작해 90도씩), F1·F2·F3·F4 색유리
export const turns = t => t[0] === 'F' ? 1 : 4;
const side = (d, o) => { const k = (2 + 2 * o - d + 8) % 8; return k % 4 === 0 ? 0 : k < 4 ? 1 : 7; }; // 넓은 쪽으로 꺾인다. 넓은 쪽이나 뾰족한 쪽으로 똑바로 들어오면 그냥 지나간다
export function through([t, o], d, k) { // 부품에 들어온 빛 → 나가는 빛 [방향, 색]들
  if (t === 'M') return d % 4 === o ? [] : [[(2 * o - d + 8) % 8, k]];
  if (t === 'H') return d % 4 === o ? [[d, k]] : [[d, k], [(2 * o - d + 8) % 8, k]];
  const s = side(d, o);
  if (t === 'G') return [[(d + s) % 8, k]];
  if (t === 'P') return s ? [[d, k & 1], [(d + s) % 8, k & 2], [(d + 2 * s) % 8, k & 4]].filter(x => x[1]) : [[d, k]];
  return k & +t[1] ? [[d, k & +t[1]]] : [];
}
// put: Map(칸 → [부품, 방향]). 판에 박혀 돌리기만 되는 부품(l.fix)도 여기에 넣는다(bare 로 시작). 돌려주는 것: lit 칸마다 닿은 색, segs [칸, 방향, 색, 끝(0 이어짐, 1 벽, 2 바위·손전등, 3 몬스터)]
export function trace(l, put) {
  const seen = new Uint8Array(N * 8), lit = new Uint8Array(N), out = new Uint8Array(N * 8), q = l.src.map(([c, d, k]) => [c, d, k]), solid = new Set([...l.rock, ...l.src.map(s => s[0])]), mon = new Map(l.mon), sleep = new Set(l.sleep);
  while (q.length) { const [c, d, k0] = q.pop(); out[c * 8 + d] |= k0; const n = NEXT[c][d]; if (n < 0 || solid.has(n)) continue; const k = k0 & ~seen[n * 8 + d]; if (!k) continue; seen[n * 8 + d] |= k; lit[n] |= k; if (mon.has(n) || sleep.has(n)) continue; const p = put.get(n); if (p) for (const [e, j] of through(p, d, k)) q.push([n, e, j]); else q.push([n, d, k]); }
  return { lit, segs() { const r = []; out.forEach((k, i) => { if (!k) return; const c = i >> 3, d = i & 7, n = NEXT[c][d]; r.push([c, d, k, n < 0 ? 1 : solid.has(n) ? 2 : mon.has(n) || sleep.has(n) ? 3 : 0]); }); return r; } };
}
export const bare = l => new Map(l.fix.map(([c, t, o]) => [c, [t, o]]));
export const happy = (l, lit) => l.mon.every(([c, k]) => lit[c] === k) && !l.sleep.some(c => lit[c]);
export const stars = (l, lit) => l.star.filter(c => lit[c]).length;
export const free = (l, c) => !l.rock.includes(c) && !l.star.includes(c) && !l.sleep.includes(c) && !l.fix.some(f => f[0] === c) && !l.mon.some(m => m[0] === c) && !l.src.some(s => s[0] === c);
// 좌우로 뒤집은 판(옆자리 베끼기 막기)
export const mirror = l => { const f = c => (c / W | 0) * W + W - 1 - c % W, o = ([c, t, r]) => [f(c), t, (4 - r) % 4]; return { ...l, src: l.src.map(([c, d, k]) => [f(c), (12 - d) % 8, k]), mon: l.mon.map(([c, k]) => [f(c), k]), rock: l.rock.map(f), star: l.star.map(f), sleep: l.sleep.map(f), fix: l.fix.map(o), sol: l.sol.map(o), easy: l.easy.map(o), demo: o(l.demo), mark: l.mark.map(f) }; };
export const RGB = { 1: '#ff4a42', 2: '#3fdc6c', 3: '#ffd73a', 4: '#4d8dff', 5: '#ff62c8', 6: '#58e6ec', 7: '#f6f8ff' };
