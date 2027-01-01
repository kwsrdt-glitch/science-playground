// 다리 건설 점검. node tools/check-bridge.mjs [단계 시작] [단계 끝] [흉내 횟수]
// 1) bridge-solutions.json 의 본보기가 실제로 놓을 수 있는 모양인지, 별이 몇 개인지  2) 단계마다 별 3개 본보기가 있는지
// 3) 아무렇게나 한 학생·세모만 흉내 낸 학생이 얼마나 통과하는지(찍어서 넘어가기)
import { readFileSync } from 'node:fs';
import { LEVELS } from '../games/03/levels.js';
import { Sim, refuse, stars, spent, used, ready } from '../games/03/sim.js';
const ALL = JSON.parse(readFileSync(new URL('bridge-solutions.json', import.meta.url))), [A = 1, B = A, N = 120] = process.argv.slice(2).map(Number), to25 = process.argv.length < 3 ? 25 : B;
let z = 99; const R = () => (z = z * 16807 % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0], q4 = v => Math.round(v * 4) / 4, pts = l => l.flatMap(b => [[b[0], b[1]], [b[2], b[3]]]), same = (a, b) => a.slice(0, 4).join() === b.slice(0, 4).join();
// 그 단계의 놀이 방식으로 만들 수 있는 모양인지
function illegal(l, bars) {
  if (spent(bars) > l.money + 1e-6) return '돈';
  if (l.mode === 'cut') return !ready(l, bars) ? '덜 뺌' : bars.some(b => !l.start.some(s => same(s, b))) ? '없던 막대' : '';
  if (l.mode === 'swap') return bars.length !== l.start.length || bars.some((b, i) => !same(l.start[i], b)) || used(l, bars) > l.swap ? '바꾼 수' : '';
  if (l.mode === 'move') return bars.length !== l.start.length ? '막대 수' : '';
  if (l.mode === 'hang' && bars.length > l.max.ball) return '쇠공 수';
  const mine = bars.filter(b => !(l.start || []).some(s => same(s, b))); if (l.max && mine.length > l.max) return '막대 수';
  for (let i = 0; i < mine.length; i++) { const why = refuse(l.max ? { ...l, max: null } : l, [...(l.start || []), ...mine.slice(0, i)], mine[i]); if (why) return why + ' ' + mine[i]; } return '';
}
function wild(l, fixed, wise) {
  if (l.mode === 'cut') { const b = [...l.start]; while (!ready(l, b)) b.splice(R() * b.length | 0, 1); return b; }
  if (l.mode === 'swap') { const b = l.start.map(x => [...x]); for (let i = 0; i < l.swap; i++) pick(b)[4] = 'steel'; return b; }
  if (l.mode === 'move') { const m = {}; for (const [x, y] of pts(l.start)) if (!fixed.includes(String([x, y]))) m[[x, y]] ??= wise ? [x, y - R() * 1.2] : [q4(x + R() - .5), q4(y + R() * 2 - 1)]; return l.start.map(b => [...(m[[b[0], b[1]]] || [b[0], b[1]]), ...(m[[b[2], b[3]]] || [b[2], b[3]]), b[4]]); }
  if (l.mode === 'hang') { const d = fixed.filter(f => !l.anchors.some(a => String(a) === f)), b = []; for (let i = 0; i < l.max.ball; i++) { const q = d.splice(R() * d.length | 0, 1)[0].split(',').map(Number); b.push([...q, ...q, 'ball']); } return b; }
  const bars = [...(l.start || [])], dots = [...new Set([...fixed, ...pts(bars).map(String)])].map(s => s.split(',').map(Number)), ms = l.mats.filter(m => m !== 'ball'), n0 = bars.length;
  for (let i = 0; i < 500 && spent(bars) < l.money - 1 && bars.length < 60 && !(l.max && bars.length - n0 >= l.max); i++) { const a = pick(dots); let to, two;
    if (wise && R() < .6) { const near = dots.filter(d => d !== a && Math.hypot(d[0] - a[0], d[1] - a[1]) < 1.6); if (!near.length) continue; const e = pick(near), h = (R() < .5 ? -1 : 1) * (.6 + R() * .6); to = [q4((a[0] + e[0]) / 2), q4((a[1] + e[1]) / 2 + h)]; two = e; } else if (R() < .6) to = pick(dots); else to = [q4(a[0] + R() * 3 - 1.5), q4(a[1] + R() * 3 - 1.5)];
    const m = pick(ms), add = [[...a, ...to, m], ...(two ? [[...two, ...to, m]] : [])]; if (add.some(x => refuse(l, bars, x)) || spent([...bars, ...add]) > l.money) continue; bars.push(...add); if (!dots.some(d => String(d) === String(to))) dots.push(to); }
  if (l.mats.includes('ball')) for (let i = 0; i < 3; i++) { const d = pick(dots); if (!refuse(l, bars, [...d, ...d, 'ball'])) bars.push([...d, ...d, 'ball']); }
  return bars;
}
let bad = 0;
for (const l of LEVELS) { if (l.no < A && process.argv.length > 2 || l.no > to25) continue;
  const got = Object.entries(ALL[l.no] || {}).map(([n, b]) => { const no = illegal(l, b), s = no ? null : stars(l, b, new Sim(l, b).run()); return [n, no || '별' + s.reduce((a, v) => a + v, 0) + '(' + s.join('') + ')', s]; }), top = got.some(g => g[2]?.join('') === '111'); if (l.money < 99 && (l.max || l.best)) { bad++; console.log('돈과 개수를 함께 셈', l.no); } if (!top) bad++;
  const fixed = [...new Set([...l.anchors, ...(l.goal || []), ...pts(l.base || [])].map(String))], rate = [0, 1].map(w => { let p = 0; for (let t = 0; t < N; t++) { const b = wild(l, fixed, w); if (spent(b) <= l.money && new Sim(l, b).run(false).pass) p++; } return p; });
  console.log(`${top ? 'OK ' : '별3 없음'} ${l.no} ${l.n} | ${got.map(g => g[0] + ' ' + g[1]).join(', ')} | 아무렇게나 ${rate[0]}/${N}, 흉내 ${rate[1]}/${N}`); }
process.exitCode = bad ? 1 : 0;
