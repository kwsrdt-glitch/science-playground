// 3~25단계 만들기: node tools/make-levels.mjs [단계번호...]
// 배치와 의도한 조작 순서만 적으면, 조작 시각을 컴퓨터가 찾아 그 길 위에 별과 몬스터를 놓는다.
import { writeFile, readFile } from 'fs/promises';
import { createSim, step, cutRope, pop, STEP } from '../games/01/sim.js';

const r = (x, y, len) => ({ pin: [x, y], ...(len ? { len } : {}) });
const band = (a, b, c, d, held) => ({ a: [a, b], b: [c, d], ...(held ? { held: true } : {}) });
// 좌표는 배치 그림(800×500) 그대로 적고 아래에서 1.6배 한다. 's' 는 줄의 남는 길이 배수
const S = (n, plans, T, o) => ({ n, plans, T, o });
export const SPECS = [
  S(2, ['c1 c0'], [150, 440], { c: [550, 210], ropes: [[350, 70], [750, 70]] }),
  S(3, ['c1 c0'], [614, 440], { c: [93, 135], ropes: [[300, 60], [30, 135]] }),
  S(4, ['c0 c1'], [665, 440], { c: [200, 90], ropes: [[200, 30], [430, 90, 1.25]] }),
  S(5, ['c1 c0 c2 c3', 'c1 c0 c3 c2', 'c0 c1 c3 c2', 'c3 c1 c0 c2'], [730, 440], { c: [400, 180], ropes: [[260, 60], [540, 60], [110, 210, 1.15], [690, 210, 1.15]] }),
  S(6, ['c0'], [400, 60], { c: [400, 360], ropes: [[400, 470]], balloon: 1 }),
  S(7, ['c0 c1 p'], [400, 450], { c: [400, 300], ropes: [[290, 470], [510, 470]], balloon: 1, spikes: [[300, 20, 200, 1]] }),
  S(8, ['c1 c0 p'], [735, 420], { c: [300, 330], ropes: [[500, 330], [300, 470]], balloon: 1 }),
  S(9, ['c0 c1 p', 'c0 c1'], [660, 80], { c: [150, 400], ropes: [[150, 470], [420, 400, 1.12]], balloon: 1 }),
  S(10, ['c1 c0 p c2', 'c1 c0 c2 p', 'c1 c0 p'], [700, 300], { c: [90, 140], ropes: [[240, 50], [25, 140], [520, 60, 1.1]], bubbles: [[350, 300], [600, 380]] }),
  S(11, ['c1 c0'], [600, 440], { c: [140, 150], ropes: [[320, 50], [40, 150]], spikes: [[260, 470, 270]] }),
  S(12, ['c1 c0 p'], [520, 430], { c: [100, 150], ropes: [[280, 50], [30, 150]], bubbles: [[430, 310]], spikes: [[340, 20, 224, 1]] }),
  S(13, ['c1 c0'], [220, 440], { c: [580, 180], ropes: [[400, 50], [730, 70]], walls: [[110, 260, 30, 240], [300, 260, 30, 240]], spikes: [[360, 470, 128]] }),
  S(14, ['c0 c1'], [320, 440], { c: [400, 180], ropes: [[240, 60], [560, 60]], spikes: [[650, 470, 150]] }),
  S(15, ['c1 c0 c2 c3', 'c1 c0 c3 c2', 'c1 c0 c2'], [742, 440], { c: [80, 100], ropes: [[220, 60], [20, 110], [420, 60, 1.1], [660, 70, 1.15]], spikes: [[220, 470, 420], [260, 20, 96, 1], [520, 20, 96, 1]] }),
  S(16, ['c0 c1', 'c1 c0'], [120, 300], { c: [400, 370], ropes: [[400, 480], [600, 370]], bands: [[270, 300, 530, 300, 1]] }),
  S(17, ['c1 c0', 'c0 c1'], [720, 430], { c: [270, 325], ropes: [[270, 470], [60, 325]], bands: [[230, 260, 470, 260, 1]], walls: [[505, 350, 40, 150]] }),
  S(18, ['c1 c0'], [660, 440], { c: [110, 140], ropes: [[220, 40], [30, 140]], bands: [[190, 340, 330, 400]], walls: [[430, 360, 30, 140]] }),
  S(19, ['c1 c0'], [330, 130], { c: [60, 100], ropes: [[150, 40], [20, 100]], bands: [[60, 340, 200, 400], [500, 420, 640, 360]], spikes: [[260, 470, 180]] }),
  S(20, ['c0 c1 c2', 'c0 c1'], [740, 430], { c: [150, 370], ropes: [[150, 465], [30, 370], [520, 60, 1.15]], bands: [[90, 260, 310, 260, 1], [460, 420, 580, 390]], walls: [[355, 300, 30, 90]], spikes: [[250, 470, 150]] }),
  S(21, ['c1 c0 p c2', 'c1 c0 p', 'c1 c0 c2 p'], [730, 440], { c: [70, 116], ropes: [[230, 60], [58, 190], [600, 70, 1.1]], bubbles: [[370, 310]], bands: [[310, 420, 440, 450]], spikes: [[470, 470, 160], [300, 20, 128, 1]] }),
  S(22, ['c1 c0 c2 p', 'c1 c0 p c2', 'c1 c0 p'], [730, 440], { c: [150, 380], ropes: [[350, 380], [150, 470], [600, 120, 1.1]], balloon: 1, spikes: [[180, 20, 128, 1], [430, 20, 96, 1], [420, 470, 190]] }),
  S(23, ['c1 c0'], [675, 440], { c: [120, 130], ropes: [[300, 40], [30, 130]], bands: [[190, 400, 300, 440], [430, 90, 520, 50]], walls: [[560, 250, 30, 250], [760, 250, 30, 250]], spikes: [[340, 470, 200]] }),
  S(24, ['c0 c1 p', 'c1 c0 p'], [730, 430], { c: [400, 370], ropes: [[320, 470], [480, 470]], balloon: 1, bands: [[340, 95, 480, 45], [500, 400, 620, 440]], spikes: [[600, 180, 128], [110, 470, 180]] }),
  S(25, ['c1 c0 p c2 c3', 'c1 c0 c2 p', 'c1 c0 p c2', 'c1 c0 p'], [755, 420], { c: [80, 130], ropes: [[240, 50], [20, 130], [460, 90, 1.1], [720, 70, 1.05]], bubbles: [[330, 340]], bands: [[520, 420, 640, 380]], spikes: [[140, 470, 330], [300, 20, 96, 1], [560, 470, 90]], walls: [[680, 330, 30, 170]] }),
];
const k = v => Math.round(v * 1.6);
export function toLevel(o) {
  const candy = [k(o.c[0]), k(o.c[1])];
  return { id: '', candy,
    ropes: o.ropes.map(([x, y, s]) => { const pin = [k(x), k(y)]; return s ? { pin, len: Math.round(Math.hypot(pin[0] - candy[0], pin[1] - candy[1]) * s) } : { pin }; }),
    ...(o.balloon ? { balloon: true } : {}), ...(o.bubbles ? { bubbles: o.bubbles.map(p => p.map(k)) } : {}),
    ...(o.bands ? { bands: o.bands.map(([a, b, c, d, h]) => band(k(a), k(b), k(c), k(d), h)) } : {}),
    ...(o.spikes ? { spikes: o.spikes.map(([x, y, w, d]) => d ? [k(x), k(y), k(w), 1] : [k(x), k(y), k(w)]) } : {}),
    ...(o.walls ? { walls: o.walls.map(p => p.map(k)) } : {}) };
}
const act = (s, a) => a === 'p' ? pop(s) : cutRope(s, +a.slice(1));
// plan: [[동작, 앞 동작 뒤 기다리는 걸음 수]]
export function run(level, plan, trace, tail = 600) {
  const s = createSim(level); let i = 0, wait = 0, after = 0;
  for (let n = 0; n < 2400 && s.state === 'play'; n++) {
    while (i < plan.length && wait >= plan[i][1]) { if (!act(s, plan[i][0])) return { s, done: i, bad: true }; i++; wait = 0; }
    step(s); wait++; trace?.push([s.candy.x, s.candy.y, i]);
    if (i >= plan.length && ++after > tail) break;
  }
  return { s, done: i };
}
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = p => p[0] > 70 && p[0] < 1210 && p[1] > 70 && p[1] < 735;

// 길 위에 별 3개와 몬스터를 놓는다
function place(level, plan, T) {
  const tr = []; const res = run(level, plan, tr);
  if (res.bad) return null;
  let end = -1, best = 1e9;
  tr.forEach((p, i) => { if (p[2] >= plan.length && inside(p)) { const d = dist(p, T) + i * .01; if (d < best) { best = d; end = i; } } });
  if (end < 0) return null;
  const m = [Math.round(tr[end][0]), Math.round(tr[end][1])];
  if (dist(m, level.candy) < 200) return null;
  // 몬스터에 처음 닿는 때까지의 길
  const hit = tr.findIndex(p => dist(p, m) < 66);
  if (tr[hit][2] < plan.length) return null;                     // 조작을 다 하기 전에 닿으면 안 됨
  let len = [0]; for (let i = 1; i <= hit; i++) len[i] = len[i - 1] + dist(tr[i], tr[i - 1]);
  const first = tr.findIndex(p => p[2] >= 1), total = len[hit] - len[first];
  if (total < 250) return null;
  const stars = [];
  for (const f of [.2, .5, .8]) {
    const at = len.findIndex(v => v >= len[first] + total * f);
    let j = at; while (j < hit && !(inside(tr[j]) && dist(tr[j], m) > 110 && dist(tr[j], level.candy) > 80 && stars.every(s => dist(s, tr[j]) > 100))) j++;
    if (j >= hit) return null;
    stars.push([Math.round(tr[j][0]), Math.round(tr[j][1])]);
  }
  return { stars, monster: m, off: dist(m, T) };
}
const three = (level, plan) => { const { s } = run(level, plan); return s.state === 'win' && s.got === 3; };
// 각 조작의 여유 시간(초): 그 조작만 앞뒤로 밀어도 별 3개가 되는 폭
export function slack(level, plan) {
  return plan.map((_, i) => {
    const ok = d => { const p = plan.map(x => [...x]); p[i][1] += d; if (p[i][1] < 0) return false; if (i + 1 < p.length) { p[i + 1][1] -= d; if (p[i + 1][1] < 0) return false; } return three(level, p); };
    let lo = 0, hi = 0; while (hi < 90 && ok(hi + 3)) hi += 3; while (lo > -90 && ok(lo - 3)) lo -= 3;
    return (hi - lo + 3) * STEP;
  });
}
const WANT = n => [.5, .35, .25, .18, .12][(n - 1) % 5] * (n > 20 ? .6 : 1);

export function make(spec, tries = 450) {
  seed = spec.n * 977;
  const base = toLevel(spec.o), T = [k(spec.T[0]), k(spec.T[1])], want = WANT(spec.n);
  for (const text of spec.plans) {
    const names = text.split(' '), found = [];
    for (let t = 0; t < tries; t++) {
      const plan = names.map((a, i) => [a, i === 0 ? 0 : Math.floor(rnd() < .35 ? rnd() * 40 : rnd() * (a === 'p' ? 200 : 330))]);
      const p = place(base, plan, T);
      if (p) found.push({ plan, ...p });
    }
    found.sort((a, b) => a.off - b.off);
    let best = null;
    for (const f of found.slice(0, 60)) {
      const level = { ...base, stars: f.stars, monster: f.monster };
      if (!three(level, f.plan)) continue;
      if (f.plan.length > 1 && f.plan.some((_, i) => three(level, f.plan.filter((_, j) => j !== i)))) continue;
      const min = Math.min(...slack(level, f.plan).slice(names.length > 1 ? 1 : 0));
      const score = -Math.abs(Math.log(min / want)) * 300 - f.off - (min < .08 ? 1000 : 0);
      if (!best || score > best.score) best = { level, plan: f.plan, min, score, off: f.off };
    }
    if (best && best.min >= .08) return best;
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2).map(Number);
  for (const spec of SPECS.filter(s => !only.length || only.includes(s.n))) {
    const b = make(spec);
    if (!b) { console.log(spec.n, '못 찾음'); continue; }
    await writeFile(`/tmp/lv${spec.n}.json`, JSON.stringify(b));
    console.log(spec.n, '여유', b.min.toFixed(2), '목표와 거리', Math.round(b.off), b.plan.map(p => p[0] + '+' + (p[1] * STEP).toFixed(2)).join(' '));
  }
}
