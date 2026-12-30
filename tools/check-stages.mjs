// 난이도 확인. node tools/check-stages.mjs [단계id ...] [n=판수]
//   무작위: 아무렇게나 쏘는 사람이 포탄을 다 써서 통과(별 1개)·별 3개를 받는 비율
//   한발: 포탄 종류마다 각도·힘을 촘촘히 바꿔 첫 발만 쏜 결과(통과 수/전체). 어떤 포탄 하나로 쉽게 끝나면 배치를 고친다
//   잘하면: 바람(약·무·강)마다 욕심껏 고른 순서로 쏜 결과. 별 2~3개가 나와야 한다. 괄호는 그 차례에 통과로 이어지는 조준의 수(많을수록 여유)
import { createRequire } from 'module';
import { createSim, starsOf } from '../games/01/sim.js';
import { PRACTICE, STAGES } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js'); Matter.Common.logLevel = 0;
const args = process.argv.slice(2), only = args.filter(x => !x.includes('=')), N = +(args.find(x => x.startsWith('n=')) || 'n=100').slice(2);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
function shoot(m, [a, p, t, w, at = 0, cut = 0]) { m.wind = w; for (let i = 0; i < at; i++) m.step(); m.fire(a, p, t); let n = 0; do { m.step(); if (++n === cut) m.split(); } while (!m.settled() && !(n > 270 && m.nearlyStill()) && n < 700 && !(m.done() && n > 60)); }
for (const s of [...PRACTICE, ...STAGES]) {
  if (only.length && !only.includes(s.id)) continue;
  const ammo = s.ammo || { n: 3 }, m0 = createSim(Matter, s); for (let i = 0; i < 600; i++) m0.step(); const bad = m0.ruin() || m0.pets.some(p => p.out) || m0.crown?.lost || m0.monsters.some(x => x.out);
  let win = 0, three = 0;
  for (let i = 0; i < N; i++) { const m = createSim(Matter, s), left = Object.entries(ammo).flatMap(([t, n]) => Array(n).fill(t));
    while (left.length && !m.done()) { const t = left.splice(rnd() * left.length | 0, 1)[0]; shoot(m, [Math.round(rnd() * 80), Math.round(35 + rnd() * 65), t, s.gust ? Math.round((rnd() * 2 - 1) * s.gust) : s.wind || 0, m.live ? rnd() * 150 | 0 : 0, 'sxk'.includes(t) ? 20 + rnd() * 40 | 0 : 0]); }
    const st = starsOf(m, s, left.length); if (st) win++; if (st === 3) three++; m.destroy(); }
  const one = {}, good = [];
  for (const w of s.gust ? [-s.gust, 0, s.gust] : [s.wind || 0]) { const left = { ...ammo }, list = [], out = []; let st = 0;
    while (sum(left) && st < 3) { let best = null, ok = 0;
      for (const t in left) if (left[t]) for (let a = 4; a <= 76; a += 6) for (let p = 58; p <= 100; p += 7) { const m = createSim(Matter, s), c = [a, p, t, w]; for (const x of [...list, c]) shoot(m, x); const k = starsOf(m, s, sum(left) - 1), v = k * 1000 + m.ruin() + (m.used.size + m.ropes.filter(r => r.cut).length) * 3 - (m.done() && !k ? 500 : 0) + (m.blocks.some(b => b.guard && b.gone) ? 40 : 0) + 4 * m.blocks.filter(b => b.glue && b.gone).length; if (!list.length) { const o = one[t] ||= [0, 0]; o[1]++; if (k) o[0]++; } ok += !!k; if (!best || v > best.v) best = { v, k, r: m.ruin(), c }; m.destroy(); }
      left[best.c[2]]--; list.push(best.c); st = best.k; out.push(`${best.c[2]}${best.c[0]}/${best.c[1]}→${best.r}(${ok})`); if (best.v < 0) break; }
    good.push(`[${w}] ★${st} ${out.join(' ')}`); }
  console.log(s.id.padEnd(4), bad ? '불안정!' : '', `무작위 ${Math.round(100 * win / N)}% 별3 ${Math.round(100 * three / N)}%`, '한발', Object.entries(one).map(([t, [a, b]]) => `${t} ${a}/${b}`).join(' '), '| 잘하면', good.join('  '));
}
