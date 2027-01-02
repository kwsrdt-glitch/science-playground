// 전하 새총(8차시) 배치 점검: node tools/check-charge.mjs [단계…]
// 본보기로 별 3개가 되는지(뒤집은 판도), 조금 빗나가도 되는지, 막 쏘기·똑바로만 쏘기·전하 없이로 풀리는지, 더 적은 발수로 되는지 잰다
import { LEVELS } from '../games/08/levels.js';
import { shoot, fresh as raw, flip, SHAPES } from '../games/08/rules.js';
// 화면 모양(SHAPES)마다 마당 넓이가 달라서, 본보기는 모든 모양에서 되어야 한다
let shape = 0; const fresh = l => ({ ...raw(l), ex: SHAPES[shape][0], ey: SHAPES[shape][1] });
const pick = process.argv.slice(2).map(Number), r = (a, b) => a + Math.random() * (b - a), any = () => [r(-.95, .95), r(0, 1), Math.random() < .5 ? 1 : -1], flat = () => [r(-.06, .06), r(0, 1), Math.random() < .5 ? 1 : -1];
const play = (l, n, f) => { let st = fresh(l); for (let i = 0; i < n; i++) { const o = shoot(st, ...f(i)); if (o.cat) return 0; if (!o.left) return 1; st = l.once ? fresh(l) : o.st; } return 0; };
const rate = (l, n, f, N) => { let c = 0; for (let i = 0; i < N; i++) c += play(l, n, f); return (c / N * 100).toFixed(1) + '%'; };
// 좋은 판을 남기며 넓게 찾아, 본보기보다 적은 발수로 되는지 본다
function fewer(l) { let B = [fresh(l)]; for (let d = 0; d < l.par - 1; d++) { const N = []; for (const b of B) for (let i = 0; i < 900; i++) { const o = shoot(b, ...any()); if (o.cat) continue; if (!o.left) return d + 1; N.push(o); } N.sort((a, b) => a.left - b.left || Math.random() - .5); B = N.slice(0, 6).map(o => o.st); } return 0; }
let bad = 0;
for (const l of LEVELS.filter(l => !pick.length || pick.includes(l.no))) { const sol = k => i => k.sol[i], near = k => i => { const [a, p, s] = k.sol[i]; return [a + r(-.025, .025), p + r(-.03, .03), s]; }, F = flip(l), each = f => SHAPES.map((_, i) => { shape = i; const v = f(); shape = 0; return v; }), ok = each(() => play(l, l.par, sol(l)) && play(F, l.par, sol(F))).every(Boolean), few = fewer(l); if (!ok || few) bad = 1;
  let cat = 0; if (l.cats.length) for (let i = 0; i < 200; i++) cat += shoot(fresh(l), ...any()).cat;
  console.log(`${l.no}단계 ${l.name}: 본보기 ${ok ? '됨' : '안 됨!'}, ${few ? few + '발에도 됨!' : '더 적게는 안 됨'}, 빗나가도(화면 모양별) ${each(() => rate(l, l.par, near(l), 50)).join(' ')}, 막 쏘기(${l.max}발) ${rate(l, l.max, any, 200)}, 똑바로만(${l.max}발) ${rate(l, l.max, flat, 150)}, 전하 없이(${l.par}발) ${rate({ ...l, q: [] }, l.par, any, 400)}${l.cats.length ? `, 고양이 깨울 확률 ${cat / 2}%` : ''}`); }
process.exit(bad);
