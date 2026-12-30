// 모든 단계를 자동으로 쏴 보며 난이도와 깰 수 있는지 확인: node tools/check-stages.mjs [단계id ...]
//   한발: 아무 한 발이 성공할 비율(%) · 깃발별: 한 발이 그 깃발을 떨어뜨릴 비율 · 풀이: par 발 안에 깨는 예
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { PRACTICE, STAGES, BONUS } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js');
Matter.Common.logLevel = 0;
const only = process.argv.slice(2);
const settle = (m, splitAt) => { let n = 0; do { m.step(); if (++n === splitAt) m.split(); } while (!m.won && !m.settled() && n < 1000); };
const play = (s, shots) => { const m = createSim(Matter, s); for (const [a, p, t] of shots) { m.fire(a, p, t); settle(m, t === 's' ? 40 : -1); if (m.won) break; } return m; };
const stable = s => { const m = createSim(Matter, s); for (let i = 0; i < 600; i++) m.step(); return !m.flags.some(f => f.down) && m.ruin() === 0; };
const GRID = []; for (let a = -4; a <= 84; a += 4) for (let p = 30; p <= 100; p += 3) GRID.push([a, p]);
for (const s of [...PRACTICE, ...STAGES, BONUS]) {
  if (only.length && !only.includes(s.id)) continue;
  const ammo = s.ammo || { n: 3 }, par = s.par || 1;
  if (s.id === 'bonus') { let best = 0; for (const t in ammo) for (const [a, p] of GRID) best = Math.max(best, play(s, [[a, p, t]]).ruin()); console.log('bonus', '한 발 최대', best + '%'); continue; }
  const first = [];
  for (const t in ammo) for (const [a, p] of GRID) { const m = play(s, [[a, p, t]]); first.push({ shot: [a, p, t], down: m.flags.map(f => f.down), won: m.won }); m.destroy(); }
  const nf = first[0].down.length, pct = f => (100 * first.filter(f).length / first.length).toFixed(1);
  // 풀이 찾기: 새 깃발을 떨어뜨리는 발을 골라 이어 쏘기
  let frontier = [{ shots: [], down: 0 }], solved = null;
  for (let d = 0; d < par && !solved; d++) {
    const next = [];
    for (const node of frontier) {
      const left = { ...ammo }; node.shots.forEach(x => left[x[2]]--);
      const seen = new Set();
      for (const f of first) {
        if (!left[f.shot[2]] || (d < par - 1 && !f.down.some(Boolean))) continue;
        const key = f.shot[2] + f.down.join() + ":"; if (d < par - 1 && [...seen].filter(k => k.startsWith(key)).length >= 2) continue;
        seen.add(key + f.shot);
        const shots = [...node.shots, f.shot], m = play(s, shots), down = m.flags.filter(x => x.down).length;
        if (m.won) { solved = shots; break; }
        if (down > node.down) next.push({ shots, down });
        m.destroy();
      }
      if (solved) break;
    }
    frontier = next.sort((a, b) => b.down - a.down).slice(0, 6);
  }
  console.log(s.id.padEnd(4), stable(s) ? '' : '불안정!', `한발 ${pct(f => f.won)}%`, nf > 1 ? '깃발별 ' + [...Array(nf)].map((_, i) => pct(f => f.down[i])).join('/') : '', solved ? '풀이 ' + solved.map(([a, p, t]) => `${t}${a}/${p}`).join(' ') : '풀이 없음!');
}
