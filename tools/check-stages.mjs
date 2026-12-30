// 모든 단계를 자동으로 쏴 보며 별 기준(goal)을 정할 자료를 낸다: node tools/check-stages.mjs [단계id ...]
//   한발 최대: 가장 잘 쏜 한 발 · 연속 최대: 포탄을 다 써서 얻은 비율(가장 좋은 발을 차례로 고름) · 제안: 별 1/2/3 기준
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { PRACTICE, STAGES } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js');
Matter.Common.logLevel = 0;
const only = process.argv.slice(2);
const settle = (m, t) => { let n = 0; do { m.step(); if (++n === 40 && t === 's') m.split(); } while (!m.settled() && n < 800); };
const play = (s, shots) => { const m = createSim(Matter, s); for (const [a, p, t] of shots) { m.fire(a, p, t); settle(m, t); } return m; };
const stable = s => { const m = createSim(Matter, s); for (let i = 0; i < 600; i++) m.step(); return m.ruin() === 0; };
const GRID = []; for (let a = 0; a <= 80; a += 5) for (let p = 35; p <= 100; p += 5) GRID.push([a, p]);
const down = x => Math.floor(x / 5) * 5;
for (const s of [...PRACTICE, ...STAGES]) {
  if (only.length && !only.includes(s.id)) continue;
  const left = { ...(s.ammo || { n: 2 }) };
  let shots = [], best = 0, one = 0, hit = 0, total = 0;
  while (Object.values(left).some(n => n)) {
    let pick = null, score = -1;
    for (const t in left) if (left[t]) for (const [a, p] of GRID) {
      const m = play(s, [...shots, [a, p, t]]), r = m.ruin(); m.destroy();
      if (!shots.length) { total++; if (r >= s.goal[0]) hit++; }
      if (r > score) { score = r; pick = [a, p, t]; }
    }
    if (!shots.length) one = score;
    shots.push(pick); left[pick[2]]--; best = Math.max(best, score);
    if (best >= 95) break;
  }
  const g3 = Math.max(40, Math.min(90, down(best - 3))), goal = [Math.max(30, g3 - 30), Math.max(35, g3 - 15), g3];
  console.log(s.id.padEnd(4), stable(s) ? '' : '불안정!', `블록 ${createSim(Matter, s).blocks.length} 한발 최대 ${one}% 연속 최대 ${best}% 한 발로 별1 ${(100 * hit / total).toFixed(1)}% 제안 [${goal}] 지금 [${s.goal}] ${s.goal[2] <= best ? '' : '별3 불가!'} 풀이 ${shots.map(([a, p, t]) => t + a + '/' + p).join(' ')}`);
}
