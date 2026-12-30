// 난이도 확인: 아무렇게나 쏘는 사람이 포탄을 다 써서 깰 확률을 단계마다 잰다. node tools/check-stages.mjs [단계id ...]
//   한발: 각도·힘을 촘촘히 바꿔 한 발만 쏜 결과. 선반 단계는 4단계부터 '한발 별3'이 0, 장치 단계는 '장치 없이'가 0에 가까워야 한다.
//   성공: goal[0] 이상 무너뜨린 판의 비율 · 별3: goal[2] 이상 · 최고: 나온 것 중 가장 많이 무너뜨린 비율과 그 방법 · 장치: 성공한 판 가운데 그 장치를 쓴 비율
import { createRequire } from 'module';
import { createSim } from '../games/01/sim.js';
import { PRACTICE, STAGES } from '../games/01/stages.js';
const Matter = createRequire(import.meta.url)('../vendor/matter-0.20.0.min.js');
Matter.Common.logLevel = 0;
const only = process.argv.slice(2).filter(x => !x.startsWith('n=')), N = +(process.argv.find(x => x.startsWith('n=')) || 'n=150').slice(2);
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (const s of [...PRACTICE, ...STAGES]) {
  if (only.length && !only.includes(s.id)) continue;
  const still = createSim(Matter, s); for (let i = 0; i < 900; i++) still.step(); const bad = still.ruin();
  let win = 0, star = 0, best = -1, how = ''; const used = {}, all = [];
  for (let i = 0; i < N; i++) {
    const m = createSim(Matter, s), left = Object.entries(s.ammo || { n: 3 }).flatMap(([t, n]) => Array(n).fill(t)), log = [];
    while (left.length && m.ruin() < s.goal[2]) {
      const t = left.splice(rnd() * left.length | 0, 1)[0], a = Math.round(rnd() * 85), p = Math.round(30 + rnd() * 70), wait = m.live ? rnd() * 200 | 0 : 0, cut = 15 + rnd() * 45 | 0;
      for (let j = 0; j < wait; j++) m.step();
      if (s.gust) m.wind = Math.round((rnd() * 2 - 1) * s.gust);
      m.fire(a, p, t); log.push(`${t}${a}/${p}${wait ? '@' + wait : ''}`);
      let n = 0; do { m.step(); if (++n === cut && t === 's') m.split(); } while (!m.settled() && n < 900);
    }
    const r = m.ruin(); all.push(r); if (r > best) { best = r; how = log.join(' '); }
    if (r >= s.goal[0]) { win++; for (const u of m.used) used[u] = (used[u] || 0) + 1; } if (r >= s.goal[2]) star++;
    m.destroy();
  }
  let one = 0, oneFull = 0, plain = 0, shots1 = 0;
  for (let a = 4; a <= 80; a += 4) for (let p = 40; p <= 100; p += 6) { const m = createSim(Matter, s); m.fire(a, p, Object.keys(s.ammo || { n: 3 })[0]); let n = 0; do m.step(); while (!m.settled() && ++n < 800); const r = m.ruin(); shots1++; if (r >= s.goal[0]) { one++; if (!m.used.size) plain++; } if (r >= s.goal[2]) oneFull++; m.destroy(); }
  all.sort((a, b) => a - b); const pc = q => all[Math.floor(q * (N - 1))];
  console.log(s.id.padEnd(4), bad ? `불안정 ${bad}%!` : '', `성공 ${Math.round(100 * win / N)}% 별3 ${Math.round(100 * star / N)}% [${s.goal}] 분포 ${pc(.5)}/${pc(.75)}/${pc(.9)}/${pc(.97)} 최고 ${best}% (${how}) 한발 ${one}/${shots1} (별3 ${oneFull}, 장치 없이 ${plain}) 장치 ${Object.entries(used).map(([k, v]) => k + Math.round(100 * v / win) + '%').join(' ')}`);
}
