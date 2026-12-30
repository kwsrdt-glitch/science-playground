// 1차시 물리 계산. 화면(DOM)을 쓰지 않으므로 tools/check-stages.mjs 에서도 그대로 돌린다.
export const W = 1600, H = 900, GY = 790, S = 66, BEAM = 22;
export const PIVOT = { x: 182, y: 707 }, MUZZLE = 112;
const VMAX = 20, G0 = 1000 / 3600; // 지구 중력: 한 스텝(1/60초)당 약 0.278px
export const GRAVITY = { earth: 1, moon: 1 / 6, jupiter: 2.5 };
export const SHOTS = {
  n: { name: '보통 포탄', r: 17, mass: 10.9, v: 1 },
  h: { name: '무거운 포탄', r: 20, mass: 32, v: .8 },
  s: { name: '갈라지는 포탄', r: 17, mass: 10.9, v: 1 },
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
  P: { w: 62, h: 132, density: .0012, friction: .8 },     // 기둥
  M: { w: 132, h: 62, density: .001, friction: .8 },      // 톱니 성벽 (두 칸)
  R: { w: 132, h: 120, density: .0006, friction: .8, roof: true }, // 빨간 지붕 (두 칸)
  U: { w: 132, h: 120, density: .0006, friction: .8, roof: true }, // 파란 지붕 (두 칸)
  '=': { w: S, h: BEAM, density: .001, friction: .8 },    // 나무 들보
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
  const sim = { engine, blocks: [], statics: [], balls: [], events: [], time: 0, hits: 0, boomed: 0 };
  const bombs = [];
  const add = b => (Composite.add(engine.world, b), b);
  add(Bodies.rectangle(W / 2, GY + 100, 6000, 200, { isStatic: true, friction: 1, label: 'ground' }));

  function rock(x, y) {
    const b = add(Bodies.rectangle(x, y, S, S, { isStatic: true, friction: .9, label: 'rock' }));
    sim.statics.push({ b, w: S, h: S });
  }
  for (const [x, n] of stage.walls || []) for (let i = 0; i < n; i++) rock(x, GY - S / 2 - i * S);
  // 지붕: x부터 가로로 n칸, 바닥에서 level칸 높이 (동굴 입구 모양)
  for (const [x, n, level] of stage.roofs || []) for (let i = 0; i < n; i++) rock(x + i * S, GY - S / 2 - level * S);

  // 조각을 위에서 떨어뜨리듯 아래에 있는 것 위에 얹는다. 높이가 서로 달라도 빈틈이 생기지 않는다.
  const placed = []; // [왼쪽, 오른쪽, 윗면]
  function block(kind, left, w, floor) {
    const o = KIND[kind], h = o.h, x = left + w / 2;
    const bottom = Math.min(floor, ...placed.filter(p => p[0] < left + w - 2 && p[1] > left + 2).map(p => p[2]));
    const opt = { density: o.density, friction: o.friction, label: 'block' };
    let b, oy = 0;
    if (o.roof) { // 삼각형 지붕. 무게중심은 밑변에서 높이의 1/3
      b = Bodies.fromVertices(x, bottom - h / 3, [[{ x: -w / 2, y: h / 3 }, { x: w / 2, y: h / 3 }, { x: 0, y: -h * 2 / 3 }]], opt); oy = -h / 6;
    } else b = Bodies.rectangle(x, bottom - h / 2, w - .5, h, opt);
    add(b);
    const it = { b, kind, w, h, oy, home: { x: b.position.x, y: b.position.y }, gone: false };
    b.item = it; sim.blocks.push(it); placed.push([left, left + w, bottom - h]);
  }
  for (const c of stage.castles) {
    const cols = Math.max(...c.map.map(r => r.length));
    let floor = GY;
    if (c.base) { for (let i = 0; i < cols; i++) for (let j = 0; j < c.base; j++) rock(c.x + S * (i + .5), GY - S / 2 - j * S); floor -= c.base * S; }
    for (const row of [...c.map].reverse()) {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i], left = c.x + S * i;
        if (ch === '[') { const j = row.indexOf(']', i), n = j - i + 1; block('=', left, S * n, floor); i = j; }
        else if (KIND[ch]) block(ch, left, KIND[ch].w > S ? KIND[ch].w : S, floor);
      }
    }
  }
  const bodies = () => sim.blocks.filter(k => !k.gone).map(k => k.b);
  // 블록은 재우지 않는다. 재우면 받침이 빠져도 공중에 멈춰 있다.
  let calm = 0;

  function smash(it) {
    if (it.gone) return;
    it.gone = true; Composite.remove(engine.world, it.b);
    sim.events.push({ t: 'break', kind: it.kind, x: it.b.position.x, y: it.b.position.y });
  }
  function boom(it) {
    if (it.gone) return;
    const { x, y } = it.b.position;
    it.gone = true; Composite.remove(engine.world, it.b); sim.boomed++;
    sim.events.push({ t: 'boom', x, y });
    for (const o of sim.blocks) {
      if (o.gone) continue;
      const p = o.b.position, dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
      if (d > 230) continue;
      if (o.kind === 'B') { bombs.push([o, 9]); continue; }
      if (o.kind === 'I' || (o.kind === 'W' && d < 80)) { smash(o); continue; }
      const k = (1 - d / 260) * 13 * (o.kind === 'H' ? .45 : 1), v = o.b.velocity;
      Body.setVelocity(o.b, { x: v.x + dx / d * k, y: v.y + dy / d * k - k * .3 });
      Body.setAngularVelocity(o.b, o.b.angularVelocity + dx / d * .06);
    }
  }
  Events.on(engine, 'collisionStart', e => {
    for (const { bodyA: a, bodyB: b, collision: c } of e.pairs) {
      const va = a.isStatic ? { x: 0, y: 0 } : a.velocity, vb = b.isStatic ? { x: 0, y: 0 } : b.velocity;
      const v = Math.abs((va.x - vb.x) * c.normal.x + (va.y - vb.y) * c.normal.y);
      if (v < 1.5) continue;
      const ball = a.shot || b.shot;
      if (ball) {
        ball.touched = true;
        if (a.item || b.item) sim.hits++;
      }
      sim.events.push({ t: 'hit', v, x: c.supports[0]?.x ?? a.position.x, y: c.supports[0]?.y ?? a.position.y });
      for (const it of [a.item, b.item]) {
        if (!it || it.gone) continue;
        if (it.kind === 'I' && v > (ball ? 4 : 6)) bombs.push([it, 0]);
        else if (it.kind === 'B' && v > (ball ? 3 : 7)) bombs.push([it, 0]);
        else if (it.kind === 'W' && ball && v * ball.body.mass > 330) bombs.push([it, 0]);
      }
    }
  });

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
    for (const s of sim.balls) {
      s.age++;
      if (!s.touched) { const v = s.body.velocity; Body.setVelocity(s.body, { x: v.x + windAccel(stage.wind, s.type), y: v.y }); }
    }
    Engine.update(engine, 1000 / 60);
    for (let i = bombs.length - 1; i >= 0; i--) if (bombs[i][1]-- <= 0) { const [it] = bombs.splice(i, 1)[0]; it.kind === 'B' ? boom(it) : smash(it); }
    const slow = world === 'moon' ? 2.2 : 1;
    sim.balls = sim.balls.filter(s => {
      const p = s.body.position;
      const out = p.x > W + 150 || p.x < -150 || (s.touched && s.age > 170 * slow && s.body.speed < 1.2) || s.age > 420 * slow;
      if (out) Composite.remove(engine.world, s.body);
      return !out;
    });
    calm = !sim.balls.length && !bombs.length && bodies().every(b => b.speed < .25 && b.angularSpeed < .005) ? calm + 1 : 0;
  };
  sim.settled = () => !sim.balls.length && !bombs.length && (calm > 45 || sim.sinceShot > 60 * 12); // 잠깐 멈춘 것처럼 보여도 45스텝은 지켜본다
  // 무너진 정도(%): 부서졌거나 제자리에서 벗어난 블록의 비율
  sim.ruin = () => Math.round(100 * sim.blocks.filter(k => k.gone || Math.hypot(k.b.position.x - k.home.x, k.b.position.y - k.home.y) > S * .5 || Math.abs(k.b.angle) > .5).length / sim.blocks.length);
  sim.destroy = () => { Events.off(engine); Composite.clear(engine.world, false); Engine.clear(engine); };
  return sim;
}
