import { LEVELS, CUT } from './levels.js';
import { NUM, SYM, NAME, RAD, LIGHT, MIX, pair, size, hot, blocked, begin, copy, put, step, shoot, count, done, path, mirror } from './rules.js';
import { STORY } from './story.js';
import { help, INK } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const PICS = [...SYM.flatMap(s => [s, s + '-wow', s + '-joy']), 'star', 'ring', 'planet', 'ship-open', 'nova', 'giant', 'bg-space'];
const POINTS = [0, 16, 26, 40], RGB = ['255,250,235', '150,215,255', '190,205,225', '255,130,110', '255,225,110', '235,180,140'];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (p, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(p); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t, rad = a => a * Math.PI / 180;
const batchim = s => (s.charCodeAt(s.length - 1) - 44032) % 28 > 0, eul = s => s + (batchim(s) ? '을' : '를'), iga = s => s + (batchim(s) ? '이' : '가'), wa = s => s + (batchim(s) ? '과' : '와');
const flip = t => t.replace(/왼쪽|오른쪽/g, w => w === '왼쪽' ? '오른쪽' : '왼쪽');

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g7');
  const img = {}; await Promise.all(PICS.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2; // 학번 홀짝으로 좌우가 뒤집힌 판을 받는다
  const ALL = LEVELS.map(l => side ? { ...mirror(l), hint: flip(l.hint), demo: [(540 - l.demo[0]) % 360, l.twin ? 1 - l.demo[1] : 0] } : l);
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0));
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: play 놓는 중, fly 공이 움직이는 중, over 끝난 뒤 잠깐, intro 시작 장면. S 지금 모습, goalS 이번 수가 끝난 뒤의 모습(먼저 계산해 저장한다) */
  let phase = 'play', S = begin(level), q = [], prev = null, undone = false, aim = null, after = null, result = null, overT = 0, hold = 0, acc = 0, note = '', noteT = -9, noteL = 2.8, demo = null, moves = 0;
  let sparks = [], rings = [], words = [], shake = 0, joy = new Map(), shown = 0, known = new Set();
  const box = el('div', 'g1 g7'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const tip = el('div', 'tip'), say = (t, long = 2.8) => { note = t; noteT = T; noteL = long; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'), lamp = el('button', 'ico lamp'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');
  lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; lamp.setAttribute('aria-label', '힌트 보기');
  const undo = el('button'), redo = el('button', '', '처음부터'), tools = el('div', 'tools', undo, redo);
  undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/></svg>되돌리기 1번';
  const wants = el('div', 'wants'), rest = el('div', 'rest'), rules = el('div', 'rules'), swap = el('button', 'swap', '바꾸기');
  const left = el('section', 'side l', el('h4', '', '만들 것'), wants), right = el('section', 'side r', el('h4', '', '남은 공'), rest, swap), recipe = el('section', 'side mixes', el('h4', '', '합치는 방법'), rules);
  box.append(cv, left, right, recipe, el('div', 'top', back, speaker, ask, lamp), tip, tools); root.append(box); const hand = finger(box);

  // 공 그림: 원소 공과 빛 공
  const orb = el('canvas'); orb.width = orb.height = 128; { const c = orb.getContext('2d'), r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(.3, '#fffbe0'); r.addColorStop(.42, '#fff2a8b0'); r.addColorStop(1, '#ffe06a00'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); } const orbURL = orb.toDataURL();
  const token = (t, px, face = '') => { const d = el('span', 'tok'); d.style.width = d.style.height = `calc(${px}px * var(--k))`; const i = el('img'); i.alt = ''; i.src = t === LIGHT ? orbURL : img[SYM[t] + face].src; d.append(i); if (t === LIGHT) d.classList.add('ray'); else { const n = el('b', '', String(NUM[t]), el('small', '', SYM[t])); n.style.color = INK[t]; n.style.fontSize = `calc(${Math.round(px * .4)}px * var(--k))`; d.append(n); } return d; };

  /* 자리: Z 배율, 별 가운데 좌표는 mid(s) */
  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, Z = 1, CX = 0, CY = 0, gap = 0, small = false, under = null;
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const w = Math.round(vw * ratio), h = Math.round(vh * ratio); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 4 : small ? 34 : 62, bot = small ? 4 : 14, pad = small ? 24 : 44, room = vw - (small ? 300 : 2 * clamp(vw * .2, 190, 270)), n = level.twin ? 2 : 1, R = level.R;
    Z = Math.min((vh - top - bot) / (2 * (R + pad)), room / (n * 2 * (R + (n > 1 ? 24 : pad)))); CX = vw / 2 - (small ? 30 : 0); CY = top + (vh - top - bot) / 2; gap = level.twin ? R + 24 : 0; paint(); };
  const mid = s => [CX + (level.twin ? (s ? gap : -gap) * Z : 0), CY], at = (s, x, y) => { const m = mid(s); return [m[0] + x * Z, m[1] + y * Z]; };
  function paint() { under = el('canvas'); under.width = cv.width; under.height = cv.height; const c = under.getContext('2d'), im = img['bg-space']; c.scale(ratio, ratio); if (im.naturalWidth) { const k = Math.max(vw / im.width, vh / im.height); c.drawImage(im, (vw - im.width * k) / 2, (vh - im.height * k) / 2, im.width * k, im.height * k); } }
  addEventListener('resize', fit);

  /* 그리기 */
  const disc = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); }, circ = (x, y, r, c, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const pic = (n, x, y, w, rot = 0, a = 1) => { const i = img[n]; if (!i?.naturalWidth || a <= 0) return; const h = w * i.height / i.width; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.globalAlpha = a; g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  function ball(t, x, y, k = 1, face = '', a = 1) { const r = RAD[t] * Z * k; g.globalAlpha = a;
    if (t === LIGHT) { const s = r * (2.5 + .25 * Math.sin(T * 9)); g.drawImage(orb, x - s, y - s, s * 2, s * 2); g.globalAlpha = 1; return; }
    const i = img[SYM[t] + face]; if (i?.naturalWidth) g.drawImage(i, x - r, y - r, r * 2, r * 2); else disc(x, y, r, `rgb(${RGB[t]})`);
    const z = Math.max(r * .7, small ? 11 : 0), big = `800 ${z}px Arial, sans-serif`, tiny = `700 ${z * .62}px Arial, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = INK[t]; g.font = tiny; const w2 = g.measureText(SYM[t]).width; g.font = big; const w1 = g.measureText(NUM[t]).width, x0 = x - (w1 + w2 + z * .1) / 2, y0 = y - r * .43 + z * .36; g.fillText(NUM[t], x0, y0); g.font = tiny; g.fillText(SYM[t], x0 + w1 + z * .1, y0); g.globalAlpha = 1; }
  const word = (t, x, y, s, c = '#fff', a = 1) => { g.globalAlpha = a; g.font = `700 ${s}px 'Gowun Dodum', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = s * .16; g.strokeStyle = '#2a1420d0'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); g.globalAlpha = 1; };
  const now = () => q[0], rim = () => size(level, S.n) + 14;
  function star(s) { const [x, y] = mid(s), R = mix(size(level, Math.max(0, S.n - 1)), size(level, S.n), S.n ? ease((T - shrinkT) / .5) : 1), w = R * 2 * Z * 1.01;
    if (level.shrink && S.n) { g.setLineDash([3, 9]); circ(x, y, level.R * Z, '#ffbe7a55', 2); g.setLineDash([]); }
    pic('star', x, y, w, level.spin ? T * Math.sign(level.spin) * .6 : 0);
    const k = hot(level) * Z, gr = g.createRadialGradient(x, y, 0, x, y, k * 1.25); gr.addColorStop(0, `rgba(255,190,90,${.34 + .05 * Math.sin(T * 2)})`); gr.addColorStop(.78, 'rgba(255,140,70,.3)'); gr.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, k * 1.25, 0, 7); g.fill();
    if (level.spin) { g.save(); g.translate(x, y); g.rotate(T * Math.sign(level.spin) * .6); g.strokeStyle = '#ffc98a50'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 3; i++) for (const r of [.62, .8]) { g.beginPath(); g.arc(0, 0, R * Z * r, i * 2.09 + r * 3, i * 2.09 + r * 3 + .7); g.stroke(); } g.restore(); }
    for (const [a, b] of level.block || []) { const d = (b - a + 360) % 360, m = rad(a + d / 2), r = (R + 8) * Z; g.beginPath(); g.arc(x, y, r, rad(a), rad(a + d)); g.strokeStyle = '#0d1730d0'; g.lineWidth = 15 * Z; g.lineCap = 'round'; g.stroke(); const pw = clamp(d * 1.15, 60, 120) * Z; pic('planet', x + Math.cos(m) * (r + 6 * Z), y + Math.sin(m) * (r + 6 * Z), pw); } }
  let shrinkT = -9;
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); if (under) g.drawImage(under, 0, 0); const j = shake > 0 ? shake * 9 : 0; g.setTransform(ratio, 0, 0, ratio, (Math.sin(T * 71) * j) * ratio, (Math.cos(T * 57) * j) * ratio);
    const t = now(), ready = phase === 'play' && !map && !end && t !== undefined, n = level.twin ? 2 : 1, nova = phase === 'over' && result?.win && level.help === 'nova';
    const swell = nova ? 1 + Math.min(.5, Math.max(0, overT - .3) * .45) : 1; if (nova) { g.save(); g.translate(CX, CY); g.scale(swell, swell); g.translate(-CX, -CY); }
    for (let s = 0; s < n; s++) star(s);
    if (ready && !S.n && !aim) for (let s = 0; s < n; s++) { const [x, y] = mid(s); circ(x, y, rim() * Z, `rgba(255,232,170,${.35 + .3 * Math.sin(T * 3.5)})`, 7); }
    const hit = aim?.p.hit, mates = aim && t !== undefined ? S.b.filter(o => t === LIGHT ? o.t < 6 && o.t > 0 : pair(o.t, t)) : [];
    for (const o of mates) { const [x, y] = at(o.s, o.x, o.y), r = RAD[o.t] * Z; g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x, y, r * .8, x, y, r * 1.6); gr.addColorStop(0, 'rgba(255,225,130,.75)'); gr.addColorStop(1, 'rgba(255,210,110,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; circ(x, y, r + 2, '#fff0b8', 3); }
    const fl = phase === 'fly' || demo?.fly ? S.b.find(o => o.fresh) : null;
    for (const o of S.b) { const [x, y] = at(o.s, o.x, o.y), jo = joy.get(o), up = jo !== undefined ? T - jo : 9, near = fl && fl !== o && fl.s === o.s && (fl.t === LIGHT || pair(fl.t, o.t)) && Math.hypot(fl.x - o.x, fl.y - o.y) < RAD[o.t] + RAD[fl.t] + 55; const win = phase === 'over' && result?.win; ball(o.t, x, y - (win ? Math.abs(Math.sin(T * 8 + o.x)) * 5 * Z : 0), 1 + (up < .4 ? .3 * Math.sin(Math.PI * (1 - up / .4) ** 2) : 0), win || up < 1.3 ? '-joy' : near || o === hit && mates.includes(o) ? '-wow' : ''); }
    if (phase === 'over' && result && !result.win) for (const o of result.far || []) { const [x, y] = at(o.s, o.x, o.y); circ(x, y, (RAD[o.t] + 6 + 2 * Math.sin(T * 8)) * Z, '#ff5a4a', 4); }
    if (ready && seen > 1) marks();
    if (aim && t !== undefined) { const { a, s, p } = aim, pts = p.pts; g.save(); g.setLineDash([2, 12]); g.lineCap = 'round'; g.lineWidth = Math.max(2.5, 4 * Z); g.strokeStyle = '#ffe2b0'; g.beginPath(); pts.forEach((v, i) => { const [x, y] = at(s, v[0], v[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore(); const e = pts.at(-1), [ex, ey] = at(s, e[0], e[1]); circ(ex, ey, RAD[t] * Z, '#ffe2b0b0', 2); const c = Math.cos(rad(a)), d = Math.sin(rad(a)), r = rim(); pic('ship-open', ...at(s, c * (r + 30), d * (r + 30)), 52 * Z, rad(a + 90)); ball(t, ...at(s, c * r, d * r)); }
    else if (ready && !demo) { const s = shipAt[1], c = Math.cos(rad(shipAt[0])), d = Math.sin(rad(shipAt[0])), r = rim(); pic('ship-open', ...at(s, c * (r + 30), d * (r + 30)), 52 * Z, rad(shipAt[0] + 90)); ball(t, ...at(s, c * r, d * r)); }
    for (const r of rings) { const u = (T - r.t) / .55; if (u > 1) continue; const [x, y] = at(r.s, r.x, r.y); g.globalCompositeOperation = 'lighter'; const k = r.r * Z * (1 + 2.2 * ease(u)), gr = g.createRadialGradient(x, y, 0, x, y, k); gr.addColorStop(0, `rgba(${r.c},${.95 * (1 - u)})`); gr.addColorStop(.5, `rgba(${r.c},${.45 * (1 - u)})`); gr.addColorStop(1, `rgba(${r.c},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, k, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; if (r.big) pic('ring', x, y, r.r * Z * (2 + 2.4 * ease(u)), 0, 1 - u); }
    for (const p of sparks) { const u = (T - p.t) / p.l; const [x, y] = at(p.s, p.x + p.vx * u, p.y + p.vy * u); g.globalAlpha = Math.max(0, 1 - u); disc(x, y, p.r * Z * (1 - u * .6), `rgb(${p.c})`); } g.globalAlpha = 1;
    if (nova) g.restore();
    for (const w of words) { const u = (T - w.t) / w.l, [x, y] = at(w.s, w.x, w.y); word(w.w, clamp(x, 60, vw - 60), y - 26 * ease(u * 2), w.z * (small ? .62 : 1) * Math.min(1, .5 + u * 5), w.c, Math.min(1, 3 * (1 - u))); }
    if (nova) { const u = overT - 1.3; if (u > 0) { g.globalAlpha = clamp(1.4 - u, 0, 1); g.fillStyle = '#fff8e0'; g.fillRect(0, 0, vw, vh); g.globalAlpha = 1; pic('nova', CX, CY, vh * (.5 + .95 * ease(u / 1.2)), u * .15, clamp(u * 4, 0, 1)); } }
    if (demo) overlay();
  }
  function marks() { const r = rim() + 2; if (seen === 2) { const [, a, s] = level.sol[0], [x, y] = mid(s); g.lineCap = 'round'; g.beginPath(); g.arc(x, y, (level.R + 14) * Z, rad(a - 38), rad(a + 38)); g.strokeStyle = `rgba(255,207,77,${.6 + .25 * Math.sin(T * 4)})`; g.lineWidth = 9; g.stroke(); return; }
    const near = []; level.sol.slice(0, level.show).forEach(([, a, s], i) => { const k = near.filter(v => v[1] === s && Math.abs((v[0] - a + 540) % 360 - 180) < 9).length; near.push([a, s]); const c = Math.cos(rad(a)), d = Math.sin(rad(a)), [x, y] = at(s, c * (r + 4 - k * 30), d * (r + 4 - k * 30)); const z = Math.max(13, 15 * Z); disc(x, y, z, i < S.n ? '#8a7a50' : '#ffcf4d'); g.font = `700 ${z * 1.2}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3b2600'; g.fillText(i + 1, x, y + 1); }); }
  function overlay() { if (demo.show === 'look') { const s = .5 + .5 * Math.sin(demo.t * 4); if (demo.of !== undefined) for (const o of S.b) if (o.t === demo.of) { const [x, y] = at(o.s, o.x, o.y); circ(x, y, (RAD[o.t] + 7 + 3 * s) * Z, '#ffcf4d', 4); } if (demo.hot) { const [x, y] = mid(0); circ(x, y, (hot(level) + 4 * s) * Z, '#ffe08a', 5); } if (demo.block) for (const [a, b] of level.block) { const [x, y] = mid(0); g.beginPath(); g.arc(x, y, (level.R + 24 + 4 * s) * Z, rad(a), rad(a + (b - a + 360) % 360)); g.strokeStyle = '#ffcf4d'; g.lineWidth = 5; g.stroke(); } }
    if (demo.show === 'shoot') { const [x, y] = mid(0); word('예시', small ? x - level.R * Z * (level.twin ? .2 : 1) : x + (level.twin ? gap * Z : 0), y - (level.R + (level.twin ? 20 : -14)) * Z + (small ? 6 : 0), small ? 14 : 24, '#ffe2a8'); } }

  /* 오른쪽, 왼쪽 칸: 바뀔 때만 고친다 */
  let shownWants = '', shownRest = '';
  function sync() {
    const n = count(S), k1 = level.id + n + (phase === 'over' ? 'o' : ''); if (k1 !== shownWants) { shownWants = k1; wants.classList.toggle('many', level.goal.filter(Boolean).length > 4); wants.replaceChildren(...level.goal.flatMap((v, t) => { if (!v) return []; const ok = v < 0 ? !n[t] : n[t] >= v, em = el('em', '', v < 0 ? n[t] ? `${n[t]}개 남음` : '없음' : `${Math.min(n[t], 99)} / ${v}`), p = el('p', '', el('span', '', el('b', '', `${NUM[t]} ${SYM[t]}`), ' ' + NAME[t] + (v < 0 ? ' 없애기' : '')), em); return [el('div', 'row' + (ok ? ' ok' : ''), token(t, 50, ok && v > 0 ? '-joy' : ''), p)]; })); }
    const k2 = level.id + q.join('') + phase[0]; if (k2 !== shownRest) { shownRest = k2; const ball = (t, i) => { const d = token(t, i ? 36 : 50); if (i >= q.length - 2) d.append(el('i', 'st', '★')); return d; }, t = q[0], all = level.q.length; rest.replaceChildren(el('div', 'row', ...(t === undefined ? [] : [ball(t, 0)]), el('p', '', el('span', '', ...(t === undefined ? ['다 썼어요'] : t === LIGHT ? ['빛'] : [el('b', '', `${NUM[t]} ${SYM[t]}`), ' ' + NAME[t]])), el('em', '', `${q.length} / ${all}`))), ...(q.length > 1 ? [el('div', 'nexts', el('span', '', '다음'), ...q.slice(1).map((t, i) => ball(t, i + 1)))] : []));  }
    const text = tale || map || end ? '' : note && T - noteT < noteL ? note : todo(); if (tip.textContent !== text) tip.textContent = text; tip.hidden = !text;
    swap.hidden = !level.swap; swap.disabled = phase !== 'play' || q.length < 2 || q[0] === q[1]; left.style.opacity = right.style.opacity = recipe.style.opacity = phase === 'over' && result?.win && level.help === 'nova' && overT > 1.2 ? 0 : ''; undo.disabled = phase !== 'play' || !prev || undone; redo.disabled = phase !== 'play' || !S.n;
  }
  function todo() {
    if (phase !== 'play') return phase === 'fly' ? '' : result?.win ? level.help === 'nova' ? '초신성이 터져요!' : '성공!' : result?.why || ''; const t = now();
    if (aim) { const h = aim.p.hit; if (aim.off) return '손을 떼면 다시 정할 수 있어요'; if (t === LIGHT) return h ? h.t ? `손을 떼면 ${eul(NAME[h.t])} ${NAME[h.t - 1]}${batchim(NAME[h.t - 1]) ? '으' : ''}로 쪼개요` : '수소는 더 쪼개지지 않아요' : '손을 떼면 빛이 들어가요'; const m = h && pair(h.t, t); return m ? m[3] ? `${wa(NAME[h.t])} 가운데에서 만나면 합쳐져요` : `손을 떼면 ${wa(NAME[h.t])} 만나 ${iga(NAME[m[2]])} 돼요` : h ? `손을 떼면 ${NAME[h.t]} 쪽으로 들어가요` : '손을 떼면 가운데로 들어가요'; }
    if (!S.n) return `별 둘레를 누른 채 ${t === LIGHT ? '빛을 쏠' : NAME[t] + ' 넣을'} 자리를 맞추고 손을 떼세요`;
    const n = count(S), less = level.goal.flatMap((v, i) => v > n[i] ? [`${NAME[i]} ${v - n[i]}개`] : []), more = level.goal.flatMap((v, i) => v < 0 && n[i] ? [`${NAME[i]} ${n[i]}개`] : []); return less.length ? `${less.join(', ')} 더 필요해요` : more.length ? `${eul(more.join(', '))} 마저 합치세요` : '';
  }

  // 힌트: 한 번 도전해 본 뒤에 열린다. 무엇을 보여 주는지 나오고, 단추를 한 번 더 눌러야 열린다
  let seen = 0, tips = null; const closeTips = () => { tips?.remove(); tips = null; }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  const hintText = n => n === 1 ? level.hint : n === 2 ? '노란 띠가 있는 쪽에 첫 공을 넣어 보세요' : level.show > 1 ? `처음부터 숫자 차례대로 넣어 보세요${level.sol.slice(0, level.show).some(m => m[0]) ? ` (${level.sol.slice(0, level.show).map(m => m[3]).join(', ')} 순서)` : ''}` : '숫자 자리에 첫 공을 넣어 보세요';
  lamp.onclick = () => { if (tips) return closeTips(); if (phase !== 'play' || end || card || tale) return; if (moves < 2 && !info(level).c && !seen) return say('먼저 공을 넣어 보세요. 몇 번 해 보면 힌트가 열려요'); say(seen ? hintText(seen) : '힌트를 보면 점수만 깎이고 별은 그대로예요', 6); const n = seen + 1; if (n > 3) return;
    const born = performance.now(), kind = ['', '첫 공 넣을 쪽', `공 ${level.show}개 넣을 자리`][n - 1], my = tips = el('div', 'tips', ...(kind ? [el('b', '', kind)] : []), el('button', '', `힌트 ${n} 보기 (-${CUT[n] - CUT[seen]}점)`)); setTimeout(() => { if (tips === my) closeTips(); }, 8000); my.lastChild.onclick = () => { if (performance.now() - born < 450) return; seen = n; ctx.store.set('hint-' + level.id, seen); closeTips(); say(hintText(seen), 7); }; box.append(my); };
  const price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]); // 다시 도전할 때마다 2점씩 절반까지, 힌트는 본 만큼

  const keep = (s = S, was = prev) => ctx.store.set('run-' + level.id, s.n ? { b: s.b.map(o => [o.t, o.x, o.y, o.s, o.vx, o.vy]), n: s.n, best: s.best, q, undone, was } : null);
  const pack = s => ({ b: s.b.map(o => [o.t, o.x, o.y, o.s, o.vx, o.vy]), n: s.n, best: s.best, q: [...q] }), open = r => ({ b: r.b.map(([t, x, y, s, vx, vy]) => ({ t, x, y, s, vx, vy })), n: r.n, best: r.best, out: false, chain: 0 });
  function record(r, s, st) {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (won) got = price(POINTS[st], info(level).c || 0); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}); for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k] || v[0] > did[k][0]) did[k] = v; // 다른 태블릿에서 한 것
    const what = `원소 ${s.n}개를 넣음${s.best > 1 ? `, 최대 ${s.best}번 잇달아 융합` : ''}`; if (won && (!did[level.id] || st > did[level.id][0])) did[level.id] = [st, `${level.way} (별 ${st}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, what]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? what : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? st : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: `원소 ${s.n}개, ${won ? `별 ${st}개` : '실패'}${seen ? `, 힌트 ${seen}개 봄` : ''}` }, { h: Object.fromEntries(ALL.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }

  /* 공 넣기: 결과를 먼저 계산해 저장하고, 화면은 같은 계산을 천천히 보여 준다 */
  function fire(a, s) {
    const t = now(); if (phase !== 'play' || t === undefined || blocked(level, a)) return; closeTips(); note = ''; prev = undone ? null : pack(S); q = q.slice(1); moves++; ctx.store.set('mv-' + level.id, moves); shipAt = [a, s];
    const E = shoot(level, S, t, a, s), win = !E.out && done(level, E); after = E; result = null;
    if (win) { const st = 1 + Math.min(2, q.length); result = { win: true, st }; } else if (E.out) result = { why: '공이 별 밖으로 넘쳤어요', tip: '합쳐지지 않는 공을 한쪽에만 쌓지 마세요', far: E.b.filter(o => Math.hypot(o.x, o.y) + RAD[o.t] > size(level, E.n)) };
    else if (!q.length) { const n = count(E), less = level.goal.flatMap((v, i) => v > n[i] ? [`${NAME[i]} ${v - n[i]}개`] : []), more = level.goal.flatMap((v, i) => v < 0 && n[i] ? [`${NAME[i]} ${n[i]}개`] : []); result = { why: less.length ? `${iga(less.join(', '))} 모자라요` : `${iga(more.join(', '))} 남았어요`, tip: lost(E) }; }
    if (result) { record(win ? 'win' : 'fail', E, result.st); ctx.store.set('run-' + level.id, null); } else keep(E);
    put(level, S, t, a, s); shrinkT = T; phase = 'fly'; acc = hold = 0; tone(420, 0, .18, 'sine', .12, 240);
  }
  const lost = E => { const n = count(E), t = level.goal.findIndex((v, i) => v > n[i]); if (t < 0) return '끝에서부터 거꾸로 몇 개가 필요한지 세어 보세요'; if (t === 1 && level.goal[2] > 0) return '헬륨이 탄소나 다른 헬륨에 닿지 않게 떼어 놓으세요'; if (t === 2) return '탄소가 헬륨에 닿으면 산소가 돼요'; if (t === 3) return n[4] > Math.max(0, level.goal[4]) ? '산소 둘이 가운데에서 만나 규소가 됐어요' : '탄소에 헬륨을 닿게 하면 산소가 돼요'; if (t === 4) return n[5] > count(begin(level))[5] ? '규소 둘이 만나 철이 됐어요' : '산소 둘을 뜨거운 가운데에서 만나게 하세요'; if (t === 5) return '규소 둘을 뜨거운 가운데에서 만나게 하세요'; return '수소끼리 닿지 않게 하세요'; };
  function effect(e) { const big = e.k === 'mix', t = big ? e.t : Math.max(0, e.from - 1), c = big ? RGB[t] : '255,250,200'; rings.push({ t: T, x: e.x, y: e.y, s: e.s, r: RAD[t] * (big ? 1.5 + .12 * S.chain : 1.3), c, big }); for (let i = 0, n = big ? 12 + t * 3 : 10; i < n; i++) { const a = i / n * 6.283 + i * 1.7, v = 50 + (i * 37 % 60) + t * 9; sparks.push({ t: T, l: .5 + (i % 4) * .1, x: e.x, y: e.y, s: e.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + i % 3, c: i % 2 ? c : '255,214,120' }); }
    shake = Math.min(1, .18 + t * .07 + S.chain * .07) * (big ? 1 : .6); hold = big ? .2 : .25; const o = S.b.find(o => o.x === e.x && o.y === e.y) || S.b.at(-1); if (o) joy.set(o, T);
    if (big) { const first = !known.has(t); if (first) { known.add(t); if (!demo) ctx.store.set('known', [...known]); } words.push({ t: T, l: first ? 1.5 : .9, x: e.x, y: e.y - RAD[t] - 16, s: e.s, w: first ? `${NUM[t]} ${SYM[t]} ${NAME[t]}!` : `${NUM[t]} ${SYM[t]}`, z: first ? 40 : 26, c: '#fff' }); if (S.chain > 1) { words = words.filter(w => !w.k); words.push({ t: T, l: 1.3, x: 0, y: level.R * .8, s: e.s, w: `${S.chain}번 잇달아!`, z: 30 + S.chain * 5, c: '#ffd257', k: 1 }); } tone(330 * 1.19 ** (S.chain + t * .5), 0, .25, 'triangle', .2); tone(90, 0, .25, 'sine', .2, 45); } else { words.push({ t: T, l: 1.1, x: e.x, y: e.y - RAD[e.from] - 14, s: e.s, w: e.from ? `${NAME[e.from]} → ${NAME[e.from - 1]}` : '수소는 그대로', z: 26, c: '#fff6b8' }); tone(1200, 0, .2, 'sawtooth', .07, 300); } }
  function fly(dt) { if (hold > 0) { hold -= dt; return false; } acc += dt; while (acc > 1 / 60) { acc -= 1 / 60; if (!S.b.length) { S.still = true; return true; } const e = step(level, S); if (e) { effect(e); acc = 0; return false; } if (S.still) return true; } return false; }
  function landed() { S = after; joy = new Map([...joy].filter(x => S.b.includes(x[0]))); after = null; if (!result) { phase = 'play'; return; } phase = 'over'; overT = 0; if (result.win) { yay(); if (level.help === 'nova') setTimeout(() => { if (!dead) { shake = 1; tone(70, 0, 1.2, 'sawtooth', .25, 30); } }, 1300); } else { tone(300, 0, .2); tone(220, .2, .35); } }
  function finish() {
    const { win, st, why, tip: how } = result, next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', win && next ? '' : 'main', win ? st < 3 ? '별 더 모으기' : '다시' : '다시 도전'), ahead = win && next && el('button', 'main', '다음'), row = el('div', 'stars');
    for (let i = 0; i < (st || 0); i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - (st || 0))); out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; fresh(); }; if (ahead) ahead.onclick = () => enter(next);
    end = win ? el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : '성공!'), el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`), ...(st < 3 ? [el('small', '', `공을 ${3 - st}개 더 아끼면 별 세 개예요`)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))) : el('div', 'end', el('h2', '', why), el('small', '', how), el('div', 'btns', out, again)); box.append(end);
  }
  function fresh() { S = begin(level); q = [...level.q]; prev = null; undone = false; aim = null; after = result = null; phase = 'play'; sparks = []; rings = []; words = []; joy.clear(); shake = 0; touch = null; id = null; keep(); wake = T + .4; }
  const HOME = () => { let a = 270; while (blocked(level, a)) a = (a + 5) % 360; return [a, 0]; }; let shipAt = [270, 0];
  function enter(l = level) {
    stopTale(); level = l; known = new Set(ctx.store.get('known', [])); map?.remove(); map = null; end?.remove(); end = null; clock = 0; seen = hintsOf(l.id); moves = ctx.store.get('mv-' + l.id, 0); closeTips(); back.replaceChildren(`${l.no}단계`); ask.hidden = false; lamp.hidden = !l.hint; left.hidden = right.hidden = recipe.hidden = false; say(''); shipAt = HOME();
    { const r = l.q.slice(); for (const m of l.sol) { const t = r.splice(m[0], 1)[0]; m[3] = NAME[t]; } }
    rules.replaceChildren(...l.mix.map(i => { const [a, b, c, h] = MIX[i]; const d = el('div', 'eq', token(a, 38), '+', token(b, 38), '→', token(c, 42)); if (h) d.append(el('small', '', '가운데에서만')); return d; }), ...(l.q.includes(LIGHT) ? [el('div', 'eq', token(3, 38), '+', token(LIGHT, 38), '→', token(2, 42))] : []));
    const r = ctx.store.get('run-' + l.id, null); fresh.keep = r; S = begin(l); q = [...l.q]; prev = null; undone = false; aim = null; after = result = null; phase = 'play'; sparks = []; rings = []; words = []; joy.clear(); if (r?.b) { S = open(r); q = r.q; undone = !!r.undone; prev = r.was || null; } // 새로고침해도 넣던 것이 그대로 이어진다
    fit(); wake = T + .4; if (!ctx.store.get('intro-' + l.id, 0)) startTale();
  }

  /* 시작 장면 */
  let held = null; const glow = (e, on) => e.classList.toggle('glow', on);
  function startTale() { if (!STORY[level.id]) return; closeHelp(); closeTips(); held = { S, q, known }; known = new Set(known); box.classList.add('telling');
    tale = storyCard(box, { scenes: STORY[level.id], onStep(k) { demo = { ...STORY[level.id][k], t: 0 }; reset(); phase = 'intro'; hand.hide(); glow(left, demo.show === 'goal'); glow(recipe, demo.show === 'mix'); glow(rest, demo.show === 'queue' && !demo.swap); glow(swap, !!demo.swap); fit(); }, onEnd() { stopTale(); ctx.store.set('intro-' + level.id, 1); phase = 'play'; fit(); wake = T + .4; } }); fit(); }
  const reset = () => { S = begin(level); q = [...level.q]; aim = null; sparks = []; rings = []; words = []; joy.clear(); shake = 0; hold = acc = 0; if (demo) demo.fly = demo.rest = false; };
  function stopTale() { tale?.close(); tale = null; if (held) { ({ S, q, known } = held); aim = null; sparks = []; rings = []; words = []; joy.clear(); shake = 0; if (phase === 'intro') phase = 'play'; } demo = null; held = null; hand.hide(); box.classList.remove('telling'); for (const e of [left, recipe, rest, swap]) glow(e, false); }
  function play(dt) { demo.t += dt; if (demo.show !== 'shoot') return; const [a, s] = level.demo, t = demo.t, from = a - 70, spot = v => { const r = rim(); return at(s, Math.cos(rad(v)) * r, Math.sin(rad(v)) * r); };
    if (demo.rest) { if (t - demo.rest > 1.6) { reset(); demo.t = 0; } return; } if (demo.fly) { if (fly(dt)) demo.rest = t; return; }
    let v = mix(from, a, ease((t - .6) / 1.3)); while (blocked(level, v)) v++; v = (Math.round(v) % 360 + 360) % 360; if (!aim || aim.a !== v) aim = { a: v, s, p: path(level, S, q[0], v, s) }; hand.at(...spot(v), t > .4 && t < 2.3); if (t > 2.3) { const k = q.shift(); put(level, S, k, v, s); shrinkT = T; aim = null; demo.fly = true; hand.hide(); } }
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() { closeHelp(); const l = level, a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); card = helpCard(box, { ...help(img)[l.help], onClose: () => { card = null; wake = T + .4; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${l.aim}</p><div><span><i>★</i>성공</span><span><i>★★</i>공 1개 남김</span><span><i>★★★</i>공 2개 남김</span></div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.style.visibility = STORY[l.id] ? '' : 'hidden'; again.onclick = e => { e.stopPropagation(); startTale(); }; }
  const free = () => phase === 'play' && !map && !end && !card && !tale;
  ask.onclick = () => { if (free()) { drop(); showHelp(); } };
  undo.onclick = () => { if (!free() || !prev || undone) return; drop(); S = open(prev); q = prev.q; prev = null; undone = true; keep(); tone(300, 0, .1); say('되돌렸어요. 되돌리기는 한 판에 한 번이에요'); };
  redo.onclick = () => { if (!free() || !S.n) return; drop(); closeTips(); record('fail', S); fresh(); say(''); tone(200, 0, .15); };
  swap.onclick = () => { if (!free() || !level.swap || q.length < 2) return; drop(); [q[0], q[1]] = [q[1], q[0]]; keep(); tone(520, 0, .08); };

  /* 만지기: 누른 채 자리를 맞추고, 떼면 들어간다. 별 가운데로 끌고 와서 떼면 취소 */
  let id = null, touch = null; const drop = () => { touch = aim = null; id = null; };
  function point(e) { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (x < 0) return; let s = 0; if (level.twin) s = x > CX ? 1 : 0; const [mx, my] = mid(s), dx = x - mx, dy = y - my, off = Math.hypot(dx, dy) < level.R * Z * .3; let a = (Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360; if (blocked(level, a)) for (let k = 1; k < 180; k++) { if (!blocked(level, (a + k) % 360)) { a = (a + k) % 360; break; } if (!blocked(level, (a - k + 360) % 360)) { a = (a - k + 360) % 360; break; } }
    if (!aim || aim.a !== a || aim.s !== s) { if (aim && Math.abs(aim.a - a) > 4) tone(700, 0, .02, 'sine', .03); aim = { a, s, p: path(level, S, now(), a, s) }; } aim.off = off; }
  cv.onpointerdown = e => { if (!free() || T < wake || id !== null || now() === undefined) return; if (tips) closeTips(); id = e.pointerId; touch = performance.now(); note = ''; try { cv.setPointerCapture(id); } catch {} point(e); };
  cv.onpointermove = e => { if (e.pointerId === id && touch) point(e); };
  cv.onpointerup = e => { if (e.pointerId !== id) return; const t = touch, a = aim; drop(); if (!t || !a || !free()) return; if (a.off) return; shipAt = [a.a, a.s]; if (performance.now() - t < 130) return say('누른 채 점선을 보고 자리를 맞춘 뒤 손을 떼세요'); fire(a.a, a.s); };
  cv.onpointercancel = e => { if (e.pointerId === id) drop(); };

  function openMap() {
    closeHelp(); closeTips(); stopTale(); drop(); if (phase === 'fly') { S = after; after = null; phase = 'play'; } ask.hidden = lamp.hidden = left.hidden = right.hidden = recipe.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.ok) c.append(el('strong', '', `${x.sc}점`)); c.append(el('small', '', x.c ? `${x.c}번 도전${ctx.trial ? ` · ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}` : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '별 속 핵융합'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${total}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  let slow = 0, frames = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const d = last ? (t - last) / 1000 : 0, dt = Math.min(.05, d); last = t; T += dt; if (map || end) { sync(); return; }
    if (d && d < .5) { slow += d; if (++frames === 90) { if (slow / 90 > .026 && sharp > 1) { sharp = 1; fit(); } slow = frames = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    shake = Math.max(0, shake - dt * 2.6); sparks = sparks.filter(p => T - p.t < p.l); rings = rings.filter(r => T - r.t < .55); words = words.filter(w => T - w.t < w.l);
    if (phase === 'play' && !card || phase === 'fly') clock += dt; if (demo) play(dt); else if (phase === 'fly') { if (fly(dt)) landed(); } else if (phase === 'over') { overT += dt; if (overT > (result.win && level.help === 'nova' ? 3.4 : 1.5)) finish(); } draw(); sync(); }
  const hidden = () => { last = 0; if (document.hidden) { leaves++; drop(); } };
  document.addEventListener('visibilitychange', hidden); fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, q, n: S.n, c: count(S), b: S.b.length, seen, got, undone, moves, aim: aim && [aim.a, aim.s], level, result }), spot: (a, s = 0, r = 1) => at(s, Math.cos(rad(a)) * level.R * r, Math.sin(rad(a)) * level.R * r) } : {}) };
}
