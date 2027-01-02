import { LEVELS, CUT } from './levels.js';
import { W, H, RGB, turns, trace, happy, stars, free, bare, mirror } from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';
import { loadCss, loadPics } from '../../shared/pics.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['r', 'g', 'b', 'y', 'c', 'm', 'w', 'r-joy', 'g-joy', 'b-joy', 'y-joy', 'c-joy', 'm-joy', 'w-joy', 'sleep', 'woken', 'lamp', 'mirror', 'half', 'prism', 'wedge', 'glass-r', 'glass-g', 'glass-b', 'glass-y', 'rock1', 'rock2', 'rock3', 'bg-cave', 'bg-attic'];
const FACE = { 1: 'r', 2: 'g', 3: 'y', 4: 'b', 5: 'm', 6: 'c', 7: 'w' }, COLOR = { 1: '빨간', 2: '초록', 3: '노란', 4: '파란', 5: '분홍', 6: '하늘색', 7: '하얀' }, RAY = { 1: '빨간빛', 2: '초록빛', 3: '노란빛', 4: '파란빛', 5: '분홍빛', 6: '하늘빛', 7: '흰빛' };
const PART = { M: ['mirror', '거울'], H: ['half', '반쪽 거울'], P: ['prism', '프리즘'], G: ['wedge', '쐐기 유리'], F1: ['glass-r', '빨간 유리'], F2: ['glass-g', '초록 유리'], F3: ['glass-y', '노란 유리'], F4: ['glass-b', '파란 유리'] };
const START = { M: 1, H: 1, P: 0, G: 0, F1: 0, F2: 0, F3: 0, F4: 0 }, POINTS = [10, 16, 26, 40], OPEN = 6; // OPEN: 부품을 이만큼 만져 보고 나가면 실패로 적는다
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z', star = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`, starPath = new Path2D(STAR);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
// 그림을 끝내 못 받았을 때 대신 쓰는 간단한 모양. 몬스터 색과 거울 방향은 알아볼 수 있다
const spare = n => { const c = { r: '#ff5a50', g: '#3fd163', b: '#4f86ff', y: '#ffd83a', c: '#5fe3f2', m: '#ff7ad0', w: '#ffffff', sleep: '#8a84b8', woken: '#b0a8e0' }[n.replace('-joy', '')], bar = f => `<rect y="42" width="100" height="16" rx="5" fill="${f}"/>`;
  const body = n.startsWith('bg') ? '<path fill="#16223f" d="M0 0h100v100H0z"/>' : c ? `<circle cx="50" cy="50" r="44" fill="${c}"/><path d="M34 40v10M66 40v10M34 ${n.includes('joy') ? '64q16 16 32 0' : '68h32'}" stroke="#1d3350" stroke-width="7" stroke-linecap="round" fill="none"/>` : n === 'mirror' ? bar('#e8f0ff') : n === 'half' ? bar('#7fb8e8') : n === 'lamp' ? '<path d="M8 36h50l34-12v52L58 64H8z" fill="#7c8db8"/>' : n === 'prism' ? '<path d="M50 8l44 80H6z" fill="#bfe6ff" stroke="#fff" stroke-width="4"/>' : n === 'wedge' ? '<path d="M50 4l30 92H20z" fill="#bfe6ff" stroke="#fff" stroke-width="4"/>' : n.startsWith('glass') ? `<circle cx="50" cy="50" r="42" fill="${{ r: '#ff5a50', g: '#3fd163', b: '#4f86ff', y: '#ffd83a' }[n.slice(6)]}" stroke="#a8743f" stroke-width="10"/>` : '<path d="M20 80L6 46 32 14l42 4 20 34-16 32z" fill="#a89f92"/>';
  return [100, 100, body]; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t;

export async function mount(root, ctx) {
  await loadCss(here('../01/game.css'), 'g1'); await loadCss(here('game.css'), 'g6');
  const img = await loadPics(NAMES, n => here(`img/${n}.webp`), spare);
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2, ALL = LEVELS.map(l => side ? mirror(l) : l); // 학번 홀짝으로 좌우가 뒤집힌 판을 받는다
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 };
  const wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0)); // c 에는 풀지 못하고 나간 것(f)도 들어 있다
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: play(놓는 중) show(완성을 누른 뒤) intro(시작 장면) */
  let phase = 'play', P = bare(level), hist = [], drag = null, tr = null, showT = 0, result = null, note = '', noteT = -9, noteL = 2.8, moves = 0, since = 0, demo = null, popT = {};
  const box = el('div', 'g1 g6'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  // 위쪽: 지금 할 일 한 줄, 그 아래 몬스터 얼굴과 별
  const tip = el('span', 'tip'), goal = el('div', 'goal'), hint = el('div', 'hint', el('div', '', tip, goal)), say = (t, long = 2.8) => { if (t) closeTips(); note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'), lamp = el('button', 'ico lamp'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');
  lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; lamp.setAttribute('aria-label', '힌트 보기');
  const undo = el('button'), redo = el('button', '', '처음부터'), tools = el('div', 'tools', undo, redo), go = el('button', 'go', '완성');
  undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/></svg>되돌리기';
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), hint, tools, go); root.append(box); const hand = finger(box);

  /* 자리: S 한 칸 크기, (BX, BY) 판의 왼쪽 위. 낮은 화면에서는 부품 칸이 왼쪽에 세로로 선다 */
  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, S = 80, BX = 0, BY = 0, small = false, rack = 52, under = null, kinds = [];
  const cx = c => BX + (c % W + .5) * S, cy = c => BY + ((c / W | 0) + .5) * S;
  const slot = i => { const n = kinds.length; if (small) { const h = Math.min(62, (vh - rack - (phase === 'intro' ? 6 : 72)) / n); return { x: 8, y: rack + i * h, w: 92, h: h - 5 }; } const from = tools.offsetLeft + tools.offsetWidth + 14, w = Math.max(88, Math.min(clamp(vw * .125, 120, 176), (vw - from - 190) / n - 10)), h = 86; return { x: Math.max(from, vw / 2 - n / 2 * (w + 10) + 5) + i * (w + 10), y: vh - h - 12, w, h }; };
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const w = Math.round(vw * ratio), h = Math.round(vh * ratio); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 8 : small ? 52 : 92, bot = small ? 6 : 108; rack = small ? top : 52; const edge = small ? 110 : 56;
    S = Math.min((vw - edge * 2) / W, (vh - top - bot) / H); BX = (vw - S * W) / 2; BY = top + (vh - top - bot - S * H) / 2; paint(); };
  function paint() { under = el('canvas'); under.width = cv.width; under.height = cv.height; const q = under.getContext('2d'), im = img['bg-' + level.bg]; q.scale(ratio, ratio); if (im.naturalWidth) { const k = Math.max(vw / im.width, vh / im.height); q.drawImage(im, (vw - im.width * k) / 2, (vh - im.height * k) / 2, im.width * k, im.height * k); } if (level.bg === 'attic') { q.fillStyle = '#15163066'; q.fillRect(0, 0, vw, vh); }
    q.fillStyle = '#a9bcec'; q.globalAlpha = .4; for (let c = 0; c < W * H; c++) { q.beginPath(); q.arc(cx(c), cy(c), Math.max(1.6, S * .038), 0, 7); q.fill(); } }
  const glows = {}; for (const k in RGB) { const c = glows[k] = el('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, RGB[k] + 'c0'); r.addColorStop(.45, RGB[k] + '50'); r.addColorStop(1, RGB[k] + '00'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }
  addEventListener('resize', fit);
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cellAt = (x, y) => { const a = Math.floor((x - BX) / S), b = Math.floor((y - BY) / S); return a < 0 || b < 0 || a >= W || b >= H ? -1 : b * W + a; };
  const slotAt = (x, y) => kinds.findIndex((_, i) => { const s = slot(i); return x > s.x - 4 && x < s.x + s.w + 4 && y > s.y - 4 && y < s.y + s.h + 4; });
  const isFix = c => level.fix.some(f => f[0] === c), loose = () => P.size - level.fix.length, same = () => !loose() && level.fix.every(([c, , o]) => P.get(c)?.[1] === o);
  const left = t => level.inv.filter(x => x === t).length - [...P].filter(([c, p]) => p[0] === t && !isFix(c)).length - (drag?.t === t ? 1 : 0);

  /* 빛: 놓인 것이 바뀔 때만 다시 계산한다 */
  const aim = () => drag && drag.cell >= 0 ? new Map(P).set(drag.cell, [drag.t, drag.o]) : P;
  function shine(quiet) { const was = tr, t = trace(level, aim()); tr = { lit: t.lit, segs: t.segs(), ok: happy(level, t.lit), st: stars(level, t.lit) }; if (!was || quiet) return;
    for (const c of level.star) if (t.lit[c] && !was.lit[c]) { popT[c] = T; tone(990, .03, .14); } for (const [c, k] of level.mon) if (t.lit[c] === k && was.lit[c] !== k) { popT[c] = T; tone(660, 0, .12); tone(880, .1, .18); } else if (t.lit[c] && t.lit[c] !== was.lit[c]) tone(300, 0, .08, 'sine', .1); for (const c of level.sleep) if (t.lit[c] && !was.lit[c]) tone(220, 0, .3, 'sawtooth', .06, 160); }
  const keep = () => phase === 'play' && ctx.store.set('run-' + level.id, [...P].map(([c, [t, o]]) => [c, t, o]));
  const acted = () => { moves++; since++; note = ''; ctx.store.set('mv-' + level.id, moves); keep(); };
  const push = s => { hist.push(s); if (hist.length > 60) hist.shift(); };

  /* 그리기 */
  const pic = (n, x, y, w, rot = 0, a = 1, flip) => { const i = img[n]; if (!i?.naturalWidth) return; const h = w * i.height / i.width; g.save(); g.translate(x, y); if (rot) g.rotate(rot * Math.PI / 180); if (flip) g.scale(1, -1); g.globalAlpha = a; g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const ring = (x, y, r, c, lw = 4, dash) => { g.save(); if (dash) g.setLineDash(dash); g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); g.restore(); };
  const disc = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
  const glow = (x, y, r, k, a = 1) => { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glows[k], x - r, y - r, r * 2, r * 2); g.restore(); };
  const word = (t, x, y, size, c = '#fff', al = 'center') => { g.font = `${size}px 'Gowun Dodum', system-ui, sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); };
  function part(t, o, x, y, s, a = 1) { const n = PART[t][0]; if (t === 'M' || t === 'H') pic(n, x, y, s * 1.02, o * 45, a); else if (t === 'P') pic(n, x + (o % 2 ? (o === 1 ? 1 : -1) * s * .05 : 0), y + (o % 2 ? 0 : (o ? 1 : -1) * s * .05), s * .92, o * 90, a); else if (t === 'G') pic(n, x, y, s * .92, (o - 1) * 90, a); else pic(n, x, y, s * .8, 0, a); }
  // 판에 박힌 거울: 네모난 쇠판에 나사 네 개
  const plate = c => { const x = cx(c), y = cy(c), r = S * .45, hot = phase === 'play' && same() && !map && !end; g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, S * .14); g.fillStyle = '#46557d'; g.fill(); g.strokeStyle = hot ? `rgba(255,207,110,${.55 + .35 * Math.sin(T * 4)})` : '#8496c4'; g.lineWidth = hot ? 3 : 2; g.stroke(); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) disc(x + a * r * .76, y + b * r * .76, S * .045, '#c3cfee'); };
  const turnT = {}; // 돌릴 때 부드럽게 도는 모습
  function beams(k0) {
    const by = {}, D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], from = new Set(level.src.map(s => s[0]));
    for (const [c, d, k, e] of tr.segs) { const q = by[k] ||= new Path2D(), a = from.has(c) ? .44 : 0, b = e === 1 ? .98 : e === 2 ? .62 : e === 3 ? .74 : 1; q.moveTo(cx(c) + D[d][0] * S * a, cy(c) + D[d][1] * S * a); q.lineTo(cx(c) + D[d][0] * S * b, cy(c) + D[d][1] * S * b); }
    g.save(); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter'; for (const k in by) { g.strokeStyle = RGB[k]; g.globalAlpha = .2 * k0; g.lineWidth = S * .3; g.stroke(by[k]); g.globalAlpha = .4 * k0; g.lineWidth = S * .17; g.stroke(by[k]); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; for (const k in by) { g.strokeStyle = RGB[k]; g.lineWidth = S * .09; g.stroke(by[k]); g.strokeStyle = '#ffffffb0'; g.lineWidth = S * .028; g.stroke(by[k]); }
    g.setLineDash([S * .14, S * .86]); g.lineDashOffset = -T * S * (phase === 'show' ? 5 : 1.6); g.strokeStyle = '#fff'; g.lineWidth = S * .055; for (const k in by) g.stroke(by[k]); g.restore();
  }
  function drawTray() {
    kinds.forEach((t, i) => { const s = slot(i), n = left(t), hot = slotGlow(); g.beginPath(); g.roundRect(s.x, s.y, s.w, s.h, small ? 13 : 22); g.fillStyle = '#0b1530c4'; g.fill(); g.strokeStyle = '#a9bcec50'; g.lineWidth = 1.5; g.stroke(); if (n && hot) { g.strokeStyle = `rgba(255,207,110,${.55 + .35 * Math.sin(T * 4)})`; g.lineWidth = 3; g.stroke(); }
      const k = Math.min(s.h * .8, small ? 40 : 66); part(t, START[t], s.x + (small ? 24 : s.w * .29), s.y + s.h / 2, k, n ? 1 : .25); const tx = s.x + (small ? 46 : s.w * .54), a = n ? '#f2f6ff' : '#97a5c8', f = small ? 10.5 : 17, [, name] = PART[t], two = !small && name.length > 3 && name.includes(' ') ? name.split(' ') : [name]; two.forEach((w, j) => word(w, tx, s.y + s.h / 2 + (j - two.length / 2) * f * 1.2 + f * .1, f, a, 'left')); word(`${n}개`, tx, s.y + s.h / 2 + (two.length / 2) * f * 1.2 + f * .1, f, n ? '#ffcf6e' : a, 'left'); });
  }
  const slotGlow = () => phase === 'play' && same() && !drag && !map && !end || demo?.show === 'drag' && demo.t % 5 < 1;
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); if (under) g.drawImage(under, 0, 0); g.setTransform(ratio, 0, 0, ratio, 0, 0); if (!tr) shine(true);
    beams(1);
    level.rock.forEach((c, i) => pic('rock' + (1 + (c + i) % 3), cx(c), cy(c), S * ((c + i) % 3 === 2 ? 1.02 : .88)));
    for (const c of level.star) { const on = tr.lit[c], k = on ? 1 + .7 * Math.max(0, 1 - (T - (popT[c] ?? -9)) * 2.6) : 1, s = S * .5 * k; if (on) glow(cx(c), cy(c), S * .62, 3, .75); g.save(); g.translate(cx(c) - s / 2, cy(c) - s / 2); g.scale(s / 100, s / 100); g.fillStyle = on ? '#ffb52e' : '#4b4a55'; g.strokeStyle = on ? '#fff1c8' : '#ffd88a'; g.lineWidth = 5; g.fill(starPath); g.stroke(starPath); g.restore(); }
    for (const [c, k] of level.mon) { const on = tr.lit[c] === k, part = tr.lit[c], j = on ? Math.abs(Math.sin(T * (phase === 'show' ? 9 : 4) + c)) * S * (phase === 'show' ? .16 : .05) : 0; if (part) glow(cx(c), cy(c), S * (on ? 1.25 : .8), part, on ? .95 : .55); pic(FACE[k] + (on ? '-joy' : ''), cx(c), cy(c) - j, S * (on ? 1.04 : .84) * (on ? 1 + .25 * Math.max(0, 1 - (T - (popT[c] ?? -9)) * 3) : 1)); }
    for (const c of level.sleep) pic(tr.lit[c] ? 'woken' : 'sleep', cx(c), cy(c), S * .88);
    for (const [c, d, k] of level.src) { const x = cx(c), y = cy(c); pic('lamp', x, y, S * 1.04, d * 45, 1, d > 2 && d < 6); g.save(); g.translate(x, y); g.rotate(d * Math.PI / 4); g.globalAlpha = .82; g.beginPath(); g.ellipse(S * .385, 0, S * .075, S * .2, 0, 0, 7); g.fillStyle = RGB[k]; g.fill(); g.restore(); }
    for (const [c, [t, o]] of P) { const u = ease((T - (turnT[c] ?? -9)) / .16); if (isFix(c)) plate(c); else { disc(cx(c), cy(c), S * .47, '#dfe8ff1c'); ring(cx(c), cy(c), S * .47, '#dfe8ff55', 2); } part(t, o - 1 + u, cx(c), cy(c), S); }
    if (phase !== 'intro' && seen > 1 && phase === 'play') for (const c of level.mark) ring(cx(c), cy(c), S * .53 + Math.sin(T * 4) * 2, '#ffcf4d', 4);
    if (phase === 'play' && seen > 2) for (const [c, t, o] of level.sol.slice(0, level.show)) if (isFix(c)) { if (P.get(c)?.[1] !== o) { g.save(); g.translate(cx(c), cy(c)); g.rotate(o * Math.PI / 4); g.setLineDash([7, 6]); g.strokeStyle = '#ffe27a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-S * .62, 0); g.lineTo(S * .62, 0); g.stroke(); g.restore(); } } else if (!P.has(c)) { part(t, o, cx(c), cy(c), S, .4); ring(cx(c), cy(c), S * .46, '#ffe9a890', 3, [6, 6]); }
    if (drag) { const c = drag.cell; if (c >= 0) { ring(cx(c), cy(c), S * .47, '#ffb02e', 4, [9, 8]); part(drag.t, drag.o, cx(c), cy(c), S); } part(drag.t, drag.o, drag.x, drag.y, S * 1.08, c >= 0 ? .45 : .95); }
    drawTray(); if (demo) overlay();
  }
  function overlay() { const t = demo.t;
    if (demo.show === 'look' || demo.show === 'goal') for (const c of demo.sleep ? level.sleep : level.mon.map(m => m[0])) ring(cx(c), cy(c), S * (.66 + .05 * Math.sin(t * 4)), '#ffcf4d', 4);
    if (demo.show === 'mix') { const [A, B, C] = demo.of, sum = A + B + (C || 0), y = BY + S * 2.75, u = ease((t % 4.4 - .6) / 1.2), r = S * .6, d = S * mix(2.1, .36, u), dots = [[-d, 0, A], [d, 0, B], ...(C ? [[0, -S * .5 * u, C]] : [])]; g.beginPath(); g.roundRect(vw / 2 - S * 3.3, y - S * 1.45, S * 6.6, S * 2.8, S * .3); g.fillStyle = '#0b1530ee'; g.fill(); g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, z, k] of dots) disc(vw / 2 + x, y - S * .15 + z, r, { 1: '#ff3b30', 2: '#22d04a', 4: '#2f6bff' }[k]); g.restore(); if (u > .9) word(RAY[sum], vw / 2, y + S * .9, S * .27, RGB[sum]); else for (const [x, , k] of dots) word(RAY[k], vw / 2 + x, y + S * .9, S * .27, RGB[k]); }
  }

  /* 위쪽 글과 단추: 바뀔 때만 고친다 */
  const batchim = s => (s.charCodeAt(s.length - 1) - 44032) % 28 > 0;
  function todo() {
    if (phase !== 'play') return ''; if (drag) return drag.cell >= 0 ? '손을 떼면 여기에 놓여요' : '빈 칸에 놓으세요'; if (tr?.ok) return tr.st === 3 ? '별을 모두 켰어요. 완성을 누르세요' : '완성을 눌러도 되고, 빛이 별을 더 지나게 고쳐도 돼요';
    if (!level.inv.length && same()) return '쇠판에 박힌 거울을 톡 누르면 돌아가요'; if (level.inv.length && !loose()) return `${small ? '왼쪽' : '아래'} 부품을 끌어서 빛이 지나는 칸에 놓으세요`;
    if (level.sleep.some(c => tr.lit[c])) return '잠든 몬스터에게 빛이 닿았어요. 다른 길로 보내세요';
    const no = level.mon.filter(([c, k]) => tr.lit[c] !== k), half = no.find(([c]) => tr.lit[c]); if (half) return `${COLOR[half[1]]} 몬스터에게 지금은 ${RAY[tr.lit[half[0]]]}이 닿고 있어요`;
    return no.length === level.mon.length ? level.inv.length ? '부품을 톡 누르면 돌아가요. 끌면 옮길 수 있어요' : '빛을 따라가며 거울을 하나씩 돌려 보세요' : `아직 ${no.length}마리가 빛을 기다려요`;
  }
  function sync() {
    const key = level.id + level.mon.map(([c, k]) => tr?.lit[c] === k ? 1 : 0) + (tr?.st || 0) + level.star.length; if (goal.dataset.k !== key) { goal.dataset.k = key; goal.replaceChildren(...level.mon.map(([c, k]) => { const on = tr?.lit[c] === k, i = el('img', on ? 'on' : ''); i.src = img[FACE[k] + (on ? '-joy' : '')].src; i.alt = ''; return i; }), el('u'), ...[0, 1, 2].map(i => { const s = el('i', i < (tr?.st || 0) ? 'on' : ''); s.innerHTML = star; return s; })); }
    const t = tale || map || end ? '' : note && T - noteT < noteL ? note : todo(); if (tip.textContent !== t) tip.textContent = t; tip.hidden = !t; const ready = phase === 'play' && tr?.ok && !drag || !!demo?.go; if (go.hidden !== !ready) go.hidden = !ready; undo.disabled = phase !== 'play' || !hist.length; redo.disabled = phase !== 'play' || same();
  }

  // 힌트: 처음부터 볼 수 있다. 한 번 누르면 무엇을 보여 주는지 나오고, 그것을 한 번 더 눌러야 열린다. 힌트는 맨 위 가운데(지금 할 일이 있던 자리)에 노란 띠로 한 번에 하나만 보여 주어 판을 가리지 않는다. 번호를 누르면 본 힌트를 다시 보고, 띠를 켠 채로도 판을 만질 수 있다
  let seen = 0, tips = null; const closeTips = () => { tips?.remove(); tips = null; box.classList.remove('tipping'); }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  function showTips(k = Math.max(seen, 1)) {
    closeTips(); const born = performance.now(), key = PART[level.sol.find(x => x[0] === level.mark[0])[1]][1], kind = ['별은 안 깎여요', level.inv.length ? `${key} 놓을 칸` : '먼저 돌릴 거울', level.inv.length ? `부품 ${level.show}개 놓는 모습` : `거울 ${level.show}개의 방향`][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; });
    const go = k > seen && el('button', 'see', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - born < 450) return; seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, go ? el('div', '', el('p', '', kind), go) : el('p', '', level.hints[k - 1])); box.append(tips); box.classList.add('tipping');
    const a = box.getBoundingClientRect(), b = back.getBoundingClientRect(), c = lamp.getBoundingClientRect(), x = c.left - b.right < 420 && b.width > 130 ? b.left + 42 : b.right + 10; tips.style.left = x - a.left + 'px'; tips.style.right = a.right - c.left + 8 + 'px'; // 단계 이름이 길면 화살표만 남기고 덮는다
  }
  lamp.onclick = () => { if (tips) return closeTips(); if (phase === 'play' && !end && !card && !tale) showTips(); };
  const price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]); // 다시 완성할 때마다 2점씩 절반까지, 힌트는 본 만큼

  // r: win 완성, fail 여러 번 만져 보고 풀지 못한 채 나감(점수와 별은 그대로)
  function record(r, st) {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); since = 0; if (won) got = price(POINTS[st], wins(level)); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}); for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k] || v[0] > did[k][0]) did[k] = v; // 다른 태블릿에서 한 것
    if (won && (!did[level.id] || st > did[level.id][0])) did[level.id] = [st, `${level.way} (별 ${st}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, `${moves}번 옮기거나 돌려 봄`]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? `${moves}번 옮기거나 돌려 봄` : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? st : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: (won ? `${level.inv.length ? `부품 ${loose()}개, ` : ''}별 ${st}개` : `${moves}번 만져 보고 나감`) + (seen ? `, 힌트 ${seen}개 봄` : '') }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }
  const giveUp = () => { if (phase === 'play' && !map && !end && since >= OPEN) record('fail'); }; // 조금 만져 보고 나간 것은 적지 않는다
  go.onclick = () => { if (phase !== 'play' || !tr?.ok || end || card || tale || drag) return; touch = null; closeTips(); phase = 'show'; showT = 0; result = { st: tr.st }; yay(); record('win', tr.st); ctx.store.set('run-' + level.id, null); };
  function finish() {
    const { st } = result, row = el('div', 'stars'); for (let i = 0; i < st; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - st)); const next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', st < 3 ? '별 더 모으기' : '다시'), ahead = next && el('button', 'main', '다음');
    out.onclick = () => { ctx.store.set('run-' + level.id, null); openMap(); }; again.onclick = () => { end.remove(); end = null; phase = 'play'; if (st === 3) { P = bare(level); hist = []; } tr = null; keep(); wake = T + .4; }; if (ahead) ahead.onclick = () => { ctx.store.set('run-' + level.id, null); enter(next); };
    end = el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : '성공!'), el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`), ...(st < 3 ? [el('small', '', `빛이 지나지 않은 별이 ${3 - st}개 있어요`)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
  }
  function enter(l = level) {
    stopTale(); level = l; kinds = [...new Set(l.inv)]; map?.remove(); map = null; end?.remove(); end = null; clock = 0; seen = hintsOf(l.id); moves = ctx.store.get('mv-' + l.id, 0); closeTips(); since = 0; back.replaceChildren(`${l.no}단계`); ask.hidden = lamp.hidden = false; say(''); phase = 'play'; P = bare(l); hist = []; drag = null; popT = {};
    for (const [c, t, o] of ctx.store.get('run-' + l.id, null) || []) if (isFix(c)) P.set(c, [t, o % 4]); else if (left(t) > 0 && free(l, c) && !P.has(c)) P.set(c, [t, o % turns(t)]); // 새로고침해도 놓던 것이 그대로 이어진다
    shine(true); fit(); wake = T + .4; if (!ctx.store.get('intro-' + l.id, 0)) startTale();
  }

  /* 시작 장면 */
  let held = null;
  function startTale() {
    if (!STORY[level.id]) return; closeHelp(); closeTips(); held = { P, hist }; box.classList.add('telling');
    tale = storyCard(box, { scenes: STORY[level.id], onStep(k) { demo = { ...STORY[level.id][k], t: 0 }; P = bare(level); drag = null; shine(true); phase = 'intro'; hand.hide(); box.classList.toggle('showgo', !!demo.go); fit(); }, onEnd() { const h = held; stopTale(); ctx.store.set('intro-' + level.id, 1); P = h.P; hist = h.hist; phase = 'play'; shine(true); fit(); wake = T + .4; } }); fit();
  }
  function stopTale() { tale?.close(); tale = null; demo = null; held = null; drag = null; hand.hide(); box.classList.remove('telling', 'showgo'); }
  const DEMO = {
    drag() { const t = demo.t % 5, [c, p, o] = level.demo, s = slot(kinds.indexOf(p)), a = [s.x + s.w * .3, s.y + s.h * .5], b = [cx(c), cy(c)], k = ease((t - .9) / 1.4), x = mix(a[0], b[0], k), y = mix(a[1], b[1], k); let want = null;
      if (t < 2.5) { P = bare(level); if (t > .7) { const near = Math.hypot(x - b[0], y - b[1]) < S * .5; want = { t: p, o, x, y, cell: near ? c : -1, from: -1 }; } hand.at(x, y, t > .7 && t < 2.5); } else { P = bare(level).set(c, [p, o]); hand.hide(); } const was = drag?.cell ?? -2, n = P.size; drag = want; if (was !== (drag?.cell ?? -2) || demo.n !== n) { demo.n = n; shine(true); } },
    turn() { const [c, p, o] = level.demo, n = Math.floor(demo.t / 1.3), u = demo.t % 1.3, k = (o + n + (u > .6 ? 1 : 0)) % turns(p); if (P.get(c)?.[1] !== k) { if (P.has(c)) turnT[c] = T; P = bare(level).set(c, [p, k]); shine(true); } hand.at(cx(c), small ? Math.min(cy(c), vh - 34) : cy(c), u > .5 && u < .85); },
  };
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() {
    closeHelp(); const l = level, a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); card = helpCard(box, { ...help(img, { cave: img['bg-cave'].src, attic: img['bg-attic'].src })[l.help], onClose: () => { card = null; wake = T + .4; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${l.aim}</p><div><span>몬스터가 모두 빛을 받으면 성공</span><span><i>★</i>빛이 지나간 별만큼</span></div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.style.visibility = STORY[l.id] ? '' : 'hidden'; again.onclick = e => { e.stopPropagation(); startTale(); };
  }
  ask.onclick = () => { if (!map && !end && !tale && phase === 'play' && !drag) { touch = null; showHelp(); }; };
  undo.onclick = () => { if (phase !== 'play' || !hist.length || drag) return; touch = null; P = hist.pop(); shine(); keep(); tone(300, 0, .1); };
  redo.onclick = () => { if (phase !== 'play' || end || card || drag || same()) return; touch = null; push(new Map(P)); P = bare(level); shine(true); keep(); say(''); tone(200, 0, .15); };

  /* 만지기: 끌면 놓거나 옮기고, 톡 누르면 돌아간다 */
  let id = null, touch = null; // 손가락을 댄 채 다른 손가락으로 단추를 누르면 그 손가락은 놓은 것으로 친다(부품이 늘어나지 않게)
  const live = () => phase === 'play' && !map && !end && !card && !tale && T >= wake;
  cv.onpointerdown = e => { if (!live() || id !== null) return; const [x, y] = at(e), i = slotAt(x, y); touch = null;
    if (i >= 0) { const t = kinds[i]; if (left(t) < 1) return say(`${PART[t][1]}${batchim(PART[t][1]) ? '은' : '는'} 모두 놓았어요. 놓은 것을 끌어서 옮기세요`); touch = { t, o: START[t], from: -1, x, y }; }
    else { const c = cellAt(x, y); let best = P.has(c) ? c : -1; if (best < 0) for (const k of P.keys()) if (Math.hypot(cx(k) - x, cy(k) - y) < Math.max(S * .6, 30)) best = k; if (best < 0) { if (level.src.some(s => s[0] === c)) say('손전등은 움직이지 않아요'); else if (level.rock.includes(c)) say('바위는 빛을 막아요'); else if (level.sleep.includes(c)) say('잠든 몬스터예요. 빛이 닿으면 깨요'); else { const m = level.mon.find(m => m[0] === c); if (m) say(`${COLOR[m[1]]} 몬스터는 ${RAY[m[1]]}을 기다려요`); } return; } const [t, o] = P.get(best); touch = { t, o, from: best, x, y }; }
    id = e.pointerId; try { cv.setPointerCapture(id); } catch {} };
  cv.onpointermove = e => { if (e.pointerId !== id || !touch) return; const [x, y] = at(e);
    if (!drag) { if (Math.hypot(x - touch.x, y - touch.y) < (e.pointerType === 'mouse' ? 6 : 12)) return; if (touch.from >= 0 && isFix(touch.from)) { say('쇠판에 박혀 있어요. 톡 눌러 돌리기만 할 수 있어요'); touch = null; return; } touch.before = new Map(P); if (touch.from >= 0) P.delete(touch.from); drag = { t: touch.t, o: touch.o, cell: -2 }; }
    drag.x = x; drag.y = y; const c = cellAt(x, y), to = c >= 0 && free(level, c) && !P.has(c) && slotAt(x, y) < 0 ? c : -1; if (to !== drag.cell) { drag.cell = to; shine(); } };
  const drop = (e, cancel) => { if (e.pointerId !== id) return; id = null; const t = touch, d = drag; touch = drag = null; if (!t) return;
    if (d && cancel) { P = t.before; shine(true); return; }
    if (!d) { if (cancel) return; if (t.from < 0) return say('끌어서 빛이 지나는 칸에 놓으세요'); if (turns(t.t) < 2) return say('색유리는 돌려도 같아요'); push(new Map(P)); P.set(t.from, [t.t, (t.o + 1) % turns(t.t)]); turnT[t.from] = T; tone(520, 0, .07); acted(); return shine(); }
    if (d.cell >= 0) { P.set(d.cell, [d.t, d.o]); if (d.cell !== t.from) { push(t.before); acted(); tone(380, 0, .1); } } else if (t.from >= 0) { const c = cellAt(d.x, d.y); if (c >= 0 && slotAt(d.x, d.y) < 0) { P = t.before; say('빈 칸에만 놓을 수 있어요'); } else { push(t.before); acted(); tone(260, 0, .1); } } else if (slotAt(d.x, d.y) < 0) say('빈 칸에 놓아 주세요'); shine(); };
  cv.onpointerup = e => drop(e); cv.onpointercancel = e => drop(e, true);

  function openMap() {
    if (held) { P = held.P; hist = held.hist; phase = 'play'; } giveUp();
    if (drag) { P = touch?.before || P; drag = touch = id = null; } touch = id = null; closeHelp(); closeTips(); stopTale(); phase = phase === 'intro' ? 'play' : phase; ask.hidden = lamp.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (wins(l)) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${wins(l)}번 완성${ctx.trial ? ` · 걸린 시간 ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}`)); else c.append(el('small', '', x.c ? '도전 중' : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '레이저 퍼즐'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  let slow = 0, count = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; T += dt; if (map || end) { sync(); return; }
    if (gap && gap < .5) { slow += gap; if (++count === 90) { if (slow / 90 > .026 && sharp > 1) { sharp = 1; fit(); } slow = count = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    if (phase === 'play' && !card) clock += dt; if (demo) { demo.t += dt; DEMO[demo.show]?.(); } if (phase === 'show') { showT += dt; if (showT > 1.5) finish(); } draw(); sync(); }
  const hidden = () => { last = 0; if (document.hidden) leaves++; };
  document.addEventListener('visibilitychange', hidden);
  kinds = [...new Set(level.inv)]; fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { if (held) phase = 'intro'; giveUp(); dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, ok: tr?.ok, st: tr?.st, moves, seen, got, P: [...P].map(([c, p]) => [c, ...p]), go: !go.hidden, S, level }), cell: c => [cx(c), cy(c)], slots: () => kinds.map((_, i) => slot(i)), slot: t => { const s = slot(kinds.indexOf(t)); return [s.x + s.w * .3, s.y + s.h / 2]; } } : {}) };
}
