// 전하 새총(8차시) 배치 점검: node tools/check-charge.mjs [단계…]
// 본보기로 별 3개가 되는지(뒤집은 판도), 조금 빗나가도 되는지, 막 쏘기·똑바로만 쏘기·전하 없이로 풀리는지, 더 적은 발수로 되는지, 그 단계의 새로운 것을 빼면 안 되는지 잰다
import { LEVELS } from '../games/08/levels.js';
import { shoot, fresh as raw, flip, SHAPES } from '../games/08/rules.js';
// 화면 모양(SHAPES)마다 마당 넓이가 달라서, 본보기는 모든 모양에서 되어야 한다
let shape = 0; const moved = (l, to) => l.place && to ? { ...l, q: l.q.map((c, i) => i === l.place.i ? { ...c, x: to[0], y: to[1] } : c) } : l, fresh = (l, to) => ({ ...raw(moved(l, to)), ex: SHAPES[shape][0], ey: SHAPES[shape][1], ...(l.ammo ? { ammo: [...l.ammo] } : {}) });
const pick = process.argv.slice(2).map(Number), r = (a, b) => a + Math.random() * (b - a), any = () => [r(-.95, .95), r(0, 1), Math.random() < .5 ? 1 : -1, r(0, 9)], flat = () => [r(-.06, .06), r(0, 1), Math.random() < .5 ? 1 : -1, r(0, 9)];
// 네 번째 값은 놓는 때(오가는 전하가 있는 단계만). 다 쓴 전하를 고르면 다른 쪽을 쏜다
const go = (st, [a, p, s, ph]) => { if (st.ammo) { if (!st.ammo[s > 0 ? 0 : 1]) s = -s; st = { ...st, ammo: st.ammo.map((n, i) => i === (s > 0 ? 0 : 1) ? n - 1 : n) }; } return shoot(st.ph !== undefined && ph !== undefined ? { ...st, ph } : st, a, p, s); };
const play = (l, n, f, to) => { const t = typeof to === 'function' ? to : () => to; let st = fresh(l, t()); for (let i = 0; i < n; i++) { const o = go(st, f(i)); if (o.cat) return 0; if (!o.left) return 1; st = l.once ? fresh(l, t()) : o.st; } return 0; };
const rate = (l, n, f, N, to) => { let c = 0; for (let i = 0; i < N; i++) c += play(l, n, f, to); return c / N; }, pc = v => (v * 100).toFixed(1) + '%';
// 좋은 판을 남기며 넓게 찾아, 본보기보다 적은 발수로 되는지 본다
function fewer(l) { let B = [fresh(l)]; for (let d = 0; d < l.par - 1; d++) { const N = []; for (const b of B) for (let i = 0; i < 900; i++) { const o = go(b, any()); if (o.cat) continue; if (!o.left) return d + 1; N.push(o); } N.sort((a, b) => a.left - b.left || Math.random() - .5); B = N.slice(0, 6).map(o => o.st); } return 0; }
// 새로운 것을 뺀 판: 본보기 발수 안에 막 쏘아 풀리는 비율(낮을수록 그것을 꼭 써야 한다)
const without = l => [[l.q.some(c => c.fix && !c.rail), '박힌 전하', { q: l.q.filter(c => !c.fix || c.rail) }], [l.q.some(c => c.big), '큰 전하', { q: l.q.filter(c => !c.big) }], [l.rings, '고리', { rings: undefined }]].filter(x => x[0]).map(([, n, o]) => `${n} 없이 ${pc(rate({ ...l, ...o }, l.par, any, 600))}`);
let bad = 0;
for (const l of LEVELS.filter(l => !pick.length || pick.includes(l.no))) { const sol = k => i => k.sol[i], near = k => i => { const [a, p, s, t] = k.sol[i]; return [a + r(-.025, .025), p + r(-.03, .03), s, t === undefined ? t : t + r(-.15, .15)]; }, F = flip(l), each = f => SHAPES.map((_, i) => { shape = i; const v = f(); shape = 0; return v; }), to = l.place?.to, ok = each(() => play(l, l.par, sol(l), to) && play(F, l.par, sol(F), F.place?.to)).every(Boolean), few = fewer(l), z = l.place, spot = z && (() => [r(z.x0, z.x1), r(z.y0, z.y1)]), close = z && (() => [Math.max(z.x0, Math.min(z.x1, to[0] + r(-12, 12))), Math.max(z.y0, Math.min(z.y1, to[1] + r(-12, 12)))]); if (!ok || few && !l.loose) bad = 1;
  let cat = 0; if (l.cats.length) for (let i = 0; i < 200; i++) cat += go(fresh(l), any()).cat;
  console.log(`${l.no}단계 ${l.name}: 본보기 ${ok ? '됨' : '안 됨!'}, ${few ? few + '발에도 됨!' : '더 적게는 안 됨'}, 빗나가도(화면 모양별) ${each(() => pc(rate(l, l.par, near(l), 50, close))).join(' ')}, 막 쏘기(${l.max}발) ${pc(rate(l, l.max, any, 300, spot))}, 똑바로만(${l.max}발) ${pc(rate(l, l.max, flat, 200, spot))}, 전하 없이(${l.par}발) ${pc(rate({ ...l, q: l.q.filter(c => c.rail), place: undefined }, l.par, any, 400))}${z ? `, 안 옮기고(${l.max}발) ${pc(rate(l, l.max, any, 600))}` : ''}${without(l).map(t => ', ' + t).join('')}${l.cats.length ? `, 고양이 깨울 확률 ${cat / 2}%` : ''}`); }
process.exit(bad);
