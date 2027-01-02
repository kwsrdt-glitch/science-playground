// 험지 주행 점검: node tools/check-drive.mjs [단계 번호,...]
// 단계마다 짐 자리를 골고루 뽑아 (1) 힌트 3의 짐 자리가 여러 운전에서 통하는지 (2) 계속 밟기만 해서는 안 되는지 (3) 짐 자리가 답을 가르는지 잰다
import { LEVELS } from '../games/09/levels.js';
import { Drive, rest, goods, ready, weight } from '../games/09/rules.js';
const XS = [-.68, -.3, 0, .3, .6, .9, 1.2, 1.5], N = +(process.env.N || 12);
const loads = L => { const C = goods(L), out = new Map(), rec = (i, l) => { if (i === C.length) { if (ready(L, l) && !(L.max && weight(L, l) > L.max)) out.set(JSON.stringify(l.map((p, j) => p && [C[j].k, p.x, p.y]).filter(Boolean).sort()), l.slice()); return; } if (L.need) rec(i + 1, l); for (const x of XS) { const p = rest(C, l, i, x); if (p) { l[i] = p; rec(i + 1, l); l[i] = null; } } }; rec(0, C.map(() => null)); return [...out.values()]; };
const sample = (a, n) => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
// 길을 보고 모는 사람: 기울면 떼고, 덜컹거리는 길과 내리막에서는 줄이고, 끊어진 길과 무너지는 다리에서는 빠르게
const bot = ({ f, slow, jump }) => d => { const X = d.x, K = k => d.road.kind(X + k)?.t || 'g'; if (d.tank && d.level.at && X > d.level.at) d.boost(); if (d.car.getAngle() - Math.atan2(d.road.h(X + 2.9) - d.road.h(X), 2.9) > .28) return [0, 0];
  const D = d.level.drop; if (D && !d.given) { const left = D.x + D.w / 2 - X - 1.4, v = d.speed; if (left < v * v / 5 + .5) return left <= -D.w || v > .05 ? [0, 1] : [0, 0]; }
  const g = d.road.holes.find(h => h[0] > X - .5 && h.t === 'x'), c = d.road.holes.find(h => h.t === 'c' && h[1] > X - 1); let t = f; if ([0, 1.5, 2, 3.5].some(k => K(k) === 'i')) t = 9; if ([0, 3].some(k => K(k) === 's')) t = 9; if ([1.5, 4, 6].some(k => 'bh'.includes(K(k)))) t = Math.min(f, slow); if (g && X > g[0] - 11) t = jump; if (c && X > c[0] - 5) t = 9; if (d.road.h(X + 4) - d.road.h(X) < -1.2 && t > slow + 1) t = Math.min(t, slow + 1.5); return d.speed < t ? [1, 0] : d.speed > t + 1 ? [0, 1] : [0, 0]; };
const MAN = [{ f: 5.5, slow: 3, jump: 9 }, { f: 4.5, slow: 2.4, jump: 7.5 }, { f: 4.8, slow: 2.4, jump: 8.5 }, { f: 3.6, slow: 2, jump: 9 }, { f: 7, slow: 4, jump: 9 }].map(bot), floor = () => [1, 0];
const run = (L, l, p) => { const d = new Drive(L, l); let m = 0, at = 0; for (let n = 0; n < 3600 && d.state === 'go' && n - at < 300; n++) { if (d.x > m + .3) { m = d.x; at = n; } d.step(...p(d)); } return d.state === 'win' ? d.stars() : 0; };
let bad = 0; const pick = process.argv[2]?.split(',').map(Number);
for (const L of LEVELS) { if (pick && !pick.includes(L.no)) continue; const S = sample(loads(L), N), sol = MAN.map(p => run(L, L.sol, p)), good = S.filter(l => MAN.slice(0, 3).some(p => run(L, l, p))).length, press = S.filter(l => run(L, l, floor)).length, ok = sol.filter(Boolean).length >= 3 && good < S.length && press <= S.length * (L.no === 1 ? .5 : .3); if (!ok) bad++; console.log(ok ? '○' : '×', L.no + '단계', L.name, '| 본보기', sol.join(' '), '| 되는 자리', `${good}/${S.length}`, '| 계속 밟기', press); }
console.log(bad ? `고칠 단계 ${bad}개` : '모두 괜찮음'); process.exitCode = bad ? 1 : 0;
