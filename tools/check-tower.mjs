// 내진 탑 점검. node tools/check-tower.mjs 단계번호 [지진 바꾸기 JSON]
// 칸마다 대각선(없음, /, \, X)을 모두 넣어 보고, 가로 막대를 빼 가며 통과·별·지름길을 찾는다. 아무렇게나 지은 탑의 통과율도 잰다.
import { LEVELS } from '../games/03/levels.js';
import { Sim, allowed, joined, result, TMD } from '../games/03/sim.js';
const no = +process.argv[2], level = { ...LEVELS.find(l => l.no === no), ...JSON.parse(process.argv[3] || '{}') }, t0 = Date.now(), LIMIT = (+process.argv[4] || 50) * 1000;
const [x, top] = level.rooms[0]; let z = 12345; const R = () => (z = z * 16807 % 2147483647) / 2147483647;
const parts = [{}]; if (level.parts?.includes('pad')) parts.push({ pad: 1 }); if (level.parts?.includes('tmd')) TMD.forEach((_, i) => parts.push({ tmd: [x, top + 1, i] }));
// 탑 하나 = 기둥 + 칸마다 대각선(4가지) + 층 사이 가로 막대(있음, 없음)
const BUILT = level.built || [], DIAG = BUILT.length > 0; level.bars += BUILT.length; // 지어진 건물이 있으면 대각선만 더해 본다
const shape = c => { const b = []; for (let y = 0; y < top; y++) { b.push([x, y, x, y + 1], [x + 1, y, x + 1, y + 1]); const k = Math.floor(c / 4 ** y) % 4; if (k & 1) b.push([x, y, x + 1, y + 1]); if (k & 2) b.push([x + 1, y, x, y + 1]); if (y && Math.floor(c / 4 ** top / 2 ** (y - 1)) % 2 === 0) b.push([x, y, x + 1, y]); } return DIAG ? [...BUILT, ...b.filter(e => e[0] !== e[2] && e[1] !== e[3])] : b; }, KINDS = 4 ** top * (DIAG ? 1 : 2 ** (top - 1));
const test = d => { const s = new Sim(level, d).run(); return { s, r: result({ ...level, bars: level.bars - BUILT.length }, d, s), n: d.bars.length - BUILT.length }; };
const name = d => `막대 ${d.bars.length - BUILT.length}${d.pad ? ' 받침' : ''}${d.tmd ? ' 추' + d.tmd[2] : ''} ` + d.bars.filter(b => b[0] !== b[2]).map(b => (b[1] === b[3] ? '-' : b[2] > b[0] ? '/' : '\\') + Math.min(b[1], b[3])).join(' ');
const all = []; for (const p of parts) for (let c = 0; c < KINDS; c++) if (shape(c).length <= level.bars) all.push([p, c]); for (let i = all.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [all[i], all[j]] = [all[j], all[i]]; }
const good = [], cnt = {}; let tried = 0;
const look = d => { const o = test(d); o.d = d; if (o.r[0]) good.push(o); return o; };
for (const [p, c] of all) { if (Date.now() - t0 > LIMIT * .75) break; const bars = shape(c); tried++; const o = look({ bars, ...p }), k = JSON.stringify(p); (cnt[k] ||= [0, 0, 0, 0])[2]++; if (o.r[1] && o.r[2]) cnt[k][3]++; if (o.r[0]) cnt[k][0]++; if (o.r[2]) cnt[k][1]++; }
// 통과한 탑에서 막대를 빼 본다
for (const o of good.slice().sort((a, b) => a.n - b.n).slice(0, 12)) for (let i = 0; !DIAG && i < o.d.bars.length && Date.now() - t0 < LIMIT * .75; i++) { const bars = o.d.bars.filter((_, j) => j !== i); if (joined(level, bars).ok) look({ ...o.d, bars }); }
// 아무렇게나: 이어진 점에서 막대를 하나씩 붙여 나가다 방에 닿으면 몇 개 더
let pass = 0, n = 0; const dots = []; for (let a = 0; a <= level.w; a++) for (let b = 0; b <= level.h; b++) dots.push([a, b]);
while (Date.now() - t0 < LIMIT && n < 150) { const bars = BUILT.slice(), on = new Set([...level.feet.map(f => f + ',0'), ...bars.map(b => b[2] + ',' + b[3])]);  let extra = DIAG ? 1 + (R() * 2 | 0) : -1;
  for (let i = 0; i < 900 && bars.length < level.bars && extra; i++) { const [a, b] = [...on][R() * on.size | 0].split(',').map(Number), q = dots[R() * dots.length | 0]; if (!allowed(level, a, b, ...q) || bars.some(e => e.join() === [a, b, ...q].join() || e.join() === [...q, a, b].join())) continue; if (q[0] < x || q[0] > x + 1) if (R() < .7) continue; bars.push([a, b, ...q]); on.add(q.join()); if (extra < 0 && joined(level, bars).ok && R() < .5) extra = 1 + (R() * 5 | 0); else if (extra > 0) extra--; }
  if (!joined(level, bars).ok) continue; n++; if (test({ bars, ...parts[R() * parts.length | 0] }).r[0]) pass++; }
const best = f => good.filter(f).sort((a, b) => a.n - b.n)[0], show = o => o ? `${o.r.join('')} ${name(o.d)} 놀람 ${o.s.peakScare.toFixed(1)}` : '없음';
console.log(`## ${no}단계 ${level.n} (${((Date.now() - t0) / 1000).toFixed(0)}초, 탑 ${tried}/${all.length}개)\n 부품별 통과/여진까지/해 본 수/별 3개: ${Object.entries(cnt).map(([k, v]) => k + ' ' + v.join('/')).join('  ')}\n 가장 적은 막대로 통과: ${show(best(() => 1))}\n 가장 적은 막대로 여진까지: ${show(best(o => o.r[2]))}\n 별 3개: ${good.filter(o => o.r[1] && o.r[2]).length}가지, 예 ${show(best(o => o.r[1] && o.r[2]))}\n 아무렇게나 통과 ${pass}/${n}, 막대 다 채운 탑 통과 ${good.filter(o => o.n >= level.bars - BUILT.length - 1).length}`);
const b = best(o => o.r[1] && o.r[2]) ; if (b) console.log(' best: ' + JSON.stringify(b.d));
