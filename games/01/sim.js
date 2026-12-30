// 1차시 물리 계산. 화면(DOM)을 쓰지 않으므로 tools/check-stages.mjs 에서도 그대로 돌린다.
export const W = 1600, H = 900, GY = 790, S = 66, BEAM = 22;
export const PIVOT = { x: 182, y: 707 }, MUZZLE = 112;
const VMAX = 20, G0 = 1000 / 3600; // 지구 중력: 한 스텝(1/60초)당 약 0.278px
export const GRAVITY = { earth: 1, moon: 1 / 6, jupiter: 2.5 };
export const SHOTS = {
  n: { name: '보통 포탄', r: 17, mass: 10.9, v: 1 },
  h: { name: '무거운 포탄', r: 20, mass: 32, v: .8 },
  s: { name: '갈라지는 포탄', r: 17, mass: 10.9, v: 1 },
  r: { name: '고무 포탄', r: 17, mass: 10.9, v: 1 },   // 잘 튕긴다. 벽을 부수지는 못한다
  k: { name: '끈끈이 포탄', r: 18, mass: 10.9, v: 1 }, // 닿은 곳에 붙었다가 1초 뒤 터진다
  x: { name: '폭발 포탄', r: 19, mass: 10.9, v: 1 }, // 닿으면 터진다. 날아갈 때 누르면 그 자리에서 터진다
  // 크게 터지는 단계(mega)의 공: 색만 다르고 기능이 다르다
  e: { name: '빨간 포탄', r: 20, mass: 12, v: 1 }, // 폭발
  p: { name: '검은 포탄', r: 19, mass: 26, v: 1 }, // 관통: 블록을 부수며 뚫고 지나간다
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
  d: { w: 26, h: 130, density: .0012, friction: .5 },    // 도미노: 넘어져도 떨어뜨린 것으로 센다
  J: { w: 44, h: 40, density: .0012, friction: .8, gem: true },      // 보석: 선반에 남겨야 한다
  C: { w: 50, h: 48, density: .0012, friction: .5, pet: true },      // 고양이: 살살 땅까지 내려야 한다
  K: { w: 44, h: 44, density: .0014, friction: .3, crown: true },    // 왕관 구슬: 바구니에 넣는다
  // 작은 벽돌(mega 단계): 잘게 쌓아 잘게 부서진다
  a: { w: 33, h: 33, density: .0012, friction: .8 },
  q: { w: 33, h: 33, density: .0011, friction: .8 },
  w: { w: 33, h: 33, density: .001, friction: .8 },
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
  const world = stage.world || 'earth', mega = !!stage.mega; // mega: 가볍게 부서지고 크게 날아간다
  const tough = !!stage.tough; // tough: 효과는 그대로, 몬스터는 직접 맞거나 무거운 것에 깔려야 탈락
  const engine = Engine.create(stage.mega ? { positionIterations: 5, velocityIterations: 4 } : { positionIterations: 10, velocityIterations: 6 });
  engine.gravity.y = GRAVITY[world];
  const sim = { engine, blocks: [], statics: [], balls: [], events: [], time: 0, hits: 0, boomed: 0,
    monsters: [], pets: [], gems: [], crown: null, basket: null, icicles: [], slopes: [], bridges: [], plates: [], lifts: [], cushions: [], wind: stage.wind || 0, props: [], ropes: [], balloons: [], seesaws: [], pads: [], mills: [], portals: [], shelves: [], decks: [], used: new Set() };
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
    const opt = { density: o.density * (mega && kind !== 'H' ? .6 : 1), friction: o.friction, label: 'block' };
    let b, oy = 0;
    if (o.roof) { // 삼각형 지붕. 무게중심은 밑변에서 높이의 1/3
      b = Bodies.fromVertices(x, bottom - h / 3, [[{ x: -w / 2, y: h / 3 }, { x: w / 2, y: h / 3 }, { x: 0, y: -h * 2 / 3 }]], opt); oy = -h / 6;
    } else if (o.crown) { b = Bodies.circle(x, bottom - h / 2, h / 2, { ...opt, restitution: .15, frictionAir: .004 }); w = o.w; left = x - w / 2; }
    else if (kind === 'd') { w = o.w; left = x - w / 2; b = Bodies.rectangle(x, bottom - h / 2, w, h, opt); }
    else if (o.monster || o.pet || o.gem) { w = o.w; left = x - w / 2; b = Bodies.rectangle(x, bottom - h / 2, w, h, { ...opt, chamfer: { radius: 16 }, restitution: .25 }); }
    else b = Bodies.rectangle(x, bottom - h / 2, w - .5, h, opt);
    add(b);
    const it = { b, kind, w, h, oy, home: { x: b.position.x, y: b.position.y }, floor: shelfY, deck: shelfD, gone: false };
    b.item = it; sim.blocks.push(it); placed.push([left, left + w, bottom - h]);
    it.guard = guard;
    if (o.pet) { it.pet = true; it.calm = 0; sim.pets.push(it); }
    if (o.gem) { it.gem = true; sim.gems.push(it); }
    if (o.crown) { it.crown = true; it.in = 0; sim.crown = it; }
    if (o.monster) { it.mon = true; it.out = false; sim.monsters.push(it); }
    else if (glue && !'WJCKd'.includes(kind)) { it.glue = glue; it.box = [left, bottom - h, left + w, bottom]; Body.setStatic(b, true); } // 나무상자는 굳은 성 위에 그냥 얹혀 있다
  }
  function castle(c, floor = GY) {
    placed = []; const cols = Math.max(...c.map.map(r => r.length)), U = c.cell || S;
    if (c.base) { for (let i = 0; i < cols; i++) for (let j = 0; j < c.base; j++) rock(c.x + S * (i + .5), GY - S / 2 - j * S, c.ice && j === c.base - 1); floor -= c.base * S; }
    for (const row of [...c.map].reverse()) {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i], left = c.x + U * i;
        if (ch === '[') { const j = row.indexOf(']', i), n = j - i + 1; block('=', left, U * n, floor); i = j; }
        else if (KIND[ch]) block(ch, left, c.cell ? KIND[ch].w : KIND[ch].w > S ? KIND[ch].w : S, floor);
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
    d.ship = q.ship;
    if (q.thin) { // 얇은 얼음판을 이어 붙인 호수: 판이 깨지면 위의 것이 물에 빠진다
      Composite.remove(engine.world, b); const n = Math.round(w / S), pw = w / n; d.thin = true;
      for (let i = 0; i < n; i++) { const p = add(Bodies.rectangle(x0 + pw * (i + .5), q.y + 9, pw, 18, { isStatic: true, friction: .3, label: 'plate' })), o = { b: p, w: pw, i, d, gone: false }; p.plate = o; sim.plates.push(o); }
    }
    Body.setStatic(b, true); // 만든 뒤에 고정해야 줄이 끊겼을 때 무게가 되살아난다
    for (let j = 0; j < (q.lip || 0); j++) rock(x0 + S / 2, q.y - S / 2 - j * S);
    for (let j = 0; j < (q.back || 0); j++) rock(x1 - S / 2, q.y - S / 2 - j * S);
    if (q.hang != null) { d.left = 2; for (const s of [-1, 1]) sim.ropes.push({ d, off: s * (w / 2 - 12), x: x + s * (w / 2 - 12), y: q.hang, cut: false }); }
    else if (q.thin || q.bare) ;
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
  // 기다리는 것(고드름·돌공·눈덩이·광차): 맞거나 가까이서 터지면 풀려난다
  function wait(o, extra) { Object.assign(o, { wait: true }, extra); o.mass = o.b.mass; Body.setStatic(o.b, true); return o; }
  function release(o, vx = 0) {
    if (!o.wait || o.gone) return; wake(); o.wait = false; Body.setStatic(o.b, false); Body.setMass(o.b, o.mass); sim.used.add(o.tag);
    if (o.kind === 'T') Body.setVelocity(o.b, { x: o.dir * Math.max(o.v || 8, Math.abs(vx) * .75), y: 0 });
    else if (o.kind !== 'C') Body.setVelocity(o.b, { x: vx * (o.kind === 'S' ? .5 : .4), y: 0 });
    sim.events.push({ t: o.kind === 'C' ? 'crack' : 'boing', x: o.b.position.x, y: o.b.position.y });
  }
  for (const [x, y, len = 110] of stage.icicles || []) { // 천장(y)에 매달린 고드름
    const b = add(Bodies.fromVertices(x, y + len / 3, [[{ x: -20, y: -len / 3 }, { x: 20, y: -len / 3 }, { x: 0, y: len * 2 / 3 }]], { friction: .4, label: 'prop' })); Body.setMass(b, 34);
    const o = wait({ b, kind: 'C', r: 20, len, gone: false }, { tag: '고드름' }); b.prop = o; sim.props.push(o);
  }
  for (const q of stage.boulders || []) wait(prop('O', q.x, q.y - (q.r || 40), q.r || 40), { tag: '돌공' });
  for (const q of stage.snowballs || []) { const o = wait(prop('S', q.x, q.y - 26, 26), { tag: '눈덩이' }); o.mass = 24; o.max = q.max || 74; }
  for (const q of stage.carts || []) { const b = add(Bodies.rectangle(q.x, q.y - 25, 84, 50, { friction: .002, frictionStatic: 0, frictionAir: .001, chamfer: { radius: 8 }, label: 'prop' })); Body.setMass(b, 46); const o = wait({ b, kind: 'T', r: 26, gone: false }, { tag: '광차', dir: q.dir || 1, v: q.v }); b.prop = o; sim.props.push(o); }
  // 비탈: snow 는 땅까지 찬 눈 언덕, 아니면 얇은 길
  for (const q of stage.slopes || []) {
    const [x0, y0, x1, y1] = q.at; let b;
    if (q.snow) { const v = [{ x: x0, y: y0 }, { x: x1, y: y1 }, { x: x1, y: GY + 20 }, { x: x0, y: GY + 20 }], c = Matter.Vertices.centre(v); b = Bodies.fromVertices(c.x, c.y, [v], { isStatic: true, friction: .6, label: 'slope' }); }
    else { const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0); b = Bodies.rectangle((x0 + x1) / 2 - Math.sin(a) * 9, (y0 + y1) / 2 + Math.cos(a) * 9, l, 18, { isStatic: true, angle: a, friction: .3, label: 'slope' }); }
    add(b); sim.slopes.push({ b, at: q.at, snow: q.snow });
  }
  // 도개교: 아래쪽 [x, y]를 축으로 서 있다가 묶은 줄이 끊기면 dir 쪽으로 넘어진다
  for (const q of stage.bridges || []) {
    const b = add(Bodies.rectangle(q.x, q.y - q.len / 2, 24, q.len, { density: .003, friction: .4, label: 'bridge' })); Body.setMass(b, q.mass || 40); Body.setStatic(b, true);
    const o = { b, x: q.x, y: q.y, len: q.len, dir: q.dir || 1, down: false }; sim.bridges.push(o); rock(q.tie[0], q.tie[1]); sim.ropes.push({ tie: true, br: o, x: q.tie[0], y: q.tie[1], cut: false });
  }
  // 바구니 [가운데 x, 너비, 바닥 y, 높이]
  if (stage.basket) { const [x, w, y = GY, h = 90] = stage.basket; for (const [bx, by, bw, bh] of [[x - w / 2, y - h / 2, 14, h], [x + w / 2, y - h / 2, 14, h], [x, y - 7, w, 14]]) add(Bodies.rectangle(bx, by, bw, bh, { isStatic: true, friction: .9, label: 'basket' })); sim.basket = { x, w, y, h }; }
  // 푹신한 눈더미 [가운데 x, 너비, 윗면 y]: 여기 떨어지면 다치지 않는다
  for (const [x, w, y] of stage.cushions || []) { const b = add(Bodies.rectangle(x, (y + GY) / 2, w, GY - y, { isStatic: true, friction: .9, label: 'cushion' })); sim.cushions.push({ b, x, w, y }); }
  // 열기구: 풍선이 줄어들수록 빨리 내려온다. 모두 터지면 뚝 떨어진다
  for (const q of stage.lifts || []) {
    const cols = q.map[0].length, w = cols * S + 26, x = q.x, b = add(Bodies.rectangle(x, q.y + 11, w, 22, { density: .002, friction: .9, label: 'deck' })); Body.setStatic(b, true);
    shelfY = q.y; castle({ x: x - cols * S / 2, map: q.map }, q.y); shelfY = null; const d = { b, w, lift: true, n: q.n || 3, x, landed: false }; sim.lifts.push(d); sim.decks.push(d);
    for (let i = 0; i < d.n; i++) { const off = (i / (d.n - 1) - .5) * (w + 40); sim.balloons.push({ d, off, dy: -(q.up || 150) - (i % 2 ? 46 : 0), x: x + off, y: q.y - (q.up || 150), r: 40, sway: 6, i, popped: false, c: i }); }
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
    wake(); r.cut = true; if (r.c) Composite.remove(engine.world, r.c); sim.used.add(r.br ? '도개교' : '밧줄');
    if (r.br) { const o = r.br; o.down = true; Body.setStatic(o.b, false); Composite.add(engine.world, Matter.Constraint.create({ pointA: { x: o.x, y: o.y }, bodyB: o.b, pointB: { x: 0, y: o.len / 2 }, length: 0, stiffness: .95 })); Body.setAngularVelocity(o.b, o.dir * .035); sim.used.add('도개교'); return; }
    if (r.d) { // 매달린 선반: 한 줄이 끊기면 남은 줄에 기울어 매달린다
      const d = r.d, rest = sim.ropes.find(o => o.d === d && !o.cut); d.left--;
      if (d.b.isStatic) Body.setStatic(d.b, false);
      if (rest) { rest.c = Matter.Constraint.create({ pointA: { x: rest.x, y: rest.y }, bodyB: d.b, pointB: { x: rest.off, y: -d.h / 2 }, stiffness: .9, damping: .1 }); Composite.add(engine.world, rest.c); }
    } else { for (const o of sim.ropes) if (o.o === r.o && (r.main || o.tie)) o.cut = true; if (r.o.b.isStatic) Body.setStatic(r.o.b, false); }
  }
  const knot = r => { if (r.br) { const p = r.br.b.position, a = r.br.b.angle, h = r.br.len / 2 - 14; return { x: p.x + Math.sin(a) * h, y: p.y - Math.cos(a) * h }; } if (r.d) { const p = r.d.b.position, a = r.d.b.angle; return { x: p.x + Math.cos(a) * r.off + Math.sin(a) * r.d.h / 2, y: p.y + Math.sin(a) * r.off - Math.cos(a) * r.d.h / 2 }; } const p = r.o.b.position, a = r.o.b.angle; return { x: p.x + Math.sin(a) * r.o.r, y: p.y - Math.cos(a) * r.o.r }; };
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
  // mega: 공이 닿기 직전까지는 성을 굳혀 둔다. 가만히 있을 때 계산이 없고, 잘게 쌓아도 저절로 무너지지 않는다
  let asleep = null, edge = null;
  if (mega) { asleep = sim.blocks.slice(); edge = [Math.min(...asleep.map(o => o.b.bounds.min.x)), Math.min(...asleep.map(o => o.b.bounds.min.y))]; for (const o of asleep) { o.mass = o.b.mass; o.inertia = o.b.inertia; Body.setStatic(o.b, true); } }
  function wake() { if (!asleep) return; for (const o of asleep) if (!o.gone) Body.setStatic(o.b, false); asleep = null; }
  const balloonAt = b => b.d.lift ? { x: b.d.b.position.x + b.off * 1.0 + b.sway * Math.sin(sim.time / 45 + b.i * 2), y: b.d.b.position.y + b.dy } : ({ x: b.x + b.sway * Math.sin(sim.time / 45 + b.i * 2), y: b.y + b.sway * .4 * Math.cos(sim.time / 60 + b.i) });
  sim.balloonAt = balloonAt;
  function pop(b) {
    if (b.popped) return; b.popped = true; sim.used.add(b.d.lift ? '열기구' : '풍선'); const p = balloonAt(b); sim.events.push({ t: 'pop', ...p, c: b.c }); if (b.d.lift) { sim.used.add('열기구'); b.d.n--; if (!b.d.n) Body.setStatic(b.d.b, false); return; }
    const rest = sim.balloons.filter(o => o.d === b.d && !o.popped);
    if (rest.length > 1) return;
    if (b.d.b.isStatic) Body.setStatic(b.d.b, false);
    if (b.d.c) { Composite.remove(engine.world, b.d.c); b.d.c = null; }
    if (rest.length) { const o = rest[0]; b.d.c = Matter.Constraint.create({ pointA: { x: o.x, y: o.y }, bodyB: b.d.b, pointB: { x: o.off, y: -12 }, stiffness: .5, damping: .1 }); Composite.add(engine.world, b.d.c); }
  }
  // 트램펄린: 닿은 포탄을 그대로 튕겨 낸다
  for (const q of stage.pads || []) { const b = add(Bodies.rectangle(q.x, q.y, q.w || 150, 22, { isStatic: true, label: 'pad' })); Body.setAngle(b, (q.a || 0) * Math.PI / 180); const o = { b, w: q.w || 150, a: q.a || 0, t: 0 }; b.pad = o; sim.pads.push(o); }
  // 풍차: 날개 네 개가 계속 돈다
  for (const q of stage.mills || []) { const len = q.len || 150, bs = [0, 1].map(() => add(Bodies.rectangle(q.x, q.y, len * 2, 16, { isStatic: true, label: 'mill' }))); sim.mills.push({ bs, x: q.x, y: q.y, len, v: q.v || .016 }); }
  // 순간이동 문: 들어간 빠르기 그대로 to 에서 dir 방향으로 나온다
  for (const q of stage.portals || []) sim.portals.push({ ...q });
  sim.live = !!(sim.mills.length || sim.lifts.length || sim.balloons.some(b => b.sway) || sim.shelves.some(d => d.move));
  function machines() {
    for (const m of sim.mills) m.bs.forEach((b, i) => Body.setAngle(b, sim.time * m.v + i * Math.PI / 2));
    for (const d of sim.shelves) if (d.move) Body.setPosition(d.b, { x: d.x + d.move[0] * (1 - Math.cos(sim.time * 2 * Math.PI / d.move[1])) / 2, y: d.b.position.y }, true); // 속도도 함께 넘겨 위의 성이 같이 움직인다
    for (const d of sim.lifts) if (d.b.isStatic && !d.landed) { const all = sim.balloons.filter(b => b.d === d).length, v = [0, 1.5, 3.4, 5][all - d.n] || 0; if (v) { const y = Math.min(GY - 11, d.b.position.y + v); Body.setPosition(d.b, { x: d.x, y }, true); if (y >= GY - 11) { d.landed = true; Body.setVelocity(d.b, { x: 0, y: 0 }); } } }
    for (const o of sim.props) if (o.kind === 'S' && !o.wait && !o.gone && o.r < o.max && o.b.speed > 1.2 && sim.slopes.some(q => q.snow && o.b.position.x > q.at[0] - 20 && o.b.position.x < q.at[2] + 20)) { const k = 1 + .0045 * Math.min(4, o.b.speed); Body.scale(o.b, k, k); o.r *= k; o.mass *= k * k; Body.setMass(o.b, o.mass); }
    if (sim.time % 30 === 0 && sim.toppled() > 3) sim.used.add('도미노');
    for (const o of sim.pads) if (o.t) o.t--;
    for (const w of sim.seesaws) if (w.t >= 0 && w.t < 8) { w.t++; Body.setAngle(w.b, -TILT + 2 * TILT * w.t / 8); }
    for (const s of sim.balls) {
      const p = s.body.position; s.cool = Math.max(0, (s.cool || 0) - 1);
      for (const r of sim.ropes) if (!r.cut && near(p, r, knot(r)) < s.r + 6) { cut(r); sim.events.push({ t: 'cut', x: p.x, y: p.y }); }
      for (const b of sim.balloons) if (!b.popped) { const q = balloonAt(b); if (Math.hypot(p.x - q.x, p.y - q.y) < b.r + s.r - 4) pop(b); }
      for (const q of sim.portals) if (!s.cool && Math.hypot((p.x - q.x) * 1.5, p.y - q.y) < 62) {
        const v = { ...s.body.velocity }; s.cool = 40; s.touched = false; s.age = Math.min(s.age, 60); // 들어간 방향과 빠르기 그대로 나온다
        Body.setPosition(s.body, { x: q.to[0], y: q.to[1] }); Body.setVelocity(s.body, v); sim.used.add('문'); sim.events.push({ t: 'warp', x: q.x, y: q.y });
      }
      s.pv = { ...s.body.velocity };
      if (asleep && p.x > edge[0] - 45 && p.y > edge[1] - 45) wake();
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
  function knock(it, why) { if (it.out) return; it.out = true; it.fade = why === 'fall' ? 90 : mega ? 70 : 34; if (mega) { const v = it.b.velocity; Body.setVelocity(it.b, { x: v.x * 1.6 + 5, y: Math.min(v.y * 1.6, 0) - 13 }); Body.setAngularVelocity(it.b, .35); } sim.events.push({ t: 'ko', why, x: it.b.position.x, y: it.b.position.y }); }
  function boom(it) {
    if (it.gone) return;
    sim.used.add('폭탄');
    const { x, y } = it.b.position;
    it.gone = true; Composite.remove(engine.world, it.b); sim.boomed++; explode(x, y, mega ? 26 : it.home ? 13 : 19);
  }
  const hurt = it => { if (it.out || it.saved) return; it.out = true; it.fade = 60; sim.events.push({ t: 'ko', why: 'pet', x: it.b.position.x, y: it.b.position.y }); };
  function crackPlate(o, wide) { if (o.gone) return; o.gone = true; Composite.remove(engine.world, o.b); sim.used.add('얼음판'); sim.events.push({ t: 'break', kind: 'G', x: o.b.position.x, y: o.b.position.y }); if (wide) for (const p of sim.plates) if (p.d === o.d && Math.abs(p.i - o.i) <= wide) crackPlate(p); }
  function burst(s) { if (s.dead) return; s.dead = true; if (s.type !== 'k') sim.used.add(sim.blocks.some(b => b.glue) ? '폭발' : '터짐'); explode(s.body.position.x, s.body.position.y, 20); }
  function explode(x, y, power) {
    wake(); sim.events.push({ t: 'boom', x, y, mega }); blast(x, y);
    for (const b of sim.balloons) { const p = balloonAt(b); if (Math.hypot(p.x - x, p.y - y) < 170) pop(b); }
    for (const o of sim.props) if (!o.gone && o.kind === 'B' && Math.hypot(o.b.position.x - x, o.b.position.y - y) < 200) bombs.push([o, 9]);
    const dist = o => Math.hypot(o.b.position.x - x, o.b.position.y - y);
    for (const o of sim.props) if (o.wait && dist(o) < 190) release(o, (o.b.position.x - x) / 12);
    for (const p of sim.plates) if (!p.gone && dist(p) < 130) crackPlate(p);
    if (sim.blocks.some(o => o.glue)) { for (const o of sim.blocks) if (o.glue && !o.gone) { const d = dist(o); if (d < (o.glue === 'ice' ? 115 : 70)) smash(o); else if (o.glue === 'ice' && d < 150) free(o); } loosen(); }
    for (const o of sim.blocks) {
      if (o.gone || o.glue) continue;
      const p = o.b.position, dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > (mega ? 320 : 230)) continue;
      if (o.kind === 'B') { bombs.push([o, mega ? 7 : 9]); continue; }
      if (mega) { if (o.mon && d < (tough ? 120 : 210)) knock(o, 'boom'); else if (!o.mon && o.kind !== 'H' && d < 135) { bombs.push([o, d / 30 | 0]); continue; } const k = (1 - d / 360) * power * (tough && o.mon && !o.out ? .1 : 1), v = o.b.velocity; Body.setVelocity(o.b, { x: v.x + dx / d * k, y: v.y + dy / d * k - k * .5 }); Body.setAngularVelocity(o.b, o.b.angularVelocity + dx / d * .2); continue; }
      if (o.kind === 'I' || o.kind === 'G' || (o.kind === 'W' && d < 80)) { smash(o); continue; }
      if (o.mon && d < 150) knock(o, 'boom'); if (o.pet && d < 170) hurt(o); if (o.gem && d < 90) { smash(o); continue; }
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
      if (shot?.type === 'x' || shot?.type === 'e') { later.push(() => burst(shot)); }
      // 관통: 블록·몬스터를 부수며 지나간다. 단단한 돌은 힘이 더 든다
      if (shot?.type === 'p' && other.item && !other.item.gone && shot.power > 0 && v > 2) { const it = other.item, pv = { ...shot.pv }; shot.power -= it.kind === 'H' ? 3 : 1; sim.used.add('관통'); later.push(() => { it.mon ? knock(it, 'hit') : it.kind === 'B' ? boom(it) : smash(it); Body.setVelocity(shot.body, { x: pv.x * .9, y: pv.y * .9 }); }); continue; }
      if (shot?.type === 'k' && !shot.stuck && !other.shot) { shot.stuck = 1; sim.used.add('끈끈이'); const at = { ...shot.body.position }; later.push(() => { if (shot.dead) return; if (other.isStatic) Body.setStatic(shot.body, true); else Composite.add(engine.world, shot.tie = Matter.Constraint.create({ bodyA: other, pointA: { x: at.x - other.position.x, y: at.y - other.position.y }, bodyB: shot.body, stiffness: .9, length: 0 })); sim.events.push({ t: 'stick', ...at }); }); }
      if (shot?.type === 'r' && v > 3) { if (other.label !== 'ground') sim.used.add('고무'); sim.events.push({ t: 'boing', x: shot.body.position.x, y: shot.body.position.y }); }
      if (shot && other.prop?.wait) { const vx = shot.pv?.x || 0; later.push(() => release(other.prop, vx)); }
      if (pr?.kind === 'C' && !pr.wait && !shot && v > 5) later.push(() => { if (!pr.gone) { pr.gone = true; Composite.remove(engine.world, pr.b); sim.events.push({ t: 'break', kind: 'G', x: pr.b.position.x, y: pr.b.position.y }); } });
      const plate = a.plate || b.plate; if (plate && !plate.gone) { if (shot && shot.type !== 'r' && v > 3.5) later.push(() => crackPlate(plate, shot.type === 'h' ? 1 : 0)); else if (pr && v > 5) later.push(() => crackPlate(plate, 1)); }
      const tilt = (shot || pr) && ((a.item || b.item)?.deck || a.deck || b.deck); if (tilt?.pivot && tilt.b.isStatic) later.push(() => tip(tilt));
      if (shot && other.label === 'mill') sim.used.add('풍차');
      if (pr?.kind === 'B' && v > (shot ? 2 : 3)) bombs.push([pr, 0]);
      if (ball) {
        ball.touched = true;
        if (a.item || b.item) sim.hits++;
      }
      sim.events.push({ t: 'hit', v, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
      for (const it of [a.item, b.item]) {
        if (!it || it.gone) continue;
        if (it.pet) { const o = a === it.b ? b : a; if (o.label !== 'cushion' && v > (shot ? 3 : 6.5)) later.push(() => hurt(it)); continue; }
        if (it.gem || it.crown) continue;
        if (it.mon && tough) { const o = a === it.b ? b : a; if (!o.deck && (shot ? v > 3 : o.isStatic ? v > 11 : v * o.mass > 90)) later.push(() => knock(it, 'hit')); continue; }
        if (it.mon) { if (v > (mega ? (ball ? 2 : 4.5) : ball ? 4 : 8.5) && !(a === it.b ? b : a).deck) later.push(() => knock(it, 'hit')); continue; }
        if (it.glue) {
          if (it.glue === 'stone' && shot?.type === 'h' && v > 5) { const pv = { ...shot.pv }; later.push(() => { smash(it); loosen(); Body.setVelocity(shot.body, { x: pv.x * .74, y: pv.y * .74 }); sim.used.add('무거운'); }); }
          else if (shot && !'xkr'.includes(shot.type) && v > 5 && sim.time - (it.hitAt || -99) > 30) { // 돌은 맞은 한 칸이 부서지고, 얼음은 금만 간다(두 번째에 부서짐)
            it.hitAt = sim.time; it.crack = (it.crack || 0) + 1; if (it.glue === 'stone' || it.crack > 1) later.push(() => { smash(it); loosen(); });
            sim.events.push({ t: 'clink', crack: 1, kind: it.glue, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
          } else if (shot && shot.type !== 'x' && v > 2.5) sim.events.push({ t: 'clink', kind: it.glue, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
          continue;
        }
        // mega: 웬만한 충돌이면 산산조각 난다. 무거운 돌은 버틴다
        if (mega && it.kind !== 'H' && it.kind !== 'B' && v > (ball ? 3.5 : 6.5)) { bombs.push([it, 0]); continue; }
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
    const body = add(Bodies.circle(p.x, p.y, r, { frictionAir: 0, restitution: type === 'r' ? .96 : .3, friction: type === 'r' ? 0 : .5, label: 'ball' }));
    Body.setMass(body, mass);
    Body.setVelocity(body, { x: p.vx, y: p.vy });
    const shot = { body, type, r, age: 0, touched: false, split: false, power: 30 };
    body.shot = shot; sim.balls.push(shot); return shot;
  }
  sim.fire = (angle, power, type) => {
    const s = SHOTS[type]; sim.sinceShot = 0;
    sim.events.push({ t: 'fire' });
    return ballAt(type, launch(angle, power, type), s.r, s.mass);
  };
  // 공중에서 셋으로 갈라짐. 이미 부딪힌 뒤에는 갈라지지 않는다.
  sim.split = () => {
    const e = sim.balls.find(k => 'xke'.includes(k.type) && !k.dead && (k.type !== 'k' || k.stuck)); if (e) { burst(e); return true; }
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
    for (const s of sim.balls) if (s.stuck && ++s.stuck > 62) { if (s.tie) Composite.remove(engine.world, s.tie); burst(s); }
    for (const p of sim.pets) if (!p.gone) { // 땅이나 눈더미 위에서 멈추면 구한 것
      if (p.out) { if (--p.fade <= 0) { p.gone = true; Composite.remove(engine.world, p.b); } continue; }
      const low = p.b.position.y > GY - 80 || sim.cushions.some(c => Math.abs(p.b.position.x - c.x) < c.w / 2 && p.b.position.y > c.y - 40);
      p.calm = low && p.b.speed < .8 ? p.calm + 1 : 0; if (!p.saved && p.calm > 25) { p.saved = true; if (sim.cushions.length) sim.used.add('눈더미'); sim.events.push({ t: 'save', x: p.b.position.x, y: p.b.position.y }); }
      if (p.b.position.x > W + 40) hurt(p);
    }
    if (sim.crown && !sim.crown.gone) { const c = sim.crown, p = c.b.position, k = sim.basket;
      const inside = Math.abs(p.x - k.x) < k.w / 2 && p.y > k.y - k.h + 6 && p.y < k.y; c.in = inside ? c.in + 1 : 0; if (c.in === 14) sim.events.push({ t: 'save', x: p.x, y: p.y - 30 });
      if (!inside && (p.y > GY - 28 || p.x > W + 30 || p.x < -30)) { c.miss = (c.miss || 0) + 1; if (c.miss === 24) { c.lost = true; sim.events.push({ t: 'lost', x: p.x, y: p.y }); } } else c.miss = 0;
    }
    for (const m of sim.monsters) if (!m.gone) {
      if (!m.out && (m.floor != null && m.b.position.y > m.floor + 6 || m.b.position.x > W + 40)) knock(m, 'fall');
      if (m.out && (--m.fade <= 0 || m.b.position.y > GY - 34 && (!mega || m.fade < 50))) { m.gone = true; Composite.remove(engine.world, m.b); sim.events.push({ t: 'poof', x: m.b.position.x, y: m.b.position.y }); }
    }
    for (let i = bombs.length - 1; i >= 0; i--) if (bombs[i][1]-- <= 0) { const [it] = bombs.splice(i, 1)[0]; it.kind === 'B' ? boom(it) : smash(it); }
    const slow = world === 'moon' ? 2.2 : 1;
    sim.balls = sim.balls.filter(s => {
      const p = s.body.position;
      const out = s.dead || p.x > W + 150 || p.x < -150 || (!s.stuck && s.touched && s.age > 170 * slow && s.body.speed < 1.2) || s.age > (s.type === 'r' ? 560 : 420) * slow;
      if (out) Composite.remove(engine.world, s.body);
      return !out;
    });
    calm = !sim.balls.length && !bombs.length && sim.blocks.every(k => k.gone || still(k)) && (sim.sinceShot > 420 || !sim.props.some(o => !o.gone && !o.b.isStatic && !sim.ropes.some(r => r.o === o && !r.cut) && o.b.speed > .5 && o.b.position.x < W + 100)) ? calm + 1 : 0;
  };
  sim.settled = () => !sim.balls.length && !bombs.length && (calm > 45 || sim.sinceShot > 60 * 12); // 잠깐 멈춘 것처럼 보여도 45스텝은 지켜본다
  sim.nearlyStill = () => !sim.balls.length && !bombs.length && sim.sinceShot > 270 && sim.props.every(o => o.gone || o.wait || o.b.speed < 1 || o.b.position.x > W + 60) && !sim.lifts.some(d => d.b.isStatic && !d.landed && d.n < 3) && sim.blocks.every(k => k.gone || k.b.speed < 1 && k.b.angularSpeed < .02); // 미세한 흔들림 때문에 결과를 오래 기다리지 않게
  // 무너진 정도(%): 부서졌거나 제자리에서 벗어난 블록의 비율
  const stones = sim.blocks.filter(k => !k.mon && !k.guard && !k.pet && !k.gem && !k.crown), fell = k => k.gone || k.b.position.y > k.floor + 4 || k.kind === 'd' && Math.abs(k.b.angle) > .7;
  sim.toppled = () => sim.blocks.filter(k => k.kind === 'd' && fell(k)).length;
  sim.down = () => sim.monsters.length ? sim.monsters.filter(m => m.out).length : sim.pets.length ? sim.pets.filter(p => p.saved).length : stones.filter(fell).length;
  // 더 쏘아도 결과가 바뀌지 않는 때
  sim.done = () => sim.crown ? sim.crown.in > 40 || !!sim.crown.lost : sim.pets.length ? sim.pets.every(p => p.saved || p.out) : sim.monsters.length ? sim.monsters.every(m => m.out) : false;
  sim.gemsLeft = () => sim.gems.filter(k => !k.gone && k.b.position.y <= k.floor + 6).length;
  sim.ruin = () => sim.crown ? (sim.crown.in > 14 ? 100 : 0) : sim.pets.length ? Math.floor(100 * sim.down() / sim.pets.length) : sim.monsters.length ? Math.floor(100 * sim.down() / sim.monsters.length) : Math.round(100 * stones.filter(k => k.gone || k.floor != null ? fell(k) : Math.hypot(k.b.position.x - k.home.x, k.b.position.y - k.home.y) > S * .5 || Math.abs(k.b.angle) > .5).length / stones.length);
  sim.destroy = () => { Events.off(engine); Composite.clear(engine.world, false); Engine.clear(engine); };
  return sim;
}

// 별: 목표마다 기준이 다르다. left 남은 포탄 수
export function starsOf(sim, s, left) {
  const r = sim.ruin();
  if (sim.crown || sim.pets.length === 1) return r ? Math.min(3, (s.par ? 2 : 1) + left) : 0;
  if (sim.pets.length) return r >= 100 ? 3 : r >= s.goal[0] ? (left ? 2 : 1) : 0;
  if (sim.gems.length) { const n = sim.gemsLeft(); return r < 100 ? 0 : n === sim.gems.length ? 3 : n ? 2 : 1; }
  if (s.aim) return r >= 100 ? (left ? 3 : 2) : +(r >= s.goal[0]);
  return s.goal.filter(x => r >= x).length;
}
