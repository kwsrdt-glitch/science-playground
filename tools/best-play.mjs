// 잘하는 사람이 가장 센 바람에서도 깰 수 있는지: 바람마다 포탄을 욕심껏 골라 쏜 결과. node tools/best-play.mjs s4 s7
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { STAGES } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js'); Matter.Common.logLevel = 0;
const run = (s, list) => { const m = createSim(Matter, s); for (const [a, p, t, w] of list) { m.wind = w; m.fire(a, p, t); let n = 0; do m.step(); while (!m.settled() && ++n < 800); } const r = m.ruin(); m.destroy(); return r; };
for (const id of process.argv.slice(2)) { const s = STAGES.find(x => x.id === id);
  for (const w of s.gust ? [-s.gust, 0, s.gust] : [s.wind || 0]) {
    const left = { ...s.ammo }, list = [], out = [];
    while (Object.values(left).some(Boolean)) { let best = null, ok = 0, n = 0;
      for (const t in left) if (left[t]) for (let a = 0; a <= 80; a += 4) for (let p = 52; p <= 100; p += 8) { const r = run(s, [...list, [a, p, t, w]]); n++; if (r >= s.goal[0]) ok++; if (!best || r > best.r) best = { r, shot: [a, p, t, w] }; }
      left[best.shot[2]]--; list.push(best.shot); out.push(`${best.shot[2]}${best.shot[0]}/${best.shot[1]}→${best.r}% (통과 ${ok}/${n})`); if (best.r >= s.goal[2]) break; }
    console.log(id, '바람', w, out.join('  ')); } }
