import { LEVELS } from './levels.js';
import { MASS, SYM, NAME, RAD, FUSE, DIM, HOT, HOTTER, heat, pull, begin, copy, put, step, path, mirror } from './rules.js';
import { STORY } from './story.js';
import { help, INK } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const PICS = [...SYM.flatMap(s => [s, s + '-wow', s + '-joy']), 'star', 'ring', 'planet', 'ship-open', 'nova', 'bg-space'];
const POINTS = [0, 16, 26, 40], RGB = ['255,250,235', '150,215,255', '190,205,225', '255,130,110', '255,225,110', '235,180,140'];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (p, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(p); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, mix = (a, b, t) => a + (b - a) * t, rad = a => a * Math.PI / 180;
const FAIL = { dim: ['별이 꺼졌어요', '별이 빨간 선에 가까워지기 전에 수소 4개를 모으세요. 3개를 미리 모아 두면 하나로 바로 살릴 수 있어요'], big: ['별이 행성을 삼켰어요', '별이 부풀 때는 넣지 말고 기다리세요'], away: ['화면을 내려서 별이 꺼졌어요', '별을 살리는 동안에는 화면을 그대로 두세요'], dry: ['공을 다 썼어요', '꼭 필요할 때만 넣어서 공을 아끼세요'], redo: ['', ''] };

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g7');
  const img = {}; await Promise.all(PICS.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2, ALL = LEVELS.map(l => side ? mirror(l) : l); // 학번 홀짝으로 좌우가 뒤집힌 판
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 };
  let level = ALL[0], map = null, end = null, card = null, tale = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: ready 첫 공을 기다림, play 별이 줄어드는 중, over 끝난 뒤 잠깐, intro 시작 장면 */
  let phase = 'ready', S = begin(level), q = [], aim = null, result = null, overT = 0, acc = 0, cool = 0, note = '', noteT = -9, demo = null, slow = 1, count3 = 0, peeked = false, shipAt = 270, shown = 0;
  let sparks = [], rings = [], words = [], flying = [], shake = 0, joy = new Map(), zoom = 0;
  const box = el('div', 'g1 g7'), cv = el('canvas'), g = cv.getContext('2d');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const tip = el('div', 'tip'), say = t => { note = t; noteT = T; };
  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기');
  const redo = el('button', '', '처음부터'), tools = el('div', 'tools', redo);
  const wants = el('div', 'wants'), rest = el('div', 'rest'), rules = el('div', 'rules');
  const left = el('section', 'side l', el('h4', '', ''), wants), right = el('section', 'side r', el('h4', '', '남은 공'), rest), recipe = el('section', 'side mixes', el('h4', '', '합치는 방법'), rules);
  box.append(cv, left, right, recipe, el('div', 'top', back, speaker, ask), tip, tools); root.append(box); const hand = finger(box);
  const token = (t, px, face = '') => { const d = el('span', 'tok'); d.style.width = d.style.height = `calc(${px}px * var(--k))`; const i = el('img'); i.alt = ''; i.src = img[SYM[t] + face].src; const n = el('b', '', String(MASS[t]), el('small', '', SYM[t])); n.style.color = INK[t]; n.style.fontSize = `calc(${Math.round(px * .4)}px * var(--k))`; d.append(i, n); return d; };

  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, Z = 1, CX = 0, CY = 0, small = false, under = null;
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const w = Math.round(vw * ratio), h = Math.round(vh * ratio); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = phase === 'intro' && box.querySelector('.story'), top = c ? c.offsetTop + c.offsetHeight + 4 : small ? 32 : 62, bot = small ? 3 : 12, room = vw - (small ? 300 : 2 * clamp(vw * .2, 190, 270));
    Z = Math.min((vh - top - bot) / (2 * (level.orbit + 14)), room / (2 * (level.orbit + (small ? 14 : 28)))); CX = vw / 2 - (small ? 30 : 0); CY = top + (vh - top - bot) / 2; paint(); };
  const at = (x, y) => [CX + x * Z, CY + y * Z];
  function paint() { under = el('canvas'); under.width = cv.width; under.height = cv.height; const c = under.getContext('2d'), im = img['bg-space']; c.scale(ratio, ratio); if (im.naturalWidth) { const k = Math.max(vw / im.width, vh / im.height); c.drawImage(im, (vw - im.width * k) / 2, (vh - im.height * k) / 2, im.width * k, im.height * k); } }
  addEventListener('resize', fit);

  /* 그리기 */
  const circ = (x, y, r, c, w) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }, dash = (r, c, w = 3) => { g.setLineDash([4, 9]); g.lineCap = 'round'; circ(CX, CY, r * Z, c, w); g.setLineDash([]); };
  const pic = (n, x, y, w, rot = 0, a = 1) => { const i = img[n]; if (!i?.naturalWidth || a <= 0) return; const h = w * i.height / i.width; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.globalAlpha = a; g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const glow = (x, y, r, c, a) => { if (a <= 0) return; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.55, `rgba(${c},${a * .45})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  function ball(t, x, y, k = 1, face = '', a = 1) { const r = RAD[t] * Z * k, i = img[SYM[t] + face]; g.globalAlpha = a; if (i?.naturalWidth) g.drawImage(i, x - r, y - r, r * 2, r * 2);
    const z = Math.max(r * .74, small ? 9 : 0), big = `800 ${z}px Arial, sans-serif`, tiny = `700 ${z * .62}px Arial, sans-serif`, sym = r > 13; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = INK[t]; g.font = tiny; const w2 = sym ? g.measureText(SYM[t]).width : 0; g.font = big; const w1 = g.measureText(MASS[t]).width, x0 = x - (w1 + w2 + (sym ? z * .08 : 0)) / 2, y0 = y - r * .4 + z * .36; g.fillText(MASS[t], x0, y0); if (sym) { g.font = tiny; g.fillText(SYM[t], x0 + w1 + z * .08, y0); } g.globalAlpha = 1; }
  const word = (t, x, y, s, c = '#fff', a = 1) => { g.globalAlpha = a; g.font = `700 ${s}px 'Gowun Dodum', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = s * .18; g.strokeStyle = '#1a1020d8'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); g.globalAlpha = 1; };
  const low = () => clamp((DIM + 20 - S.R) / 20, 0, 1), high = () => clamp((S.R - level.orbit + 18) / 18, 0, 1), beat = () => .5 + .5 * Math.sin(T * 11);
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); if (under) g.drawImage(under, 0, 0); const j = shake * 10; g.setTransform(ratio, 0, 0, ratio, Math.sin(T * 71) * j * ratio, Math.cos(T * 57) * j * ratio);
    const live = phase === 'play' || phase === 'ready', nova = phase === 'over' && result?.win && level.nova, lost = phase === 'over' && result && !result.win;
    let R = S.R; if (nova) R *= overT < 1.1 ? 1 - overT * .55 : .4; if (lost && result.end === 'dim') R *= Math.max(.25, 1 - overT * .8); if (lost && result.end === 'big') R += Math.min(40, overT * 60);
    const h = clamp((HOT + 14 - R) / 34, 0, 1); glow(CX, CY, R * Z * 1.5, h > .6 ? '170,215,255' : '255,170,80', .25 + .35 * h + .06 * Math.sin(T * 5)); pic('star', CX, CY, R * 2.02 * Z, T * .05); g.globalCompositeOperation = 'lighter'; glow(CX, CY, R * Z, '255,215,120', .25 + .45 * h); if (h > .5) glow(CX, CY, R * Z * .95, '150,205,255', (h - .5) * .8); g.globalCompositeOperation = 'source-over';
    // 눈금: 꺼지는 선, 뜨거운 선, 행성 길
    dash(DIM, `rgba(255,90,70,${.55 + .45 * low() * beat()})`, 3 + 3 * low()); if (level.rings === 2) dash(HOT, R <= HOT ? '#ffe27a' : '#ffd257a8', R <= HOT ? 5 : 3); if (level.rings === 3) dash(HOTTER, R <= HOTTER ? '#b8eeff' : '#8fe0ffa8', R <= HOTTER ? 5 : 3);
    circ(CX, CY, level.orbit * Z, `rgba(190,215,255,${.25 + .5 * high() * beat()})`, 2 + 3 * high()); const pa = T * .25 - .9, scared = high() > 0 ? Math.sin(T * 40) * 2 * high() : 0; if (!(lost && result.end === 'big' && overT > .35)) pic('planet', CX + Math.cos(pa) * level.orbit * Z + scared, CY + Math.sin(pa) * level.orbit * Z, (small ? 62 : 48) * Z, 0, 1);
    const t = q[0];
    for (const o of S.b) { const [x, y] = at(o.x, o.y), jo = joy.get(o), up = jo !== undefined ? T - jo : 9, hot = o.w > 0; if (hot) { g.globalCompositeOperation = 'lighter'; glow(x, y, RAD[o.t] * Z * (1.5 + o.w * 2), '255,225,130', .5 + o.w * 2); g.globalCompositeOperation = 'source-over'; } ball(o.t, x + (hot ? Math.sin(T * 90 + o.x) * 1.5 : 0), y, 1 + (up < .35 ? .35 * (1 - up / .35) : 0), up < 1.1 ? '-joy' : hot || low() > .5 ? '-wow' : ''); }
    for (const f of flying) { const u = T - f.t, [x, y] = at(f.x + f.dx * u * 190, f.y + f.dy * u * 190); ball(f.k ?? 1, x, y, 1, f.k === undefined ? '-joy' : '-wow', clamp(1.6 - u, 0, 1)); }
    if (live && t !== undefined && !map && !end) { const a = aim ? aim.a : shipAt, c = Math.cos(rad(a)), d = Math.sin(rad(a)), r = S.R + 16;
      if (aim && !aim.off) { const p = path(S, t, a); g.save(); g.setLineDash([2, 11]); g.lineCap = 'round'; g.lineWidth = Math.max(2.5, 3.4 * Z); g.strokeStyle = '#ffe2b0'; g.beginPath(); g.moveTo(...at(c * r, d * r)); g.lineTo(...at(c * p.r, d * p.r)); g.stroke(); g.restore(); circ(...at(c * p.r, d * p.r), RAD[t] * Z, '#ffe2b0c0', 2); }
      pic('ship-open', ...at(c * (r + 24), d * (r + 24)), 40 * Z, rad(a + 90)); ball(t, ...at(c * r, d * r), cool > 0 ? .6 : 1); }
    for (const r of rings) { const u = (T - r.t) / .6; if (u > 1) continue; const [x, y] = at(r.x, r.y); g.globalCompositeOperation = 'lighter'; glow(x, y, r.r * Z * (1 + 3 * ease(u)), r.c, .95 * (1 - u)); g.globalCompositeOperation = 'source-over'; pic('ring', x, y, r.r * Z * (2 + 3.4 * ease(u)), 0, 1 - u); }
    for (const p of sparks) { const u = (T - p.t) / p.l, [x, y] = at(p.x + p.vx * u, p.y + p.vy * u); g.globalAlpha = Math.max(0, 1 - u); g.fillStyle = `rgb(${p.c})`; g.beginPath(); g.arc(x, y, p.r * Z * (1 - u * .6), 0, 7); g.fill(); } g.globalAlpha = 1;
    for (const w of words) { const u = (T - w.t) / w.l, [x, y] = at(w.x, w.y); word(w.w, x, clamp(y - 24 * ease(u * 2), 20, vh - 20), w.z * (small ? .62 : 1) * Math.min(1, .5 + u * 6), w.c, Math.min(1, 3 * (1 - u))); }
    const bad = live ? Math.max(low(), high()) : 0; if (bad > 0) { g.setTransform(ratio, 0, 0, ratio, 0, 0); const gr = g.createRadialGradient(vw / 2, vh / 2, vh * .45, vw / 2, vh / 2, vw * .62); gr.addColorStop(0, 'rgba(255,60,40,0)'); gr.addColorStop(1, `rgba(255,60,40,${bad * (.25 + .25 * beat())})`); g.fillStyle = gr; g.fillRect(0, 0, vw, vh); }
    if (nova && overT > 1.1) { const u = overT - 1.1; g.globalAlpha = clamp(1.3 - u, 0, 1); g.fillStyle = '#fff8e0'; g.fillRect(-20, -20, vw + 40, vh + 40); g.globalAlpha = 1; pic('nova', CX, CY, vh * (.4 + 1.05 * ease(u / 1.2)), u * .15, clamp(u * 4, 0, 1)); }
    if (demo?.show === 'shoot' || demo?.show === 'size') word('예시', CX - level.orbit * Z * .86, CY - level.orbit * Z * .8, small ? 14 : 24, '#ffe2a8');
    if (count3 > 0) word(String(Math.ceil(count3)), CX, CY, small ? 70 : 120, '#fff');
  }

  let shownL = '', shownR = ''; const sec = () => Math.min(level.time, Math.floor(S.t));
  function sync() {
    const k1 = level.id + (level.goal ? S.made.join() : sec()); if (k1 !== shownL) { shownL = k1; left.firstChild.textContent = level.goal ? '만들 것' : '버틴 시간'; wants.replaceChildren(...(level.goal ? level.goal.flatMap((v, t) => v ? [el('div', 'row' + (S.made[t] >= v ? ' ok' : ''), token(t, 50, S.made[t] >= v ? '-joy' : ''), el('p', '', el('span', '', `${SYM[t]} ${NAME[t]}`), el('em', '', `${S.made[t]} / ${v}`)))] : []) : [el('div', 'row', el('p', '', el('em', 'sec', `${sec()} / ${level.time}초`))), el('div', 'bar', Object.assign(el('i'), { style: `width:${Math.min(100, S.t / level.time * 100)}%` }))])); }
    const k2 = level.id + q.length; if (k2 !== shownR) { shownR = k2; const t = q[0], st = stars(q.length); rest.replaceChildren(el('div', 'row', ...(t === undefined ? [] : [token(t, 50)]), el('p', '', el('span', '', t === undefined ? '다 썼어요' : `${SYM[t]} ${NAME[t]}`), el('em', '', `${q.length} / ${level.q.length}`))), el('div', 'nexts', el('span', '', '다음'), ...q.slice(1, 5).map(t => token(t, 34))), el('div', 'save', el('b', '', '★'.repeat(st)), '★'.repeat(3 - st), el('span', '', st > 1 ? `${level.keep[st - 2]}개까지 남기면 유지` : '공을 아껴야 별이 늘어요'))); }
    const text = tale || map || end ? '' : note && T - noteT < 2.6 ? note : todo(); if (tip.textContent !== text) tip.textContent = text; tip.hidden = !text; tip.classList.toggle('warn', phase === 'play' && Math.max(low(), high()) > 0);
    redo.disabled = phase !== 'play'; ask.disabled = phase === 'play' && peeked;
  }
  const stars = n => n >= level.keep[1] ? 3 : n >= level.keep[0] ? 2 : 1;
  function todo() {
    if (phase === 'over') return result?.win ? level.nova ? '초신성이 터져요!' : '별을 살렸어요!' : result?.why || ''; if (count3 > 0) return '곧 다시 시작해요'; if (phase === 'ready') return `별 둘레를 눌러 ${NAME[q[0]]}를 넣으면 시작해요`;
    if (high() > 0) return '행성에 닿겠어요! 넣지 말고 기다리세요'; if (low() > 0) return '꺼지기 직전이에요! 수소를 모으세요'; const H = S.b.filter(o => o.t === 0).length, he = S.b.filter(o => o.t === 1).length;
    if (level.rings === 2) return S.R > HOT ? '노란 선까지 줄기를 기다리세요' : he < 3 ? '뜨거워요! 헬륨 3개를 모으세요' : '뜨거워요! 헬륨이 탄소가 돼요'; if (level.rings === 3) return S.R > HOTTER ? '하늘색 선까지 줄기를 기다리세요' : '아주 뜨거워요! 산소끼리, 규소끼리 모으세요';
    return S.R + S.P > (DIM + level.orbit) / 2 + 8 ? '별이 넉넉해요. 잠깐 기다리세요' : H % 4 === 3 ? '수소 하나만 더 넣으면 터져요' : `별이 줄어요. 수소 ${4 - H % 4}개를 더 모으세요`;
  }

  const price = (pt, n) => Math.max(pt / 2, pt - n); // 다시 도전할 때마다 1점씩, 절반까지
  function record(r, st = 0) {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); ctx.store.set('live-' + level.id, 0); if (won) got = Math.round(price(POINTS[st], info(level).c || 0)); if (ctx.replay) { clock = 0; return; }
    const did = ctx.store.get('did', {}); for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k] || v[0] > did[k][0]) did[k] = v;
    const made = S.made.flatMap((n, t) => n ? [`${NAME[t]} ${n}개`] : []).join(', '), what = `원소 ${S.n}개를 넣어 ${made || '융합 없이'} 만듦${S.best > 1 ? `, 최대 ${S.best}번 잇달아 융합` : ''}`.replace('융합 없이 만듦', '융합하지 못함'); if (won && (!did[level.id] || st > did[level.id][0])) did[level.id] = [st, `${level.way} (별 ${st}개)`, what]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? what : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? st : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: `${Math.round(S.t)}초, 원소 ${S.n}개, ${won ? `별 ${st}개` : '실패'}` }, { w: did }, ALL.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }
  function stop(why) { if (phase !== 'play') return; aim = null; id = null; const win = why === 'win', st = win ? stars(q.length) : 0; result = win ? { win, st } : { end: why, why: FAIL[why][0], tip: FAIL[why][1] }; record(win ? 'win' : 'fail', st); phase = 'over'; overT = 0; if (win) yay(); else { shake = .8; tone(260, 0, .25); tone(180, .2, .4); } }

  function fire(a) {
    const t = q[0]; if (t === undefined || cool > 0 || count3 > 0) return; if (phase === 'ready') { phase = 'play'; ctx.store.set('live-' + level.id, 1); note = ''; } q = q.slice(1); put(S, t, a); shipAt = a; cool = .22; tone(420, 0, .14, 'sine', .12, 260);
  }
  function happen(ev) { for (const e of ev) {
    if (e.k === 'fuse') { const F = FUSE[e.i], t = F.to, c = RGB[t], r = RAD[t] * (1.2 + F.push / 22 + S.chain * .12); rings.push({ t: T, x: e.x, y: e.y, r, c }); for (let i = 0; i < 12 + F.push; i++) { const a = i * 2.4, v = 50 + i * 37 % 70 + F.push * 3; sparks.push({ t: T, l: .5 + i % 4 * .1, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + i % 3, c: i % 2 ? c : '255,214,120' }); }
      shake = Math.min(1, .2 + F.push / 40 + S.chain * .1); joy.set(e.o, T); words.push({ t: T, l: 1, x: e.x, y: e.y - RAD[t] - 12, w: `${MASS[t]} ${SYM[t]} ${NAME[t]}!`, z: 27, c: '#fff' }); if (S.chain > 1) { words = words.filter(w => !w.k); words.push({ t: T, l: 1.2, x: 0, y: -level.orbit * .62, w: `${S.chain}번 잇달아!`, z: 30 + S.chain * 5, c: '#ffd257', k: 1 }); }
      if (F.out) { const d = Math.hypot(e.x, e.y); flying.push({ t: T, x: e.x, y: e.y, dx: d > 3 ? e.x / d : 0, dy: d > 3 ? e.y / d : -1 }); } tone(300 * 1.17 ** S.chain, 0, .25, 'triangle', .2); tone(90, 0, .3, 'sine', .25, 45); }
    if (e.k === 'lost') { const d = Math.hypot(e.o.x, e.o.y) || 1; flying.push({ t: T, x: e.o.x, y: e.o.y, dx: e.o.x / d * .4, dy: e.o.y / d * .4, k: e.o.t }); say('공이 별 밖으로 떨어져 나갔어요'); } } }
  function finish() {
    const { win, st, why, tip: how } = result, next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', win && next ? '' : 'main', win ? st < 3 ? '별 더 모으기' : '다시' : '다시 도전'), ahead = win && next && el('button', 'main', '다음'), row = el('div', 'stars');
    for (let i = 0; i < (st || 0); i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - (st || 0))); out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; fresh(); }; if (ahead) ahead.onclick = () => enter(next);
    const how2 = result.end === 'dim' && level.goal && S.t > 12 ? '뜨거운 시간은 짧아요. 수소 3개를 미리 모아 두고, 꺼지기 전에 하나를 더 넣으세요' : how;
    end = win ? el('div', 'end', row, el('h2', '', st === 3 ? '완벽해요!' : '성공!'), el('p', '', `${got}점`), el('small', '', st < 3 ? `공을 ${level.keep[st - 1] - q.length}개 더 아끼면 별 ${st + 1}개예요` : level.nova ? '철은 별을 부풀리지 못해서 별이 무너지고 터졌어요' : '줄어드는 힘과 부푸는 힘을 잘 맞췄어요'), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))) : el('div', 'end', el('h2', '', why), el('small', '', `${level.goal ? '' : `${Math.floor(S.t)}초 버텼어요. `}${how2}`), el('div', 'btns', out, again)); box.append(end);
  }
  function fresh() { S = begin(level); q = [...level.q]; aim = null; result = null; phase = 'ready'; sparks = []; rings = []; words = []; flying = []; joy.clear(); shake = acc = cool = count3 = 0; id = null; peeked = false; clock = 0; const f = info(level).ok ? 0 : info(level).f || 0; slow = 1 - Math.min(.3, .1 * Math.max(0, f - 2)); if (slow < 1) say('별이 조금 더 천천히 줄어요'); wake = T + .4; }
  function enter(l = level) {
    stopTale(); level = l; map?.remove(); map = null; end?.remove(); end = null; back.replaceChildren(`${l.no}단계`); ask.hidden = false; left.hidden = right.hidden = recipe.hidden = false; note = ''; shipAt = 270; fresh();
    rules.replaceChildren(...l.mix.map(i => { const F = FUSE[i], n = F.from.length, same = F.from[0] === F.from[1]; return el('div', F.out ? 'eq wide' : 'eq', token(F.from[0], 36), same ? el('span', 'x', `×${n}`) : '+', ...(same ? [] : [token(F.from[1], 36)]), '→', token(F.to, 36), ...(F.out ? ['+', token(1, 30)] : []), ...(F.heat > 1 ? [el('small', F.heat > 2 ? 'h3' : '', F.heat > 2 ? '아주 뜨거울 때' : '뜨거울 때')] : [])); }));
    if (ctx.store.get('live-' + l.id, 0)) { record('fail'); fresh(); say('하던 도전은 실패로 셌어요. 처음부터 다시 해요'); } // 새로고침으로 실패를 피하지 못한다
    fit(); if (!ctx.store.get('intro-' + l.id, 0)) startTale();
  }

  /* 시작 장면 */
  const shine = (e, on) => e.classList.toggle('glow', on);
  function startTale() { if (!STORY[level.id]) return; closeHelp(); box.classList.add('telling'); tale = storyCard(box, { scenes: STORY[level.id], onStep(k) { demo = { ...STORY[level.id][k] }; again(); phase = 'intro'; shine(left, demo.show === 'goal'); shine(recipe, demo.show === 'mix'); shine(rest, demo.show === 'queue'); fit(); }, onEnd() { stopTale(); ctx.store.set('intro-' + level.id, 1); fresh(); fit(); } }); fit(); }
  const again = () => { S = begin(level); q = [...level.q]; sparks = []; rings = []; words = []; flying = []; joy.clear(); shake = acc = 0; demo.t = 0; demo.n = 0; demo.done = 0; hand.hide(); if (demo.from) S.R = demo.from; if (demo.show === 'size') S.b = S.b.slice(0, 2); };
  function stopTale() { tale?.close(); tale = null; demo = null; hand.hide(); box.classList.remove('telling'); for (const e of [left, recipe, rest]) shine(e, false); }
  function play(dt) { demo.t += dt; const t = demo.t; if (demo.show === 'size') { S.R = mix(demo.from, demo.to, ease((t - .5) / 2)); if (t > 4) again(); return; } if (demo.show !== 'shoot') return;
    const a = 318, r = S.R + 16, need = demo.full ? 2 : 1, period = 1.3, k = Math.floor((t - .5) / period), u = t - .5 - k * period; shipAt = a; hand.at(...at(Math.cos(rad(a)) * r, Math.sin(rad(a)) * r), t > .3 && k < need && u < .9); if (k >= demo.n && demo.n < need && u > .8) { demo.n++; put(S, q.shift(), a); }
    acc += dt; while (acc > 1 / 60) { acc -= 1 / 60; happen(step({ ...level, pull: .01, wave: 0, time: 99 }, S)); } if (t > (demo.full ? 6 : 3)) again(); }
  let closeHelp = () => { card?.remove(); card = null; };
  function showHelp() { closeHelp(); const a = el('div', 'aim'), more = el('button', 'again', '처음 장면 다시 보기'), was = phase; card = helpCard(box, { ...help(img)[level.help], onClose: () => { card = null; wake = T + .4; if (was === 'play') count3 = 3; } }); box.classList.toggle('cover', was === 'play'); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${level.aim}</p><div><span><i>★</i>성공</span><span><i>★★</i>공 ${level.keep[0]}개 남김</span><span><i>★★★</i>공 ${level.keep[1]}개 남김</span></div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(more); more.style.visibility = was === 'ready' ? '' : 'hidden'; more.onclick = e => { e.stopPropagation(); startTale(); }; }
  const free = () => (phase === 'play' || phase === 'ready') && !map && !end && !card && !tale;
  ask.onclick = () => { if (!free() || phase === 'play' && peeked || count3 > 0) return; drop(); if (phase === 'play') peeked = true; showHelp(); };
  redo.onclick = () => { if (!free() || phase !== 'play') return; drop(); record('fail'); fresh(); };

  /* 만지기: 누른 채 자리를 고르고 떼면 들어간다. 가운데로 끌고 와서 떼면 취소 */
  let id = null; const drop = () => { aim = null; id = null; };
  function point(e) { const b = cv.getBoundingClientRect(), dx = e.clientX - b.left - CX, dy = e.clientY - b.top - CY; aim = { a: (Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360, off: Math.hypot(dx, dy) < 22 * Z }; }
  cv.onpointerdown = e => { if (!free() || T < wake || id !== null || q[0] === undefined) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch {} point(e); };
  cv.onpointermove = e => { if (e.pointerId === id) point(e); };
  cv.onpointerup = e => { if (e.pointerId !== id) return; const a = aim; drop(); if (a && !a.off && free()) fire(a.a); };
  cv.onpointercancel = e => { if (e.pointerId === id) drop(); };

  function openMap() {
    closeHelp(); stopTale(); drop(); box.classList.remove('cover'); if (phase === 'play') { record('fail'); phase = 'ready'; } ask.hidden = left.hidden = right.hidden = recipe.hidden = true; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = ALL.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(ALL[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no))), s = ctx.store.get('time-' + l.id, 0); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.ok) c.append(el('strong', '', `${x.sc}점`)); c.append(el('small', '', x.c ? `${x.c}번 도전${ctx.trial ? ` · ${s >= 60 ? (s / 60 | 0) + '분 ' : ''}${s % 60}초` : ''}` : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '별 살리기'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${total}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  let slowT = 0, frames = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const d = last ? (t - last) / 1000 : 0, dt = Math.min(.05, d); last = t; T += dt; if (map || end) { sync(); return; }
    if (d && d < .5) { slowT += d; if (++frames === 90) { if (slowT / 90 > .026 && sharp > 1) { sharp = 1; fit(); } slowT = frames = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    shake = Math.max(0, shake - dt * 2.8); sparks = sparks.filter(p => T - p.t < p.l); rings = rings.filter(r => T - r.t < .6); words = words.filter(w => T - w.t < w.l); flying = flying.filter(f => T - f.t < 1.6); cool = Math.max(0, cool - dt);
    if (demo) play(dt); else if (phase === 'play' && !card) { if (count3 > 0) { count3 -= dt; if (count3 <= 0) box.classList.remove('cover'); } else { clock += d < 1 ? d : dt; acc += dt; while (acc > 1 / 60 && phase === 'play') { acc -= 1 / 60; const ev = step(level, S, slow); happen(ev); if (S.end) stop(S.end); } if (phase === 'play' && !q.length && !S.b.some(o => o.fresh) && S.calm > 5 && level.goal) stop('dry'); } } else if (phase === 'over') { overT += dt; if (overT > (result.win && level.nova ? 3.4 : 1.5)) finish(); } draw(); sync(); }
  const hidden = () => { last = 0; if (document.hidden) { leaves++; drop(); if (phase === 'play') { closeHelp(); box.classList.remove('cover'); stop('away'); } } };
  document.addEventListener('visibilitychange', hidden); fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, tale: !!tale, tip: tip.textContent, q, n: S.n, t: S.t, R: S.R, P: S.P, made: S.made, H: S.b.filter(o => o.t === 0).length, He: S.b.filter(o => o.t === 1).length, b: S.b.map(o => [o.t, o.x, o.y]), slow, level, result, got }), spot: a => at(Math.cos(rad(a)) * (S.R + 16), Math.sin(rad(a)) * (S.R + 16)) } : {}) };
}
