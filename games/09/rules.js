// 세대 진화 생존의 움직임 계산. 화면과 떨어져 있어 tools/check-evolve.mjs 가 그대로 돌려 본다
// 같은 단계, 같은 철에는 천적과 먹이가 늘 같은 때 같은 자리에서 나온다(다시 해도 뽑기가 아님)
export const W = 1280, H = 720, LONG = 25, NEED = 6, CAP = 40, HP = 3;
const R = 24, BIGR = 34, SR = 17, BR = 36, TAIL = 78, SWEEP = 112; // SWEEP: 한 번 휘둘러 둘레의 작은 천적을 모두 날린다(quick 단계)
export const SKIN = ['green', 'white', 'sand'];
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
// 새끼: '+fur' 는 털이 생김, '-fur' 는 털이 없어짐. 몸빛은 하나만 가진다
export function child(tr, c) { const k = c.slice(1); if (c[0] === '-') return tr.filter(x => x !== k); if (SKIN.includes(k)) return [...tr.filter(x => !SKIN.includes(x)), k]; return tr.includes(k) ? tr : [...tr, k]; }
// 먹은 수로 태어나는 새끼 수
export const litter = eat => eat >= NEED ? 3 : eat >= NEED / 2 ? 2 : 1;

// 한 철. s: 철 자료, tr: 특징, seed, size: 화면 모양에 따라 넓어진 마당
export class Season {
  constructor(s, tr, seed, size = { w: W, h: H }, mir = 0) {
    this.s = s; this.mir = mir; this.tr = tr; this.w = size.w; this.h = size.h; this.ox = (size.w - W) / 2; this.oy = (size.h - H) / 2; this.t = 0; this.long = s.long || LONG;
    const r = this.r = rng(seed); this.rf = rng(seed + 9); this.rw = rng(seed + 77);
    const has = k => tr.includes(k); this.big = has('big'); this.fur = has('fur'); this.thorn = has('thorn'); this.hid = !this.big && !!s.ground && has(s.ground); this.neck = has('neck'); this.web = has('web'); this.eyes = has('eyes');
    this.rad = this.big ? BIGR : R; this.speed = 165 * (has('legs') ? 1.35 : 1) * (this.thorn ? .86 : 1) * (this.big ? .92 : 1);
    this.quick = s.quick; this.chill = 0; this.drain = (s.drain || 3.2) + tr.filter(x => !SKIN.includes(x)).length * (s.quick ? .35 : .9) + (this.big ? 1.2 : 0); this.bad = s.cold && !this.fur ? 'cold' : s.heat && this.fur ? 'heat' : ''; if (this.bad) this.drain *= 2.3;
    this.x = size.w / 2; this.y = size.h / 2; this.vx = this.vy = 0; this.hp = HP; this.en = s.quick ? 42 : 55; this.eat = 0; this.prey = 0; this.bit = 0; this.inv = 0; this.tail = 0; this.still = 0; this.sweep = 0; this.out = 0; this.over = ''; this.food = []; this.foes = []; this.ev = []; this.cf = this.cs = this.cb = 0; this.id = 0;
    this.shut = size.shut || []; // 조이스틱과 배고픔 막대가 덮는 네모들. 여기에는 열매가 나지 않는다
    for (let i = 0; i < (s.food ?? .9) * 7; i++) this.grow();
    if (s.quick) for (let i = 0; i < s.small * 1.5; i++) this.come('s');
  }
  grow() { const f = this.rf, s = this.s, tall = f() < (s.tall || 0), x = s.water && f() < .8 ? W / 2 - 230 + f() * 460 : 70 + f() * (W - 140), y = 120 + f() * (H - 210); let X = (this.mir ? W - x : x) + this.ox; const Y = y + this.oy; if (this.shut.some(([a, b, c, d]) => X > a - 25 && X < c + 25 && Y > b - 25 && Y < d + 35)) X = this.w - X; if (this.shut.some(([a, b, c, d]) => X > a - 25 && X < c + 25 && Y > b - 25 && Y < d + 35)) X = this.w / 2; this.food.push({ id: this.id++, x: X, y: Y, tall, t: this.t }); }
  come(k) { const a = this.r(), b = this.r(), p = a < .32 ? [-30, b * this.h] : a < .64 ? [this.w + 30, b * this.h] : a < .82 ? [b * this.w, -30] : [b * this.w, this.h + 30]; if (this.mir) p[0] = this.w - p[0]; this.foes.push({ id: this.id++, k, x: p[0], y: p[1], r: k === 's' ? SR : BR, st: 'walk', t: 0, a: Math.atan2(this.h / 2 - p[1], this.w / 2 - p[0]), fx: 1 }); }
  // 전체화면을 켜고 끄면 마당이 넓어지거나 좁아진다. 모두 가운데를 기준으로 옮긴다
  resize(w, h) { const dx = (w - this.w) / 2, dy = (h - this.h) / 2; if (!dx && !dy) return; this.w = w; this.h = h; this.ox += dx; this.oy += dy; for (const o of [this, ...this.food, ...this.foes]) { o.x += dx; o.y += dy; } }
  wet(x) { return this.s.water && Math.abs(x - this.w / 2) < 260; }
  // dir: 움직일 방향(라디안), 없으면 null. 힘 pow 0~1
  step(dt, dir, pow = 1) {
    if (this.over) return; const s = this.s; this.t += dt;
    this.cf += (s.food ?? .9) * dt; while (this.cf > 1) { this.cf--; if (this.food.length < 14) this.grow(); }
    this.cs += (s.small || 0) * dt; while (this.cs > 1) { this.cs--; if (this.foes.length < CAP) this.come('s'); } // 넘치는 천적은 쌓아 두지 않고 버린다
    this.cb += (s.large || 0) * dt; while (this.cb > 1) { this.cb--; if (this.foes.length < CAP && this.foes.filter(e => e.k === 'b').length < 9) this.come('b'); }
    if (this.quick && this.bad === 'cold') this.chill = Math.min(1, this.chill + dt / 7); // 털이 없으면 몸이 얼어 가며 느려진다
    const v = dir === null ? 0 : this.speed * (1 - .6 * this.chill) * pow * (this.wet(this.x) && !this.web ? .4 : 1), q = Math.min(1, dt * 14), tx = dir === null ? 0 : Math.cos(dir) * v, ty = dir === null ? 0 : Math.sin(dir) * v;
    this.vx += (tx - this.vx) * q; this.vy += (ty - this.vy) * q; this.x = clamp(this.x + this.vx * dt, this.rad, this.w - this.rad); this.y = clamp(this.y + this.vy * dt, this.rad + 40, this.h - this.rad); this.still = hyp(this.vx, this.vy) < 25 ? this.still + dt : 0;
    for (let i = this.food.length; i--;) { const f = this.food[i]; if (f.tall && !this.neck) continue; if (hyp(f.x - this.x, f.y - clamp(f.y, this.y - (this.big ? 80 : 50), this.y)) < this.rad + 22) { this.food.splice(i, 1); this.eat++; this.en = Math.min(100, this.en + 9); this.ev.push(['eat', f.x, f.y]); } }
    this.tail -= dt; this.sweep -= dt; this.inv -= dt; let swing = this.tail <= 0 && !this.big;
    for (let i = this.foes.length; i--;) {
      const e = this.foes[i], dx = this.x - e.x, dy = this.y - e.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d; let vx = 0, vy = 0; e.t += dt;
      if (e.k === 's') {
        if (this.big && d < 150) { vx = -ux * 74; vy = -uy * 74; e.st = 'flee'; } else { const go = this.hid && d > 150 ? 40 : s.rush || 92; vx = ux * go; vy = uy * go; e.st = 'walk'; }
        if (this.quick ? d < SWEEP && (this.tail <= 0 && !this.big || this.sweep > 0) : swing && d < TAIL) { if (this.quick) { if (this.tail <= 0) { this.tail = 1; this.sweep = .12; } this.out++; } else this.tail = 1.1; swing = false; this.foes.splice(i, 1); this.ev.push(['whip', e.x, e.y, ux, uy]); continue; }
      } else {
        // 큰 천적: 어슬렁거리다 알아채면 몸을 낮추고(0.45초) 똑바로 달려든 뒤 쉰다. 숨은 몸은 가까이 와야 알아채고, 가만히 있으면 거의 못 알아챈다
        const notice = this.hid ? this.still > .25 ? 46 : 175 : 400;
        if (e.st === 'walk') { e.a += (this.rw() - .5) * 5 * dt; if (e.x < 60 && Math.cos(e.a) < 0 || e.x > this.w - 60 && Math.cos(e.a) > 0) e.a = Math.PI - e.a; if (e.y < 90 && Math.sin(e.a) < 0 || e.y > this.h - 50 && Math.sin(e.a) > 0) e.a = -e.a; vx = Math.cos(e.a) * 72; vy = Math.sin(e.a) * 72; if (d < notice && e.t > .5) { e.st = 'crouch'; e.t = 0; this.ev.push(['spot', e.x, e.y]); } else if (this.hid && d < 170 && e.t > 2.5) { e.st = 'look'; e.t = 0; } }
        else if (e.st === 'look') { if (d < notice) { e.st = 'crouch'; e.t = 0; this.ev.push(['spot', e.x, e.y]); } else if (e.t > 1.1) { e.st = 'walk'; e.t = 0; e.a = Math.atan2(-dy, -dx) + (this.rw() - .5); } }
        else if (e.st === 'crouch') { e.a = Math.atan2(dy, dx); if (e.t > .45) { e.st = 'run'; e.t = 0; } }
        else if (e.st === 'run') { const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - e.a), Math.cos(Math.atan2(dy, dx) - e.a)); e.a += clamp(turn, -1.1 * dt, 1.1 * dt); vx = Math.cos(e.a) * 265; vy = Math.sin(e.a) * 265; if (e.t > 1.5) { e.st = 'rest'; e.t = 0; } }
        else if (e.t > 1.7) { e.st = 'walk'; e.t = 0; e.a = this.rw() * 6.28; }
      }
      e.x += vx * dt; e.y += vy * dt; if (e.k === 'b' && e.st === 'run') { e.x = clamp(e.x, 20, this.w - 20); e.y = clamp(e.y, 50, this.h - 20); } if (Math.abs(vx) > 8) e.fx = vx < 0 ? -1 : 1; else if (e.st === 'crouch') e.fx = dx < 0 ? -1 : 1;
      if (hyp(this.x - e.x, this.y - e.y) < e.r + this.rad - 6) {
        if (e.k === 's' && this.big) { this.foes.splice(i, 1); this.prey++; this.eat += .5; this.en = Math.min(100, this.en + 7); this.ev.push(['gulp', e.x, e.y]); continue; }
        if (this.quick && e.k === 's' && this.thorn) { this.foes.splice(i, 1); this.out++; this.ev.push(['whip', e.x, e.y, ux, uy, 1]); continue; } // 가시에 닿은 작은 천적은 튕겨 나간다
        if (this.inv <= 0 && !(e.k === 'b' && (e.st === 'rest' || e.st === 'look'))) { this.hp -= this.thorn ? .5 : 1; this.inv = 1.1; if (e.k === 'b') this.bit++; this.ev.push(['hurt', this.x, this.y]); if (e.k === 's') { this.foes.splice(i, 1); this.ev.push(['whip', e.x, e.y, ux, uy]); continue; } if (this.thorn) { e.x -= ux * 90; e.y -= uy * 90; } e.st = 'rest'; e.t = 0; }
      }
    }
    for (let i = 0; i < this.foes.length; i++) for (let j = i + 1; j < this.foes.length; j++) { const a = this.foes[i], b = this.foes[j], dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * .9; if (Math.abs(dx) < m && Math.abs(dy) < m) { const d = hyp(dx, dy) || 1; if (d < m) { const p = (m - d) * .25; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } } } // 겹쳐 서지 않게
    this.en -= this.drain * dt; if (this.hp <= 0) this.over = 'bit'; else if (this.en <= 0) this.over = 'hungry'; else if (this.t >= this.long) this.over = 'live';
  }
}

// 스스로 움직이는 손: 점검 도구와 시작 장면의 예시가 쓴다. kind: play 먹으며 피하기, flee 피하기만, still 가만히
export function pilot(w, { kind = 'play', noise = .5, r = Math.random } = {}) {
  if (kind === 'still') return null; if (w.hid && w.en > 22 && kind === 'play' && w.foes.some(e => e.k === 'b' && e.st !== 'rest' && Math.hypot(e.x - w.x, e.y - w.y) < 230) && !w.foes.some(e => (e.st === 'run' || e.st === 'crouch') && Math.hypot(e.x - w.x, e.y - w.y) < 330)) return null;
  const see = w.s.dark && !w.eyes ? 130 : 2000; let bs = -1e9, dir = 0;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, nx = w.x + Math.cos(a) * 75, ny = w.y + Math.sin(a) * 75; let s = r() * noise; if (nx < 50 || ny < 90 || nx > w.w - 50 || ny > w.h - 50) s -= 3;
    if (kind !== 'flee') { let b = 0; for (const f of w.food) { if (f.tall && !w.neck || hyp(f.x - w.x, f.y - w.y) > see) continue; b = Math.max(b, 130 / (hyp(f.x - nx, f.y - ny) + 30) * (w.wet(f.x) && !w.web ? .4 : 1)); } s += b * (w.en < 40 ? 1.6 : 1); }
    let prey = 0; for (const e of w.foes) { const d0 = hyp(e.x - w.x, e.y - w.y); if (d0 > Math.min(see + 60, 280) && !(w.big && e.k === 's')) continue; const d = Math.max(0, hyp(e.x - nx, e.y - ny) - e.r - w.rad); if (e.k === 's' && w.big) { if (d0 < see) prey = Math.max(prey, 150 / (d + 45)); continue; } s -= (e.k === 'b' ? e.st === 'rest' ? 30 : 170 : 60) / (d + 35); }
    s += prey; if (s > bs) { bs = s; dir = a; }
  }
  return dir;
}

/* 11단계: 내가 천적. 하루에 정해진 수만큼 벌레를 잡으면 밤이 지나고, 남은 벌레마다 저를 닮은 새끼가 태어난다 */
export const BUGS = 24, CATCH = 12;
export class Bugs {
  constructor(l, seed, size = { w: W, h: H }) { this.l = l; this.r = rng(seed); this.w = size.w; this.h = size.h; this.ox = (size.w - W) / 2; this.oy = (size.h - H) / 2; this.day = 0; this.miss = 0; this.id = 0; this.list = []; for (const c of l.first) this.add(c); this.left = CATCH; this.t = 0; this.time = l.time; this.hawk = l.hawk; this.swoop = null; this.ev = []; }
  resize(w, h) { const dx = (w - this.w) / 2, dy = (h - this.h) / 2; this.w = w; this.h = h; this.ox += dx; this.oy += dy; for (const b of this.list) { b.x += dx; b.y += dy; } }
  place() { let b, best = -1; for (let i = 0; i < 14; i++) { const p = [90 + this.r() * (W - 180) + this.ox, 130 + this.r() * (H - 240) + this.oy], d = Math.min(...this.list.map(q => hyp(q.x - p[0], q.y - p[1])), 999); if (d > best) { best = d; b = p; } } return b; }
  add(c, baby) { const [x, y] = this.place(); this.list.push({ id: this.id++, c, x, y, a: this.r() * 6.28, go: this.r() * 3, baby }); }
  get ground() { return this.l.grounds[Math.min(this.day, this.l.grounds.length - 1)]; }
  count(c) { return this.list.filter(b => b.c === c).length; }
  // 매는 정해진 틈마다 눈에 띄는 벌레부터 노린다. 1초 전에 그림자가 보인다
  step(dt) { this.t += dt; this.time -= dt; this.hawk -= dt; if (!this.swoop && this.hawk < 1 && this.left > 0) { const seen = this.list.filter(b => b.c !== this.ground), from = seen.filter(b => b.c === this.l.want).length ? seen.filter(b => b.c === this.l.want) : seen.length ? seen : this.list; this.swoop = from[this.r() * from.length | 0]; }
    if (this.swoop && this.hawk <= 0) { const i = this.list.indexOf(this.swoop); if (i >= 0) { this.list.splice(i, 1); this.left--; this.ev.push(['hawk', this.swoop.x, this.swoop.y]); } this.swoop = null; this.hawk = this.l.hawk; }
    for (const b of this.list) { b.go -= dt; if (b.go < -1.1) { b.go = 1.5 + this.r() * 3; b.a += (this.r() - .5) * 2.4; } b.move = b.go < 0; if (b.move) { b.x += Math.cos(b.a) * 34 * dt; b.y += Math.sin(b.a) * 34 * dt; if (b.x < this.ox + 60 || b.x > this.ox + W - 60) b.a = Math.PI - b.a; if (b.y < this.oy + 120 || b.y > this.oy + H - 70) b.a = -b.a; b.x = clamp(b.x, this.ox + 58, this.ox + W - 58); b.y = clamp(b.y, this.oy + 118, this.oy + H - 68); } } }
  tap(x, y, reach = 44) { let m = null, d = reach; for (const b of this.list) { const q = hyp(b.x - x, b.y - y); if (q < d) { d = q; m = b; } } if (!m) { this.miss++; this.time -= 1; return null; } this.list.splice(this.list.indexOf(m), 1); this.left--; return m; }
  get done() { return this.left <= 0 || this.time <= 0; }
  // 밤: 남은 벌레가 차례로 저를 닮은 새끼를 낳아 다시 24마리가 된다
  night() { const was = this.list.map(b => b.c), born = []; for (let i = 0; this.list.length < BUGS && was.length; i++) { const c = was[i % was.length]; this.add(c, 1); born.push(c); } this.day++; this.left = CATCH; this.time = this.l.time; this.hawk = this.l.hawk; this.swoop = null; return born; }
}
