import { LEVELS, CUT } from './levels.js';
import * as G from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';
import { loadCss, loadPics, face } from '../../shared/pics.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['battery', 'bulb-off', 'bulb-on', 'box', 'sw-off', 'sw-on', 'idle', 'scared', 'joy', 'walk1', 'walk2', 'imp', 'imp-run', 'dazzled', 'cage', 'zapped', 'bg-village', 'bg-room'];
const POINTS = [0, 16, 26, 40], INK = '#2c2350', LAMP = ['#e2664a', '#3f8fd6', '#45a86a', '#e0a11f', '#9a62cf'], MARKS = ['●', '▲', '■', '◆', '★']; // 몰기: 스위치와 방을 잇는 빛깔과 무늬
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z', star = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t;

// 그림을 끝내 못 받았을 때의 모양: [너비, 높이, svg]
const spare = n => {
  if (n.startsWith('bg')) return [1920, 1080, '<path fill="#3a3f78" d="M0 0h1920v1080H0z"/><path fill="#2b2f5c" d="M0 760h1920v320H0z"/>'];
  if (n.startsWith('bulb')) return [196, 322, `<circle cx="98" cy="100" r="88" fill="${n === 'bulb-on' ? '#ffe27a' : '#c3ccdc'}" stroke="#55627f" stroke-width="8"/><path d="M58 190h80v124H58z" fill="#7c8db8"/>`];
  if (n.startsWith('sw')) return [280, 240, `<rect x="10" y="120" width="260" height="110" rx="30" fill="#55627f"/><path d="M140 140L${n === 'sw-on' ? 210 : 70} 30" stroke="${n === 'sw-on' ? '#ff9d2e' : '#c3ccdc'}" stroke-width="34" stroke-linecap="round"/>`];
  if (n === 'battery') return [348, 196, '<path d="M8 24h290v148H8z" fill="#3aa35c"/><path d="M200 24h98v148h-98zM298 66h42v64h-42z" fill="#e0a52e"/>'];
  if (n === 'box') return [510, 353, '<rect x="6" y="6" width="498" height="341" rx="26" fill="#a8743f" stroke="#6e4722" stroke-width="12"/>'];
  if (n === 'cage') return [416, 294, '<path d="M12 12h392v270H12zM90 12v270M168 12v270M246 12v270M324 12v270" fill="none" stroke="#a8743f" stroke-width="18"/>'];
  return [300, 300, `<g transform="scale(3)">${face(n.startsWith('imp') || n === 'dazzled' ? '#7ccf3f' : '#a58be0', n === 'joy' ? 'joy' : ['scared', 'zapped', 'dazzled'].includes(n) ? 'wow' : 'flat')}</g>`];
};

export async function mount(root, ctx) {
  await loadCss(here('../01/game.css'), 'g1'); await loadCss(here('game.css'), 'g5');
  const img = await loadPics(NAMES, n => here(`img/${n}.webp`), spare);
  const digit = +String(ctx.seed || '').slice(-1) || 0, side = !ctx.teacher && digit % 2 ? -1 : 1, swap = !ctx.teacher && (digit >> 1) % 2 === 1; let flip = side; // 학번 홀짝으로 좌우가 뒤집혀 보인다(계산은 같음)
  // 번호가 거꾸로 붙는 학생도 조건은 작은 번호부터 차례로 읽게, 같은 꼴의 조건끼리 줄을 바꾼다
  const ALL = LEVELS.map(l => { if (!swap || l.kind !== 'cond') return l; const sig = q => q.on.length + '-' + (q.out?.length || 0), first = q => q.out ? -q.out[0] : -q.on[0] || 0, pool = {}; for (const q of l.cond) (pool[sig(q)] ??= []).push(q); for (const k in pool) pool[k].sort((a, b) => first(a) - first(b)); return { ...l, cond: l.cond.map(q => pool[sig(q)].shift()) }; });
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
  const cells = l => l.kind === 'cond' ? 3 : l.kind === 'night' ? l.cells : l.kind === 'herd' ? l.limit : l.chances;
  const marks = l => l.kind === 'cond' ? [1, 2, 3] : l.kind === 'night' ? [1, Math.ceil(l.two * l.cells), Math.ceil(l.three * l.cells)] : [1, l.two, l.three];
  const leftNow = () => level.kind === 'cond' ? Math.max(1, 3 - S.tries) : level.kind === 'night' ? S.n.e / level.energy * level.cells : level.kind === 'herd' ? level.limit - S.h.n : level.chances - S.wrong;
  const meter = () => { const row = el('div'), b = el('div', 'left', el('em'), row); let was = ''; return { b, draw(l, left) { const n = cells(l), key = l.id + left.toFixed(1); if (key === was) return; was = key; const M = marks(l); b.firstChild.textContent = l.kind === 'cond' ? '지금 맞히면' : l.unit; b.classList.toggle('only', l.kind === 'cond'); b.style.setProperty('--w', n > 30 ? '10px' : n > 14 ? '15px' : n > 5 ? '22px' : '46px');
    if (row.children.length !== n || row.dataset.l !== l.id) { row.dataset.l = l.id; row.replaceChildren(...Array.from({ length: n }, (_, i) => { const c = el('i', '', el('b')), k = M.lastIndexOf(i + 1); if (k >= 0) { const u = el('u'); u.innerHTML = star; c.append(u); } return c; })); }
    [...row.children].forEach((c, i) => { c.firstChild.style.width = clamp(left - i, 0, 1) * 100 + '%'; c.querySelector('u')?.classList.toggle('on', i ? left >= i + 1 : l.kind === 'box' ? left >= 1 : l.kind !== 'night' || left > 0); }); } }; };
  const bar = meter(), tip = el('span', 'tip'), hint = el('div', 'hint', el('div', '', bar.b, tip));
  const say = (t, long = 2.8) => { if (t) closeTips(); note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');

  const undo = el('button'), redo = el('button', '', '처음부터'), lamp = el('button', 'ico lamp'), tray = el('div', 'tray', undo, redo), goTip = el('span', 'call'), goPic = el('img'), conds = el('div', 'conds'), go = el('button', 'go', goTip, goPic, el('strong', '', '확인')); goPic.alt = ''; goPic.draggable = false; go.setAttribute('aria-label', '스위치');
  undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/></svg>되돌리기';
  lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; lamp.setAttribute('aria-label', '힌트 보기'); // 3차시와 같은 그림, 같은 자리
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), hint, conds, tray, go); root.append(box); const hand = finger(box);

  // 1280×768 화면을 기기에 맞춘다. 시작 장면 동안에는 글 카드 아래 남는 자리에 맞춰 줄인다
  let ratio = 1, vw = 1, vh = 1, K = 1, DX = 0, DY = 0, under = null, glowPic = null;
  const X = x => flip > 0 ? x : 1280 - x;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, 1.5); if (cv.width !== Math.round(vw * ratio) || cv.height !== Math.round(vh * ratio)) { cv.width = Math.round(vw * ratio); cv.height = Math.round(vh * ratio); }
    fitList(); K = Math.min(vw / 1280, vh / 768); DY = (vh - 768 * K) / 2; const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 8 : vh < 500 ? 54 : 0; if (level.kind === 'cond' && conds.offsetHeight) { const up = c ? top : vh < 500 ? 54 : 66, free = vh - up - conds.offsetHeight - 8; K = Math.min(vw / 1280, free / 510); DY = up + (free - 510 * K) / 2 - 140 * K; } else if (top > DY + 140 * K) { K = Math.min(vw / 1280, (vh - top - 4) / 600); DY = top - 140 * K; } DX = (vw - 1280 * K) / 2; paint(); };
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

  /* ── 1. 조건 맞추기(전선 잇기). 동그라미에서 동그라미로 끌면 전선 한 가닥. 부품은 끌어서 옮기고 전선은 붙어 다닌다 ── */
  const ARM = 80, FORK = 32, TALL = { bat: [44, 44], sw: [82, 26], two: [66, 50], bulb: [122, 26] }, SEAT = { x0: 112, x1: 1168, y0: 268, y1: 596 }; // ARM: 부품 가운데에서 동그라미까지
  const ring = t => { const p = S.c.owner[t], q = S.at[p], e = t - S.c.P[p].a; return [q[0] + (e ? ARM : -ARM), q[1] + (S.c.P[p].t === 'two' && e ? e === 1 ? -FORK : FORK : 0)]; }, dirOf = t => t - S.c.P[S.c.owner[t]].a ? 1 : -1;
  const clash = (i, x, y) => { const [u, d] = TALL[S.c.P[i].t]; return S.at.some((q, j) => { if (j === i) return false; const [U, D] = TALL[S.c.P[j].t]; return Math.abs(q[0] - x) < 2 * ARM + 24 && y - u < q[1] + D && y + d > q[1] - U; }) || x > 1040 && y > 610; };
  const named = (t, k, l = level) => { const n = t === 'sw' ? l.sw + (l.two || 0) : l[t]; return swap && n > 1 ? n - k : k + 1; }; // 학번에 따라 번호가 거꾸로 붙는다
  const jos = s => s.replace(/(\d)(을|를|은|는|이|가|과|와)(?= )/g, (_, d, j) => { const k = '을은이과'.includes(j) ? '을은이과'.indexOf(j) : '를는가와'.indexOf(j); return d + ('1368'.includes(d) ? '을은이과' : '를는가와')[k]; }); // 숫자 뒤 조사 맞추기
  const spell = (s, l = level) => l.kind !== 'cond' ? s : jos(s.replace(/([SB])(\d)(?:\+[SB](\d))?/g, (_, t, a, b) => (t === 'S' ? '스위치 ' : '전구 ') + [a, b].filter(Boolean).map(k => named(t === 'S' ? 'sw' : 'bulb', k - 1, l)).sort().join(', ')));
  const snap = () => ({ w: S.w.map(a => [...a]), at: S.at.map(q => [...q]) }), restore = s => { S.w = s.w.map(a => [...a]); S.at = s.at.map(q => [...q]); stale(); }, stale = () => { S.seen = null; S.why = ''; S.live = null; };
  const keepWire = () => phase !== 'intro' && ctx.store.set('run-' + level.id, snap());
  const wired = t => S.w.some(a => a.includes(t)), nearRing = (x, y, r = 40) => { let b = -1, m = r; for (let t = 0; t < S.c.n; t++) { const [a, c] = ring(t), d = Math.hypot(a - x, c - y); if (d < m) { m = d; b = t; } } return b; };
  const curve = (p, dp, q, dq) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]), c = clamp(d * .42, 26, 150), out = []; for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t, a = u * u * u, b = 3 * u * u * t, e = 3 * u * t * t, f = t * t * t; out.push([a * p[0] + b * (p[0] + dp * c) + e * (q[0] + dq * c) + f * q[0], a * p[1] + b * (p[1] + 14) + e * (q[1] + 14) + f * q[1]]); } return out; };
  const cable = ([a, b]) => curve(ring(a), dirOf(a), ring(b), dirOf(b)), far = (pts, x, y) => Math.min(...pts.map(([a, b]) => Math.hypot(a - x, b - y)));
  function link(a, b) { if (a === b) return; if (S.w.some(w => w.includes(a) && w.includes(b))) return say('이미 이어져 있어요'); S.hist.push(snap()); S.w.push(a < b ? [a, b] : [b, a]); stale(); touched = true; tone(620, 0, .1, 'triangle', .16); keepWire(); }
  const condAct = {
    down(x, y) { S.live = null;
      const t = nearRing(x, y); if (t >= 0) { if (S.tap >= 0 && S.tap !== t) { const a = S.tap; S.tap = -1; link(a, t); return; } S.pen = { a: t, x, y, sx: x, sy: y, far: false }; return; } S.tap = -1;
      const i = S.at.findIndex((q, j) => { const [u, d] = TALL[S.c.P[j].t]; return Math.abs(x - q[0]) < 72 && y > q[1] - u && y < q[1] + d; }); if (i >= 0) { S.drag = { i, from: [...S.at[i]], ox: S.at[i][0] - x, oy: S.at[i][1] - y, sx: x, sy: y, moved: false, before: snap() }; return; }
      let best = -1, m = 24; S.w.forEach((a, k) => { const d = far(cable(a), x, y); if (d < m) { m = d; best = k; } }); if (best >= 0) { S.hist.push(snap()); S.w.splice(best, 1); stale(); tone(240, 0, .12, 'triangle', .14); keepWire(); } },
    move(x, y) { const p = S.pen, d = S.drag; if (p) { p.x = x; p.y = y; if (Math.hypot(x - p.sx, y - p.sy) > 22) p.far = true; } if (d) { if (Math.hypot(x - d.sx, y - d.sy) > 10) d.moved = true; if (d.moved) { S.at[d.i] = [clamp(x + d.ox, SEAT.x0, SEAT.x1), clamp(y + d.oy, S.c.P[d.i].t === 'bulb' ? SEAT.y0 : 230, SEAT.y1)]; d.bad = clash(d.i, ...S.at[d.i]); } } },
    up(x, y) { const p = S.pen, d = S.drag; S.pen = S.drag = null; if (p) { const t = nearRing(x, y, 54); if (!p.far) { S.tap = S.tap === p.a ? -1 : p.a; if (S.tap >= 0) tone(520, 0, .07); } else if (t >= 0 && t !== p.a) link(p.a, t); else if (t < 0) say('다른 동그라미까지 끌어 주세요'); } if (d?.moved) { if (d.bad) { S.at[d.i] = d.from; return say('다른 부품과 겹쳐서 놓을 수 없어요'); } S.hist.push(d.before); touched = true; tone(330, 0, .1, 'triangle', .14); keepWire(); } },
  };
  // 조건: 맨 아래 가운데(단추 사이)에 번호와 글씨만 적는다. 부품을 가리지 않는다(2027-01-01 선생님)
  function fitList() { // 조건 카드는 화면 한가운데에 두고, 양옆 단추 사이에 들어가는 가장 큰 글씨를 고른다. 게임 그림은 카드 위쪽에만 그린다
    if (level.kind !== 'cond' || !conds.dataset.id) return; const small = vh < 500, edge = small ? 84 : Math.max(tray.offsetLeft + tray.offsetWidth, 168) + 14, sheet = conds.firstChild, N = level.cond.length, max = small ? 14 : Math.round(clamp(vh * .033, 20, 30));
    all: for (let f = max; f >= 10; f--) for (const n of f > max * .7 ? [N] : [N, Math.ceil(N / 2)]) { conds.style.fontSize = f + 'px'; conds.style.setProperty('--n', n); if (sheet.offsetWidth <= vw - edge * 2) break all; }
    conds.style.height = sheet.offsetHeight + (small ? 8 : Math.max(28, 116 - sheet.offsetHeight)) + 'px';
  }
  const part = q => { const s = spell(q.say), m = s.match(/^(처음에는|.*?면|.*?도) (.*)$/); return m ? [m[1], m[2]] : ['', s]; }; // '언제'와 '어떻게 되나'를 두 줄로 나눈다
  function drawList() { const k = level.kind === 'cond'; if (conds.hidden === k) conds.hidden = !k; if (!k) return; const key = level.id; if (conds.dataset.id !== key) { conds.dataset.id = key; box.classList.add('cond'); undo.hidden = redo.hidden = false; conds.replaceChildren(el('div', 'sheet', el('b', '', '조건'), el('div', '', ...level.cond.map((q, i) => { const b = el('button', '', el('em', '', String(i + 1)), el('span', '', el('small', '', part(q)[0]), el('strong', '', part(q)[1])), el('i')); b.onclick = () => { if (phase !== 'play' || tale) return; if (S.seen) { S.live = { k: i, t: 0, run: S.seen[i] }; tone(480, 0, .08); } else say('이은 다음 확인을 누르면 이 조건들을 차례로 해 봐요'); }; return b; })))); fit(); document.fonts?.ready.then(() => dead || fit()); }
    const now = state(); [...conds.firstChild.lastChild.children].forEach((b, i) => { const res = S.seen?.[i] ?? (S.show && (i < S.show.k || i === S.show.k && S.show.t > 1) ? S.show.runs[i] : null), c = (res ? res.ok ? 'ok' : 'no' : '') + (now?.k === i ? ' on' : ''); if (b.className !== c) { b.className = c; b.lastChild.textContent = res ? res.ok ? '○' : '×' : ''; } }); conds.classList.toggle('show', demo?.show === 'rule'); }
  const state = () => S.live ? { k: S.live.k, run: S.live.run, t: S.live.t } : S.show ? { k: S.show.k, run: S.show.runs[S.show.k], t: S.show.t } : null; // 지금 보여 주는 조건
  function drawCond() {
    const now = state(), c = demo?.show === 'fork' ? { on: S.forkOn ? [0] : [] } : now && level.cond[now.k], lit = now && now.t > .55 ? now.run : null, glowK = lit ? ease((now.t - .55) / .35) : 0; g.lineCap = g.lineJoin = 'round';
    // 힌트 3: 맞는 선 몇 가닥을 흐리게
    if (seen > 2 && !demo) for (const a of level.sol.slice(0, level.show)) if (!S.w.some(w => w[0] === a[0] && w[1] === a[1])) line(cable(a), '#ffe9a870', 13);
    const robbed = i => c?.out && i === S.c.P.length - level.bulb + c.out[0]; // 도둑이 전구를 들고 가면 그 자리의 길이 끊긴다
    S.at.forEach((q, i) => { const [x, y] = q; if (S.c.P[i].t === 'two') { line([[x - ARM, y], [x - 30, y]], INK, 12); for (const d of [-FORK, FORK]) line([[x + 30, y + d], [x + ARM, y + d]], INK, 12); } else if (robbed(i) && now.t > .3) { line([[x - ARM, y], [x - 46, y]], INK, 12); line([[x + 46, y], [x + ARM, y]], INK, 12); } else line([[x - ARM, y], [x + ARM, y]], INK, 12); });
    S.w.forEach((a, i) => { const pts = cable(a), f = lit && !lit.hot ? lit.flow[i] : 0, hot = lit?.hot; line(pts, INK, 14); line(pts, Math.abs(f) > .02 ? '#ffcf4d' : hot ? '#ff5a36' : '#e2664a', 8); if (Math.abs(f) > .02) for (let j = 0; j < 3; j++) { const u = (T * .6 + j / 3) % 1, m = (f > 0 ? u : 1 - u) * 24, k = Math.min(23, m | 0), p = pts[k], q = pts[k + 1]; disc(mix(p[0], q[0], m - k), mix(p[1], q[1], m - k), 4, '#fffdf0'); } });
    let b = 0, s = 0; S.c.P.forEach((p, i) => { const [x, y] = S.at[i], held = S.drag?.i === i && S.drag.moved; if (held) rect(x - 92, y - TALL[p.t][0], 184, TALL[p.t][0] + TALL[p.t][1], 16, S.drag.bad ? '#ff6b4a44' : '#ffcf4d33', S.drag.bad ? '#ff8f6b' : '#ffcf4d', 4);
      if (p.t === 'bat') pic('battery', x, y + 40, 142, { mirror: flip < 0 }); else if (p.t === 'sw') { const k = s++, on = c?.on.includes(k); pic(on ? 'sw-on' : 'sw-off', x, y + 20, 104); word(String(named('sw', k)), x, y - 2, 30, '#1d3350', 700); if (on) glow(x, y - 45, 60, .5); }
      else if (p.t === 'two') { const k = s++; fork(x, y, c?.on.includes(k), named('sw', k)); }
      else { const k = b++; if (robbed(i)) { thief(x, y, now.t, k); return; } const v = lit && !lit.hot ? lit.lit[k] : 0; if (v) glow(x, y - 40, v === 1 ? 100 : 230, (v === 1 ? .15 : .4) * glowK); house(x, y, v, glowK, k, lit?.hot); disc(x - 32, y + 2, 14, '#fff', INK, 3); word(String(named('bulb', k)), x - 32, y + 3, 21, '#1d3350', 700); if (lit && !lit.ok && lit.bad === k && now.t > 1) disc(x, y - 46, 92 + Math.sin(T * 6) * 4, null, '#ff8f6b', 6); } });
    if (lit?.hot) { const [x, y] = S.at[0]; for (let i = 0; i < 7; i++) { const a = T * 9 + i, r = 50 + 40 * ((T * 3 + i * .37) % 1); disc(x + Math.cos(a * 1.7) * r * 1.5, y + Math.sin(a * 2.3) * r, 6, '#ffe27a', '#e2664a', 2); } }
    for (let t = 0; t < S.c.n; t++) { const [x, y] = ring(t), need = phase === 'play' && !S.seen && !wired(t); disc(x, y, 15, '#fff', INK, 5); if (S.tap === t || S.pen?.a === t) disc(x, y, 26, null, '#ffcf4d', 6); else if (need) disc(x, y, 23 + Math.sin(T * 5) * 2, null, '#ffb02e', 4); }
    if (S.pen && (S.pen.far || demo)) { const p = S.pen, t = nearRing(p.x, p.y, 54), to = t >= 0 && t !== p.a ? ring(t) : [p.x, p.y], pts = curve(ring(p.a), dirOf(p.a), to, t >= 0 && t !== p.a ? dirOf(t) : 0); line(pts, INK, 14); line(pts, '#ff9a6e', 8); if (t >= 0 && t !== p.a) disc(...to, 28, null, '#ffcf4d', 6); }
  }
  function fork(x, y, on, n) { // 갈림 스위치. 손잡이가 안 누르면 위, 누르면 아래를 가리킨다
    S.lean ??= {}; const k = S.lean[n] = (S.lean[n] ?? 0) + ((on ? 1 : 0) - (S.lean[n] ?? 0)) * .25, yy = mix(-FORK, FORK, k); rect(x - 50, y - 56, 100, 112, 16, '#aeb6c6', INK, 5); rect(x - 46, y - 52, 92, 98, 13, '#e4e8f0'); for (const d of [-FORK, FORK]) disc(x + 28, y + d, 9, (d > 0) === on ? '#ffcf4d' : '#8f98ad', INK, 3); line([[x - 26, y], [x + 28, y + yy]], INK, 18); line([[x - 26, y], [x + 28, y + yy]], '#e2453c', 10); disc(x - 26, y, 11, '#e2453c', INK, 4); disc(x - 28, y + 32, 15, '#fff', INK, 3); word(String(n), x - 28, y + 33, 22, '#1d3350', 700); }
  function thief(x, y, t, k) { // 심술쟁이가 전구를 들고 달아난다
    const u = ease((t - .25) / .8), dx = (x > 640 ? 1 : -1) * 130 * u, hop = Math.abs(Math.sin(t * 9)) * 12 * (u < 1 ? 1 : .2), a = 1 - .25 * u; if (u > 0) { g.save(); g.setLineDash([9, 8]); disc(x, y - 30, 38, null, '#cfd3ea', 4); g.restore(); } pic('scared', x + 40, y - 3, 56, { a: 1 - u }); pic('imp', x + dx - 6, y + 6 - hop, 78, { a }); pic('bulb-off', x + dx - 6 - (x > 640 ? -34 : 34), y - 34 - hop, 52, { a, rot: .3 }); disc(x, y + 4, 14, '#fff', INK, 3); word(String(named('bulb', k)), x, y + 5, 21, '#1d3350', 700); }
  function house(x, y, lit, k, i, hot) { // 전구와 그 집 몬스터. (x, y)는 받침 가운데
    bulb(x - 32, y + 8, 74, lit, k); const face = lit >= 2 && k > .8 ? 'joy' : hot ? 'zapped' : lit === 1 && k > .8 ? 'idle' : 'scared', hop = face === 'joy' ? Math.abs(Math.sin(T * 7 + i)) * 10 : face === 'scared' ? Math.sin(T * 30) : 0; pic(face, x + 40 + (face === 'scared' ? hop : 0), y - 3 - (face === 'joy' ? hop : 0), face === 'joy' ? 84 : face === 'scared' ? 56 : 68); }
  function why(q, r) { const when = q.out ? `전구 ${named('bulb', q.out[0])}을 훔쳐 가면 ` : q.on.length ? `스위치 ${q.on.map(k => named('sw', k)).sort().join(', ')}을 누르면 ` : '아무것도 안 누르면 ', w = q.want[r.bad], v = r.lit[r.bad]; return jos(when + (r.hot ? '길이 전구를 지나지 않고 전지로 바로 돌아와요' : `전구 ${named('bulb', r.bad)}이 ${!w ? '켜져 있어요' : !v ? '안 켜져요' : v < w ? '어두워요' : '너무 밝아요'}`)); }
  function condGo() { // 조건을 차례로 모두 해 보고 나서 맞고 틀림을 말한다
    const runs = level.cond.map(q => G.test(S.c, level, S.w, q)), bad = runs.findIndex(r => !r.ok); S.live = null; S.tap = -1; S.show = { k: 0, t: 0, runs, bad }; phase = 'show'; showT = 0; result = null; S.stars = bad < 0 ? Math.max(1, 3 - S.tries) : 0;
    if (bad >= 0) { S.tries++; S.why = why(level.cond[bad], runs[bad]); keepWire(); record('fail', 0, spell(level.cond[bad].say) + ' 조건이 안 됨'); } else { const left = leftNow(); verdict(S.stars, `${S.tries + 1}번째 확인에 해결, 전선 ${S.w.length}가닥`, '', level.cond.length * 1.5 + 1.5, true); result.left = left; }
  }
  function condTick(dt) { const s = S.show; if (S.live) S.live.t += dt; if (!s) return; const was = s.t; s.t += dt; if (was < .3 && s.t >= .3 && level.cond[s.k].on.length) tone(200, 0, .07, 'square', .1); if (was < 1 && s.t >= 1) { const r = s.runs[s.k]; r.ok ? tone(700 + s.k * 90, 0, .14) : tone(210, 0, .25, 'sawtooth', .08, 130); }
    if (s.t < 1.5) return; if (s.k < s.runs.length - 1) { s.k++; s.t = 0; return; } if (s.done) return; s.done = true; if (s.bad >= 0) { S.seen = s.runs; S.show = null; S.live = { k: s.bad, t: 0, run: s.runs[s.bad] }; phase = 'play'; } else { say('조건을 모두 맞혔어요'); yay(); } }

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
    if (k === 'cond') { const c = G.circuit(level), at = level.at.map(q => [...q]); S = { c, w: [], at, hist: [], tries: 0, tap: -1, pen: null, drag: null, seen: null, why: '', live: null, show: null }; } else if (k === 'night') { S = { n: new G.Night(level), acc: 0, glow: Array(level.rooms).fill(0) }; S.n.on[0] = true; }
    else if (k === 'herd') S = { h: { s: 0, r: level.start, n: 0 }, p: [], from: level.start, move: 1, glow: Array(12).fill(0), hit: -1, hitT: 1 }; else S = { found: 0, wrong: 0, at: [...ctx.store.get('at-' + level.id, [0, 0])], log: [], out: -1, pick: -1, open: false, t: 0 };
  }
  const readyGo = () => phase !== 'play' ? false : level.kind === 'cond' ? !S.seen && Array.from({ length: S.c.n }, (_, t) => t).every(wired) : level.kind === 'night' ? true : level.kind === 'box' ? S.pick >= 0 : false;
  function todo() {
    const k = level.kind; if (phase === 'show') return ''; if (k === 'cond') { const rest = Array.from({ length: S.c.n }, (_, t) => t).filter(t => !wired(t)).length; return S.w.length && rest ? `남은 동그라미 ${rest}개를 이으면 확인할 수 있어요. 전선은 적을수록 좋아요` : S.why ? S.why + '. 고쳐서 다시 확인하세요' : readyGo() ? '다 이었으면 오른쪽 아래 확인을 누르세요' : '동그라미끼리 끌어서 이으세요'; }
    if (k === 'night') return phase === 'play' ? '오른쪽 아래 스위치를 누르면 몬스터가 걷기 시작해요' : S.n.stop === 'ahead' ? '다음 방이 어두워 멈췄어요. 반짝이는 방을 누르세요' : S.n.stop ? '어두워서 멈췄어요. 몬스터가 있는 방을 켜세요' : S.n.on.filter(Boolean).length > 2 ? '지나온 방을 눌러 불을 끄세요' : '몬스터가 갈 방을 눌러 불을 켜세요';
    if (k === 'herd') return S.h.n ? `심술쟁이를 우리로 모세요. ${level.limit - S.h.n}번 더 누를 수 있어요` : '아래 스위치를 눌러 심술쟁이를 우리로 모세요';
    return `${S.found + 1}번째 상자. ` + (S.pick >= 0 ? '이 그림이 맞으면 오른쪽 아래 단추를 누르세요' : S.log.length >= level.tests ? '세 번 다 뺐어요. 맞는 그림을 고르세요' : S.log.length ? `맞는 그림을 고르세요. ${level.tests - S.log.length}번 더 빼 볼 수 있어요` : '전구를 눌러 하나를 빼 보세요');
  }
  function sync() { // 단추와 글은 바뀔 때만 고친다
    const k = level.kind, t = tale || map || end ? '' : note && T - noteT < noteL || phase === 'show' ? note : todo(); if (tip.textContent !== t) tip.textContent = t; tip.hidden = !t; bar.draw(level, leftNow()); const r = demo?.go || readyGo(), down = phase === 'show'; if (go.hidden !== !r) go.hidden = !r; const src = img[down ? 'sw-on' : 'sw-off'].src; if (goPic.src !== src) goPic.src = src; go.classList.toggle('down', down);
    const call = k === 'cond' ? '조건대로 되는지 해 봐요' : k === 'night' ? '누르면 걷기 시작해요' : '이 그림이에요'; if (goTip.textContent !== call) goTip.textContent = call; drawList(); go.classList.toggle('word', k === 'cond'); box.classList.toggle('cond', k === 'cond'); undo.hidden = k !== 'cond'; redo.hidden = k !== 'cond' && k !== 'herd'; const w = '처음부터'; if (redo.textContent !== w) redo.textContent = w; undo.disabled = phase !== 'play' || !S.hist?.length; redo.disabled = phase !== 'play' || (k === 'cond' ? !S.w.length && !S.tries : k === 'herd' ? !S.h.n : true);
  }
  // 힌트: 처음부터 볼 수 있다. 누르면 무엇을 보여 주는지와 깎일 점수가 먼저 나오고, 그것을 한 번 더 눌러야 열린다. 본 수는 기기와 서버 기록에 남아 새로고침해도 점수가 깎인다
  let seen = 0, tips = null; const closeTips = () => { tips?.remove(); tips = null; box.classList.remove('tipping'); }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0), cutoff = (pt, n = seen) => pt ? Math.max(5, pt - CUT[n]) : 0;
  // 힌트는 맨 위 가운데(지금 할 일이 있던 자리)에 노란 띠로 한 번에 하나만 보여 주어 판을 가리지 않는다. 번호를 누르면 본 힌트를 다시 보고, 띠를 켠 채로도 판을 만질 수 있다
  function showTips(k = Math.max(seen, 1)) {
    closeTips(); const born = performance.now(), kind = ['별은 안 깎여요', { night: '방을 지나는 차례', herd: '심술쟁이가 달아날 길', box: '빼 볼 전구' }[level.kind] || '전선 잇는 방법', level.kind === 'cond' ? `맞는 전선 ${level.show}가닥` : level.third][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; });
    const go = k > seen && el('button', 'see', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - born < 450) return; seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, go ? el('div', '', el('p', '', kind), go) : el('p', '', spell(level.hints[k - 1]))); box.append(tips); box.classList.add('tipping');
    const a = box.getBoundingClientRect(), b = back.getBoundingClientRect(), c = lamp.getBoundingClientRect(), x = c.left - b.right < 420 && b.width > 130 ? b.left + 42 : b.right + 10; tips.style.left = x - a.left + 'px'; tips.style.right = a.right - c.left + 8 + 'px'; // 단계 이름이 길면 화살표만 남기고 덮는다
  }
  lamp.onclick = () => { if (tips) return closeTips(); if (phase === 'play' && !end && !card && !tale) showTips(); };
  const cost = (pt, c) => pt ? Math.max(pt / 2, pt - 2 * c) : 0; // 다시 도전할 때마다 2점씩, 절반까지만
  const WIRE = 2, over = () => Math.max(0, S.w.length - level.max); // 전선 수는 막지 않는다. 꼭 필요한 것보다 더 쓴 가닥마다 2점씩 깎인다(2027-01-01 선생님 결정). 별은 그대로
  function record(r, st, sh) {
    const key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (ctx.replay) { clock = 0; return; } const n = info(level).c || 0, won = r === 'win', did = ctx.store.get('did', {}), ok = won || info(level).ok; got = level.kind === 'cond' ? cutoff(cost(POINTS[st], Math.max(0, n - S.tries))) : cutoff(cost(POINTS[st], n)); if (!st) got = 0; else if (level.kind === 'cond') got = Math.max(5, got - WIRE * over()); if (seen && sh) sh += `, 힌트 ${seen}개 봄`;
    for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k]?.st || v[0] > did[k].st) did[k] = { ...did[k], st: v[0], t: v[1], c: v[2] }; // 다른 태블릿에서 한 것
    if (!won && r === 'fail' && sh) did[level.id] = { ...did[level.id], bad: sh }; if (won && !(did[level.id]?.st >= st)) did[level.id] = { ...did[level.id], st, t: `${spell(level.way)} (${sh})`, c: did[level.id]?.c || (n ? `${did[level.id]?.bad ? did[level.id].bad + '을 보고 ' : ''}${n}번 고쳐 봄` : '') }; ctx.store.set('did', did);
    const row = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', spell(l.problem, l), l.about, ok ? did[l.id]?.t || spell(l.way, l) : '', '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === level || info(l).c).map(l => l === level ? row(l, n + 1, ok) : row(l, info(l).c, info(l).ok));
    ctx.record({ s: level.id, r, st, sc: got, d: Math.round(clock), l: leaves, sh }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: Object.fromEntries(Object.entries(did).filter(([, d]) => d.st).map(([k, d]) => [k, [d.st, d.t, d.c]])) }, facts); leaves = 0; clock = 0;
  }
  function verdict(st, sh, why, wait, quiet) { // 결과가 정해지는 순간 바로 기록해서, 끝 장면에서 새로고침해도 없던 일이 되지 않는다
    phase = 'show'; showT = 0; result = { st, why, wait, left: Math.max(0, leftNow()) }; ctx.store.set('run-' + level.id, null); if (!quiet) { say(st ? { night: '잠자리에 도착했어요', herd: '심술쟁이를 잡았어요' }[level.kind] : why); st ? setTimeout(yay, 100) : setTimeout(boo, 300); } record(st ? 'win' : 'fail', st, sh);
  }
  function finish() {
    const { st, why, left } = result, row = el('div', 'stars'); for (let i = 0; i < st; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - st)); const next = st && ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '다시'), ahead = next && el('button', 'main', '다음'), m = meter(), L = level, M = marks(L);
    const more = st === 3 ? '' : st ? { cond: '확인을 적게 누를수록 별이 많아요', night: '지나온 방을 더 빨리 끄면 별 하나 더', herd: `${M[st] - left}번 덜 누르면 별 하나 더`, box: '덜 틀리면 별 하나 더' }[L.kind] : why;
    out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; reset(); say(''); }; if (ahead) ahead.onclick = () => enter(next);
    end = el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : st ? '성공!' : '아쉬워요'), ...(st ? [...(L.kind === 'cond' ? [] : [m.b]), el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`)] : []), ...(more ? [el('small', '', more)] : []), ...(st && L.kind === 'cond' && over() ? [el('small', '', `전선을 ${over()}가닥 더 써서 ${WIRE * over()}점 깎였어요`)] : []), ...(!st && !seen ? [el('small', 'tipoff', '오른쪽 위 전구를 누르면 힌트를 볼 수 있어요')] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
    if (st) { const my = end; let k = 0; const step = () => { if (end !== my || dead) return; k = Math.min(left, k + Math.max(.34, left / 24)); m.draw(L, k); tone(440 + k * 14, 0, .06, 'triangle', .08); if (k < left) setTimeout(step, 50); }; m.draw(L, 0); setTimeout(step, 350); }
  }
  function enter(l = level) {
    stopTale(); level = l; flip = l.kind === 'box' ? 1 : side; map?.remove(); map = null; end?.remove(); end = null; clock = 0; touched = false; seen = hintsOf(l.id); closeTips(); back.replaceChildren(`${l.no}단계`); ask.hidden = lamp.hidden = false; say(''); reset();
    // 새로고침해도 두던 것이 그대로 이어진다. 밤길은 걷던 중에 벗어났으면 한 번 도전한 것으로 센다
    const r = ctx.store.get('run-' + l.id, null);
    try { if (l.kind === 'cond' && r) { restore({ w: r.w.filter(([a, b]) => a < b && b < S.c.n), at: r.at.length === S.at.length ? r.at : S.at }); } // 확인 횟수는 잇지 않는다. 다시 들어오면 별 세 개부터 새로 시작(2027-01-01 선생님 결정)
      if (l.kind === 'herd' && r) { for (const k of r) pushKeyQuiet(k); S.p = [...r]; if (S.h.r === l.cage || S.h.n >= l.limit) throw 0; } if (l.kind === 'box' && r) Object.assign(S, { found: r.found, wrong: r.wrong, log: r.log }); if (l.kind === 'night' && r) { ctx.store.set('run-' + l.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); } } catch { reset(); }
    fit(); if (!ctx.store.get('intro-' + (l.tale || '') + l.id, 0)) startTale();
  }
  const pushKeyQuiet = k => { S.h = G.press(level, S.h, k); S.from = S.h.r; };

  /* 시작 장면 */
  let held = null;
  function startTale() {
    if (!STORY[level.id]) return; closeHelp(); closeTips(); held = { S, phase, clock }; box.classList.add('telling'); const scenes = STORY[level.id].map(s => s.show === 'order' ? { ...s, text: `달아날 때는 <b>위, ${flip > 0 ? '오른쪽, 아래, 왼쪽' : '왼쪽, 아래, 오른쪽'}</b> 차례로 살펴요` } : { ...s, text: spell(s.text), small: s.small && spell(s.small) });
    tale = storyCard(box, { scenes, onStep(k) { const s = scenes[k]; reset(); demo = { ...s, t: 0, n: 0 }; phase = 'intro'; hand.hide(); box.classList.toggle('showgo', !!s.go); bar.b.classList.toggle('glow', s.show === 'goal'); DEMO[s.show]?.(0, 0); fit(); }, onEnd() { const h = held; stopTale(); ctx.store.set('intro-' + (level.tale || '') + level.id, 1); S = h.S; phase = h.phase; clock = h.clock; fit(); } }); fit();
  }
  function stopTale() { tale?.close(); tale = null; demo = null; held = null; hand.hide(); box.classList.remove('telling', 'showgo'); bar.b.classList.remove('glow'); }
  const point = (x, y, down) => hand.at(...px(x, y), down), hit = (t, dt, a) => t >= a && t - dt < a;
  const path = (...v) => v.slice(1).map((b, i) => G.edge(v[i], b));
  const DEMO = { // t: 장면이 시작된 뒤의 시간. 되풀이해서 보여 준다
    link(t) { const a = ring(1), b = ring(4), k = ease((t - .7) / 1.3), x = mix(a[0], b[0], k), y = mix(a[1], b[1], k); if (t < 2.3) { S.w = []; S.pen = t > .6 ? { a: 1, x, y } : null; point(x, y, t > .5); } else if (t < 3.4) { S.pen = null; S.w = [[1, 4]]; hand.hide(); } else if (t < 4.6) { const m = cable([1, 4])[12]; point(...m, t > 4.1); if (t > 4.3) S.w = []; } else demo.t = 0; }, // 스위치를 건너뛴 전선이라 답이 아니다
    move(t) { const A = level.at[1], B = [A[0] + 130, A[1] - 150], k = ease((t - .8) / 1.3), x = mix(A[0], B[0], k), y = mix(A[1], B[1], k); S.w = [[1, 4], [3, 4]]; S.at[1] = [x, y]; point(x, y - 30, t > .6 && t < 2.3); if (t > 3.6) { S.at[1] = [...A]; demo.t = 0; } },
    fork(t) { S.w = []; S.live = { k: 0, t: 0, run: null }; S.forkOn = (t % 2.4) > 1.2; },
    rob(t) { S.live = { k: 1, t: t % 2.6, run: null }; },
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
    a.innerHTML = `<p><b>목표</b>${spell(l.aim)}</p><div>${[0, 1, 2].map(i => `<span><i>${'★'.repeat(i + 1)}</i>${!i ? level.kind === 'cond' ? '세 번째부터' : '성공' : { cond: ['', '두 번째 확인에', '첫 번째 확인에'][i], night: `전지 ${M[i]}칸 남기기`, herd: `${l.limit - M[i]}번 안에`, box: i === 2 ? '한 번도 안 틀리기' : '한 번만 틀리기' }[l.kind]}</span>`).join('')}</div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.style.visibility = STORY[l.id] ? '' : 'hidden'; again.onclick = e => { e.stopPropagation(); startTale(); };
  }
  ask.onclick = () => { if (!map && !end && !tale && phase === 'play') showHelp(); };
  undo.onclick = () => { if (phase !== 'play' || !S.hist.length) return; restore(S.hist.pop()); keepWire(); tone(300, 0, .1); };
  redo.onclick = () => { if (phase !== 'play' || end || card) return; if (level.kind === 'cond') { ctx.store.set('run-' + level.id, null); reset(); say(''); } else { record('quit', 0, '중간에 처음부터 다시 함'); ctx.store.set('run-' + level.id, null); reset(); } tone(200, 0, .15); };
  go.onclick = () => { if (!readyGo() || end || card || tale) return; touched = true; closeTips(); tone(180, 0, .08, 'square', .1); if (level.kind === 'cond') condGo(); else if (level.kind === 'night') { phase = 'run'; ctx.store.set('run-' + level.id, 1); say(''); } else boxGo(); };

  let id = null; const free = () => !map && !end && !card && !tale;
  cv.onpointerdown = e => { if (!free() || id !== null) return; const [x, y] = at(e); if (level.kind === 'night') { if (phase === 'play') return say('먼저 오른쪽 아래 스위치를 누르세요'); if (phase !== 'run') return; for (let i = 0; i < level.rooms; i++) { const [a, b] = roomAt(i); if (x > a && x < a + RW && y > b && y < b + RH) { S.n.tap(i); tone(S.n.on[i] ? 620 : 380, 0, .09); touched = true; } } return; }
    if (phase !== 'play') return; if (level.kind === 'herd') return herdAct.down(x, y); if (level.kind === 'box') return boxAct.down(x, y); id = e.pointerId; try { cv.setPointerCapture(id); } catch {} condAct.down(x, y); };
  cv.onpointermove = e => { if (e.pointerId === id) condAct.move(...at(e)); }; cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId !== id) return; id = null; if (level.kind === 'cond') condAct.up(...at(e)); };

  function guide() { // 첫 수를 둘 때까지 손가락이 누를 수 있는 곳을 돌아가며 가리킨다
    if (touched || phase !== 'play' || level.kind === 'night' || level.kind === 'cond' && (S.w.length || level.no > 1) || level.kind === 'herd' && S.h.n || level.kind === 'box' && S.log.length) return hand.hide(); const n = Math.floor(T / 1.5), down = T % 1.5 > .6 && T % 1.5 < 1, L = level.kind === 'cond' ? [1, 3, 4].map(ring) : level.kind === 'herd' ? level.pairs.map((_, k) => KEY(k)) : [0, 1, 2, 3].map(i => [seat(i)[0], seat(i)[1] - 60]); point(...L[n % L.length], down);
  }
  function tick(dt) {
    if (level.kind === 'cond') condTick(dt); if (S.hitT != null) S.hitT += dt; if (S.move < 1) S.move = Math.min(1, S.move + dt / .45); if (S.on || S.open) S.t += dt; if (demo) { demo.t += dt; DEMO[demo.show]?.(demo.t, dt); return; }
    if (phase === 'run') nightTick(dt); if (phase === 'show' && !end) { showT += dt; if (result) { if (showT > result.wait) finish(); } else if (level.kind === 'box' && showT > 3.4) boxNext(); } guide();
  }
  function draw() { g.setTransform(1, 0, 0, 1, 0, 0); if (under) g.drawImage(under, 0, 0); g.setTransform(ratio * K, 0, 0, ratio * K, ratio * DX, ratio * DY); ({ cond: drawCond, night: drawNight, herd: drawHerd, box: drawBox })[level.kind](); }
  function openMap() {
    if (phase === 'run') { ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 나감'); reset(); } closeHelp(); closeTips(); stopTale(); hand.hide(); ask.hidden = lamp.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no)), ...(l.special ? [el('small', 'sp', '스페셜')] : [])), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '회로 연결'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t; if (map) return; T += dt; if (!end && !card) { if (!tale && phase !== 'show') clock += dt; tick(dt); } else if (!demo) hand.hide(); sync(); draw(); }
  // 꼼수 막기: 밤길을 걷던 중에 화면을 내리면 멈춰 놓고 생각할 수 없게 한 번 도전한 것으로 세고 처음부터 한다. 나머지는 시간 제한이 없어 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) return; leaves++; if (phase !== 'run') return; ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); reset(); say('화면을 벗어나 처음부터 다시 해요'); };
  document.addEventListener('visibilitychange', hidden);
  reset(); fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, left: leftNow(), S, puzzle: level.kind === 'box' ? puzzle() : 0 }), px, ring: t => px(...ring(t)), part: i => px(S.at[i][0], S.at[i][1] - 24), at2: (x, y) => px(x, y), room: i => px(...mid(i).map((v, k) => v - k * 80)), key: k => px(...KEY(k)), seat: i => px(seat(i)[0], seat(i)[1] - 60), cardOf: j => { const [x, y] = CARD(order().indexOf(j)); return px(x + 104, y + 104); } } : {}) };
}
