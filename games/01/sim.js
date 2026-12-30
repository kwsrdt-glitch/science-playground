// 1차시 물리 계산. 화면(DOM)을 쓰지 않으므로 tools/check-stages.mjs 에서도 그대로 돌린다.
export const W = 1600, H = 900, GY = 790, S = 66, BEAM = 22;
export const PIVOT = { x: 182, y: 707 }, MUZZLE = 112;
const VMAX = 20, G0 = 1000 / 3600; // 지구 중력: 한 스텝(1/60초)당 약 0.278px
export const GRAVITY = { earth: 1, moon: 1 / 6, jupiter: 2.5 };
export const SHOTS = {
  n: { name: '보통 포탄', r: 17, mass: 10.9, v: 1 },
  h: { name: '무거운 포탄', r: 20, mass: 32, v: .8 },
  s: { name: '갈라지는 포탄', r: 17, mass: 10.9, v: 1 },
  x: { name: '폭발 포탄', r: 19, mass: 10.9, v: 1 }, // 닿으면 터진다. 날아갈 때 누르면 그 자리에서 터진다
};
// 성 조각. w·h 는 화면 크기(px), W 나무상자 · I 얼음 · B 폭탄 · H 무거운 돌
export const KIND = {
  A: { w: S, h: S, density: .0012, friction: .8 },        // 돌벽
  N: { w: S, h: S, density: .0011, friction: .8 },        // 창문 벽
  D: { w: S, h: S, density: .0012, friction: .8 },        // 성문
  H: { w: S, h: S, density: .003, friction: .9 },         // 무거운 돌
  W: { w: S, h: S, density: .001, friction: .8 },
  I: { w: S, h: S, density: .0008, friction: .25 },
  B: { w: S, h: S, density: .001, friction: .8 },
  G: { w: 40, h: 240, density: .0012, friction: .8 },     // 얇은 얼음벽: 어떤 포탄이든 닿으면 깨진다
  P: { w: 62, h: 132, density: .0012, friction: .8 },     // 기둥
  M: { w: 132, h: 62, density: .001, friction: .8 },      // 톱니 성벽 (두 칸)
  R: { w: 132, h: 120, density: .0006, friction: .8, roof: true }, // 빨간 지붕 (두 칸)
  U: { w: 132, h: 120, density: .0006, friction: .8, roof: true }, // 파란 지붕 (두 칸)
  '=': { w: S, h: BEAM, density: .001, friction: .8 },    // 나무 들보
  Z: { w: 54, h: 52, density: .0012, friction: .6, monster: true }, // 몬스터
};

// 발사 순간의 위치와 속도
export function launch(angle, power, type = 'n') {
  const r = angle * Math.PI / 180, v = VMAX * power / 100 * SHOTS[type].v;
  return { x: PIVOT.x + MUZZLE * Math.cos(r), y: Math.min(PIVOT.y - MUZZLE * Math.sin(r), GY - 22), vx: v * Math.cos(r), vy: -v * Math.sin(r) };
}
export const windAccel = (wind, type = 'n') => (wind || 0) * .02 * (type === 'h' ? 1 / 3 : 1);
export function createSim(Matter, stage) {
  const { Engine, Bodies, Body, Composite, Events } = Matter;
  const world = stage.world || 'earth';
  const engine = Engine.create({ positionIterations: 10, velocityIterations: 6 });
  engine.gravity.y = GRAVITY[world];
  const sim = { engine, blocks: [], statics: [], balls: [], events: [], time: 0, hits: 0, boomed: 0,
    monsters: [], wind: stage.wind || 0, props: [], ropes: [], balloons: [], seesaws: [], pads: [], mills: [], portals: [], shelves: [], decks: [], used: new Set() };
  const bombs = [];
  const add = b => (Composite.add(engine.world, b), b);
  add(Bodies.rectangle(W / 2, GY + 100, 6000, 200, { isStatic: true, friction: 1, label: 'ground' }));

  function rock(x, y, ice) {
    const b = add(Bodies.rectangle(x, y, S, S, { isStatic: true, friction: ice ? .004 : .9, label: 'rock' }));
    sim.statics.push({ b, w: S, h: S, ice });
  }
  for (const [x, n] of stage.walls || []) for (let i = 0; i < n; i++) rock(x, GY - S / 2 - i * S);
  // 지붕: x부터 가로로 n칸, 바닥에서 level칸 높이 (동굴 입구 모양)
  for (const [x, n, level] of stage.roofs || []) for (let i = 0; i < n; i++) rock(x + i * S, GY - S / 2 - level * S);

  // 조각을 위에서 떨어뜨리듯 아래에 있는 것 위에 얹는다. 높이가 서로 달라도 빈틈이 생기지 않는다.
  let placed = [], shelfY = null, shelfD = null, glue = null, guard = false; // [왼쪽, 오른쪽, 윗면], 지금 쌓는 성이 놓인 받침의 윗면
  function block(kind, left, w, floor) {
    const o = KIND[kind], h = o.h, x = left + w / 2;
    const bottom = Math.min(floor, ...placed.filter(p => p[0] < left + w - 2 && p[1] > left + 2).map(p => p[2]));
    const opt = { density: o.density, friction: o.friction, label: 'block' };
    let b, oy = 0;
    if (o.roof) { // 삼각형 지붕. 무게중심은 밑변에서 높이의 1/3
      b = Bodies.fromVertices(x, bottom - h / 3, [[{ x: -w / 2, y: h / 3 }, { x: w / 2, y: h / 3 }, { x: 0, y: -h * 2 / 3 }]], opt); oy = -h / 6;
    } else if (o.monster) { w = o.w; left = x - w / 2; b = Bodies.rectangle(x, bottom - h / 2, w, h, { ...opt, chamfer: { radius: 16 }, restitution: .25 }); }
    else b = Bodies.rectangle(x, bottom - h / 2, w - .5, h, opt);
    add(b);
    const it = { b, kind, w, h, oy, home: { x: b.position.x, y: b.position.y }, floor: shelfY, deck: shelfD, gone: false };
    b.item = it; sim.blocks.push(it); placed.push([left, left + w, bottom - h]);
    it.guard = guard;
    if (o.monster) { it.mon = true; it.out = false; sim.monsters.push(it); }
    else if (glue && kind !== 'W') { it.glue = glue; it.box = [left, bottom - h, left + w, bottom]; Body.setStatic(b, true); } // 나무상자는 굳은 성 위에 그냥 얹혀 있다
  }
  function castle(c, floor = GY) {
    placed = []; const cols = Math.max(...c.map.map(r => r.length));
    if (c.base) { for (let i = 0; i < cols; i++) for (let j = 0; j < c.base; j++) rock(c.x + S * (i + .5), GY - S / 2 - j * S, c.ice && j === c.base - 1); floor -= c.base * S; }
    for (const row of [...c.map].reverse()) {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i], left = c.x + S * i;
        if (ch === '[') { const j = row.indexOf(']', i), n = j - i + 1; block('=', left, S * n, floor); i = j; }
        else if (KIND[ch]) block(ch, left, KIND[ch].w > S ? KIND[ch].w : S, floor);
      }
    }
  }
  for (const c of stage.castles || []) castle(c);
  guard = true; for (const c of stage.guards || []) castle(c); guard = false; // 길을 막는 것. 떨어뜨린 비율에는 넣지 않는다
  // 선반: 윗면이 y인 받침 위에 성을 올린다. 여기서 떨어진 블록만 센다.
  // pad [왼쪽, 오른쪽] 성 옆 빈자리, lip 앞턱 높이(칸), back 뒤턱 높이, ice 얼음 선반, hang 줄에 매달린 높이(천장 y)
  // move [거리, 걸리는 스텝] 좌우로 오감, pivot 가운데만 받쳐 건드리면 기우뚱, fuse 폭발에 부서지는 나무 기둥
  for (const q of stage.shelves || []) {
    const cols = Math.max(...q.map.map(r => r.length)), [pl, pr] = q.pad || [14, 14], x0 = q.x - pl - (q.lip ? S : 0), x1 = q.x + cols * S + pr + (q.back ? S : 0), w = x1 - x0, x = (x0 + x1) / 2, h = q.ice ? S : 26;
    const b = add(Bodies.rectangle(x, q.y + h / 2, w, h, { density: .002, friction: q.ice ? .004 : .8, label: 'shelf' })), d = { b, w, h, x, y: q.y, ice: !!q.ice, posts: [], left: 0, move: q.move, pivot: q.pivot, fuse: q.fuse, legs: [] };
    Body.setStatic(b, true); // 만든 뒤에 고정해야 줄이 끊겼을 때 무게가 되살아난다
    for (let j = 0; j < (q.lip || 0); j++) rock(x0 + S / 2, q.y - S / 2 - j * S);
    for (let j = 0; j < (q.back || 0); j++) rock(x1 - S / 2, q.y - S / 2 - j * S);
    if (q.hang != null) { d.left = 2; for (const s of [-1, 1]) sim.ropes.push({ d, off: s * (w / 2 - 12), x: x + s * (w / 2 - 12), y: q.hang, cut: false }); }
    else if (q.move) d.posts.push({ x: x0 + 40, top: q.y + h + 24 }, { x: x1 + q.move[0] - 40, top: q.y + h + 24 }); // 레일 기둥은 그림만
    else for (const px of w < 300 || q.pivot ? [x] : [x0 + 48, x1 - 48]) { const top = q.y + h + (q.pivot ? 46 : 0); d.legs.push(add(Bodies.rectangle(px, (top + GY) / 2, 56, GY - top, { isStatic: true, friction: .8, label: 'post' }))); d.posts.push({ x: px, top }); }
    shelfY = q.y; shelfD = d; glue = q.glue || null; castle(q, q.y); shelfY = shelfD = glue = null; b.deck = d; sim.shelves.push(d);
  }

  // ── 장치 ──
  // 던져지거나 매달린 것: ball 쇠구슬, B 폭탄
  function prop(kind, x, y, r = 36) {
    const b = add(kind === 'B' ? Bodies.rectangle(x, y, 58, 58, { frictionAir: .004, friction: .6, label: 'prop' }) : Bodies.circle(x, y, r, { frictionAir: .006, friction: .4, restitution: .1, label: 'prop' }));
    Body.setMass(b, kind === 'B' ? 6 : 60);
    const o = { b, kind, r: kind === 'B' ? 29 : r, gone: false }; b.prop = o; sim.props.push(o); return o;
  }
  // 밧줄: 포탄이 스치면 끊어진다. [x, y]에 매달고 길이 len
  for (const r of stage.ropes || []) {
    const o = prop(r.kind || 'ball', r.x, r.y + r.len + (r.kind === 'B' ? 29 : r.r || 36), r.r);
    const c = Matter.Constraint.create({ pointA: { x: r.x, y: r.y }, bodyB: o.b, pointB: { x: 0, y: -o.r }, length: r.len, stiffness: .9, damping: .05 });
    Composite.add(engine.world, c); sim.ropes.push({ c, o, x: r.x, y: r.y, cut: false });
  }
  // 기우뚱 선반: 건드리는 순간부터 가운데 점을 중심으로 돈다
  function tip(d) { if (!d.b.isStatic) return; Body.setStatic(d.b, false); Composite.add(engine.world, Matter.Constraint.create({ pointA: { x: d.x, y: d.y + d.h / 2 }, bodyB: d.b, pointB: { x: 0, y: 0 }, length: 0, stiffness: 1 })); sim.used.add('기우뚱'); }
  // 폭발에 부서지는 기둥: 받침을 잃은 선반이 떨어진다
  function blast(x, y) {
    for (const d of sim.shelves) if (d.fuse && d.posts.length && d.posts.some(p => Math.hypot(p.x - x, Math.max(p.top, Math.min(GY, y)) - y) < 150)) {
      for (const p of d.posts) for (let yy = p.top + 30; yy < GY; yy += 60) sim.events.push({ t: 'break', kind: 'W', x: p.x, y: yy });
      for (const l of d.legs) Composite.remove(engine.world, l); d.posts = []; d.legs = []; Body.setStatic(d.b, false); sim.used.add('기둥');
    }
  }
  // 진자: 천장 [x, y]에 길이 len 으로 매단 쇠구슬을 각도 a 만큼 당겨 줄로 묶어 둔 것. 묶은 줄을 끊으면 내려와 부딪힌다
  for (const q of stage.swings || []) {
    const t = q.a * Math.PI / 180, r = q.r || 46, bx = q.x - Math.sin(t) * (q.len + r), by = q.y + Math.cos(t) * (q.len + r), o = prop('ball', bx, by, r);
    Body.setAngle(o.b, t); Body.setMass(o.b, q.mass || 60); Body.setStatic(o.b, true); rock(q.tie[0], q.tie[1]);
    const c = Matter.Constraint.create({ pointA: { x: q.x, y: q.y }, bodyB: o.b, pointB: { x: Math.sin(t) * r, y: -Math.cos(t) * r }, length: q.len, stiffness: .9, damping: .02 }); Composite.add(engine.world, c);
    sim.ropes.push({ c, o, x: q.x, y: q.y, cut: false, main: true }, { tie: true, o, x: q.tie[0], y: q.tie[1], cut: false });
  }
  function cut(r) {
    r.cut = true; if (r.c) Composite.remove(engine.world, r.c); sim.used.add('밧줄');
    if (r.d) { // 매달린 선반: 한 줄이 끊기면 남은 줄에 기울어 매달린다
      const d = r.d, rest = sim.ropes.find(o => o.d === d && !o.cut); d.left--;
      if (d.b.isStatic) Body.setStatic(d.b, false);
      if (rest) { rest.c = Matter.Constraint.create({ pointA: { x: rest.x, y: rest.y }, bodyB: d.b, pointB: { x: rest.off, y: -d.h / 2 }, stiffness: .9, damping: .1 }); Composite.add(engine.world, rest.c); }
    } else { for (const o of sim.ropes) if (o.o === r.o && (r.main || o.tie)) o.cut = true; if (r.o.b.isStatic) Body.setStatic(r.o.b, false); }
  }
  const knot = r => { if (r.d) { const p = r.d.b.position, a = r.d.b.angle; return { x: p.x + Math.cos(a) * r.off + Math.sin(a) * r.d.h / 2, y: p.y + Math.sin(a) * r.off - Math.cos(a) * r.d.h / 2 }; } const p = r.o.b.position, a = r.o.b.angle; return { x: p.x + Math.sin(a) * r.o.r, y: p.y - Math.cos(a) * r.o.r }; };
  sim.knot = knot;
  // 시소: 오른쪽(들린 쪽)을 치면 왼쪽에 얹힌 것이 날아간다. 세게 칠수록 멀리
  const TILT = .3;
  for (const q of stage.seesaws || []) {
    const len = q.len || 300, y = GY - 62, b = add(Bodies.rectangle(q.x, y, len, 20, { isStatic: true, friction: .6, label: 'seesaw' })), o = prop(q.kind || 'ball', q.x, y, 28);
    Body.setAngle(b, -TILT); Body.setStatic(o.b, true);
    const d = len / 2 - 34; Body.setPosition(o.b, { x: q.x - Math.cos(TILT) * d, y: y + Math.sin(TILT) * d - 10 - o.r }); Body.setAngle(o.b, o.kind === 'B' ? -TILT : 0);
    const w = { b, o, x: q.x, y, len, to: q.to, t: -1 }; b.seesaw = w; sim.seesaws.push(w);
  }
  // 풍선 성: 풍선이 하나만 남으면 기울고, 모두 터지면 떨어진다
  for (const q of stage.balloons || []) {
    const cols = Math.max(...q.map.map(r => r.length)), w = cols * S + 30, x = q.x + cols * S / 2, b = add(Bodies.rectangle(x, q.y + 12, w, 24, { density: .002, friction: .8, label: 'deck' }));
    Body.setStatic(b, true); shelfY = q.y; castle(q, q.y); shelfY = null;
    const n = q.n || 2, d = { b, w, left: n };
    for (let i = 0; i < n; i++) { const off = n === 1 ? 0 : (i / (n - 1) - .5) * (w - 24); sim.balloons.push({ d, off, x: x + off, y: q.y - (q.up || 330), r: q.r || 46, sway: q.sway || 0, i, popped: false, c: i }); }
    sim.decks.push(d);
  }
  const balloonAt = b => ({ x: b.x + b.sway * Math.sin(sim.time / 45 + b.i * 2), y: b.y + b.sway * .4 * Math.cos(sim.time / 60 + b.i) });
  sim.balloonAt = balloonAt;
  function pop(b) {
    if (b.popped) return; b.popped = true; sim.used.add('풍선'); const p = balloonAt(b); sim.events.push({ t: 'pop', ...p, c: b.c });
    const rest = sim.balloons.filter(o => o.d === b.d && !o.popped);
    if (rest.length > 1) return;
    if (b.d.b.isStatic) Body.setStatic(b.d.b, false);
    if (b.d.c) { Composite.remove(engine.world, b.d.c); b.d.c = null; }
    if (rest.length) { const o = rest[0]; b.d.c = Matter.Constraint.create({ pointA: { x: o.x, y: o.y }, bodyB: b.d.b, pointB: { x: o.off, y: -12 }, stiffness: .5, damping: .1 }); Composite.add(engine.world, b.d.c); }
  }
  // 트램펄린: 닿은 포탄을 그대로 튕겨 낸다
  for (const q of stage.pads || []) { const b = add(Bodies.rectangle(q.x, q.y, q.w || 150, 22, { isStatic: true, label: 'pad' })); Body.setAngle(b, (q.a || 0) * Math.PI / 180); const o = { b, w: q.w || 150, a: q.a || 0, t: 0 }; b.pad = o; sim.pads.push(o); }
  // 풍차: 날개 네 개가 계속 돈다
  for (const q of stage.mills || []) { const len = q.len || 150, bs = [0, 1].map(() => add(Bodies.rectangle(q.x, q.y, len * 2, 26, { isStatic: true, label: 'mill' }))); sim.mills.push({ bs, x: q.x, y: q.y, len, v: q.v || .016 }); }
  // 순간이동 문: 들어간 빠르기 그대로 to 에서 dir 방향으로 나온다
  for (const q of stage.portals || []) sim.portals.push({ ...q });
  sim.live = !!(sim.mills.length || sim.balloons.some(b => b.sway) || sim.shelves.some(d => d.move));
  function machines() {
    for (const m of sim.mills) m.bs.forEach((b, i) => Body.setAngle(b, sim.time * m.v + i * Math.PI / 2));
    for (const d of sim.shelves) if (d.move) Body.setPosition(d.b, { x: d.x + d.move[0] * (1 - Math.cos(sim.time * 2 * Math.PI / d.move[1])) / 2, y: d.b.position.y }, true); // 속도도 함께 넘겨 위의 성이 같이 움직인다
    for (const o of sim.pads) if (o.t) o.t--;
    for (const w of sim.seesaws) if (w.t >= 0 && w.t < 8) { w.t++; Body.setAngle(w.b, -TILT + 2 * TILT * w.t / 8); }
    for (const s of sim.balls) {
      const p = s.body.position; s.cool = Math.max(0, (s.cool || 0) - 1);
      for (const r of sim.ropes) if (!r.cut && near(p, r, knot(r)) < s.r + 6) { cut(r); sim.events.push({ t: 'cut', x: p.x, y: p.y }); }
      for (const b of sim.balloons) if (!b.popped) { const q = balloonAt(b); if (Math.hypot(p.x - q.x, p.y - q.y) < b.r + s.r - 4) pop(b); }
      for (const q of sim.portals) if (!s.cool && Math.hypot((p.x - q.x) * 1.5, p.y - q.y) < 62) {
        const v = Math.max(9, s.body.speed), a = q.dir * Math.PI / 180; s.cool = 40; s.touched = false; s.age = Math.min(s.age, 60);
        Body.setPosition(s.body, { x: q.to[0], y: q.to[1] }); Body.setVelocity(s.body, { x: v * Math.cos(a), y: -v * Math.sin(a) }); sim.used.add('문'); sim.events.push({ t: 'warp', x: q.x, y: q.y });
      }
      s.pv = { ...s.body.velocity };
    }
  }
  const near = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };
  const later = []; // 충돌 계산이 끝난 뒤에 할 일
  const still = k => { const v = k.b.velocity, w = k.deck?.move ? k.deck.b.velocity : null; return k.b.angularSpeed < .005 && (k.b.speed < .25 || !!w && Math.hypot(v.x - w.x, v.y) < .3); };
  // 블록은 재우지 않는다. 재우면 받침이 빠져도 공중에 멈춰 있다.
  let calm = 0;

  function smash(it) {
    if (it.gone) return;
    it.gone = true; Composite.remove(engine.world, it.b);
    sim.events.push({ t: 'break', glue: it.glue || it.was, kind: it.kind, x: it.b.position.x, y: it.b.position.y });
  }
  // 굳은 성(glue): stone 은 무거운 포탄에만, ice 는 폭발에만 부서진다. 받침과 이어지지 않게 된 조각은 풀려나 무너진다.
  function loosen() {
    const all = sim.blocks.filter(o => o.glue && !o.gone), seen = new Set(all.filter(o => o.box[3] > o.floor - 4)), next = [...seen];
    while (next.length) { const a = next.pop().box; for (const o of all) if (!seen.has(o)) { const c = o.box, w = Math.min(a[2], c[2]) - Math.max(a[0], c[0]), h = Math.min(a[3], c[3]) - Math.max(a[1], c[1]); if (w > -3 && h > -3 && (w > 12 || h > 12)) { seen.add(o); next.push(o); } } }
    for (const o of all) if (!seen.has(o)) free(o);
  }
  function free(o) { o.was = o.glue; o.glue = null; Body.setStatic(o.b, false); }
  // 몬스터 탈락: 선반에서 떨어지거나 세게 맞으면. 잠깐 날아가다 펑 사라진다
  function knock(it, why) { if (it.out) return; it.out = true; it.fade = why === 'fall' ? 90 : 34; sim.events.push({ t: 'ko', why, x: it.b.position.x, y: it.b.position.y }); }
  function boom(it) {
    if (it.gone) return;
    sim.used.add('폭탄');
    const { x, y } = it.b.position;
    it.gone = true; Composite.remove(engine.world, it.b); sim.boomed++; explode(x, y, it.home ? 13 : 19);
  }
  function burst(s) { if (s.dead) return; s.dead = true; sim.used.add('폭발'); explode(s.body.position.x, s.body.position.y, 20); }
  function explode(x, y, power) {
    sim.events.push({ t: 'boom', x, y }); blast(x, y);
    for (const b of sim.balloons) { const p = balloonAt(b); if (Math.hypot(p.x - x, p.y - y) < 170) pop(b); }
    for (const o of sim.props) if (!o.gone && o.kind === 'B' && Math.hypot(o.b.position.x - x, o.b.position.y - y) < 200) bombs.push([o, 9]);
    const dist = o => Math.hypot(o.b.position.x - x, o.b.position.y - y);
    if (sim.blocks.some(o => o.glue)) { for (const o of sim.blocks) if (o.glue && !o.gone) { const d = dist(o); if (d < (o.glue === 'ice' ? 115 : 70)) smash(o); else if (o.glue === 'ice' && d < 150) free(o); } loosen(); }
    for (const o of sim.blocks) {
      if (o.gone || o.glue) continue;
      const p = o.b.position, dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > 230) continue;
      if (o.kind === 'B') { bombs.push([o, 9]); continue; }
      if (o.kind === 'I' || o.kind === 'G' || (o.kind === 'W' && d < 80)) { smash(o); continue; }
      if (o.mon && d < 150) knock(o, 'boom');
      const k = (1 - d / 260) * power * (o.kind === 'H' ? .45 : 1), v = o.b.velocity;
      Body.setVelocity(o.b, { x: v.x + dx / d * k, y: v.y + dy / d * k - k * .3 });
      Body.setAngularVelocity(o.b, o.b.angularVelocity + dx / d * .06);
    }
  }
  Events.on(engine, 'collisionStart', e => {
    for (const { bodyA: a, bodyB: b, collision: c } of e.pairs) {
      const va = a.isStatic ? { x: 0, y: 0 } : a.velocity, vb = b.isStatic ? { x: 0, y: 0 } : b.velocity;
      const v = Math.abs((va.x - vb.x) * c.normal.x + (va.y - vb.y) * c.normal.y);
      if (v < 1.5) continue;
      const shot = a.shot || b.shot, pr = a.prop || b.prop, other = shot && (a.shot ? b : a), ball = shot || (pr && !pr.b.isStatic ? { body: pr.b } : null);
      if (shot && other.pad) { later.push(() => bounce(shot, other.pad)); continue; }
      if (shot && other.seesaw && shot.body.position.x > other.seesaw.x && other.seesaw.t < 0 && shot.pv?.y > 1) { const w = other.seesaw; w.t = 0; later.push(() => fling(w, v)); }
      if (shot?.type === 'x') { later.push(() => burst(shot)); }
      const tilt = (shot || pr) && ((a.item || b.item)?.deck || a.deck || b.deck); if (tilt?.pivot) later.push(() => tip(tilt));
      if (shot && other.label === 'mill') sim.used.add('풍차');
      if (pr?.kind === 'B' && v > (shot ? 2 : 3)) bombs.push([pr, 0]);
      if (ball) {
        ball.touched = true;
        if (a.item || b.item) sim.hits++;
      }
      sim.events.push({ t: 'hit', v, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
      for (const it of [a.item, b.item]) {
        if (!it || it.gone) continue;
        if (it.mon) { if (v > (ball ? 4 : 8.5) && !(a === it.b ? b : a).deck) later.push(() => knock(it, 'hit')); continue; }
        if (it.glue) {
          if (it.glue === 'stone' && shot?.type === 'h' && v > 5) { const pv = { ...shot.pv }; later.push(() => { smash(it); loosen(); Body.setVelocity(shot.body, { x: pv.x * .74, y: pv.y * .74 }); sim.used.add('무거운'); }); }
          else if (shot && shot.type !== 'x' && v > 5 && sim.time - (it.hitAt || -99) > 30) { // 돌은 맞은 한 칸이 부서지고, 얼음은 금만 간다(두 번째에 부서짐)
            it.hitAt = sim.time; it.crack = (it.crack || 0) + 1; if (it.glue === 'stone' || it.crack > 1) later.push(() => { smash(it); loosen(); });
            sim.events.push({ t: 'clink', crack: 1, kind: it.glue, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
          } else if (shot && shot.type !== 'x' && v > 2.5) sim.events.push({ t: 'clink', kind: it.glue, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
          continue;
        }
        if (it.was === 'ice' && v > 8) { bombs.push([it, 0]); continue; }
        if (it.kind === 'G' && v > (ball ? 3 : 9)) bombs.push([it, 0]);
        else if (it.kind === 'I' && v > (ball ? 4 : 6)) bombs.push([it, 0]);
        else if (it.kind === 'B' && v > (ball ? 3 : 7)) bombs.push([it, 0]);
        else if (it.kind === 'W' && ball && v * ball.body.mass > 330) bombs.push([it, 0]);
      }
    }
  });

  function bounce(s, o) {
    const n = { x: Math.sin(o.b.angle), y: -Math.cos(o.b.angle) }, v = s.pv || s.body.velocity, d = v.x * n.x + v.y * n.y; if (d > 0) { n.x *= -1; n.y *= -1; }
    const e = Math.abs(d), g = 1.0; Body.setVelocity(s.body, { x: v.x + n.x * e * (1 + g), y: v.y + n.y * e * (1 + g) }); s.touched = false; o.t = 12; sim.used.add('트램펄린'); sim.events.push({ t: 'boing', x: s.body.position.x, y: s.body.position.y });
  }
  function fling(w, v) {
    const f = Math.max(.65, Math.min(1.1, v / 13)), o = w.o; if (o.gone) return;
    Body.setStatic(o.b, false); Body.setMass(o.b, o.kind === 'B' ? 6 : 30); Body.setPosition(o.b, { x: o.b.position.x, y: o.b.position.y - 46 });
    Body.setVelocity(o.b, { x: w.to[0] * f, y: -w.to[1] * f }); Body.setAngularVelocity(o.b, .08); sim.used.add('시소'); sim.events.push({ t: 'boing', x: o.b.position.x, y: o.b.position.y });
  }
  function ballAt(type, p, r, mass) {
    const body = add(Bodies.circle(p.x, p.y, r, { frictionAir: 0, restitution: .3, friction: .5, label: 'ball' }));
    Body.setMass(body, mass);
    Body.setVelocity(body, { x: p.vx, y: p.vy });
    const shot = { body, type, r, age: 0, touched: false, split: false };
    body.shot = shot; sim.balls.push(shot); return shot;
  }
  sim.fire = (angle, power, type) => {
    const s = SHOTS[type]; sim.sinceShot = 0;
    sim.events.push({ t: 'fire' });
    return ballAt(type, launch(angle, power, type), s.r, s.mass);
  };
  // 공중에서 셋으로 갈라짐. 이미 부딪힌 뒤에는 갈라지지 않는다.
  sim.split = () => {
    const e = sim.balls.find(k => k.type === 'x' && !k.dead); if (e) { burst(e); return true; }
    const b = sim.balls.find(k => k.type === 's' && !k.split && !k.touched);
    if (!b) return false;
    b.split = true;
    const { x, y } = b.body.position, v = b.body.velocity;
    for (const d of [-1, 1]) {
      const c = ballAt('s', { x: x - d * 2, y: y + d * 26, vx: v.x - d * .9, vy: v.y + d * 1.5 }, 13, 8);
      c.split = true;
    }
    sim.events.push({ t: 'split', x, y });
    return true;
  };
  sim.step = () => {
    sim.time++; sim.sinceShot = (sim.sinceShot || 0) + 1;
    machines();
    for (const s of sim.balls) {
      s.age++;
      if (!s.touched) { const v = s.body.velocity; Body.setVelocity(s.body, { x: v.x + windAccel(sim.wind, s.type), y: v.y }); }
    }
    Engine.update(engine, 1000 / 60);
    for (const f of later.splice(0)) f();
    for (const m of sim.monsters) if (!m.gone) {
      if (!m.out && (m.b.position.y > m.floor + 6 || m.b.position.x > W + 40)) knock(m, 'fall');
      if (m.out && (--m.fade <= 0 || m.b.position.y > GY - 34)) { m.gone = true; Composite.remove(engine.world, m.b); sim.events.push({ t: 'poof', x: m.b.position.x, y: m.b.position.y }); }
    }
    for (let i = bombs.length - 1; i >= 0; i--) if (bombs[i][1]-- <= 0) { const [it] = bombs.splice(i, 1)[0]; it.kind === 'B' ? boom(it) : smash(it); }
    const slow = world === 'moon' ? 2.2 : 1;
    sim.balls = sim.balls.filter(s => {
      const p = s.body.position;
      const out = s.dead || p.x > W + 150 || p.x < -150 || (s.touched && s.age > 170 * slow && s.body.speed < 1.2) || s.age > 420 * slow;
      if (out) Composite.remove(engine.world, s.body);
      return !out;
    });
    calm = !sim.balls.length && !bombs.length && sim.blocks.every(k => k.gone || still(k)) && (sim.sinceShot > 420 || !sim.props.some(o => !o.gone && !o.b.isStatic && !sim.ropes.some(r => r.o === o && !r.cut) && o.b.speed > .5 && o.b.position.x < W + 100)) ? calm + 1 : 0;
  };
  sim.settled = () => !sim.balls.length && !bombs.length && (calm > 45 || sim.sinceShot > 60 * 12); // 잠깐 멈춘 것처럼 보여도 45스텝은 지켜본다
  sim.nearlyStill = () => !sim.balls.length && !bombs.length && sim.sinceShot > 270 && sim.blocks.every(k => k.gone || k.b.speed < 1 && k.b.angularSpeed < .02); // 미세한 흔들림 때문에 결과를 오래 기다리지 않게
  // 무너진 정도(%): 부서졌거나 제자리에서 벗어난 블록의 비율
  const stones = sim.blocks.filter(k => !k.mon && !k.guard);
  sim.down = () => sim.monsters.length ? sim.monsters.filter(m => m.out).length : stones.filter(k => k.gone || k.b.position.y > k.floor + 4).length;
  sim.ruin = () => sim.monsters.length ? Math.floor(100 * sim.down() / sim.monsters.length) : Math.round(100 * stones.filter(k => k.gone || k.floor != null ? k.gone || k.b.position.y > k.floor + 4 : Math.hypot(k.b.position.x - k.home.x, k.b.position.y - k.home.y) > S * .5 || Math.abs(k.b.angle) > .5).length / stones.length);
  sim.destroy = () => { Events.off(engine); Composite.clear(engine.world, false); Engine.clear(engine); };
  return sim;
}
