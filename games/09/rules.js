// 험지 주행의 움직임. 화면 없이도 돌아서 점검 도구가 같은 규칙으로 계산한다. 1초에 60번 같은 크기로만 나아가 결과가 늘 같다
import * as P from '../../vendor/planck/planck.min.js';
const V = (x, y) => new P.Vec2(x, y);
export const STEP = 1 / 60, R = .44, BASE = 2.9, BED = { l: -1.08, r: 1.98, y: .76 }, MU = { g: .95, i: .25, b: .9, h: .95 };
export const CAR = { m: 1000, cx: 1.65, cy: .45, top: 8.5, torque: 5700, brake: 4200, back: 2.6 };

// 길 모양: 조각 사이를 둥글게 잇고, 울퉁불퉁한 곳에는 혹을 얹는다. 끊어진 곳에서는 선이 나뉜다
export function road(level) {
  const pts = [], holes = []; let x = 0, y = 0; const seg = [];
  for (const [w, d, t] of level.road) { seg.push({ x, y, w, d, t }); x += w; y += d; }
  const end = x, last = y, raw = X => { if (X <= 0) return 0; for (const s of seg) if (X <= s.x + s.w) return s.y + s.d * (X - s.x) / s.w; return last; };
  const at = X => { let v = 0, n = 0; for (let k = -4; k <= 4; k++) { v += raw(X + k * .22); n++; } v /= n; const s = kind(X); if (s?.t === 'b') { const u = (X - s.x) / s.w, e = Math.min(1, u * 6, (1 - u) * 6); v += e * (level.bump || .2) * (1 - Math.cos((X - s.x) * Math.PI * 2 / 3)) / 2; } return v; };
  const kind = X => seg.find(s => X >= s.x && X < s.x + s.w);
  for (const s of seg) if (s.t === 'x') holes.push([s.x, s.x + s.w]);
  // 끊어진 곳의 양쪽 끝은 둥글리지 않는다
  const h = X => { for (const [a, b] of holes) if (X > a - 1.2 && X < b + 1.2) return X <= (a + b) / 2 ? raw(Math.min(X, a)) : raw(Math.max(X, b)); return at(X); };
  const runs = []; let cur = null;
  const push = (X, t) => { if (!cur || cur.t !== t) { const p = cur?.pts.at(-1); cur = { t, pts: p ? [p] : [] }; runs.push(cur); } cur.pts.push([X, h(X)]); };
  for (let i = -40; i <= (end + 12) * 4; i++) { const X = i / 4, s = kind(X), t = s?.t || 'g'; if (t === 'x') { if (cur) { cur.pts.push([s.x, h(s.x)]); cur = null; } continue; } if (!cur && X > 0) { cur = { t, pts: [] }; const o = holes.find(o => o[1] <= X && o[1] > X - .5); if (o) cur.pts.push([o[1], h(o[1] + .001)]); runs.push(cur); } push(X, t); }
  return { h, runs, holes, kind, end, flag: end - 5 };
}

// 짐을 놓을 자리. x 는 뒷바퀴에서 잰 짐 가운데. 아래에 받쳐 주는 것이 없으면 null
export function rest(cargo, load, i, x) {
  const c = cargo[i]; if (x < BED.l + c.w / 2 - .25 || x > BED.r - c.w / 2 + .25) return null;
  x = Math.max(BED.l + c.w / 2, Math.min(BED.r - c.w / 2, x)); let y = BED.y, under = null;
  load.forEach((p, j) => { if (!p || j === i) return; const o = cargo[j]; if (Math.abs(p.x - x) < (o.w + c.w) / 2 - .02 && p.y + o.h > y) { y = p.y + o.h; under = [p, o]; } });
  if (under && Math.abs(under[0].x - x) > under[1].w / 2 - .05) return null;
  return y + c.h > BED.y + 2.3 ? null : { x, y };
}

export class Drive {
  constructor(level, load) {
    this.level = level; this.road = road(level); this.t = 0; this.fuel = level.fuel; this.stop = 0; this.state = 'go'; this.why = ''; this.events = []; this.air = 0; this.slip = 0;
    const w = this.world = new P.World({ gravity: V(0, -10) }), g = w.createBody();
    for (const r of this.road.runs) g.createFixture(new P.Chain(r.pts.map(p => V(p[0], p[1]))), { friction: MU[r.t] ** 2, userData: 'road' });
    g.createFixture(new P.Edge(V(.9, -1), V(.9, 3)), { friction: 0, userData: 'wall' });
    const x0 = 2.2, y0 = R;
    const car = this.car = w.createBody({ type: 'dynamic', position: V(x0, y0), allowSleep: false });
    const box = (l, b, r, t) => new P.Polygon([V(l, b), V(r, b), V(r, t), V(l, t)]), f = { density: 0, friction: .5, userData: 'car' };
    car.createFixture(box(BED.l, .56, BED.r, BED.y), { ...f, friction: .42, userData: 'bed' });
    car.createFixture(box(BED.l - .02, .6, BED.l + .05, BED.y + .1), f);
    car.createFixture(new P.Polygon([V(2.0, .1), V(3.85, .1), V(3.85, .95), V(3.3, 1.2), V(3.0, 2.0), V(2.0, 2.0)]), { ...f, userData: 'cab' });
    car.setMassData({ mass: CAR.m, center: V(CAR.cx, CAR.cy), I: CAR.m * (1.9 + CAR.cx ** 2 + CAR.cy ** 2) });
    this.wheels = [0, BASE].map((dx, i) => { const b = w.createBody({ type: 'dynamic', position: V(x0 + dx, y0), allowSleep: false }); b.createFixture(new P.Circle(R), { density: 55 / (Math.PI * R * R), friction: 1, userData: 'wheel' });
      const j = w.createJoint(new P.WheelJoint({ motorSpeed: 0, maxMotorTorque: 0, enableMotor: true, frequencyHz: 10, dampingRatio: 1.7 }, car, b, b.getPosition(), V(0, 1))); return { b, j }; });
    this.boxes = level.cargo.map((c, i) => { const p = load[i], b = w.createBody({ type: 'dynamic', position: V(x0 + p.x, y0 + p.y + c.h / 2 + .01), allowSleep: false }); b.createFixture(new P.Box(c.w / 2, c.h / 2), { density: c.m / (c.w * c.h), friction: .8, restitution: .02, userData: i }); return { b, c, lost: false }; });
    w.on('begin-contact', k => { const a = k.getFixtureA().getUserData(), b = k.getFixtureB().getUserData(); for (const [p, q] of [[a, b], [b, a]]) if (p === 'road') { if (typeof q === 'number' && !this.boxes[q].lost) { this.boxes[q].lost = true; this.events.push(['lost', q]); } if (q === 'cab') this.hit = true; } });
    for (let i = 0; i < 40; i++) { this.pedal(0, 1); w.step(STEP, 10, 6); } this.events.length = 0; this.hit = false; this.dist = 0;
  }
  get x() { return this.car.getPosition().x; } get speed() { const v = this.car.getLinearVelocity(), a = this.car.getAngle(); return v.x * Math.cos(a) + v.y * Math.sin(a); }
  get kept() { return this.boxes.filter(b => !b.lost).length; }
  pedal(gas, brake) {
    this.g = gas ? Math.min(1, (this.g || 0) + .045) : 0; this.k = brake ? Math.min(1, (this.k || .2) + .06) : 0;
    const [r, f] = this.wheels, v = this.speed; this.back = brake && v < .4 && !gas && this.t > .5 ? 1 : 0;
    if (this.back) { r.j.setMotorSpeed(CAR.back / R); r.j.setMaxMotorTorque(CAR.torque * .6); f.j.setMaxMotorTorque(0); }
    else if (brake) for (const w of this.wheels) { w.j.setMotorSpeed(0); w.j.setMaxMotorTorque(CAR.brake * this.k); }
    else if (gas && this.fuel > 0) { r.j.setMotorSpeed(-CAR.top / R); r.j.setMaxMotorTorque(CAR.torque * this.g); f.j.setMaxMotorTorque(0); }
    else for (const w of this.wheels) { w.j.setMotorSpeed(0); w.j.setMaxMotorTorque(Math.abs(v) < .6 ? CAR.brake : 60); } // 느려지면 저절로 멈춰 서서 뒤로 밀리지 않는다
  }
  step(gas, brake) {
    if (this.state !== 'go') { this.pedal(0, 1); this.world.step(STEP, 10, 6); return; }
    this.pedal(gas, brake); this.world.step(STEP, 10, 6); this.t += STEP;
    if ((gas && !brake) || this.back) this.fuel = Math.max(0, this.fuel - STEP);
    const a = this.car.getAngle(), p = this.car.getPosition(), v = this.speed, w = this.wheels[0].b.getAngularVelocity(); this.slip = gas ? Math.max(0, -w * R - v) : 0;
    const fail = why => { this.state = 'fail'; this.why = why; };
    for (const { b } of this.wheels) { const q = b.getPosition(); if (this.road.holes.some(h => q.x > h[0] && q.x < h[1] && q.y < this.road.h(q.x) + .1)) return fail('hole'); }
    if (Math.abs(a) > 1.35 || (this.hit && Math.abs(a) > .9)) return fail(a > 0 ? 'back' : 'front');
    this.rear = a - Math.atan2(this.road.h(p.x + BASE) - this.road.h(p.x), BASE) > .45 && Math.abs(v) < 1 ? (this.rear || 0) + STEP : 0; if (this.rear > 1) return fail('back'); // 꽁무니가 땅에 닿은 채 서 버림
    if (this.kept < this.boxes.length) return fail('lost');
    this.stop = Math.abs(v) < .12 && (this.fuel <= 0) ? this.stop + STEP : 0; if (this.stop > 1.2) return fail('fuel');
    if (p.x + 3 > this.road.flag) { this.state = 'win'; }
  }
  stars() { return this.state !== 'win' ? 0 : 1 + this.level.save.filter(v => this.fuel >= this.level.fuel * v).length; }
}
