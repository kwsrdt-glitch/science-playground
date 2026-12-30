// 크게 터지는 단계 확인: 공마다 한 발만 각도·힘을 촘촘히 바꿔 쏜다(빨강은 날아가는 중에 누르는 때도).
//   node tools/check-mega.mjs 단계id ...   → 전멸%, 하나라도 쫓은%, 가장 많이 쫓은 수
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { STAGES } from '../games/01/stages.js';
const M = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js'); M.Common.logLevel = 0;
export function shoot(m, [a, p, t, tap = 0]) { m.wind = +(process.env.W || 0); m.fire(a, p, t); let n = 0; do { m.step(); if (++n === tap) m.split(); } while (n < 600 && !(m.settled() || n > 270 && m.nearlyStill() || m.done() && n > 40)); }
for (const s of STAGES.filter(s => process.argv.slice(2).includes(s.id))) {
  const rest = createSim(M, s); for (let i = 0; i < 300; i++) rest.step(); let out = `${s.id.padEnd(4)}블록${rest.blocks.length} 몬${rest.monsters.length}${rest.down() ? ' 불안정!' : ''}`;
  for (const t of Object.keys(s.ammo)) {
    let n = 0, all = 0, any = 0, max = 0, best = '';
    for (const tap of t === 'e' ? [0, 40, 60] : [0]) for (let a = 4; a <= 76; a += 4) for (let p = 56; p <= 100; p += 6) {
      const m = createSim(M, s); shoot(m, [a, p, t, tap]); const d = m.down(); n++; if (d) any++; if (d > max) { max = d; best = a + '/' + p + (tap ? '@' + tap : ''); } if (d === m.monsters.length) all++; m.destroy();
    }
    out += ` | ${t} 전멸${(100 * all / n).toFixed(0)}% 쫓음${(100 * any / n).toFixed(0)}% 최대${max}(${best})`;
  }
  console.log(out);
}
