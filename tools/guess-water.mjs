// 생각 없이 푸는 사람 흉내: 물, 빈 굴, 돌, 별, 욕조를 눈에 보이는 대로 아무 순서로 곧게 잇는다. node tools/guess-water.mjs 단계 [--n=횟수]
import { LEVELS } from '../games/07/levels.js'; import { Sim, U } from '../games/07/rules.js';
const no = +process.argv[2], N = +(process.argv.find(a => a.startsWith('--n=')) || '--n=60').slice(4), l = LEVELS.find(l => l.no === no);
let sd = 11 + no; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647, pick = a => a[R() * a.length | 0];
const spot = (a, k) => [a[0] + 1.5 + R() * (a[2] - 3), k === 'b' ? a[1] + a[3] - 1 : a[1] + a[3] / 2], caves = l.air.filter(a => a[2] > 4 && a[3] > 1), pools = l.pool, tubs = l.tubs || [l.tub], tub = () => { const b = pick(tubs); return [b[0] + 2 + R() * 6, b[1] + 2]; };
let win = 0, three = 0, why = {}, t = 0;
for (let i = 0; i < N; i++) {
  const ways = []; for (const p of pools) { let at = spot(p, 'b'); const n = R() * (caves.length + 1) | 0, left = [...caves]; for (let k = 0; k < n; k++) { const c = left.splice(R() * left.length | 0, 1)[0], to = spot(c); ways.push([at, to]); at = spot(c); } if (R() < .8 || p === pools[0]) ways.push([at, tub()]); }
  if (tubs[1]) ways.push([spot(pick([...pools, ...caves]), 'b'), tub()]);
  for (let k = 0; k < 2; k++) if (R() < .35 && caves.length > 1) ways.push([spot(pick(caves)), spot(pick(caves))]); if (R() < .5) ways.sort(() => R() - .5); // 절반은 순서대로, 절반은 뒤섞어
  const gap = pick([20, 90, 300]), S = new Sim(l); let k = 0, w = 0, d = ''; for (let f = 0; f < 2700; f++) { while (k < ways.length && f >= k * gap) { const a = ways[k++]; S.dig(a[0][0] * U, a[0][1] * U, a[1][0] * U, a[1][1] * U); } S.step(); S.ev.length = 0; if (S.won()) { w = f; break; } if (d = S.dead()) break; }
  if (w) { win++; t += w / 60; if (S.stars() === 3) three++; } else why[d || '멈춤'] = (why[d || '멈춤'] || 0) + 1; }
console.log(`${no}단계 눈에 보이는 대로 잇기 ${N}번: 통과 ${Math.round(win / N * 100)}% 별셋 ${Math.round(three / N * 100)}%${win ? ` 평균 ${Math.round(t / win)}초` : ''} 실패 ${JSON.stringify(why)}`);
