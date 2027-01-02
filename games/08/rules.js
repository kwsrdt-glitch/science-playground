// 전하 새총 계산. 놓인 것은 모두 1280×640 칸 안에 있고, 마당은 화면 모양에 맞춰 양옆으로 ex, 위아래로 ey 만큼 더 넓다. 둘레 돌담 안쪽 면에서 튕긴다. 운은 쓰지 않아 같은 발사에는 늘 같은 결과가 나온다.
// 판(st): { q: [{ x, y, s: 1|-1, fix?, big? }], lamps: [[x, y, 켜짐, 색]](색 1 은 +, −1 은 − 가 닿아야 켜지고 0 은 아무거나), walls: [[x1, y1, x2, y2]] 두께가 2×WR 인 곧은 돌담(끝은 둥글다), cats: [[x, y]], ex, ey,
//   rings: [[x, y]] 지나가면 +·− 가 바뀌는 고리, order: 1 번호 차례로만 켜짐, ph: 오가는 전하의 지금 때(초) }
// 전하의 rail: [dx, dy, 주기] 는 (x, y) 를 가운데로 그만큼씩 오간다. 밀리지 않는다(fix 와 함께 쓴다)
export const W = 1280, H = 640, R = 34, BIG = 60, LR = 42, CR = 44, WR = 20, SL = [290, 320], DT = 1 / 90, NEAR = 420;
const T = 5, C = 2e7, DRAG = .6, RUB = 75, V0 = 300, V1 = 1080, BLAST = 250, BV = 520, BLIT = 96;
export const RING = 62; const INTO = 46; // 고리 반지름, 전하 가운데가 이만큼 안으로 들어오면 바뀐다
export const where = (o, ph = 0) => { const u = 6.283185307 * ph / (o.rail?.[2] || 1); return o.rail ? [o.x + o.rail[0] * Math.sin(u), o.y + o.rail[1] * Math.sin(u)] : [o.x, o.y]; };
export const unit = o => ({ ...o, vx: 0, vy: 0, m: o.big ? 2.4 : 1, c: o.big ? 2 : 1, r: o.big ? BIG : R });
// shoot(판, 각도, 세기 0~1, 부호, 기록) → { st: 쏜 뒤의 판, lit, by: 밀린 전하가 켠 수, boom, cat, n: 걸음 수 }
// 기록(rec): { f: [걸음마다 전하 [번호, x, y, 부호, 빠르기]], ev: [[걸음, 종류, x, y, 번호]] }. only 를 주면 그 걸음까지만 센다(겨눌 때 앞길)
export function shoot(st, ang, pow, s, rec, only) {
  const v = V0 + (V1 - V0) * pow, q = st.q.map((o, i) => ({ ...unit(o), id: o.id ?? i })), L = st.lamps.map(l => [...l]), keep = Math.exp(-DRAG * DT);
  q.push({ ...unit({ x: SL[0], y: SL[1], s }), vx: v * Math.cos(ang), vy: v * Math.sin(ang), me: 1, aw: 1, id: 1 + Math.max(-1, ...q.map(o => o.id)) });
  const x0 = -(st.ex || 0), x1 = W - x0, y0 = -(st.ey || 0), y1 = H - y0; let lit = 0, by = 0, boom = 0, cat = 0, i = 0, still = 0; const ev = (k, x, y, n) => rec?.ev.push([i, k, x, y, n]), last = only || T / DT;
  const rings = st.rings || [], rails = q.filter(o => o.rail), ph = st.ph || 0; for (const a of rails) a.base = { x: a.x, y: a.y, rail: a.rail }; const ride = () => { for (const a of rails) { const [x, y] = where(a.base, ph + i * DT); if (i) { a.vx = (x - a.x) / DT; a.vy = (y - a.y) / DT; } a.x = x; a.y = y; } }; for (const a of q) a.rg = rings.map(c => Math.hypot(a.x - c[0], a.y - c[1]) < INTO);
  const on = (k, o) => { L[k][2] = 1; lit++; if (!o?.me) by++; ev('lamp', L[k][0], L[k][1], k); };
  for (; i < last; i++) {
    let move = 0; ride(); for (const a of q) a.ax = a.ay = 0;
    for (let n = 0; n < q.length; n++) for (let j = n + 1; j < q.length; j++) { const a = q[n], b = q[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy); if (d > NEAR || !(a.aw || b.aw)) continue; // 움직인 전하 둘레만 힘을 받는다
      const f = a.s * b.s * a.c * b.c * C * (1 - d / NEAR) / (Math.max(d * d, 2500) * Math.max(d, 1)); a.ax -= f * dx / a.m; a.ay -= f * dy / a.m; b.ax += f * dx / b.m; b.ay += f * dy / b.m; }
    for (const a of q) { if (a.fix) continue; a.vx = (a.vx + a.ax * DT) * keep; a.vy = (a.vy + a.ay * DT) * keep; let sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy); if (sp > 0) { const k = Math.max(0, sp - RUB * DT) / sp; a.vx *= k; a.vy *= k; sp *= k; }
      if (sp > 25) a.aw = 1; if (sp < 22 && Math.hypot(a.ax, a.ay) < 130) a.vx = a.vy = 0; else move = 1; a.x += a.vx * DT; a.y += a.vy * DT;
      let hit = 0; if (a.x < x0 + a.r) { a.x = x0 + a.r; hit = Math.abs(a.vx); a.vx = hit * .75; } if (a.x > x1 - a.r) { a.x = x1 - a.r; hit = Math.abs(a.vx); a.vx = -hit * .75; } if (a.y < y0 + a.r) { a.y = y0 + a.r; hit = Math.abs(a.vy); a.vy = hit * .75; } if (a.y > y1 - a.r) { a.y = y1 - a.r; hit = Math.abs(a.vy); a.vy = -hit * .75; } if (hit > 90) ev('wall', a.x, a.y);
      for (const w of st.walls) { const lx = w[2] - w[0], ly = w[3] - w[1], u = Math.max(0, Math.min(1, ((a.x - w[0]) * lx + (a.y - w[1]) * ly) / (lx * lx + ly * ly || 1))), px = w[0] + lx * u, py = w[1] + ly * u, dx = a.x - px, dy = a.y - py, d = Math.hypot(dx, dy), e = a.r + WR; if (d < e && d > 0) { const nx = dx / d, ny = dy / d, vn = a.vx * nx + a.vy * ny; a.x = px + nx * e; a.y = py + ny * e; if (vn < 0) { a.vx -= 1.75 * vn * nx; a.vy -= 1.75 * vn * ny; if (vn < -90) ev('wall', a.x, a.y); } } }
      for (const [k, c] of st.cats.entries()) if (!cat && Math.hypot(a.x - c[0], a.y - c[1]) < CR + a.r) { cat = 1; ev('cat', c[0], c[1], k); }
      for (let k = 0; k < L.length; k++) if (!L[k][2] && (!st.order || !k || L[k - 1][2]) && (!L[k][3] || L[k][3] === a.s) && Math.hypot(a.x - L[k][0], a.y - L[k][1]) < LR + a.r) on(k, a); if (rec) for (let k = 0; k < L.length; k++) if (!L[k][2] && L[k][3] && L[k][3] !== a.s && a.no !== k && Math.hypot(a.x - L[k][0], a.y - L[k][1]) < LR + a.r) { a.no = k; ev('no', L[k][0], L[k][1], k); } else if (st.order && !L[k][2] && k && !L[k - 1][2] && a.no !== k && Math.hypot(a.x - L[k][0], a.y - L[k][1]) < LR + a.r) { a.no = k; ev('wait', L[k][0], L[k][1], k); } // 색이 다르거나 아직 차례가 아닌 전구에 닿음(알려 주기만 한다)
      for (let k = 0; k < rings.length; k++) { const d = Math.hypot(a.x - rings[k][0], a.y - rings[k][1]); if (d < INTO && !a.rg[k]) { a.rg[k] = true; a.s = -a.s; ev('ring', rings[k][0], rings[k][1], k); } else if (d > RING + 8) a.rg[k] = false; } }
    for (let n = 0; n < q.length; n++) for (let j = n + 1; j < q.length; j++) { const a = q[n], b = q[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= a.r + b.r || a.dead || b.dead) continue;
      if (a.s !== b.s && !a.fix && !b.fix) { boom++; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; a.dead = b.dead = 1; ev('boom', x, y);
        for (const o of q) if (!o.dead && !o.fix) { const ex = o.x - x, ey = o.y - y, e = Math.hypot(ex, ey) || 1; if (e < BLAST) { const k = BV * (1 - e / BLAST * .5) / o.m; o.vx += k * ex / e; o.vy += k * ey / e; o.aw = 1; } }
        for (let k = 0; k < L.length; k++) if (!L[k][2] && !L[k][3] && (!st.order || !k || L[k - 1][2]) && Math.hypot(L[k][0] - x, L[k][1] - y) < BLIT) on(k); continue; }
      const nx = dx / (d || 1), ny = dy / (d || 1), ov = a.r + b.r - d, rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, ma = a.fix ? 0 : 1 / a.m, mb = b.fix ? 0 : 1 / b.m, sum = ma + mb; if (!sum) continue;
      a.x -= nx * ov * ma / sum; a.y -= ny * ov * ma / sum; b.x += nx * ov * mb / sum; b.y += ny * ov * mb / sum; if (rv < 0) { const J = -1.85 * rv / sum; a.vx -= J * nx * ma; a.vy -= J * ny * ma; b.vx += J * nx * mb; b.vy += J * ny * mb; a.aw = b.aw = 1; if (rv < -60) ev('hit', (a.x + b.x) / 2, (a.y + b.y) / 2); } }
    for (let n = q.length - 1; n >= 0; n--) if (q[n].dead) q.splice(n, 1);
    rec?.f.push(q.map(o => [o.id, o.x, o.y, o.s, o.rail ? 0 : Math.hypot(o.vx, o.vy), o.me || 0, o.big || 0, o.fix || 0]));
    if (!only && (cat || L.every(l => l[2]) || (still = move ? 0 : still + 1) > 6)) break;
  }
  return { st: { ...st, ...(rails.length ? { ph: ph + i * DT } : {}), lamps: L, q: q.map(o => o.rail ? { ...o, ...o.base } : o).map(({ x, y, s, fix, big, id, rail }) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, s, ...(fix ? { fix } : {}), ...(big ? { big } : {}), ...(rail ? { rail } : {}), id })) }, lit, by, boom, cat, n: i, left: L.filter(l => !l[2]).length };
}
// 학번 끝자리가 홀수면 위아래와 +·− 가 뒤집힌 판을 받는다
export const flip = l => ({ ...l, flip: 1, q: l.q.map(o => ({ ...o, y: H - o.y, s: -o.s, ...(o.rail ? { rail: [o.rail[0], -o.rail[1], o.rail[2]] } : {}) })), lamps: l.lamps.map(([x, y, c]) => [x, H - y, -(c || 0) || 0]), walls: l.walls.map(([x, y, a, b]) => [x, H - y, a, H - b]), cats: l.cats.map(([x, y]) => [x, H - y]), sol: l.sol.map(([a, p, s, ...t]) => [-a, p, -s, ...t]),
  ...(l.rings ? { rings: l.rings.map(([x, y]) => [x, H - y]) } : {}), ...(l.ammo ? { ammo: [l.ammo[1], l.ammo[0]] } : {}), ...(l.place ? { place: l.place.map(z => ({ ...z, y0: H - z.y1, y1: H - z.y0, to: [z.to[0], H - z.to[1]] })) } : {}) });
// place: [{ i: 옮길 수 있는 전하, x0, y0, x1, y1: 옮길 수 있는 칸, to: 본보기 자리 }], ammo: [+ 개수, − 개수]. 본보기 sol 의 네 번째 값은 놓는 때(ph)
export const fresh = l => ({ q: l.q.map((o, id) => ({ ...o, id })), lamps: l.lamps.map(([x, y, c]) => [x, y, 0, c || 0]), walls: l.walls, cats: l.cats, ...(l.rings ? { rings: l.rings } : {}), ...(l.order ? { order: 1 } : {}), ...(l.q.some(o => o.rail) ? { ph: 0 } : {}) });
// 화면 모양마다 마당이 넓어지는 만큼: 태블릿 전체화면, 태블릿 앱 안, 휴대전화 둘
export const SHAPES = [[0, 64], [0, 105], [75, 0], [200, 0]];
