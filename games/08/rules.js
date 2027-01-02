// 전하 새총 계산. 마당은 1600×900 칸이고 전하가 움직이는 곳은 위아래 집 사이(TOP~BOT)다. 운은 쓰지 않아 같은 발사에는 늘 같은 결과가 나온다.
// 판(st): { q: [{ x, y, s: 1|-1, fix?, big? }], lamps: [[x, y, 켜짐]], walls: [[x, y, 반지름]], cats: [[x, y]] }
export const W = 1600, H = 900, TOP = 137, BOT = 777, R = 34, BIG = 46, LR = 42, CR = 44, SL = [190, 457], DT = 1 / 90, NEAR = 420;
const T = 6.5, C = 1.5e7, DRAG = .5, RUB = 34, V0 = 260, V1 = 980, BLAST = 240, BV = 430, BLIT = 96;
export const unit = o => ({ ...o, vx: 0, vy: 0, m: o.big ? 2.4 : 1, c: o.big ? 2 : 1, r: o.big ? BIG : R });
// shoot(판, 각도, 세기 0~1, 부호, 기록) → { st: 쏜 뒤의 판, lit, by: 밀린 전하가 켠 수, boom, cat, n: 걸음 수 }
// 기록(rec): { f: [걸음마다 전하 [번호, x, y, 부호, 빠르기]], ev: [[걸음, 종류, x, y, 번호]] }. only 를 주면 그 걸음까지만 센다(겨눌 때 앞길)
export function shoot(st, ang, pow, s, rec, only) {
  const v = V0 + (V1 - V0) * pow, q = st.q.map((o, i) => ({ ...unit(o), id: o.id ?? i })), L = st.lamps.map(l => [...l]), keep = Math.exp(-DRAG * DT);
  q.push({ ...unit({ x: SL[0], y: SL[1], s }), vx: v * Math.cos(ang), vy: v * Math.sin(ang), me: 1, aw: 1, id: 1 + Math.max(-1, ...q.map(o => o.id)) });
  let lit = 0, by = 0, boom = 0, cat = 0, i = 0, still = 0; const ev = (k, x, y, n) => rec?.ev.push([i, k, x, y, n]), last = only || T / DT;
  const on = (k, o) => { L[k][2] = 1; lit++; if (!o?.me) by++; ev('lamp', L[k][0], L[k][1], k); };
  for (; i < last; i++) {
    let move = 0; for (const a of q) a.ax = a.ay = 0;
    for (let n = 0; n < q.length; n++) for (let j = n + 1; j < q.length; j++) { const a = q[n], b = q[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy); if (d > NEAR || !(a.aw || b.aw)) continue; // 움직인 전하 둘레만 힘을 받는다
      const f = a.s * b.s * a.c * b.c * C * (1 - d / NEAR) / (Math.max(d * d, 2500) * Math.max(d, 1)); a.ax -= f * dx / a.m; a.ay -= f * dy / a.m; b.ax += f * dx / b.m; b.ay += f * dy / b.m; }
    for (const a of q) { if (a.fix) continue; a.vx = (a.vx + a.ax * DT) * keep; a.vy = (a.vy + a.ay * DT) * keep; let sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy); if (sp > 0) { const k = Math.max(0, sp - RUB * DT) / sp; a.vx *= k; a.vy *= k; sp *= k; }
      if (sp > 25) a.aw = 1; if (sp < 16 && Math.hypot(a.ax, a.ay) < 70) a.vx = a.vy = 0; else move = 1; a.x += a.vx * DT; a.y += a.vy * DT;
      let hit = 0; if (a.x < a.r) { a.x = a.r; hit = Math.abs(a.vx); a.vx = hit * .75; } if (a.x > W - a.r) { a.x = W - a.r; hit = Math.abs(a.vx); a.vx = -hit * .75; } if (a.y < TOP + a.r) { a.y = TOP + a.r; hit = Math.abs(a.vy); a.vy = hit * .75; } if (a.y > BOT - a.r) { a.y = BOT - a.r; hit = Math.abs(a.vy); a.vy = -hit * .75; } if (hit > 90) ev('wall', a.x, a.y);
      for (const w of st.walls) { const dx = a.x - w[0], dy = a.y - w[1], d = Math.hypot(dx, dy), e = a.r + w[2]; if (d < e && d > 0) { const nx = dx / d, ny = dy / d, vn = a.vx * nx + a.vy * ny; a.x = w[0] + nx * e; a.y = w[1] + ny * e; if (vn < 0) { a.vx -= 1.75 * vn * nx; a.vy -= 1.75 * vn * ny; if (vn < -90) ev('wall', a.x, a.y); } } }
      for (const [k, c] of st.cats.entries()) if (!cat && Math.hypot(a.x - c[0], a.y - c[1]) < CR + a.r) { cat = 1; ev('cat', c[0], c[1], k); }
      for (let k = 0; k < L.length; k++) if (!L[k][2] && Math.hypot(a.x - L[k][0], a.y - L[k][1]) < LR + a.r) on(k, a); }
    for (let n = 0; n < q.length; n++) for (let j = n + 1; j < q.length; j++) { const a = q[n], b = q[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= a.r + b.r || a.dead || b.dead) continue;
      if (a.s !== b.s && !a.fix && !b.fix) { boom++; const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; a.dead = b.dead = 1; ev('boom', x, y);
        for (const o of q) if (!o.dead && !o.fix) { const ex = o.x - x, ey = o.y - y, e = Math.hypot(ex, ey) || 1; if (e < BLAST) { const k = BV * (1 - e / BLAST * .5) / o.m; o.vx += k * ex / e; o.vy += k * ey / e; o.aw = 1; } }
        for (let k = 0; k < L.length; k++) if (!L[k][2] && Math.hypot(L[k][0] - x, L[k][1] - y) < BLIT) on(k); continue; }
      const nx = dx / (d || 1), ny = dy / (d || 1), ov = a.r + b.r - d, rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, ma = a.fix ? 0 : 1 / a.m, mb = b.fix ? 0 : 1 / b.m, sum = ma + mb; if (!sum) continue;
      a.x -= nx * ov * ma / sum; a.y -= ny * ov * ma / sum; b.x += nx * ov * mb / sum; b.y += ny * ov * mb / sum; if (rv < 0) { const J = -1.85 * rv / sum; a.vx -= J * nx * ma; a.vy -= J * ny * ma; b.vx += J * nx * mb; b.vy += J * ny * mb; a.aw = b.aw = 1; if (rv < -60) ev('hit', (a.x + b.x) / 2, (a.y + b.y) / 2); } }
    for (let n = q.length - 1; n >= 0; n--) if (q[n].dead) q.splice(n, 1);
    rec?.f.push(q.map(o => [o.id, o.x, o.y, o.s, Math.hypot(o.vx, o.vy), o.me || 0, o.big || 0, o.fix || 0]));
    if (!only && (cat || L.every(l => l[2]) || (still = move ? 0 : still + 1) > 6)) break;
  }
  return { st: { ...st, lamps: L, q: q.map(({ x, y, s, fix, big, id }) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, s, ...(fix ? { fix } : {}), ...(big ? { big } : {}), id })) }, lit, by, boom, cat, n: i, left: L.filter(l => !l[2]).length };
}
// 학번 끝자리가 홀수면 위아래와 +·− 가 뒤집힌 판을 받는다
export const flip = l => ({ ...l, flip: 1, q: l.q.map(o => ({ ...o, y: TOP + BOT - o.y, s: -o.s })), lamps: l.lamps.map(([x, y]) => [x, TOP + BOT - y]), walls: l.walls.map(([x, y, r]) => [x, TOP + BOT - y, r]), cats: l.cats.map(([x, y]) => [x, TOP + BOT - y]), sol: l.sol.map(([a, p, s]) => [-a, p, -s]) });
export const fresh = l => ({ q: l.q.map((o, id) => ({ ...o, id })), lamps: l.lamps.map(([x, y]) => [x, y, 0]), walls: l.walls, cats: l.cats });
