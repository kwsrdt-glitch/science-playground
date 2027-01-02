// 7차시 단계 점검: 적어 둔 답으로 별 3개가 되는지(뒤집힌 판도), 손이 3도쯤 흔들려도 되는지, 아무렇게나 넣어 통과하는 비율
// node tools/check-fusion.mjs [아무렇게나 넣어 볼 판 수]
import { LEVELS } from '../games/07/levels.js';
import { begin, blocked, shoot, done, mirror, count, MIX } from '../games/07/rules.js';
const N = +process.argv[2] || 150; let seed = 7, bad = 0; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const near = (L, a) => { for (let k = 0; ; k++) for (const v of [a + k, a - k]) if (!blocked(L, v)) return (v + 360) % 360; }; // 막힌 자리면 게임처럼 가장 가까운 열린 자리로
const play = (L, moves) => { let S = begin(L), q = [...L.q]; for (const [w, a, s] of moves) { if (!q.length || blocked(L, a)) return null; if (w) [q[0], q[1]] = [q[1], q[0]]; S = shoot(L, S, q.shift(), a, s); if (S.out) return null; if (done(L, S)) return { st: 1 + Math.min(2, q.length), used: S.n }; } return null; };
for (const L of LEVELS) {
  const fail = m => { bad++; console.log('  틀림', L.no, m); };
  for (const v of [L, mirror(L)]) { const r = play(v, v.sol); if (r?.st !== 3 || r.used !== v.sol.length) fail(`답이 별 3개가 아님 ${JSON.stringify(r)}`); }
  if (L.q.length !== L.sol.length + 2) fail('공 수'); if (L.show > 1 && L.show >= L.sol.length) fail('힌트가 답을 다 보여 줌'); if (done(L, begin(L))) fail('처음부터 통과');
  const have = new Set([...L.init.map(o => o[0]), ...L.q]); for (const i of L.mix) have.add(MIX[i][2]); L.goal.forEach((g, t) => { if (g > count(begin(L))[t] && !have.has(t)) fail('만드는 법이 안 보임 ' + t); });
  let ok = 0, pass = 0, three = 0; for (let i = 0; i < 40; i++) if (play(L, L.sol.map(([w, a, s]) => [w, near(L, a + Math.round(R() * 6 - 3)), s]))) ok++;
  for (let i = 0; i < N; i++) { const r = play(L, L.q.map(() => { let a; do a = R() * 360 | 0; while (blocked(L, a)); return [L.swap && R() < .3 ? 1 : 0, a, L.twin && R() < .5 ? 1 : 0]; })); if (r) { pass++; if (r.st === 3) three++; } }
  if (ok < 30) fail('손이 흔들리면 안 됨'); if (L.no > 2 && three / N > .45) fail('너무 쉬움');
  console.log(`${String(L.no).padStart(2)} 답 ${L.sol.length}번, 흔들어도 ${Math.round(ok / .4)}%, 아무렇게나 통과 ${Math.round(pass / N * 100)}% 별3개 ${Math.round(three / N * 100)}%`);
}
console.log(bad ? `틀린 곳 ${bad}개` : '모두 맞음'); process.exit(bad ? 1 : 0);
