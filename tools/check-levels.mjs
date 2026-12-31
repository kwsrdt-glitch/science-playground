// 단계 점검: node tools/check-levels.mjs [단계 번호…]
// 풀이대로 하면 별 3개인지, 1초쯤 빠르거나 늦게, 줄의 아무 데나 끊어도 되는지, 아무렇게나 하면 얼마나 풀리는지, 줄이 겹치는지
import { readFile } from 'fs/promises';
import { LEVELS } from '../games/01/levels.js';
import { createSim, step, cut, cutRope, pop, blow, STEP } from '../games/01/sim.js';
const sol = JSON.parse(await readFile(new URL('solutions.json', import.meta.url)));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// 줄은 아무 데나 끊을 수 있으므로 자리도 바꿔 본다
const slice = (s, i, at) => { const l = s.links.filter(l => l.id === i), m = l[Math.floor(l.length * at)]; if (!m) return false; const x = (m.a.x + m.b.x) / 2, y = (m.a.y + m.b.y) / 2, dx = m.b.x - m.a.x, dy = m.b.y - m.a.y, d = Math.hypot(dx, dy) || 1; return cut(s, x - dy / d * 5, y + dx / d * 5, x + dy / d * 5, y - dx / d * 5) || cutRope(s, i); };
const act = (s, [t, i], at) => t === 'cut' ? (typeof at !== 'number' ? cutRope(s, i) : slice(s, i, at)) : t === 'pop' ? pop(s) : blow(s, i);
const go = (s, sec) => { for (let n = Math.round(sec / STEP); n-- && s.state === 'play';) step(s); };
function solve(L, late, at = () => {}) { const s = createSim(L); if (!(sol[L.id][0].length > 2)) go(s, 1.5); for (const a of sol[L.id]) { if (s.state !== 'play') break; if (a.length > 2) go(s, a[2] + late() * .08); act(s, a, at(a)); if (a.length < 3) go(s, 5 + late()); } go(s, 3.5); return s; }
function random(L) {
  const s = createSim(L); go(s, 1);
  for (let k = 0; k < 9 && s.state === 'play'; k++) {
    const o = [...s.ropes.flatMap((r, i) => r.cutAt === undefined ? [['cut', i]] : []), ...s.winds.map((_, i) => ['blow', i]), ...(s.balloon ? [['pop']] : [])];
    if (!o.length) { go(s, 3); break; }
    act(s, o[rnd() * o.length | 0]); go(s, .3 + rnd() * 4.5);
  }
  return s;
}
const side = (a, b, p) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
function crossed(L) {
  const s = createSim(L), c = s.candy, far = p => Math.hypot(p.x - c.x, p.y - c.y) > 45, segs = s.links.filter(l => far(l.a) && far(l.b));
  return segs.some(l => segs.some(m => m.id > l.id && side(l.a, l.b, m.a) !== side(l.a, l.b, m.b) && side(m.a, m.b, l.a) !== side(m.a, m.b, l.b)));
}
export { solve, crossed, sol, go, act };
const pick = process.argv.slice(2).map(Number); let bad = 0;
for (const [n, L] of LEVELS.entries()) {
  if (pick.length && !pick.includes(n + 1)) continue;
  const s = solve(L, () => 0), ok = s.state === 'win' && s.got === 3, x = crossed(L);
  let soft = 0, pass = 0, three = 0; const N = Number(process.env.N || 60);
  for (let i = 0; i < 12; i++) { const r = solve(L, () => rnd() * 2 - 1, () => .15 + rnd() * .7); if (r.state === 'win' && r.got === 3) soft++; }
  for (let i = 0; i < N; i++) { const r = random(L); if (r.state === 'win') { pass++; if (r.got === 3) three++; } }
  if (!ok || x || soft < (sol[L.id][0].length > 2 ? 4 : 10)) bad++;
  console.log(String(n + 1).padStart(2), ok ? '풀림' : `안 풀림(${s.state} 별${s.got})`, `때 어긋나도 ${soft}/12`, x ? '줄 겹침!' : '줄 안 겹침', `아무렇게나: 통과 ${Math.round(pass / N * 100)}% 별3 ${Math.round(three / N * 100)}%`);
}
console.log(bad ? bad + '개 고쳐야 함' : '모두 통과');
