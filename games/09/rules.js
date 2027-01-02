// 험지 주행의 움직임. 화면 없이도 돌아서 점검 도구가 같은 규칙으로 계산한다. 1초에 60번 같은 크기로만 나아가 결과가 늘 같다
import * as P from '../../vendor/planck/planck.min.js';
const V = (x, y) => new P.Vec2(x, y);
export const STEP = 1 / 60, R = .44, BASE = 2.9, BED = { l: -1.08, r: 1.98, y: .76 }, START = 2.2, MU = { g: .95, i: .25, b: .9, h: .95, s: .6 };
export const CAR = { m: 1000, cx: 1.65, cy: .45, top: 8.5, torque: 5700, brake: 4200, sand: .3, boost: 15000, boostT: 1.3 };
// 짐: w h 크기, m 무게, f 미끄러운 정도, round 구르는 공, soft 흔들리면 깨는 정도, lift 위로 뜨는 힘(kg)
export const GOODS = {
  stone: { w: 1.1, h: .72, m: 1000 }, crate: { w: .8, h: .8, m: 90 }, ball: { w: .8, h: .8, m: 500, round: 1 }, tank: { w: .9, h: 1.35, m: 450, top: .12 },
  sleep: { w: 1.25, h: .74, m: 120, soft: 1 }, ice: { w: 1.1, h: .6, m: 500, f: .03 }, bag: { w: .8, h: .62, m: 300 }, small: { w: .62, h: .62, m: 50 }, float: { w: 1, h: .5, m: 60, lift: 210, f: 1.1 },
};

// 길 모양: 조각 사이를 둥글게 잇고, 울퉁불퉁한 곳에는 혹을 얹는다. x 끊어진 곳, w 약한 다리, c 무너지는 다리에서는 땅이 나뉜다
const GAP = 'xwc';
export function road(level) {
  const holes = [], seg = []; let x = 0, y = 0;
  for (const [w, d, t] of level.road) { seg.push({ x, y, w, d, t }); x += w; y += d; }
  const end = x, last = y, raw = X => { if (X <= 0) return 0; for (const s of seg) if (X <= s.x + s.w) return s.y + s.d * (X - s.x) / s.w; return last; };
  const kind = X => seg.find(s => X >= s.x && X < s.x + s.w);
  const at = X => { let v = 0, n = 0; for (let k = -4; k <= 4; k++) { v += raw(X + k * .22); n++; } v /= n; const s = kind(X); if (s?.t === 'b') { const u = (X - s.x) / s.w, e = Math.min(1, u * 6, (1 - u) * 6); v += e * (level.bump || .2) * (1 - Math.cos((X - s.x) * Math.PI * 2 / 3)) / 2; } return v; };
  for (const s of seg) if (GAP.includes(s.t)) holes.push(Object.assign([s.x, s.x + s.w], { t: s.t }));
  const h = X => { for (const [a, b] of holes) if (X > a - 1.2 && X < b + 1.2) return X <= a ? raw(X) : X >= b ? raw(X) : raw(a) + (raw(b) - raw(a)) * (X - a) / (b - a); return at(X); };
  const runs = []; let cur = null;
  const push = (X, t) => { if (!cur || cur.t !== t) { const p = cur?.pts.at(-1); cur = { t, pts: p ? [p] : [] }; runs.push(cur); } cur.pts.push([X, h(X)]); };
  for (let i = -40; i <= (end + 12) * 4; i++) { const X = i / 4, s = kind(X), t = s?.t || 'g'; if (GAP.includes(t)) { if (cur) { if (cur.pts.at(-1)[0] < s.x) cur.pts.push([s.x, h(s.x)]); cur = null; } continue; } if (!cur && X > 0) { cur = { t, pts: [] }; const o = holes.find(o => o[1] <= X && o[1] > X - .5); if (o && o[1] < X) cur.pts.push([o[1], h(o[1])]); runs.push(cur); } push(X, t); }
  const planks = []; for (const o of holes) if (o.t !== 'x') { const n = Math.round(o[1] - o[0]); for (let i = 0; i < n; i++) { const a = o[0] + (o[1] - o[0]) * i / n, b = o[0] + (o[1] - o[0]) * (i + 1) / n; planks.push({ a, b, ya: h(a), yb: h(b), t: o.t }); } }
  return { h, runs, holes, planks, kind, end, flag: end - 5 };
}

// 짐을 놓을 자리. x 는 뒷바퀴에서 잰 짐 가운데. 아래에 받쳐 주는 것이 없으면 null
export function rest(cargo, load, i, x) {
  const c = cargo[i]; if (x < BED.l + c.w / 2 - .25 || x > BED.r - c.w / 2 + .25) return null;
  x = Math.max(BED.l + c.w / 2, Math.min(BED.r - c.w / 2, x)); let y = BED.y, under = null;
  load.forEach((p, j) => { if (!p || j === i) return; const o = cargo[j]; if (Math.abs(p.x - x) < (o.w + c.w) / 2 - .02 && p.y + o.h > y) { y = p.y + o.h; under = [p, o]; } });
  if (under && (under[1].round || Math.abs(under[0].x - x) > under[1].w / 2 - .05)) return null;
  return y + c.h > BED.y + 2.3 ? null : { x, y };
}
export const goods = level => level.cargo.map(k => ({ k, ...GOODS[k] }));
export const weight = (level, load) => goods(level).reduce((a, c, i) => a + (load[i] ? c.m : 0), 0);
export const ready = (level, load) => level.need ? weight(level, load) >= level.need : load.every(Boolean);

const clamp01 = (v, a, b) => Math.max(a, Math.min(b, v));
export class Drive {
  constructor(level, load) {
    this.level = level; this.road = road(level); this.t = 0; this.fuel = level.fuel; this.stop = 0; this.state = 'go'; this.why = ''; this.events = []; this.slip = 0; this.jolt = 0; this.wait = 0; this.given = !level.drop; this.tank = level.boost || 0; this.burn = 0; this.total = weight(level, load); this.pow = clamp01((CAR.m + this.total) / 2180, .5, 1.25); // 짐이 가벼우면 힘도 줄여 출발하자마자 짐이 날아가지 않게 한다
    const w = this.world = new P.World({ gravity: V(0, -10) }), g = w.createBody();
    for (const r of this.road.runs) g.createFixture(new P.Chain(r.pts.map(p => V(p[0], p[1]))), { friction: MU[r.t] ** 2, userData: 'road' });
    g.createFixture(new P.Edge(V(.9, -1), V(.9, 3)), { friction: 0, userData: 'wall' });
    this.planks = this.road.planks.map((p, i) => ({ ...p, hit: 0, f: g.createFixture(new P.Edge(V(p.a, p.ya), V(p.b, p.yb)), { friction: .81, userData: 'plank' + i }) }));
    for (const [a, b, c] of level.roof || []) { const p = []; for (let X = a; X <= b + .01; X += .5) p.push(V(X, this.road.h(X) + c)); g.createFixture(new P.Chain([V(a, p[0].y + 3), ...p, V(b, p.at(-1).y + 3)]), { friction: .3, userData: 'roof' }); }
    const x0 = START, y0 = R, car = this.car = w.createBody({ type: 'dynamic', position: V(x0, y0), allowSleep: false });
    const box = (l, b, r, t) => new P.Polygon([V(l, b), V(r, b), V(r, t), V(l, t)]), f = { density: 0, friction: .5, userData: 'car' };
    car.createFixture(box(BED.l, .56, BED.r, BED.y), { ...f, friction: .5, userData: 'bed' });
    car.createFixture(box(BED.l - .02, .6, BED.l + .05, BED.y + .1), f);
    car.createFixture(new P.Polygon([V(2.0, .1), V(3.85, .1), V(3.85, .95), V(3.3, 1.2), V(3.0, 2.0), V(2.0, 2.0)]), { ...f, userData: 'cab' });
    car.setMassData({ mass: CAR.m, center: V(CAR.cx, CAR.cy), I: CAR.m * (1.9 + CAR.cx ** 2 + CAR.cy ** 2) });
    this.wheels = [0, BASE].map(dx => { const b = w.createBody({ type: 'dynamic', position: V(x0 + dx, y0), allowSleep: false }); b.createFixture(new P.Circle(R), { density: 55 / (Math.PI * R * R), friction: 1, userData: 'wheel' });
      return { b, j: w.createJoint(new P.WheelJoint({ motorSpeed: 0, maxMotorTorque: 0, enableMotor: true, frequencyHz: 10, dampingRatio: 1.7 }, car, b, b.getPosition(), V(0, 1))) }; });
    this.boxes = goods(level).map((c, i) => { const p = load[i]; if (!p) return null; const b = w.createBody({ type: 'dynamic', position: V(x0 + p.x, y0 + p.y + c.h / 2 + .01), allowSleep: false, angularDamping: c.round ? .4 : 0 }); b.createFixture(c.round ? new P.Circle(c.w / 2) : new P.Box(c.w / 2, c.h / 2), { density: c.m / (c.round ? Math.PI * c.w * c.w / 4 : c.w * c.h), friction: c.f ?? .8, restitution: .02, userData: i }); return { i, b, c, lost: false, off: false }; }).filter(Boolean);
    w.on('begin-contact', k => { const a = k.getFixtureA().getUserData(), b = k.getFixtureB().getUserData(); for (const [p, q] of [[a, b], [b, a]]) { const pl = String(p).startsWith('plank'); if (p === 'road' || pl) { if (typeof q === 'number') { const o = this.boxes.find(z => z.i === q); if (o && !o.lost && !o.off) { o.lost = true; this.events.push(['lost', q]); } } if (q === 'cab') this.hit = true; } if (pl && q === 'wheel') this.planks[+p.slice(5)].hit ||= STEP; if (p === 'roof' && typeof q === 'number') this.scrape = true; } });
    for (let i = 0; i < 40; i++) { this.pedal(0, 1); w.step(STEP, 10, 6); } this.events.length = 0; this.hit = this.scrape = false; this.old = this.boxes.map(o => o.b.getLinearVelocity().clone()); for (const p of this.planks) p.hit = 0;
  }
  get x() { return this.car.getPosition().x; } get speed() { const v = this.car.getLinearVelocity(), a = this.car.getAngle(); return v.x * Math.cos(a) + v.y * Math.sin(a); }
  get kept() { return this.boxes.filter(b => !b.lost).length; }
  pedal(gas, brake) {
    if (this.level.nobrake && this.t > 0) brake = 0;
    this.g = gas ? Math.min(1, (this.g || 0) + .045) : 0; this.k = brake ? Math.min(1, (this.k || .2) + .06) : 0;
    const front = this.level.front, [r, f] = front ? [this.wheels[1], this.wheels[0]] : this.wheels, v = this.speed;
    if (brake) for (const w of this.wheels) { w.j.setMotorSpeed(0); w.j.setMaxMotorTorque(CAR.brake * this.k); }
    else if (gas && this.fuel > 0) { r.j.setMotorSpeed(-CAR.top / R); r.j.setMaxMotorTorque(CAR.torque * this.pow * this.g); f.j.setMaxMotorTorque(0); }
    else for (const w of this.wheels) { w.j.setMotorSpeed(0); w.j.setMaxMotorTorque(Math.abs(v) < .6 && !this.level.nobrake ? CAR.brake : 60); } // 느려지면 저절로 멈춰 서서 뒤로 밀리지 않는다
  }
  // 부스터: 바퀴가 아니라 차를 직접 뒤에서 민다. 그래서 얼음 위나 공중에서도 통한다
  boost() { if (this.state !== 'go' || !this.tank || this.burn > 0) return false; this.tank--; this.burn = CAR.boostT; return true; }
  physics(gas, brake) {
    this.pedal(gas, brake); const v = this.speed;
    for (const { b } of this.wheels) if (this.road.kind(b.getPosition().x)?.t === 's' && b.getPosition().y < this.road.h(b.getPosition().x) + R + .1) { const q = b.getLinearVelocity(), s = Math.hypot(q.x, q.y); if (s > .05) { const F = Math.min(1, s) * CAR.sand * (CAR.m + this.total) * 5; b.applyForceToCenter(V(-q.x / s * F, -q.y / s * F), true); } }
    if (this.burn > 0) { this.burn -= STEP; const a = this.car.getAngle(); if (this.speed < 11) this.car.applyForce(V(Math.cos(a) * CAR.boost, Math.sin(a) * CAR.boost), this.car.getWorldPoint(V(BED.l, .8)), true); }
    for (const o of this.boxes) if (o.c.lift && !o.off) o.b.applyForceToCenter(V(0, o.c.lift * 10), true);
    this.world.step(STEP, 10, 6); return v;
  }
  step(gas, brake) {
    if (this.state !== 'go') { this.physics(0, 1); return; }
    this.physics(gas, brake); this.t += STEP; if (gas && !(brake && !this.level.nobrake)) this.fuel = Math.max(0, this.fuel - STEP);
    const a = this.car.getAngle(), p = this.car.getPosition(), v = this.speed, w = this.wheels[this.level.front ? 1 : 0].b.getAngularVelocity(); this.slip = gas ? Math.max(0, -w * R - v) : 0;
    const fail = why => { this.state = 'fail'; this.why = why; };
    // 다리: 약한 다리는 너무 무거우면 한꺼번에, 무너지는 다리는 밟은 널빤지가 잠시 뒤에 떨어진다
    for (const pl of this.planks) { if (!pl.hit || pl.gone) continue; pl.hit += STEP; if (pl.t === 'c' ? pl.hit > .75 : this.total > this.level.max && pl.hit > .25) for (const z of pl.t === 'c' ? [pl] : this.planks) if (!z.gone) { z.gone = true; z.f.getBody().destroyFixture(z.f); this.events.push(['plank', z]); this.broke = pl.t; } }
    // 자는 몬스터: 한순간에 빠르기가 확 바뀌면 깬다
    this.boxes.forEach((o, i) => { const q = o.b.getLinearVelocity(), z = this.old[i], j = Math.hypot(q.x - z.x, q.y - z.y + 10 * STEP); if (o.c.soft && this.t > .3 && !o.off) { this.jolt = Math.max(this.jolt * .97, j); this.peak = Math.max(this.peak || 0, j); if (j > (this.level.soft || .9)) this.woke = true; } z.set(q); });
    if (this.woke) return fail('woke');
    for (const { b } of this.wheels) { const q = b.getPosition(); if (this.road.holes.some(h => q.x > h[0] && q.x < h[1] && q.y < this.road.h(q.x) + .1)) return fail(this.broke === 'w' ? 'heavy' : this.broke === 'c' ? 'slow' : 'hole'); }
    if (Math.abs(a) > 1.35 || (this.hit && Math.abs(a) > .9)) return fail(a > 0 ? 'back' : 'front');
    this.rear = a - Math.atan2(this.road.h(p.x + BASE) - this.road.h(p.x), BASE) > .45 && Math.abs(v) < 1 ? (this.rear || 0) + STEP : 0; if (this.rear > 1) return fail('back'); // 꽁무니가 땅에 닿은 채 서 버림
    for (const o of this.boxes) { const z = o.b.getPosition(); if (!o.lost && Math.hypot(z.x - p.x - 1, z.y - p.y - 1) > 4) { o.lost = true; this.events.push(['lost', o.i]); if (o.c.lift) this.flew = true; } } // 트럭에서 멀리 떨어지거나 날아간 짐
    if (this.kept < this.boxes.length) return fail(this.scrape ? 'roof' : this.flew ? 'flew' : 'lost');
    this.stop = Math.abs(v) < .12 && this.fuel <= 0 ? this.stop + STEP : 0; if (this.stop > 1.2) return fail('fuel');
    // 내려 주는 곳: 칸 안에 멈추면 그 짐을 내린다
    if (!this.given) { const d = this.level.drop, c = p.x + 1.4; this.wait = Math.abs(v) < .25 && c > d.x && c < d.x + d.w ? this.wait + STEP : 0; if (this.wait > .5) { const o = this.boxes.find(z => z.i === d.i); this.given = true; this.boxes = this.boxes.filter(z => z !== o); this.old = this.boxes.map(z => z.b.getLinearVelocity().clone()); this.total -= o.c.m; this.events.push(['give', o.i, o.b.getPosition().clone()]); this.world.destroyBody(o.b); } }
    if (p.x + 3 > this.road.flag) { if (!this.given) return fail('skip'); this.state = 'win'; }
  }
  stars() { return this.state !== 'win' ? 0 : 1 + this.level.save.filter(v => this.fuel >= this.level.fuel * v).length; }
}
