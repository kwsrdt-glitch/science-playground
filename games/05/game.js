import { LEVELS, TITLES, CUT } from './levels.js';
import * as G from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['battery', 'bulb-off', 'bulb-on', 'box', 'sw-off', 'sw-on', 'idle', 'scared', 'joy', 'walk1', 'walk2', 'imp', 'imp-run', 'dazzled', 'cage', 'zapped', 'bg-village', 'bg-room'];
const POINTS = [0, 16, 26, 40], INK = '#2c2350', LAMP = ['#e2664a', '#3f8fd6', '#45a86a', '#e0a11f', '#9a62cf'], MARKS = ['●', '▲', '■', '◆', '★']; // 몰기: 스위치와 방을 잇는 빛깔과 무늬
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z', star = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t;

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g5');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const ALL = LEVELS, digit = +String(ctx.seed || '').slice(-1) || 0, side = !ctx.teacher && digit % 2 ? -1 : 1; let flip = side; // 학번 홀짝으로 좌우가 뒤집혀 보인다(계산은 같음)
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 };
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0;
  /* phase: play(생각하고 두는 중) run(밤길을 걷는 중) show(결과를 보여 주는 중) intro(시작 장면) */
  let phase = 'play', S = {}, showT = 0, result = null, note = '', noteT = -9, noteL = 2.8, touched = false, demo = null;
  const box = el('div', 'g1 g5'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18)), boo = () => { tone(260, 0, .25, 'sawtooth', .08, 150); tone(170, .2, .35, 'sawtooth', .08, 90); };
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  // 위쪽: 남은 것 막대와 별 자리, 그 아래 늘 보이는 '지금 할 일'
  const cells = l => l.kind === 'wire' ? l.wires : l.kind === 'night' ? l.cells : l.kind === 'herd' ? l.limit : l.chances;
  const marks = l => l.kind === 'night' ? [1, Math.ceil(l.two * l.cells), Math.ceil(l.three * l.cells)] : [1, l.two, l.three];
  const leftNow = () => level.kind === 'wire' ? level.wires - S.w.size : level.kind === 'night' ? S.n.e / level.energy * level.cells : level.kind === 'herd' ? level.limit - S.h.n : level.chances - S.wrong;
  const meter = () => { const row = el('div'), b = el('div', 'left', el('em'), row); let was = ''; return { b, draw(l, left) { const n = cells(l), key = l.id + left.toFixed(1); if (key === was) return; was = key; const M = marks(l); b.firstChild.textContent = l.unit; b.style.setProperty('--w', n > 30 ? '10px' : n > 14 ? '15px' : n > 5 ? '22px' : '46px');
    if (row.children.length !== n || row.dataset.l !== l.id) { row.dataset.l = l.id; row.replaceChildren(...Array.from({ length: n }, (_, i) => { const c = el('i', '', el('b')), k = M.lastIndexOf(i + 1); if (k >= 0) { const u = el('u'); u.innerHTML = star; c.append(u); } return c; })); }
    [...row.children].forEach((c, i) => { c.firstChild.style.width = clamp(left - i, 0, 1) * 100 + '%'; c.querySelector('u')?.classList.toggle('on', i ? left >= i + 1 : l.kind === 'box' ? left >= 1 : l.kind !== 'night' || left > 0); }); } }; };
  const bar = meter(), tip = el('span', 'tip'), hint = el('div', 'hint', el('div', '', bar.b, tip));
  const say = (t, long = 2.8) => { note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');

  const undo = el('button'), redo = el('button', '', '모두 지우기'), lamp = el('button', 'lamp', '힌트'), tray = el('div', 'tray', undo, redo, lamp), goTip = el('span', 'call'), goPic = el('img'), go = el('button', 'go', goTip, goPic); goPic.alt = ''; goPic.draggable = false; go.setAttribute('aria-label', '스위치');
  undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/></svg>되돌리기';
  box.append(cv, el('div', 'top', back, speaker, ask), hint, tray, go); root.append(box); const hand = finger(box);

  // 1280×768 화면을 기기에 맞춘다. 시작 장면 동안에는 글 카드 아래 남는 자리에 맞춰 줄인다
  let ratio = 1, vw = 1, vh = 1, K = 1, DX = 0, DY = 0, under = null, glowPic = null;
  const X = x => flip > 0 ? x : 1280 - x;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); if (cv.width !== Math.round(vw * ratio) || cv.height !== Math.round(vh * ratio)) { cv.width = Math.round(vw * ratio); cv.height = Math.round(vh * ratio); }
    K = Math.min(vw / 1280, vh / 768); DY = (vh - 768 * K) / 2; const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 8 : vh < 500 ? 54 : 0; if (top > DY + 140 * K) { K = Math.min(vw / 1280, (vh - top - 4) / 600); DY = top - 140 * K; } DX = (vw - 1280 * K) / 2; paint(); };
  function paint() { under = el('canvas'); under.width = cv.width; under.height = cv.height; const q = under.getContext('2d'), im = img['bg-' + level.bg], k = Math.max(vw / im.width, vh / im.height); q.scale(ratio, ratio); q.drawImage(im, (vw - im.width * k) / 2, (vh - im.height * k) / 2, im.width * k, im.height * k); if (level.kind !== 'wire') { q.fillStyle = level.kind === 'box' ? '#1d1a4522' : '#1d1a4566'; q.fillRect(0, 0, vw, vh); } }
  { glowPic = el('canvas'); glowPic.width = glowPic.height = 256; const q = glowPic.getContext('2d'), r = q.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#ffe9a8'); r.addColorStop(.35, '#ffd86a88'); r.addColorStop(1, '#ffcf4d00'); q.fillStyle = r; q.fillRect(0, 0, 256, 256); }
  addEventListener('resize', fit);
  const at = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - DX) / K; return [X(x), (e.clientY - r.top - DY) / K]; }, px = (x, y) => [DX + X(x) * K, DY + y * K];

  /* 그리기 도구 */
  const pic = (n, x, y, w, o = {}) => { const i = img[n], h = w * i.height / i.width; g.save(); g.translate(X(x), y); if (o.rot) g.rotate(o.rot * flip); if (o.mirror) g.scale(-1, 1); if (o.a != null) g.globalAlpha = o.a; g.drawImage(i, -w / 2, -h, w, h); g.restore(); return h; }; // (x, y)는 발밑
  const glow = (x, y, r, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glowPic, X(x) - r, y - r, r * 2, r * 2); g.restore(); };
  const rect = (x, y, w, h, r, f, s, lw = 4) => { g.beginPath(); g.roundRect(flip > 0 ? x : 1280 - x - w, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
  const disc = (x, y, r, f, s, lw = 4) => { g.beginPath(); g.arc(X(x), y, r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
  const word = (t, x, y, size, c = '#fff', w = 400) => { g.font = `${w} ${size}px 'Gowun Dodum', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, X(x), y); };
  const line = (pts, c, w) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), y) : g.moveTo(X(x), y)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const arrow = (x, y, dx, dy, s, c = '#ffcf4d') => { g.save(); g.translate(X(x), y); g.rotate(Math.atan2(dy, dx * flip)); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(s * .35, -s * .6); g.lineTo(s, 0); g.lineTo(s * .35, s * .6); g.strokeStyle = INK; g.lineWidth = s * .62; g.stroke(); g.strokeStyle = c; g.lineWidth = s * .34; g.stroke(); g.restore(); };
  const bulb = (x, y, w, s, k = 1) => { if (s) glow(x, y - w * 1.05, w * (s === 1 ? 1 : 2.5), (s === 1 ? .35 : .85) * k); pic('bulb-off', x, y, w); if (s) pic('bulb-on', x, y, w, { a: (s === 1 ? .42 : 1) * k }); };

  /* ── 1. 전선 긋기 ── */
  const D = ([x, y]) => [240 + x * 80, 200 + y * 70], dot = v => [v % level.W, v / level.W | 0], spot = v => D(dot(v));
  const ends = () => [...level.battery.ends, ...S.l.bulbs.flatMap(b => b.ends)].map(p => G.node(level, p));
  const has = v => [...S.w].some(e => e.split('-').includes(String(v)));
  const keepWire = () => phase !== 'intro' && ctx.store.set('run-' + level.id, snap());
  const near = (x, y) => { const c = clamp(Math.round((x - 240) / 80), 0, level.W - 1), r = clamp(Math.round((y - 200) / 70), 0, level.H - 1), v = r * level.W + c, [a, b] = spot(v); return S.block.has(v) || Math.hypot(a - x, b - y) > 52 ? -1 : v; };
  function lay(v) { // 지금 점에서 이웃한 점 v로 전선 한 칸. 방금 그은 길을 되짚으면 지워진다
    const p = S.pen, e = G.edge(p.v, v); if (p.path.length > 1 && p.path.at(-2) === v && p.mine.has(e)) { S.w.delete(e); p.mine.delete(e); p.path.pop(); p.v = v; return true; }
    if (!S.w.has(e)) { if (S.w.size >= level.wires) { say('전선을 다 썼어요. 필요 없는 전선을 톡 눌러 지우세요'); return false; } S.w.add(e); p.mine.add(e); tone(420 + (S.w.size % 8) * 30, 0, .05, 'triangle', .08); } p.path.push(v); p.v = v; return true;
  }
  const wireAct = {
    down(x, y) { const v = near(x, y), i = S.b.findIndex(q => { const [a, b] = D([q[0] + 1, q[1]]); return Math.abs(x - a) < (y > b - 30 ? 46 : 78) && y > b - 122 && y < b + 24; }); if (i >= 0) { const [a, b] = D([S.b[i][0] + 1, S.b[i][1]]); S.drag = { i, sx: x, sy: y, ox: a - x, oy: b - y, x: a, y: b, to: S.b[i], ok: true, moved: false }; return; } S.pen = { v, x, y, path: [v], mine: new Set(), before: snap(), moved: false }; },
    move(x, y) { const d = S.drag; if (d) { if (Math.hypot(x - d.sx, y - d.sy) > 12) d.moved = true; d.x = x + d.ox; d.y = y + d.oy; d.to = [clamp(Math.round((d.x - 240) / 80) - 1, 0, level.W - 3), clamp(Math.round((d.y - 200) / 70), 1, level.H - 2)]; d.ok = G.fits(level, S.b, d.i, d.to); return; } const p = S.pen; if (!p) return; if (Math.hypot(x - p.x, y - p.y) > 14) p.moved = true; if (p.v < 0) { p.v = near(x, y); p.path = [p.v]; return; }
      for (let i = 0; i < 24; i++) { const [a, b] = spot(p.v), dx = (x - a) / 80, dy = (y - b) / 70; if (Math.max(Math.abs(dx), Math.abs(dy)) < .62) break; const [c, r] = dot(p.v), tries = [[Math.sign(dx), 0, Math.abs(dx)], [0, Math.sign(dy), Math.abs(dy)]].sort((m, n) => n[2] - m[2]).filter(m => m[2] > .45); let ok = false;
        for (const [mx, my] of tries) { const C = c + mx, R = r + my, v = R * level.W + C; if (C < 0 || R < 0 || C >= level.W || R >= level.H || S.block.has(v)) continue; ok = lay(v); break; } if (!ok) break; } },
    up(x, y) { const d = S.drag; if (d) { S.drag = null; if (!d.moved) return say('전구는 끌어서 옮길 수 있어요'); if (!d.ok) return say('다른 전구와 겹쳐서 놓을 수 없어요'); if (String(d.to) === String(S.b[d.i])) return; S.hist.push(snap()); S.b[d.i] = d.to; settle(); touched = true; tone(330, 0, .12, 'triangle', .16); keepWire(); return; } const p = S.pen; S.pen = null; if (!p) return; if (!p.moved) { let best = null, d = 26; for (const e of S.w) { const [a, b] = e.split('-').map(Number).map(spot), m = Math.abs(a[0] - b[0]) > 1, q = m ? Math.hypot(Math.max(0, Math.abs(x - (a[0] + b[0]) / 2) - 30), y - a[1]) : Math.hypot(x - a[0], Math.max(0, Math.abs(y - (a[1] + b[1]) / 2) - 25)); if (q < d) { d = q; best = e; } } if (best) { S.w.delete(best); tone(240, 0, .1, 'triangle', .12); } }
      if (String(p.before.w) !== String([...S.w])) { S.hist.push(p.before); touched = true; keepWire(); } },
  };
  function drawWire() {
    const on = S.on, k = on ? ease((S.t - .25) / .5) : 0, P = S.p; g.lineCap = g.lineJoin = 'round';
    for (let v = 0; v < level.W * level.H; v++) if (!S.block.has(v)) { const [x, y] = spot(v); disc(x, y, 5, '#dfe6ff80'); }
    S.b.forEach((q, i) => { const [x, y] = D([q[0] + 1, q[1]]), lit = on ? P.lit[i] : 0; if (lit) glow(x, y - 30, lit === 1 ? 110 : 280, (lit === 1 ? .2 : .5) * k); });
    const W = [...S.w].map((e, i) => ({ p: e.split('-').map(Number).map(spot), f: on ? P.flow[i] : 0 }));
    for (const w of W) line(w.p, INK, 15); for (const w of W) line(w.p, k && Math.abs(w.f) > .02 ? '#ffcf4d' : '#e2664a', 8);
    if (k) for (const w of W) if (Math.abs(w.f) > .02) { const u = (T * (w.f > 1.2 || w.f < -1.2 ? 1.7 : 1.1)) % 1, [a, b] = w.f > 0 ? w.p : [w.p[1], w.p[0]]; disc(mix(a[0], b[0], u), mix(a[1], b[1], u), 4, '#fffdf0'); }
    const B = D([5, 6]); line([D([4, 6]), D([6, 6])], INK, 12); pic('battery', B[0], B[1] + 40, 142, { mirror: flip < 0 });
    if (seen > 1 && !demo) for (const q of [[4, 2], [4, 4]]) if (!S.b.some(b => String(b) === String(q))) { const [x, y] = D([q[0] + 1, q[1]]); g.setLineDash([10, 9]); rect(x - 84, y - 118, 168, 138, 16, null, '#ffcf4dcc', 4); g.setLineDash([]); }
    if (seen > 2 && !demo) for (const c of [4, 6]) line([D([c, 2]), D([c, 6])], '#ffe9a866', 12);
    S.b.forEach((q, i) => { const [x, y] = D([q[0] + 1, q[1]]), d = S.drag, mine = d && d.i === i && d.moved; if (mine) { const [a, b] = D([d.to[0] + 1, d.to[1]]); rect(a - 84, b - 118, 168, 138, 16, d.ok ? '#ffcf4d33' : '#ff6b4a33', d.ok ? '#ffcf4d' : '#ff8f6b', 4); house(d.x, d.y, 0, 0, i); } else house(x, y, on ? P.lit[i] : 0, k, i); });
    const gone = S.drag?.moved ? S.l.bulbs[S.drag.i].ends.map(q => G.node(level, q)) : []; for (const v of ends()) { if (gone.includes(v)) continue; const [x, y] = spot(v), need = phase === 'play' && !has(v); disc(x, y, 11, '#fff', INK, 4); if (need) disc(x, y, 19 + Math.sin(T * 5) * 3, null, '#ffb02e', 4); }
    if (S.pen && S.pen.v >= 0) { const [x, y] = spot(S.pen.v); disc(x, y, 20, null, '#ffcf4d', 5); }
    if (S.hot && k) for (let i = 0; i < 6; i++) { const a = T * 9 + i, r = 50 + 34 * ((T * 3 + i * .37) % 1); disc(B[0] + Math.cos(a * 1.7) * r * 1.5, B[1] + Math.sin(a * 2.3) * r, 5, '#ffe27a', '#e2664a', 2); }
    if (on && S.bad && k > .8 && !S.hot) { const q = S.b[S.bad - 1], [x, y] = D([q[0] + 1, q[1]]); disc(x, y - 50, 96 + Math.sin(T * 6) * 4, null, '#ff8f6b', 6); }
  }
  function house(x, y, lit, k, i) { // 전구와 그 집 몬스터. (x, y)는 받침 가운데
    line([[x - 80, y], [x + 80, y]], INK, 12); bulb(x - 32, y + 8, 74, lit, k); const face = lit >= 2 && k > .8 ? 'joy' : S.hot && k ? 'zapped' : lit === 1 && k > .8 ? 'idle' : 'scared', hop = face === 'joy' ? Math.abs(Math.sin(T * 7 + i)) * 10 : face === 'scared' ? Math.sin(T * 30) : 0; pic(face, x + 40 + (face === 'scared' ? hop : 0), y - 3 - (face === 'joy' ? hop : 0), face === 'joy' ? 84 : face === 'scared' ? 56 : 68); }
  const settle = () => { S.l = G.boardOf(level, S.b); S.block = G.blocked(S.l); for (const e of [...S.w]) if (e.split('-').some(v => S.block.has(+v))) S.w.delete(e); };
  const snap = () => ({ w: [...S.w], b: S.b.map(q => [...q]) }), restore = s => { S.w = new Set(s.w); S.b = s.b.map(q => [...q]); settle(); };
  function wireGo() { S.p = G.power(S.l, S.w); S.on = true; S.t = 0; S.hot = S.p.hot; const lit = S.p.lit, ok = lit.every(v => v === 2) && !S.hot; S.bad = ok ? 0 : lit.findIndex(v => v !== 2) + 1;
    const why = ok ? '' : S.hot ? '전지에서 나온 길이 전구를 지나지 않고 바로 돌아왔어요' : lit.every(v => v === 1) ? '두 전구를 한 줄로 이어서 둘 다 어두워요' : lit.includes(0) ? '꺼진 전구가 있어요. 길이 전지로 돌아오지 않아요' : '아직 어두운 전구가 있어요';
    verdict(ok ? G.wireStars(level, S.w.size) : 0, ok ? `전선 ${S.w.size}칸 씀` : S.hot ? '합선' : lit.every(v => v === 1) ? '한 줄로 이어 둘 다 어두움' : '꺼진 전구가 있음', why, 2.3); }

  /* ── 2. 밤길 배웅 ── */
  const RW = 200, RH = 200, cellOf = i => i < 5 ? [i, 1] : [9 - i, 0], roomAt = i => { const [c, r] = cellOf(i); return [140 + c * RW, 158 + r * (RH + 8)]; }, mid = i => { const [x, y] = roomAt(i); return [x + RW / 2, y + RH - 18]; };
  const gate = (i, j) => { if (j == null) return mid(i); const a = mid(i), b = mid(j); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const walker = () => { const n = S.n, P = level.path, i = P[n.k], a = gate(i, P[n.k - 1]), c = mid(i), b = gate(i, P[n.k + 1]), u = n.u * 2, [p, q, t] = u < 1 ? [a, c, u] : [c, b, u - 1]; return { x: mix(p[0], q[0], t), y: mix(p[1], q[1], t), dx: q[0] - p[0], dy: q[1] - p[1] }; };
  const dollAt = 1, turnK = 3; // 인형은 첫 번째로 1번 방을 지날 때 떨어지고, 되돌아온 걸음(path의 5번째)에서 줍는다
  function drawNight() {
    const n = S.n, P = level.path; rect(128, 146, 1024, 432, 18, '#2c2350');
    for (let i = 0; i < level.rooms; i++) { const [x, y] = roomAt(i), on = n.on[i]; S.glow[i] = clamp(S.glow[i] + (on ? .14 : -.14), 0, 1); rect(x + 4, y + 4, RW - 8, RH - 4, 8, '#37346a'); if (S.glow[i]) { g.save(); g.globalAlpha = S.glow[i]; rect(x + 4, y + 4, RW - 8, RH - 4, 8, '#ffe3a0'); g.restore(); } rect(x + 4, y + RH - 20, RW - 8, 20, 4, on ? '#c98f55' : '#4a3d5c');
      if (i === 4) { const [mx] = mid(4); for (const s of [-16, 16]) line([[mx + s, y + RH - 18], [mx + s, y - RH + 176]], on || n.on[5] ? '#a06a3c' : '#5d5078', 7); for (let k = 0; k < 9; k++) line([[mx - 16, y + RH - 34 - k * 24], [mx + 16, y + RH - 34 - k * 24]], on || n.on[5] ? '#a06a3c' : '#5d5078', 6); }
      const [mx] = mid(i); line([[mx + 62, y + 4], [mx + 62, y + 26]], INK, 4); disc(mx + 62, y + 40, 15, on ? '#ffd24a' : '#8f93b3', INK, 4); if (on) glow(mx + 62, y + 40, 70, .6); if (phase !== 'intro' || demo?.show === 'tap') word(on ? '켜짐' : '꺼짐', mx - 62, y + 26, 18, on ? '#8a5a1f' : '#a9aacb'); }
    if (seen > 1 && !demo) for (let i = 0; i < level.rooms; i++) { const [x, y] = mid(i), o = P.flatMap((r, k) => r === i ? [k + 1] : []); word(o.join(', '), x - 54, y - RH + 76, 26, n.on[i] ? '#b8472a' : '#ffcf4d'); }
    if (seen > 2 && !demo && phase === 'run') for (let i = 0; i < level.rooms; i++) if (n.on[i] && i !== n.room && i !== n.next) { const [x, y] = roomAt(i); rect(x + 8, y + 8, RW - 16, RH - 14, 10, null, '#e2452f', 7); }
    const [bx, by] = mid(9); rect(bx - 74, by - 34, 126, 30, 8, n.on[9] ? '#6f8fe0' : '#4a5592', INK, 4); rect(bx - 80, by - 58, 12, 60, 4, '#8a5a3c', INK, 3); rect(bx - 66, by - 50, 40, 22, 8, '#fff', INK, 3);
    const drop = n.k > dollAt && n.k < 5 || n.k === dollAt && n.u >= .5 || demo?.show === 'doll' && n.k < 1; if (drop) { const [x, y] = mid(1); doll(x - 46, y, 34); }
    const w = walker(), climb = Math.abs(w.dy) > 5, stop = n.stop && phase !== 'show', moving = (phase === 'run' || demo) && !stop && !n.done, face = n.done === 'home' ? 'joy' : n.done === 'out' || stop ? 'scared' : ((T * 5 | 0) % 2 && moving ? 'walk2' : 'walk1'), right = w.dx * flip > 0; if (n.done === 'home') pic('joy', bx - 10, by - 30 - Math.abs(Math.sin(T * 6)) * 10, 92); else pic(face, w.x, w.y - (moving ? Math.abs(Math.sin(T * 10)) * 5 : 0), face === 'scared' ? 78 : face === 'walk2' ? 66 : 78, { mirror: face[0] === 'w' && right && !climb });
    if (n.k >= 5 && !n.done) doll(w.x + (right === flip > 0 ? 30 : -30), w.y - 20, 24);
    const nx = P[n.k + 1]; if (nx != null && !n.done && (phase === 'run' || phase === 'play' || demo)) { const a = mid(P[n.k]), b = mid(nx), r = roomAt(nx); arrow(w.x, w.y - 136 - Math.sin(T * 6) * 4, b[0] - a[0], b[1] - a[1], 15); if (!n.on[nx]) rect(r[0] + 8, r[1] + 8, RW - 16, RH - 14, 10, null, `rgba(255,207,77,${.5 + .4 * Math.sin(T * 7)})`, 5); }
    if (n.done !== 'home') word('잠자리', bx - 10, by - 78, 20, n.on[9] ? '#5a4020' : '#dfe0ff');
  }
  const doll = (x, y, s) => { disc(x, y - s * .45, s * .42, '#d98f4e', INK, 3); disc(x - s * .3, y - s * 1.28, s * .15, '#d98f4e', INK, 3); disc(x + s * .3, y - s * 1.28, s * .15, '#d98f4e', INK, 3); disc(x, y - s, s * .36, '#e8a766', INK, 3); disc(x - s * .12, y - s * 1.05, s * .05, INK); disc(x + s * .12, y - s * 1.05, s * .05, INK); };
  function nightTick(dt) { S.acc += dt; while (S.acc >= 1 / 60) { S.acc -= 1 / 60; const k = S.n.k, s = S.n.stop; S.n.step(); if (k === turnK - 1 && S.n.k === turnK) say('앗, 인형을 떨어뜨렸어요. 가지러 되돌아가요'); if (k === 4 && S.n.k === 5) { say('인형을 찾았어요'); tone(880, 0, .12); } if (S.n.stop && !s) tone(200, 0, .15, 'sawtooth', .06); if (S.n.done) break; }
    if (S.n.done && phase === 'run') { const ok = S.n.done === 'home', used = level.energy - S.n.e, r = S.n.e / level.energy; verdict(ok ? G.nightStars(level, S.n.e) : 0, ok ? `전지 ${Math.round(r * 100)}% 남김` : `${level.path[S.n.k] + 1}번째 방에서 전지가 다 닳음`, ok ? '' : '전지가 다 닳아 집이 캄캄해졌어요', 1.8); } }

  /* ── 3. 심술쟁이 몰기 ── */
  const HX = 176, HY = 140, tile = r => [288 + r % level.W * HX, 146 + (r / level.W | 0) * HY], heart = r => { const [x, y] = tile(r); return [x + HX / 2, y + HY - 14]; }, KEY = k => [640 + (k - 2) * 138, 652];
  const mark = (k, x, y, r) => { disc(x, y, r, LAMP[k], '#fff', r * .18); word(MARKS[k], x, y + r * .06, r * 1.05, '#fff'); };
  function drawHerd() {
    const h = S.h; rect(276, 134, 4 * HX + 24, 3 * HY + 24, 18, INK);
    for (let r = 0; r < level.W * level.H; r++) { const [x, y] = tile(r), on = G.isLit(level, h.s, r), k = level.pairs.findIndex(p => p.includes(r)); S.glow[r] = clamp(S.glow[r] + (on ? .14 : -.14), 0, 1); rect(x + 7, y + 7, HX - 14, HY - 14, 10, '#3d3a72'); if (S.glow[r]) { g.save(); g.globalAlpha = S.glow[r]; rect(x + 7, y + 7, HX - 14, HY - 14, 10, '#ffe3a0'); g.restore(); glow(x + 30, y + 30, 90, .35 * S.glow[r]); } if (k >= 0) mark(k, x + 32, y + 32, 17); }
    for (let r = 0; r < level.W * level.H; r++) for (const u of [r + 1, r + level.W]) { const side = u === r + 1; if (side ? r % level.W === level.W - 1 : u >= level.W * level.H) continue; const [x, y] = tile(r), wall = level.walls.includes(G.edge(r, u)), cx = side ? x + HX : x + HX / 2, cy = side ? y + HY / 2 : y + HY;
      if (!wall) rect(cx - (side ? 8 : 24), cy - (side ? 24 : 8), side ? 16 : 48, side ? 48 : 16, 2, '#6a66a8'); else { const L = side ? HY - 4 : HX - 4; rect(cx - (side ? 9 : L / 2), cy - (side ? L / 2 : 9), side ? 18 : L, side ? L : 18, 4, '#c4694a', INK, 3); for (let i = 1; i < 7; i++) { const q = -L / 2 + i * L / 7; line(side ? [[cx - 8, cy + q], [cx + 8, cy + q]] : [[cx + q, cy - 8], [cx + q, cy + 8]], '#7d3a2a', 2.5); } } }
    if (seen > 1 && !demo) { let s = { s: 0, r: level.start, n: 0 }; const way = [heart(s.r)]; for (const k of G.shortest(level)) { s = G.press(level, s, k); way.push(heart(s.r)); } g.setLineDash([4, 16]); g.lineCap = 'round'; line(way.map(([x, y]) => [x, y - 42]), '#ff8f3a', 9); g.setLineDash([]); }
    const [cx, cy] = heart(level.cage); pic('cage', cx + 8, cy + 4, 124); 
    const u = ease(S.move), a = heart(S.from), b = heart(h.r), x = mix(a[0], b[0], u), y = mix(a[1], b[1], u) - Math.sin(u * Math.PI) * 16, caught = h.r === level.cage && S.move >= 1, lit = G.isLit(level, h.s, h.r);
    if (caught) { pic('imp', cx + 8, cy - 2, 66); g.save(); g.globalAlpha = .9; pic('cage', cx + 8, cy + 4, 124, { a: .55 }); g.restore(); } else if (S.move < 1) pic('imp-run', x, y, 84, { mirror: (b[0] - a[0]) * flip > 0 }); else pic(lit ? 'dazzled' : 'imp', x + 14, y + (lit ? 0 : Math.sin(T * 3) * 2), lit ? 74 : 78);
    level.pairs.forEach((_, k) => { const [x, y] = KEY(k), on = h.s >> k & 1, d = S.hit === k && S.hitT < .15 ? 4 : 0; rect(x - 58, y - 52 + d, 116, 104, 20, on ? '#ffe9a8' : '#f4f6fb', INK, 5); if (on) glow(x, y, 90, .4); mark(k, x, y - 12 + d, 28); word(on ? '켜짐' : '꺼짐', x, y + 34 + d, 18, '#3a5375'); });
    if (seen > 2 && !demo) G.shortest(level).slice(0, 3).forEach((k, i) => { const [x, y] = KEY(k); disc(x + 50, y - 46, 17, '#ff8f3a', '#fff', 4); word(String(i + 1), x + 50, y - 45, 22); });
    drawOrder(1128, 322);
  }
  function drawOrder(x, y) { const step = demo?.show === 'order' ? (demo.t / .7 | 0) % 5 : -1; word('달아나는 순서', x, y - 122, 22); [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy], i) => { const big = step === i ? 1.35 : 1; arrow(x + dx * 42, y + dy * 42, dx, dy, 19 * big, step >= 0 && step !== i ? '#a9a6d6' : '#ffcf4d'); disc(x + dx * 82, y + dy * 82, 14 * big, '#fff'); word(String(i + 1), x + dx * 82, y + dy * 82 + 1, 19 * big, '#1d3350'); }); }
  function pushKey(k) { const r = S.h.r; S.from = r; S.h = G.press(level, S.h, k); S.move = S.h.r === r ? 1 : 0; S.hit = k; S.hitT = 0; tone(S.h.s >> k & 1 ? 620 : 380, 0, .1); if (S.move < 1) tone(300, .08, .25, 'triangle', .14, 700); return r !== S.h.r; }
  const herdAct = { down(x, y) { const k = level.pairs.findIndex((_, k) => { const [a, b] = KEY(k); return Math.abs(x - a) < 64 && Math.abs(y - b) < 60; }); if (k < 0) { if (y > 140 && y < 570 && x > 280 && x < 1000) say('아래 스위치를 눌러 방의 불을 켜세요'); return; } if (S.move < 1) return; touched = true; const was = S.h.r, moved = pushKey(k); S.p.push(k); ctx.store.set('run-' + level.id, S.p); say('');
    if (S.h.r === level.cage) verdict(G.herdStars(level, S.h.n), `스위치 ${S.h.n}번`, '', 1.7); else if (S.h.n >= level.limit) verdict(0, '열두 번 안에 못 몰아넣음', `스위치 ${level.limit}번을 다 눌렀어요`, 1.4); else if (!moved && G.isLit(level, S.h.s, was)) say('옆방이 모두 밝거나 벽이라 그대로 있어요'); } };

  /* ── 4. 상자 속 비밀 ── */
  const MIX = 320, seat = i => [MIX + (i - 1.47) * 102, 376], CARD = i => [612 + i % 3 * 218, 150 + (i / 3 | 0) * 222], BALL = ['#8d93ad', '#f2b63c', '#fff3a8'];
  const puzzle = () => { if (demo) return level.demo; if (S.fixed) return S.fixed; const s = level.sets[Math.min(S.found, level.sets.length - 1)]; return s[S.at[Math.min(S.found, 1)] % s.length]; };
  const order = () => { const n = puzzle().pics.length; return Array.from({ length: n }, (_, i) => (i + (demo || ctx.teacher ? 0 : digit)) % n); }; // 학번에 따라 그림 자리도 달라진다
  const tag = i => side > 0 ? i + 1 : 4 - i; // 학번에 따라 전구 번호도 거꾸로 붙는다
  const wiped = j => seen > 2 && !demo && !S.open && puzzle().pics.map((_, i) => i).filter(i => i !== puzzle().ans).slice(1, 3).includes(j); // 힌트 3: 틀린 그림 두 개를 지운다
  const wise = () => { const p = puzzle(), T = S.log, left = p.pics.filter(x => T.every(o => String(G.look(x, o)) === String(G.look(p.pics[p.ans], o)))); let best = -1, m = left.length; for (let o = 0; o < 4; o++) if (!T.includes(o)) { const c = {}; for (const x of left) { const k = String(G.look(x, o)); c[k] = (c[k] || 0) + 1; } const w = Math.max(...Object.values(c)); if (w < m) { m = w; best = o; } } return best; }; // 힌트 2: 가장 많이 가려 주는 전구
  const now = () => G.look(puzzle().pics[puzzle().ans], S.out);
  const size = x => typeof x === 'number' ? [1, 1] : x.slice(1).map(size).reduce((a, b) => x[0] === 'S' ? [a[0] + b[0], Math.max(a[1], b[1])] : [Math.max(a[0], b[0]), a[1] + b[1]], [0, 0]);
  function draft(x, x0, x1, y, h, lit, r) { // 속 그림. 한 줄은 옆으로, 갈래는 위아래로
    if (typeof x === 'number') { line([[x0, y], [x1, y]], INK, 5); const c = (x0 + x1) / 2; disc(c, y, r, lit ? BALL[lit[x]] : '#fff', INK, 3.5); word(String(tag(x)), c, y + 1, r * 1.35, '#1d3350'); return; }
    const kids = x.slice(1), z = kids.map(size); if (x[0] === 'S') { const sum = z.reduce((a, b) => a + b[0], 0); let a = x0; kids.forEach((k, i) => { const b = a + (x1 - x0) * z[i][0] / sum; draft(k, a, b, y, h, lit, r); a = b; }); return; }
    const sum = z.reduce((a, b) => a + b[1], 0), a = x0 + 7, b = x1 - 7, ys = []; let t = y - h / 2; kids.forEach((k, i) => { const H = h * z[i][1] / sum; ys.push(t + H / 2); t += H; }); line([[x0, y], [a, y]], INK, 5); line([[b, y], [x1, y]], INK, 5); line([[a, ys[0]], [a, ys.at(-1)]], INK, 5); line([[b, ys[0]], [b, ys.at(-1)]], INK, 5); kids.forEach((k, i) => draft(k, a, b, ys[i], h * z[i][1] / sum, lit, r));
  }
  const circuit = (x, X0, Y0, w, h, lit, r = 15) => { g.lineCap = g.lineJoin = 'round'; const y = Y0 + h * .42, b = Y0 + h - 22, a = X0 + 14, c = X0 + w - 14, m = X0 + w / 2; line([[a, y], [a, b], [m - 9, b]], INK, 5); line([[c, y], [c, b], [m + 9, b]], INK, 5); line([[m - 9, b - 8], [m - 9, b + 8]], INK, 5); line([[m + 9, b - 15], [m + 9, b + 15]], INK, 5); const s = size(x); draft(x, a, c, y, Math.min(h * .74, s[1] * 46), lit, r); };
  function drawBox() {
    const p = puzzle(), L = now(), ord = order(), open = S.open ? ease(S.t / .6) : 0;
    const B = img.box, w = 520, h = w * B.height / B.width; g.drawImage(B, X(MIX) - w / 2, 296, w, h);
    L.forEach((s, i) => { const [x, y] = seat(i), off = S.out === i; if (off) { S.up = clamp((S.up || 0) + .09, 0, 1); pic('bulb-off', x, y - 62 * ease(S.up), 78, { rot: .22 * S.up, a: .85 }); } else bulb(x, y, 78, s); });
        for (let i = 0; i < 4; i++) { const [x] = seat(i); disc(x, 440, 18, '#fff', INK, 4); word(String(tag(i)), x, 441, 24, '#1d3350'); }
    for (let t = 0; t < level.tests; t++) { const x = MIX + (t - 1) * 166, o = S.log[t]; rect(x - 79, 480, 158, 112, 14, o == null ? '#ffffff38' : S.open && !S.ok && o === S.out ? '#ffd9cf' : '#fffffff5'); if (o == null) { word(t === S.log.length ? '빼 본 결과' : '', x, 537, 19, '#4a2f1c'); continue; } word(`${tag(o)}번을 빼면`, x, 503, 20, '#1d3350'); G.look(p.pics[p.ans], o).forEach((s, i) => { const X0 = x + (i - 1.5) * 37; if (i === o) { g.setLineDash([5, 5]); disc(X0, 552, 16, null, '#8d93ad', 3); g.setLineDash([]); } else disc(X0, 552, 16, BALL[s], INK, 3); word(String(tag(i)), X0, 553, 20, i === o ? '#8d93ad' : s ? '#1d3350' : '#fff'); }); }
    if (open && S.ok) { g.save(); g.globalAlpha = open; rect(MIX - 240, 466, 480, 180, 16, '#fff', INK, 4); circuit(p.pics[p.ans], MIX - 230, 468, 460, 172, L, 18); g.restore(); }
    if (seen > 1 && !demo && !S.open && S.log.length < level.tests) { const o = wise(); if (o >= 0) { const [x, y] = seat(o); disc(x, y - 62, 62 + Math.sin(T * 5) * 3, null, '#ffcf4d', 5); } }
    ord.forEach((j, i) => { const [x, y] = CARD(i), sel = S.pick === j, no = S.open && j !== p.ans; g.save(); if (no) g.globalAlpha = sel ? .8 : .4; if (wiped(j)) g.globalAlpha = .25; rect(x, y, 208, 208, 18, sel ? '#fff4d6' : '#fffffff2', S.open && j === p.ans ? '#35ad63' : sel ? '#f08c00' : null, 7); circuit(p.pics[j], x + 6, y + 10, 196, 188, S.open && (j === p.ans || sel) ? G.look(p.pics[j], S.out) : null); g.restore(); if (S.open && sel && no) { g.lineCap = 'round'; line([[x + 20, y + 20], [x + 50, y + 50]], '#e2452f', 9); line([[x + 50, y + 20], [x + 20, y + 50]], '#e2452f', 9); } });
  }
  const keepBox = () => phase !== 'intro' && ctx.store.set('run-' + level.id, { found: S.found, wrong: S.wrong, log: S.log });
  function pull(i) { if (S.out === i) { S.out = -1; S.up = 0; tone(500, 0, .08); return; } if (!S.log.includes(i)) { if (S.log.length >= level.tests) return say('세 번을 다 뺐어요. 맞는 그림을 고르세요'); S.log.push(i); } S.out = i; S.up = 0; tone(340, 0, .12, 'triangle', .16, 220); keepBox(); }
  const boxAct = { down(x, y) { if (S.open) return; const i = [0, 1, 2, 3].find(i => { const [a, b] = seat(i); return Math.abs(x - a) < 50 && y > b - 200 && y < b + 24; }); if (i != null) { touched = true; say(''); return pull(i); } const o = order(), c = o.findIndex((_, i) => { const [a, b] = CARD(i); return x > a && x < a + 208 && y > b && y < b + 208; }); if (c >= 0) { touched = true; if (!S.log.length) return say('먼저 전구를 눌러 하나를 빼 보세요'); if (wiped(o[c])) return say('힌트로 지운 그림이에요'); S.pick = S.pick === o[c] ? -1 : o[c]; tone(560, 0, .08); } } };
  function boxGo() { const p = puzzle(), ok = S.pick === p.ans; S.open = true; S.t = 0; S.ok = ok; phase = 'show'; showT = 0; result = null;
    if (ok) { S.out = -1; say('맞았어요. 상자 속이 이렇게 이어져 있어요'); yay(); } else { const bad = S.log.find(o => String(G.look(p.pics[S.pick], o)) !== String(G.look(p.pics[p.ans], o))); if (bad != null) S.out = bad; say(bad != null ? `${tag(bad)}번을 뺐을 때의 모습이 고른 그림과 달라요` : '다른 전구도 빼 보았으면 가릴 수 있었어요'); boo(); }
    S.fixed = p; S.at[Math.min(S.found, 1)]++; ctx.store.set('at-' + level.id, S.at); if (ok) S.found++; else S.wrong++; const done = S.found >= level.goal, lost = S.wrong >= level.chances;
    if (done || lost) verdict(done ? [3, 2, 1][S.wrong] : 0, done ? `${S.wrong + 2}번 골라 상자 두 개를 맞힘` : '상자를 세 번 틀림', done ? '' : '기회를 다 썼어요', 3.4, true); else ctx.store.set('run-' + level.id, { found: S.found, wrong: S.wrong, log: [] }); } // 고르는 순간 다음 상자로 저장해 새로고침으로 되돌릴 수 없다
  function boxNext() { const { found, wrong, ok } = S; reset(); S.found = found; S.wrong = wrong; say(ok ? '이번에는 그림이 여섯 개예요' : '다른 상자가 나왔어요'); keepBox(); }

  /* 공통 */
  function reset() {
    phase = 'play'; result = null; showT = 0; go.classList.remove('down'); const k = level.kind;
    if (k === 'wire') { S = { w: new Set(), b: level.at.map(q => [...q]), hist: [], on: false, t: 0, pen: null, drag: null }; settle(); } else if (k === 'night') { S = { n: new G.Night(level), acc: 0, glow: Array(level.rooms).fill(0) }; S.n.on[0] = true; }
    else if (k === 'herd') S = { h: { s: 0, r: level.start, n: 0 }, p: [], from: level.start, move: 1, glow: Array(12).fill(0), hit: -1, hitT: 1 }; else S = { found: 0, wrong: 0, at: [...ctx.store.get('at-' + level.id, [0, 0])], log: [], out: -1, pick: -1, open: false, t: 0 };
  }
  const readyGo = () => phase !== 'play' ? false : level.kind === 'wire' ? ends().every(has) : level.kind === 'night' ? true : level.kind === 'box' ? S.pick >= 0 : false;
  function todo() {
    const k = level.kind; if (phase === 'show') return ''; if (k === 'wire') return !has(G.node(level, level.battery.ends[0])) && !has(G.node(level, level.battery.ends[1])) ? '전구를 옮기거나, 전지의 하얀 동그라미에서 전선을 그으세요' : readyGo() ? '다 이었으면 오른쪽 아래 스위치를 누르세요' : '노란 테두리가 있는 동그라미까지 전선을 이으세요';
    if (k === 'night') return phase === 'play' ? '오른쪽 아래 스위치를 누르면 몬스터가 걷기 시작해요' : S.n.stop === 'ahead' ? '다음 방이 어두워 멈췄어요. 반짝이는 방을 누르세요' : S.n.stop ? '어두워서 멈췄어요. 몬스터가 있는 방을 켜세요' : S.n.on.filter(Boolean).length > 2 ? '지나온 방을 눌러 불을 끄세요' : '몬스터가 갈 방을 눌러 불을 켜세요';
    if (k === 'herd') return S.h.n ? `심술쟁이를 우리로 모세요. ${level.limit - S.h.n}번 더 누를 수 있어요` : '아래 스위치를 눌러 심술쟁이를 우리로 모세요';
    return `${S.found + 1}번째 상자. ` + (S.pick >= 0 ? '이 그림이 맞으면 오른쪽 아래 단추를 누르세요' : S.log.length >= level.tests ? '세 번 다 뺐어요. 맞는 그림을 고르세요' : S.log.length ? `맞는 그림을 고르세요. ${level.tests - S.log.length}번 더 빼 볼 수 있어요` : '전구를 눌러 하나를 빼 보세요');
  }
  function sync() { // 단추와 글은 바뀔 때만 고친다
    const k = level.kind, t = tale || map || end ? '' : note && T - noteT < noteL || phase === 'show' ? note : todo(); if (tip.textContent !== t) tip.textContent = t; tip.hidden = !t; bar.draw(level, leftNow()); const r = demo?.go || readyGo(), down = phase === 'show'; if (go.hidden !== !(r || down && k === 'wire')) go.hidden = !(r || down && k === 'wire'); const src = img[down ? 'sw-on' : 'sw-off'].src; if (goPic.src !== src) goPic.src = src; go.classList.toggle('down', down);
    const call = k === 'wire' ? '누르면 불이 켜져요' : k === 'night' ? '누르면 걷기 시작해요' : '이 그림이에요'; if (goTip.textContent !== call) goTip.textContent = call; undo.hidden = k !== 'wire'; redo.hidden = k !== 'wire' && k !== 'herd'; const w = k === 'wire' ? '모두 지우기' : '처음부터'; if (redo.textContent !== w) redo.textContent = w; undo.disabled = phase !== 'play' || !S.hist?.length; lamp.disabled = phase !== 'play'; redo.disabled = phase !== 'play' || (k === 'wire' ? !S.w.size : k === 'herd' ? !S.h.n : true);
  }
  // 힌트: 한 번 도전한 뒤에 열린다. 누르면 무엇을 보여 주는지와 깎일 점수가 먼저 나오고, 그것을 한 번 더 눌러야 열린다. 본 수는 기기와 서버 기록에 남아 새로고침해도 점수가 깎인다
  let seen = 0, tips = null; const closeTips = () => { tips?.remove(); tips = null; }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0), cutoff = (pt, n = seen) => pt ? Math.max(5, pt - CUT[n]) : 0;
  const hintSay = () => say(level.hints[seen - 1], 6);
  lamp.onclick = () => { if (tips) return closeTips(); if (phase !== 'play' || end || card || tale) return; if (!(info(level).c > 0)) return say('먼저 한 번 도전해 보세요. 그다음에 힌트가 열려요'); if (seen) hintSay(); else say('힌트를 보면 점수만 깎이고 별은 그대로예요', 6); const n = seen + 1; if (n > 3) return;
    const born = performance.now(), my = tips = el('button', 'tips', el('b', '', `힌트 ${n} 보기`), el('span', '', ['생각할 점', '눈여겨볼 곳', level.third][n - 1]), el('small', '', `${CUT[n] - CUT[seen]}점 깎여요`)); setTimeout(() => { if (tips === my) closeTips(); }, 8000); my.onclick = () => { if (performance.now() - born < 450) return; seen = n; ctx.store.set('hint-' + level.id, seen); closeTips(); hintSay(); }; box.append(my); };
  const cost = (pt, c) => pt ? Math.max(pt / 2, pt - 2 * c) : 0; // 다시 도전할 때마다 2점씩, 절반까지만
  function record(r, st, sh) {
    const key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (ctx.replay) { clock = 0; return; } const n = info(level).c || 0, won = r === 'win', did = ctx.store.get('did', {}), ok = won || info(level).ok; got = cutoff(cost(POINTS[st], n)); if (seen && sh) sh += `, 힌트 ${seen}개 봄`;
    if (!won && r === 'fail' && sh) did[level.id] = { ...did[level.id], bad: sh }; if (won && !(did[level.id]?.st >= st)) did[level.id] = { ...did[level.id], st, t: `${level.way} (${sh})`, c: did[level.id]?.c || (n ? `${did[level.id]?.bad ? did[level.id].bad + '을 보고 ' : ''}${n}번 고쳐 봄` : '') }; ctx.store.set('did', did);
    const row = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.about, ok ? did[l.id]?.t || '' : '', '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === level || info(l).c).map(l => l === level ? row(l, n + 1, ok) : row(l, info(l).c, info(l).ok));
    ctx.record({ s: level.id, r, st, sc: got, d: Math.round(clock), l: leaves, sh }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])) }, facts); leaves = 0; clock = 0;
  }
  function verdict(st, sh, why, wait, quiet) { // 결과가 정해지는 순간 바로 기록해서, 끝 장면에서 새로고침해도 없던 일이 되지 않는다
    phase = 'show'; showT = 0; result = { st, why, wait, left: Math.max(0, leftNow()) }; if (level.kind !== 'wire') ctx.store.set('run-' + level.id, null); if (!quiet) { say(st ? { wire: '두 집 모두 밝아요', night: '잠자리에 도착했어요', herd: '심술쟁이를 잡았어요' }[level.kind] : why); st ? setTimeout(yay, level.kind === 'wire' ? 500 : 100) : setTimeout(boo, 300); } record(st ? 'win' : 'fail', st, sh);
  }
  function finish() {
    const { st, why, left } = result, row = el('div', 'stars'); for (let i = 0; i < st; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - st)); const next = st && ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), fix = level.kind === 'wire' && !st, again = el('button', next ? '' : 'main', fix ? '전선 고치기' : '다시'), ahead = next && el('button', 'main', '다음'), m = meter(), L = level, M = marks(L);
    const more = st === 3 ? '' : st ? { wire: `전선을 ${M[st] - left}칸 더 아끼면 별 하나 더`, night: '지나온 방을 더 빨리 끄면 별 하나 더', herd: `${M[st] - left}번 덜 누르면 별 하나 더`, box: '덜 틀리면 별 하나 더' }[L.kind] : why;
    out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; const w = L.kind === 'wire' ? snap() : null; reset(); if (w) restore(w); say(''); }; if (ahead) ahead.onclick = () => enter(next);
    end = el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : st ? '성공!' : '아쉬워요'), ...(st ? [m.b, el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`)] : []), ...(more ? [el('small', '', more)] : []), ...(!st && !seen ? [el('small', 'tipoff', '왼쪽 아래 힌트 단추를 쓸 수 있어요')] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
    if (st) { const my = end; let k = 0; const step = () => { if (end !== my || dead) return; k = Math.min(left, k + Math.max(.34, left / 24)); m.draw(L, k); tone(440 + k * 14, 0, .06, 'triangle', .08); if (k < left) setTimeout(step, 50); }; m.draw(L, 0); setTimeout(step, 350); }
  }
  function enter(l = level) {
    stopTale(); level = l; flip = l.kind === 'box' ? 1 : side; map?.remove(); map = null; end?.remove(); end = null; clock = 0; touched = false; seen = hintsOf(l.id); closeTips(); back.replaceChildren(`${l.no}단계`, el('span', '', ' ' + TITLES[l.no - 1])); ask.hidden = false; say(''); reset();
    // 새로고침해도 두던 것이 그대로 이어진다. 밤길은 걷던 중에 벗어났으면 한 번 도전한 것으로 센다
    const r = ctx.store.get('run-' + l.id, null);
    try { if (l.kind === 'wire' && r) { if (!r.b || !r.b.every((q, i) => G.fits(l, r.b, i, q))) throw 0; restore({ b: r.b, w: r.w.slice(0, l.wires) }); } if (l.kind === 'herd' && r) { for (const k of r) pushKeyQuiet(k); S.p = [...r]; if (S.h.r === l.cage || S.h.n >= l.limit) throw 0; } if (l.kind === 'box' && r) Object.assign(S, { found: r.found, wrong: r.wrong, log: r.log }); if (l.kind === 'night' && r) { ctx.store.set('run-' + l.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); } } catch { reset(); }
    fit(); if (!ctx.store.get('intro-' + (l.tale || '') + l.id, 0)) startTale();
  }
  const pushKeyQuiet = k => { S.h = G.press(level, S.h, k); S.from = S.h.r; };

  /* 시작 장면 */
  let held = null;
  function startTale() {
    closeHelp(); closeTips(); held = { S, phase, clock }; box.classList.add('telling'); const scenes = STORY[level.id].map(s => s.show === 'order' ? { ...s, text: `달아날 때는 <b>위, ${flip > 0 ? '오른쪽, 아래, 왼쪽' : '왼쪽, 아래, 오른쪽'}</b> 차례로 살펴요` } : s);
    tale = storyCard(box, { scenes, onStep(k) { const s = scenes[k]; reset(); demo = { ...s, t: 0, n: 0 }; phase = 'intro'; hand.hide(); box.classList.toggle('showgo', !!s.go); bar.b.classList.toggle('glow', s.show === 'goal'); DEMO[s.show]?.(0, 0); fit(); }, onEnd() { const h = held; stopTale(); ctx.store.set('intro-' + (level.tale || '') + level.id, 1); S = h.S; phase = h.phase; clock = h.clock; fit(); } }); fit();
  }
  function stopTale() { tale?.close(); tale = null; demo = null; held = null; hand.hide(); box.classList.remove('telling', 'showgo'); bar.b.classList.remove('glow'); }
  const point = (x, y, down) => hand.at(...px(x, y), down), hit = (t, dt, a) => t >= a && t - dt < a;
  const path = (...v) => v.slice(1).map((b, i) => G.edge(v[i], b));
  const DEMO = { // t: 장면이 시작된 뒤의 시간. 되풀이해서 보여 준다
    loop(t, dt) { // 왼쪽 집 하나만: 전지 왼쪽 끝에서 나가 전구를 지나 오른쪽 끝으로 돌아온다
      const A = [70, 69, 68, 67, 56, 45, 34], B = [36, 47, 48, 49, 50, 51, 62, 73, 72], all = [...path(...A), ...path(...B)]; const k = Math.floor(clamp(t * 11, 0, all.length)); S.w = new Set(all.slice(0, k)); if (k === all.length && !S.on) { S.on = true; S.p = G.power(S.l, S.w); S.t = 0; tone(520, 0, .2); } if (t > 5.5) { demo.t = 0; S.on = false; } },
    draw(t) { const way = [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0]], k = clamp((t - .7) * 3, 0, way.length - 1), i = Math.floor(k), p = D(way[i]), q = D(way[Math.min(i + 1, way.length - 1)]); S.w = new Set(way.slice(0, i + 1).slice(1).map((b, j) => G.edge(G.node(level, way[j]), G.node(level, b)))); if (t > 3.6) { const m = D([4.5, 0]); if (t > 4.1) S.w.delete(G.edge(4, 5)); point(...m, t > 4 && t < 4.4); } else point(mix(p[0], q[0], k - i), p[1], t > .6 && t < 2.5); if (t > 5.4) demo.t = 0; },
    move(t) { const to = [8, 5], from = level.at[1], k = ease((t - .8) / 1.4), A = D([from[0] + 1, from[1]]), B = D([to[0] + 1, to[1]]), x = mix(A[0], B[0], k), y = mix(A[1], B[1], k); if (t < 2.6) S.drag = { i: 1, moved: t > .8, x, y, to: k < .5 ? from : to, ok: true }; else { S.drag = null; S.b[1] = to; } point(x - 30, y - 50, t > .6 && t < 2.6); if (t > 4) { S.b = level.at.map(q => [...q]); settle(); demo.t = 0; } },
    stop(t, dt) { S.acc += dt; while (S.acc > 1 / 60) { S.acc -= 1 / 60; S.n.step(); } S.n.e = level.energy; if (t > 3.2) { reset(); phase = 'intro'; demo.t = 0; } },
    tap(t, dt) { const [x, y] = mid(1); if (hit(t, dt, 1.4) || hit(t, dt, 3.6)) { S.n.on[1] = !S.n.on[1]; tone(S.n.on[1] ? 620 : 380, 0, .1); } point(x, y - 80, t > 1.3 && t < 1.7 || t > 3.5 && t < 3.9); if (t > 5) { reset(); phase = 'intro'; demo.t = 0; } },
    doll(t, dt) { if (t === 0) { S.n.on.fill(false); S.n.on[1] = S.n.on[2] = S.n.on[3] = true; S.n.k = 1; S.n.u = .3; } S.acc += dt * 1.5; while (S.acc > 1 / 60) { S.acc -= 1 / 60; S.n.step(); } S.n.e = level.energy; if (S.n.k >= 6) { reset(); phase = 'intro'; demo.t = -dt; } },
    drain(t, dt) { if (t === 0 || demo.t < dt) S.n.on.fill(true); S.n.e = Math.max(0, level.energy * (1 - Math.max(0, t - .6) / 2.4)); S.n.u = .5; S.n.stop = S.n.e ? '' : 'dark'; if (!S.n.e) S.n.on.fill(false); if (t > 4.4) { S.n.on.fill(true); demo.t = 0; } },
    flee(t, dt) { const k = demoKey(); if (hit(t, dt, 1)) pushKey(k); if (t > 2.8) { reset(); phase = 'intro'; demo.t = 0; } },
    pair(t, dt) { const k = 4, [x, y] = KEY(k); if (hit(t, dt, 1.2) || hit(t, dt, 3)) pushKey(k); point(x, y, t > 1.1 && t < 1.5 || t > 2.9 && t < 3.3); if (t > 4.6) { reset(); phase = 'intro'; demo.t = 0; } },
    pull(t, dt) { const [x, y] = seat(2); if (hit(t, dt, 1.2)) pull(2); if (hit(t, dt, 3.4)) pull(2); point(x, y - 60, t > 1.1 && t < 1.5 || t > 3.3 && t < 3.7); if (t > 4.6) { reset(); phase = 'intro'; demo.t = 0; } },
    pick(t, dt) { if (t === 0) { S.log = [2]; S.out = 2; S.up = 1; } const [x, y] = CARD(2); if (hit(t, dt, 1.2)) S.pick = 2; point(x + 104, y + 130, t > 1.1 && t < 1.5); if (t > 3.6) { S.pick = -1; demo.t = .01; } },
  };
  const demoKey = () => 2; // 처음 방의 불을 켜는 스위치. 처음 방에는 이 스위치뿐이다
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() {
    closeHelp(); const M = marks(level), sky = { village: img['bg-village'].src, room: img['bg-room'].src }, l = level, a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); card = helpCard(box, { ...help(img, sky)[l.id], onClose: () => { card = null; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${l.aim}</p><div>${[0, 1, 2].map(i => `<span><i>${'★'.repeat(i + 1)}</i>${!i ? '성공' : { wire: `전선 ${M[i]}칸 남기기`, night: `전지 ${M[i]}칸 남기기`, herd: `${l.limit - M[i]}번 안에`, box: i === 2 ? '한 번도 안 틀리기' : '한 번만 틀리기' }[l.kind]}</span>`).join('')}</div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.onclick = e => { e.stopPropagation(); startTale(); };
  }
  ask.onclick = () => { if (!map && !end && !tale && phase === 'play') showHelp(); };
  undo.onclick = () => { if (phase !== 'play' || !S.hist.length) return; restore(S.hist.pop()); keepWire(); tone(300, 0, .1); };
  redo.onclick = () => { if (phase !== 'play' || end || card) return; if (level.kind === 'wire') { S.hist.push(snap()); S.w = new Set(); keepWire(); } else { record('quit', 0, '중간에 처음부터 다시 함'); ctx.store.set('run-' + level.id, null); reset(); } tone(200, 0, .15); };
  go.onclick = () => { if (!readyGo() || end || card || tale) return; touched = true; closeTips(); tone(180, 0, .08, 'square', .1); if (level.kind === 'wire') wireGo(); else if (level.kind === 'night') { phase = 'run'; ctx.store.set('run-' + level.id, 1); say(''); } else boxGo(); };

  let id = null; const free = () => !map && !end && !card && !tale;
  cv.onpointerdown = e => { if (!free() || id !== null) return; if (tips) return closeTips(); const [x, y] = at(e); if (level.kind === 'night') { if (phase === 'play') return say('먼저 오른쪽 아래 스위치를 누르세요'); if (phase !== 'run') return; for (let i = 0; i < level.rooms; i++) { const [a, b] = roomAt(i); if (x > a && x < a + RW && y > b && y < b + RH) { S.n.tap(i); tone(S.n.on[i] ? 620 : 380, 0, .09); touched = true; } } return; }
    if (phase !== 'play') return; if (level.kind === 'herd') return herdAct.down(x, y); if (level.kind === 'box') return boxAct.down(x, y); id = e.pointerId; try { cv.setPointerCapture(id); } catch {} wireAct.down(x, y); };
  cv.onpointermove = e => { if (e.pointerId === id) wireAct.move(...at(e)); }; cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId !== id) return; id = null; if (level.kind === 'wire') wireAct.up(...at(e)); };

  function guide() { // 첫 수를 둘 때까지 손가락이 누를 수 있는 곳을 돌아가며 가리킨다
    if (touched || phase !== 'play' || level.kind === 'night' || level.kind === 'wire' && S.w.size || level.kind === 'herd' && S.h.n || level.kind === 'box' && S.log.length) return hand.hide(); const n = Math.floor(T / 1.5), down = T % 1.5 > .6 && T % 1.5 < 1, L = level.kind === 'wire' ? [D(level.battery.ends[0]), [D([S.b[0][0] + 1, 0])[0] - 30, D(S.b[0])[1] - 50], D(level.battery.ends[1]), [D([S.b[1][0] + 1, 0])[0] - 30, D(S.b[1])[1] - 50]] : level.kind === 'herd' ? level.pairs.map((_, k) => KEY(k)) : [0, 1, 2, 3].map(i => [seat(i)[0], seat(i)[1] - 60]); point(...L[n % L.length], down);
  }
  function tick(dt) {
    if (S.hitT != null) S.hitT += dt; if (S.move < 1) S.move = Math.min(1, S.move + dt / .45); if (S.on || S.open) S.t += dt; if (demo) { demo.t += dt; DEMO[demo.show]?.(demo.t, dt); return; }
    if (phase === 'run') nightTick(dt); if (phase === 'show' && !end) { showT += dt; if (result) { if (showT > result.wait) finish(); } else if (level.kind === 'box' && showT > 3.4) boxNext(); } guide();
  }
  function draw() { g.setTransform(1, 0, 0, 1, 0, 0); if (under) g.drawImage(under, 0, 0); g.setTransform(ratio * K, 0, 0, ratio * K, ratio * DX, ratio * DY); ({ wire: drawWire, night: drawNight, herd: drawHerd, box: drawBox })[level.kind](); }
  function openMap() {
    if (phase === 'run') { ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 나감'); reset(); } closeHelp(); closeTips(); stopTale(); hand.hide(); ask.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no)), el('em', '', TITLES[l.no - 1])), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계 ${TITLES[l.no - 1]}${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '회로 연결'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return; T += dt; if (!end && !card) { if (!tale && phase !== 'show') clock += dt; tick(dt); } else if (!demo) hand.hide(); sync(); draw(); }
  // 꼼수 막기: 밤길을 걷던 중에 화면을 내리면 멈춰 놓고 생각할 수 없게 한 번 도전한 것으로 세고 처음부터 한다. 나머지는 시간 제한이 없어 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) return; leaves++; if (phase !== 'run') return; ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); reset(); say('화면을 벗어나 처음부터 다시 해요'); };
  document.addEventListener('visibilitychange', hidden);
  reset(); fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, left: leftNow(), S, puzzle: level.kind === 'box' ? puzzle() : 0 }), px, D: p => px(...D(p)), bulbAt: q => px(D([q[0] + 1, 0])[0], D(q)[1] - 55), room: i => px(...mid(i).map((v, k) => v - k * 80)), key: k => px(...KEY(k)), seat: i => px(seat(i)[0], seat(i)[1] - 60), cardOf: j => { const [x, y] = CARD(order().indexOf(j)); return px(x + 104, y + 104); } } : {}) };
}
