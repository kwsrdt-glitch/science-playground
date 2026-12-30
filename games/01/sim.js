// 줄은 작은 마디를 이어 만든다(벌렛 방식). 화면과 검사(node)가 같이 쓴다.
import { W, H } from './levels.js';
export const STEP = 1 / 120;
const G = 1800, SEG = 16, ITER = 30;
const point = (x, y, w) => ({ x, y, px: x, py: y, w });   // w: 무게의 역수(0이면 고정)

export function createSim(level) {
  const candy = point(...level.candy, .1);
  const sim = { level, candy, pts: [candy], links: [], stars: level.stars.map(([x, y]) => ({ x, y, got: false })), got: 0, ropes: [], state: 'play', time: 0, events: [], cuts: 0 };
  for (const [id, r] of level.ropes.entries()) {
    const [x, y] = r.pin, [cx, cy] = level.candy, len = r.len || Math.hypot(cx - x, cy - y), n = Math.max(2, Math.round(len / SEG));
    let last = point(x, y, 0); sim.pts.push(last);
    const rope = { pin: last, seg: len / n, pts: [] }; sim.ropes.push(rope);
    for (let i = 1; i <= n; i++) {
      const p = i === n ? candy : point(x + (cx - x) * i / n, y + (cy - y) * i / n, 3);
      if (i < n) sim.pts.push(p);
      rope.pts.push(p);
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
  for (let k = 0; k < ITER; k++) {
  // 못에서 잰 거리가 줄 길이를 넘지 않게 해서 늘어지지 않게 한다. 끊긴 뒤의 마디는 풀린다
  for (const [id, r] of sim.ropes.entries()) for (let i = 0; i < r.pts.length; i++) {
    if (r.cutAt <= i) break;
    const p = r.pts[i], max = r.seg * (i + 1), dx = p.x - r.pin.x, dy = p.y - r.pin.y, d = Math.hypot(dx, dy);
    if (d > max) { p.x = r.pin.x + dx * max / d; p.y = r.pin.y + dy * max / d; }
    // 안 끊긴 줄의 마디는 사탕 쪽 거리도 제한한다. 팽팽한 줄이 곧게 보인다
    const end = sim.candy, far = r.seg * (r.pts.length - 1 - i), ex = p.x - end.x, ey = p.y - end.y, e = Math.hypot(ex, ey);
    if (r.cutAt === undefined && p !== end && e > far) { p.x = end.x + ex * far / e; p.y = end.y + ey * far / e; }
  }
  for (const l of sim.links) {
    if (l.cut) continue;
    const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1e-6;
    if (d <= l.len) continue;                                 // 줄은 당기기만 하고 밀지 않는다
    const s = (d - l.len) / d / (l.a.w + l.b.w || 1);
    l.a.x += dx * s * l.a.w; l.a.y += dy * s * l.a.w; l.b.x -= dx * s * l.b.w; l.b.y -= dy * s * l.b.w;
  }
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
      l.cut = true; sim.cuts++; const r = sim.ropes[l.id]; r.cutAt = Math.min(r.cutAt ?? Infinity, r.pts.indexOf(l.b)); for (const o of sim.links) if (o.id === l.id) o.fade ??= sim.time; sim.events.push({ t: 'cut', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); return true;
    }
  }
  return false;
}
