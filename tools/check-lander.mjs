// 달 착륙 점검: 정해진 연료로 별 3개까지 되는지, 별을 포기해도 되는지, 아무렇게나 눌러서 통과되지 않는지, 지름길이 없는지
// node tools/check-lander.mjs [단계 번호...] [--need: 연료를 넉넉히 주고 얼마나 쓰는지]
import { LEVELS } from '../games/02/levels.js';
import { run, greedy, route } from './lander-bot.mjs';
import { Sim } from '../games/02/sim.js';
const nums = process.argv.slice(2).filter(a => +a).map(Number), need = process.argv.includes('--need');
export function best(l, plan, fuel, all = [90, 120, 150, 190, 240]) { let b = null, ok = 0, n = 0, why = ''; const go = plan.some(s => s[0] === 'w') ? greedy : run;
  for (const v of all) for (const cl of [10, 16, 24, 36]) for (const stop of [0, 1]) { n++; const r = go({ ...l, plan }, { fuel, v, cl, stop }); if (r.win) { ok++; if (!b || r.stars > b.stars || r.stars === b.stars && r.used < b.used) b = r; } else why = (r.log || []).join() + ' ' + (r.dead || r.k); } return { b, ok, n, why, txt: b ? `별${b.stars} ${b.t.toFixed(0)}초 연료${b.used.toFixed(1)} (${ok}/${n})` : '실패 ' + why }; }
let bad = 0;
for (const l of LEVELS) { if (nums.length && !nums.includes(l.no)) continue;
  const goal = l.pads.findIndex(p => p.goal && !p.star), a = best(l, l.plan, need ? 999 : l.fuel); if (need) { console.log(JSON.stringify([l.no, a.b ? +a.b.used.toFixed(1) : null, a.b?.stars, a.why])); continue; }
  const e = best(l, l.easy || l.plan.filter(s => s[0] !== 's'), l.fuel), more = [];
  let lucky = 0; for (let q = 0; q < 200; q++) { const s = new Sim(l); let r = 0, t = 0; for (let k = 0; k < 3600 && !s.dead && !s.win; k++) { if (k % 15 === 0) { r = (Math.random() * 3 | 0) - 1; t = Math.random() < .45; } s.step(r, t); } lucky += s.win; }
  const wrong = (name, on) => { more.push(name + (on ? ' 됨!!' : ' 안됨')); if (on) bad++; };
  if (l.doors) { const s = new Sim(l), P = s.pad(goal); wrong('문 안 열고', !!route(s, [P.x, P.y - 150], 0)); }
  if (l.no === 4) wrong('골짜기 연료통 없이', !!best(l, [['c', 0], ['c', 2], ['c', 4], ['l', 0]], l.fuel).b);
  console.log(`${String(l.no).padStart(2)}단계 연료${l.fuel} | 모두: ${a.txt} | 통과만: ${e.txt} | 막누름 ${lucky}/200 ${more.join(', ')}`); if (a.b?.stars !== 3 || lucky > 2) { bad++; console.log('   ↑ 확인 필요'); }
}
process.exit(bad ? 1 : 0);
