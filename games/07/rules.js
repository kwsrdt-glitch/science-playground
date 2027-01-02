// 물 움직임. 판은 960×540, 단계 자료는 80×45 칸(한 칸 12), 흙을 파는 칸은 그 절반(6)이다
// 물방울 상태 s: 0 물, 1 수증기, 2 얼음. m: 1 흙탕물(끓으면 흙은 남고 깨끗한 수증기만 오른다)
// 뜨거운 돌은 한 단계 데우고(얼음→물→수증기) 찬 돌은 한 단계 식힌다(수증기→물→얼음)
export const W = 960, H = 540, U = 12, C = 6, GW = 160, GH = 90, R = 5.5, DIG = 19;
export const AIR = 0, DIRT = 1, ROCK = 2, HOT = 3, COLD = 4, EDGE = 5, GATE = 6;
const N = 420, NEAR = 20, BW = 52, BH = 34, BOIL = 8, WET = 12, FREEZE = 15, LIFE = 540, SHUT = 240, SKY = 74; // LIFE: 수증기는 찬 돌에 닿지 않아도 9초쯤 지나면 식는다
const F = () => new Float32Array(N), I = () => new Int32Array(N), head = new Int32Array(BW * BH), nx = I(), bin = I(), ox = F(), oy = F(), ni = new Int32Array(64), nq = new Float32Array(64);
export class Sim {
  constructor(l) {
    this.l = l; const g = this.g = new Uint8Array(GW * GH).fill(DIRT), put = (t, [x, y, w, h]) => { for (let j = Math.round(y * 2); j < (y + h) * 2; j++) for (let i = Math.round(x * 2); i < (x + w) * 2; i++) if (i >= 0 && j >= 0 && i < GW && j < GH) g[j * GW + i] = t; };
    put(EDGE, [0, 0, 80, 8]); put(ROCK, [0, 8, 2, 37]); put(ROCK, [78, 8, 2, 37]); put(ROCK, [0, 40, 80, 5]);
    for (const a of l.rock) put(ROCK, a); for (const a of [...l.air, ...l.pool]) put(AIR, a); for (const a of l.hot) put(HOT, a); for (const a of l.cold) put(COLD, a);
    this.btn = 0; this.shut = 0; this.flew = 0; if (l.gate) this.lid(0);
    if (l.tub) { const [x, y] = l.tub; put(AIR, [x, y - 2, 10, 10]); put(EDGE, [x - 1, y + 4, 1, 5]); put(EDGE, [x + 10, y + 4, 1, 5]); put(EDGE, [x - 1, y + 8, 12, 1]); }
    this.x = F(); this.y = F(); this.vx = F(); this.vy = F(); this.s = new Uint8Array(N); this.m = new Uint8Array(N); this.c = new Int16Array(N); this.a = new Int16Array(N); this.n = 0; this.t = 0; this.got = 0; this.bad = 0; this.dug = 0; this.ev = [];
    this.iced = 0; this.boiled = 0; this.cooled = 0; this.lost = 0;
    for (const [x, y, w, h, m, gas] of l.pool) for (let b = y * U + 6, z = l.gap || 10.5; b < (y + h) * U - 3; b += z) for (let k = 0; ; k++) { const d = z * (k + .5); if (d > w * U / 2 - 4) break; for (const a of [(x + w / 2) * U - d, (x + w / 2) * U + d]) if (this.n < N) { const i = this.n++; this.x[i] = a; this.y[i] = b; this.m[i] = m ? 1 : 0; this.s[i] = gas ? 1 : 0; } }
    this.all = this.n;
  }
  at(i, j) { return i < 0 || i >= GW || j < 0 ? ROCK : j >= GH ? AIR : this.g[j * GW + i]; }
  // 흙 파기(판 좌표). 새로 판 칸 수를 돌려준다
  dig(x0, y0, x1, y1) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4)), was = this.dug; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; for (let j = Math.floor((y - DIG) / C); j <= (y + DIG) / C; j++) for (let i = Math.floor((x - DIG) / C); i <= (x + DIG) / C; i++) if (i >= 0 && j >= 0 && i < GW && j < GH && this.g[j * GW + i] === DIRT && Math.hypot(i * C + 3 - x, j * C + 3 - y) < DIG) { this.g[j * GW + i] = AIR; this.dug++; } } return this.dug - was; }
  // 단추에 물이 차면 굴뚝 뚜껑이 옆에서 미끄러져 나와 닫힌다(한 번 닫히면 그대로). k 는 0 열림, 1 닫힘
  lid(k) { const [x, y, w, h] = this.l.gate, g = this.g, a = Math.round((x - w * (1 - k)) * 2); for (let j = y * 2; j < (y + h) * 2; j++) for (let i = (x - w) * 2; i < (x + w) * 2; i++) g[j * GW + i] = i >= a && i < a + w * 2 ? GATE : i < x * 2 ? ROCK : AIR; }
  inCup(i) { const b = this.l.btn; return b && this.s[i] === 0 && this.x[i] > b[0] * U && this.x[i] < (b[0] + b[2]) * U && this.y[i] > b[1] * U && this.y[i] < (b[1] + b[3]) * U; }
  press() { if (this.btn < this.l.press) { let k = 0; for (let i = 0; i < this.n; i++) if (this.inCup(i)) k++; this.btn = k; if (k >= this.l.press) this.ev.push(['click', 0, 0]); return; }
    if (this.shut >= 1) return; const [x, y, w, h] = this.l.gate; this.shut = Math.min(1, this.shut + 1 / SHUT); this.lid(this.shut); for (let i = 0; i < this.n; i++) if (this.at(this.x[i] / C | 0, this.y[i] / C | 0) === GATE) { this.y[i] = (y + h) * U + R; this.vy[i] = 0; } }
  kill(i) { const e = --this.n; for (const a of [this.x, this.y, this.vx, this.vy, this.s, this.m, this.c, this.a]) a[i] = a[e]; }
  step() {
    const { x, y, vx, vy, s, c, m } = this, t = ++this.t; let n = this.n;
    for (let i = 0; i < n; i++) { ox[i] = x[i]; oy[i] = y[i]; if (s[i] === 2) { vx[i] = vy[i] = 0; continue; } if (s[i] === 1) { vy[i] = (vy[i] - .07) * .96; vx[i] = vx[i] * .96 + .05 * Math.sin(i * 2.4 + t * .05); } else vy[i] += .28; const v = Math.hypot(vx[i], vy[i]); if (v > 8) { vx[i] *= 8 / v; vy[i] *= 8 / v; } x[i] += vx[i]; y[i] += vy[i]; }
    head.fill(-1); for (let i = 0; i < n; i++) { const k = Math.min(BW - 1, Math.max(0, (x[i] / NEAR | 0) + 1)) + BW * Math.min(BH - 1, Math.max(0, (y[i] / NEAR | 0) + 1)); bin[i] = k; nx[i] = head[k]; head[k] = i; }
    for (let i = 0; i < n; i++) { if (s[i] === 2) continue; const gas = s[i] === 1; let d = 0, dn = 0, k = 0;
      for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) { const z = bin[i] + a * BW + e; if (z < 0 || z >= BW * BH) continue; for (let j = head[z]; j >= 0; j = nx[j]) { if (j === i || gas !== (s[j] === 1)) continue; const r = Math.hypot(x[j] - x[i], y[j] - y[i]); if (r < NEAR && k < 64) { const q = 1 - r / NEAR; d += q * q; dn += q * q * q; ni[k] = j; nq[k++] = q; } } }
      const P = Math.max(-.25, gas ? .1 * (d - .6) : .35 * (d - 2.2)), Q = (gas ? .3 : 1.5) * dn; let ax = 0, ay = 0;
      for (let z = 0; z < k; z++) { const j = ni[z], q = nq[z], r = (1 - q) * NEAR, D = (P * q + Q * q * q) * .5, px = r < .02 ? 0 : (x[j] - x[i]) / r * D, py = r < .02 ? D : (y[j] - y[i]) / r * D; if (s[j] !== 2) { x[j] += px; y[j] += py; ax -= px; ay -= py; } else { ax -= px * 2; ay -= py * 2; } }
      x[i] += ax; y[i] += ay; }
    for (let i = 0; i < n; i++) { if (s[i] === 2) continue; let hot = 0, cold = 0; const dx = x[i] - ox[i], dy = y[i] - oy[i], L = Math.hypot(dx, dy); if (L > 5.5) { x[i] = ox[i] + dx * 5.5 / L; y[i] = oy[i] + dy * 5.5 / L; } const fast = L > 5.5 ? Math.min(L, 8) / 5.5 : 1;
      for (let p = 0; p < 2; p++) { let a = Math.floor(x[i] / C), b = Math.floor(y[i] / C), k = this.at(a, b);
        if (k) { if (k === HOT) hot = 1; if (k === COLD) cold = 1; if (!this.at(Math.floor(ox[i] / C), b)) x[i] = ox[i]; else if (!this.at(a, Math.floor(oy[i] / C))) y[i] = oy[i]; else { x[i] = ox[i]; y[i] = oy[i]; } a = Math.floor(x[i] / C); b = Math.floor(y[i] / C); }
        for (let j = b - 1; j <= b + 1; j++) for (let h = a - 1; h <= a + 1; h++) { const q = this.at(h, j); if (!q) continue; const px = Math.max(h * C, Math.min(x[i], h * C + C)), py = Math.max(j * C, Math.min(y[i], j * C + C)), ex = x[i] - px, ey = y[i] - py, r = Math.hypot(ex, ey); if (r < R + 1.5) { if (q === HOT) hot = 1; if (q === COLD) cold = 1; } if (r < R && r > 0) { x[i] = px + ex / r * R; y[i] = py + ey / r * R; } } }
      if (s[i] === 0 && !cold) for (let z = head[bin[i]]; z >= 0; z = nx[z]) if (s[z] === 2 && Math.hypot(x[z] - x[i], y[z] - y[i]) < 11) { cold = 1; break; }
      vx[i] = (x[i] - ox[i]) * .995 * fast; vy[i] = (y[i] - oy[i]) * .995 * fast;
      c[i] = hot ? Math.max(0, c[i]) + 1 : cold ? Math.min(0, c[i]) - 1 : 0;
      if (s[i] === 0 && c[i] >= BOIL) { s[i] = 1; c[i] = m[i] = this.a[i] = 0; vy[i] = -1; this.boiled++; this.ev.push(['boil', x[i], y[i]]); }
      else if (s[i] === 1 && (c[i] <= -WET || ++this.a[i] > LIFE && !hot)) { s[i] = c[i] = 0; this.cooled++; this.ev.push(['wet', x[i], y[i]]); }
      else if (s[i] === 0 && c[i] <= -FREEZE) { s[i] = 2; c[i] = 0; this.iced++; this.ev.push(['ice', x[i], y[i]]); } }
    if (this.l.btn) this.press();
    const b = this.l.tub; for (let i = n - 1; i >= 0; i--) { if (y[i] > H + 8) { this.kill(i); this.lost++; continue; } if (s[i] === 1 && y[i] < SKY) { this.ev.push(['fly', x[i], y[i]]); this.kill(i); this.flew++; continue; } if (b && s[i] === 0 && y[i] > (b[1] + 1) * U && y[i] < (b[1] + 8) * U && x[i] > b[0] * U && x[i] < (b[0] + 10) * U) { if (m[i]) this.bad++; else this.got++; this.ev.push([m[i] ? 'mud' : 'gulp', x[i], y[i]]); this.kill(i); } }
    if (this.ev.length > 200) this.ev.length = 200;
  }
  stars() { return this.dug <= this.l.soil[0] ? 3 : this.dug <= this.l.soil[1] ? 2 : 1; } // 흙을 적게 팔수록 많다
  won() { return this.got >= this.l.need; }
  // 왜 실패했는지: 흙탕물이 들어감, 수증기가 굴뚝으로 나감, 단추에 물을 너무 많이 씀, 남은 물로는 모자람
  dead() { if (this.bad > (this.l.dirty ?? 9)) return 'mud'; let k = this.got; const boil = this.l.hot.length; let cup = 0; for (let i = 0; i < this.n; i++) if (this.inCup(i)) cup++; else if (this.s[i] !== 2 && (!this.m[i] || boil)) k++; return k >= this.l.need + (this.l.spare || 0) ? '' : this.flew > cup ? 'fly' : cup > this.l.press ? 'cup' : 'dry'; }
}
