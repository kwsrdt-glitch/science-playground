// 회로 연결 점검: 모든 단계가 풀리는지, 별 3개가 되는지, 마구 눌러서 풀릴 확률이 낮은지. node tools/check-circuit.mjs (몇 초)
import { LEVELS } from '../games/05/levels.js';
import * as G from '../games/05/rules.js';
const only = process.argv[2]?.split(',').map(Number); // 단계 번호를 주면 그 단계만
let seed = 7, bad = 0; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, ri = n => R() * n | 0, pc = x => (x * 100).toFixed(2) + '%', shuf = a => { for (let i = a.length - 1; i; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const must = (ok, t) => { console.log(ok ? '  통과' : '  틀림', t); if (!ok) bad++; };
const run = { // 놀이마다 점검
  cond(l) { // 단자를 묶는 모든 방법을 해 본다. 묶음 하나는 전선 (단자 수 - 1)가닥
    const c = G.circuit(l), all = w => l.cond.every(q => G.test(c, l, w, q).ok); must(all(l.sol) && l.sol.length <= l.max, `본보기 답 ${l.sol.length}가닥이 맞음 (꼭 필요한 전선 ${l.max}가닥)`); const net = Array(c.n).fill(0); let good = 0, tot = 0, least = 99;
    const go = (i, k) => { if (i - k > l.max) return; if (i === c.n) { const used = c.n - k; if (used > l.max) return; tot++; const first = [], w = []; net.forEach((m, v) => { if (first[m] == null) first[m] = v; else w.push([first[m], v]); }); if (all(w)) { good++; least = Math.min(least, used); } return; } for (let m = 0; m <= k; m++) { net[i] = m; if (i === 1 && m === 0) continue; go(i + 1, Math.max(k, m + 1)); } }; go(0, 0);
    must(least === l.max, `가장 적은 가닥 ${least}`); must(good / tot < .15, `마구 이어서 맞을 확률 ${pc(good / tot)}`); must(l.cond.some(q => q.want.every(v => !v)) || l.cond.length > 1, '조건 ' + l.cond.length + '개');
  },
  night(l) {
    const play = (lead, react, rnd) => { const g = new G.Night(l); g.on[0] = true; let w = 0; while (!g.done && g.t < 90) { g.step(); w -= 1 / 60; if (w > 0) continue; if (rnd) { g.tap(ri(l.rooms)); w = react; continue; } const need = [g.room, ...(g.next != null && g.u >= lead ? [g.next] : [])], a = need.find(i => !g.on[i]), b = g.on.findIndex((v, i) => v && !need.includes(i)); if (a != null) { g.tap(a); w = react; } else if (b >= 0) { g.tap(b); w = react; } } return g.done === 'home' ? G.nightStars(l, g.e) : 0; };
    must(play(.7, .2) === 3, '잘하면 별 ' + play(.7, .2)); must(play(.5, .5) >= 1, '보통이면 별 ' + play(.5, .5)); const g = new G.Night(l); g.on.fill(true); while (!g.done) g.step(); must(g.done === 'out', '다 켜 두면 실패'); const h = new G.Night(l); h.on[0] = true; while (!h.done) { h.step(); if (h.next != null) h.on[h.next] = true; h.on[h.room] = true; } must(h.done === 'out', '켜기만 하고 안 끄면 실패');
    let c = 0; for (let i = 0; i < 1000; i++) c += play(0, .3, 1) > 0; must(c < 50, `마구 눌러서 성공 ${pc(c / 1000)}`);
  },
  herd(l) {
    const p = G.shortest(l); must(p && G.herdStars(l, p.length) === 3, `가장 적게 ${p?.length}번 (별 3개 ${l.limit - l.three}번까지)`); let c = 0; for (let i = 0; i < 20000; i++) { let s = { s: 0, r: l.start, n: 0 }; while (s.n < l.limit && s.r !== l.cage) s = G.press(l, s, ri(l.pairs.length)); c += s.r === l.cage; } must(c < 400, `마구 눌러서 성공 ${pc(c / 20000)}`);
  },
  box(l) {
    const key = x => [0, 1, 2, 3].map(o => G.look(x, o).join('')), need = S => { if (S.length < 2) return 0; let b = 9; for (let t = 0; t < 4; t++) { const g = {}; for (const x of S) (g[key(x)[t]] ??= []).push(x); if (Object.keys(g).length > 1) b = Math.min(b, 1 + Math.max(...Object.values(g).map(need))); } return b; };
    l.sets.forEach((set, k) => { must(set.every(s => s.pics.every((a, i) => s.pics.every((b, j) => i === j || !G.same(a, b)))), `${k + 1}번째 상자 ${set.length}가지: 그림끼리 모두 구별됨`); must(set.every(s => need(s.pics) <= l.tests), `세 번 안에 반드시 가려짐 (가장 많이 ${Math.max(...set.map(s => need(s.pics)))}번)`); must(set.every(s => new Set(s.pics.map(p => G.look(p).join(''))).size === 1), '빼기 전에는 겉모습이 같음'); const pos = Array(set[0].pics.length).fill(0); set.forEach(s => pos[s.ans]++); must(Math.max(...pos) <= 2, '정답 자리 ' + pos); });
    let c = 0; for (let i = 0; i < 20000; i++) { let f = 0, w = 0; while (f < l.goal && w < l.chances) ri(l.sets[Math.min(f, 1)][0].pics.length) ? w++ : f++; c += f === l.goal; } must(c < 4000, `찍어서 성공 ${pc(c / 20000)}`);
  },
};
for (const l of LEVELS.filter(l => !only || only.includes(l.no))) { console.log(`${l.no}단계 ${l.id}`); run[l.kind](l); }
console.log(bad ? `문제 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
