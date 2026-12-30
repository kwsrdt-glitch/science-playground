// 모든 단계를 자동으로 쏴 보며 깨지는지 확인: node tools/check-stages.mjs [단계id ...]
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { PRACTICE, STAGES, BONUS } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js');
Matter.Common.logLevel = 0;
const only = process.argv.slice(2);
const run = (sim, a, p, t, splitAt) => {
  sim.fire(a, p, t); let n = 0;
  do { sim.step(); if (++n === splitAt) sim.split(); } while (!sim.won && !sim.settled() && n < 1000);
};
// 가만히 두었을 때 저절로 무너지지 않는지: 깨워서 5초 돌린다
const stable = s => { const m = createSim(Matter, s); m.blocks.forEach(k => Matter.Sleeping.set(k.b, false)); m.flag && Matter.Sleeping.set(m.flag.b, false); for (let i = 0; i < 300; i++) m.step(); return !m.won && m.ruin() === 0; };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (const s of [...PRACTICE, ...STAGES, BONUS]) {
  if (only.length && !only.includes(s.id)) continue;
  const types = Object.keys(s.ammo || { n: 1 }), out = [];
  for (const t of types) {
    let win = 0, n = 0, eg = [], best = 0;
    for (let a = s.lock?.angle ?? 10; a <= (s.lock?.angle ?? 80); a += 5) for (let p = s.lock?.power ?? 20; p <= (s.lock?.power ?? 100); p += 5) {
      const m = createSim(Matter, s); run(m, a, p, t, t === 's' ? 45 : -1); n++;
      if (s.id === 'bonus') { const r = m.ruin(); if (r > best) { best = r; eg = [`${a}/${p}`]; } }
      else if (m.won) { win++; if (eg.length < 4 || rnd() < .1) eg[eg.length < 4 ? eg.length : 3] = `${a}/${p}`; }
      m.destroy();
    }
    out.push(`${t}:${s.id === 'bonus' ? best + '%' : win + '/' + n} ${eg.join(' ')}`);
  }
  console.log(s.id.padEnd(5), stable(s) ? '' : '불안정!', out.join(' | '));
}
