import { LEVELS } from './levels.js';
import { Sim, DT, MAT, MIN, key, len, spent, refuse, linked, stars as score, used, ready, thrift } from './sim.js';
import { helpCard } from '../../shared/help.js';
import { scenes } from './help.js';
import { storyCard } from '../../shared/story.js';
import { GOALS } from './goals.js';
import { HINTS, CUT } from './hints.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['bar', 'bar2', 'steel', 'rope', 'rope2', 'deck', 'joint', 'stone', 'soilwall', 'rockwall', 'wave', 'splash', 'bus', 'truck', 'cargo', 'tank', 'sit', 'worry', 'scared', 'cheer', 'sad', 'fat', 'walk', 'bike', 'engine', 'wagon', 'sail', 'jump', 'crate', 'weight', 'ball', 'snow', 'room', 'sleep', 'dizzy', 'move', 'erase', 'sky0', 'sky1', 'sky2', 'sky3'];
const POINTS = [0, 16, 26, 40], LINE = [.19, .19, .19, .19], KIND = { road: 'deck', wood: 'bar', steel: 'steel', rope: 'rope', ball: 'weight' }, TITLE = { road: '길', wood: '나무', steel: '쇠', rope: '줄', ball: '쇠공' }, THICK = { wood: .17, steel: .19, rope: .11, road: .2 };
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const NO = { short: '너무 짧아요', land: '땅속에는 놓을 수 없어요', clear: '배가 지나갈 자리예요', high: '더 높이는 놓을 수 없어요', twin: '이미 막대가 있는 자리예요', money: '예산이 모자라요. 지우개로 덜어 내세요' };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const pic = (n, w) => { const i = el('img'); i.src = here(`img/${n}.webp`); i.alt = ''; i.draggable = false; if (w) i.style.width = w + 'px'; return i; };
const css = (path, k) => new Promise(ok => { if (document.querySelector(`link[data-${k}]`)) return ok(); const l = el('link'); l.rel = 'stylesheet'; l.href = here(path); l.dataset[k] = 1; l.onload = l.onerror = ok; document.head.append(l); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), copy = d => JSON.parse(JSON.stringify(d)), r2 = v => Math.round(v * 100) / 100;
// 돈 1은 1만 원으로 보여 준다
const won = v => { const c = Math.max(0, Math.round(v * 10)), m = Math.floor(c / 10), k = c % 10; return (m || !k ? m + '만' : '') + (k ? (m ? ' ' : '') + k + '천' : '') + ' 원'; };
const MODE = { add: '고치기', cut: '빼기', move: '옮기기', swap: '바꾸기' };
const count = (d, m) => d.filter(b => b[4] === m).length, slant = d => d.filter(b => { const a = Math.abs(Math.atan2(b[3] - b[1], b[2] - b[0])) % (Math.PI / 2); return b[4] !== 'rope' && b[4] !== 'ball' && a > .15 && a < Math.PI / 2 - .15; }).length;

export async function mount(root, ctx) {
  await css('../01/game.css', 'g1'); await css('game.css', 'g3');
  const img = {}; // 와이파이가 끊겨 그림을 못 받으면 두 번 더 받아 보고, 그래도 안 되면 빈 그림으로 두어 게임이 멈추지 않게 한다
  const load = (n, t = 0) => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { if (t < 2) return setTimeout(() => ok(load(n, t + 1)), 600 * (t + 1)); const c = el('canvas'); c.width = 600; c.height = 400; ok(c); }; i.src = here(`img/${n}.webp`) + (t ? '?' + t : ''); });
  await Promise.all(NAMES.map(async n => { img[n] = await load(n); }));
  const ALL = LEVELS, flip = !ctx.teacher && +String(ctx.seed || '').slice(-1) % 2 ? -1 : 1; // 학번 홀짝으로 좌우가 뒤집혀 보인다(계산은 같음)
  let level = ALL.find(l => !ctx.data.stages[l.id]?.ok) || ALL[0], map = null, end = null, card = null, dead = false, raf;
  const box = el('div', 'g1 g3'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');

  // 소리: 기본은 끔
  let sound = ctx.store.get('sound', false), ac;
  const tone = (f, at = 0, dur = .15, wave = 'triangle', vol = .15, to) => { if (!sound) return; try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {} };
  const speaker = el('button', 'ico');
  const icon = () => { speaker.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h3.5L12 5v14l-4.5-4H4z${sound ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' : 'M16 9.5l5 5M21 9.5l-5 5'}"/></svg>`; speaker.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); };
  speaker.onclick = () => { sound = !sound; ctx.store.set('sound', sound); icon(); tone(660); }; icon();

  const hud = el('div', 'got'); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`; hud.append(x); }
  const tip = el('span'), hint = el('div', 'hint', tip), whyText = el('span'), why = el('div', 'why', whyText);
  const help = scenes(img), ask = el('button', 'ico q', '?'); ask.setAttribute('aria-label', '설명 다시 보기'); ask.hidden = true;
  const closeHelp = () => { card?.remove(); card = null; };
  const showHelp = () => { closeHelp(); card = helpCard(box, { ...help[level.no](), onClose: never => { if (never) ctx.store.set('help-' + level.id, 'off'); card = null; intro(); } }); };
  // 시작 장면: 1단계는 막대 놓는 시범과 출발 단추, 모든 단계에서 무엇을 하면 성공이고 별을 받는지. 처음 한 번만 나오고 ? 에서 다시 본다
  let story = null;
  const starWay = () => { const l = level; return [l.mode === 'cut' ? `막대를 ${l.best}개 빼면` : l.best ? `${{ hang: '쇠공을', swap: '쇠를' }[l.mode] || '막대를'} ${l.best}개만 쓰면` : `예산을 ${won(l.save)} 남기면`, l.reverse ? '트럭을 한가운데에서 빠뜨리면' : '더 센 손님까지 버티면'].map(t => `<i>★</i> ${t} 별 하나 더`).join('<br>'); };
  const shut = () => { if (!story) return; const s = story; story = null; s.card.close(); bars = s.bars; box.classList.remove('telling', 'lit'); };
  function startStory() { closeHelp(); closeTips(); shut(); const S = [...(level.demo ? [['drag', '동그란 이음매에서 손가락으로 끌면 막대가 생겨요', '막대가 길수록 돈이 많이 들어요'], ['go', '다 지었으면 출발 단추를 누르세요', '무너져도 괜찮아요. 몇 번이든 고칠 수 있어요']] : []), ['goal', GOALS[level.no], starWay()]];
    story = { f: '', t: 0, bars }; box.classList.add('telling'); why.hidden = true; say(''); story.card = storyCard(box, { scenes: S.map(([, text, small]) => ({ text, small })), onStep: k => { story.f = S[k][0]; story.t = 0; bars = story.f === 'drag' ? [] : story.bars; changed(true); box.classList.toggle('lit', story.f === 'go'); box.querySelector('.story').classList.toggle('low', story.f !== 'go'); }, onEnd: () => { ctx.store.set('intro-' + level.id, 1); shut(); changed(true); say(''); } }); }
  const intro = () => { if (!map && !story && !ctx.data.stages[level.id]?.ok && !ctx.store.get('intro-' + level.id, 0)) startStory(); };
  ask.onclick = () => { if (map || end || story || demo || phase !== 'build') return; if (!help[level.no]) return startStory(); showHelp(); card.querySelector('label').remove(); card.querySelector('button').textContent = '닫기'; const a = el('button', 'again', '처음 장면 다시 보기'); a.onclick = e => { e.stopPropagation(); startStory(); }; card.querySelector('.help-foot').prepend(a); };

  // 아래: 남은 돈, 재료(한 칸 값), 이음매 옮기기, 지우개, 되돌리기
  const slots = el('div', 'slots'), left = el('b'), name = el('span'), rest = el('i', 'rest'), use = el('i', 'use'), goal = el('i', 'goal'), coins = el('div', 'purse', el('div', '', name, left), el('div', 'bar', el('i', 'track', rest, use), goal), slots), num = {}, cnt = {}, tools = {};
  for (const m of ['road', 'wood', 'steel', 'rope', 'ball']) { num[m] = el('small'); cnt[m] = el('em', 'cnt'); tools[m] = el('button', 'part', pic(KIND[m], m === 'ball' ? 20 : 54), num[m], cnt[m]); tools[m].onclick = () => { pick(m); if (phase === 'build' && MAT[m].cost && !level.mode) say(`${TITLE[m]} 막대는 1칸에 ${won(MAT[m].cost)}이에요. 길수록 비싸요`.replace('줄 막대는', '줄은')); }; }
  Object.assign(tools, { move: el('button', 'tool', pic('move')), erase: el('button', 'tool', pic('erase')), undo: el('button', 'tool', pic('undo')), clear: el('button', 'clear', el('span', '', '전체'), el('span', '', '지우기')) });
  for (const [k, n] of Object.entries({ ...TITLE, move: '이음매 옮기기', erase: '지우개', undo: '되돌리기', clear: '전체 지우기' })) tools[k].setAttribute('aria-label', n);
  const tray = el('div', 'tray', coins, ...Object.values(tools)), go = el('button', 'go', pic('go'), el('span', '', '출발')); go.setAttribute('aria-label', '출발');
  for (const [k, n] of [['move', '옮기기'], ['erase', '지우개'], ['undo', '되돌리기']]) tools[k].append(el('span', '', n));
  let tool = 'wood';
  const pick = t => { tool = t; for (const k in tools) if (k !== 'undo' && k !== 'clear') tools[k].classList.toggle('on', k === t); };
  tools.move.onclick = () => { pick(tool === 'move' && level.mode !== 'move' ? level.mats[0] : 'move'); if (tool === 'move') say('이음매를 끌어 옮기세요'); }; tools.erase.onclick = () => { pick(tool === 'erase' && level.mode !== 'cut' ? level.mats[0] : 'erase'); if (tool === 'erase') say('지울 막대를 누르세요'); };
  tools.undo.onclick = () => { if (!past.length || phase !== 'build' || press) return; bars = past.pop(); changed(); tone(300, 0, .08); };
  tools.clear.onclick = () => { if (phase !== 'build' || press) return; const s = level.start || []; if (String(bars) === String(s)) return; edit(() => { bars = copy(s); }); pick(HOME()); say(s.length ? '처음 모양으로 돌아왔어요. 되돌리기를 누르면 되살아나요' : '모두 지웠어요. 되돌리기를 누르면 되살아나요'); tone(200, 0, .2, 'triangle', .2, 110); };
  const HOME = () => ({ cut: 'erase', move: 'move', swap: 'swap' }[level.mode] || (level.own ? 'road' : level.mats[0]));
  // 힌트: 처음부터 볼 수 있다. 본 힌트는 단계 기록에 남아 새로고침해도 점수가 깎인다
  const bulb = el('button', 'ico lamp'); bulb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5"/></svg>'; bulb.setAttribute('aria-label', '힌트 보기');
  // 본 힌트 수는 기기와 서버 기록에 함께 남아, 다른 태블릿으로 옮겨도 점수가 깎인다
  const hints = id => Math.max(ctx.store.get('hint-' + id, 0), ctx.data.stats?.h?.[id] || 0);
  let seen = 0, tips = null; const cutoff = (pt, n = seen) => pt ? Math.max(5, pt - CUT[n]) : 0;
  const closeTips = () => { tips?.remove(); tips = null; box.classList.remove('tipping'); };
  // 힌트는 맨 위 가운데(지금 할 일이 있던 자리)에 노란 띠로 한 번에 하나만 보여 주어 판을 가리지 않는다. 번호를 누르면 본 힌트를 다시 보고, 띠를 켠 채로도 판을 만질 수 있다
  const hintText = n => { const H = HINTS[level.no], t = [, H.say, H.ta || '노란 동그라미 자리에 이음매를 만들어 보세요', H.tb || '흐린 선을 따라 지어 보세요'][n]; return side(n === 3 && ![1, 2, 3, 16, 22].includes(level.no) ? t + '. 별 3개는 더 고민해야 해요' : t); };
  function showTips(k = Math.max(seen, 1)) {
    why.hidden = true; closeTips(); const born = performance.now(), kind = ['별은 안 깎여요', { cut: '빼도 되는 막대', hang: '쇠공을 매달 만한 다섯 곳', swap: '힘든 막대 다섯 개' }[level.mode] || '이음매 자리', { cut: '빼야 할 막대 모두', hang: '쇠공을 매달 세 곳', swap: '답이 들어 있는 막대 두 개', move: '이음매를 옮긴 모양' }[level.mode] || '본보기 다리 모양'][k - 1], tabs = [1, 2, 3].map(i => { const b = el('button', `no${i === k ? ' on' : ''}`, String(i)); b.disabled = i > seen + 1; b.setAttribute('aria-label', `힌트 ${i}`); b.onclick = () => showTips(i); return b; });
    const go = k > seen && el('button', 'see', `힌트 ${k} 보기 (-${CUT[k] - CUT[seen]}점)`); if (go) go.onclick = () => { if (performance.now() - born < 450) return; seen = k; ctx.store.set('hint-' + level.id, seen); showTips(k); };
    tips = el('div', 'tips', el('b', '', '힌트'), ...tabs, go ? el('div', '', el('p', '', kind), go) : el('p', '', hintText(k))); box.append(tips); box.classList.add('tipping');
    const a = box.getBoundingClientRect(), b = back.getBoundingClientRect(), c = bulb.getBoundingClientRect(), x = c.left - b.right < 420 && b.width > 130 ? b.left + 42 : b.right + 10; tips.style.left = x - a.left + 'px'; tips.style.right = a.right - c.left + 8 + 'px'; // 단계 이름이 길면 화살표만 남기고 덮는다
  }
  bulb.onclick = () => { if (tips) return closeTips(); if (map || end || card || phase !== 'build' || demo) return; showTips(); };
  go.onclick = () => begin();
  box.append(cv, el('div', 'top', back, speaker, ask, bulb), hud, hint, why, tray, go); root.append(box);

  // 저사양 태블릿을 위해 그리는 점은 400만 개까지만
  let most = 2, slowest = [0, 0], ratio = 1, vw = 1, vh = 1, S = 100, X0 = 0, Y0 = 0, scene = null;
  const X = x => X0 + flip * x * S, Y = y => Y0 - y * S, P = (x, y) => [X(x), Y(y)];
  const fit = () => { vw = box.clientWidth || 1; vh = box.clientHeight || 1; ratio = Math.min(devicePixelRatio || 1, most, Math.max(1, Math.sqrt(4e6 / (vw * vh)))); cv.width = vw * ratio; cv.height = vh * ratio; g.imageSmoothingQuality = 'high';
    const [a, b, c, d] = level.view, top = Math.max(50, vh * .1); const T = vh < 500 ? 66 : 84, lo = Math.min(0, ...level.anchors.map(p => p[1])); /* 땅에 붙이는 자리는 아래 단추에 가리지 않게 */ S = Math.min(vw / (c - a), (vh - top) / (d - b), (vh - top - T) / (d - lo)); X0 = vw / 2 - flip * (a + c) / 2 * S; Y0 = top + d * S + Math.max(0, (vh - top - (d - b) * S) * .35); Y0 = Math.min(Y0, vh - T + lo * S); paint(); };
  addEventListener('resize', fit);

  // 움직이지 않는 배경(하늘, 절벽, 물)은 한 번만 그려 둔다
  function paint() {
    scene = el('canvas'); scene.width = cv.width; scene.height = cv.height; const q = scene.getContext('2d'); q.scale(ratio, ratio); q.imageSmoothingQuality = 'high';
    const im = img['sky' + level.z]; if (level.art) { const k = Math.max(vw / im.width, vh / (im.height * (1 - LINE[level.z] - .03))); q.drawImage(im, (vw - im.width * k) / 2, vh - im.height * (1 - LINE[level.z] - .03) * k, im.width * k, im.height * k); }
    else { const Y0 = Y(level.floor), k = Math.max(vw / im.width, (Y0 + S * .12) / (im.height * (1 - LINE[level.z])), (vh - Y0) / (im.height * LINE[level.z])); q.drawImage(im, (vw - im.width * k) / 2, Y0 + S * .12 - im.height * (1 - LINE[level.z]) * k, im.width * k, im.height * k); }
    if (level.pole) { const [x, y] = level.pole, t = img.rockwall, w = S * .5, h = Y(level.floor) - Y(y); q.save(); q.beginPath(); q.roundRect(X(x) - w / 2, Y(y) + S * .08, w, h, [S * .16, S * .16, 0, 0]); q.clip(); q.drawImage(t, 300, 130, 150, 150 * h / w, X(x) - w / 2, Y(y), w, h); q.restore(); }
    if (!level.art) { if (!level.pole) for (const a of level.anchors) q.drawImage(img.stone, X(a[0]) - S * .27, Y(a[1]) - S * .07, S * .54, S * .54 * img.stone.height / img.stone.width); return; }
    // 절벽은 넓은 벽 그림 한 장이다(E 옆면 자리, G 풀 윗면 자리). 벽보다 넓거나 깊으면 되접어 잇는다
    const t = img[level.art + 'wall'], k = S / 168, E = 1472, G = 64, IN = 1390, LOW = 130;
    const wall = (x, y, sw, tall) => { const draw = (sy, sh, dy, up) => { q.save(); q.translate(x, dy); if (up) { q.translate(0, sh * k); q.scale(1, -1); } q.drawImage(t, 0, sy, sw, sh, 0, 0, sw * k + .7, sh * k + .7); q.restore(); }; draw(0, t.height, y); for (let v = y + t.height * k - .7, j = 1; v < tall; v += (t.height - LOW) * k - .7, j++) draw(LOW, t.height - LOW, v, j % 2); };
    const cliff = (face, topY, dir) => { q.save(); q.translate(face, topY); q.scale(dir, 1); const wide = dir > 0 ? face : vw - face, tall = vh - topY; wall(-E * k, -G * k, t.width, tall);
      for (let x = -E * k, i = 1; x > -wide; x -= IN * k, i++) { q.save(); q.translate(x + .7, 0); if (i % 2) q.scale(-1, 1); wall(i % 2 ? 0 : -IN * k, -G * k, IN, tall); q.restore(); }
      q.restore(); };
    const clip = (a, b, f) => { q.save(); q.beginPath(); q.rect(Math.min(X(a), X(b)), 0, Math.abs(X(b) - X(a)), vh); q.clip(); f(); q.restore(); }, bed = level.land.find(l => l[0] === level.x0 && l[2] === level.x1);
    if (bed) clip(level.x0, level.x1, () => { const l = Math.min(X(level.x0), X(level.x1)), top = Y(bed[3]) - S * .1; for (let x = l, i = 0; x < l + (level.x1 - level.x0) * S; x += IN * k - .7, i++) { q.save(); q.translate(i % 2 ? x + IN * k : x, top); if (i % 2) q.scale(-1, 1); wall(0, -20 * k, IN, vh - top); q.restore(); } });
    for (const [a, b, y] of level.isle || []) { const m = (a + b) / 2, thin = b - a < .8; q.save(); if (thin) { q.beginPath(); q.rect(0, Y(y) - S * .29, vw, vh); q.clip(); } clip(m - .01, b + .3, () => cliff(X(b), Y(y) - S * .1, flip)); clip(a - .3, m + .01, () => cliff(X(a), Y(y) - S * .1, -flip)); q.restore(); } // 가는 기둥은 잘린 풀끝이 남지 않게
    const h = level.land[0][3], up = y => y > 0 ? 0 : S * .1; cliff(X(0), Y(h) - up(h), flip); if (level.land[1] && level.x1) { const y = level.land[1][3]; cliff(X(level.x1), Y(y) - up(y), -flip); }
    if (level.cave != null) { const y = level.cave < 0 ? level.cave : 0, both = level.cave !== 1, tall = y ? .85 : 1.15; for (const [a, d] of both ? [[0, -1], [level.x1, 1]] : [[0, -1]]) { const w = 2.1, l = Math.min(X(a + d * w), X(a - d * .02)), c = flip * d < 0 ? [S * .42, 0, 0, 0] : [0, S * .42, 0, 0]; q.fillStyle = '#3b3f4a'; q.beginPath(); q.roundRect(l, Y(y + tall), (w + .02) * S, (tall + .05) * S, c); q.fill(); q.fillStyle = '#6b6f78'; q.fillRect(l, Y(y) - S * .1, (w + .02) * S, S * .2); } }
  }

  let shout = null, bars = [], past = [], phase = 'build', sim, acc = 0, last = 0, clock = 0, jig = 0, press = null, probe = { heat: [], ok: false }, weak = null, bits = [], puffs = [], slow = 1, stop = 0, leaves = 0, told, saved, before = null, dots = [], cheerT = 0, look = 0; // look: 처음 통과했을 때 잠깐 멈추고 막대가 받은 힘을 색으로 보여 준다
  // 좌우가 뒤집혀 보이는 학생에게는 글의 왼쪽·오른쪽도 바꾼다
  const side = t => flip < 0 ? t.replace(/왼쪽|오른쪽/g, w => w === '왼쪽' ? '오른쪽' : '왼쪽') : t;
  // 짓는 동안에는 안내 줄이 비지 않고 지금 할 일을 보여 준다
  const todo = () => phase !== 'build' || demo || story || !why.hidden ? '' : String(bars) !== String(level.start || []) && ready(level, bars) && probe.ok ? '다 지었으면 아래쪽 출발 단추를 누르세요' : level.tip; let own = false;
  const say = t => { if (t) closeTips(); own = !t; t ||= todo(); tip.textContent = side(t); hint.hidden = !t; };
  const fine = (l, d) => { if (!Array.isArray(d) || !d.every(b => Array.isArray(b) && b.length === 5)) return false; const S = l.start; if (l.mode === 'cut') return d.every(b => S.some(e => String(e) === String(b))); if (l.mode === 'swap') return d.length === S.length && d.every((b, i) => String(b.slice(0, 4)) === String(S[i].slice(0, 4))) && count(d, 'steel') <= l.swap; if (l.mode === 'move') return d.length === S.length && spent(d) <= l.money + .01; return spent(d) <= l.money + .2 && !d.some((b, i) => !l.mats.includes(b[4]) || !['', 'twin', 'short'].includes(refuse(l, d.slice(0, i), b))); }; // 막대를 나누면 자리가 조금 어긋나 '겹침'으로 볼 수 있으므로 그것으로는 버리지 않는다
  function enter(l = level) { // 지은 다리는 기기에 남아 있어 새로고침해도 이어서 고친다
    level = l; map?.remove(); map = null; end?.remove(); end = null; bars = ctx.store.get('bridge-' + l.id, null); if (!fine(l, bars)) bars = copy(l.start || []);
    past = []; weak = null; before = ctx.store.get('fail-' + l.id, null); back.textContent = `${l.no}단계 ${l.n}`; for (const m in KIND) tools[m].style.display = l.mats.includes(m) && !['cut', 'move', 'swap'].includes(l.mode) ? '' : 'none'; tools.move.style.display = ['cut', 'swap', 'hang'].includes(l.mode) ? 'none' : ''; tools.erase.style.display = l.mode === 'move' || l.mode === 'swap' ? 'none' : '';
    seen = hints(l.id); closeTips(); bulb.hidden = !HINTS[l.no]; ask.hidden = false; shut(); pick(HOME()); tools.clear.replaceChildren(...(l.start ? ['처음', '모양'] : ['전체', '지우기']).map(t => el('span', '', t))); fit(); build(); prop = null; demo = 0; say(l.tip); why.hidden = true; if (help[l.no] && ctx.store.get('help-' + l.id, 0) !== 'off') showHelp(); else if (!showDemo()) intro();
  }
  function build() { phase = 'build'; sim = null; bits = []; puffs = []; slow = 1; stop = 0; look = 0; cheerT = 0; press = null; box.classList.remove('shake'); changed(true); }
  // 예산 막대: 남은 만큼 차 있고, 별 자리 아래로 내려가면 별이 꺼진다. 끄는 동안에는 쓸 만큼이 깜빡인다
  function gauge(cost = 0) {
    const md = level.mode, u = used(level, bars), few = ['add', 'swap', 'hang'].includes(md); let v, all, mark, text, ok; name.textContent = md === 'cut' ? '뺀 막대' : md === 'add' ? '남은 막대' : md === 'swap' ? '바꿀 수 있는 쇠' : md === 'hang' ? '남은 쇠공' : '예산';
    if (md === 'cut') { v = u; all = level.best; mark = all; text = `${u} / ${level.cut}개`; ok = u >= level.best; } else if (few) { all = level.max?.wood || level.max?.ball || level.swap; v = all - u; mark = all - level.best; text = `${v}개`; ok = u <= level.best; } else { all = level.money; v = all - spent(bars); mark = level.save; text = won(v - cost); ok = v - cost >= mark - 1e-6; }
    const pc = x => clamp(x / all, 0, 1) * 100 + '%'; left.textContent = text; rest.style.width = pc(v - cost); use.style.left = pc(v - cost); use.style.width = pc(cost); goal.style.left = pc(mark); goal.textContent = '★'; goal.classList.toggle('lit', ok); coins.classList.toggle('low', !md && v < MIN);
    // 몇 개 안 되는 막대는 그림으로 센다. 별이 붙은 막대를 남기면 별
    coins.classList.toggle('few', few); coins.classList.toggle('balls', md === 'hang'); if (few) { left.textContent = ''; slots.replaceChildren(...Array.from({ length: all }, (_, i) => { const x = el('i', i < v ? '' : 'gone', pic(md === 'swap' ? 'steel' : md === 'hang' ? 'weight' : 'bar')); if (i < mark) x.append(el('b', ok ? 'lit' : '', '★')); return x; })); }
  }
  const edit = f => { past.push(copy(bars)); if (past.length > 200) past.shift(); f(); changed(); };
  function changed(keep) { // 바뀔 때마다 가만히 세워 두고 제 무게를 버티는지 재어, 처지는 모습을 그대로 보여 준다
    if (!keep) { if (weak) say(''); weak = null; why.hidden = true; ctx.store.set('bridge-' + level.id, bars); }
    const on = linked(level, bars), m = new Map(); for (const a of level.anchors) m.set(key(...a), { x: a[0], y: a[1], land: 1 }); for (const a of level.goal || []) if (!m.has(key(...a))) m.set(key(...a), { x: a[0], y: a[1], goal: 1 }); for (const b of [...level.base, ...bars]) for (const i of [0, 2]) { const k = key(b[i], b[i + 1]); if (!m.has(k)) m.set(k, { x: b[i], y: b[i + 1], own: !level.base.includes(b) }); } dots = [...m.values()];
    probe = { loose: bars.map(b => !on(b)), heat: [], ok: false }; const s = new Sim(level, bars, { quiet: true }); while (s.t < 1.4 && s.sag < .3) s.step(); probe.ok = s.sag < .2; if (probe.ok) { probe.sim = s; probe.heat = s.bars.map(b => b.now); }
    if (own) say(''); gauge(); tools.undo.style.opacity = past.length ? 1 : .45; tools.clear.style.opacity = String(bars) === String(level.start || []) ? .6 : 1; go.style.opacity = ready(level, bars) ? '' : .45;
    for (const k of level.mats) { const mx = level.max?.[k], n = mx - count(bars, k), cost = MAT[k].cost; cnt[k].hidden = !mx; cnt[k].textContent = `×${n}`; num[k].textContent = level.mode === 'add' || k === 'ball' ? TITLE[k] : cost ? won(cost) : '공짜'; tools[k].classList.toggle('none', !!mx && n <= 0); }
  }

  // 짓기: 이음매에서 원하는 곳으로 끌어 놓는다. 가까운 이음매에는 저절로 붙고, 막대 중간에 닿으면 거기에 이음매가 생긴다
  const near = (x, y, r, f = () => 1) => { let b = null, m = r; for (const d of dots) { if (!f(d)) continue; const e = Math.hypot(d.x - x, d.y - y); if (e < m) { m = e; b = d; } } return b; };
  const grab = () => Math.max(.3, 22 / S);
  const barAt = (x, y, r, f = () => 1) => { let best = null, m = r; bars.forEach((b, i) => { if (b[4] === 'ball' || !f(b)) return; const l = len(b), ux = (b[2] - b[0]) / l, uy = (b[3] - b[1]) / l, t = clamp((x - b[0]) * ux + (y - b[1]) * uy, 0, l), px = b[0] + ux * t, py = b[1] + uy * t, d = Math.hypot(px - x, py - y); if (d < m) { m = d; best = { i, t, l, x: r2(px), y: r2(py) }; } }); return best; };
  const midway = (x, y, r) => { const h = barAt(x, y, r, b => b[4] !== 'rope'); return h && h.t > MIN && h.l - h.t > MIN ? h : null; };
  const cut = (list, h) => { const b = list[h.i]; return [...list.slice(0, h.i), [b[0], b[1], h.x, h.y, b[4]], [h.x, h.y, b[2], b[3], b[4]], ...list.slice(h.i + 1)]; };
  function aim() { // 지금 손가락이 가리키는 막대. 손가락에 가리지 않게 끝을 조금 위에 둔다
    const f = press.from, d = Math.hypot(press.px - press.sx, press.py - press.sy), up = press.touch ? Math.min(46, d * .45) : 0; let x = flip * (press.px - X0) / S, y = (Y0 - press.py + up) / S;
    const m = MAT[tool], rest = m.cost ? (level.money - spent(bars)) / m.cost : 99, max = Math.min(m.max, rest); let L = Math.hypot(x - f.x, y - f.y), hit = near(x, y, grab() * .8, e => e !== f && (e.x !== f.x || e.y !== f.y) && Math.hypot(e.x - f.x, e.y - f.y) <= max + .01), mid = null;
    if (hit) { x = hit.x; y = hit.y; } else { mid = midway(x, y, .16); if (mid && Math.hypot(mid.x - f.x, mid.y - f.y) <= max && Math.hypot(mid.x - f.x, mid.y - f.y) >= MIN && (!f.cut || f.cut.i !== mid.i)) { x = mid.x; y = mid.y; } else { mid = null; L = Math.hypot(x - f.x, y - f.y) || 1e-6; let a = Math.atan2(y - f.y, x - f.x); const q = Math.round(a / (Math.PI / 4)) * Math.PI / 4; if (Math.abs(a - q) < .07) a = q; L = Math.min(L, max); x = f.x + Math.cos(a) * L; y = f.y + Math.sin(a) * L; x = (x > f.x ? Math.floor : Math.ceil)(x * 20 + (x > f.x ? 1e-6 : -1e-6)) / 20; y = (y > f.y ? Math.floor : Math.ceil)(y * 20 + (y > f.y ? 1e-6 : -1e-6)) / 20; if (Math.abs(x - f.x) < .026) x = f.x; if (Math.abs(y - f.y) < .026) y = f.y; } }
    let base = bars; if (mid) base = cut(base, mid); if (f.cut) { const h = midway(f.x, f.y, .05); if (h) base = cut(base, h); }
    const b = [f.x, f.y, r2(x), r2(y), tool], bad = rest < MIN ? 'money' : refuse(level, base, b); return { b, bad, base, far: L };
  }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, world = (x, y) => [flip * (x - X0) / S, (Y0 - y) / S];
  const swap = (x, y) => { const h = barAt(x, y, Math.max(.2, 18 / S)); if (!h) return; const on = bars[h.i][4] === 'steel'; if (!on && count(bars, 'steel') >= level.swap) return say(`쇠는 ${level.swap}개까지예요. 바꾼 막대를 누르면 되돌아와요`); edit(() => { bars[h.i][4] = on ? 'wood' : 'steel'; }); say(''); tone(on ? 260 : 520, 0, .12); };
  const hang = (x, y) => { const d = near(x, y, grab() * 1.4); if (!d) return say('이음매를 누르면 쇠공이 달려요'); const i = bars.findIndex(b => b[4] === 'ball' && b[0] === d.x && b[1] === d.y), b = [d.x, d.y, d.x, d.y, 'ball']; if (i >= 0) { edit(() => bars.splice(i, 1)); return; } const bad = refuse(level, bars, b); if (bad) return say(`쇠공은 ${level.max.ball}개까지예요`); edit(() => bars.push(b)); say(''); tone(180, 0, .15); };
  const wipe = (x, y) => { const n = bars.findIndex(b => b[4] === 'ball' && Math.hypot(b[0] - x, b[1] - .3 - y) < .25); if (n >= 0) return edit(() => bars.splice(n, 1)); const h = barAt(x, y, Math.max(.16, 14 / S)); if (h) { edit(() => bars.splice(h.i, 1)); tone(240, 0, .1, 'triangle', .15, 140); jig = Math.min(1.4, jig + .5); } };
  cv.onpointerdown = e => { if (map || end || card || story) return; e.preventDefault(); if (demo) { if (sim.fail) endDemo(); return; } if (look > 0) { look = 0; return; } if (phase === 'crash') { if (stop > .8) retry(); return; } if (phase !== 'build' || press) return;
    const [x, y] = at(e), [a, b] = world(x, y); try { cv.setPointerCapture(e.pointerId); } catch {} press = { id: e.pointerId, px: x, py: y, sx: x, sy: y, touch: e.pointerType !== 'mouse', from: null };
    if (tool === 'erase') return wipe(a, b); if (tool === 'swap') return swap(a, b); if (tool === 'ball') return hang(a, b);
    if (tool === 'move') { const d = near(a, b, grab() * 1.3, d => d.own && !d.land); if (d) { press.node = d; past.push(copy(bars)); } else say('직접 만든 이음매만 옮길 수 있어요'); return; }
    press.from = near(a, b, grab() * 1.25); if (!press.from) { const h = midway(a, b, grab()); if (h) press.from = { x: h.x, y: h.y, cut: h }; else say('동그란 이음매에서 끌어 주세요'); } };
  cv.onpointermove = e => { if (!press || press.id !== e.pointerId) return; const [x, y] = at(e);
    if (tool === 'erase' && level.mode !== 'cut') { const n = Math.ceil(Math.hypot(x - press.px, y - press.py) / 10) || 1; for (let i = 1; i <= n; i++) wipe(...world(press.px + (x - press.px) * i / n, press.py + (y - press.py) * i / n)); }
    press.px = x; press.py = y; if (press.node) shift(); else if (press.from && MAT[tool]?.cost && Math.hypot(x - press.sx, y - press.sy) > 8) { const t = aim(); gauge(len(t.b) * MAT[tool].cost); } };
  function shift() { // 이음매 옮기기: 붙은 막대가 모두 놓을 수 있는 자리일 때만 따라온다
    const d = press.node, [a, b] = world(press.px, press.py - (press.touch ? Math.min(40, Math.hypot(press.px - press.sx, press.py - press.sy) * .4) : 0)), x = Math.round(a * 20) / 20, y = Math.round(b * 20) / 20; if (x === d.x && y === d.y || dots.some(e => e !== d && Math.hypot(e.x - x, e.y - y) < .2)) return;
    const k = key(d.x, d.y), next = bars.map(e => { const c = [...e]; for (const i of [0, 2]) if (key(c[i], c[i + 1]) === k) { c[i] = x; c[i + 1] = y; } return c; }), mine = (e, i) => e.some((v, j) => v !== bars[i][j]);
    if (spent(next) > level.money + 1e-6 || next.some((e, i) => mine(e, i) && refuse(level.max ? { ...level, max: null } : level, next.filter((_, j) => j !== i), e))) return; bars = next; d.x = x; d.y = y; press.moved = 1; }
  const lift = e => { if (!press || e.pointerId !== press.id) return; const p = press;
    if (p.node) { press = null; if (!p.moved) past.pop(); changed(); return; }
    if (p.from && MAT[tool]?.max && Math.hypot(p.px - p.sx, p.py - p.sy) > 14 && e.type === 'pointerup') { const t = aim(); press = null; if (t.bad) { say(t.bad === 'count' ? `${level.max[tool]}개까지만 놓을 수 있어요` : NO[t.bad] || ''); tone(150, 0, .12, 'square', .06); } else { edit(() => { bars = [...t.base, t.b]; }); jig = 1; tone(330 + t.b[3] * 60, 0, .09, 'triangle', .2); say(''); } }
    press = null; gauge(); };
  cv.onpointerup = cv.onpointercancel = cv.onlostpointercapture = lift; cv.oncontextmenu = e => e.preventDefault();

  // 출발
  // 1단계: 처음 들어오면 빈 길이 꺼지는 모습을 먼저 보여 준다(기록하지 않음)
  let demo = 0, prop = null;
  const showDemo = () => { if (!level.demo || bars.length || ctx.data.stages[level.id]?.ok || phase !== 'build') return false; begin(); saved = true; demo = 1; say('버스가 건널 수 있을까요?'); return true; };
  const endDemo = () => { demo = 0; build(); say(level.tip); intro(); };
  // 두 번 실패하면 가장 많이 처진 이음매를 알려 준다
  function propAt() { if (level.x1 == null || level.bin || level.own || level.reverse != null || (fails[level.id] || 0) < 2) return null; const t = new Sim(level, bars); t.run(); let b = null, m = .15; for (const r of t.roads) for (const i of [r.a, r.c]) { const n = t.N[i]; if (n.fix || n.slide) continue; const d = n.y0 - n.y; if (d > m) { m = d; b = [n.x0, n.y0]; } } return b; }
  const fails = {};
  function begin() { if (map || end || card || story || phase !== 'build' || press) return; closeTips(); if (!ready(level, bars)) return say(`막대를 ${level.cut - used(level, bars)}개 더 빼세요`); phase = 'run'; weak = null; why.hidden = true; say(''); look = 0; sim = new Sim(level, bars); acc = 0; told = 0; saved = false; slow = 1; stop = 0; jig = 0; bits = []; puffs = []; cheerT = 0; shout = null; box.classList.add('shake'); tone(220, 0, .25, 'triangle', .2, 330); }
  function retry() { if (phase !== 'crash') return; build(); say(prop ? '화살표가 있는 곳을 받쳐 보세요' : weak ? '동그라미 친 막대가 가장 먼저 부러졌어요' : ''); }
  const spark = (n, x, y, w, life, o = {}) => puffs.push({ n, x, y, w, life, max: life, vx: 0, vy: 0, a: 0, ...o });
  function events() {
    for (const e of sim.ev.splice(0)) {
      if (e[0] === 'break') { const b = e[1], A = sim.N[b.a], B = sim.N[b.c], a = Math.atan2(B.y - A.y, B.x - A.x), x = (A.x + B.x) / 2, y = (A.y + B.y) / 2; tone(190, 0, .22, 'sawtooth', .2, 60); for (const s of [-1, 1]) bits.push({ t: b.type, L: b.L, x: x + Math.cos(a) * s * b.L / 4, y: y + Math.sin(a) * s * b.L / 4, a, va: -s * 2.2, vx: clamp((A.vx + B.vx) / 2, -2, 2) * .5 + s * .4, vy: clamp((A.vy + B.vy) / 2, -3, 1) * .6 + .6, s }); if (!told) { told = 1; slow = .25; } }
      if (e[0] === 'fail') tone(120, 0, .6, 'sawtooth', .22, 40);
      if (e[0] === 'splash') { if (level.sea != null) spark('splash', e[1], level.sea + .5, 1.9, .8); else spark('dust', e[1], e[2] + .1, .4, .8, { vy: .5 }); tone(90, 0, .35, 'sine', .3, 45); }
      if (e[0] === 'dust') { if (level.sea == null) spark('dust', e[1], e[2] + .1, .2, .6, { vx: (Math.random() - .5) * 2, vy: .5 }); else if (Math.random() < .4) spark('splash', e[1], level.sea + .2, .8, .6); }
      if (e[0] === 'hit') { tone(150, 0, .2, 'sine', .35, 70); spark('dust', e[1], e[2], .12, .5, { vy: .6 }); }
      if (e[0] === 'land') { tone(140, 0, .18, 'sine', .3, 70); spark('dust', e[1], e[2] + .05, .2, .6, { vy: .4 }); }
      if (e[0] === 'fail' && sim.fail !== 'crossed') shout = { t: '으악!', life: 1.4 };
      if (e[0] === 'trap') { [392, 523, 784].forEach((f, i) => tone(f, .2 + i * .1, .18)); slow = .3; say('도둑 트럭을 잡았어요!'); }
      if (e[0] === 'pass') { [523, 659, 784].forEach((f, i) => tone(f, i * .1, .18)); look = 2.6; say(level.more || (level.loads[1].who ? '버텼어요! 무거운 몬스터가 와요' : '건넜어요! 더 무거운 손님이 와요')); cheerT = 1.8; }
    }
  }
  const because = () => { const f = sim.first, k = sim.fail, d = [...level.base, ...bars];
    if (k === 'crossed') return '도둑 트럭까지 건넜어요. 막대를 덜어 조금 더 약하게 지으세요'; if (k === 'short') return sim.flew && (sim.cars[sim.k]?.w[0].x || 0) > level.x1 - .6 ? '조금 모자랐어요. 길 끝을 더 높이거나 더 기울이세요' : '너무 일찍 떨어졌어요. 길 끝을 더 높고 가파르게 지으세요';
    if (level.bin) { const o = sim.balls.at(-1); return f?.bend ? '긴 막대의 가운데를 쳐서 부러졌어요. 막대를 짧게 이으세요' : o && o.y > level.low ? '쇠공이 멈췄어요. 길을 계속 내려가게 이으세요' : '쇠공이 중간에 빠졌어요. 빈 곳을 이으세요'; }
    if (k === 'miss') return f?.type === 'rope' ? '줄이 끊어졌어요. 줄을 더 엮어 충격을 나누세요' : f ? '단단한 나무는 충격에 부러져요. 늘어나는 줄로 받아 보세요' : '쇠공이 빠졌어요. 떨어질 자리를 살펴보세요';
    if (level.mode === 'hang') return !bars.length ? '쇠공을 달아야 균형이 잡혀요' : sim.N[sim.goal[0]].y > sim.N[sim.goal[0]].y0 ? '왼쪽이 너무 무거워서 넘어졌어요' : bars.every(b => b[1] >= 0) ? '무거운 것이 위에 있어서 넘어졌어요. 아래쪽에 달아 보세요' : '오른쪽으로 넘어졌어요. 쇠공 자리를 바꿔 보세요';
    if (level.pole) return '무게중심이 한쪽으로 쏠렸어요. 쇠공을 더 아래로 내려 달아 보세요';
    if (!bars.length) return level.own ? '길을 먼저 놓아 주세요' : '이대로는 버틸 수 없어요. 막대로 받쳐 주세요';
    if (level.own && k === 'fall' && !f) return '길이 끊긴 곳이 있어요. 길을 끝까지 이으세요';
    if (!slant(d) && !count(d, 'rope')) return '네모만 있어서 찌그러졌어요. 비스듬한 막대로 세모를 만드세요';
    if (k === 'steep' && !f) return `길이 너무 기울어 ${level.loads[0].who ? '몬스터가' : '차가'} 미끄러졌어요. ${level.own ? '더 완만하게 놓으세요' : '처진 곳을 받쳐 주세요'}`;
    if (!f) return level.loads[0].hop ? '출렁임이 점점 커졌어요. 처지지 않게 더 단단히 받쳐 주세요' : level.goal ? '옆으로 쓰러졌어요. 세모로 단단히 잡아 주세요' : '길이 꺾여 내려앉았어요. 세모로 받쳐 주세요';
    if (level.mode === 'cut') return '꼭 필요한 막대를 뺐어요. 동그라미 친 곳 둘레를 되돌려 보세요'; if (level.mode === 'swap') return '아직 나무인 막대가 먼저 부러졌어요. 어디가 가장 붉은지 보세요';
    if (level.mode === 'move') return '힘이 가장 센 곳이 얇아요. 가운데를 더 두껍게 옮겨 보세요';
    return f.bend ? '부딪친 막대가 부러졌어요. 줄로 먼저 막아 보세요' : f.type === 'road' ? '길이 먼저 부러졌어요. 막대를 더해 힘을 나누세요' : f.type === 'rope' ? '줄이 먼저 끊어졌어요. 줄을 더 세우거나 밑에서 받쳐 주세요' : f.push ? f.L > 1.3 ? '긴 막대가 눌려 꺾였어요. 더 짧게 나누어 보세요' : '막대가 눌려 꺾였어요. 옆에 세모를 더해 힘을 나누세요' : '막대가 당겨져 끊어졌어요. 구조를 더 두껍게 지어 보세요'; };
  function verdict() { const r = score(level, bars, sim); weak = sim.first?.at || null; record(r); if (sim.pass) { prop = null; return; } phase = 'crash'; fails[level.id] = (fails[level.id] || 0) + 1; prop = propAt(); whyText.textContent = side(because()); why.hidden = false; say(''); }
  // 첫 손님이 건넌 뒤에 나가거나 화면을 내리면 통과한 데까지는 남긴다(셋째 별은 없음)
  const keep = () => { if (phase !== 'run' || demo || saved || !sim.pass) return false; record(score(level, bars, sim)); return true; };
  // 생활기록부 자료는 실제로 한 일만: 성공한 다리에 쓴 방법과, 실패한 다리에서 바꾼 것
  const about = d => level.mode === 'hang' ? `쇠공 ${d.length}개${seen ? `, 힌트 ${seen}개 봄` : ''}` : `나무 ${count(d, 'wood')}개, 쇠 ${count(d, 'steel')}개, 줄 ${count(d, 'rope')}개(비스듬한 막대 ${slant(d)}개)${level.money < 99 ? `, 쓴 예산 ${won(Math.ceil(spent(d) - .001))}` : ''}${seen ? `, 힌트 ${seen}개 봄` : ''}`;
  const way = d => [level.mode === 'cut' && `필요 없는 부재 ${used(level, d)}개를 골라 덜어냄`, level.mode === 'swap' && `힘을 가장 많이 받는 부재 ${used(level, d)}개를 찾아 쇠로 바꿈`, level.mode === 'add' && `빠진 자리에 부재 ${d.length}개를 더해 고침`, level.mode === 'move' && '부재 수는 그대로 두고 이음매 자리만 옮겨 모양을 바꿈', level.way, count(d, 'ball') && `쇠공 ${count(d, 'ball')}개를 매달아 무게중심을 맞춤`, level.ship && !level.own && '아래를 비우고 길 위쪽에 구조를 세움', slant(d) && !level.mode && !level.bin && `비스듬한 부재 ${slant(d)}개로 힘을 나눔`, count(d, 'rope') && `줄 ${count(d, 'rope')}개의 당기는 힘으로 지탱함`, count(d, 'steel') && level.mode !== 'swap' && `단단한 쇠 부재 ${count(d, 'steel')}개를 섞어 씀`].filter(Boolean).join(', ');
  function change(d, b) { if (!b) return ''; const c = [], n = (k, x, y) => x !== y && c.push(`${k}를 ${x}개에서 ${y}개로 ${y > x ? '늘림' : '줄임'}`); n('비스듬한 부재', slant(b), slant(d)); n('당기는 줄의 수', count(b, 'rope'), count(d, 'rope')); n('쇠 부재', count(b, 'steel'), count(d, 'steel')); const m = a => Math.max(0, ...a.filter(e => e[4] !== 'rope').map(len)); if (m(b) - m(d) > .25) c.push('긴 부재를 짧게 나눔'); if (!c.length && JSON.stringify(b) !== JSON.stringify(d)) c.push('부재의 자리와 모양을 바꿈'); return c.join(', '); }
  function record(r) {
    if (saved || ctx.replay) return; saved = true; const won = r[0], st = r[0] + r[1] + r[2], n = (ctx.data.stages[level.id]?.c || 0) + 1, did = ctx.store.get('did', {});
    // 다른 태블릿에서 해낸 방법도 잃지 않게 서버 기록(w)과 합친다
    for (const [k, v] of Object.entries(ctx.data.stats?.w || {})) { const b = ctx.data.stages[k]?.b || 0; if (!did[k] || b > did[k].st) did[k] = { ...did[k], st: b, t: v[0], c: v[1] }; }
    if (won) { if (!did[level.id] || st > did[level.id].st) did[level.id] = { st, b: copy(bars), t: way(bars), c: change(bars, before) }; ctx.store.set('did', did); } else { before = copy(bars); ctx.store.set('fail-' + level.id, before); }
    // 서버는 마지막에 받은 정리 글만 남기므로, 해 본 단계를 모두 다시 보낸다
    const line = (l, c, ok) => [l.no + '단계', ok ? '해결' : '미해결', c + '번', l.problem, l.force, ok ? did[l.id]?.t || '' : '', '', '', ok ? did[l.id]?.c || '' : '', ''].join(' | ');
    const facts = ALL.filter(l => l === level || ctx.data.stages[l.id]?.c).map(l => { const x = ctx.data.stages[l.id]; return l === level ? line(l, n, won || x?.ok) : line(l, x.c, x.ok); });
    ctx.record({ s: level.id, r: won ? 'win' : 'fail', st, sc: cutoff(POINTS[st]), d: Math.round(clock), l: leaves, sh: about(bars) + (won ? sim.calm ? level.reverse ? ', 도둑 트럭을 가운데에서 빠뜨림' : ', 더 무거운 손님까지 버팀' : level.reverse ? ', 도둑 트럭을 빠뜨림' : sim.fail ? ', 더 무거운 손님에 무너짐' : ', 더 무거운 손님은 안 보고 나감' : ', 무너짐') }, { h: Object.fromEntries(ALL.map(l => [l.id, hints(l.id)]).filter(x => x[1])), w: Object.fromEntries(Object.entries(did).map(([k, d]) => [k, [(d.t || '').slice(0, 200), (d.c || '').slice(0, 200)]])) }, facts); leaves = 0; clock = 0;
  }

  // 내가 지은 다리를 단계 칸에 작게 남긴다
  const INK = { road: '#59606c', wood: '#c9803f', steel: '#5d7fa3', rope: '#d9a640' };
  const mini = (l, d) => { const a = [...l.base, ...d].filter(b => b[4] !== 'ball'), xs = a.flatMap(b => [b[0], b[2]]), ys = a.flatMap(b => [b[1], b[3]]), x = Math.min(...xs), y = Math.max(...ys), w = Math.max(...xs) - x || 1, h = y - Math.min(...ys) || 1; return `<svg viewBox="${-.2} ${-.2} ${w + .4} ${h + .4}" aria-hidden="true">${a.map(b => `<path d="M${flip > 0 ? b[0] - x : w - b[0] + x} ${y - b[1]}L${flip > 0 ? b[2] - x : w - b[2] + x} ${y - b[3]}" stroke="${INK[b[4]]}" stroke-width="${b[4] === 'rope' ? .1 : .2}" stroke-linecap="round"/>`).join('')}</svg>`; };
  function openMap() {
    shut();
    closeHelp(); closeTips(); ask.hidden = bulb.hidden = true; press = null; if (phase !== 'build') { keep(); build(); } map?.remove(); end?.remove(); end = null;
    const info = l => ctx.data.stages[l?.id] || { b: 0, sc: 0, c: 0 }, all = Array.from({ length: 25 }, (_, i) => ALL.find(l => l.no === i + 1));
    const next = ALL.find(l => !info(l).ok), sum = ALL.reduce((a, l) => a + info(l).b, 0), total = ALL.reduce((a, l) => a + info(l).sc, 0), out = el('button', '', '← 나가기'); out.onclick = () => ctx.exit();
    const cards = all.map((l, i) => { const k = ALL.indexOf(l), lock = !l || (!ctx.teacher && k > 0 && !info(ALL[k - 1]).ok), x = info(l), c = el('button', `k${i / 5 | 0} ${lock ? 'lock' : l === next ? 'next' : ''}`, el('b', '', String(i + 1)));
      if (l) c.append(el('em', '', l.n)); if (lock) c.append(el('i', 'key')); else { const d = ctx.store.get('did', {})[l.id]?.b; if (d) { const m = el('span', 'mine'); m.innerHTML = mini(l, d); c.prepend(m); } c.append(el('span', 'st', el('u', '', '★'.repeat(x.b)), '★'.repeat(3 - x.b))); if (x.c) c.append(el('strong', '', `${x.sc}점`), el('small', '', `${x.c}번 도전`)); else c.append(el('small', '', l === next ? '시작' : '도전 전')); c.onclick = () => enter(l); }
      c.disabled = lock; c.setAttribute('aria-label', (i + 1) + '단계' + (lock ? ' 잠김' : '')); return c; });
    map = el('div', 'map', el('header', '', out, el('b', '', '다리 건설'), el('span', '', `★ ${sum} / 75 · 총 ${Math.min(1000, total)}점`)), el('div', 'cards', ...cards)); box.append(map);
  }
  function finish() {
    const r = score(level, bars, sim), n = r[0] + r[1] + r[2], row = el('div', 'stars'); for (let i = 0; i < n; i++) row.append(el('i', '', '★')); row.append('★'.repeat(3 - n));
    const next = ALL[ALL.indexOf(level) + 1], out = el('button', '', '단계 고르기'), again = el('button', next ? '' : 'main', '더 고치기'), ahead = next && el('button', 'main', '다음');
    out.onclick = () => openMap(); again.onclick = () => { end.remove(); end = null; const w = weak; build(); weak = r[2] ? null : w; say(r[2] ? '' : weak ? '동그라미 친 막대가 가장 먼저 부러졌어요' : '무거운 손님까지 버티게 고쳐 보세요'); }; if (ahead) ahead.onclick = () => enter(next);
    const miss = [!r[1] && (level.mode === 'cut' ? `막대를 ${level.best}개 빼면 별 하나 더` : level.best ? `${level.mode === 'hang' ? '쇠공' : '막대'} ${level.best}개로 해내면 별 하나 더` : `예산을 ${won(level.save)} 남기면 별 하나 더`), !r[2] && (level.reverse ? '트럭을 한가운데에서 빠뜨리면 별 하나 더' : '더 센 손님까지 버티면 별 하나 더')].filter(Boolean).join(' · ');
    end = el('div', 'end', row, el('h2', '', level.reverse ? n === 3 ? '완벽한 함정이에요!' : '도둑을 잡았어요!' : Math.max(0, ...sim.bars.map(b => b.peak)) > .93 ? '아슬아슬했어요!' : n === 3 ? '완벽해요!' : '버텼어요!'), el('p', '', `${cutoff(POINTS[n])}점${seen ? ` (힌트 ${seen}개 -${POINTS[n] - cutoff(POINTS[n])}점)` : ''}`), ...(miss ? [el('small', '', miss)] : []), el('div', 'btns', out, again, ...(ahead ? [ahead] : []))); box.append(end);
  }

  function tag(t, x, y, bad) { g.save(); g.font = `700 ${Math.max(14, S * .2)}px 'Gowun Dodum', system-ui`; const w = g.measureText(t).width + 22; y = Math.max(20, y); x = clamp(x, w / 2 + 4, vw - w / 2 - 4); g.fillStyle = bad ? '#e2452f' : '#1d3350'; g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 30, 15); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); g.restore(); }
  function tag2(t, x, y, c) { g.save(); g.font = "700 17px 'Gowun Dodum', system-ui"; g.fillStyle = c; g.beginPath(); g.roundRect(x - 76, y - 18, 152, 36, 18); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); g.restore(); }
  function stamp(n, x, y, w, a = 0, alpha = 1, dir = 1) { const i = img[n], h = w * i.height / i.width; g.save(); g.globalAlpha *= alpha; g.translate(x, y); g.rotate(a); if (dir < 0) g.scale(-1, 1); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); }
  // 막대: 양 끝은 그대로 두고 가운데만 늘인다(줄은 무늬를 되풀이). 힘을 많이 받으면 붉어진다
  const ART = { wood: ['bar', 60], steel: ['steel', 62], road: ['deck', 24], rope: ['rope', 100] }, hot = new Map();
  const tint = (name, k) => { const id = name + k; if (!hot.has(id)) { const i = img[name], c = el('canvas'); c.width = i.width; c.height = i.height; const q = c.getContext('2d'); q.drawImage(i, 0, 0); if (k) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = k < 0 ? 'rgba(220,40,30,.55)' : `rgba(226,52,36,${k * .085})`; if (k >= 20) q.fillStyle = k >= 40 ? `rgba(226,52,36,${.45 + (k - 40) * .04})` : `rgba(38,104,226,${.45 + (k - 20) * .04})`; q.fillRect(0, 0, c.width, c.height); } hot.set(id, c); } return hot.get(id); };
  function beam(type, a, b, heat = 0, alpha = 1, bad = 0, show = 0) { const [n, e] = ART[type], im = tint(n, show || (bad ? -1 : Math.round(clamp((heat - .4) / .55, 0, 1) * 8))), l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = S * THICK[type], k = t / im.height, w = e * k, over = type === 'wood' || type === 'steel' ? t * .35 : 0, L = l + over * 2;
    g.save(); g.globalAlpha *= alpha; g.translate(a[0], a[1]); let r = Math.atan2(b[1] - a[1], b[0] - a[0]); g.rotate(r); if (Math.cos(r) < 0) { g.translate(l, 0); g.rotate(Math.PI); } g.translate(-over, -t / 2);
    if (type === 'rope') { const m = im.width - 2 * e, mw = m * k; for (let x = w; x < L - w - .5; x += mw) { const q = Math.min(mw, L - w - x); g.drawImage(im, e, 0, m * q / mw, im.height, x - .4, 0, q + .8, t); } if (L > w * 2) { g.drawImage(im, 0, 0, e, im.height, 0, 0, w, t); g.drawImage(im, im.width - e, 0, e, im.height, L - w, 0, w, t); } }
    else { g.drawImage(im, 0, 0, e, im.height, 0, 0, w, t); g.drawImage(im, e, 0, im.width - 2 * e, im.height, w - .5, 0, L - 2 * w + 1, t); g.drawImage(im, im.width - e, 0, e, im.height, L - w, 0, w, t); } g.restore(); }
  const ring = (x, y, r, c, w = 3.5) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };

  function car(q, w, T, i) { // 바퀴 자리로 차의 기울기를 정한다
    const up = S * THICK.road / 2, run = phase === 'run';
    if (q.who) { q.who.forEach((n, j) => { const p = w[j], moving = run && Math.abs(p.vx) > .1, bad = sim?.fail, happy = sim?.pass && !bad, hopping = run && q.hop && !moving && !bad, face = bad ? 'scared' : hopping ? n === 'fat' ? 'fat' : 'jump' : n === 'fat' ? 'fat' : moving ? 'walk' : happy || n === 'cheer' && !sim ? 'cheer' : 'sit', im = img[face], h = S * ({ fat: .82, sit: .58 }[face] || .66), hop = hopping ? Math.max(0, -Math.sin(6.2832 * q.hop[0] * (sim.held || 0))) * S * .28 : moving ? Math.abs(Math.sin(T * 9 + j)) * S * .05 : happy ? Math.abs(Math.sin(T * 7 + j)) * S * .07 : 0; stamp(face, X(p.x), Y(p.y) - up - h / 2 - hop, h * im.width / im.height, 0, 1, flip); }); return; }
    for (const c of q.cars) { const a = w[c.i[0]], b = w[c.i[1]], im = img[c.img], W = c.w * S, H = W * im.height / im.width, r = Math.atan2(Y(a.y) - Y(b.y), X(a.x) - X(b.x)) + (flip < 0 ? Math.PI : 0), shake = run && !sim?.fail ? Math.sin(T * 30) * .6 : 0; g.save(); g.translate((X(a.x) + X(b.x)) / 2, (Y(a.y) + Y(b.y)) / 2 - up + shake); g.rotate(r); if (flip < 0) g.scale(-1, 1); g.drawImage(im, -W / 2, -H + 2, W, H); g.restore(); }
    if (q.thief && !sim?.fail) note('도둑이다!', X(w[0].x), Y(w[0].y) - S * 1.35); }
  const note = (t, x, y) => { g.font = `${Math.max(14, S * .2)}px "Gowun Dodum", sans-serif`; const w = g.measureText(t).width + 20, h = Math.max(26, S * .34); x = clamp(x, w / 2 + 6, vw - w / 2 - 6); y = Math.max(h + 4, y); g.fillStyle = '#fffffff0'; g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, h / 2); g.fill(); g.beginPath(); g.moveTo(x - 6, y - 1); g.lineTo(x, y + 8); g.lineTo(x + 6, y - 1); g.fill(); g.fillStyle = '#3a5375'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y - h / 2 + 1); };

  function draw(now) {
    const T = now / 1000, q = phase !== 'build' && sim; const sh = (q && sim.shift || 0) * S * flip; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(scene, 0, 0); if (sh) g.drawImage(scene, sh * ratio, 0); g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const wob = jig * Math.sin(T * 24) * .03, ps = probe.ok && probe.sim;
    const pos = (x, y) => { const s = q || ps, i = s ? s.id[key(x, y)] : null, n = i != null && s.N[i]; return q && n ? P(n.x, n.y) : n ? P(n.x, n.y + (n.fix ? 0 : wob)) : P(x, y); };
    // 배와 물. 짓는 동안 비워 둘 자리를 보여 준다
    if (level.sea != null) { const sea = Y(level.sea); if (level.ship) { const [n, sw] = level.ship, c = level.clear[0], mid = (Math.max(c[0], 0) + Math.min(c[2], level.x1)) / 2, w = S * sw, h = w * img[n].height / img[n].width, room = Math.max(0, (Math.min(c[2], level.x1) - Math.max(c[0], 0) - sw) / 2 - .1), bx = q ? mid + Math.sin(Math.min(1, sim.t / 9) * Math.PI * 2) * room : mid; stamp(n, X(bx), sea - h / 2 + S * .16 + Math.sin(T * 1.6) * 2, w, Math.sin(T * 1.1) * .008, 1, flip); }
      const a = Math.min(X(0), X(level.x1)), W = level.x1 * S; g.save(); g.beginPath(); g.rect(a, 0, W, vh); g.clip(); const tw = S * 1.5, th = tw * img.wave.height / img.wave.width, off = Math.sin(T * .5) * S * .2; g.fillStyle = '#558fc0'; g.fillRect(a, sea + th * .6, W, vh); for (let x = a - tw * 2 + off, i = 0; x < a + W + tw; x += tw, i++) { g.save(); g.translate(x + tw / 2, sea); if (i % 2) g.scale(-1, 1); g.drawImage(img.wave, -tw / 2 - .5, -th * .12, tw + 1, th); g.restore(); } g.restore(); }
    if (level.camp) [1.35, 2.5, 3.6].forEach((x, i) => { const n = q && sim.fail ? 'scared' : q && sim.pass ? 'cheer' : ['sleep', 'sit', 'sleep'][i], w = S * (n === 'sleep' ? .85 : .6), h = w * img[n].height / img[n].width; stamp(n, X(x), Y(0) - h / 2 + 2, w, 0, 1, flip); });
    if (level.clear && !q) for (const [a, lo, c, d] of level.clear) { const L = Math.max(a, level.x0 ?? -99), R = Math.min(c, level.x1 ?? level.view[2]), B = lo > -9 ? Y(lo) : Y(level.sea ?? level.floor), top = Y(Math.min(d, level.view[3])), l = Math.min(X(L), X(R)), w = (R - L) * S; g.setLineDash([9, 8]); g.strokeStyle = press?.from ? '#3a5375' : '#3a537588'; g.lineWidth = 2.5; g.fillStyle = press?.from ? '#3a537518' : '#3a53750c'; g.beginPath(); g.rect(l, top, w, B - top); g.fill(); g.stroke(); g.setLineDash([]); }
    if (level.bin) { const w = S * 1.15, h = w; g.globalAlpha = 1; stamp('room', X(9.45), Y(-1) - h / 2 + S * .1, w); }
    // 바람: 옆에서 미는 힘이 있다는 표시
    if (level.wind && q && sim.put > .1) { g.strokeStyle = '#ffffffb0'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const u = (T * .55 + i * .37) % 1.3 - .15, y = 3.9 - i * .62 + Math.sin(i * 9) * .2, x = -4 + u * 9; g.globalAlpha = .7 * Math.sin(clamp(u, 0, 1) * Math.PI); g.beginPath(); g.moveTo(X(x), Y(y)); g.quadraticCurveTo(X(x + .5), Y(y + .1), X(x + 1), Y(y)); g.stroke(); } g.globalAlpha = 1; }
    const order = { road: 3, ball: 4, rope: 0, wood: 1, steel: 2 }, list = bars.map((b, i) => [b, i]).sort((a, b) => order[a[0][4]] - order[b[0][4]]);
    const force = s => look > 0 && s && s.peak > .04 ? (s.push ? 40 : 20) + Math.round(clamp(s.peak, 0, 1) * 10) : 0;
    const one = (b, i, s) => { if (b[4] === 'ball') return; if (s?.seg) { for (const e of s.seg) if (!e.dead) beam('rope', P(sim.N[e.a].x, sim.N[e.a].y), P(sim.N[e.c].x, sim.N[e.c].y), e.now, 1, 0, force(e)); return; } if (s?.dead) return; beam(b[4], pos(b[0], b[1]), pos(b[2], b[3]), s ? s.now : i >= 0 ? probe.heat[i] || 0 : 0, !q && i >= 0 && probe.loose[i] ? .55 : 1, 0, force(s)); };
    for (const [b, i] of list) one(b, i, q && sim.bars[i]); level.base.forEach((b, i) => one(b, -1, q && sim.base[i]));
    if (!q && weak && !prop) { const b = weak, a = pos(b[0], b[1]), c = pos(b[2], b[3]); g.globalAlpha = .55 + Math.sin(T * 5) * .35; ring((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, S * .3, '#e2452f', 4); g.globalAlpha = 1; }
    for (const d of dots) { const p = pos(d.x, d.y); stamp('joint', ...p, S * .2); if (!q && d.goal && (level.hang || level.ride)) { const k = S * .24 + Math.sin(T * 4) * 2; ring(...p, k, '#e2452f', 3); } if (!q && tool === 'ball' && !d.land) ring(...p, S * .15, '#4f8fd0'); if (!q && d.land && !level.mode) ring(...p, S * .15 + (bars.length || press ? 0 : Math.sin(T * 4) * 2.5), '#f5a92e'); if (!q && tool === 'move' && d.own && !d.land) ring(...p, S * .15, '#4f8fd0'); }
    for (const b of bars) if (b[4] === 'ball') { const p = pos(b[0], b[1]), w = S * .42, h = w * img.weight.height / img.weight.width; stamp('weight', p[0], p[1] + h / 2 - S * .04, w); }
    // 끄는 중인 막대
    if (press?.from && MAT[tool]?.max) { const f = P(press.from.x, press.from.y), d = Math.hypot(press.px - press.sx, press.py - press.sy); ring(...f, S * .2, '#f5a92e', 4); if (d > 8) { const t = aim(), e = P(t.b[2], t.b[3]); g.globalAlpha = .28; g.setLineDash([5, 9]); ring(...f, Math.min(MAT[tool].max, (level.money - spent(bars)) / (MAT[tool].cost || 1e-9)) * S, '#3a5375', 2.5); g.setLineDash([]); g.globalAlpha = 1; beam(tool, f, e, 0, .8, t.bad); stamp('joint', ...e, S * .2); ring(...e, S * .17, t.bad ? '#e2452f' : near(t.b[2], t.b[3], .01) ? '#38a169' : '#f5a92e', 4);
      if (MAT[tool].cost && !['add', 'cut', 'swap'].includes(level.mode)) { const c = len(t.b) * MAT[tool].cost, out = t.bad === 'money' || level.money - spent(bars) - c < .06; tag(out && t.bad === 'money' ? '예산이 모자라요' : won(c), e[0], e[1] - S * .2 - 22, out); } } }
    if (!q && prop && !press) { const p = P(...prop), y = p[1] + S * .3 + Math.abs(Math.sin(T * 3)) * S * .1; ring(...p, S * .2, '#e2452f', 4); g.strokeStyle = '#e2452f'; g.lineWidth = Math.max(4, S * .06); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], y + S * .42); g.lineTo(p[0], y); g.moveTo(p[0] - S * .12, y + S * .13); g.lineTo(p[0], y); g.lineTo(p[0] + S * .12, y + S * .13); g.stroke(); tag(level.clear ? '이곳을 잡아 주세요' : '이곳을 받쳐 보세요', p[0], p[1] - S * .3 - 18, 1); }
    // 힌트: 2는 이음매 자리, 3은 본보기의 흐린 선
    if (!q && seen > 1) { const h = HINTS[level.no], H = h.bars || [], spot = (x, y) => { g.globalAlpha = .5 + Math.sin(T * 4) * .25; g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(...P(x, y), S * .15, 0, 7); g.fill(); g.globalAlpha = 1; ring(...P(x, y), S * .17, '#e09200', 3); };
      if (seen > 2) { const path = () => { for (const b of H) if (b[4] !== 'ball') { g.strokeStyle = g.lineWidth > 2.5 ? '#fff' : b[4] === 'wood' ? '#7a4a1c' : b[4] === 'rope' ? '#a86f00' : '#1d3350'; g.beginPath(); g.moveTo(...P(b[0], b[1])); g.lineTo(...P(b[2], b[3])); g.stroke(); } }; g.save(); g.lineCap = 'round'; g.globalAlpha = .55; g.lineWidth = Math.max(5, S * .15); path(); g.globalAlpha = .95; g.lineWidth = 2.2; g.setLineDash([7, 7]); path(); g.restore(); for (const b of H) if (b[4] === 'ball') stamp('weight', X(b[0]), Y(b[1]) + S * .25, S * .42, 0, .55); }
      for (const p of h[seen > 2 ? 'b' : 'a'] || []) spot(...p);
      for (const k of new Set(H.flatMap(b => [key(b[0], b[1]), key(b[2], b[3])]))) { const [x, y] = k.split(',').map(Number); if (!dots.some(d => Math.hypot(d.x - x, d.y - y) < .12)) spot(x, y); } }
    // 막대 놓는 시범: 답이 드러나지 않게 쓸모없는 위쪽으로 끌어 보인다
    if (story?.f === 'drag') { const t = story.t % 3.2, k = clamp((t - .6) / 1, 0, 1), a = [0, 0], e = [.25 * k, .95 * k], p = P(...a), c = P(...e); ring(...p, S * .2, '#f5a92e', 4); if (k > .05) { beam('wood', p, c, 0, t > 1.7 ? 1 : .8); stamp('joint', ...p, S * .2); stamp('joint', ...c, S * .2); tag(won(Math.hypot(...e) * MAT.wood.cost), c[0], c[1] - S * .2 - 22); } if (t < 2.2) { g.save(); g.font = `${Math.max(46, S * .42)}px 'Noto Color Emoji', 'Apple Color Emoji', 'Segoe UI Emoji', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#1d3350'; g.fillText('👆', c[0], c[1] + (t > .45 && t < 1.8 ? 4 : 16)); g.restore(); tag('예시', c[0] + Math.max(62, S * .55), c[1] + Math.max(40, S * .4)); } }
    // 손님들
    if (level.goal) { const first = level.loads[0], u = q ? clamp(sim.lt / (first.ramp || 1), 0, 1) : 0, on = q && (sim.k > 0 || first.ball || u > .25), full = q ? sim.k > 0 ? clamp(sim.k > 1 ? 1 : sim.lt / 1.5, 0, 1) : 0 : 0, hover = on ? 0 : (q ? 1 - u * 4 : 1) * (S * .35 + Math.sin(T * 2) * 3);
      for (const [n, ia, ib, wide] of level.sit || []) { const A = pos(...level.goal[ia]), B = pos(...level.goal[ib]), L = flip > 0 ? [A, B] : [B, A], im = n === 'house' ? img.room : img[n], snow = n === 'snow', w = S * wide * (snow ? 1 : 1 + full * .12), h = w * im.height / im.width * (snow ? .42 + (q ? Math.min(1, sim.k ? .55 + full * .45 : u * .55) : .05) * .4 : 1); g.save(); g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - (snow || n === 'house' ? 0 : hover)); g.rotate(Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0])); g.globalAlpha = q || snow || n === 'house' ? 1 : .8; g.drawImage(im, -w / 2, -h - S * .05, w, h); if (n === 'house') stamp(q && sim.fail ? 'dizzy' : q && sim.pass ? 'cheer' : q ? 'worry' : 'sit', 0, -h * .46, w * .62, 0, 1, flip); g.restore(); }
      if (level.hang) { const p = pos(...level.goal[0]), n = q && sim.k > 0 ? 'crate' : 'weight', w = S * (n === 'crate' ? .8 : .5) * (q ? 1 : .9), h = w * img[n].height / img[n].width; g.globalAlpha = q ? 1 : .5; if (n === 'crate') { g.strokeStyle = '#4a3b35'; g.lineWidth = 3; g.beginPath(); g.moveTo(...p); g.lineTo(p[0], p[1] + S * .4); g.stroke(); } stamp(n, p[0], p[1] + h / 2 + (n === 'crate' ? S * .38 : 0), w); g.globalAlpha = 1; }
      if (level.ride) { const p = pos(...level.goal[0]), n = q && sim.fail ? 'dizzy' : q && sim.k > 0 ? 'fat' : q && u > .9 ? 'cheer' : 'sit', w = S * .7, h = w * img[n].height / img[n].width; stamp(n, p[0], p[1] - h / 2 - S * .06 - (q ? (1 - u) * (sim.k ? 0 : S * .5) : S * .5), w, 0, q ? 1 : .8, flip); }
      if (!level.ride && !level.camp && level.sit?.[0][0] !== 'house') { const f = q ? sim.fail ? 'sad' : sim.pass ? 'cheer' : 'worry' : 'sit', m = img[f], fw = S * .85, x = level.hang ? 5 : 3.9; stamp(f, X(x), Y(0) + S * .06 - fw * m.height / m.width / 2, fw, 0, 1, flip); } }
    if (q) { sim.cars.forEach((c, i) => c && car(c.q, c.w, T, i)); const n = sim.load; if (n?.axles && !sim.cars[sim.k]) car(n, n.axles.map(a => ({ x: (n.from ?? -1.3) + a[0], y: n.lane ? level.lane : 0, vx: 0 })), T, sim.k); } else if (level.loads[0].axles) { const l = level.loads[0], x = l.from ?? -1.3; car(l, l.axles.map(a => ({ x: x + a[0], y: 0, vx: 0 })), T, 0); }
    const o0 = level.loads[0].ball, orb = (o, a) => stamp('ball', X(o.x), Y(o.y), o.r * 2 * S, (o.x * flip / o.r) % 6.2832, a); if (q) sim.balls.forEach(o => orb(o, 1)); else if (o0) { orb({ ...o0, y: o0.y + Math.sin(T * 3) * .04 }, .9); if (!o0.vx) { g.setLineDash([4, 10]); g.strokeStyle = '#3a537570'; g.lineWidth = 2.5; for (const l of level.loads) { g.beginPath(); g.moveTo(X(l.ball.x), Y(l.ball.y) + S * .5); g.lineTo(X(l.ball.x), Y(level.low)); g.stroke(); } g.setLineDash([]); } else if (!level.bin) { g.setLineDash([4, 10]); g.strokeStyle = '#3a537590'; g.lineWidth = 2.5; g.beginPath(); for (let t = 0; t < 1.1; t += .1) g.lineTo(X(o0.x + o0.vx * t), Y(o0.y + o0.vy * t - 5 * t * t)); g.stroke(); g.setLineDash([]); } }
    if (shout && q) { const c = sim.cars[sim.k]?.w?.[0], o = sim.balls[sim.k], x = c ? X(c.x) : o ? X(o.x) : X(3.9), y = c ? Y(Math.max(c.y, level.view[1] + 1)) - S * 1.2 : o ? Y(Math.max(o.y, level.view[1] + 1)) - S * .6 : Y(0) - S * 1.2; note(shout.t, x, y); }
    for (const b of bits) { const [n] = b.t === 'wood' ? ['bar2'] : b.t === 'rope' ? ['rope2'] : ART[b.t], im = img[n], w = b.L / 2 * S, t = S * THICK[b.t] * (b.t === 'rope' ? 1.6 : 1); g.save(); g.translate(X(b.x), Y(b.y)); g.rotate(-b.a * flip); g.drawImage(im, b.s * flip < 0 ? 0 : im.width / 2, 0, im.width / 2, im.height, -w / 2, -t / 2, w, t); g.restore(); }
    if (q && look > 0) { const y = vh - 34; tag2('당겨지는 막대', vw / 2 - 86, y, '#2668e2'); tag2('눌리는 막대', vw / 2 + 86, y, '#d8432f'); }
    for (const p of puffs) { const a = clamp(p.life / p.max * 1.5, 0, 1); if (p.n === 'dust') { g.fillStyle = '#b79f83'; g.globalAlpha = a * .45; g.beginPath(); g.arc(X(p.x), Y(p.y), p.w * S * (1.6 - a * .8), 0, 7); g.fill(); g.globalAlpha = 1; } else stamp(p.n, X(p.x), Y(p.y), p.w * S * (1.15 - a * .3), 0, a); }
    const r = q ? [+!!sim.pass, +(sim.pass && thrift(level, bars)), +!!sim.calm] : [0, 0, 0]; [...hud.children].forEach((x, i) => x.classList.toggle('on', !!r[i]));
  }

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame); const gap = last ? (t - last) / 1000 : 0, dt = Math.min(.05, gap); last = t; if (map) return; if (story) story.t += dt;
    // 느린 태블릿에서는 그리는 점을 줄여 버벅이지 않게 한다
    if (gap && gap < .5) { slowest[0] += gap; if (++slowest[1] >= 90) { if (slowest[0] / 90 > .034 && ratio > 1) { most = Math.max(1, ratio * .75); fit(); } slowest = [0, 0]; } } jig *= Math.exp(-dt * 4);
    if (!end && !card && !story && phase !== 'crash') clock += dt;
    if (phase !== 'build' && !end) { slow = Math.min(1, slow + dt * .9); if (look <= 0 && (sim.fail || sim.done)) stop += dt; if (look > 0) look -= dt; else if (!sim.done) { for (acc += dt * slow; acc >= DT; acc -= DT) sim.step(); events(); }
      for (const b of bits) { b.vy -= 9 * dt * slow; b.x += b.vx * dt * slow; b.y += b.vy * dt * slow; b.a += b.va * dt * slow; } bits = bits.filter(b => b.y > level.floor - 1.5);
      if (look <= 0 && cheerT > 0 && (cheerT -= dt) <= 0) say(''); if (!saved && (sim.done || sim.fail && !sim.pass && stop > .7)) verdict();
      if (phase === 'run' && sim.done && stop > (sim.calm || sim.trap ? .8 : 2.4)) finish(); if (phase === 'crash' && stop > 4.2) retry(); }
    if (demo && sim?.fail && stop > 2.2) endDemo();
    if (shout && (shout.life -= dt) <= 0) shout = null;
    for (const p of puffs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; } puffs = puffs.filter(p => p.life > 0); draw(t);
  }
  // 꼼수 막기: 시험 중에 화면을 내리면 멈춰서 살펴볼 수 없게 그 시험은 처음부터 다시 한다. 짓는 동안은 생각하는 시간이라 막지 않는다
  const hidden = () => { last = 0; if (!document.hidden) return; if (press) { press = null; changed(); } if (demo) return endDemo(); if (phase === 'run' && !sim.done) { leaves++; const ok = keep(); build(); say(ok ? '통과한 데까지 기록했어요. 별을 더 받으려면 다시 출발하세요' : '화면을 벗어나 처음부터 다시 건너요'); } };
  document.addEventListener('visibilitychange', hidden);
  fit(); build(); openMap(); raf = requestAnimationFrame(frame);
  return { unmount() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); try { ac?.close(); } catch {} },
    ...(ctx.test ? { peek: () => sim, set: d => edit(() => { bars = copy(d); }), at: (x, y) => P(x, y), state: () => ({ phase, level: level.no, end: !!end, map: !!map, card: !!card, bars: copy(bars), weak, S, money: level.money - spent(bars), tip: tip.textContent, why: why.hidden ? '' : whyText.textContent }) } : {}) };
}
