// 다리 건설 점검. node tools/check-bridge.mjs [단계번호] [찾기 횟수]
// 교과서 모양이 통과하는지, 가장 싼 답이 얼마인지(지름길 찾기), 아무렇게나·세모만 흉내 낸 다리의 통과율을 잰다
import { readFileSync } from 'node:fs';
import { LEVELS } from '../games/03/levels.js';
import { Sim, refuse, stars, spent, len, MAT } from '../games/03/sim.js';
const ALL = JSON.parse(readFileSync(new URL('bridge-solutions.json', import.meta.url))), only = +process.argv[2], N = +process.argv[3] || 900;
let z = 4242; const R = () => (z = z * 16807 % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0], q4 = v => Math.round(v * 4) / 4;
const ok = (l, bars) => bars.every((b, i) => !refuse(l, bars.slice(0, i), b)) && spent(bars) <= l.money + 1e-6, star = (l, b) => stars(l, b, new Sim(l, b).run()).join('');
for (const l of LEVELS) { if (only && l.no !== only) continue; console.log(`## ${l.no}단계 ${l.n} 돈 ${l.money}, ${l.save} 남기면 별`);
  const good = []; for (const [n, b] of Object.entries(ALL[l.no] || {})) { const s = ok(l, b) ? star(l, b) : '놓을 수 없음'; console.log(`  ${n}: ${spent(b).toFixed(1)} → ${s}`); if (s[0] === '1') good.push([n, b]); }
  const fixed = new Set([...l.anchors, ...(l.goal || []), ...l.base.flatMap(b => [[b[0], b[1]], [b[2], b[3]]])].map(String));
  for (const want of [1, 2]) for (const [n, b0] of good) { let b = b0, c = want === 2 && star(l, b0)[2] === '0' ? 99 : spent(b0); // 1 통과만, 2 무거운 손님까지
    for (let i = 0; i < N; i++) { const q = b.map(x => [...x]), r = R(), k = R() * q.length | 0;
      if (r < .35) q.splice(k, 1); else if (r < .5) q[k][4] = pick(l.mats); else if (r < .9) { const e = R() < .5 ? 0 : 2, p = [q[k][e], q[k][e + 1]]; if (fixed.has(String(p))) continue; const m = [q4(p[0] + R() * 1.5 - .75), q4(p[1] + R() * 1.5 - .75)]; for (const x of q) for (const f of [0, 2]) if (x[f] === p[0] && x[f + 1] === p[1]) [x[f], x[f + 1]] = m; } else { const ns = q.flatMap(x => [[x[0], x[1]], [x[2], x[3]]]); q.splice(k, 1, [...pick(ns), ...pick(ns), pick(l.mats)]); }
      if (spent(q) >= c - .01 || !ok(l, q)) continue; const s = new Sim(l, q).run(want === 2); if (want === 2 ? s.calm : s.pass) { b = q; c = spent(q); } }
    console.log(`  ${want === 1 ? '통과만' : '무거운 손님까지'} 가장 싸게(${n}에서): ${c.toFixed(1)}${process.argv[4] ? ' ' + JSON.stringify(b) : ''}`); }
  // 흉내: 길·받침의 이음매에서 시작해 가까운 이음매끼리 세모를 붙여 가는 학생
  for (const wise of [0, 1]) { let pass = 0, n = 150; for (let t = 0; t < n; t++) { const bars = [], dots = [...fixed].map(s => s.split(',').map(Number)); for (let i = 0; i < 600 && spent(bars) < l.money - 1; i++) { const a = pick(dots); let to, two;
        if (wise && R() < .6) { const b = dots.filter(d => d !== a && Math.hypot(d[0] - a[0], d[1] - a[1]) < 1.6); if (!b.length) continue; const c = pick(b), h = (R() < .5 ? -1 : 1) * (.6 + R() * .6); to = [q4((a[0] + c[0]) / 2), q4((a[1] + c[1]) / 2 + h)]; two = c; } else if (R() < .6) to = pick(dots); else to = [q4(a[0] + R() * 3 - 1.5), q4(a[1] + R() * 3 - 1.5)];
        const m = pick(l.mats), add = [[...a, ...to, m], ...(two ? [[...two, ...to, m]] : [])]; if (add.some(b => refuse(l, bars, b)) || spent([...bars, ...add]) > l.money) continue; bars.push(...add); if (!dots.some(d => String(d) === String(to))) dots.push(to); }
      if (new Sim(l, bars).run(false).pass) pass++; } console.log(`  ${wise ? '세모를 흉내 낸' : '아무렇게나'} 통과 ${pass}/${n}`); } }
