// 레이저 퍼즐 점검: 본보기 답이 별 3개인지, 가장 쉬운 답은 별이 적은지, 마구 놓거나 눈치로 맞춰 풀리는 비율. node tools/check-laser.mjs [단계 번호들]
import { LEVELS } from '../games/06/levels.js';
import { N, W, trace, happy, stars, free, turns, mirror } from '../games/06/rules.js';
const only = process.argv[2]?.split(',').map(Number); let bad = 0, seed = 7; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, ri = n => R() * n | 0, pc = x => (x * 100).toFixed(2) + '%';
const must = (ok, t) => { console.log(ok ? '  통과' : '  틀림', t); if (!ok) bad++; }, put = a => new Map(a.map(([c, t, o]) => [c, [t, o]])), score = (l, p) => { const { lit } = trace(l, p); return happy(l, lit) ? stars(l, lit) : -1; };
function ways(l) { // 빛이 지나는 칸에만 놓는 모든 방법
  let level = new Map([['', [new Map(), l.inv]]]); const out = [];
  for (let n = 0; n <= l.inv.length; n++) { const next = new Map(); for (const [p, left] of level.values()) { const { lit } = trace(l, p); if (happy(l, lit)) out.push([n, stars(l, lit), p]); if (n === l.inv.length) continue;
    for (let c = 0; c < N; c++) if (lit[c] && !p.has(c) && free(l, c)) for (const t of new Set(left)) for (let o = 0; o < turns(t); o++) { const q = new Map(p); q.set(c, [t, o]); const k = [...q].map(([a, b]) => a + b.join('')).sort().join(); if (next.has(k)) continue; const r = [...left]; r.splice(r.indexOf(t), 1); next.set(k, [q, r]); } } level = next; } return out; }
function fiddle(l, steps) { // 부품을 놓고 옮기고 돌려 보다가 나아지면 두고 나빠지면 되돌리는 학생. 통과한 뒤에도 별을 더 모으려고 계속한다
  const val = p => { const { lit } = trace(l, p); let v = 0; for (const [c, k] of l.mon) v += lit[c] === k ? 6 : lit[c] && !(lit[c] & ~k) ? 2 : 0; for (const c of l.sleep) if (lit[c]) v -= 4; return v + stars(l, lit); };
  let p = new Map(), left = [...l.inv], v = val(p), pass = 0, three = 0; for (let s = 1; s <= steps; s++) { const q = new Map(p), r = [...left], { lit } = trace(l, p), x = R(); if (x < .4 && q.size) { const c = [...q.keys()][ri(q.size)], [t, o] = q.get(c); q.set(c, [t, (o + 1) % turns(t)]); }
    else { if (!r.length || x < .65 && q.size) { const c = [...q.keys()][ri(q.size)]; r.push(q.get(c)[0]); q.delete(c); } const cs = []; for (let c = 0; c < N; c++) if (lit[c] && free(l, c) && !q.has(c)) cs.push(c); if (!cs.length) continue; const t = r.splice(ri(r.length), 1)[0]; q.set(cs[ri(cs.length)], [t, ri(turns(t))]); }
    const u = val(q); if (u >= v) { p = q; left = r; v = u; } const g = score(l, p); if (g >= 0 && !pass) pass = s; if (g === 3) { three = s; break; } } return [pass, three]; }
for (const l of LEVELS) { if (only && !only.includes(l.no)) continue; console.log(`${l.no}단계 ${l.about}`);
  const cells = [...l.src.map(s => s[0]), ...l.mon.map(m => m[0]), ...l.star, ...l.rock, ...l.sleep]; must(new Set(cells).size === cells.length, '겹친 칸 없음'); must(score(l, new Map()) < 0, '아무것도 안 놓으면 실패');
  must([...l.sol, ...l.easy].every(([c]) => free(l, c)) && score(l, put(l.sol)) === 3, '본보기 답이 별 3개'); const e = score(l, put(l.easy)); must(e >= 0 && e < 2, `가장 쉬운 답은 별 ${e}개`); const m = mirror(l); must(score(m, put(m.sol)) === 3 && score(m, put(m.easy)) === e, '좌우로 뒤집어도 같음');
  must(!l.sol.some(s => s[0] === l.demo[0]) && free(l, l.demo[0]) && score(l, put([l.demo])) < 0, '시범 자리는 답이 아님');
  const A = ways(l), three = A.filter(a => a[1] === 3); must(three.length >= 1 && three.length <= 4, `통과 ${A.length}가지, 별 3개 ${three.length}가지, 부품은 적어도 ${Math.min(...A.map(a => a[0]))}개`);
  let pass = 0, full = 0; const T = 400; for (let i = 0; i < T; i++) { const [a, b] = fiddle(l, 100); pass += a > 0; full += b > 0; } must(full / T < .4, `눈치로 100번 만지면 통과 ${pc(pass / T)}, 별 3개 ${pc(full / T)}`); }
console.log(bad ? `틀린 것 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
