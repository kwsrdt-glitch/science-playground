// 물 보내기 점검: node tools/check-water.mjs [단계…] [--n=횟수]. 답, 손이 떨린 답, 함정(뻔해 보이는 방법), 모두 파기, 아무렇게나 긋기
import { LEVELS } from '../games/07/levels.js'; import { Sim, U } from '../games/07/rules.js';
const want = process.argv.slice(2).filter(a => a[0] !== '-').map(Number), N = +(process.argv.find(a => a.startsWith('--n=')) || '--n=24').slice(4);
let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
export const play = (l, ways, T = 3600, gap = 20) => { const S = new Sim(l); let k = 0, w = 0; for (let t = 0; t < T; t++) { while (k < ways.length && t >= (Array.isArray(gap) ? gap[k] ?? 0 : k * gap)) { const a = ways[k++]; for (let i = 1; i < a.length; i++) S.dig(a[i - 1][0] * U, a[i - 1][1] * U, a[i][0] * U, a[i][1] * U); } S.step(); S.ev.length = 0; if (!w && S.won()) w = t; if (w && t > w + 180) break; if (S.dead()) break; } return { S, w, st: S.stars() }; };
const say = r => r.w ? `통과 ${(r.w / 60).toFixed(0)}초 ${r.S.got} 별${r.st}` : `실패(${r.S.dead() || '멈춤'}) ${r.S.got}/${r.S.l.need} 별${r.st}`;
const many = (l, f, g) => { let w = 0, s = 0, t = 0; for (let i = 0; i < N; i++) { const r = play(l, f(), 2700, g); if (r.w) { w++; t += r.w / 60; if (r.st === 3) s++; } } return `통과 ${Math.round(w / N * 100)}% 별셋 ${Math.round(s / N * 100)}%${w ? ` 평균 ${Math.round(t / w)}초` : ''}`; };
for (const l of LEVELS) { if (want.length && !want.includes(l.no)) continue; const p = l.pool[0], cx = p[0] + p[2] / 2, by = p[1] + p[3] - 1, a = play(l, l.sol, 3600, l.gaps), all = []; for (let y = 9; y < 40; y += 2) all.push([[2, y], [78, y]]);
  console.log(`${l.no}단계 물 ${a.S.all}\n  답 ${say(a)} 끓음${a.S.boiled} 식음${a.S.cooled} 얼음${a.S.iced} 샘${a.S.lost}\n  ${(l.traps || [l.lure]).map((w, i) => `함정 ${i + 1} ${say(play(l, w))}`).join('\n  ')}\n  모두 파기 ${say(play(l, all, 3600, 2))}`);
  if (l.cold.length) console.log('  찬 돌이 보통 바위라면', say(play({ ...l, rock: [...l.rock, ...l.cold], cold: [] }, l.sol, 3600, l.gaps)));
  console.log('  손이 떨린 답', many(l, () => l.sol.map(w => w.map(([x, y]) => [x + (R() - .5) * 1.6, y + (R() - .5) * 1.6])), l.gaps));
  if (l.main) console.log('  별 구덩이 없이 손이 떨린 답', many(l, () => l.sol.slice(0, l.main).map(w => w.map(([x, y]) => [x + (R() - .5) * 1.6, y + (R() - .5) * 1.6])), l.gaps));
  console.log('  물에서 이어 긋기', many(l, () => { const a = [[cx, by]]; let [x, y] = a[0]; const way = cx < 40 ? 1 : -1; for (let i = 0; i < 3 + R() * 5; i++) { x = Math.max(3, Math.min(76, x + way * (R() * 26 - 5))); y = Math.max(9, Math.min(39, y + R() * 24 - 9)); a.push([x, y]); } return [a]; }));
  console.log('  아무 데나 긋기', many(l, () => Array.from({ length: 3 + R() * 6 | 0 }, () => { const x = 3 + R() * 74, y = 9 + R() * 30, t = R() * 6.28, d = 8 + R() * 30; return [[x, y], [x + Math.cos(t) * d, y + Math.sin(t) * d]]; }))); }
