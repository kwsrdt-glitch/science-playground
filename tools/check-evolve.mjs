// 세대 진화 생존 점검: node tools/check-evolve.mjs [단계…] [--n=횟수] [--size=1280x800 마당 크기] [--brief 본보기만]
// 새끼를 고르는 모든 차례를 잘하는 손과 서툰 손으로 돌려 본다. 아무거나 고르거나 도망만 다녀서는 깨지면 안 된다
import { LEVELS } from '../games/09/levels.js'; import { Season, Bugs, child, litter, pilot, rng } from '../games/09/rules.js';
const a = process.argv.slice(2), N = +(a.find(x => x.startsWith('--n='))?.slice(4) || 8), SZ = (a.find(x => x.startsWith('--size='))?.slice(7).split('x') || [1280, 800]).map(Number), only = a.filter(x => !x.startsWith('-')).map(Number), DT = 1 / 30, pc = x => (x * 100).toFixed(0) + '%';
export const seedOf = (l, i) => l.no * 1000 + i * 37;
const pre = l => l.of.length === l.ph.length ? 1 : 0; // 첫 계절 전에도 고르는 단계
export function life(l, path, hand, seed, sib = true) { // path: 철마다 고른 번호
  const r = rng(seed * 991 + 5), g = { ever: [], prey: 0, bit: 0, falls: 0 }; let tr = [], eat = 9, out;
  const live = (i, tr) => { const w = new Season(l.ph[i], tr, seedOf(l, i), { w: SZ[0], h: SZ[1], shut: [[SZ[0] - 210, SZ[1] - 210, SZ[0], SZ[1]], [0, SZ[1] - 105, 385, SZ[1]]] }); let t = 0, d = null; while (!w.over) { if ((t -= DT) <= 0) { t = hand.react; d = pilot(w, { ...hand, r }); } w.step(DT, d); } g.prey += w.prey; g.bit += w.bit; eat = w.eat; return w; };
  for (let i = 0; i < l.ph.length; i++) { let kin = []; if (i || pre(l)) { const n = i - 1 + pre(l), o = l.of[n].slice(0, l.quick ? 3 : litter(eat)), k = Math.min(path[n], o.length - 1); kin = sib ? o.filter((_, j) => j !== k).map(c => child(tr, c)) : []; tr = child(tr, o[k]); g.ever.push(...tr); }
    out = live(i, tr); if (out.over !== 'live' && kin.length) { g.falls++; tr = kin[0]; g.ever.push(...tr); out = live(i, tr); } if (out.over !== 'live') return { ok: false, at: i, why: out.over }; }
  return { ok: true, st: 1 + (g.falls === 0) + !!l.dare.ok(g), g };
}
const GOOD = { kind: 'play', react: .22, noise: .5 }, POOR = { kind: 'play', react: .42, noise: 1.3 };
for (const l of LEVELS) { if (only.length && !only.includes(l.no)) continue;
  if (l.kind === 'bug') { // 아무거나, 눈에 띄는 것부터, 흰 것은 남기기(숨은 것은 느리게 찾음)
    const play = (see, seed) => { const r = rng(seed), w = new Bugs(l, seedOf(l, 0) + 0); for (let d = 0; d < l.grounds.length; d++) { while (!w.done) { const o = w.list.filter(b => r() < see(b, w)); w.step(.55); if (o.length) { const b = o[r() * o.length | 0]; w.tap(b.x, b.y); } } w.night(); } return w.count(l.want); }, avg = f => { const v = [...Array(40)].map((_, i) => play(f, i + 1)); return `${(v.reduce((a, b) => a + b) / 40).toFixed(1)}마리 (통과 ${pc(v.filter(x => x >= l.stars[0]).length / 40)}, 별 셋 ${pc(v.filter(x => x >= l.stars[2]).length / 40)})`; };
    console.log(`${l.no} ${l.name}\n  아무거나 ${avg(() => .3)}\n  눈에 띄는 것부터 ${avg((b, w) => b.c === w.ground ? .03 : .2)}\n  흰 것만 빼고 보이는 것 ${avg((b, w) => b.c === 'white' ? 0 : b.c === w.ground ? .04 : .3)}\n  숨은 것도 찾아서 ${avg((b, w) => b.c === 'white' ? 0 : b.c === w.ground ? .2 : .3)}`); continue; }
  if (a.includes('--brief')) { let o = 0; for (let i = 1; i <= 40; i++) o += life(l, l.sol, GOOD, i * 77).ok; console.log(l.no, SZ.join('x'), '본보기', pc(o / 40)); continue; }
  const k = l.of.length, big = k > 4, rr = rng(3), P = [...Array(big ? 90 : 3 ** k)].map((_, c) => { if (big) return l.of.map(() => rr() * 3 | 0); const p = []; for (let j = 0; j < k; j++) { p.push(c % 3); c = c / 3 | 0; } return p; }), rate = (p, h, n = N, s) => { let o = 0; for (let i = 1; i <= n; i++) o += life(l, p, h, i * 77, s).ok; return o / n; };
  const avgPrey = [...Array(20)].map((_, i) => life(l, l.sol, GOOD, i * 77 + 77)).filter(o => o.ok).map(o => `${o.g.prey}/${o.g.bit}`).join(" "); const A = P.map(p => [rate(p, GOOD), p]).sort((a, b) => b[0] - a[0]), say = p => p.map((c, j) => l.of[j][c]).join(' '), mean = h => P.reduce((a, p) => a + rate(p, h, 4), 0) / P.length, st = [0, 0, 0, 0]; for (let i = 1; i <= 40; i++) { const o = life(l, l.sol, GOOD, i * 77); st[o.ok ? o.st : 0]++; }
  console.log(`${l.no} ${l.name}\n  본보기(${say(l.sol)}) 잘하는 손 ${pc(rate(l.sol, GOOD, 40))} 서툰 손 ${pc(rate(l.sol, POOR, 40))} 형제 없이 ${pc(rate(l.sol, GOOD, 40, false))} | 별 0·1·2·3개 ${st}\n  아무거나 고르기 잘하는 손 ${pc(A.reduce((a, b) => a + b[0], 0) / A.length)} 서툰 손 ${pc(mean(POOR))}\n  좋은 차례 ${A.slice(0, 5).map(x => `${say(x[1])} ${pc(x[0])}`).join(' / ')}\n  나쁜 차례 ${say(A.at(-1)[1])} ${pc(A.at(-1)[0])}\n  본보기 잡아먹은 수/큰 천적에 물린 수 ${avgPrey}\n  가만히 ${pc(Math.max(...P.map(p => rate(p, { kind: 'still', react: 1 }, 3))))} 도망만 ${pc(Math.max(...P.map(p => rate(p, { kind: 'flee', react: .22, noise: .3 }, 3))))}`);
}
