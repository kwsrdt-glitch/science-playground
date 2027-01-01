// 감염병 막기 점검: 단계마다 가장 좋은 답이 맞는지, 아무렇게나 해서 얼마나 통과하는지 잰다. node tools/check-epidemic.mjs
import * as G from '../games/04/rules.js';
import { LEVELS } from '../games/04/levels.js';
let seed = 5; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, pick = a => a[Math.floor(R() * a.length)], pc = (a, f) => (a.filter(f).length / a.length * 100).toFixed(1) + '%';
const DEMO = { ep4: [[2, 7.5, 4, 1], [5, 3.75, 4, 1], [8, 5.25, 4, 1]] }; // 광장 본보기 답: [초, x, y, 세로인가]. 찾기만으로는 놓칠 수 있어 함께 잰다
let bad = 0;
for (const l of LEVELS) {
  let best, tries, lazy;
  if (l.kind === 'vac') {
    const M = new Map(), f = s => { if (G.over(l, s)) return G.saved(s); const k = s.I.join('') + s.w; if (!M.has(k)) M.set(k, Math.max(...G.moves(l, s).map(m => f(G.play(l, s, m))))); return M.get(k); }; best = f(G.begin(l));
    const run = p => { let s = G.begin(l); while (!G.over(l, s)) s = G.play(l, s, p(s)); return G.saved(s); };
    tries = Array.from({ length: 4000 }, () => run(s => l.nurse != null ? pick(G.moves(l, s)) : pick([...G.next(l, s)]))); lazy = run(s => l.nurse != null ? s.w : [...G.next(l, s)].sort((a, b) => a - b)[0]);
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
