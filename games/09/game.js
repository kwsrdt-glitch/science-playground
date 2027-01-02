import { LEVELS, CUT } from './levels.js';
import { W, H, NEED, HP, BUGS, CATCH, SKIN, Season, Bugs, child, litter, pilot, rng } from './rules.js';
import { STORY } from './story.js';
import { help } from './help.js';
import { storyCard, finger } from '../../shared/story.js';
import { helpCard } from '../../shared/help.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = 'h-calm h-eat h-scare h-dizzy h-joy h-hide h-hungry h-e-calm h-e-eat h-e-scare h-e-dizzy h-e-joy body body-up vest hood leg leg-long spike tail tail-hit s1 s2 s-roll s-flee b-walk b-run b-rest b-look hawk hawk-dive bug bug-baby f-red nest burrow i-spring i-cold i-dry bg-green bg-white bg-sand'.split(' ');
const POINTS = [0, 16, 26, 40], BASE = { green: '#d1e7a4', white: '#e9f2f7', sand: '#f5dfb4' }, TINT = { green: [112, 178, 84], white: [226, 232, 240], sand: [222, 184, 122] }, SKINNAME = { green: '풀색', white: '흰', sand: '모래색' };
// 새끼 카드에 적는 이름, 좋은 점, 나쁜 점
const CARD = { '+legs': ['긴 다리', '더 빨라요', '배가 조금 더 고파요'], '-legs': ['짧은 다리', '배가 덜 고파요', '느려져요'], '+fur': ['두꺼운 털', '추위에 강해요', '배가 조금 더 고파요'], '+thorn': ['가시', '덜 다쳐요', '조금 느려져요'], '+big': ['큰 몸', '작은 천적을 먹어요', '못 숨고 배가 많이 고파요'], '+eyes': ['큰 눈', '어두워도 잘 보여요', '배가 조금 더 고파요'], '+green': ['풀색 몸', '풀밭에서 안 보여요', '다른 땅에서는 눈에 띄어요'], '+white': ['흰 몸', '눈밭에서 안 보여요', '다른 땅에서는 눈에 띄어요'], '+sand': ['모래색 몸', '모래밭에서 안 보여요', '다른 땅에서는 눈에 띄어요'] };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - clamp(t, 0, 1)) ** 3, star = '★', has = i => i?.naturalWidth || i?.getContext;
const say1 = tr => tr.length ? tr.map(t => CARD['+' + t][0]).join(', ') : '타고난 모습';

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g9');
  const img = {}; await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));
  const side = !ctx.teacher && (+String(ctx.seed || '').slice(-1) || 0) % 2; // 학번 홀짝으로 나오는 자리와 새끼 놓인 차례가 뒤집힌다
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, wins = l => Math.max(0, (info(l).c || 0) - (info(l).f || 0));
  let level = LEVELS[0], map = null, end = null, card = null, tale = null, over = null, tips = null, dead = false, raf, last = 0, T = 0, clock = 0, leaves = 0, got = 0, wake = 0;
  /* phase: ready(밀면 시작) play born(새끼 고르기) down(쓰러짐) night(벌레가 새끼를 낳음) over(끝 화면) intro(시작 장면). still: 멈춤 이유 */
  let phase = 'ready', w = null, bugs = null, at = 0, tr = [], kin = [], line = [], g = null, downT = 0, nightT = 0, still = '', count = 0, note = '', noteT = -9, fx = [], words = [], red = 0, shake = 0, whip = null, face = '', faceT = 0, demo = null, walkT = 0, fx1 = 1, seen = 0, lastEat = 0, moved = false, born = null;
  const box = el('div', 'g1 g9'), cv = el('canvas'), q = cv.getContext('2d', { alpha: false });

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound || demo) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, 'triangle', .18));
  const speaker = el('button', 'ico'), icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const back = el('button', 'back'), ask = el('button', 'ico ask', '?'), lamp = el('button', 'ico lamp'), pills = el('div', 'pills'), tip = el('div', 'tip'), hud = el('div', 'hud'), goal = el('div', 'goal'), say = t => { note = t; noteT = T; };
  back.setAttribute('aria-label', '단계 고르기'); ask.setAttribute('aria-label', '설명 다시 보기'); lamp.setAttribute('aria-label', '힌트 보기'); lamp.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>';
  hud.innerHTML = `<div class="food"><img src="${img['f-red'].src}" alt=""><i><u></u></i><span class="cold" hidden><img src="${img['i-cold'].src}" alt="">추워요</span></div><div class="more"><span class="hp"></span><span class="kids"><img src="${img.nest.src}" alt=""><b></b></span></div>`;
  const bar = hud.querySelector('u'), cold = hud.querySelector('.cold'), hp = hud.querySelector('.hp'), kids = hud.querySelector('.kids b');
  const swap = el('button', 'swap', '조이스틱 자리 바꾸기'); swap.onclick = () => { if (phase !== 'ready' || !live()) return; right = right ? 0 : 1; ctx.store.set('hand', right); season(at); tone(560, 0, .08); };
  box.append(cv, el('div', 'top', back, speaker, ask, lamp), pills, tip, hud, goal, swap); root.append(box); const hand = finger(box);

  /* 자리: 마당은 화면을 꽉 채운다. k 는 마당 한 칸의 화면 크기 */
  let ratio = 1, sharp = 1.5, vw = 1, vh = 1, k = 1, small = false, size = { w: W, h: H }, ground = '', bake = new Map();
  const fit = () => {
    vw = box.clientWidth || 1; vh = box.clientHeight || 1; small = vh < 500; ratio = Math.min(devicePixelRatio || 1, sharp); const a = Math.round(vw * ratio), b = Math.round(vh * ratio); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; }
    k = Math.min(vw / W, vh / H); size = { w: vw / k, h: vh / k }; w?.resize(size.w, size.h); if (w) w.shut = shut(); bugs?.resize(size.w, size.h); demo?.w?.resize(size.w, size.h - room()); bake.clear(); };
  addEventListener('resize', fit); const room = () => (small ? 92 : 150) / k; // 시작 장면의 예시는 안내 카드 아래에서 움직인다
  // 그림은 화면에 그릴 크기로 한 번만 줄여 두고 그대로 찍는다(태블릿에서 끊기지 않게)
  const keep = (key, w0, h0, paint) => { let c = bake.get(key); if (!c) { if (bake.size > 90) bake.clear(); c = el('canvas'); c.width = Math.max(1, Math.ceil(w0 * k * ratio)); c.height = Math.max(1, Math.ceil(h0 * k * ratio)); c.lw = w0; c.lh = h0; const p = c.getContext('2d'); p.scale(c.width / w0, c.height / h0); paint(p); bake.set(key, c); } return c; };
  const pic = (n, wide, col) => { const i = img[n], h = has(i) ? wide * i.naturalHeight / i.naturalWidth : wide * .85; return keep(`${n}|${wide}|${col || ''}`, wide, h, p => { if (has(i)) { if (col) { const d = dye(n, col); p.drawImage(d, 0, 0, wide, h); } else p.drawImage(i, 0, 0, wide, h); } else { p.beginPath(); p.ellipse(wide / 2, h / 2, wide / 2.2, h / 2.2, 0, 0, 7); p.fillStyle = col ? `rgb(${TINT[col]})` : n[0] === 's' ? '#b0473a' : n[0] === 'b' ? '#2b6f75' : n[0] === 'f' ? '#e0343c' : '#6f6cc9'; p.fill(); p.lineWidth = wide * .04; p.strokeStyle = '#2b2350'; p.stroke(); } }); };
  // 보라 살빛(과 회색 벌레)만 다른 몸빛으로 물들인다
  const dyed = {}; function dye(n, col) { const id = n + col; if (dyed[id]) return dyed[id]; const i = img[n], c = el('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const p = c.getContext('2d', { willReadFrequently: true }); p.drawImage(i, 0, 0); try { const d = p.getImageData(0, 0, c.width, c.height), a = d.data, t = TINT[col], bug = n[0] === 'b' && n[1] === 'u'; for (let j = 0; j < a.length; j += 4) { const [r, gr, b] = [a[j], a[j + 1], a[j + 2]], l = r * .3 + gr * .59 + b * .11; if (bug ? l < 60 || l > 225 || Math.abs(r - b) > 40 : b <= r + 14 || b <= gr + 10) continue; const m = clamp(l / (bug ? 165 : 130), .25, 1.35) ** .8; for (let z = 0; z < 3; z++) a[j + z] = t[z] * m; } p.putImageData(d, 0, 0); } catch {} return dyed[id] = c; }
  const part = (n, col) => col && has(img[n]) ? dye(n, col) : img[n];
  // 주인공: 부품을 겹쳐 한 마리로 만든다. 420×640 안에서 발끝이 620. 꼬리는 따로 그려서 휘두른다
  const spots = tr => { const long = tr.includes('legs'), leg = 620 - (long ? 168 : 133), by = leg - (long ? 122 : 78); return { leg, by, hy: by - 134, long }; };
  function body(p, tr, f = 'calm', up = false, tail = true) {
    const col = tr.find(t => SKIN.includes(t)), { leg, by, hy, long } = spots(tr), put = (n, x, y, wide, c) => { const i = part(n, c); if (!has(i)) { if (n[0] === 'h' && n !== 'hood' || n.startsWith('body')) { p.beginPath(); p.ellipse(x, y + 84, wide || 95, 84, 0, 0, 7); p.fillStyle = col ? `rgb(${TINT[col]})` : '#6f6cc9'; p.fill(); p.lineWidth = 6; p.strokeStyle = '#2b2350'; p.stroke(); } return; } const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height, s = (wide || iw) / iw; p.drawImage(i, x - iw * s / 2, y, iw * s, ih * s); };
    const legs = () => put(long ? 'leg-long' : 'leg', 210, leg, 0, col); if (tr.includes('thorn')) put('spike', 210, by - 58, 300); if (tail) put('tail', 310, by + 62, 120, col); if (long) legs(); put(up ? 'body-up' : 'body', 210, by - (up ? 48 : 0), 0, col); if (!long) legs(); if (tr.includes('fur')) { put('vest', 210, by - 6, 196); put('hood', 210, hy - 14, 236); }
    put('h-' + (tr.includes('eyes') && ['calm', 'eat', 'scare', 'dizzy', 'joy'].includes(f) ? 'e-' : '') + f, 210, hy, 0, col); }
  const SC = .4, heroSize = tr => SC * (tr.includes('big') ? 1.42 : 1);
  const portrait = (tr, f, up, h = 320) => { const c = el('canvas'); c.width = h * 370 / 470; c.height = h; const p = c.getContext('2d'); p.scale(h / 470, h / 470); p.translate(-30, -170); const s = tr.includes('big') ? 1 : .84; p.translate(210 * (1 - s), 632 * (1 - s)); p.scale(s, s); body(p, tr, f, up); return c; };

  /* 움직이기: 구석에 늘 보이는 조이스틱을 민다. 첫 손가락만 받는다. 조이스틱은 오른쪽이 기본이고 왼쪽으로 옮길 수 있다 */
  let right = ctx.store.get('hand', 1); const pad = () => { const r = small ? 42 : 68, m = small ? 20 : 34; return { r, x: right ? vw - r - m : r + m, y: vh - r - (small ? 14 : m) }; };
  const shut = () => { const p = pad(), r = p.r + 14, x = (small ? 290 : 360) / k, y = size.h - (small ? 54 : 98) / k; return [[(p.x - r) / k, (p.y - r) / k, (p.x + r) / k, size.h], right ? [0, y, x, size.h] : [size.w - x, y, size.w, size.h]]; }; // 막대는 조이스틱 반대쪽 아래에 둔다
  let id = null, stick = null, call = -9; const keys = new Set(), drop = () => { id = null; stick = null; keys.clear(); }, live = () => !map && !end && !card && !tale && !over && !tips && !still && T >= wake;
  const spot = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { if (tips) return closeTips(); if (!live()) return; const [x, y] = spot(e); if (bugs) return tapBug(x, y); if (id !== null || phase !== 'ready' && phase !== 'play') return; const p = pad(); if (Math.hypot(x - p.x, y - p.y) > p.r * 1.9) { call = T; return; } id = e.pointerId; stick = { x0: p.x, y0: p.y, x, y }; try { cv.setPointerCapture(id); } catch {} };
  cv.onpointermove = e => { if (e.pointerId !== id || !stick) return; [stick.x, stick.y] = spot(e); };
  cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId === id) { id = null; stick = null; } };
  const KEY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }, kd = e => { if (KEY[e.key] && !bugs) { keys.add(e.key); if (e.key[0] === 'A') e.preventDefault(); } }, ku = e => keys.delete(e.key); addEventListener('keydown', kd); addEventListener('keyup', ku);
  const steer = () => { if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy); if (d > 7) return [Math.atan2(dy, dx), clamp(d / (small ? 24 : 38), .35, 1)]; } let x = 0, y = 0; for (const n of keys) { x += KEY[n][0]; y += KEY[n][1]; } return x || y ? [Math.atan2(y, x), 1] : [null, 0]; };
  box.addEventListener('pointerdown', e => { if (e.target.closest?.('button')) drop(); }, true); // 단추를 누르면 밀던 손가락은 놓은 것으로 친다

  /* 한 판: 철마다 살아남고, 새끼를 골라 이어 간다 */
  const seedOf = i => level.no * 1000 + i * 37, started = () => ctx.store.get('live-' + level.id, 0);
  function season(i) { at = i; w = new Season(level.ph[i], tr, seedOf(i), { ...size, shut: shut() }, side); ground = level.ph[i].ground; phase = 'ready'; fx = []; words = []; whip = null; face = ''; red = 0; lastEat = 0; wake = T + .35; note = ''; drop(); shape(); }
  function deal() { end?.remove(); end = null; closeOver(); still = ''; clock = 0; moved = false; tr = []; kin = []; line = [{ tr: [], at: 0 }]; g = { ever: [], prey: 0, bit: 0, falls: 0, ate: 0 }; bugs = w = null; if (level.kind === 'bug') { bugs = new Bugs(level, seedOf(0) + side, size); ground = bugs.ground; phase = 'ready'; drop(); fx = []; words = []; wake = T + .35; shape(); } else season(0); }
  function begin() { phase = 'play'; if (!moved) { moved = true; ctx.store.set('live-' + level.id, 1); } tone(520, 0, .1); } // 시작한 순간부터 한 번 한 것으로 센다
  function tally() { g.prey += w.prey; g.bit += w.bit; g.ate += w.eat; }
  function closed() { // 한 철이 끝남
    tally(); drop(); if (w.over !== 'live') { phase = 'down'; downT = 0; tone(300, 0, .5, 'sine', .2, 120); return; }
    yay(); if (at === level.ph.length - 1) { line.at(-1).ok = 1; phase = 'over'; faceT = T + 9; face = 'joy'; return setTimeout(() => { if (!dead && phase === 'over' && !end) finish(true); }, 900); }
    const n = litter(w.eat), all = level.of[at].slice(0, n); born = all.map(c => ({ c, tr: child(tr, c) })); phase = 'born'; face = 'joy'; faceT = T + 9; const was = w; setTimeout(() => { if (!dead && phase === 'born' && w === was && !over && !map) choose(); }, 700); }
  function choose() {
    const nx = level.ph[at + 1], list = side ? [...born].reverse() : born, t0 = performance.now(); ground = nx.ground; fx = [];
    over = el('div', 'over', el('h2', '', '다음 주인공을 고르세요'), el('p', '', el('b', '', '다음 철 · ' + nx.name), ' ' + nx.about), el('div', 'picks', ...list.map(b => { const same = b.tr.join() === tr.join(), [n, good, bad] = same ? ['부모와 같은 몸', '달라진 것이 없어요', ''] : CARD[b.c], c = el('button', 'pick', portrait(b.tr, 'calm'), el('b', '', n), el('small', '', good), el('small', 'bad', bad)); c.onclick = () => { if (performance.now() - t0 < 450) return; kin = born.filter(x => x !== b); tr = b.tr; g.ever.push(...tr); line.push({ tr, at: at + 1 }); closeOver(); tone(660); tone(880, .1); season(at + 1); }; return c; })), ...(born.length < 3 ? [el('p', 'few', `밥을 ${w.eat | 0}번 먹어서 새끼가 ${born.length}마리예요. ${NEED}번 먹으면 세 마리가 태어나요`)] : []));
    box.append(over); tone(523, 0, .15); shape();
  }
  const closeOver = () => { over?.remove(); over = null; };
  function fallen() { // 쓰러진 뒤: 남은 형제가 있으면 한 번 이어받는다
    const why = w.over; line.at(-1).down = 1; if (!kin.length) return finish(false, why); g.falls++; const b = kin[0], t0 = performance.now(); kin = [];
    over = el('div', 'over small', portrait(b.tr, 'calm', false, 260), el('h2', '', '형제가 이어받아요'), el('p', '', `${reason(why)} ${level.ph[at].name}부터 다시 시작해요`), el('button', 'main', '이어서 하기')); over.lastChild.onclick = () => { if (performance.now() - t0 < 450) return; closeOver(); tr = b.tr; g.ever.push(...tr); line.push({ tr, at }); season(at); }; box.append(over); }
  const reason = why => why === 'bit' ? '천적에게 여러 번 물려서 쓰러졌어요.' : w.bad === 'cold' ? '추위에 배가 빨리 고파져서 쓰러졌어요.' : '배가 고파서 쓰러졌어요.';

  /* 천적이 되어 보기 */
  function tapBug(x, y) { if (phase === 'ready') begin(); if (phase !== 'play') return; const X = x / k, Y = y / k, b = bugs.tap(X, Y, Math.max(46, 24 / k)); if (!b) { fx.push({ n: 'miss', x: X, y: Y, t: 0, l: .35 }); tone(170, 0, .08, 'sine', .1); return; } fx.push({ n: 'bug', c: b.c, x: b.x, y: b.y, t: 0, l: .5 }); tone(620 + Math.random() * 80, 0, .1); if (b.c === level.want) say('흰 벌레가 한 마리 줄었어요'); if (bugs.done) dusk(); }
  function dusk() { const was = Object.fromEntries(SKIN.map(c => [c, bugs.count(c)])); phase = 'night'; nightT = 0; const old = bugs.list.map(b => ({ ...b })); bugs.night(); const kidsOf = bugs.list.filter(b => b.baby === 1); kidsOf.forEach((b, i) => { const p = old[i % Math.max(1, old.length)]; if (p) { b.px = p.x; b.py = p.y; } }); bugs.was = was; tone(330, 0, .6, 'sine', .12, 200); }
  function dawn() { const last = bugs.day >= level.grounds.length || bugs.count(level.want) === BUGS, t0 = performance.now(), row = SKIN.map(c => { const a = bugs.was[c], b = bugs.count(c), e = el('div', c === level.want ? 'want' : '', el('img'), el('span', '', `${SKINNAME[c]} 벌레`), el('b', '', `${a} → ${b}`)); e.firstChild.src = bugPic(c); return e; }).sort((a, b) => b.className.localeCompare(a.className));
    over = el('div', 'over small dawn', el('h2', '', '남은 벌레가 새끼를 낳았어요'), el('div', 'rows', ...row), el('button', 'main', last ? '결과 보기' : bugs.ground !== level.grounds[bugs.day - 1] ? '다음 날 (땅빛이 바뀌어요)' : '다음 날')); over.lastChild.onclick = () => { if (performance.now() - t0 < 450) return; closeOver(); for (const b of bugs.list) b.baby = 0; if (last) return finish(bugs.count(level.want) >= level.stars[0]); ground = bugs.ground; phase = 'ready'; note = ''; wake = T + .35; shape(); }; box.append(over); }
  const bugUrl = {}; const bugPic = c => bugUrl[c] ||= has(img.bug) ? dye('bug', c).toDataURL() : '';
  const grade = () => bugs ? level.stars.filter(n => bugs.count(level.want) >= n).length : 1 + (g.falls === 0) + !!level.dare.ok(g);

  const goals = l => l.kind === 'bug' ? l.stars.map(n => `흰 벌레 ${n}마리 이상`) : ['끝까지 살아남기', '한 번도 안 쓰러지기', l.dare.text];
  // 화면의 글자판: 바뀔 때만 다시 만든다
  function shape() {
    const list = bugs ? level.grounds.map((c, i) => ({ name: `${i + 1}일째`, ground: c, icon: '' })) : level.ph, now = bugs ? Math.min(bugs.day, list.length - 1) : phase === 'born' ? at + 1 : at;
    pills.replaceChildren(...list.map((p, i) => { const e = el('div', i === now ? 'on' : i < now ? 'past' : '', el('u')); if (p.icon) { const m = el('img'); m.src = img[p.icon].src; m.alt = ''; e.append(m); } const d = el('s'); d.style.background = BASE[p.ground]; e.append(d, el('span', '', p.name)); return e; }));
    goal.replaceChildren(...goals(level).map((t, i) => el('span', '', el('i', '', star.repeat(level.kind === 'bug' ? i + 1 : 1)), t))); hud.hidden = !!bugs; cold.hidden = w?.bad !== 'cold'; }
  const todo = () => bugs ? phase === 'ready' ? `${SKINNAME[level.want]} 벌레가 많아지게, 벌레를 눌러 잡으세요` : `오늘 잡을 벌레 ${Math.max(0, bugs.left)}마리 · 흰 벌레 ${bugs.count(level.want)}마리 · ${Math.max(0, Math.ceil(bugs.time))}초` : phase === 'ready' ? '조이스틱을 밀면 시작해요' : '';
  function sync() {
    const hideAll = !!(map || end || tale || over); tip.hidden = hideAll || !!tips || phase === 'night'; const t = note && T - noteT < 2.6 ? note : bugs || phase === 'ready' ? todo() : ''; if (tip.textContent !== t) tip.textContent = t; if (!t) tip.hidden = true;
    pills.hidden = !!(map || end || tips || card) ; goal.hidden = hideAll || phase !== 'ready' || (bugs ? bugs.day : at) > 0 || !!card; hud.hidden = !!bugs || !!(map || end || tale || over); ask.hidden = lamp.hidden = !!(map || end);
    swap.hidden = !w || phase !== 'ready' || hideAll || !!card || !!tips;  swap.classList.toggle('r', !!right); hud.classList.toggle('faint', !!w && phase === 'play' && w.y * k > vh - (small ? 75 : 125) && (right ? w.x * k : vw - w.x * k) < (small ? 300 : 380)); hud.classList.toggle('r', !right);
    const on = pills.querySelector('.on u'); if (on) { const v = bugs ? 1 - bugs.time / level.time : w && phase !== 'born' ? w.t / w.long : 0, s = `${Math.round(clamp(v, 0, 1) * 200) / 2}%`; if (on.style.width !== s) on.style.width = s; }
    if (w && !bugs) { const s = Math.max(0, Math.round(w.en)) + '%'; if (bar.style.width !== s) bar.style.width = s; hud.classList.toggle('low', w.en < 25 && phase === 'play'); const a = '♥'.repeat(Math.ceil(Math.max(0, w.hp))) + '♡'.repeat(HP - Math.ceil(Math.max(0, w.hp))); if (hp.textContent !== a) hp.textContent = a; const end1 = at === level.ph.length - 1, n = litter(w.eat), b = end1 ? '' : n === 3 ? '새끼 3마리' : `새끼 ${n}마리 (밥 ${Math.ceil((n === 1 ? NEED / 2 : NEED) - w.eat)}번 더 먹으면 ${n + 1}마리)`; if (kids.textContent !== b) kids.textContent = b; kids.parentNode.hidden = end1; }
  }

  /* 멈춤: 탭을 내리거나 창을 열면 곧바로 멈추고, 셋을 센 뒤 이어진다. 멈춘 동안 판은 가려진다 */
  function halt(why) { if (phase !== 'play' || still || tale || map) return; still = why; drop(); if (why === 'away' || why === 'back') { const t0 = performance.now(), out = el('button', '', '나가기'), on = el('button', 'main', '이어서 하기'); over = el('div', 'over small', el('h2', '', why === 'back' ? '나갈까요?' : '잠깐 멈췄어요'), ...(why === 'back' ? [el('p', '', '나가면 이 단계는 처음부터 다시 해요')] : []), el('div', 'btns', ...(why === 'back' ? [out, on] : [on]))); on.onclick = () => { if (performance.now() - t0 < 300) return; closeOver(); resume(); }; out.onclick = () => { closeOver(); quit(); }; box.append(over); } }
  const resume = () => { if (still) { still = 'count'; count = 3; } };
  function quit() { if (moved && phase !== 'over') { record('fail', 0, '도중에 나감'); } moved = false; openMap(); }
  back.onclick = () => { if (tale || card) { stopTale(); closeHelp(); } closeTips(); if (phase === 'play' && !end) { if (over) return; if (still) still = ''; return halt('back'); } if (moved && !end && (phase === 'ready' || phase === 'born')) { if (over?.dataset.q) return; const keepIt = over, t = el('div', 'over small', el('h2', '', '나갈까요?'), el('p', '', '나가면 이 단계는 처음부터 다시 해요')), no = el('button', 'main', '이어서 하기'), yes = el('button', '', '나가기'); t.dataset.q = 1; t.append(el('div', 'btns', yes, no)); if (keepIt) keepIt.hidden = true; over = t; no.onclick = () => { t.remove(); over = keepIt; if (over) over.hidden = false; wake = T + .35; }; yes.onclick = () => { t.remove(); keepIt?.remove(); over = null; quit(); }; box.append(t); return; } if (phase === 'down' || phase === 'night' || phase === 'over' && !end) return; if (over) return; openMap(); };

  // 힌트: 시작하기 전에도 볼 수 있다. 번호를 고르고 한 번 더 눌러야 열린다
  const closeTips = () => { if (!tips) return; tips.remove(); tips = null; if (still === 'tips') resume(); wake = Math.max(wake, T + .2); }, hintsOf = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  function showTips(n = Math.max(seen, 1)) {
    tips?.remove(); const t0 = performance.now(), tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === n ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; }), go = n > seen && el('button', 'see', `힌트 ${n} 보기 (-${CUT[n] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - t0 < 450) return; seen = n; ctx.store.set('hint-' + level.id, seen); showTips(n); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, go ? el('div', '', el('p', '', '별은 안 깎여요'), go) : el('p', '', level.hints[n - 1])); box.append(tips); const a = box.getBoundingClientRect(); tips.style.left = back.getBoundingClientRect().right - a.left + 10 + 'px'; tips.style.right = a.right - lamp.getBoundingClientRect().left + 8 + 'px'; }
  lamp.onclick = () => { if (tips) return closeTips(); if (map || end || card || tale || phase === 'down' || phase === 'night' || phase === 'over' || still || over && phase !== 'born' || over?.dataset.q) return; if (phase === 'play') halt('tips'); showTips(); };
  const price = (pt, n) => Math.max(5, Math.max(pt / 2, pt - 2 * n) - CUT[seen]);

  // r: win 통과, fail 쓰러짐·도중에 나감
  function record(r, stars, why) {
    const won = r === 'win', key = 'time-' + level.id; ctx.store.set('live-' + level.id, 0); moved = false; ctx.store.set(key, ctx.store.get(key, 0) + Math.round(clock)); if (won) got = price(POINTS[stars], info(level).c || 0); if (ctx.replay) { clock = 0; return; }
    const path = bugs ? `흰 벌레 ${bugs.count(level.want)}마리 남김` : line.slice(1).map(x => say1(x.tr)).join(', 다음 ') || '첫 철', did = ctx.store.get('did', {}); for (const [i, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[i] || v[0] > did[i][0]) did[i] = v;
    if (won && (!did[level.id] || stars > did[level.id][0])) did[level.id] = [stars, `${level.way} (별 ${stars}개${seen ? `, 힌트 ${seen}개 봄` : ''})`, bugs ? path : `이어 온 모습: ${path}`]; ctx.store.set('did', did);
    const row = l => { const mine = l === level, ok = info(l).ok || mine && won, d = did[l.id]; return [l.no + '단계', ok ? '해결' : '미해결', (info(l).c || 0) + (mine ? 1 : 0) + '번', l.problem, l.about, ok ? d?.[1] || l.way : '', '', '', '', d?.[2] || (mine ? path : ''), ''].join(' | '); };
    ctx.record({ s: level.id, r, st: won ? stars : 0, sc: won ? got : 0, d: Math.round(clock), l: leaves, sh: (why || (won ? `별 ${stars}개` : bugs ? '흰 벌레가 모자람' : `${level.ph[at].name}에 쓰러짐`)) + ` (${path})` + (seen ? `, 힌트 ${seen}개 봄` : '') }, { h: Object.fromEntries(LEVELS.map(l => [l.id, hintsOf(l.id)]).filter(x => x[1])), w: did }, LEVELS.filter(l => l === level || info(l).c).map(row)); leaves = 0; clock = 0;
  }
  function finish(won, why) {
    phase = 'over'; const st = won ? grade() : 0; record(won ? 'win' : 'fail', st); closeTips(); const next = LEVELS[LEVELS.indexOf(level) + 1], row = el('div', 'stars'), out = el('button', '', '단계 고르기'), again = el('button', won && next ? '' : 'main', won ? st < 3 ? '별 더 모으기' : '다시' : '다시 하기'), ahead = won && next && el('button', 'main', '다음');
    if (won) { for (let i = 0; i < st; i++) row.append(el('i', '', star)); row.append(star.repeat(3 - st)); } out.onclick = openMap; again.onclick = deal; if (ahead) ahead.onclick = () => enter(next);
    // 가족 사진: 이어 온 세대를 차례로 세운다. 못 이긴 판에서는 쓰러진 철을 짚어 준다
    const photo = el('div', 'photo', ...(bugs ? SKIN.map(c => { const e = el('figure', c === level.want ? 'on' : ''), m = el('img'); m.src = bugPic(c); e.append(m, el('figcaption', '', `${bugs.count(c)}마리`)); return e; }) : line.map(x => el('figure', x.down ? 'down' : '', portrait(x.tr, x.down ? 'dizzy' : 'joy', !x.down, 300), el('figcaption', '', level.ph[x.at].name), ...(x.down ? [el('em', '', '쓰러짐')] : [])))));
    const miss = won && !bugs && st < 3 ? (g.falls ? '안 쓰러지고 살아남으면 별을 더 받아요' : `${level.dare.text}에 도전해 보세요`) : '', more = bugs ? won && st === 3 ? '흰 벌레가 살아남아서 흰 새끼가 많아졌어요' : `흰 벌레가 ${bugs.count(level.want)}마리예요. ${level.stars[Math.min(st, 2)]}마리면 별 ${st + 1}개예요` : won ? miss || `${line.length}세대를 이어 살아남았어요` : reason(why);
    end = el('div', won ? 'end' : 'end lose', el('h2', '', won ? st === 3 ? '완벽해요!' : '살아남았어요!' : bugs ? '흰 벌레가 모자라요' : `${level.ph[at].name}을 못 넘겼어요`), ...(won ? [row, el('p', '', `${got}점${seen ? ` (힌트 ${seen}개 봄)` : ''}`)] : []), photo, el('small', '', more), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end); if (won) yay();
  }
  function enter(l = level) { stopTale(); level = l; map?.remove(); map = null; seen = hintsOf(l.id); closeTips(); back.replaceChildren(`${l.no}단계`); deal(); fit(); if (started()) { clock = 0; line = [{ tr: [], at: 0 }]; record('fail', 0, '도중에 나감'); } wake = T + .4; if (!ctx.store.get('intro-' + l.id, 0)) startTale(); } // 새로고침으로 빠져나간 판도 한 번 한 것으로 남는다

  /* 시작 장면 */
  function startTale() { closeHelp(); closeTips(); drop(); box.classList.add('telling');
    tale = storyCard(box, { scenes: STORY[level.id], onStep(i) { const c = STORY[level.id][i]; phase = 'intro'; hand.hide(); fx = []; words = []; demo = { ...c, t: 0, r: rng(7) }; box.classList.toggle('pointpills', !!c.pills); if (c.run) { ground = c.run.ph.ground; demo.w = new Season(c.run.ph, c.run.tr, 40 + i, { w: size.w, h: size.h - room() }); } }, onEnd() { stopTale(); ctx.store.set('intro-' + level.id, 1); } }); fit(); }
  function stopTale() { if (!tale) return; tale.close(); tale = null; demo = null; hand.hide(); fx = []; words = []; ground = bugs ? bugs.ground : level.ph[at].ground; phase = 'ready'; face = ''; wake = T + .4; box.classList.remove('telling', 'pointpills'); }
  function demoStep(dt) { demo.t += dt; const d = demo.w; if (!d) return; if ((demo.n = (demo.n || 0) - dt) <= 0) { demo.n = .2; demo.dir = demo.run.still ? null : pilot(d, { noise: .3, r: demo.r }); } d.step(dt, demo.dir, .8); d.en = Math.max(d.en, 40); d.hp = HP; events(d); if (demo.t > 9 || d.over) { demo.w = new Season(demo.run.ph, demo.run.tr, 40, { w: size.w, h: size.h - room() }); demo.t = 0; } if (demo.run.hand && demo.dir !== null) { const p = pad(), m = p.r * .6, x = p.x, y = p.y; demo.hx = (demo.hx ?? 0) + (Math.cos(demo.dir) * m - (demo.hx ?? 0)) * .2; demo.hy = (demo.hy ?? 0) + (Math.sin(demo.dir) * m - (demo.hy ?? 0)) * .2; hand.at(x + demo.hx, y + demo.hy, true); } }
  let closeHelp = () => { if (!card) return; card.remove(); card = null; if (still === 'help') resume(); };
  const heroUrl = {}; const hero = tr => heroUrl[tr] ||= portrait(tr, 'calm', false, 400).toDataURL();
  function showHelp() { if (phase === 'play') halt('help'); closeTips(); const h = help(img, level.id, hero, Object.fromEntries(SKIN.map(c => [c, { src: bugPic(c), naturalWidth: img.bug.naturalWidth, naturalHeight: img.bug.naturalHeight }]))), a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); card = helpCard(box, { ...h, onClose: () => { card = null; wake = T + .4; if (still === 'help') resume(); } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기';
    a.innerHTML = `<p><b>목표</b>${level.aim}</p><div>${goals(level).map((t, i) => `<span><i>${star.repeat(level.kind === 'bug' ? i + 1 : 1)}</i>${t}</span>`).join('')}</div>`; card.firstChild.prepend(a); if (!moved) { card.querySelector('.help-foot').prepend(again); again.onclick = e => { e.stopPropagation(); startTale(); }; } }
  ask.onclick = () => { if (!map && !end && !tale && !over && !card && !still && (phase === 'ready' || phase === 'play')) showHelp(); else if (tips && phase === 'ready') showHelp(); };

  /* 그리기 */
  const word = (t, x, y, s, c = '#fff', edge = '#2b2350') => { q.font = `${s}px 'Gowun Dodum', system-ui, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = s * .22; q.lineJoin = 'round'; q.strokeStyle = edge; q.strokeText(t, x, y); q.fillStyle = c; q.fillText(t, x, y); };
  const shadow = (x, y, r) => { q.fillStyle = '#1e28321f'; q.beginPath(); q.ellipse(x * k, y * k, r * k, r * .32 * k, 0, 0, 7); q.fill(); };
  // c 를 발끝 가운데 (x, y) 에 찍는다. fx -1 이면 좌우로 뒤집힌다
  const stamp = (c, x, y, fx = 1, sx = 1, sy = 1, rot = 0, a = 1, mid = false) => { const ww = c.lw * k, hh = c.lh * k; if (a < 1) q.globalAlpha = a; if (fx === 1 && sx === 1 && sy === 1 && !rot) q.drawImage(c, x * k - ww / 2, y * k - (mid ? hh / 2 : hh), ww, hh); else { q.save(); q.translate(x * k, y * k); if (rot) q.rotate(rot); q.scale(fx * sx, sy); q.drawImage(c, -ww / 2, mid ? -hh / 2 : -hh, ww, hh); q.restore(); } if (a < 1) q.globalAlpha = 1; };
  const heroPic = (tr, f, up) => { const s = heroSize(tr); return keep(`me|${tr}|${f}|${up ? 1 : 0}`, 420 * s, 640 * s, p => { p.scale(s, s); body(p, tr, f, up, false); }); };
  function drawHero(w) {
    const s = heroSize(w.tr), v = Math.hypot(w.vx, w.vy), go = v > 25, bob = go ? Math.abs(Math.sin(walkT * 9)) : 0, near = w.foes.some(e => e.k === 'b' && e.st === 'run' && Math.hypot(e.x - w.x, e.y - w.y) < 220), down = phase === 'down', joy = phase === 'born' || phase === 'over' && w.over === 'live';
    if (Math.abs(w.vx) > 20) fx1 = w.vx > 0 ? -1 : 1; const f = down ? 'dizzy' : joy ? 'joy' : T < faceT ? face : w.hid && !go ? 'hide' : near ? 'scare' : w.en < 25 ? 'hungry' : 'calm', up = joy || f === 'eat', y = w.y + w.rad + 8, { by } = spots(w.tr), a = w.hid && !down && !joy ? go ? .8 : .55 : w.inv > 0 && !down && Math.sin(T * 40) > .3 ? .45 : 1, c = heroPic(w.tr, f, up), col = w.tr.find(t => SKIN.includes(t));
    shadow(w.x, y - 3, 46 * s / SC); if (w.hid && phase !== 'over') { q.strokeStyle = '#ffffffc0'; q.lineWidth = Math.max(1.5, 4 * k); q.setLineDash([9 * k, 8 * k]); q.beginPath(); q.ellipse(w.x * k, (y - 3) * k, 62 * k, 22 * k, 0, 0, 7); q.stroke(); q.setLineDash([]); }
    const sy = down ? 1 - .1 * ease(downT * 3) : 1 - .05 * bob, lift = bob * 7, rot = down ? Math.sin(downT * 9) * .09 : go ? Math.sin(walkT * 9) * .05 : 0; q.globalAlpha = a;
    // 꼬리: 쳐낼 때는 크게 휘두른다
    const u = whip ? (T - whip.t) / .3 : 2, ty = y - (620 - by - 100) * s - lift; if (u < 1) { const t = pic('tail-hit', 150 * s / SC * .62, col), r = whip.a - 1.1 + 1.9 * ease(u); q.save(); q.translate(w.x * k, ty * k); q.rotate(r); q.drawImage(t, 8 * k, -t.lh * .7 * k, t.lw * k, t.lh * k); q.restore(); q.strokeStyle = `rgba(255,255,255,${.85 * (1 - u)})`; q.lineWidth = 12 * k * (1 - u) + 1; q.lineCap = 'round'; q.beginPath(); q.arc(w.x * k, ty * k, 84 * k, whip.a - 1.1, whip.a - 1.1 + 2.2 * ease(u)); q.stroke(); } else { const t = pic('tail', 120 * s, col); q.save(); q.translate((w.x + 100 * s * fx1) * k, ty * k); q.scale(fx1, 1); q.rotate(Math.sin(T * 4) * .1); q.drawImage(t, -t.lw / 2 * k, -t.lh / 2 * k, t.lw * k, t.lh * k); q.restore(); }
    q.globalAlpha = 1; stamp(c, w.x, y + 20 * s - lift, fx1, 1 + .04 * bob, sy, rot, a); if (down) for (let i = 0; i < 3; i++) { const z = T * 5 + i * 2.1; word(star, (w.x + Math.cos(z) * 44) * k, (y - 400 * s + Math.sin(z) * 12) * k, 24 * k, '#ffd24a'); }
  }
  function drawWorld(w) {
    for (const f of w.food) { const u = w.t - f.t < .3 ? ease((w.t - f.t) / .3) : 1; shadow(f.x, f.y + 24, 20 * u); stamp(pic('f-red', 42), f.x, f.y + 28 - Math.abs(Math.sin(T * 2 + f.id)) * 3, 1, u, u); }
    const all = w.foes.slice().sort((a, b) => a.y - b.y); let me = false; for (const e of all) { if (!me && e.y > w.y) { me = true; drawHero(w); } drawFoe(e, w); } if (!me) drawHero(w);
    for (const e of all) if (e.k === 'b' && (e.st === 'crouch' || e.st === 'look')) word(e.st === 'look' ? '?' : '!', e.x * k, (e.y - 92 - (e.st === 'crouch' ? 12 * ease(e.t * 6) : 0)) * k, (e.st === 'look' ? 34 : 50) * k, e.st === 'look' ? '#fff' : '#ffd24a', e.st === 'look' ? '#2b2350' : '#a3261a');
  }
  function drawFoe(e, w) { const t = T * 7 + e.id; if (e.k === 's') { const c = pic(e.st === 'flee' ? 's-flee' : Math.sin(t) > 0 ? 's1' : 's2', 58); shadow(e.x, e.y + 21, 24); stamp(c, e.x, e.y + 24 - Math.abs(Math.sin(t)) * 4, e.fx); } else { const n = { walk: 'b-walk', run: 'b-run', rest: 'b-rest', look: 'b-look', crouch: 'b-run' }[e.st], c = pic(n, n === 'b-run' ? 134 : n === 'b-walk' ? 126 : 104); shadow(e.x, e.y + 36, 50); stamp(c, e.x + (e.st === 'crouch' ? Math.sin(T * 50) * 3 : 0), e.y + 42 - (e.st === 'run' ? Math.abs(Math.sin(T * 16)) * 8 : e.st === 'walk' ? Math.abs(Math.sin(t * .8)) * 4 : 0), e.fx, 1, e.st === 'crouch' ? .86 : e.st === 'rest' ? 1 + Math.sin(T * 8) * .025 : 1); } }
  function drawBugs() { const nt = phase === 'night' ? nightT : 9; for (const b of bugs.list) { let x = b.x, y = b.y, s = 1; if (nt < 9 && b.baby) { const u = ease((nt - 1) / .9); if (nt < 1) continue; x = (b.px ?? x) + (x - (b.px ?? x)) * u; y = (b.py ?? y) + (y - (b.py ?? y)) * u; s = .4 + .6 * u; } const c = pic(b.baby ? 'bug-baby' : 'bug', b.baby ? 44 : 60, b.c), hide = b.c === ground; stamp(c, x, y, 1, s, s, b.a + Math.PI / 2 + (b.move ? Math.sin(T * 22) * .12 : 0), hide ? b.move ? .62 : .28 : 1, true); }
    if (bugs.swoop && phase === 'play') { const u = clamp(1 - bugs.hawk, 0, 1), b = bugs.swoop; q.fillStyle = `rgba(20,25,35,${.12 + .2 * u})`; q.beginPath(); q.ellipse(b.x * k, b.y * k, (110 - 50 * u) * k, (54 - 20 * u) * k, 0, 0, 7); q.fill(); if (u > .3) stamp(pic('hawk', 190), b.x + (1 - u) * 300, b.y - (1 - u) * 620 - 40, 1, 1, 1, 0, 1, true); } }
  function draw() {
    q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = BASE[ground]; const b = img['bg-' + ground]; if (has(b)) { const c = keep('bg|' + ground, size.w, size.h, p => { const s = Math.max(size.w / 1600, size.h / 900); p.drawImage(b, (size.w - 1600 * s) / 2, (size.h - 900 * s) / 2, 1600 * s, 900 * s); }); q.drawImage(c, 0, 0, cv.width, cv.height); } else q.fillRect(0, 0, cv.width, cv.height);
    q.setTransform(ratio, 0, 0, ratio, 0, 0); if (shake > 0) q.translate(Math.sin(T * 90) * 6 * shake * k, Math.cos(T * 77) * 6 * shake * k);
    if (demo?.w) q.translate(0, room() * k); const d = demo ? demo.w : w; if (d && !(over && phase === 'born')) drawWorld(d); if (bugs && !(demo && !demo.hawk && !bugs)) drawBugs();
    if (demo?.w) word('예시', vw / 2, (small ? vh - 18 : vh - 34) - room() * k, small ? 16 : 24);
    if (demo?.hawk && bugs) { const z = bugs.list.find(x => x.c === 'white' && x.y > size.h * .55), u = (demo.t * .5) % 1.3; if (z) stamp(pic('hawk', 200), z.x + Math.max(0, 1 - u) * 320, z.y - Math.max(0, 1 - u) * 460 - 20, 1, 1, 1, 0, 1, true); }
    if (demo?.nest && !demo.w) { const cx = size.w / 2, cy = size.h * (small ? .8 : .72), L = [['legs'], ['thorn'], ['fur']]; stamp(pic('nest', 220), cx, cy - (small ? 90 : 120)); L.forEach((t, i) => { const u = ease((demo.t - .4 - i * .5) / .5); if (u > 0) { shadow(cx + (i - 1) * 230, cy + 60, 44 * u); stamp(heroPic(t, 'joy', true), cx + (i - 1) * 230 * u, cy + 68 - Math.abs(Math.sin(demo.t * 4 + i)) * 12, 1, u, u); } }); }
    if (w && w.bad === 'cold' && !demo || ground === 'white' && level.ph?.[at]?.cold && !demo) { q.fillStyle = '#ffffffd0'; for (let i = 0; i < 26; i++) { const x = (i * 211 + T * 40 + Math.sin(T + i) * 30) % size.w, y = (i * 137 + T * (70 + i % 5 * 18)) % size.h; q.beginPath(); q.arc(x * k, y * k, (3 + i % 3 * 1.6) * k, 0, 7); q.fill(); } }
    for (const f of fx) { const u = f.t / f.l; if (f.n === 'roll') stamp(pic('s-roll', 54), f.x - f.ux * 300 * ease(u), f.y - f.uy * 300 * ease(u) - Math.sin(u * 3.14) * 60, 1, 1, 1, u * 11, 1 - u * u, true); else if (f.n === 'eat') { q.strokeStyle = `rgba(224,52,60,${1 - u})`; q.lineWidth = 4 * k; q.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = i * 1.047, r = 20 + 30 * ease(u); q.beginPath(); q.moveTo((f.x + Math.cos(a) * r) * k, (f.y + Math.sin(a) * r) * k); q.lineTo((f.x + Math.cos(a) * (r + 11)) * k, (f.y + Math.sin(a) * (r + 11)) * k); q.stroke(); } } else if (f.n === 'gulp') stamp(pic('s-flee', 58), f.x, f.y - 30 * u, 1, 1 - u, 1 - u, u * 5, 1, true); else if (f.n === 'bug') stamp(pic('bug', 60, f.c), f.x, f.y - 50 * ease(u), 1, 1 - u * .6, 1 - u * .6, u * 6, 1 - u, true); else if (f.n === 'hawk') stamp(pic('hawk-dive', 92), f.x - 340 * ease(u), f.y - 620 * u * u, 1, 1, 1, -.3, 1, true); else if (f.n === 'miss') { q.strokeStyle = `rgba(43,35,80,${.6 * (1 - u)})`; q.lineWidth = 3; q.beginPath(); q.arc(f.x * k, f.y * k, (14 + 22 * u) * k, 0, 7); q.stroke(); } }
    for (const o of words) { q.globalAlpha = Math.min(1, (1 - o.t) * 3); word(o.s, clamp(o.x * k, 40, vw - 40), (o.y - 40 * ease(o.t)) * k, Math.max(15, 30 * k), o.c || '#fff'); q.globalAlpha = 1; }
    q.setTransform(ratio, 0, 0, ratio, 0, 0); if (red > 0) { q.strokeStyle = `rgba(214,46,40,${red * .7})`; q.lineWidth = 46 * k + 8; q.strokeRect(0, 0, vw, vh); }
    if (phase === 'night') { q.fillStyle = `rgba(16,24,58,${.55 * Math.min(1, nightT * 2)})`; q.fillRect(0, 0, vw, vh); drawBugs(); }
    if (phase === 'ready' && w && !stick && !map && !tale) { const u = (T * .8) % 1; q.strokeStyle = `rgba(242,154,74,${1 - u})`; q.lineWidth = 5; q.beginPath(); q.ellipse(w.x * k, (w.y + w.rad + 5) * k, (50 + 40 * u) * k, (18 + 15 * u) * k, 0, 0, 7); q.stroke(); }
    const show = demo ? demo.run?.hand : w && !map && !over && !end && (phase === 'ready' || phase === 'play'); if (show && !still) { const p = pad(), me = demo ? null : w, near = me && Math.hypot(me.x * k - p.x, me.y * k - p.y) < p.r + 75, glow = !demo && !stick && (phase === 'ready' || T - call < 1), v = demo ? [demo.hx || 0, demo.hy || 0] : stick ? [stick.x - p.x, stick.y - p.y] : [0, 0], d = Math.hypot(...v), c = d > p.r * .62 ? p.r * .62 / d : 1, x = p.x + v[0] * c, y = p.y + v[1] * c; q.globalAlpha = near ? .4 : .9;
      q.beginPath(); q.arc(p.x, p.y, p.r, 0, 7); q.fillStyle = '#ffffff66'; q.fill(); q.strokeStyle = glow ? '#f29a4a' : '#2b2350a0'; q.lineWidth = glow ? 4 + 2 * Math.sin(T * 6) : 3; q.stroke(); q.fillStyle = '#2b235080'; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, u = p.r * .84, z = p.r * .1, C = Math.cos(a), S = Math.sin(a); q.beginPath(); q.moveTo(p.x + C * (u + z), p.y + S * (u + z)); q.lineTo(p.x + C * (u - z * .5) - S * z * 1.3, p.y + S * (u - z * .5) + C * z * 1.3); q.lineTo(p.x + C * (u - z * .5) + S * z * 1.3, p.y + S * (u - z * .5) - C * z * 1.3); q.fill(); }
      q.beginPath(); q.arc(x, y, p.r * .42, 0, 7); q.fillStyle = '#fffdf4'; q.fill(); q.strokeStyle = '#2b2350'; q.lineWidth = 3; q.stroke(); q.globalAlpha = 1; }
    if (still && !map) { q.fillStyle = '#26304aee'; q.fillRect(0, 0, vw, vh); if (still === 'count') word(String(Math.ceil(count)), vw / 2, vh / 2, small ? 80 : 140); }
  }
  function events(w) { for (const [n, x, y, ux, uy] of w.ev) { if (n === 'eat') { fx.push({ n, x, y, t: 0, l: .35 }); face = 'eat'; faceT = T + .3; if (!demo && T - lastEat < 1.2) w.combo = (w.combo || 0) + 1; else w.combo = 0; lastEat = T; tone(520 + w.combo * 70, 0, .1); } else if (n === 'whip') { fx.push({ n: 'roll', x, y, ux, uy, t: 0, l: .6 }); whip = { t: T, a: Math.atan2(-uy, -ux) }; tone(260, 0, .12, 'sawtooth', .08, 520); } else if (n === 'gulp') { fx.push({ n, x, y, t: 0, l: .25 }); face = 'eat'; faceT = T + .3; tone(330, 0, .12, 'sine', .2, 180); } else if (n === 'spot') tone(880, 0, .12, 'square', .06); else if (n === 'hurt') { red = 1; shake = 1; face = 'scare'; faceT = T + .5; tone(150, 0, .25, 'sawtooth', .15, 70); } } w.ev.length = 0; }

  function openMap() {
    drop(); closeHelp(); closeTips(); stopTale(); closeOver(); still = ''; end?.remove(); end = null; phase = 'ready'; map?.remove(); w = bugs = null; moved = false;
    const next = LEVELS.find(l => !info(l).ok), sum = LEVELS.reduce((a, l) => a + info(l).b, 0), total = LEVELS.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = LEVELS.map((l, i) => { const lock = !ctx.teacher && i > 0 && !info(LEVELS[i - 1]).ok, x = info(l), c = el('button', `k${i % 5} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(l.no)), el('em', '', l.name)); if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', star.repeat(x.b)), star.repeat(3 - x.b))); c.append(wins(l) ? el('strong', '', `${x.sc}점`) : el('small', '', x.c ? '도전 중' : l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); } c.disabled = lock; c.setAttribute('aria-label', `${l.no}단계 ${l.name}${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '세대 진화 생존'), el('span', '', `★ ${sum} / ${LEVELS.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map); sync();
  }
  let slow = 0, frames = 0;
  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; T += dt; if (map) return;
    if (gap && gap < .5) { slow += gap; if (++frames === 90) { if (slow / 90 > .024 && sharp > 1) { sharp = sharp > 1.25 ? 1.25 : 1; fit(); } slow = frames = 0; } } // 느린 태블릿에서는 그리는 점을 줄인다
    red = Math.max(0, red - dt * 2.5); shake = Math.max(0, shake - dt * 4); walkT += dt; if (fx.length) { for (const f of fx) f.t += dt; fx = fx.filter(f => f.t < f.l); } if (words.length) { for (const o of words) o.t += dt; words = words.filter(o => o.t < 1); }
    if (demo) demoStep(dt); else if (still === 'count') { count -= dt; if (count <= 0) still = ''; } else if (!still && !card && !tips && !over && !tale) {
      if (phase === 'ready' && w && T >= wake && steer()[0] !== null) begin();
      if (phase === 'play') { clock += dt; if (w) { const [a, p] = steer(); w.step(dt, a, p); events(w); if (w.over) closed(); } else { bugs.step(dt); for (const [, x, y] of bugs.ev) { fx.push({ n: 'hawk', x, y, t: 0, l: .6 }); tone(900, 0, .2, 'sawtooth', .07, 500); } bugs.ev.length = 0; if (bugs.done) dusk(); } }
      else if (phase === 'down') { downT += dt; if (downT > 1.7) fallen(); } else if (phase === 'night') { nightT += dt; if (nightT > 2.5) dawn(); } }
    draw(); sync(); }
  const hidden = () => { last = 0; if (document.hidden) { leaves++; drop(); if (still === 'count') still = ''; halt('away'); } };
  document.addEventListener('visibilitychange', hidden);
  fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ pad: pad(), phase, still, at, tr, map: !!map, over: over?.innerText, end: end?.innerText, tale: !!tale, tip: tip.textContent, seen, got, g, sharp, k, line, level }), world: () => w, hive: () => bugs, pilot, finishNow: () => { w.t = w.long - .01; } } : {}) };
}
