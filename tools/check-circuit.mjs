// 회로 연결 점검: 모든 단계가 풀리는지, 별 3개가 되는지, 마구 눌러서 풀릴 확률이 낮은지. node tools/check-circuit.mjs (몇 초)
import { LEVELS } from '../games/05/levels.js';
import * as G from '../games/05/rules.js';
let seed = 7, bad = 0; const R = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, ri = n => R() * n | 0, pc = x => (x * 100).toFixed(2) + '%', shuf = a => { for (let i = a.length - 1; i; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const must = (ok, t) => { console.log(ok ? '  통과' : '  틀림', t); if (!ok) bad++; };
const run = { // 놀이마다 점검
  wire(l0) {
    const l = G.boardOf(l0), sample = (at, legs) => G.power(G.boardOf(l0, at), new Set(legs)), rail = (c, a, b) => Array.from({ length: b - a }, (_, i) => G.edge((a + i) * l.W + c, (a + i + 1) * l.W + c)), up = [...rail(4, 2, 6), ...rail(6, 2, 6)], r0 = sample([[4, 2], [4, 4]], up); must(r0.lit.every(v => v === 2) && !r0.hot && G.wireStars(l, up.length) === 3, `위아래로 놓으면 전선 ${up.length}칸으로 별 3개`);
    const bl = G.blocked(l), nb = v => { const x = v % l.W, y = v / l.W | 0, o = []; if (x) o.push(v - 1); if (x < l.W - 1) o.push(v + 1); if (y) o.push(v - l.W); if (y < l.H - 1) o.push(v + l.W); return o.filter(u => !bl.has(u)); }, T = [l.battery, ...l.bulbs].map(c => c.ends.map(p => G.node(l, p))); let best = 99, good = 0, n = 0;
    const join = (jobs, nets) => { const own = new Map(T.flat().map(v => [v, -1])), E = new Set(); nets.forEach((s, w) => s.forEach(v => own.set(v, w))); for (const [w, v] of jobs) { const pr = new Map([[v, -1]]), q = [v]; let e = -1; for (const u of q) { if (nets[w].has(u)) { e = u; break; } for (const z of shuf(nb(u))) if (!pr.has(z) && !(own.has(z) && own.get(z) !== w)) { pr.set(z, u); q.push(z); } } if (e < 0) return null; for (let u = e; u !== -1; u = pr.get(u)) { nets[w].add(u); own.set(u, w); if (pr.get(u) !== -1) E.add(G.edge(u, pr.get(u))); } } return E; };
    for (let t = 0; t < 4000; t++) { const k = ri(2), j = ri(2), E = join(shuf([[0, T[1][k]], [1, T[1][1 - k]], [0, T[2][j]], [1, T[2][1 - j]]]), [new Set([T[0][0]]), new Set([T[0][1]])]); if (E && E.size < best) { best = E.size; const r = G.power(l, E); if (!r.lit.every(v => v === 2) || r.hot) bad++; } }
    // 마구 잇기: 전구 끝 네 곳을 저마다 아무 다른 끝에 잇는다
    for (let t = 0; t < 3000; t++) { const all = T.flat(), E = new Set(); for (const v of T.slice(1).flat()) { const to = all[ri(all.length)]; const pr = new Map([[v, -1]]), q = [v]; for (const u of q) { if (u === to) break; for (const z of shuf(nb(u))) if (!pr.has(z) && (!all.includes(z) || z === to)) { pr.set(z, u); q.push(z); } } for (let u = pr.has(to) ? to : -1; u !== -1 && pr.get(u) !== -1; u = pr.get(u)) E.add(G.edge(u, pr.get(u))); } n++; if (E.size <= l.wires) { const r = G.power(l, E); good += r.lit.every(v => v === 2) && !r.hot; } }
    must(best <= l.wires && G.wireStars(l, best) === 1, `안 옮겨도 전선 ${best}칸으로 통과 (별 1개)`); must(good / n < .2, `마구 이어서 성공 ${pc(good / n)}`);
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
for (const l of LEVELS) { console.log(`${l.no}단계 ${l.id}`); run[l.kind](l); }
console.log(bad ? `문제 ${bad}개` : '모두 통과'); process.exit(bad ? 1 : 0);
