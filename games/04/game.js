import { LEVELS, TITLES } from './levels.js';
import * as G from './rules.js';
import { helpCard } from '../../shared/help.js';
import { scenes } from './help.js';
import { STORY, goalText } from './story.js';

const { OK, SICK, SAFE, WAIT, WELL } = G, here = p => new URL(p, import.meta.url).href;
const NAMES = ['idle', 'scared', 'vax', 'laugh', 'sick', 'sneeze', 'rest', 'nurse', 'student', 'student-sick', 'student-scared', 'student-laugh', 'desk', 'yard', 'syringe', 'germ', 'fence-h', 'bg-meadow', 'bg-class', 'bg-plaza', 'bg-river', 'baby', 'doctor', 'guest', 'mosq', 'spring', 'dirty', 'sieve', 'puddle', 'filled', 'gate', 'bus', 'stop', 'wheel'];
const POINTS = [0, 16, 26, 40], U = 68, OX = 96, OY = 130; // 광장 한 칸의 크기와 왼쪽 위 자리
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const pic = n => { const i = el('img'); i.src = here(`img/${n}.webp`); i.alt = ''; i.draggable = false; return i; };
// 꾸밈 파일을 못 받으면 두 번 더 받아 보고, 그래도 안 되면 들어가지 않는다(앱이 '연결 실패 · 다시 누르기'를 보여 준다)
const css = (path, k, t = 0) => new Promise((ok, no) => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path) + (t ? '?' + t : ''); l.dataset[k] = 1; l.onload = ok; l.onerror = () => { l.remove(); t < 2 ? setTimeout(() => css(path, k, t + 1).then(ok, no), 600 * (t + 1)) : no(new Error(path)); }; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => 1 - (1 - t) ** 3, pop = t => t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // 살짝 커졌다 제자리로

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g4');
  const img = {}; // 와이파이가 끊겨 그림을 못 받으면 두 번 더 받아 보고, 그래도 안 되면 빈 그림으로 두어 게임이 멈추지 않게 한다
  const load = (n, t = 0) => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { if (t < 2) return setTimeout(() => ok(load(n, t + 1)), 600 * (t + 1)); const c = el('canvas'); c.width = 600; c.height = 400; ok(c); }; i.src = here(`img/${n}.webp`) + (t ? '?' + t : ''); });
  await Promise.all(NAMES.map(async n => { img[n] = await load(n); }));
  const ALL = LEVELS, flip = !ctx.teacher && +String(ctx.seed || '').slice(-1) % 2 ? -1 : 1; // 학번 홀짝으로 좌우가 뒤집혀 보인다(계산은 같음)
  const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 };
  let level = ALL.find(l => !info(l).ok) || ALL[0], map = null, end = null, card = null, dead = false, raf, clock = 0, leaves = 0, T = 0;
  const box = el('div', 'g1 g4'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  // 얼굴 줄: 지켜야 할 몬스터가 한 줄로 서 있고, 아프면 얼굴이 초록으로 바뀐다. 별은 그 자리까지 지키면 켜진다
  const star = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
  function faceRow() {
    const box = el('div', 'faces'), num = el('b'), row = el('div'); box.append(num, row); let was = '';
    return { box, draw(n, h, wait, marks, lit) { // h 지킨 수, wait 아직 안 온 손님
      const key = [n, h, wait, lit, marks].join(); if (key === was) return; was = key; box.style.setProperty('--m', n);
      if (row.children.length !== n || row.dataset.m !== String(marks)) { row.dataset.m = marks; row.replaceChildren(...Array.from({ length: n }, (_, i) => { const f = el('span', '', el('i')), k = marks.indexOf(i + 1); if (k >= 0) { const m = el('u'); m.innerHTML = (k ? '' : '<em>성공</em>') + star; f.append(m); } return f; })); }
      [...row.children].forEach((f, i) => { const laugh = level.mode === 'laugh', kind = level.kind === 'find' ? i < h ? 'ok' : 'off' : i < h ? laugh ? 'joy' : 'ok' : i < h + wait ? 'wait' : laugh ? 'ok' : 'ill'; if (f.dataset.k !== kind) { f.className = f.dataset.k ? 'pop' : ''; f.dataset.k = kind; } f.querySelector('u')?.classList.toggle('on', lit && h > i); });
      num.textContent = level.kind === 'find' ? '남은 기회' : h; num.classList.toggle('low', lit && h < marks[0]);
    } };
  }
  const marks = () => level.kind === 'find' ? [] : [level.pass, level.two ?? level.best - 1, level.best], faces = faceRow();
  const showFaces = () => faces.draw(level.kind === 'find' ? 3 : people(), healthy(), level.guests ? level.guests.slice(pz.g).filter(g => !g[4]).length : 0, marks(), !(level.kind === 'plan' && phase === 'play'));
  const tip = el('span'), hint = el('div', 'hint', el('div', '', faces.box, tip)), say = t => { note = t; noteT = T; showTip(); };
  // 위쪽 한 줄에는 언제나 '지금 할 일'이 보인다. 잘못 눌렀을 때의 말은 잠깐 나왔다가 다시 할 일로 돌아간다
  let note = '', noteT = 0, story = null;
  const showTip = () => { const t = story || map || end ? '' : note && T - noteT < 2.6 ? note : todo(); if (tip.textContent !== t) { tip.textContent = t; tip.hidden = !t; } };
  const startWord = () => level.kind === 'plaza' ? '시작을 누르면 몬스터들이 걸어요' : level.kind === 'find' ? '이 집이 맞으면 누르세요' : '다 됐으면 시작을 누르세요';
  function todo() {
    const k = level.kind, l = level, left = (n, all) => ` (${n}/${all})`;
    if (k === 'plaza') return phase === 'play' ? '먼저 오른쪽 아래 시작 단추를 누르세요' : phase !== 'run' ? '' : !pz.left ? '울타리를 다 썼어요. 끝까지 지켜보세요' : pz.t < pz.ready ? '다음 울타리를 만드는 중이에요' : !pz.fence.length ? '아픈 몬스터가 한쪽에 모이면 손가락으로 길게 그으세요' : `울타리를 ${pz.left}번 더 그을 수 있어요`;
    if (phase !== 'play') return '';
    if (k === 'find') return pickd < 0 ? '첫 환자 같은 집을 누르세요' : '이 집이 맞으면 오른쪽 아래 단추를 누르세요';
    if (k === 'class') return tried.length < l.swaps ? '몬스터를 빈자리로 끌어다 놓으세요' + left(tried.length, l.swaps) : '다 옮겼어요. 오른쪽 아래 시작 단추를 누르세요';
    if (k === 'plan') return P.length < l.picks ? (l.mode === 'laugh' ? '웃길 몬스터를 누르세요' : l.mode === 'river' ? '거름망을 놓을 집을 누르세요' : '백신을 놓을 집을 누르세요') + left(P.length, l.picks) : '다 골랐어요. 오른쪽 아래 시작 단추를 누르세요';
    return l.nurse != null ? '점선이 있는 옆집을 눌러 간호사를 보내세요' : l.fence ? '길 위의 하얀 점을 눌러 울타리를 치세요' : l.pud ? '메울 웅덩이를 누르세요' : l.doc ? `백신을 놓을 집을 누르세요. 이번 차례에 ${s.n}개 남았어요` : '백신을 놓을 집을 누르세요';
  }
  // 목표: 설명 창 맨 위와 게임 화면 위에 늘 보인다
  const people = () => level.kind === 'class' ? [...level.seats].filter(c => c === 'o').length : level.mon ? [...level.mon, ...(level.guests || []).map(g => g.slice(1))].filter(m => !m[3]).length : level.mode === 'laugh' ? level.at.length : level.at.length - (level.sick?.length || 0) - (level.spring?.length || 0);
  const aimText = () => { const n = people(), p = level.pass; return level.kind === 'find' ? '세 번 안에 첫 환자 찾기' : level.mode === 'laugh' ? `${n}마리 가운데 ${p}마리 이상 웃기기` : level.mode === 'river' ? `${n}마리 가운데 ${p}마리 이상 깨끗한 물 마시게 하기` : level.baby ? `아기 ${level.baby.length}마리를 꼭 지키고, 모두 ${p}마리 이상 지키기` : `건강한 몬스터 ${n}마리 가운데 ${p}마리 이상 지키기`; };
  const starText = () => [level.pass, level.two ?? level.best - 1, level.best].map((v, i) => `<span><i>${'★'.repeat(i + 1)}</i>${level.kind === 'find' ? `${3 - i}번 만에` : v + '마리'}</span>`).join('');
  const help = scenes(img), ask = el('button', 'ico q', '?'); ask.setAttribute('aria-label', '설명 다시 보기');
  let calm = 0; // 창을 닫느라 이어서 두드린 것이 그 아래 집을 누르지 않게 잠깐 쉰다
  const closeHelp = () => { if (card) calm = performance.now() + 400; card?.remove(); card = null; };
  const showHelp = () => { closeHelp(); card = helpCard(box, { ...help[level.no](), onClose: () => { card = null; calm = performance.now() + 400; } }); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기'; const a = el('div', 'aim'), again = el('button', 'again', '처음 장면 다시 보기'); a.innerHTML = `<p><b>목표</b>${aimText()}</p><div>${starText()}</div>`; card.firstChild.prepend(a); card.querySelector('.help-foot').prepend(again); again.onclick = e => { e.stopPropagation(); startStory(); }; };
  ask.onclick = () => { if (!map && !end && !busy()) showHelp(); };

  // 아래: 남은 도구, 건강한 수와 목표, 되돌리기, 처음부터
  const stockN = el('b'), stockP = el('span'), stockL = el('em'), stock = el('div', 'stock', stockL, stockP, stockN), undo = el('button', 'undo'), redo = el('button', 'redo', '처음부터'), left = el('u'), time = el('div', 'clock', el('em', '', '남은 시간'), el('i', '', left)), goTip = el('span', 'call'), go = el('button', 'go', goTip, pic('go')), more = el('div', 'more'); // more: 바람 예보, 들어올 손님
  undo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9"/></svg><span>되돌리기</span>'; undo.setAttribute('aria-label', '되돌리기'); go.setAttribute('aria-label', '시작');
  const tray = el('div', 'tray', stock, more, time, undo, redo);
  box.append(cv, el('div', 'top', back, speaker, ask), hint, tray, go); root.append(box);

  // 1280×768 화면을 기기에 맞춰 키운다. 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let most = 1.5, slowest = [0, 0], ratio = 1, vw = 1, vh = 1, K = 1, DX = 0, DY = 0, back0 = null;
  const X = x => flip > 0 ? x : 1280 - x;
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, most); cv.width = vw * ratio; cv.height = vh * ratio; K = Math.min(vw / 1280, vh / 768); DX = (vw - 1280 * K) / 2; DY = (vh - 768 * K) / 2; cam.x = vw / 2; cam.y = vh / 2; paint(); };
  addEventListener('resize', fit);
  const at = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - DX) / K; return [flip > 0 ? x : 1280 - x, (e.clientY - r.top - DY) / K]; };

  // 카메라: 보여 줄 곳으로 천천히 다가간다
  const cam = { x: 0, y: 0, z: 1, to: null }, look = (p, z = 1) => { cam.to = p ? { p, z } : null; };
  /* 상태. phase: play(두는 중) show(번지는 중) run(광장에서 걷는 중) party(끝 장면) */
  let phase = 'play', s = null, hist = [], spent = 0, anim = null, party = null, press = null, pz = null, seats = [], held = null, tried = [], bits = [], acc = 0, last = 0, drop = [], bump = [], P = [], wrong = 0, pickd = -1, kin = [], route = null, ride = null, idleT = 0; // P: 미리 고른 집, wrong: 첫 환자를 틀린 수
  const busy = () => phase !== 'play';
  const healthy = () => level.kind === 'find' ? level.best - wrong : level.kind === 'plan' ? s.I.filter((v, i) => level.mode === 'laugh' ? v === SICK : v !== SICK && !level.spring?.includes(i)).length : level.kind === 'vac' ? G.healthy(s) : level.kind === 'class' ? G.well(seats) : pz.safe;
  const roadAt = (k, t, rev) => { const [a, b, c] = level.roads[k], A = level.at[a], B = level.at[b], u = rev ? 1 - t : t, m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + c * 2], v = 1 - u; return [v * v * A[0] + 2 * v * u * m[0] + u * u * B[0], v * v * A[1] + 2 * v * u * m[1] + u * u * B[1]]; };
  const spot = i => { const x = i % level.w, y = i / level.w | 0; return [640 + (x - (level.w - 1) / 2) * 196, 262 + y * 124]; };
  const keep = () => { if (level.kind === 'vac') ctx.store.set('run-' + level.id, { m: hist.map(h => h.m), u: spent }); else if (level.kind === 'class') ctx.store.set('run-' + level.id, { m: tried }); else if (level.kind === 'find') ctx.store.set('run-' + level.id, { w: wrong }); };
  const isTown = () => 'vac plan find'.includes(level.kind), mid = k => roadAt(k, .5);
  const board = () => { if (level.kind !== 'find') return; const b = level.boards[ctx.store.get('board', 0) % level.boards.length]; Object.assign(level, b, { links: null, sick: [] }); }; // 첫 환자 찾기는 틀릴 때마다 다음 마을

  function paint() { // 움직이지 않는 배경과 길은 한 번만 그려 둔다
    back0 = el('canvas'); back0.width = cv.width; back0.height = cv.height; const q = back0.getContext('2d'), im = img['bg-' + level.bg], k = Math.max(vw / im.width, vh / im.height); q.scale(ratio, ratio); q.drawImage(im, (vw - im.width * k) / 2, (vh - im.height * k) / 2, im.width * k, im.height * k);
    q.translate(DX, DY); q.scale(K, K); if (!isTown()) return; q.lineCap = 'round'; q.beginPath(); for (let i = 0; i < level.roads.length; i++) { const [a, b, c] = level.roads[i], A = level.at[a], B = level.at[b]; q.moveTo(X(A[0]), A[1]); q.quadraticCurveTo(X((A[0] + B[0]) / 2), (A[1] + B[1]) / 2 + c * 2, X(B[0]), B[1]); }
    for (const [c, w] of level.mode === 'river' ? [['#b59a6b', 42], ['#6fb9e6', 32], ['#a9daf5', 12]] : [['#bba06d', 40], ['#e0c28c', 34], ['#ead2a2', 17]]) { q.strokeStyle = c; q.lineWidth = w * level.size; q.stroke(); } const w = 172 * level.size, h = w * img.yard.height / img.yard.width; if (level.pud) { q.setLineDash([2, 12]); q.lineWidth = 6; q.strokeStyle = '#8a7a5c'; q.beginPath(); for (const [x, y, H] of level.pud) for (const i of H) { q.moveTo(X(x), y); q.lineTo(X(level.at[i][0]), level.at[i][1] - 10); } q.stroke(); q.setLineDash([]); }
    if (level.bus) { q.setLineDash([14, 12]); q.lineWidth = 5; q.strokeStyle = '#ffffffcc'; q.beginPath(); level.bus.forEach((i, n) => { const [x, y] = level.at[i]; n ? q.lineTo(X(x), y) : q.moveTo(X(x), y); }); q.closePath(); q.stroke(); q.setLineDash([]); }
    level.at.forEach(([x, y], i) => { if (level.mode !== 'river' || G.can(level, i)) q.drawImage(img.yard, X(x) - w / 2, y - h / 2, w, h); });
  }

  function reset() { // 단계를 처음 모습으로
    phase = 'play'; anim = party = press = held = null; hist = []; tried = []; spent = 0; bits = []; acc = 0; drop = []; bump = []; box.classList.remove('busy'); pz = null; s = null; P = []; wrong = 0; pickd = -1; ride = null; idleT = 0; board();
    if (level.kind === 'vac') s = G.begin(level); else if (isTown()) s = { I: level.at.map((_, i) => level.kind === 'find' || level.sick?.includes(i) ? SICK : OK), t: 0 }; else if (level.kind === 'class') seats = G.sit(level); else pz = new G.Plaza(level); kin = []; look(); bar();
  }
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path transform="rotate(${[0, 90, 180, 270][flip < 0 && !(d % 2) ? (d + 2) % 4 : d]} 12 12)" d="M4 12h15M13 6l6 6-6 6"/></svg>`;
  let moreKey = '';
  function bar() {
    const k = level.kind, l = level, tool = k === 'class' ? 'student' : k === 'plaza' || l.fence ? 'fence-h' : l.mode === 'laugh' ? 'laugh' : l.mode === 'river' ? 'sieve' : l.pud ? 'filled' : 'syringe';
    if (stock.dataset.t !== tool) { stock.dataset.t = tool; stockP.replaceChildren(pic(tool)); stockL.textContent = { student: '옮기기', 'fence-h': '울타리', laugh: '웃기기', sieve: '거름망', filled: '메우기', syringe: '백신' }[tool]; } stock.classList.toggle('fence', tool === 'fence-h' || tool === 'filled'); stock.hidden = l.nurse != null || k === 'find'; stockN.textContent = '×' + (k === 'vac' ? (busy() ? 0 : s.n) : k === 'plan' ? l.picks - P.length : k === 'class' ? l.swaps - tried.length : pz?.left);
    stock.style.setProperty('--w', k === 'plaza' && pz.left ? clamp((pz.ready - pz.t) / G.REST, 0, 1) * 100 + '%' : '0%'); showFaces(); time.hidden = k !== 'plaza';
    undo.hidden = k !== 'vac' && k !== 'class'; redo.hidden = k === 'plaza' || k === 'find'; undo.disabled = k === 'vac' ? !hist.length || spent > 0 : !tried.length; redo.disabled = k === 'vac' ? !hist.length : k === 'plan' ? !P.length : !tried.length; go.hidden = story?.f !== 'go' && (k === 'vac' || busy() || k === 'plan' && P.length < l.picks || k === 'class' && tried.length < l.swaps || k === 'find' && pickd < 0); goTip.textContent = startWord(); showTip();
    let key = '', html = ''; if (l.wind) { key = 'w' + s.t; html = '<em>지금 바람</em>' + arrow(G.gust(l, s.t)) + '<em>다음</em>' + [1, 2, 3].map(i => arrow(G.gust(l, s.t + i))).join(''); } else if (l.guests) { const q = l.guests.slice(pz.g); key = 'g' + pz.g; html = q.length ? '<em>들어올 손님</em>' + q.map(g => `<img src="${here(`img/${g[4] ? 'sneeze' : 'guest'}.webp`)}" alt="">`).join('') : ''; }
    more.hidden = !html; if (key !== moreKey) { moreKey = key; more.innerHTML = html; }
  }
  function enter(l = level) {
    level = l; map?.remove(); map = null; end?.remove(); end = null; clock = 0; back.replaceChildren(`${l.no}단계`, el('span', '', ' ' + TITLES[l.no - 1])); reset(); fit(); say(''); ask.hidden = false;
    // 새로고침해도 두던 수가 그대로 이어진다. 되돌리기도 한 판에 한 번뿐이다
    const r = ctx.store.get('run-' + l.id, null);
    try { if (l.kind === 'find' && r?.w) wrong = Math.min(2, r.w); if (l.kind === 'vac' && r?.m) { for (const m of r.m) { if (G.over(l, s) || (m == null ? G.moves(l, s).length : !G.moves(l, s).includes(m))) throw 0; hist.push({ s, m }); s = G.play(l, s, m); } spent = r.u || 0; if (G.over(l, s)) throw 0; }
      if (l.kind === 'class' && r?.m) for (const m of r.m) if (tried.length < l.swaps && seats[m[0]] != null && seats[m[1]] === null) { seats = G.shift(seats, m); tried.push(m); } } catch { reset(); }
    if (l.kind === 'plaza' && ctx.store.get('run-' + l.id, null)) { ctx.store.set('run-' + l.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); }
    bar(); if (!hist.length && !tried.length && !wrong && !ctx.store.get('intro2-' + l.id, 0)) startStory();
  }

  /* 시작 장면: 실제 마을에서 무엇이 문제인지, 그냥 두면 어떻게 되는지, 무엇을 하면 성공인지 차례로 보여 준다. 단계를 처음 열 때만 나오고 ? 에서 다시 볼 수 있다 */
  story = null;
  const storyBox = el('div', 'story'), line = el('p'), sub = el('small'), dots = el('div', 'dots'), onward = el('button', 'main'), jump = el('button', 'jump', '건너뛰기'), before = el('button', 'before', '이전'); storyBox.append(dots, line, sub, el('div', 'btns', jump, before, onward)); storyBox.hidden = true; box.append(storyBox);
  const spotOf = f => { const l = level; if (f === 'sick') return l.kind === 'class' ? spot(l.seats.indexOf('x')) : l.mon ? [OX + pz.M[0].x * U, OY + pz.M[0].y * U] : l.at[l.sick[0]]; if (f === 'late') return l.at[l.late[0][1]]; if (f === 'see') return l.at[l.see[0]]; if (f === 'nurse') return l.at[l.nurse]; if (f === 'gate') return [OX + 60, OY + 4.4 * U]; if (f === 'pud') return l.pud[0]; if (Array.isArray(l[f])) return l.at[l[f][0]]; return null; };
  function startStory() { story = { k: -1, t: 0, P: [...P], clock }; closeHelp(); storyBox.hidden = false; box.classList.add('telling'); nextStory(); }
  function nextStory(step = 1) {
    const S = STORY[level.no]; if ((story.k += step) >= S.length) return endStory(); reset(); phase = 'intro'; const [f, text, small] = S[story.k], last = story.k === S.length - 1; Object.assign(story, { f, t: 0, n: 0, wait: f === 'run' ? .9 : 0, done: false, s0: s, seats0: seats, m: f === 'how' ? dull() : null }); box.classList.toggle('showgo', f === 'go'); say('');
    line.innerHTML = f === 'goal' ? goalText(level) : text || ''; sub.textContent = f === 'goal' ? level.tip : small || ''; sub.hidden = !sub.textContent; onward.textContent = last ? '시작' : '다음'; jump.hidden = story.k > 0; before.hidden = !story.k; dots.replaceChildren(...S.map((_, i) => el('i', i === story.k ? 'on' : ''))); faces.box.classList.toggle('glow', f === 'goal');
    const p = 'run goal all how go'.includes(f) ? null : spotOf(f); look(p, 1.75);
    if (f === 'run' && level.kind === 'plan') { const r = G.plan(level, level.mode === 'laugh' ? [0] : []); story.waves = r.waves; s = { I: r.from, t: 0 }; if (level.mode === 'early') drop[r.from.indexOf(SICK)] = 0; } bar();
  }
  function endStory() { const old = story; story = null; storyBox.hidden = true; box.classList.remove('telling', 'showgo'); faces.box.classList.remove('glow'); ctx.store.set('intro2-' + level.id, 1); enter(level); clock = old.clock; P = old.P; bar(); calm = performance.now() + 400; hand = level.kind === 'plaza' ? null : 0; } // 두던 중에 다시 봐도 둔 수는 그대로 남는다
  onward.onclick = () => story && nextStory(); before.onclick = () => story?.k > 0 && nextStory(-1); jump.onclick = () => story && endStory();
  function tell(dt) { // 아무것도 안 했을 때를 빠르게 보여 준다
    story.t += dt; const l = level, f = story.f, sickSound = n => { if (n) tone(240, 0, .16, 'sawtooth', .07, 120); };
    if (f === 'line') { const k = clamp((story.t - .5) / .9, 0, 1); if (k >= 1 && !pz.fence.length) { pz.cut(5, 4, 1); pz.fence[0].push(T); tone(150, 0, .2, 'square', .12, 70); } return; }
    if (f === 'how') { // 손가락이 한 번 해 보이고 되풀이한다. 답이 드러나지 않게 가장 도움이 안 되는 자리에 둔다
      const st = story, t = st.t, hit = (a) => t >= a && t - dt < a;
      if (hit(1.1)) { tone(520, 0, .14, 'triangle', .2, 780); if (l.kind === 'class') { seats = G.shift(seats, st.m); drop[st.m[1]] = null; } else { drop[st.m] = 0; if (l.kind === 'find') pickd = st.m; else if (l.kind === 'plan') P = [st.m]; else s = G.treat(l, s, st.m); } bar(); }
      if (l.kind === 'vac' && hit(2)) { const r = G.spread(l, s); for (const x of r.fly) if (x.hit) { drop[x.to] = 0; splash(l.at[x.to][0], l.at[x.to][1] - 40, 5); } s = r.s; sickSound(1); bar(); }
      if (t > 3.8) { s = st.s0; seats = st.seats0; P = []; pickd = -1; st.t = 0; bar(); } return;
    }
    if (f !== 'run') return;
    if (l.kind === 'plaza') { if (story.t > .6 && !pz.done) { for (let i = 0; i < 5 && !pz.done; i++) pz.step(); for (const m of pz.ev.splice(0)) { m.pop = 0; sickSound(1); } bar(); } if (story.t > 5) line.textContent = '아픈 몬스터와 부딪히면 병이 옮아요'; return; }
    if (story.done || story.t < story.wait) return; story.wait += .55; let more = false;
    if (l.kind === 'class') { const w = G.wave(l, seats); w.forEach(([, u]) => { drop[u] = 0; splash(...spot(u), 5); }); seats = G.cough(l, seats); more = w.length; }
    else if (l.kind === 'plan') { const w = story.waves.shift(); if (w) { const I = [...s.I]; for (const x of w) if (x.hit) { I[x.to] = SICK; drop[x.to] = 0; } s = { ...s, I }; more = true; } }
    else if (!G.over(l, s) && s.t < 14) { const r = G.spread(l, s); for (const x of r.fly) if (x.hit) { drop[x.to] = 0; splash(l.at[x.to][0], l.at[x.to][1] - 40, 5); } s = r.s; if (l.bus) ride = 0; more = true; }
    sickSound(more && l.mode !== 'laugh'); if (!more) { story.done = true; const n = healthy(); if (l.mode !== 'laugh') line.textContent = l.baby ? '막지 않으면 아기까지 아파져요' : l.rest ? `막지 않으면 ${people() - n}마리가 앓아요` : n ? `막지 않으면 ${people()}마리 가운데 ${n}마리만 남아요` : '막지 않으면 모두 아파져요'; } bar();
  }
  function dull() { // 시범으로 눌러 볼 자리: 혼자서는 가장 도움이 안 되는 곳
    const l = level; if (l.kind === 'class') { let b = null, w = 99; seats.forEach((v, i) => v === OK && seats.forEach((u, j) => { if (u !== null) return; const n = G.well(G.settle(l, G.shift(seats, [i, j]))); if (n < w || n === w && Math.abs(i - j) > Math.abs(b[0] - b[1])) { w = n; b = [i, j]; } })); return b; }
    if (l.kind === 'find') { const d = G.far(l, l.first); return l.at.map((_, i) => i).filter(i => !l.see.includes(i)).sort((a, b) => d[b] - d[a])[0]; }
    const score = m => { if (l.kind === 'plan') return G.plan(l, [m]).n; let x = G.spread(l, G.treat(l, s, m)).s; for (let k = 0; k < 14 && !G.over(l, x); k++) x = G.spread(l, x).s; return G.healthy(x); };
    return (l.kind === 'plan' ? l.at.flatMap((_, i) => G.can(l, i) ? [i] : []) : G.moves(l, s).filter(i => l.nurse == null || i !== s.w)).filter((m, _, a) => { const low = m => (l.pud ? l.pud[m] : l.fence ? mid(m) : l.at[m])[1] > 540; return !low(m) || a.every(low); }).map(m => [score(m), m]).sort((a, b) => a[0] - b[0])[0][1];
  }
  const aimCam = dt => { const t = cam.to, k = 1 - Math.exp(-dt * 5), x = t ? DX + X(t.p[0]) * K : vw / 2, y = t ? DY + (t.p[1] - 20) * K + (story ? vh * .1 : 0) : vh / 2; cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.z += ((t?.z || 1) - cam.z) * k; const w = vw / 2 / cam.z, h = vh / 2 / cam.z; cam.x = clamp(cam.x, w, vw - w); cam.y = clamp(cam.y, h, vh - h); };
  // 시작 장면의 손가락 시범. 예시라고 적어 답으로 오해하지 않게 한다.
  let hand = null;
  function pointing() {
    if (story?.f === 'line') { const k = clamp((story.t - .5) / .9, 0, 1); if (k < 1 || story.t < 1.8) finger(OX + 5 * U, OY + (.6 + 6.8 * ease(k)) * U, 1); return; }
    if (story?.f === 'how') { const t = story.t, m = story.m, l = level; if (t > 1.9) return; if (l.kind === 'class') { const A = spot(m[0]), B = spot(m[1]), k = ease(clamp((t - .3) / .7, 0, 1)); return finger(A[0] + (B[0] - A[0]) * k, A[1] - 20 + (B[1] - A[1]) * k, t > .25 && t < 1.15); }
      const p = l.pud ? l.pud[m] : l.fence ? mid(m) : l.at[m]; return finger(p[0], p[1] - (l.pud || l.fence ? 0 : 20), t > .8 && t < 1.3); }
  }
  // 첫 수를 두기 전까지 누를 수 있는 곳을 모두 똑같이 빛나게 한다. 한 곳만 가리키면 답처럼 보인다
  const glow = () => { if (hand == null || phase !== 'play' || end) return 0; if (hist.length || tried.length || P.length || pickd >= 0 || press || held != null) { hand = null; return 0; } return .35 + Math.sin(T * 3) * .3; };
  const halo = (x, y, rx, ry, k) => { g.save(); g.globalAlpha = Math.max(.08, k); ring(x, y, rx, ry, '#f08c00', 6); g.restore(); };
  function finger(x, y, down) { if (down) ring(x, y, 30, 30, '#f08c00', 5); g.save(); g.translate(X(x), y + (down ? 8 : 20)); g.font = "64px 'Noto Color Emoji', 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#1d3350'; g.fillText('👆', 0, 0); g.restore(); if (story) pill('예시', x + 62, y + 62); }

  // 기록: 서버는 마지막에 받은 정리 글만 남기므로, 해 본 단계를 모두 다시 보낸다
  const cost = (pt, c) => pt ? Math.max(pt / 2, pt - 2 * c) : 0; // 다시 도전할 때마다 2점씩, 절반까지만
  let got = 0;
  function record(r, st, sh) {
    if (ctx.replay) return; const n = info(level).c || 0, won = r === 'win', did = ctx.store.get('did', {}), ok = won || info(level).ok; got = cost(POINTS[st], n);
    // 다른 태블릿에서 해낸 방법도 잃지 않게 서버 기록(w)과 합친다
    for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) if (!did[k] || v[0] > did[k].st) did[k] = { st: v[0], t: v[1], c: v[2] };
    if (won && !(did[level.id]?.st >= st)) did[level.id] = { st, t: level.way + (sh ? ` (${sh})` : ''), c: did[level.id]?.c || (n ? `${n}번 고쳐 본 뒤 순서와 자리를 바꿈` : '') }; ctx.store.set('did', did);
    const line = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.about, ok ? did[l.id]?.t || '' : '', '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === level || info(l).c).map(l => l === level ? line(l, n + 1, ok) : line(l, info(l).c, info(l).ok));
    ctx.record({ s: level.id, r, st, sc: got, d: Math.round(clock), l: leaves, sh }, { w: Object.fromEntries(Object.entries(did).map(([k, d]) => [k, [d.st, d.t, d.c]])) }, facts); leaves = 0; clock = 0;
  }
  function verdict(n) { // 결과가 정해지는 순간 바로 기록해서, 끝 장면에서 새로고침해도 없던 일이 되지 않는다
    const st = G.stars(level, n), all = level.at ? level.at.length - (level.mode === 'river' ? 6 : 0) : level.mon ? level.mon.length + (level.guests?.length || 0) : G.sit(level).filter(v => v !== null).length, sh = level.kind === 'find' ? (st ? `${4 - n}번 만에 첫 환자를 찾음` : '세 번 안에 첫 환자를 못 찾음') : `${all}마리 가운데 ${n}마리를 ${level.mode === 'laugh' ? '웃김' : '지킴'}`; ctx.store.set('run-' + level.id, null); record(st ? 'win' : 'fail', st, sh); party = { n, st, t: 0 };
  }
  undo.onclick = () => { if (busy() || end || card) return; press = held = null; /* 잡은 채 되돌리면 빈자리를 옮긴 것으로 세지 않게 */ if (level.kind === 'vac') { if (!hist.length || spent) return; s = hist.pop().s; spent = 1; say('되돌리기는 한 판에 한 번이에요'); } else { const m = tried.pop(); if (!m) return; seats = G.shift(seats, [m[1], m[0]]); } keep(); bar(); tone(300, 0, .08); };
  redo.onclick = () => { if (busy() || end || card) return; if (level.kind === 'vac' && hist.length) record('quit', 0, '중간에 처음부터 다시 함'); ctx.store.set('run-' + level.id, null); reset(); say(''); tone(200, 0, .15); };
  go.onclick = () => { if (story?.f === 'go') return nextStory(); if (busy() || end || card) return;
    if (level.kind === 'find') return guess(); if (level.kind === 'plan') return launch();
    if (level.kind === 'plaza') { phase = 'run'; ctx.store.set('run-' + level.id, 1); say(''); tone(440, 0, .12); }
    else { const f = G.settle(level, seats); held = null; verdict(G.well(f)); phase = 'show'; box.classList.add('busy'); say(''); anim = { kind: 'seat', t: -.25, list: G.wave(level, seats) }; if (!anim.list.length) anim = null, cheer(); }
    bar(); };

  // 마을: 한 수를 두면 백신 → 재채기 → 번짐
  const walls = { nurse: '길로 이어진 바로 옆집으로만 갈 수 있어요', fence: '아픈 집과 건강한 집 사이의 길을 고르세요' };
  function act(m) {
    if (m != null && !G.moves(level, s).includes(m)) { const v = s.I[m]; say(level.nurse != null ? v === SICK ? '아픈 집은 지나갈 수 없어요' : walls.nurse : level.fence ? walls.fence : level.pud ? '' : level.baby?.includes(m) ? '아기는 백신을 못 맞아요. 둘레를 막으세요' : v === SICK ? '이미 아픈 집이에요' : ''); return; }
    hist.push({ s, m }); const from = s, mid = G.treat(level, s, m); tone(520, 0, .14, 'triangle', .2, 780); say('');
    if (mid.n > 0 && G.moves(level, mid).length) { s = mid; drop[m] = 0; keep(); bar(); return; } // 의사가 여럿이면 다 놓은 뒤에 번진다
    const r = G.spread(level, mid), mosq = level.pud && m != null ? m : null; anim = { kind: 'town', t: 0, from, mid, to: r.s, fly: r.fly, m, fill: mosq, walk: level.nurse != null && m !== s.w ? G.links(level)[s.w].find(x => x[0] === m)[1] : null, old: s.w };
    phase = 'show'; box.classList.add('busy'); keep(); if (G.over(level, r.s)) verdict(G.saved(level, r.s)); bar();
  }
  // 미리 고르고 시작하는 마을: 물결마다 한 칸씩 번지는 모습을 지켜본다
  function toggle(i) { if (!G.can(level, i)) return say('여기에는 놓을 수 없어요'); const k = P.indexOf(i); if (k >= 0) P.splice(k, 1); else if (P.length >= level.picks) return say('다 골랐어요. 바꾸려면 고른 집을 다시 누르세요'); else P.push(i); drop[i] = 0; tone(k >= 0 ? 300 : 520, 0, .1, 'triangle', .18); say(''); bar(); }
  function launch() { const r = G.plan(level, P); verdict(r.n); phase = 'show'; box.classList.add('busy'); say(''); s = { I: r.from, t: 0 }; if (level.mode === 'early') { const i = r.from.indexOf(SICK); drop[i] = 0; splash(...level.at[i]); tone(240, 0, .3, 'sawtooth', .1, 110); } route = r.waves; bar(); wave(.5); }
  function wave(w) { const fly = route.shift(); if (!fly) { anim = { kind: 'rest', t: 0 }; return; } const I = s.I.map((v, i) => fly.some(f => f.hit && f.to === i) ? SICK : v); anim = { kind: 'town', t: -w, from: s, mid: s, to: { I, t: s.t + 1 }, fly, m: null, walk: null }; }
  // 첫 환자 찾기: 고른 집에서 시작했다면 며칠째였을지 견주어 보여 준다
  function guess() { const ok = pickd === level.first, d = G.far(level, pickd); phase = 'show'; box.classList.add('busy'); say(ok ? '날짜가 모두 맞아요' : '날짜가 맞지 않아요'); anim = { kind: 'guess', t: 0, d, ok }; if (!ok) { wrong++; ctx.store.set('board', ctx.store.get('board', 0) + 1); keep(); tone(220, 0, .3, 'sawtooth', .1, 120); } else { ctx.store.set('board', ctx.store.get('board', 0) + 1); tone(700, 0, .2); } if (ok) verdict(3 - wrong); else if (wrong > 2) verdict(0); bar(); }
  const splash = (x, y, n = 9, c = '#9ccf7c') => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random(), v = 60 + Math.random() * 110; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 4 + Math.random() * 6, c, t: .5 }); } };
  // 실패하면 병이 가장 많이 갈라져 나간 집을 비춘다
  const worst = () => { if (level.kind === 'find') return { i: level.first, text: '첫 환자는 여기였어요' }; if (level.mode === 'laugh') return null; const n = {}; kin.forEach((_, i) => { for (let j = kin[i], k = 0; j != null && k < 40; j = kin[j], k++) n[j] = (n[j] || 0) + 1; }); const i = Object.keys(n).filter(i => kin[i] != null).sort((a, b) => n[b] - n[a])[0]; return n[i] > 1 ? { i: +i, text: `여기를 지나 ${n[i]}마리가 아파졌어요` } : null; };
  const cheer = () => { phase = 'party'; party.t = 0; party.bad = party.st ? null : worst(); if (party.bad) look(level.kind === 'class' ? spot(party.bad.i) : level.at[party.bad.i], 1.5); if (party.st) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .25, 'triangle', .18)); else tone(260, 0, .5, 'triangle', .18, 130); bar(); };
  function tick(dt) {
    if (story) tell(dt);
    if (anim?.kind === 'town') { const a = anim, t0 = a.t; a.t += dt; const W = a.walk != null ? .42 : a.m == null ? .1 : .3; if (t0 < W && a.t >= W) { s = a.mid; } if (t0 < W + .2 && a.t >= W + .2 && a.fly.length) tone(900, 0, .12, 'square', .05, 300);
      const L = W + .95; if (t0 < L && a.t >= L) { s = a.to; const laugh = level.mode === 'laugh'; for (const u of s.boom || []) { drop[u] = 0; splash(level.at[u][0], level.at[u][1] - 45 * level.size, 14); tone(300, .1, .3, 'sawtooth', .1, 90); } if (level.bus) ride = 0; for (const f of a.fly) { const [x, y] = level.at[f.to]; if (f.hit) { if (!f.bus) kin[f.to] ??= f.from; drop[f.to] = 0; if (!laugh) splash(x, y - 45 * level.size); } else bump[f.to] = 0; } const hits = a.fly.filter(f => f.hit).length; for (let i = 0; i < Math.min(hits, 8); i++) laugh ? tone(520 + i * 50, i * .05, .14, 'triangle', .14) : tone(240 - i * 14, i * .06, .16, 'sawtooth', .1, 120); if (a.fly.some(f => !f.hit)) tone(1200, 0, .2, 'sine', .14, 1700); bar(); }
      if (a.t >= L + (level.kind === 'plan' ? .2 : .45)) { anim = null; if (level.kind === 'plan') wave(.1); else if (party) cheer(); else { phase = 'play'; box.classList.remove('busy'); bar(); } } }
    if (anim?.kind === 'rest' && (anim.t += dt) > .4) { anim = null; cheer(); }
    if (anim?.kind === 'guess' && (anim.t += dt) > (anim.ok ? 1.3 : 2.8)) { anim = null; if (party) cheer(); else { const w = wrong; reset(); wrong = w; fit(); say('다른 마을이에요. 날짜가 모두 맞는 집을 찾으세요'); bar(); } }
    if (ride != null) ride += dt; if (level.kind === 'vac' && phase === 'play' && !G.moves(level, s).length && (idleT += dt) > .5) { idleT = 0; act(null); }
    if (anim?.kind === 'seat') { const a = anim; a.t += dt; if (a.t >= .8) { for (const [from, u] of a.list) { kin[u] ??= from; drop[u] = 0; const [x, y] = spot(u); splash(x, y - 50, 7); } tone(230, 0, .18, 'sawtooth', .1, 110); seats = G.cough(level, seats); bar(); const n = G.wave(level, seats); if (n.length) anim = { kind: 'seat', t: -.25, list: n }; else { anim = null; cheer(); } } }
    if (phase === 'run') { acc += dt; while (acc >= G.DT && !pz.done) { acc -= G.DT; pz.step(); } for (const m of pz.ev.splice(0)) { m.pop = 0; if (m.guest && m.in === 0) { m.in = 1; tone(m.s ? 330 : 620, 0, .15); continue; } splash(OX + m.x * U, OY + m.y * U - 20); tone(240, 0, .18, 'sawtooth', .1, 110); } left.style.width = (1 - pz.t / level.time) * 100 + '%'; bar(); if (pz.done) { press = null; verdict(pz.safe); cheer(); } }
    for (const m of pz?.M || []) if (m.pop != null) m.pop += dt; for (let i = 0; i < 30; i++) { if (drop[i] != null) drop[i] += dt; if (bump[i] != null) bump[i] += dt; }
    for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; } bits = bits.filter(b => b.t > 0);
    if (phase === 'party' && !end && (party.t += dt) > (party.bad ? 3.2 : 1.9)) finish();
  }

  // 손가락
  const seatAt = (x, y) => { let b = -1, m = 84; for (let i = 0; i < level.w * level.h; i++) { const [a, c] = spot(i), d = Math.hypot(a - x, (c - 46 - y) * 1.2); if (d < m) { m = d; b = i; } } return b; };
  const move = (a, b) => { if (a != null && seats[a] == null) return; if (tried.length >= level.swaps) return say('두 번 다 옮겼어요. 되돌리거나 시작을 누르세요'); seats = G.shift(seats, [a, b]); tried.push([a, b]); keep(); bar(); drop[b] = null; say(''); tone(420, 0, .1, 'triangle', .2, 300); };
  cv.onpointerdown = e => { if (map || end || card || performance.now() < calm) return; e.preventDefault(); const [x, y] = at(e); if (story) return; if (phase === 'party') { if (party.t > .5) party.t = 9; return; }
    if (isTown()) { if (busy()) return; let b = -1, m = (level.fence ? 74 : 92) * (level.pud ? .9 : level.size); const spots = level.pud || (level.fence ? level.roads.map((_, k) => mid(k)) : level.at); spots.forEach(([a, c], i) => { const d = Math.hypot(a - x, c - (level.pud || level.fence ? 0 : 36 * level.size) - y); if (d < m) { m = d; b = i; } }); if (b < 0) return;
      if (level.kind === 'plan') toggle(b); else if (level.kind === 'find') { pickd = pickd === b ? -1 : b; tone(520, 0, .1); say(''); bar(); } else if (!level.pud || !s.F[b]) act(b); return; }
    if (press) return; try { cv.setPointerCapture(e.pointerId); } catch {}
    if (level.kind === 'class') { if (busy()) return; const i = seatAt(x, y); if (i < 0) { held = null; return; } if (held != null && seats[i] === null) { const a = held; held = null; return move(a, i); } if (seats[i] === null) return say('옮길 몬스터를 먼저 잡으세요'); if (tried.length >= level.swaps) return move(); held = i; press = { id: e.pointerId, x, y, sx: x, sy: y, i }; return; }
    if (phase !== 'run') { go.classList.remove('nudge'); void go.offsetWidth; go.classList.add('nudge'); return say('먼저 오른쪽 아래 시작 단추를 누르세요'); } press = { id: e.pointerId, x, y, sx: x, sy: y }; };
  cv.onpointermove = e => { if (press?.id === e.pointerId) [press.x, press.y] = at(e); };
  const lift = e => { if (press?.id !== e.pointerId) return; const p = press; press = null; if (e.type !== 'pointerup') { held = null; return; } [p.x, p.y] = at(e);
    if (level.kind === 'class') { if (Math.hypot(p.x - p.sx, p.y - p.sy) < 16) return; const i = seatAt(p.x, p.y); held = null; if (i >= 0 && seats[i] === null) move(p.i, i); return; }
    if (phase !== 'run' || Math.hypot(p.x - p.sx, p.y - p.sy) < 26) return; const l = ruler(p); if (pz.cut(...l.c)) { l.f && pz.fence.at(-1).push(T); tone(150, 0, .2, 'square', .12, 70); bar(); } else { say(!pz.left ? '금을 다 썼어요' : pz.t < pz.ready ? '울타리를 만드는 중이에요. 잠깐만 기다리세요' : '너무 좁아요. 벽에서 조금 더 떨어뜨리세요'); } };
  cv.onpointerup = cv.onpointercancel = lift; cv.oncontextmenu = e => e.preventDefault();
  const ruler = p => { const a = (p.sx - OX) / U, b = (p.sy - OY) / U, c = (p.x - OX) / U, d = (p.y - OY) / U, tall = Math.abs(d - b) > Math.abs(c - a), o = [clamp((a + c) / 2, .01, G.W - .01), clamp((b + d) / 2, .01, G.H - .01), tall]; return { c: o, f: pz.can(...o), tall }; };

  /* 그리기 */
  const stamp = (n, x, y, h, o = {}) => { const i = img[n], w = h * i.width / i.height; g.save(); g.translate(X(x), y); if (o.a) g.rotate(o.a); g.scale(o.sx ?? o.k ?? 1, o.sy ?? o.k ?? 1); if (o.al != null) g.globalAlpha = o.al; g.drawImage(i, -w / 2, -h, w, h); g.restore(); }; // 발끝이 (x, y)
  const germ = (x, y, h, a = 0, al = 1) => { const i = img.germ, w = h * i.width / i.height; g.save(); g.globalAlpha = al; g.translate(X(x), y); g.rotate(a); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  const ring = (x, y, rx, ry, c, w = 4) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(X(x), y, rx, ry, 0, 0, 7); g.stroke(); };
  const bubble = (x, y, r, k = 1, hit = 9) => { const j = hit < .4 ? 1 + Math.sin(hit * 30) * .09 * (1 - hit / .4) : 1; r *= k * j; if (r < 1) return; const q = g.createRadialGradient(X(x), y, r * .5, X(x), y, r); q.addColorStop(0, '#bfe8ff14'); q.addColorStop(1, '#5dbdf288'); g.fillStyle = q; g.beginPath(); g.arc(X(x), y, r, 0, 7); g.fill(); ring(x, y, r, r, hit < .3 ? '#1f8fd6' : '#48aee8', 3); g.strokeStyle = '#ffffffd8'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(X(x), y, r * .8, 3.6, 4.4); g.stroke(); };
  const shout = (t, x, y) => { g.font = "22px 'Gowun Dodum', sans-serif"; const w = g.measureText(t).width + 26; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(X(x) - w / 2, y - 18, w, 36, 18); g.fill(); g.fillStyle = '#1d3350'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X(x), y + 1); };
  const hop = i => phase === 'party' && party.st ? -Math.abs(Math.sin(clamp(party.t * 5.5 - i * .35, 0, 99))) * 20 : 0;

  const pill = (t, x, y, c = '#fff', ink = '#1d3350', im) => { g.font = "20px 'Gowun Dodum', sans-serif"; const w = g.measureText(t).width + 20 + (im ? 24 : 0), q = X(x) - w / 2; g.fillStyle = c; g.beginPath(); g.roundRect(q, y - 15, w, 30, 15); g.fill(); g.strokeStyle = '#1d335030'; g.lineWidth = 1.5; g.stroke(); if (im) g.drawImage(img[im], q + 5, y - 13, 26, 26 * img[im].height / img[im].width); g.fillStyle = ink; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(t, q + 10 + (im ? 24 : 0), y + 1); };
  const bus = () => { const B = level.bus, n = B.length, p = level.at[B[s.t % n]], o = level.at[B[(s.t + n - 1) % n]], k = ride == null ? 1 : ease(clamp(ride / .6, 0, 1)); return [o[0] + (p[0] - o[0]) * k - flip * 52, o[1] + (p[1] - o[1]) * k + 34]; };
  function town() {
    const l = level, z = l.size, a = anim?.kind === 'town' ? anim : null, W = a?.walk != null ? .42 : a?.m == null ? .1 : .3, I = s.I, laugh = l.mode === 'laugh', river = l.mode === 'river', find = l.kind === 'find', vac = l.kind === 'vac', soon = !vac || busy() ? new Set() : G.next(l, s), demo = story?.f === 'how', live = phase === 'play' || demo, mv = vac && (!busy() || demo) && (l.nurse != null || l.fence) ? G.moves(l, s) : [], flyT = a ? clamp((a.t - W - .3) / .65, 0, 1) : 0, ach = a && a.t > W && a.t < W + .6, done = phase === 'party';
    if (l.nurse != null) for (const i of mv) { if (i === s.w) continue; const [x, y] = l.at[i], p = 1 + Math.sin(T * 4) * .05; g.setLineDash([11, 9]); ring(x, y, 80 * z * p, 42 * z * p, '#f08c00', 5); g.setLineDash([]); }
    if (l.fence) { for (const k of mv) { const [x, y] = mid(k); g.fillStyle = '#fffdf5'; g.beginPath(); g.arc(X(x), y, 8, 0, 7); g.fill(); g.strokeStyle = '#f08c00'; g.lineWidth = 3; g.stroke(); } }
    if (l.pud) l.pud.forEach(([x, y], k) => { const f = s.F[k] || a?.fill === k; g.drawImage(img[f ? 'filled' : 'puddle'], X(x) - 46, y - 20, 92, 40); if (!f && !done) for (let j = 0; j < 2; j++) { const t = T * 2.2 + k * 2 + j * 3; stamp('mosq', x + Math.cos(t) * 24, y - 14 + Math.sin(t * 1.7) * 9 - j * 8, 34); } });
    const lit = l.nurse != null || l.fence ? 0 : glow(); if (lit) (l.pud || l.at).forEach(([x, y], i) => { if (l.pud) halo(x, y, 58, 30, lit); else if (vac ? G.moves(l, s).includes(i) : G.can(l, i) || find) halo(x, y, 82 * z, 44 * z, lit); });
    const order = l.at.map((p, i) => i).sort((p, q) => l.at[p][1] - l.at[q][1]);
    for (const i of order) { const [x, y] = l.at[i], v = I[i], nurse = l.nurse != null && s.w === i && !(a && a.walk != null && a.t < W) ? 1 : 0, d = drop[i] ?? 9, px = nurse ? x - flip * 24 * z : x, baby = l.baby?.includes(i), doc = l.doc?.includes(i), mine = P.includes(i); let h = 122 * z;
      if (river && !G.can(l, i)) { const im = img[l.sick.includes(i) ? 'dirty' : 'spring'], w = 150 * z + Math.sin(T * 2 + i) * 2; g.drawImage(im, X(x) - w / 2, y - w * im.height / im.width / 2, w, w * im.height / im.width); continue; }
      let n = find ? done && party.st ? 'laugh' : 'sick' : v === SICK ? laugh ? 'laugh' : done ? 'rest' : ach ? 'sneeze' : 'sick' : v === WELL ? 'rest' : v === SAFE && !river || v === WAIT ? 'vax' : soon.has(i) ? 'scared' : 'idle', o = {}; if (done && !laugh && (v === OK || v === SAFE) && !find) n = 'laugh'; if (live && mine) n = laugh ? 'laugh' : river ? 'idle' : 'vax';
      const shake = n === 'scared'; if (v !== SICK && v !== WELL && !(mine && live)) { if (baby) { n = 'baby'; h *= .8; } else if (doc) n = 'doctor'; } else if (baby) h *= .8;
      if (d < .3) o.k = pop(d / .3); else if (shake) o.a = Math.sin(T * 26 + i) * (baby || doc ? .05 : .018); else if (ach && v === SICK && !laugh) { const q = clamp((a.t - W) / .3, 0, 1); o.sx = 1 + Math.sin(q * 3.14) * .1; o.sy = 1 - Math.sin(q * 3.14) * .12; } else if (laugh && n === 'laugh') o.a = Math.sin(T * 9 + i) * .05; else o.sy = 1 + Math.sin(T * 2 + i) * .012;
      const glad = find ? party?.st : laugh ? v === SICK : v !== SICK && v !== WELL; if (pickd === i) ring(x, y, 78 * z, 42 * z, '#f08c00', 6);
      stamp(n, px, y + 14 * z + (glad ? hop(i) : 0), n === 'rest' ? h * .66 : n === 'sick' ? h * .95 : n === 'laugh' ? h * 1.02 : h, o);
      const shield = !laugh && !river && (v === SAFE || live && mine);
      if (shield && !done) bubble(px, y - 44 * z, 84 * z, a && a.m === i && a.from.I[i] === OK ? pop(clamp((a.t - (a.walk != null ? W : 0)) / .3, 0, 1)) : d < .3 ? pop(d / .3) : 1, bump[i] ?? 9);
      if (v === WAIT || a && l.delay && a.m === i && v === OK) { g.setLineDash([8, 9]); ring(x, y - 44 * z, 84 * z, 84 * z, '#48aee8', 3); g.setLineDash([]); }
      if (river && (mine || v === SAFE)) stamp('sieve', x + flip * 44 * z, y + 30 * z, 66 * z, { k: d < .3 ? pop(d / .3) : 1 }); if (laugh && mine && live) ring(x, y, 78 * z, 42 * z, '#f08c00', 5);
      if (nurse) stamp('nurse', x + flip * 40 * z, y + 24 * z, 122 * z * 1.02, { sy: 1 + Math.sin(T * 3) * .012 });
      if (soon.has(i) && (baby || doc)) pill('!', x + 44 * z, y - 104 * z, '#ffe08a');
      if (l.rest && v === SICK && !done) pill(`${l.rest - s.D[i]}`, x + 46 * z, y - 100 * z, '#dff2cf', '#2f5b1c');
      if (l.bus?.includes(i)) { stamp('stop', x + 62 * z, y + 26 * z, 62 * z); pill(String(l.bus.indexOf(i) + 1), x + 62 * z, y + 30 * z, '#3b82c4', '#fff'); } }
    for (const [t, u] of l.late || []) if (t > s.t && I[u] === OK && !done) pill(String(t - s.t), l.at[u][0] + 40 * z, l.at[u][1] - 112 * z + Math.sin(T * 3) * 2, '#ffd6c9', '#a32a14', 'germ');
    if (find) for (const i of l.see) { const q = anim?.kind === 'guess' ? anim.d[i] : null, d = G.far(l, l.first)[i], [x, y] = l.at[i]; pill(q == null ? `${d}일 뒤` : q === d ? `${d}일 맞음` : `${d}일인데 ${q}일`, x, y - 118 * z, q == null ? '#fff' : q === d ? '#cdeec0' : '#ffd6c9'); }
    if (l.fence) for (const k in { ...s.F, ...(a && a.m != null ? { [a.m]: l.fence } : {}) }) { const [x, y] = mid(k), f = a && +k === a.m ? pop(clamp(a.t / .25, 0, 1)) : 1; stamp('fence-h', x, y + 24, 54, { k: f }); const n = a && +k === a.m ? l.fence : s.F[k]; pill(String(n), x + 34, y - 30, '#fff3cf', '#7a5200'); }
    if (l.bus && !done) { const [x, y] = bus(); stamp('bus', x, y, 78, { sy: 1 + Math.sin(T * 12) * .01 }); if (s.b) { germ(x, y - 74, 34, Math.sin(T * 4) * .2); } }
    if (a && a.walk != null && a.t < W) { const [p] = l.roads[a.walk], t = ease(a.t / W), [x, y] = roadAt(a.walk, t, p !== a.old); stamp('nurse', x, y + 20 * z - Math.abs(Math.sin(a.t * 22)) * 7, 124 * z, { a: Math.sin(a.t * 22) * .05 }); }
    if (ach) { const src = [...new Set(a.fly.filter(f => !f.bus).map(f => f.from))].filter(i => !river || G.can(l, i)); if (!river) for (const i of src.slice(0, 3)) shout(laugh ? '하하!' : '에취!', l.at[i][0], l.at[i][1] - 138 * z); }
    const bug = (x, y, h, r, al) => l.pud ? stamp('mosq', x, y + h / 2, h * .8, { al }) : laugh ? stamp('laugh', x, y + h / 2, h * .9, { a: r, al }) : germ(x, y, h, r, al);
    if (a && a.t > W + .3) for (const f of a.fly) { const lift = -46 * z, [tx, ty] = l.at[f.to], B = f.bus && bus(), A = f.bus || l.at[f.from], pd = l.pud?.[f.road], go = t => f.bus ? [B[0] + (tx - B[0]) * t, B[1] - 40 + (ty + 40 - B[1]) * t] : pd ? t < .5 ? [A[0] + (pd[0] - A[0]) * t * 2, A[1] + (pd[1] - A[1]) * t * 2] : [pd[0] + (tx - pd[0]) * (t * 2 - 1), pd[1] + (ty - pd[1]) * (t * 2 - 1)] : roadAt(f.road, t, l.roads[f.road][0] !== f.from), cap = f.wall ? .4 : .62;
      if (flyT < 1) { const t = f.hit ? ease(flyT) : Math.min(ease(flyT), cap), [x, y] = go(t); if (f.hit || flyT < .55) bug(x, y + lift, 54 * z, Math.sin(a.t * 20) * .2, 1); else { const q = (flyT - .55) / .45; bug(x, y + lift - q * 80, 54 * z * (1 - q * .4), q * 5, 1 - q); } if (!pd && !laugh) for (let j = 1; j < 4; j++) { const u = t - j * .11; if (u > 0) { const [p, r] = go(u); g.fillStyle = '#9ccf7c'; g.globalAlpha = .5 - j * .12; g.beginPath(); g.arc(X(p), r + lift, 11 * z - j * 2, 0, 7); g.fill(); g.globalAlpha = 1; } } if (!f.hit && !f.wall && flyT > .5) bump[f.to] ??= 0; } }
  }
  function room() {
    const a = anim, soon = busy() ? new Set() : new Set(G.wave(level, seats).map(x => x[1])), drag = press && Math.hypot(press.x - press.sx, press.y - press.sy) > 16, lit = glow(); if (lit) seats.forEach((v, i) => v !== null && halo(spot(i)[0], spot(i)[1] + 6, 78, 28, lit));
    for (let i = 0; i < seats.length; i++) { const [x, y] = spot(i), v = seats[i], h = 122, d = drop[i] ?? 9; if (v === null || drag && held === i) { stamp('desk', x, y + 14, 78, { al: .92 }); if (held != null) { g.setLineDash([10, 8]); ring(x, y - 26, 70, 46, '#f08c00', 4); g.setLineDash([]); } continue; }
      const n = v === SICK ? 'student-sick' : phase === 'party' ? 'student-laugh' : soon.has(i) ? 'student-scared' : 'student', q = a && a.t > 0 && v === SICK ? Math.sin(clamp(a.t / .3, 0, 1) * 3.14) : 0; if (held === i) ring(x, y + 4, 74, 26, '#f08c00', 5);
      stamp(n, x, y + 14 + (v !== SICK ? hop(i) * .6 : 0), h, d < .3 ? { k: pop(d / .3) } : { sx: 1 + q * .06, sy: 1 - q * .08, a: n === 'student-scared' ? Math.sin(T * 26 + i) * .015 : 0 }); }
    if (a && a.t > .15) { const t = ease(clamp((a.t - .15) / .65, 0, 1)); for (const [i, u] of a.list) { const A = spot(i), B = spot(u); germ(A[0] + (B[0] - A[0]) * t, A[1] - 70 + (B[1] - A[1]) * t - Math.sin(t * 3.14) * 24, 42, Math.sin(a.t * 18) * .2); } }
    if (drag && held != null) stamp(seats[held] === SICK ? 'student-sick' : 'student', press.x, press.y + 40, 130, { a: -.05 });
  }
  // 울타리: 가로는 앞에서 본 그림, 세로는 말뚝 하나를 겹쳐 세운다
  const F = [], rail = (x0, x1, y) => { const w = 74, n = Math.max(1, Math.round((x1 - x0) / w)), d = (x1 - x0) / n; for (let i = 0; i < n; i++) F.push([y, () => g.drawImage(img['fence-h'], 4, 2, 178, 110, Math.min(X(x0 + i * d), X(x0 + i * d + d)) - 1, y - 42, d + 2, 46)]); }, posts = (x, y0, y1) => { for (let y = y0; y <= y1; y += 17) F.push([y, () => g.drawImage(img['fence-h'], 25, 4, 27, 108, X(x) - 9, y - 44, 18, 48)]); };
  function plaza() {
    const x1 = OX + G.W * U, y1 = OY + G.H * U; F.length = 0; g.fillStyle = '#fffdf5a8'; g.fillRect(OX, OY, x1 - OX, y1 - OY); const ill = new Set(pz.M.filter(m => m.s).map(m => pz.home(m)));
    if (pz.fence.length) pz.rooms.forEach((q, i) => { g.fillStyle = ill.has(i) ? '#9ccf7c3a' : '#5dbdf230'; const l = Math.min(X(OX + q[0] * U), X(OX + q[2] * U)); g.fillRect(l, OY + q[1] * U, (q[2] - q[0]) * U, (q[3] - q[1]) * U); });
    rail(OX, x1, OY); posts(OX, OY, y1); posts(x1, OY, y1); rail(OX, x1, y1 + 3);
    for (const [a, b, c, d, born] of pz.fence) { const k = clamp((T - (born ?? 0)) / .18, 0, 1), fall = (1 - k * k) * -60; if (a === c) posts(OX + a * U, OY + b * U + fall, OY + d * U + fall); else rail(OX + a * U, OX + c * U, OY + b * U + fall); }
    pz.M.forEach((m, i) => { const x = OX + m.x * U, y = OY + m.y * U, safe = !m.s && !ill.has(pz.home(m)), near = !m.s && !safe && pz.M.some(e => e.s && e.r === m.r && Math.hypot(e.x - m.x, e.y - m.y) < 2), w = phase === 'run' ? Math.sin(T * 9 + i) : 0, p = m.pop ?? 9;
      F.push([y + 26, () => { if (m.s && phase !== 'party') { g.fillStyle = '#9ccf7c55'; g.beginPath(); g.ellipse(X(x), y + 20, 40 + Math.sin(T * 5 + i) * 3, 22, 0, 0, 7); g.fill(); } const n = m.s ? phase === 'party' ? 'rest' : 'sneeze' : phase === 'party' || safe && pz.fence.length ? 'laugh' : near ? 'scared' : m.guest ? 'guest' : 'idle';
        stamp(n, x, y + 30 - Math.abs(w) * 4 + (m.s ? 0 : hop(i)), n === 'rest' ? 56 : n === 'scared' ? 80 : n === 'guest' ? 104 : 86, { a: w * .05, k: p < .3 ? pop(p / .3) : 1 });
        if (phase === 'play') { const a = Math.atan2(m.vy, m.vx * flip), q = X(x), r = y - 8; g.save(); g.translate(q + Math.cos(a) * 52, r + Math.sin(a) * 52); g.rotate(a); g.fillStyle = m.s ? '#5b9a3c' : '#5a62b8'; g.beginPath(); g.moveTo(11, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.fill(); g.restore(); } }]); });
    if (level.guests) F.push([OY + 4.9 * U, () => { const w = 104, h = w * img.gate.height / img.gate.width; g.drawImage(img.gate, X(OX) - w / 2, OY + 4.9 * U - h, w, h); }]);
    F.sort((a, b) => a[0] - b[0]).forEach(f => f[1]());
    if (press && Math.hypot(press.x - press.sx, press.y - press.sy) > 14) { const { c, f, tall } = ruler(press), q = f || (tall ? [c[0], c[1] - .6, c[0], c[1] + .6] : [c[0] - .6, c[1], c[0] + .6, c[1]]); g.strokeStyle = f ? '#f08c00' : '#d2402c'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([3, 14]); g.beginPath(); g.moveTo(X(OX + q[0] * U), OY + q[1] * U); g.lineTo(X(OX + q[2] * U), OY + q[3] * U); g.stroke(); g.setLineDash([]); }
  }
  function draw() {
    const z = cam.z, ox = vw / 2 - cam.x * z, oy = vh / 2 - cam.y * z; g.setTransform(z, 0, 0, z, ox * ratio, oy * ratio); g.globalAlpha = 1; g.drawImage(back0, 0, 0); g.setTransform(ratio * K * z, 0, 0, ratio * K * z, (DX * z + ox) * ratio, (DY * z + oy) * ratio);
    if (isTown()) town(); else if (level.kind === 'class') room(); else plaza();
    if (phase === 'party' && party.bad && party.t > .3) { const p = level.kind === 'class' ? spot(party.bad.i) : level.at[party.bad.i]; ring(p[0], p[1], 90, 48, '#d2402c', 6); shout(party.bad.text, p[0], p[1] - 128); } pointing();
    for (const b of bits) { g.globalAlpha = clamp(b.t * 3, 0, 1); g.fillStyle = b.c; g.beginPath(); g.arc(X(b.x), b.y, b.r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }

  function openMap() {
    if (phase === 'run') { ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 나감'); } closeHelp(); if (story) { story = null; storyBox.hidden = true; box.classList.remove('telling', 'showgo'); faces.box.classList.remove('glow'); } hand = null; ask.hidden = true; if (phase !== 'play') reset(); press = null; map?.remove(); end?.remove(); end = null;
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = TITLES.map((t, i) => { const l = ALL.find(l => l.no === i + 1), k = ALL.indexOf(l), lock = !l || (!ctx.teacher && k > 0 && !info(ALL[k - 1]).ok), x = info(l), c = el('button', `k${i / 6 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)), el('em', '', t));
      if (lock) c.append(el('i', 'key')); else { c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); }
      c.disabled = lock; c.setAttribute('aria-label', `${i + 1}단계 ${t}${lock ? ' 잠김' : ''}`); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '감염병 막기'), el('span', '', `★ ${sum} / ${ALL.length * 3} · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function finish() {
    const { n, st } = party, row = el('div', 'stars'); for (let i = 0; i < st; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - st)); const sum = faceRow(), all = people(); // 지킨 몬스터를 하나씩 센다
    const next = st && ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '다시'), ahead = next && el('button', 'main', '다음'); out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; reset(); paint(); say(''); }; if (ahead) ahead.onclick = () => enter(next);
    const laugh = level.mode === 'laugh', ill = level.baby?.some(i => s.I[i] === SICK), two = level.two ?? level.best - 1, left = level.kind === 'find' ? st === 3 ? '' : st ? '한 번에 찾으면 별 세 개예요' : '숫자가 가장 작은 집 둘레부터 살펴보세요' : ill ? '아기가 아파졌어요. 아기 옆집을 먼저 막으세요' : null, more = left ?? ( st === 3 ? '' : st ? `${(st === 2 ? level.best : two) - n}마리 더 ${laugh ? '웃기면' : '지키면'} 별 하나 더` : `${level.pass}마리를 ${laugh ? '웃겨야' : '지켜야'} 해요. ${n}마리를 ${laugh ? '웃겼어요' : '지켰어요'}`);
    end = el('div', 'end', row, ...(level.kind === 'find' ? [] : [sum.box]), el('h2', '', st === 3 ? '완벽해요!' : st ? '성공!' : '아쉬워요'), ...(st ? [el('p', '', `${level.kind === 'find' ? `${4 - n}번 만에 찾았어요` : laugh ? `${n}마리가 웃었어요` : `${n}마리를 지켰어요`} · ${got}점`)] : []), ...(more ? [el('small', '', more)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
    if (level.kind !== 'find') { const my = end, step = k => { if (end !== my || dead) return; sum.draw(all, Math.min(k, n), all - Math.min(k, n) - (k > n ? all - n : 0), marks(), true); if (k <= n) { if (k) tone(440 + k * 22, 0, .07, 'triangle', .1); setTimeout(step, 55, k + 1); } }; const n = healthy(); step(0); }
  }

  function frame(t) { if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; if (map) return; T += dt;
    // 느린 태블릿에서는 그리는 점을 줄여 버벅이지 않게 한다
    if (gap && gap < .5) { slowest[0] += gap; if (++slowest[1] >= 90) { if (slowest[0] / 90 > .034 && ratio > 1) { most = Math.max(1, ratio * .75); const c = { ...cam }; fit(); Object.assign(cam, c); } slowest = [0, 0]; } }
    if (!end && !card) { if (!story) clock += dt; tick(dt); } showTip(); aimCam(dt); draw(); }
  // 꼼수 막기: 광장에서 화면을 내리면 멈춰 놓고 살펴볼 수 없게 그 판은 실패로 세고 처음부터 한다. 차례대로 두는 단계는 생각하는 시간이라 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) paint(); /* 화면을 내린 사이 배경 그림이 지워지는 기기가 있다 */ if (!document.hidden || phase !== 'run') return; leaves++; ctx.store.set('run-' + level.id, null); record('quit', 0, '하던 중에 화면을 벗어남'); reset(); say('화면을 벗어나 처음부터 다시 해요'); };
  document.addEventListener('visibilitychange', hidden);
  reset(); fit(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { state: () => ({ phase, no: level.no, map: !!map, end: end?.innerText, card: !!card, n: healthy(), tip: tip.hidden ? '' : tip.textContent, story: story?.k, h: healthy(), faces: faces.box.innerText, first: level.first, board: ctx.store.get('board', 0), s, hist: hist.length, t: pz?.t }), px: (x, y) => [DX + X(x) * K, DY + y * K], home: i => level.at[i], mid, pud: k => level.pud[k], seat: i => spot(i), arena: (x, y) => [OX + x * U, OY + y * U] } : {}) };
}
