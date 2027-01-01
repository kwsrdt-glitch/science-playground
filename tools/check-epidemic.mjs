// 감염병 막기 점검: 단계마다 가장 좋은 답이 맞는지, 아무렇게나 해서 얼마나 통과하는지 잰다. node tools/check-epidemic.mjs
import * as G from '../games/04/rules.js';
import { LEVELS } from '../games/04/levels.js';
let seed = 5; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, pick = a => a[Math.floor(R() * a.length)], pc = (a, f) => (a.filter(f).length / a.length * 100).toFixed(1) + '%';
const DEMO = { ep11: [[0, 13.5, 4, 1], [9, 3.75, 4, 1], [12, 1.875, 3.75, 0], [17, 1.5, 5.875, 1]], ep4: [[2, 7.5, 4, 1], [5, 3.75, 4, 1], [8, 5.25, 4, 1]] }; // 광장 본보기 답: [초, x, y, 세로인가]. 찾기만으로는 놓칠 수 있어 함께 잰다
let bad = 0;
const only = process.argv.slice(2).map(Number); // 단계 번호를 적으면 그 단계만
for (const l of LEVELS) {
  if (only.length && !only.includes(l.no)) continue;
  let best, tries, lazy;
  if (l.kind === 'find') { const bad1 = l.boards.filter(b => G.fits(b).length !== 1 || G.fits(b)[0] !== b.first).length; bad += bad1; console.log(`${l.no}단계 ${bad1 ? '틀림' : '맞음'}: 마을 ${l.boards.length}개, 답이 하나가 아닌 마을 ${bad1}, 찍어서 한 번에 맞힘 ${(100 / l.boards[0].at.length).toFixed(0)}%`); continue; }
  if (l.kind === 'plan') {
    const C = l.at.flatMap((_, i) => G.can(l, i) ? [i] : []), comb = (k, s = 0) => k ? C.slice(s).flatMap((v, i) => comb(k - 1, s + i + 1).map(c => [v, ...c])) : [[]]; tries = comb(l.picks).map(c => G.plan(l, c).n); best = Math.max(...tries); lazy = G.plan(l, []).n;
  } else if (l.kind === 'vac') { // 좋은 수 W 갈래씩 남기며 찾는다
    const key = s => JSON.stringify([s.I, s.t, s.w, s.b, s.n, s.F, s.D]), ill = s => l.baby?.some(i => s.I[i] === 1), W = 120; let B = [G.begin(l)]; best = 0;
    while (B.length) { const N = new Map(); for (const s of B) { const M = G.moves(l, s); for (const m of M.length ? M : [null]) { const n = G.play(l, s, m); if (ill(n)) continue; if (G.over(l, n) || n.t > 12) { best = Math.max(best, G.saved(l, n)); continue; } const k = key(n); if (N.has(k)) continue; let z = n, h = G.saved(l, n) * .3; for (let i = 0; i < 3; i++) { z = G.spread(l, z).s; h += G.healthy(z) * (i + 1) * .3 - (ill(z) ? 2 : 0); } N.set(k, [h, n]); } } B = [...N.values()].sort((a, b) => b[0] - a[0]).slice(0, W).map(x => x[1]); }
    const run = p => { let s = G.begin(l); while (!G.over(l, s) && s.t < 15) s = p(s); return G.saved(l, s); };
    const near = s => { const M = G.moves(l, s), X = G.next(l, s); if (!M.length) return [null]; if (l.nurse != null) return M; const o = l.pud ? M.filter(k => l.pud[k][2].some(i => s.I[i] === 1) && l.pud[k][2].some(i => X.has(i))) : l.fence ? M.filter(k => l.roads[k].slice(0, 2).some(i => s.I[i] === 1)) : M.filter(i => X.has(i)); return o.length ? o : M; };
    tries = Array.from({ length: 1500 }, () => run(s => G.play(l, s, pick(near(s))))); lazy = run(s => G.spread(l, s).s);
  } else if (l.kind === 'class') {
    const S = G.sit(l), mv = S => S.flatMap((v, i) => v === null ? [] : S.flatMap((u, j) => u === null ? [[i, j]] : [])), end = S => G.well(G.settle(l, S));
    tries = mv(S).flatMap(m => { const Z = G.shift(S, m); return mv(Z).map(k => end(G.shift(Z, k))); }); best = Math.max(...tries); lazy = end(S);
  } else {
    const cuts = g => g.rooms.flatMap(q => [1, 0].flatMap(t => { const o = [], lo = t ? q[0] : q[1], hi = t ? q[2] : q[3]; for (let p = lo + G.GAP; p <= hi - G.GAP; p += .75) o.push(t ? [p, (q[1] + q[3]) / 2, 1] : [(q[0] + q[2]) / 2, p, 0]); return o; }));
    tries = Array.from({ length: 400 }, () => { const g = new G.Plaza(l); while (g.left && g.mixed) { g.run(Math.max(0, g.ready - g.t) + .4 + R() * 3); const c = cuts(g); if (!c.length) break; g.cut(...pick(c)); } return g.run().safe; }); lazy = new G.Plaza(l).run().safe;
    const free = g => { const d = new Set(g.M.filter(m => m.s).map(m => g.home(m))); return g.M.filter(m => !m.s && !d.has(g.home(m))).length; }; let B = [new G.Plaza(l)]; best = 0;
    for (let t = 0; t < 12; t++) { const N = [...B]; for (const b of B) { best = Math.max(best, b.copy().run().safe); if (b.left) for (const c of cuts(b)) { const n = b.copy(); if (n.cut(...c)) N.push(n); } } B = N.map(b => [free(b) + b.left * .9, b]).sort((a, b) => b[0] - a[0]).slice(0, 16).map(x => x[1].copy().run(1)); }
  }
  if (DEMO[l.id]) { const g = new G.Plaza(l); for (const [t, ...c] of DEMO[l.id]) { g.run(t - g.t + 1e-4); g.cut(...c); } best = Math.max(best, g.run().safe); }
  const ok = l.kind === 'plaza' ? best >= l.best : best === l.best; bad += !ok || lazy >= l.pass;
  console.log(`${l.no}단계 ${ok ? '맞음' : '틀림'}: 가장 좋은 답 ${best}(정한 값 ${l.best}), 가만히 ${lazy}, 아무렇게나 통과 ${pc(tries, x => G.stars(l, x) > 0)}, 별 3개 ${pc(tries, x => G.stars(l, x) === 3)}`);
}
process.exit(bad ? 1 : 0);
