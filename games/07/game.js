import { LEVELS, CUT } from './levels.js';
import { Sim, W, H, U, DIG } from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { lump, wall, soilOf, groove, rockOf, frameOf as plate, lidOf, railOf, potOf, RIM, TINT } from './ground.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['thirsty', 'wait', 'drink', 'joy', 'muddy', 'sad', 'hot-stone', 'cold-stone', 'tub', 'bg-dirt'];
const BARE = { 'hot-stone': '#e2562a', 'cold-stone': '#bfe9fb', tub: '#8a5a35', 'bg-dirt': '#cfe3e8' }, POINTS = [10, 16, 26, 40];
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z', star = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`, starPath = new Path2D(STAR);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
// 물은 작은 판(FW×FH)에 방울마다 둥근 얼룩을 더한 뒤, 짙은 곳만 칠해서 한 덩어리로 보이게 한다
const FW = 480, FH = 270, K = 9, kern = new Float32Array((K * 2 + 1) ** 2); for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) kern[(j + K) * (K * 2 + 1) + i + K] = Math.max(0, 1 - (i * i + j * j) / (K * K)) ** 2;

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g7');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(), src = here(`img/${n}.webp`); let again = 0; i.onload = ok; i.onerror = () => { if (!again++) return setTimeout(() => { i.src = src + '?2'; }, 600); const c = img[n] = el('canvas'), q = c.getContext('2d'); c.width = c.height = 8; c.naturalWidth = c.naturalHeight = 8; c.src = ''; q.fillStyle = BARE[n] || '#7c6bd0'; q.fillRect(0, 0, 8, 8); ok(); }; i.src = src; }))); // 그림을 못 받으면 한 번 더 받아 보고, 그래도 안 되면 색만 칠해 게임은 이어 간다
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2, ALL = LEVELS; // 학번 홀짝으로 좌우가 뒤집힌 판을 본다. 계산은 늘 같은 쪽으로 하고 그림과 손가락만 뒤집는다
  const turned = t => side ? t.replace(/왼쪽|오른쪽/g, w => w === '왼쪽' ? '오른쪽' : '왼쪽') : t; // 뒤집힌 판에서는 글의 왼쪽·오른쪽도 바꾼다
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 };
  const wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0)); // c 에는 풀지 못하고 나간 것(f)도 들어 있다
  const triesOf = id => Math.max(ctx.store.get('try-' + id, 0), ctx.data.stats?.n?.[id] || 0);
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: play(파는 중) show(욕조가 찬 뒤) lost(실패) intro(시작 장면) */
  let id = null, from = null, hits = 0, lit = 3;
  let phase = 'play', sim = new Sim(level), cuts = [], dug = false, acc = 0, still = 0, was = null, showT = 0, why = '', note = '', noteT = -9, noteL = 2.8, pending = 0, demo = null, gulpT = -9, gulpK = 0, fedT = 0, dugT = 0, mudAt = null, crumbs = [];
  const box = el('div', 'g1 g7'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac, noise; const quiet = {};
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const hiss = (f, dur, vol) => { if (!sound) return; try { ac ||= new AudioContext(); if (!noise) { noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(v).connect(ac.destination); s.start(t); s.stop(t + dur); } catch {} };
  const every = (k, gap, f) => { if (T - (quiet[k] ?? -9) > gap) { quiet[k] = T; f(); } };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const tip = el('span', 'tip'), goal = el('div', 'goal'), meter = el('div', 'meter', el('b'), el('u'), el('span', '', '판 흙')), hint = el('div', 'hint', el('div', '', tip, goal, meter)), say = (t, long = 2.8) => { note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'), lamp = el('button', 'ico lamp'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');
  lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; lamp.setAttribute('aria-label', '힌트 보기');
  const redo = el('button', '', '처음부터'), tools = el('div', 'tools', redo);
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), hint, tools); root.append(box); const hand = finger(box);

  /* 자리: S 배율, (BX, BY) 판의 왼쪽 위. 하늘(위 96)은 위쪽 단추 뒤로 들어간다 */
  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, S = 1, BX = 0, BY = 0, small = false, rear = null, soil = null, shade = null, lip = null, rocks = null, land = null, stale = true;
  const X = x => BX + (side ? W - x : x) * S, Y = y => BY + y * S, LX = (x, w = 0) => side ? W - x - w : x;
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const w = Math.round(vw * ratio), h = Math.round(vh * ratio); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 4 : small ? 50 : 84; S = Math.min(vw / W, (vh - top) / (H - 96 - (small ? 30 : 0))); BX = (vw - S * W) / 2; BY = vh - S * (H - (small ? 30 : 0)); paint(); };
  const sheet = () => { const c = el('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d'); q.setTransform(ratio * S, 0, 0, ratio * S, ratio * BX, ratio * BY); q.lineCap = q.lineJoin = 'round'; return q; };
  const wide = () => [-BX / S - 2, vw / S + 4]; // 판 좌표로 본 화면의 왼쪽 끝과 너비
  const rect = a => [LX(a[0] * U, a[2] * U), a[1] * U, a[2] * U, a[3] * U];
  const holes = () => [...level.air, ...level.pool, ...(level.gates || []).map(a => a.at)];
  const caves = (q, e = 0) => { for (const a of holes()) { const [x, y, w, h] = rect(a), thin = Math.min(w, h) < 40; lump(q, x - 2 - e, y - 2 - e, w + 4 + e * 2, h + 4 + e * 2, thin ? 4 : 15, thin ? 1 : 3); q.fill(); } for (const b of sim.tubs) { const x = LX(b[0] * U, 120), y = b[1] * U; q.beginPath(); q.ellipse(x + 60, y + 42, 84 + e, 80 + e, 0, Math.PI, 0); q.lineTo(x + 144 - 8 + e, y + 92 + e); q.lineTo(x - 16 - e, y + 92 + e); q.closePath(); q.fill(); } };
  const carve = (x0, y0, x1, y1) => { const a = [LX(x0), y0, LX(x1) + .01, y1]; groove(soil, ...a, 4.5); groove(lip, ...a); groove(shade, ...a); stale = true; };
  // 흙, 밝은 테두리, 바위는 바뀔 때만 한 장으로 합친다
  const merge = () => { stale = false; const q = land; q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, cv.width, cv.height); for (const c of [lip, soil, rocks]) q.drawImage(c.canvas, 0, 0); q.restore(); };
  function paint() {
    const [L, Z] = wide(), px = ratio * S; let q = rear = sheet(); q.fillStyle = '#dcecf0'; q.fillRect(L, -400, Z, 500); q.drawImage(img['bg-dirt'], 0, 0, 1344, 756, L, -43, Z, H + 43); wall(q, L, Z);
    const open = (q, e) => { q.globalCompositeOperation = 'destination-out'; caves(q, e); q.globalCompositeOperation = 'source-over'; }; q = soil = sheet(); soilOf(q, L, Z); open(q, 4.5); q = lip = sheet(); q.fillStyle = RIM; q.fillRect(L, 78, Z, H); open(q); land = sheet();
    q = shade = sheet(); q.fillStyle = '#04141a'; q.fillRect(L, 74, Z, H); open(q);
    for (const c of cuts) carve(...c); stale = true;
    q = rocks = rockOf(sheet, m => { for (const [x, y, w, h] of [[-999, 484, W + 1998, 200], [-999, 108, 999 + 22, 600], [W - 22, 108, 999, 600], ...level.rock.map(rect)]) { lump(m, x - 1, y - 1, w + 2, h + 2, 10, 1.6); m.fill(); } m.globalCompositeOperation = 'destination-out'; for (const a of holes()) { const [x, y, w, h] = rect(a); m.beginPath(); m.roundRect(x + 2, y + (h > 30 ? 2 : -4), w - 4, h + 4, 4); m.fill(); } m.globalCompositeOperation = 'source-over'; }, L, Z, px);
    q.drawImage(img['bg-dirt'], 0, 60, 1344, 104, L, 10, Z, 84); // 풀밭은 맨 위에
    for (const a of level.air) if (!a[1]) potOf(q, rect(a)[0], a[2] * U);
    for (const { at: [x, y, w, h], d } of level.gates || []) railOf(q, ...rect([x + d[0] * w, y + d[1] * h, w, h]));
    for (const [k, n] of [['hot', 'hot-stone'], ['cold', 'cold-stone']]) for (const r of level[k]) { const [x, y, w, h] = rect(r), up = h > w; plate(q, x, y, w, h); q.save(); q.translate(x + w / 2, y + h / 2); let a = w, b = h; if (up) { q.rotate((x < LX(mid(level[k])) ? 1 : -1) * Math.PI / 2); [a, b] = [b, a]; } q.drawImage(img[n], -a / 2 - 2, -b / 2 - (k === 'hot' ? 5 : 3), a + 4, b + (k === 'hot' ? 8 : up ? 6 : 10)); q.restore(); }
  }
  const mid = a => a.reduce((s, q) => s + q[0] + q[2] / 2, 0) / a.length * U;
  addEventListener('resize', fit);
  const at = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - BX) / S; return [side ? W - x : x, (e.clientY - r.top - BY) / S]; };

  /* 물 그리기 */
  const pool = el('canvas'); pool.width = FW; pool.height = FH; const pq = pool.getContext('2d'), pic = pq.createImageData(FW, FH), px = new Uint32Array(pic.data.buffer), fw = new Float32Array(FW * FH), fm = new Float32Array(FW * FH), fs = new Float32Array(FW * FH), fi = new Float32Array(FW * FH);
  let box0 = null;
  function water(s) {
    if (box0) { const [a, b, c, d] = box0; for (let y = b; y <= d; y++) { const i = y * FW + a, e = y * FW + c + 1; px.fill(0, i, e); fw.fill(0, i, e); fm.fill(0, i, e); fs.fill(0, i, e); fi.fill(0, i, e); } }
    let a = FW, b = FH, c = 0, d = 0; const z = FW / W, wd = K * 2 + 1;
    for (let n = 0; n < s.n; n++) { const sx = (side ? W - s.x[n] : s.x[n]) * z | 0, sy = s.y[n] * z | 0, f = s.s[n] === 1 ? fs : s.s[n] === 2 ? fi : fw, mud = s.m[n] && !s.s[n], x0 = Math.max(0, sx - K), x1 = Math.min(FW - 1, sx + K), y0 = Math.max(0, sy - K), y1 = Math.min(FH - 1, sy + K); if (x0 < a) a = x0; if (x1 > c) c = x1; if (y0 < b) b = y0; if (y1 > d) d = y1;
      for (let y = y0; y <= y1; y++) for (let x = x0, k = (y - sy + K) * wd + x0 - sx + K, i = y * FW + x0; x <= x1; x++, k++, i++) { f[i] += kern[k]; if (mud) fm[i] += kern[k]; } }
    if (d < b) { box0 = null; pq.clearRect(0, 0, FW, FH); return; }
    for (let y = b; y <= d; y++) for (let x = a, i = y * FW + a; x <= c; x++, i++) { const w = fw[i], ic = fi[i], st = fs[i]; let r = 0, gg = 0, bb = 0, al = 0;
      if (st > .14) { al = Math.min(.82, (st - .14) * 1.1); r = gg = bb = 255; }
      if (w > .34) { const k = Math.min(1, (w - .34) * 7), m = fm[i] / w, in1 = Math.min(1, Math.max(0, (w - .5) * 5)), li = in1 * Math.min(1, Math.max(0, ((y > 3 ? fw[i - FW * 3] : 0) - .75) * -2)); let wr = 28 + 38 * in1 + 90 * li, wg = 104 + 56 * in1 + 55 * li, wb = 178 + 54 * in1 + 20 * li; if (m > .02) { const q = Math.min(1, m * 1.2); wr += (112 + 66 * in1 + 44 * li - wr) * q; wg += (68 + 52 * in1 + 46 * li - wg) * q; wb += (28 + 32 * in1 + 40 * li - wb) * q; } r += (wr - r) * k; gg += (wg - gg) * k; bb += (wb - bb) * k; al = Math.max(al, k); }
      if (ic > .3) { const k = Math.min(1, (ic - .3) * 7), edge = ic < .55, sh = (x + y) % 23 < 4; r += ((edge ? 122 : sh ? 255 : 206) - r) * k; gg += ((edge ? 190 : sh ? 255 : 240) - gg) * k; bb += ((edge ? 222 : 255) - bb) * k; al = Math.max(al, k); }
      px[i] = al ? al * 255 << 24 | bb << 16 | gg << 8 | r : 0; }
    box0 = [a, b, c, d]; pq.putImageData(pic, 0, 0);
  }

  /* 그리기 */
  const blit = q => { if (q) g.drawImage(q.canvas, 0, 0); };
  const ring = (x, y, r, c = '#ffcf4d', lw = 5) => { g.beginPath(); g.arc(LX(x), y, r, 0, 7); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); };
  const mood = k => phase === 'show' ? 'joy' : phase === 'lost' ? why === 'mud' ? 'muddy' : 'sad' : T - gulpT < .5 && gulpK === k ? 'drink' : dug ? 'wait' : 'thirsty';
  function draw() {
    const s = demo?.sim || sim; g.setTransform(1, 0, 0, 1, 0, 0); blit(rear); g.save(); g.globalAlpha = .5; g.translate(0, 9 * S * ratio); blit(shade); g.restore(); water(s); const base = () => g.setTransform(ratio * S, 0, 0, ratio * S, ratio * BX, ratio * BY);
    base(); g.imageSmoothingEnabled = true; g.drawImage(pool, 0, 0, W, H);
    for (const h of level.hot) { const y = h[1] * U, b = g.createLinearGradient(0, y, 0, y - 46); b.addColorStop(0, `rgba(255,120,40,${.42 + .1 * Math.sin(T * 3)})`); b.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = b; g.fillRect(LX(h[0] * U, h[2] * U), y - 46, h[2] * U, 46); }
    g.setTransform(1, 0, 0, 1, 0, 0); if (stale) merge(); blit(land); base();
    machines(s); sim.tubs.forEach(tubOf);
    for (const c of crumbs) { g.globalAlpha = clamp(c.life * 2.5, 0, 1); g.fillStyle = c.c; g.beginPath(); g.arc(c.x, c.y, c.r, 0, 7); g.fill(); } g.globalAlpha = 1;
    if (phase === 'play' && seen > 1) ring(level.mark[0] * U, level.mark[1] * U, 30 + Math.sin(T * 4) * 3);
    if (phase === 'play' && seen > 2) for (const w of level.sol.slice(0, level.show)) { g.save(); g.setLineDash([11, 10]); g.lineCap = 'round'; g.beginPath(); (level.part ? w.slice(0, level.part) : w).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](LX(x * U), y * U)); g.lineWidth = 8; g.strokeStyle = '#5d3719'; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#ffe27a'; g.stroke(); g.restore(); }
    if (phase === 'lost' && mudAt) ring(mudAt[0], mudAt[1], 30 + Math.sin(T * 6) * 4, '#ff5a3c', 6);
    if (demo) overlay();
  }
  // 문과 단추. 단추는 물이 찰수록 내려가고, 눌리면 초록불이 켜진다
  function machines(s) {
    s.gates.forEach((q, k) => { const [x, y, w, h] = rect(q.at), t = 1 - s.pos[k]; lidOf(g, x + q.d[0] * w * t * (side ? -1 : 1), y + q.d[1] * h * t, w, h, s.pos[k] * 9, TINT[q.c]); });
    s.btns.forEach((q, i) => { const [a, b, c, e] = rect(q.at), on = s.on[i], k = on && !q.hold ? 1 : clamp(s.held[i] / q.n, 0, 1), m = a + c / 2 + (q.hold ? c / 4 * (side ? -1 : 1) : 0), f = b + e, z = Math.min(1, c / 90) * (q.hold ? .7 : 1);
      g.strokeStyle = '#2a2238'; g.lineWidth = 3; g.fillStyle = TINT[i][0]; g.beginPath(); g.roundRect(m - 26 * z, f - 15 + k * 9, 52 * z, 14, 5); g.fill(); g.stroke(); g.fillStyle = '#4a4560'; g.beginPath(); g.roundRect(m - 36 * z, f - 4, 72 * z, 11, 4); g.fill(); g.stroke(); for (const u of [-27 * z, 27 * z]) { g.beginPath(); g.arc(m + u, f + 1.5, 3, 0, 7); g.fillStyle = on ? '#6be05a' : '#ff6a4a'; g.fill(); } });
  }
  function tubOf([tx, ty, need], k) { const cx = LX((tx + 5) * U), bot = (ty + 9) * U + 2, w = 150, h = w * 190 / 238, x = cx - w / 2, y = bot - h, done = sim.gots[k] >= need, n = done && phase !== 'lost' ? 'joy' : mood(k), m = img[n], mh = 108, mw = mh * m.width / m.height, hop = phase === 'show' || done && phase === 'play' && T - gulpT < .5 ? Math.abs(Math.sin(T * 8)) * 12 : n === 'drink' ? Math.sin(T * 16) * 1.5 : 0, full = clamp(sim.gots[k] / need, 0, 1);
    g.drawImage(img.tub, x, y, w, h); g.drawImage(m, cx - mw / 2, bot - 34 - mh - hop, mw, mh);
    g.save(); g.beginPath(); g.moveTo(x, y + h * .3); g.quadraticCurveTo(cx, y + h * .62, x + w, y + h * .3); g.lineTo(x + w, y + h + 4); g.lineTo(x, y + h + 4); g.clip(); g.drawImage(img.tub, x, y, w, h); g.restore();
    const r = 23, rx = cx + (cx > W / 2 === Math.abs(cx - W / 2) < 370 ? 84 : -84), ry = bot - 96; g.beginPath(); g.arc(rx, ry, r, 0, 7); g.fillStyle = '#fffffff0'; g.fill(); g.beginPath(); g.moveTo(rx, ry - 14); g.bezierCurveTo(rx + 4, ry - 6, rx + 10, ry, rx + 10, ry + 4); g.arc(rx, ry + 4, 10, 0, Math.PI); g.bezierCurveTo(rx - 10, ry, rx - 4, ry - 6, rx, ry - 14); g.fillStyle = '#42a0e8'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#c9d8e4'; g.beginPath(); g.arc(rx, ry, r, 0, 7); g.stroke(); if (full) { g.strokeStyle = '#2387d6'; g.beginPath(); g.arc(rx, ry, r, -Math.PI / 2, -Math.PI / 2 + full * Math.PI * 2); g.stroke(); } }
  const frameOf = (a, pad = 8) => { g.beginPath(); g.roundRect(LX(a[0] * U, a[2] * U) - pad, a[1] * U - pad, a[2] * U + pad * 2, a[3] * U + pad * 2, 16); g.strokeStyle = '#ffcf4d'; g.lineWidth = 5 + Math.sin(T * 4) * 1.5; g.stroke(); };
  function overlay() { const k = demo.show, l = level; if (k === 'look') sim.tubs.forEach(b => frameOf([b[0] - 2, b[1] - 3, 14, 12])); demo.at?.forEach(a => frameOf(a, 6)); if (k === 'pool') l.pool.filter(a => a[4] || !l.pool.some(b => b[4])).forEach(a => frameOf(a)); if (k === 'rock') l.rock.forEach(a => frameOf(a, 4)); if (k === 'hot') l.hot.forEach(a => frameOf(a, 4)); if (k === 'cold' || k === 'ice') l.cold.forEach(a => frameOf(a, 4)); if (k === 'lid') l.gates.forEach(q => { frameOf(q.at, 8); frameOf(l.btns[q.c].at, 4); }); if (k === 'crack') l.crack.forEach(a => frameOf(a, 6)); }

  /* 위쪽 글과 단추: 바뀔 때만 고친다 */
  const cupped = () => sim.btns.some((b, k) => { let c = 0; for (let i = 0; i < sim.n; i++) if (!sim.m[i] && sim.cup(i) === k) c++; return !b.hold && c > b.n * 1.5 + 12; }), lidAt = a => level.air.some(r => !r[1] && r[0] === a.at[0]), moving = () => { const k = sim.pos.findIndex(p => p > 0 && p < 1); if (k < 0) return ''; const q = sim.gates[k], shut = sim.on[q.c] !== !!q.shut; return `${lidAt(q) ? '굴뚝 뚜껑' : '문'}이 ${shut ? '닫히고' : '열리고'} 있어요`; };
  const idle = () => sim.t - Math.max(fedT, dugT) > 1500; // 25초 동안 파지도, 욕조에 들어가지도 않음
  function todo() { if (phase !== 'play') return ''; if (!dug) return '손가락으로 흙을 긁어 물길을 파세요'; if (still >= 3 && cupped()) return '단추에 물을 많이 써서 모자라요. 처음부터 다시 해 보세요'; if (still >= 3) return '물이 멈췄어요. 길을 더 파거나 처음부터 다시 해 보세요'; if (T - gulpT < 1.5) return '욕조에 물이 들어가고 있어요'; if (moving()) return moving(); let gas = 0; for (let i = 0; i < sim.n; i++) if (sim.s[i] === 1) gas++; if (sim.flew > 3 && gas > 8) return '수증기가 땅 위로 날아가고 있어요'; if (idle()) return '욕조에 물이 더 들어가지 않아요. 길을 더 파거나 처음부터 해 보세요'; if (gas > 8) return '물이 수증기가 되었어요. 어디로 가는지 보세요'; if (sim.tubs.length > 1 && sim.gots.some((n, k) => n >= sim.tubs[k][2])) return '한 몬스터는 다 찼어요. 다른 욕조도 채워 주세요'; return sim.got ? '물이 아직 모자라요. 더 들어가게 해 보세요' : '물이 어디로 흐르는지 보세요'; }
  function sync() {
    const st = sim.stars(), key = level.id + st; if (goal.dataset.k !== key) { goal.dataset.k = key; goal.replaceChildren(...[0, 1, 2].map(i => { const s = el('i', i < st ? 'on' : ''); s.innerHTML = star; return s; })); }
    const full = level.soil[1] * 1.15, w = Math.min(100, sim.dug / full * 100).toFixed(1) + '%'; if (meter.firstChild.style.width !== w) meter.firstChild.style.width = w; const at3 = level.soil[0] / full * 100 + '%', at2 = level.soil[1] / full * 100 + '%'; if (meter.dataset.k !== level.id) { meter.dataset.k = level.id; meter.style.setProperty('--a', at3); meter.style.setProperty('--b', at2); }
    const t = tale || map || end ? '' : note && T - noteT < noteL ? note : todo(); if (tip.textContent !== t) tip.textContent = t; tip.hidden = !t; hint.hidden = !!map || !!end && !end.classList.contains('lost'); redo.disabled = phase !== 'play' || !dug; redo.classList.toggle('now', phase === 'play' && dug && (still >= 3 || idle()));
  }

  // 힌트: 처음부터 볼 수 있다. 한 번 누르면 무엇을 보여 주는지 나오고, 그것을 한 번 더 눌러야 열린다
  let seen = 0, tips = null; const closeTips = () => { tips?.remove(); tips = null; }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  // 힌트는 화면 맨 아래 띠에 한 번에 하나만 보여 준다. 번호를 누르면 본 힌트를 다시 보고, 띠 위로도 흙을 팔 수 있다(단추만 눌린다)
  function showTips(k = Math.max(seen, 1)) {
    closeTips(); const born = performance.now(), kind = ['점수만 깎이고 별은 그대로예요', '눈여겨볼 곳', '첫 물길'][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; });
    const go = k > seen && el('button', 'go', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - born < 450) return; seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, el('p', '', go ? kind : turned(level.hints[k - 1])), ...(go ? [go] : [])); box.append(tips);
  }
  lamp.onclick = () => { if (tips) return closeTips(); if (phase === 'play' && !end && !card && !tale) showTips(); };
  const price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]); // 다시 팔 때마다 2점씩 절반까지, 힌트는 본 만큼

  // r: win 성공, fail 풀지 못한 채 나감(점수와 별은 그대로). 다시 한 횟수는 첫 흙을 파는 순간 저장되어 새로고침해도 줄지 않는다
  function record(r, st) {
    const won = r === 'win', key = 'time-' + level.id, tries = triesOf(level.id); ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); pending = 0; ctx.store.set('open-' + level.id, 0); if (won) got = price(POINTS[st], tries - 1); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}); for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k] || v[0] > did[k][0]) did[k] = v; // 다른 태블릿에서 한 것
    if (won && (!did[level.id] || st > did[level.id][0])) did[level.id] = [st, `${level.way} (별 ${st}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, `${tries}번 만에 해결`]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', triesOf(l.id) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? `${tries}번 해 봄` : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? st : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: (won ? `${tries}번째에 성공, 별 ${st}개` : `${tries}번 해 보고 나감`) + (seen ? `, 힌트 ${seen}개 봄` : '') }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), n: Object.fromEntries(ALL.map(l => [l.id, triesOf(l.id)]).filter(x => x[1])), w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }
  const begun = () => { if (dug) return; dug = true; pending = 1; ctx.store.set('try-' + level.id, triesOf(level.id) + 1); ctx.store.set('open-' + level.id, 1); };
  const giveUp = () => { if (map) return; if (phase === 'show') return finish(); if ((pending || ctx.store.get('open-' + level.id, 0)) && !tale) record('fail'); };
  function fresh() { sim = new Sim(level); cuts = []; dug = false; lit = 3; still = 0; was = null; acc = 0; why = ''; mudAt = null; id = null; crumbs = []; gulpT = -9; fedT = dugT = 0; phase = 'play'; end?.remove(); end = null; note = ''; wake = T + .4; paint(); }
  function finish() {
    phase = 'done'; const st = sim.stars(); record('win', st); const row = el('div', 'stars'); for (let i = 0; i < st; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - st)); const next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', st < 3 ? '흙 아껴서 다시' : '다시'), ahead = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = fresh; if (ahead) ahead.onclick = () => enter(next);
    end = el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : '성공!'), el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`), ...(st < 3 ? [el('small', '', '흙을 더 적게 파면 별을 더 받아요')] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
  }
  const LOSE = { mud: ['흙탕물이 욕조에 들어갔어요', '물에서 흙을 떼어 낸 다음에 보내야 해요'], dry: ['남은 물이 모자라요', '물이 바위틈으로 빠져서 욕조를 채울 수 없어요'], fly: ['수증기가 날아가 버렸어요', '땅 위로 열린 곳이 있어서 욕조를 채울 물이 모자라요'], ice: ['남은 물이 모자라요', '물이 너무 많이 얼어서 욕조를 채울 수 없어요'], split: ['남은 물이 모자라요', '한 욕조로 물이 몰려서 다른 욕조를 채울 수 없어요'], shut: ['문이 닫혔어요', '물이 고여서 단추가 눌렸어요'], cup: ['남은 물이 모자라요', '단추에 물을 너무 많이 써서 욕조를 채울 수 없어요'] };
  function lose() { const out = el('button', '', '단계 고르기'), again = el('button', 'main', '다시'); out.onclick = () => openMap(); again.onclick = fresh; end = el('div', 'lost', el('h2', '', LOSE[why][0]), el('p', '', LOSE[why][1]), out, again); box.append(end); }
  function enter(l = level) {
    stopTale(); level = l; map?.remove(); map = null; clock = 0; seen = hintsOf(l.id); closeTips(); pending = 0; back.replaceChildren(`${l.no}단계`); ask.hidden = lamp.hidden = false; fresh(); if (ctx.store.get('open-' + l.id, 0)) record('fail'); // 파다가 새로고침한 것도 한 번 한 것으로 적는다
    fit(); wake = T + .4; if (!ctx.store.get('intro-' + l.id, 0)) startTale();
  }

  /* 시작 장면. 시범은 따로 만든 판에서 보여 주고, 끝나면 하던 판으로 돌아온다 */
  let held = null;
  function startTale() {
    if (!STORY[level.id]) return; closeHelp(); closeTips(); id = null; held = { sim, cuts }; box.classList.add('telling');
    tale = storyCard(box, { scenes: STORY[level.id], onStep(k) { demo = { ...STORY[level.id][k], t: 0 }; cuts = []; crumbs = []; demo.sim = sample(demo.show); phase = 'intro'; hand.hide(); fit(); }, onEnd() { const h = held; stopTale(); ctx.store.set('intro-' + level.id, 1); ({ sim, cuts } = h); phase = 'play'; fit(); wake = T + .4; } }); fit();
  }
  function stopTale() { tale?.close(); tale = null; demo = null; held = null; hand.hide(); box.classList.remove('telling'); }
  // 돌 앞에 물이나 수증기를 조금 놓고 바뀌는 모습만 보여 준다. 길은 보여 주지 않는다
  function sample(k) { const a = k === 'hot' ? level.hot[0] : k === 'cold' ? level.cold[0] : null; if (a) return new Sim({ ...level, pool: [k === 'hot' ? [a[0] + 2, a[1] - 2, a[2] - 4, 2, level.pool[0][4]] : [a[0] + 1, a[1] + 4, a[2] - 2, 2, 0, 1]], tubs: [] }); if (k === 'melt') { const p = level.pool.find(p => p[5] === 2); return new Sim({ ...level, pool: [p, [p[0] + 1, p[1] + p[3] + 1, p[2] - 2, 2, 0, 1]], tubs: [] }); } if (k === 'lid') return new Sim({ ...level, pool: level.btns.map(({ at: [x, y, w, h] }, i) => [x + 1, y, w - 2, h - 1, level.pool.find(p => p[4]) ? 1 : 0]), gap: 9 }); if (k === 'ice') return new Sim({ ...level, pool: [[38, 28, 8, 3]] }); return new Sim(level); }
  const DEMO = {
    dig() { const t = demo.t % 4, w = level.demo, u = clamp((t - .7) / 1.6, 0, 1) * (w.length - 1), i = Math.min(w.length - 2, u | 0), f = u - i, x = (w[i][0] + (w[i + 1][0] - w[i][0]) * f) * U, y = (w[i][1] + (w[i + 1][1] - w[i][1]) * f) * U; if (t < .1 && cuts.length) { cuts = []; demo.p = null; paint(); } if (t > .7 && t < 2.4) { const p = demo.p || [x, y]; cut(...p, x, y); demo.p = [x, y]; } if (t < 2.9) hand.at(X(x), Y(y), t > .7 && t < 2.4); else hand.hide(); },
    again() { if (demo.t > 5) { demo.t = 0; demo.sim = sample(demo.show); } },
  };
  DEMO.hot = DEMO.cold = DEMO.ice = DEMO.lid = DEMO.melt = DEMO.again;
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() {
    closeHelp(); const l = level, a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); card = helpCard(box, { ...help(img, img['bg-dirt'].src)[l.help], onClose: () => { card = null; wake = T + .4; last = 0; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${l.aim}</p><div><span>욕조가 차면 성공</span><span><i>★</i>흙을 적게 팔수록 많이</span></div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.style.visibility = STORY[l.id] ? '' : 'hidden'; again.onclick = e => { e.stopPropagation(); startTale(); };
  }
  ask.onclick = () => { if (!map && !end && !tale && phase === 'play') { id = null; closeTips(); showHelp(); } };
  redo.onclick = () => { if (phase !== 'play' || end || card || tale || !dug) return; fresh(); tone(200, 0, .15); };

  /* 파기: 손가락 하나만 받는다 */
  const live = () => phase === 'play' && !map && !end && !card && !tale && T >= wake;
  const cut = (x0, y0, x1, y1) => { const c = [x0, y0, x1, y1]; cuts.push(c); carve(...c); };
  function scrape(x, y) { const p = from || [x, y], n = sim.dig(p[0], p[1], x, y); from = [x, y]; if (!n) return; begun(); dugT = sim.t; hits += n; if (sim.stars() < lit) say(sim.stars() === 2 ? '흙을 많이 파서 별이 두 개로 줄었어요' : '흙을 많이 파서 별이 하나 남았어요'); lit = sim.stars(); still = 0; was = null; cut(p[0], Math.max(p[1], 96), x, Math.max(y, 96)); every('dig', .07, () => hiss(500 + Math.random() * 300, .09, .16)); for (let i = 0; i < 3 && crumbs.length < 70; i++) crumbs.push({ x: LX(x) + (Math.random() - .5) * 24, y: y + (Math.random() - .5) * 20, vx: (Math.random() - .5) * 110, vy: -60 - Math.random() * 90, r: 2 + Math.random() * 3.5, life: .6 + Math.random() * .3, c: ['#8a5a35', '#70431f', '#a9774a'][i] }); }
  cv.onpointerdown = e => { if (!live() || id !== null) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch {} from = null; hits = 0; scrape(...at(e)); };
  cv.onpointermove = e => { if (e.pointerId !== id) return; if (!live()) { id = null; return; } const list = e.getCoalescedEvents?.() || []; for (const q of list.length ? list : [e]) scrape(...at(q)); };
  const up = e => { if (e.pointerId !== id) return; id = null; if (!hits && live()) { const [x, y] = at(e), k = y < 96 ? 0 : sim.at(x / 6 | 0, y / 6 | 0); if (k === 2) say('바위는 팔 수 없어요'); else if (k === 3) say('뜨거운 돌이에요. 물이 닿으면 수증기가 돼요'); else if (k === 6) say('문이에요. 같은 색 단추에 물이 차면 움직여요'); else if (k === 4) say('찬 돌이에요. 수증기는 물로, 물은 얼음으로 바꿔요'); } };
  cv.onpointerup = up; cv.onpointercancel = up;

  function openMap() {
    if (held) { ({ sim, cuts } = held); phase = 'play'; } giveUpHeld(); id = null; closeHelp(); closeTips(); stopTale(); if (phase === 'intro') phase = 'play'; ask.hidden = lamp.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (wins(l)) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${triesOf(l.id)}번 해 봄${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', x.c ? '도전 중' : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '땅 파서 물 보내기'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  const giveUpHeld = () => { if (tale) { tale.close(); tale = null; } giveUp(); };

  function step() {
    sim.step(); for (const [k, x, y] of sim.ev) { if (k === 'gulp') { gulpT = T; fedT = sim.t; gulpK = sim.tubs.findIndex(b => x > b[0] * U && x < (b[0] + 10) * U); every('gulp', .09, () => tone(500 + Math.random() * 250, 0, .08, 'sine', .1, 900)); } else if (k === 'mud') { mudAt = [x, y]; tone(160, 0, .2, 'sawtooth', .07, 90); } else if (k === 'boil') every('boil', .12, () => hiss(3200, .22, .06)); else if (k === 'click') { tone(440, 0, .12, 'square', .07); tone(660, .12, .16, 'square', .07); } else if (k === 'off') tone(440, 0, .12, 'square', .05, 300); else if (k === 'fly') { if (crumbs.length < 70) crumbs.push({ x: LX(x) + (Math.random() - .5) * 20, y: 36, vx: (Math.random() - .5) * 26, vy: -26 - Math.random() * 22, r: 8 + Math.random() * 8, life: 1.1, c: '#ffffffc8', up: 1 }); } else if (k === 'ice') every('ice', .1, () => tone(1500, 0, .06, 'sine', .05)); } sim.ev.length = 0;
    if (phase !== 'play' || !dug) return; if (sim.won()) { phase = 'show'; showT = 0; id = null; closeTips(); yay(); return; } why = sim.dead(); if (why) { phase = 'lost'; showT = 0; id = null; closeTips(); tone(300, 0, .3, 'sine', .12, 150); return; }
    if (sim.t % 60 === 0) { let far = 0, gas = 0; if (was && was.length === sim.n) { for (let i = 0; i < sim.n; i++) { if (sim.s[i] === 1) gas++; if (Math.abs(sim.x[i] - was[i][0]) + Math.abs(sim.y[i] - was[i][1]) > 14) far++; } still = far < 4 && gas < 4 ? still + 1 : 0; } else still = 0; was = Array.from({ length: sim.n }, (_, i) => [sim.x[i], sim.y[i]]); }
  }
  let slow = 0, count = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; T += dt; if (map || end && phase === 'done') { sync(); return; }
    if (gap && gap < .5) { slow += gap; if (++count === 90) { if (slow / 90 > .026 && sharp > 1) { sharp = 1; fit(); } slow = count = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    if (phase === 'play' && !card) clock += dt; acc = Math.min(acc + dt * 60, 3); while (acc >= 1) { acc--; if (demo) { demo.sim.step(); demo.sim.ev.length = 0; } else if (!card && phase !== 'done') step(); }
    for (const c of crumbs) { if (!c.up) c.vy += 700 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt; } crumbs = crumbs.filter(c => c.life > 0);
    if (demo) { demo.t += dt; DEMO[demo.show]?.(); } if (phase === 'show') { showT += dt; if (showT > 1.8) finish(); } if (phase === 'lost' && !end) { showT += dt; if (showT > 1.3) lose(); } draw(); sync(); }
  const hidden = () => { last = 0; id = null; if (document.hidden) leaves++; };
  document.addEventListener('visibilitychange', hidden);
  fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { giveUpHeld(); dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, got: sim.got, bad: sim.bad, n: sim.n, st: sim.stars(), still, seen, pt: got, tries: triesOf(level.id), dug: sim.dug, t: sim.t, iced: sim.iced, S }), level: () => level, pos: (x, y) => [X(x * U), Y(y * U)], skip(n) { for (let i = 0; i < n && phase === 'play'; i++) step(); } } : {}) };
}
