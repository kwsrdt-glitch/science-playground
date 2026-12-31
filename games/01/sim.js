// 줄은 작은 마디를 이어 만든다(벌렛 방식). 화면과 검사(node)가 같이 쓴다.
export const STEP = 1 / 120;
const G = 1800, SEG = 16, ITER = 30, R = 27, LIFT = 800, KBAND = 170;
const point = (x, y, w) => ({ x, y, px: x, py: y, w });   // w: 무게의 역수(0이면 고정)

// 상자 안쪽만 놀이판이다. 벗어나면 실패
export const BOX = [108, 55, 1172, 735];
// 단계: candy [x,y], ropes [{pin, len?}], balloon(처음부터 달림), bubbles [[x,y]], bands [{a, b, held?}],
//       spikes [[x,y,너비,아래로 향함?]], walls [[x,y,너비,높이]], stars, monster
//       rings [[x,y,반지름]] 안에 들어오면 줄이 저절로 걸림, winds [{x,y,dir,v,len,h}] 누르면 dir 쪽으로 사탕을 민다
export function createSim(level) {
  const candy = point(...level.candy, .1);
  const sim = { level, candy, pts: [candy], links: [], ropes: [], state: 'play', time: 0, events: [], cuts: 0, got: 0,
    stars: (level.stars || []).map(([x, y]) => ({ x, y, got: false })), balloon: !!level.balloon,
    bubbles: (level.bubbles || []).map(([x, y]) => ({ x, y, used: false })),
    bands: (level.bands || []).map(b => ({ ...b, on: !!b.held, hit: -1 })) };
  for (const [id, r] of level.ropes.entries()) {
    const [x, y] = r.pin, [cx, cy] = level.candy, len = Math.max(r.len || 0, Math.hypot(cx - x, cy - y)), n = Math.max(2, Math.round(len / SEG));
    let last = point(x, y, 0); sim.pts.push(last);
    const rope = { pin: last, seg: len / n, pts: [] }; sim.ropes.push(rope);
    for (let i = 1; i <= n; i++) {
      const p = i === n ? candy : point(x + (cx - x) * i / n, y + (cy - y) * i / n, 3);
      if (i < n) sim.pts.push(p);
      rope.pts.push(p);
      sim.links.push({ a: last, b: p, len: len / n, id }); last = p;
    }
  }
  sim.rings = (level.rings || []).map(([x, y, r]) => ({ x, y, r, used: false, id: -1 }));
  sim.winds = (level.winds || []).map(w => ({ ...w, at: -9 }));
  for (let i = 0; i < 240; i++) solve(sim, true);    // 늘어진 줄은 처음부터 처져 있게
  for (const p of sim.pts) { p.px = p.x; p.py = p.y; }
  return sim;
}

function solve(sim, settle) {
  const c = sim.candy;
  for (const p of sim.pts) {
    if (!p.w || (p === c && (settle || sim.state === 'win'))) continue;
    const d = p === c && sim.balloon ? .985 : sim.ropes.some(r=>r.cutAt===undefined) ? sim.level.damp ?? .992 : .999, vx = (p.x - p.px) * d, vy = (p.y - p.py) * d;
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + (p === c && sim.balloon ? -LIFT : G) * STEP * STEP;
  }
  if (!settle) for (const b of sim.bands) if (b.on) {          // 당겨 둔 고무줄은 사탕을 밀어 올린다
    const depth = c.y - (b.a[1] + (b.b[1] - b.a[1]) * (c.x - b.a[0]) / (b.b[0] - b.a[0]));
    if (depth <= 0) { b.on = false; sim.events.push({ t: 'boing' }); continue; }
    const mx = (b.a[0] + b.b[0]) / 2, my = (b.a[1] + b.b[1]) / 2;
    c.x += (mx - c.x) * KBAND * STEP * STEP; c.y += (my - c.y) * KBAND * STEP * STEP - G * STEP * STEP;
  }
  for (let k = 0; k < (settle ? 4 : ITER); k++) {
    // 못에서 잰 거리가 줄 길이를 넘지 않게 해서 늘어지지 않게 한다. 끊긴 뒤의 마디는 풀린다
    for (const r of sim.ropes) for (let i = 0; i < r.pts.length; i++) {
      if (r.cutAt <= i) break;
      const p = r.pts[i];
      if (p === c && settle) continue;
      const max = r.seg * (i + 1), dx = p.x - r.pin.x, dy = p.y - r.pin.y, d = Math.hypot(dx, dy);
      if (d > max) { p.x = r.pin.x + dx * max / d; p.y = r.pin.y + dy * max / d; }
      const far = r.seg * (r.pts.length - 1 - i), ex = p.x - c.x, ey = p.y - c.y, e = Math.hypot(ex, ey);
      if (r.cutAt === undefined && p !== c && e > far) { p.x = c.x + ex * far / e; p.y = c.y + ey * far / e; }
    }
    for (const l of sim.links) {
      if (l.cut) continue;
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.hypot(dx, dy) || 1e-6;
      if (d <= l.len) continue;                                 // 줄은 당기기만 하고 밀지 않는다
      const wa = l.a.w, wb = settle && l.b === c ? 0 : l.b.w, s = (d - l.len) / d / (wa + wb || 1);
      l.a.x += dx * s * wa; l.a.y += dy * s * wa; l.b.x -= dx * s * wb; l.b.y -= dy * s * wb;
    }
  }
}

// 사탕의 속도를 (nx,ny) 방향으로 튕긴다. e 튕기는 정도, min 가장 느린 튕김
function bounce(c, nx, ny, e, min) {
  let vx = c.x - c.px, vy = c.y - c.py; const vn = vx * nx + vy * ny;
  if (vn >= 0) return false;
  const out = Math.max(-vn * e, min * STEP);
  vx += (out - vn) * nx; vy += (out - vn) * ny; c.px = c.x - vx; c.py = c.y - vy; return true;
}

export function step(sim) {
  sim.time += STEP;
  solve(sim, false);
  if (sim.state !== 'play') return;
  const c = sim.candy, L = sim.level;
  for (const [x, y, w, h] of L.walls || []) {
    const qx = Math.max(x, Math.min(x + w, c.x)), qy = Math.max(y, Math.min(y + h, c.y)), d = Math.hypot(c.x - qx, c.y - qy);
    if (d >= R || !d) continue;
    const nx = (c.x - qx) / d, ny = (c.y - qy) / d; bounce(c, nx, ny, .35, 0);
    c.x += nx * (R - d); c.y += ny * (R - d); c.px += nx * (R - d); c.py += ny * (R - d);
  }
  for (const b of sim.bands) {
    if (b.held) continue;
    const [ax, ay] = b.a, dx = b.b[0] - ax, dy = b.b[1] - ay, t = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.y - ay) * dy) / (dx * dx + dy * dy)));
    const qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(c.x - qx, c.y - qy);
    if (d < R && d && sim.time - b.hit > .15 && bounce(c, (c.x - qx) / d, (c.y - qy) / d, .95, 700)) { b.hit = sim.time; sim.events.push({ t: 'boing' }); }
  }
  for (const b of sim.bubbles) if (!b.used && Math.hypot(b.x - c.x, b.y - c.y) < 60) {
    b.used = true; sim.balloon = true; c.px = c.x - (c.x - c.px) * .5; c.py = c.y - (c.y - c.py) * .2; sim.events.push({ t: 'ride' });
  }
  for (const q of sim.rings) if (!q.used && Math.hypot(q.x - c.x, q.y - c.y) < q.r) { q.used = true; q.id = sim.ropes.length; attach(sim, q); sim.events.push({ t: 'ring', x: q.x, y: q.y }); }
  for (const w of sim.winds) if (sim.time - w.at < .2 && inWind(w, c)) c.px -= w.dir * w.v / 24 * STEP;
  for (const s of sim.stars) if (!s.got && Math.hypot(s.x - c.x, s.y - c.y) < 56) { s.got = true; sim.got++; sim.events.push({ t: 'star', x: s.x, y: s.y }); }
  const spiked = (L.spikes || []).some(([x, y, w, down]) => c.x > x - 10 && c.x < x + w + 10 && (down ? c.y - R < y + 30 && c.y > y - 10 : c.y + R > y - 30 && c.y < y + 10));
  if (L.monster && Math.hypot(L.monster[0] - c.x, L.monster[1] - c.y) < 66) { sim.state = 'win'; sim.balloon = false; sim.events.push({ t: 'eat' }); }
  else if (spiked || c.x < BOX[0] || c.y < BOX[1] || c.x > BOX[2] || c.y > BOX[3]) { sim.state = 'fail'; sim.events.push({ t: 'miss' }); }
}

export function cutRope(sim, id) {
  const r = sim.ropes[id];
  if (sim.state !== 'play' || !r || r.cutAt !== undefined) return false;
  const links = sim.links.filter(l => l.id === id), l = links[links.length >> 1];
  split(sim, l); return true;
}
function split(sim, l) {
  l.cut = true; sim.cuts++; const r = sim.ropes[l.id]; r.cutAt = Math.min(r.cutAt ?? Infinity, r.pts.indexOf(l.b));
  for (const p of r.pts) if (p !== sim.candy && r.pts.indexOf(p) >= r.cutAt) p.w = 40;    // 사탕에 남은 가닥은 거의 무게가 없다
  for (const o of sim.links) if (o.id === l.id) o.fade ??= sim.time;
  sim.events.push({ t: 'cut', x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 });
}

// 풍선을 톡 누르면 터진다. x, y를 안 주면 무조건 터뜨린다
export function pop(sim, x, y) {
  const c = sim.candy;
  if (sim.state !== 'play' || !sim.balloon || (x !== undefined && Math.hypot(x - c.x, y - (c.y - 40)) > 90)) return false;
  sim.balloon = false; sim.events.push({ t: 'pop', x: c.x, y: c.y - 60 }); return true;
}

// 손가락이 (x1,y1)→(x2,y2)로 지나가며 걸친 마디를 끊는다
export function cut(sim, x1, y1, x2, y2) {
  if (sim.state !== 'play') return false;
  const side = (ax, ay, bx, by, px, py) => Math.sign((bx - ax) * (py - ay) - (by - ay) * (px - ax));
  for (const l of sim.links) {
    if (l.cut || sim.ropes[l.id].cutAt !== undefined) continue;
    const { a, b } = l;
    if (side(x1, y1, x2, y2, a.x, a.y) !== side(x1, y1, x2, y2, b.x, b.y) && side(a.x, a.y, b.x, b.y, x1, y1) !== side(a.x, a.y, b.x, b.y, x2, y2)) { split(sim, l); return true; }
  }
  return false;
}

export const inWind = (w, c) => (c.x - w.x) * w.dir > 0 && (c.x - w.x) * w.dir < w.len && Math.abs(c.y - w.y) < w.h;
export function blow(sim, i) { const w = sim.winds[i]; if (sim.state !== 'play' || sim.time - w.at < .4) return false; w.at = sim.time; sim.moves = (sim.moves || 0) + 1; sim.events.push({ t: 'blow', w }); return true; }
function attach(sim, q) {
  const c = sim.candy, n = Math.round(q.r / SEG), id = q.id; let last = point(q.x, q.y, 0); sim.pts.push(last);
  const rope = { pin: last, seg: q.r / n, pts: [] }; sim.ropes.push(rope);
  for (let i = 1; i <= n; i++) { const p = i === n ? c : point(q.x + (c.x - q.x) * i / n, q.y + (c.y - q.y) * i / n, 3); if (i < n) sim.pts.push(p); rope.pts.push(p); sim.links.push({ a: last, b: p, len: q.r / n, id }); last = p; }
}
