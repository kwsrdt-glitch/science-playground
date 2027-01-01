// 레이저 퍼즐 점검: 본보기 답이 별 3개인지, 가장 쉬운 답은 별이 적은지, 마구 놓거나 눈치로 맞춰 풀리는 비율. node tools/check-laser.mjs [단계 번호들]
import { LEVELS } from '../games/06/levels.js';
import { STORY } from '../games/06/story.js';
import { N, W, trace, through, step, happy, stars, free, turns, bare, mirror } from '../games/06/rules.js';
const only = process.argv[2]?.split(',').map(Number); let bad = 0, seed = 7; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, ri = n => R() * n | 0, pc = x => (x * 100).toFixed(2) + '%';
const must = (ok, t) => { console.log(ok ? '  통과' : '  틀림', t); if (!ok) bad++; }, put = (l, a) => { const p = bare(l); for (const [c, t, o] of a) p.set(c, [t, o]); return p; }, score = (l, p) => { const { lit } = trace(l, p); return happy(l, lit) ? stars(l, lit) : -1; };
function ways(l) { // 빛이 닿는 칸마다 비울지 무엇을 놓을지 차례로 정해 모든 방법을 한 번씩만 센다. 틀린 색이 닿거나 모자란 색을 더 얻을 수 없으면 그만둔다
  const solid = new Set([...l.rock, ...l.src.map(s => s[0])]), want = new Map([...l.mon, ...l.sleep.map(c => [c, 0])]), fix = new Set(l.fix.map(f => f[0])), p = bare(l), und = new Set(), left = {}, out = []; for (let c = 0; c < N; c++) if (free(l, c) || fix.has(c)) und.add(c); for (const t of l.inv) left[t] = (left[t] || 0) + 1;
  const seen = new Uint8Array(N * 8), lit = new Uint8Array(N);
  (function go(n) { seen.fill(0); lit.fill(0); let front = -1, more = 0; const q = l.src.map(s => [...s]);
    while (q.length) { const [c, d, k0] = q.pop(), m = step(c, d); if (m < 0 || solid.has(m)) continue; const k = k0 & ~seen[m * 8 + d]; if (!k) continue; seen[m * 8 + d] |= k; lit[m] |= k; if (want.has(m)) { if (k & ~want.get(m)) return; continue; } if (und.has(m) && (n || fix.has(m))) { front = m; more |= k; continue; } const x = p.get(m); if (x) for (const [e, j] of through(x, d, k)) q.push([m, e, j]); else q.push([m, d, k]); }
    if (front < 0) { if (happy(l, lit)) out.push([l.inv.length - n, stars(l, lit)]); return; } for (const [c, k] of l.mon) if (k & ~lit[c] & ~more) return;
    und.delete(front); if (fix.has(front)) { const was = p.get(front); for (let o = 0; o < turns(was[0]); o++) { p.set(front, [was[0], o]); go(n); } p.set(front, was); } else { go(n); for (const t in left) if (left[t]) { left[t]--; for (let o = 0; o < turns(t); o++) { p.set(front, [t, o]); go(n - 1); } p.delete(front); left[t]++; } } und.add(front); })(l.inv.length); return out; }
function fiddle(l, steps) { // 부품을 놓고 옮기고 돌려 보다가 나아지면 두고 나빠지면 되돌리는 학생. 통과한 뒤에도 별을 더 모으려고 계속한다
  const val = p => { const { lit } = trace(l, p); let v = 0; for (const [c, k] of l.mon) v += lit[c] === k ? 6 : lit[c] && !(lit[c] & ~k) ? 2 : 0; for (const c of l.sleep) if (lit[c]) v -= 4; return v + stars(l, lit); };
  const fix = new Set(l.fix.map(f => f[0])), mine = q => [...q.keys()].filter(c => !fix.has(c)); let p = bare(l), left = [...l.inv], v = val(p), pass = 0, three = 0; for (let s = 1; s <= steps; s++) { const q = new Map(p), r = [...left], { lit } = trace(l, p), x = R(); if ((x < .4 || !l.inv.length) && q.size) { const c = [...q.keys()][ri(q.size)], [t, o] = q.get(c); q.set(c, [t, (o + 1) % turns(t)]); }
    else { const m = mine(q); if (!r.length || x < .65 && m.length) { const c = m[ri(m.length)]; r.push(q.get(c)[0]); q.delete(c); } const cs = []; for (let c = 0; c < N; c++) if (lit[c] && free(l, c) && !q.has(c)) cs.push(c); if (!cs.length) continue; const t = r.splice(ri(r.length), 1)[0]; q.set(cs[ri(cs.length)], [t, ri(turns(t))]); }
    const u = val(q); if (u >= v) { p = q; left = r; v = u; } const g = score(l, p); if (g >= 0 && !pass) pass = s; if (g === 3) { three = s; break; } } return [pass, three]; }
for (const l of LEVELS) { if (only && !only.includes(l.no)) continue; console.log(`${l.no}단계 ${l.about}`);
  const cells = [...l.src.map(s => s[0]), ...l.mon.map(m => m[0]), ...l.star, ...l.rock, ...l.sleep, ...l.fix.map(f => f[0])]; must(new Set(cells).size === cells.length, '겹친 칸 없음'); must(score(l, bare(l)) < 0, '아무것도 안 놓으면 실패');
  must([...l.sol, ...l.easy].every(([c]) => free(l, c) || l.fix.some(f => f[0] === c)) && score(l, put(l, l.sol)) === 3, '본보기 답이 별 3개'); const e = score(l, put(l, l.easy)); must(e >= 0 && e < 2, `가장 쉬운 답은 별 ${e}개`); const m = mirror(l); must(score(m, put(m, m.sol)) === 3 && score(m, put(m, m.easy)) === e, '좌우로 뒤집어도 같음');
  if (STORY[l.id]?.some(s => s.show === 'drag' || s.show === 'turn')) must(!l.sol.some(s => s[0] === l.demo[0]) && score(l, put(l, [l.demo])) < 0, '시범 자리는 답이 아님');
  const A = ways(l), three = A.filter(a => a[1] === 3); must(three.length >= 1 && three.length <= 2, `통과 ${A.length}가지, 별 3개 ${three.length}가지, 부품은 적어도 ${Math.min(...A.map(a => a[0]))}개`);
  let pass = 0, full = 0; const T = 300; for (let i = 0; i < T; i++) { const [a, b] = fiddle(l, 100); pass += a > 0; full += b > 0; } must(pass / T < (l.no === 1 ? .5 : .25) && full / T < .1, `눈치로 100번 만지면 통과 ${pc(pass / T)}, 별 3개 ${pc(full / T)}`); }
console.log(bad ? `틀린 것 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
