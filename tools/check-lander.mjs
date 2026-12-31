// 달 착륙 점검: 정해진 연료로 별 3개까지 되는지, 별을 포기하면 쉬운지, 아무렇게나 눌러서 통과되지 않는지
import { LEVELS } from '../games/02/levels.js';
import { run } from './lander-bot.mjs';
import { Sim } from '../games/02/sim.js';
const best = (l, plan, fuel) => { let b = null, ok = 0, n = 0, why; for (const v of [90, 120, 150, 190, 240]) for (const cl of [10, 16, 24, 36]) for (const stop of [0, 1]) { n++; const r = run(l, { fuel, v, cl, stop, plan }); if (r.win) { ok++; if (!b || r.stars > b.stars || r.stars === b.stars && r.used < b.used) b = r; } else why = r.log.join() + ' ' + r.dead; } return b ? `별${b.stars} ${b.t.toFixed(0)}초 연료${b.used.toFixed(1)} (${ok}/${n})` : '실패 ' + why; };
let bad = 0;
for (const l of LEVELS) {
  const easy = l.pads.findIndex(p => p.goal && !p.star), plan = l.easy || l.plan.filter(s => s[0] !== 's').map(s => s[0] === 'l' && l.pads[s[1]].star ? ['l', easy] : s);
  const a = best(l, l.plan, l.fuel), b = best(l, plan, l.fuel);
  let lucky = 0; for (let q = 0; q < 200; q++) { const s = new Sim(l); let r = 0, t = 0; for (let k = 0; k < 3600 && !s.dead && !s.win; k++) { if (k % 15 === 0) { r = (Math.random() * 3 | 0) - 1; t = Math.random() < .45; } s.step(r, t); } lucky += s.win; }
  console.log(`${l.no}단계 연료${l.fuel} | 모두: ${a} | 통과만: ${b} | 막누름 ${lucky}/200`); if (!a.startsWith('별3') || lucky > 2) bad++;
}
process.exit(bad ? 1 : 0);
