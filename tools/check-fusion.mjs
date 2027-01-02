// 7차시 별 살리기 점검: 막 누르는 손은 실패하고, 별의 크기를 보며 넣는 손은 통과하는지 잰다. node tools/check-fusion.mjs [판 수]
import { LEVELS } from '../games/07/levels.js';
import { begin, put, step, mirror, RAD, DIM, FUSE, MASS } from '../games/07/rules.js';
const N = +process.argv[2] || 40; let s = 9, bad = 0; const R = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }, any = () => R() * 360 | 0;
for (const F of FUSE) { const a = F.from.reduce((v, t) => v + MASS[t], 0), b = MASS[F.to] + (F.out ? MASS[1] : 0); if (a !== b) { bad++; console.log('무게가 안 맞음', F.from, F.to); } }
// 같은 공이 모인 쪽으로
const aim = (S, t) => { const c = S.b.filter(o => o.t === t).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)); return c.length ? Math.atan2(c[0].y, c[0].x) * 180 / Math.PI + R() * 16 - 8 | 0 : any(); };
const look = gap => ({ gap, a: aim, w: (L, S, t) => { const h = S.b.filter(o => o.t === 0).length, he = S.b.filter(o => o.t === 1).length, r = S.R + S.P, top = L.goal?.[5], lo = L.goal ? top ? 76 : 64 : (L.orbit + DIM) / 2 - 8; if (t === 0) return h % 4 < 3 ? r < L.orbit - 25 && (!L.goal || h < 3 || r < 100) : r < lo; if (t === 1) return he < 2 || r < 84; return r < (top ? 76 : 82); } });
const HANDS = { '아주 빨리 막 누름': { gap: .3, a: any, w: () => 1 }, '박자 맞춰 막 누름': { gap: .6, a: any, w: () => 1 }, '한곳만 빨리 누름': { gap: .5, a: () => 270, w: () => 1 }, '보면서 넣음': look(.5), '보면서 천천히 넣음': look(.75) };
function run(L, B) { const S = begin(L), q = [...L.q]; let cd = .4, late = 0; while (!S.end && S.t < 150) { cd -= 1 / 60; if (cd <= 0 && q.length && B.w(L, S, q[0])) { late += 1 / 60; if (late > .15) { put(S, q[0], B.a(S, q[0])); q.shift(); cd = B.gap * (.8 + R() * .4); late = 0; } } step(L, S); } return { win: S.end === 'win', left: q.length }; }
for (const L of LEVELS) { let line = `${L.no}단계`; for (const k in HANDS) { let w = 0, st = 0; for (let i = 0; i < N; i++) { const r = run(i % 2 ? mirror(L) : L, HANDS[k]); if (r.win) { w++; if (r.left >= L.keep[1]) st++; } } const p = w / N; line += ` | ${k} ${Math.round(p * 100)}% (별3 ${Math.round(st / N * 100)}%)`; if (k.startsWith('보면서') ? p < .7 || !st : L.no > 1 && p > .35) { bad++; line += ' 틀림'; } } console.log(line); }
console.log(bad ? `틀린 곳 ${bad}개` : '모두 맞음'); process.exit(bad ? 1 : 0);
