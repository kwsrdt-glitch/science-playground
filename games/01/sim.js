// 줄은 작은 마디를 이어 만든다(벌렛 방식). 화면과 검사(node)가 같이 쓴다.
import { W, H } from './levels.js';
export const STEP = 1 / 120;
const G = 1800, SEG = 16, ITER = 30;
const point = (x, y, w) => ({ x, y, px: x, py: y, w });   // w: 무게의 역수(0이면 고정)

export function createSim(level) {
  const candy = point(...level.candy, .12);
  const sim = { level, candy, pts: [candy], links: [], stars: level.stars.map(([x, y]) => ({ x, y, got: false })), got: 0, state: 'play', time: 0, events: [], cuts: 0 };
  for (const [id, r] of level.ropes.entries()) {
    const [x, y] = r.pin, [cx, cy] = level.candy, len = r.len || Math.hypot(cx - x, cy - y), n = Math.max(2, Math.round(len / SEG));
    let last = point(x, y, 0); sim.pts.push(last);
    for (let i = 1; i <= n; i++) {
      const p = i === n ? candy : point(x + (cx - x) * i / n, y + (cy - y) * i / n, 1);
      if (i < n) sim.pts.push(p);
      sim.links.push({ a: last, b: p, len: len / n, id }); last = p;
    }
  }
  return sim;
}

export function step(sim) {
  sim.time += STEP;
  for (const p of sim.pts) {
    if (!p.w || (p === sim.candy && sim.state === 'win')) continue;
    const vx = (p.x - p.px) * .999, vy = (p.y - p.py) * .999;
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + G * STEP * STEP;
  }
  for (let k = 0; k < ITER; k++) for (const l of sim.links) {
    if (l.cut) continue;
    const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1e-6;
    if (d <= l.len) continue;                                 // 줄은 당기기만 하고 밀지 않는다
    const s = (d - l.len) / d / (l.a.w + l.b.w || 1);
    l.a.x += dx * s * l.a.w; l.a.y += dy * s * l.a.w; l.b.x -= dx * s * l.b.w; l.b.y -= dy * s * l.b.w;
  }
  if (sim.state !== 'play') return;
  const c = sim.candy, [mx, my] = sim.level.monster;
  for (const s of sim.stars) if (!s.got && Math.hypot(s.x - c.x, s.y - c.y) < 56) { s.got = true; sim.got++; sim.events.push({ t: 'star', x: s.x, y: s.y }); }
  if (Math.hypot(mx - c.x, my - c.y) < 66) { sim.state = 'win'; sim.events.push({ t: 'eat' }); }
  else if (c.y > H + 60 || c.x < -60 || c.x > W + 60) { sim.state = 'fail'; sim.events.push({ t: 'miss' }); }
}

// 손가락이 (x1,y1)→(x2,y2)로 지나가며 걸친 마디를 끊는다
export function cut(sim, x1, y1, x2, y2) {
  if (sim.state !== 'play') return false;
  const side = (ax, ay, bx, by, px, py) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
  for (const l of sim.links) {
    if (l.cut) continue;
    const { a, b } = l;
    if (side(x1, y1, x2, y2, a.x, a.y) !== side(x1, y1, x2, y2, b.x, b.y) && side(a.x, a.y, b.x, b.y, x1, y1) !== side(a.x, a.y, b.x, b.y, x2, y2)) {
      l.cut = true; sim.cuts++; for (const o of sim.links) if (o.id === l.id) o.fade ??= sim.time; sim.events.push({ t: 'cut', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); return true;
    }
  }
  return false;
}
