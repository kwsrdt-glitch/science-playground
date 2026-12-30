// 1차시 '성 무너뜨리기' 화면과 조작. 물리는 sim.js, 단계는 stages.js, 기록 정리는 facts.js
import { createSim, starsOf, W, H, GY, S, PIVOT, SHOTS } from './sim.js';
import { PRACTICE, STAGES, BONUS } from './stages.js';
import { digest, notes } from './facts.js';
import { monster, useMonsters } from './monster.js';
import * as T from './things.js';
const here = f => new URL(f, import.meta.url).href;
const ALL = [...PRACTICE, ...STAGES], ID = Object.fromEntries([...ALL, BONUS].map(s => [s.id, s]));
const WORLD = { earth: '지구', moon: '달', jupiter: '목성' }, SCORE = [0, 20, 30, 40];
const IMG = { barrel: 'barrel', carriage: 'carriage', W: 'wood', A: 'wall', N: 'window', D: 'door', H: 'stone', P: 'pillar', M: 'battlement', R: 'roof-red', U: 'roof-blue', I: 'ice', B: 'bomb', '=': 'beam', G: 'pillar', rock: 'rock', n: 'ball-n', h: 'ball-h', s: 'ball-s',
  rope: 'rope', iron: 'iron', balloon: 'balloon', pad: 'trampoline', blades: 'mill-blades', tower: 'mill-tower', base: 'seesaw-base', plank: 'plank', pin: 'portal-in', pout: 'portal-out',
  ...Object.fromEntries('mon00 mon01 mon02 mon10 mon11 mon12 mon20 mon21 mon22 cat00 cat01 cat02 cat10 cat11 cat12 cat20 cat21 cat22 crown gem icicle snow boulder cart basket cushion ship ball-r ball-k ball-x'.split(' ').map(n => [n, n])) };
// 새 장치가 처음 나올 때 한 줄 안내
const GEAR = { '화약 성': '약점을 찾아 한 방에', '받침': '받치는 것을 노리기', '큰 바위': '줄을 끊어 바위 떨어뜨리기', '구르는 바위': '바위를 굴려 보내기', '공중 폭발': '빨간 공: 날아갈 때 화면 톡', '세 방': '어느 방부터 터뜨릴까', '낮은 동굴': '낮고 세게 뚫기', '뒷문': '뒤로 튕겨 넣기', '지렛대': '지렛대로 화약 날리기', '매달린 화약': '줄을 끊어 화약 떨어뜨리기', '나무다리': '다리를 노리기', '두 성': '공을 나눠 쓰기', '바위와 화약': '굴려서 터뜨리기', '두 줄': '바위 두 개, 순서 정하기', '도미노': '첫 기둥을 넘기면 줄줄이', '도개교': '줄을 끊으면 다리가 내려옴', '고드름': '천장의 고드름 떨어뜨리기', '돌공': '돌공을 굴려 왕관을 바구니로', '열기구': '풍선을 조금만 터뜨려 살살 내리기', '눈덩이': '구를수록 커지는 눈덩이', '고무': '도둑만 쫓고 보석은 남기기', '광차': '광차를 밀어 들이받기', '얼음 호수': '얇은 얼음판을 깨서 빠뜨리기', '저울': '기울여서 왕관을 바구니로', '해적선': '높은 뱃전 안쪽의 몬스터', '눈더미': '고양이를 눈더미 위로', '왕의 성': '배운 것 모두 쓰기', '몬스터': '몬스터 모두 떨어뜨리기', '돌벽': '두꺼운 벽: 포탄 골라 쏘기', '얼음 궁전': '꽁꽁 언 성: 쏘는 순서 정하기', '폭탄': '폭탄 상자: 맞히면 폭발', '밧줄': '밧줄을 맞히면 끊어짐', '앞턱': '앞턱 너머로 높이 쏘기', '얼음 바닥': '미끄러운 얼음 선반', '진자': '쇠공을 묶은 줄 끊기', '시소': '시소의 들린 쪽 맞히기', '바람': '바람 방향: 날리는 나뭇잎', '풍선': '풍선 터뜨리기', '트램펄린': '트램펄린: 닿으면 튕김', '풍차': '도는 날개 사이로', '갈라지는 포탄': '초록 포탄: 날아갈 때 화면 톡 → 3개', '움직이는 선반': '선반이 오가는 때 맞추기', '기우뚱': '가운데만 받친 선반: 한쪽을 치면 기움', '기둥': '나무 기둥은 폭탄에 부서짐', '순간이동 문': '문으로 들어가 도둑만 쫓기' };
const DUST = { w: ['#d9a86c', '#a9744a'], W: ['#d9a86c', '#a9744a'], S: ['#b8bfcb', '#8b93a3'], I: ['#dff3fc', '#9fd3ee'], '=': ['#d9a86c', '#a9744a'] };
let assets;
function loadAssets() {
  return assets ||= Promise.all([
    window.Matter || new Promise((ok, no) => { const s = document.createElement('script'); s.src = here('../../vendor/matter-0.20.0.min.js'); s.onload = ok; s.onerror = no; document.head.append(s); }),
    ...Object.entries(IMG).map(async ([k, f]) => { const i = new Image(); i.src = here(`img/${f}.webp`); await i.decode(); return [k, i]; }),
  ]).then(([, ...a]) => skins(Object.fromEntries(a))).catch(e => { assets = null; throw e; });
}
// 있는 그림에 색을 입혀 언 성·돌 성·폭발 포탄을 만든다
async function skins(img) {
  const tint = (i, color, more) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); more?.(g, c.width, c.height); return c; };
  const shine = (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#ffffffb0'); l.addColorStop(.35, '#ffffff10'); l.addColorStop(.5, '#ffffff66'); l.addColorStop(.62, '#ffffff00'); l.addColorStop(1, '#5fb4e855'); g.fillStyle = l; g.fillRect(0, 0, w, h); };
  img.skin = { ice: {}, stone: {} };
  for (const k of ['A', 'N', 'D', 'H', 'P', 'M', 'R', 'U', '=', 'W']) { img.skin.ice[k] = tint(img[k], '#9fdcfaa8', shine); img.skin.stone[k] = tint(img[k], '#3a405c80'); }
  img.G = img.skin.ice.P;
  img.d = tint(img.P, '#e8963c70'); img.r = img['ball-r']; img.k = img['ball-k']; img.x = img['ball-x'];
  // 색만 다른 단순한 공: 흰(보통)·검은(관통)·빨간(폭발)
  const ball = async (k, color) => { const i = new Image(); i.src = tint(img.n, color).toDataURL(); await i.decode(); img[k] = i; };
  await ball('e', '#e02a1fd9'); await ball('p', '#15161cd9'); await ball('white', '#f4f6fbe0'); img.n = img.white; // 연습도 같은 흰 공
  const small = i => { const c = document.createElement('canvas'); c.width = c.height = 48; c.getContext('2d').drawImage(i, 0, 0, 48, 48); return c; };
  img.a = small(img.A); img.q = small(img.N); img.w = small(img.W);
  useMonsters(img); T.useThings(img);
  return img;
}
const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z"/></svg>';
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  on: 'M4 9h3.5L12 5v14l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  off: 'M4 9h3.5L12 5v14l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5',
};
const icon = (name, label, fn) => { const b = btn('', fn, 'ico ' + name); b.innerHTML = svg(ICON[name]); b.setAttribute('aria-label', label); return b; };
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const btn = (text, fn, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

export async function mount(root, ctx) {
  const img = await loadAssets(), M = window.Matter, data = ctx.data, stats = data.stats;
  if (!document.querySelector('link[data-g1]')) await new Promise(r => { const l = el('link'); l.rel = 'stylesheet'; l.href = here('game.css'); l.dataset.g1 = 1; l.onload = l.onerror = r; document.head.append(l); });
  const box = el('div', 'g1'), bg = el('div', 'bg'), cv = el('canvas'), top = el('div', 'top'), ammoEl = el('div', 'ammo'), tip = el('div', 'tip'), aimEl = el('div', 'aim');
  box.append(bg, cv, top, ammoEl, tip, aimEl); root.append(box);
  const g = cv.getContext('2d');
  let k = 1, ox = 0, oy = 0, dpr = 1, dead = false, low = ctx.store.get('low', false), lag = 0;
  let st = null, sim = null, ammo = {}, type = 'n', shots = [], aim = null, parts = [], booms = [], shake = 0, over = 0, dirty = true;
  let active = 0, leaves = 0, meter = null, foes = null, veil = null, floats = [], combo = null, slow = 0, slowAt = 0, punch = 0, flash = 0, gustDue = false, tease = 0, finger = false, sound = ctx.store.get('sound', false), ac;

  const info = id => data.stages[id] || { b: 0, sc: 0, c: 0, f: 0, ok: 0 };
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const unlocked = s => { if (ctx.demo) return true; if (s === BONUS) return !!info('m14').ok; const i = ALL.indexOf(s); return i === 0 || !!info(ALL[i - 1].id).ok || !!info(s.id).ok; };

  // ── 소리 (기본 꺼짐) ──
  const sounds = new Map();
  function noise(dur, freq, vol) {
    if (!sound) return;
    try {
      ac ||= new AudioContext(); const n = ac.createBufferSource(); let b = sounds.get(dur);
      if (!b) { b = ac.createBuffer(1, ac.sampleRate * dur | 0, ac.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; sounds.set(dur, b); }
      const f = ac.createBiquadFilter(), v = ac.createGain(); f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = vol; n.buffer = b; n.connect(f).connect(v).connect(ac.destination); n.start();
    } catch {}
  }

  // 높이가 f0 에서 f1 로 미끄러지는 소리: 비명·연쇄·유리 소리
  function tone(f0, f1, dur, vol, wave = 'sine', at = 0) {
    if (!sound) return;
    try { ac ||= new AudioContext(); const t = ac.currentTime + at, o = ac.createOscillator(), v = ac.createGain(); o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + dur); } catch {}
  }

  // ── 바람 ── 학번·단계·몇 번째 발인지로만 정해진다. 다시 들어와도 같은 바람이라 '약한 바람 나올 때까지 새로고침'이 통하지 않는다
  function gust(i) {
    if (!st?.gust) return st?.wind || 0;
    let h = 2166136261; for (const c of `${ctx.seed}|${st.id}|${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) % (st.gust * 2 + 1) - st.gust;
  }

  // ── 도전 기록 ── 쏘는 순간 기기에 저장하므로 새로고침해도 쏜 포탄은 기록에 남는다
  const code = a => a.map(([x, p, t, w]) => t + x + '/' + p + (w ? '~' + w : '')).join(' ');
  function commit(id, r, sh, star, score, extra = {}) {
    digest(stats, ID[id], sh, r, extra.used);
    ctx.record({ s: id, r, st: star, sc: score, d: Math.round(extra.d || 0), l: extra.l || 0, sh: code(sh) }, stats, notes(stats, ALL));
    ctx.store.set('try', null);
  }
  const old = ctx.store.get('try', null);
  if (old && ID[old.id] && old.shots.length) commit(old.id, 'quit', old.shots, 0, 0, old);
  const keep = () => ctx.store.set('try', { id: st.id, shots, d: active / 60, l: leaves, boom: sim.boomed, used: [...sim.used] });
  function abandon() { if (st && !over && shots.length) commit(st.id, 'quit', shots, 0, 0, { d: active / 60, l: leaves, boom: sim.boomed, used: [...sim.used] }); over = over || 1; }

  // ── 화면 ──
  function size() {
    const r = box.getBoundingClientRect(); if (!r.width) return;
    dpr = Math.min(devicePixelRatio || 1, (low ? 800 : st?.mega ? 1000 : 1400) / r.width); cv.width = r.width * dpr; cv.height = r.height * dpr;
    k = Math.min(r.width / W, r.height / H); ox = (r.width - W * k) / 2; oy = r.height - H * k; dirty = true;
    ammoEl.style.cssText = `--cx:${ox + (PIVOT.x - 6) * k}px;--lx:${ox + (PIVOT.x - 92) * k}px;top:${oy + (GY + 10) * k}px`; // 바퀴 바로 아래
    // 배경 땅과 물리 땅의 높이를 맞춘다
    // 그림이 화면 맨 위까지 덮어야 한다. 모자라면 땅 그림이 위에 되풀이된다.
    const bk = Math.max(r.width / W, (r.height - (H - GY) * k) / GY); bg.style.backgroundSize = `${W * bk}px ${H * bk}px`; bg.style.backgroundPosition = `center bottom ${(H - GY) * k - (H - GY) * bk}px`;
  }
  const ro = new ResizeObserver(size); ro.observe(box);
  function closeVeil() { veil?.remove(); veil = null; }
  function openVeil(cls = '') { closeVeil(); veil = el('div', 'veil ' + cls); box.append(veil); return veil; }

  function map() {
    abandon(); stopStage(); const v = openVeil('map'), h = el('header');
    bg.style.backgroundImage = `url(${here('img/bg-earth.webp')})`; box.classList.remove('dark');
    const mine = [...ALL, BONUS].map(t => info(t.id)), total = mine.reduce((a, x) => a + x.sc, 0), sum = mine.reduce((a, x) => a + x.b, 0);
    h.append(btn('← 나가기', () => ctx.exit()), el('b', '', '성 무너뜨리기'), el('span', '', `★ ${sum} / ${STAGES.length * 3} · 총 ${Math.min(1000, total)}점`)); v.append(h);
    const next = ALL.find(s => !info(s.id).ok), grid = el('div', 'cards');
    for (const t of [...ALL, BONUS]) {
      const i = info(t.id), lock = !unlocked(t), name = t === BONUS ? '보너스' : t.no ? String(t.no) : '연습 ' + t.id.slice(1);
      const b = btn('', () => play(t), `k${t === BONUS ? 5 : t.ch || 0} ${lock ? 'lock' : t === next ? 'next' : i.ok || i.c ? 'done' : ''}`);
      b.append(el('b', '', name));
      if (lock) b.append(el('i', 'key'));
      else {
        if (t.no) { const s = el('span', 'st'); s.append(el('u', '', '★'.repeat(i.b)), '★'.repeat(3 - i.b)); b.append(s); }
        if (t.no || t === BONUS) if (i.c) b.append(el('strong', '', `${i.sc}점`), el('small', '', `${i.c}번 도전`)); else b.append(el('small', '', t === next ? '시작' : '도전 전'));
        else b.append(el('small', '', i.ok ? '완료' : '시작'));
      }
      b.disabled = lock; b.setAttribute('aria-label', name + (lock ? ' 잠김' : '')); grid.append(b);
    }
    v.append(grid);
  }

  function stopStage() { sim?.destroy(); sim = null; st = null; aim = snap = null; recoil = 0; shotAngle = 45; finger = false; floats = []; combo = null; slow = punch = tease = flash = 0; top.replaceChildren(); ammoEl.replaceChildren(); tip.textContent = aimEl.textContent = ''; dirty = true; }
  function play(s) {
    closeVeil(); stopStage(); st = s; size(); sim = createSim(M, s); over = 0; shots = []; parts = []; booms = []; active = leaves = 0; gustDue = false; sim.wind = gust(0);
    ammo = { ...(s.ammo || { n: Infinity }) }; type = Object.keys(ammo)[0];
    bg.style.backgroundImage = `url(${here(`img/bg-${s.world || 'earth'}.webp`)})`; box.classList.toggle('dark', s.world === 'moon');
    hud(); say(s.hint || (s === BONUS ? '최대한 떨어뜨리기' : GEAR[s.gear] || (s.no === 0 ? `${s.goal[0]}% 이상 떨어뜨리기` : '')));
    if (s.id === 'p1' && !info('p1').ok) { finger = true; place('당겨서 놓기'); }
  }
  let sayT; function say(t) { clearTimeout(sayT); if (t) tip.replaceChildren(el('span', '', t)); tip.style.opacity = t ? 1 : 0; if (t && !st?.hint) sayT = setTimeout(() => tip.style.opacity = 0, 3500); }
  const left = () => Object.values(ammo).reduce((a, b) => a + b, 0);
  function hud() {
    const soundB = icon(sound ? 'on' : 'off', sound ? '소리 끄기' : '소리 켜기', () => { sound = !sound; ctx.store.set('sound', sound); hud(); noise(.2, 900, .3); });
    const title = [st === BONUS ? '보너스' : st.no ? `${st.no}단계` : `연습 ${st.id.slice(1)}`, ...(st.world ? [WORLD[st.world]] : [])].join(' · ');
    const back = btn(title, map, 'back'); back.setAttribute('aria-label', '단계 고르기');
    top.replaceChildren(back, el('span', 'sp'), soundB);
    const skip = st.no ? info(st.id).f >= 5 && !info(st.id).ok : !info(st.id).ok && st !== BONUS && shots.length >= 12;
    foes = null;
    if (skip) top.append(btn('건너뛰기', () => { abandon(); commit(st.id, 'skip', [], 0, 0); next(); }));
    meter = null;
    if (st.aim) { // 남은 몬스터 얼굴
      const m = el('div', 'foes'); const face = (it, i, f) => { const c = el('canvas'); c.width = c.height = 88; const q = c.getContext('2d'); q.translate(44, 48); q.scale(1.4, 1.4); f(q, i, {}); m.append(c); return [c, it]; }; foes = [...sim.monsters.map((x, i) => face(x, i, monster)), ...sim.pets.map((x, i) => face(x, i, T.cat)), ...sim.gems.map((x, i) => face(x, i, T.gem)), ...(sim.crown ? [face(sim.crown, 0, T.crown)] : [])]; top.append(m); gauge();
    } else if (st !== BONUS && st.no) {
      const m = el('div', 'meter'), fill = el('u'), num = el('b', '', '0%'); m.append(fill, num);
      const ticks = st.goal.map((g, i) => { const t = el('s'); t.innerHTML = STAR; t.style.left = g + '%'; t.title = `별 ${i + 1}개 ${g}%`; m.append(t); return t; });
      m.setAttribute('role', 'progressbar'); m.setAttribute('aria-label', '떨어뜨림'); top.append(m); meter = { el: m, fill, num, ticks }; gauge();
    }
    // 남은 포탄: 대포 아래 작은 점. 쓴 것은 흐리게
    ammoEl.replaceChildren(...(st.ammo ? Object.entries(ammo).map(([t, n]) => { const b = btn('', () => { if (ammo[t]) { type = t; hud(); } }, t === type ? 'on' : ''), many = Object.keys(ammo).length > 1;
      b.setAttribute('aria-label', `${SHOTS[t].name} ${n}개`);
      for (let j = 0; j < st.ammo[t]; j++) { const i = img[t === 'n' && st.mega ? 'white' : t].cloneNode(); i.alt = ''; if (j >= n) i.className = 'used'; b.append(i); }
      if (many) b.append(SHOTS[t].name.replace(' 포탄', '')); b.disabled = !n; return b; }) : []));
    ammoEl.classList.toggle('many', Object.keys(ammo).length > 1);
  }
  function next() { const i = ALL.indexOf(st), n = ALL[i + 1]; st = null; n ? play(n) : map(); }

  // 별 기준표: 떨어뜨린 비율. 이번 결과 칸을 강조
  function starTable(s, star) {
    const t = el('div', 'rule'), rule = { monster: ['', '하나 남김', '모두', '모두 + 포탄 남김'], pet: sim.pets.length > 1 ? ['', '하나 놓침', '하나 놓침 + 포탄 남김', '모두 구함'] : ['', '구함', '포탄 1발 남김', '포탄 2발 남김'], crown: s.par ? [0, 0, '골인', '포탄 남김'] : ['', '골인', '포탄 1발 남김', '포탄 2발 남김'], gem: ['', '도둑만 쫓음', '보석 일부 남김', '보석 모두 남김'] }[s.aim];
    for (const x of [3, 2, 1]) if (!s.aim || rule[x]) { const c = el('div', x === star ? 'on' : ''); c.append(el('span', '', '★'.repeat(x)), el('b', '', s.aim ? rule[x] : `${s.goal[x - 1]}%`), el('small', '', `${SCORE[x]}점`)); t.append(c); }
    return t;
  }
  // 위쪽의 '떨어뜨림' 막대. 세 눈금이 별 기준
  function gauge() {
    foes?.forEach(([c, x]) => { c.classList.toggle('off', !!(x.out || x.lost || x.gem && (x.gone || x.b.position.y > x.floor + 6))); c.classList.toggle('ok', !!(x.saved || x.crown && x.in > 14)); });
    if (!meter || !sim) return; const r = sim.ruin(); meter.fill.style.width = meter.num.textContent = r + '%'; meter.el.setAttribute('aria-valuenow', r);
    meter.ticks.forEach((t, i) => t.classList.toggle('on', r >= st.goal[i]));
  }
  function finish() {
    const n = shots.length, extra = { d: active / 60, l: leaves, boom: sim.boomed, used: [...sim.used] }, s = st; let v;
    if (s === BONUS) {
      const ruin = sim.ruin(), score = Math.min(80, Math.round(ruin * 1.6)), best = info('bonus').sc, first = !info('bonus').c;
      commit(s.id, 'win', shots, 0, score, extra); v = openVeil();
      const list = el('ol'); v.append(el('h2', '', `${ruin}% 떨어뜨림`), el('p', '', `${score}점` + (first ? '' : score > best ? ' · 새 기록!' : ` · 내 최고 ${best}점`)), list);
      list.append(el('li', '', '순위 불러오는 중…'));
      ctx.rank('bonus').then(r => { if (r.err) throw 0; list.replaceChildren(...r.top.map(x => { const li = el('li'); li.append(el('span', '', x.place + '위'), el('span', '', x.name), el('span', '', x.v + '점')); return li; })); if (r.me > 5) list.append(el('li', '', `나는 ${r.me}위`)); }).catch(() => list.replaceChildren(el('li', '', '순위 불러오기 실패')));
      const r = el('div', 'row'); r.append(btn('단계 고르기', map), btn('다시 도전', () => play(s), 'main')); v.append(r); return;
    }
    const ruin = sim.ruin(), got = starsOf(sim, s, left()), alive = s.aim === 'crown' ? 0 : s.aim ? (sim.monsters.length || sim.pets.length) - sim.down() : 0, pet = s.aim === 'pet';
    const head = s.aim === 'crown' ? (got ? '골인!' : '골인 실패') : pet ? (alive ? `${alive}마리 놓침` : '모두 구함!') : alive ? (got ? '한 마리 남음' : `${alive}마리 남음`) : '모두 떨어뜨림!';
    if (got) {
      const star = s.no ? got : 0;
      commit(s.id, 'win', shots, star, SCORE[star], extra); v = openVeil(); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .22, .16, 'triangle', i * .1));
      if (s.no) { const x = el('div', 'stars'); for (let i = 0; i < star; i++) x.append(el('i', '', '★')); x.append('★'.repeat(3 - star)); v.append(x); }
      v.append(el('h2', '', s.aim ? head : s.no ? `${ruin}% 함락!` : '성공!'), el('p', '', s.note));
      if (s.no) v.append(starTable(s, star));
      const r = el('div', 'row'); if (s.no) r.append(btn('단계 고르기', map), btn('다시', () => play(s))); r.append(btn('다음', next, 'main')); v.append(r);
    } else {
      commit(s.id, 'fail', shots, 0, 0, extra); v = openVeil('soft'); const f = info(s.id).f;
      v.append(el('h2', '', s.aim ? head : `${ruin}%`));
      const r = el('div', 'row'); r.append(btn('단계 고르기', map)); if (f >= 5 && !info(s.id).ok) r.append(btn('건너뛰기 (별 0개)', () => { commit(s.id, 'skip', [], 0, 0); next(); }));
      r.append(btn('다시 도전', () => play(s), 'main')); v.append(r);
    }
  }

  // ── 조작 ── 아무 곳이나 누르고 뒤로 당겼다 놓기. 손가락 하나만 받는다.
  const toScreen = (x, y) => [ox + x * k, oy + y * k];
  let pid = null, from = null, shotAngle = 45, recoil = 0, snap = null;
  const canAim = () => st && sim && !veil && !over && !sim.balls.length && left() > 0;
  cv.onpointerdown = e => {
    if (pid !== null) return; e.preventDefault();
    if (sim?.balls.length) { sim.split(); return; }
    if (!canAim()) return;
    const r = cv.getBoundingClientRect(), wx = (e.clientX - r.left - ox) / k, wy = (e.clientY - r.top - oy) / k;
    const [hx, hy] = hub();
    if (Math.hypot(wx - hx, wy - hy) > GRAB) { finger = false; say('주황색 손잡이 당기기'); dirty = true; const s0 = st; setTimeout(() => { if (st === s0 && pid === null) { aimEl.textContent = ''; say(st.hint || ''); } }, 2000); return; }
    pid = e.pointerId; from = [e.clientX, e.clientY]; cv.setPointerCapture(pid); finger = false; aimEl.textContent = '';
  };
  cv.onpointermove = e => {
    if (e.pointerId !== pid) return;
    const dx = from[0] - e.clientX, dy = e.clientY - from[1], len = Math.hypot(dx, dy); dirty = true;
    if (len < 14) { aim = null; aimEl.textContent = ''; return; } // 제자리로 되돌리면 취소
    let a = Math.round(Math.atan2(dy, dx) * 180 / Math.PI); // 알까기처럼 당긴 반대쪽, 모든 방향
    let p = Math.max(20, Math.min(100, Math.round(len / (MAXPULL * k) * 100))); // 1씩 부드럽게
    if (st.lock?.angle) a = st.lock.angle; if (st.lock?.power) p = st.lock.power;
    aim = [a, p];
  };
  function place(t) { aimEl.textContent = t; const q = toScreen(PIVOT.x - 110, PIVOT.y - 190); aimEl.style.left = Math.max(10, q[0]) + 'px'; aimEl.style.top = q[1] + 'px'; }
  cv.onpointerup = e => { if (e.pointerId !== pid) return; pid = null; const a = aim; aim = null; aimEl.textContent = ''; dirty = true; if (a && canAim()) fire(...a); };
  cv.onpointercancel = e => { if (e.pointerId === pid) { pid = null; aim = null; aimEl.textContent = ''; dirty = true; } };
  function fire(a, p) {
    shots.push([a, p, type, sim.wind]); ammo[type]--; keep(); combo = { base: sim.down(), n: 0, t: 0 }; gustDue = true; tease = 0;
    shotAngle = a; recoil = 1; snap = { a, p, t: 8 };
    sim.fire(a, p, type);
    if (!ammo[type]) type = Object.keys(ammo).find(t => ammo[t]) || type;
    if (!st.hint) say(''); hud(); noise(.35, 500, .7);
  }

  // ── 꼼수 대비: 화면을 내리면 물리와 시간이 멈추고 이탈 횟수가 남는다. 조준 중이면 취소된다.
  const onHide = () => { if (document.hidden && st && !over) { leaves++; pid = null; aim = null; aimEl.textContent = ''; if (shots.length) keep(); } last = 0; };
  document.addEventListener('visibilitychange', onHide);

  // ── 그리기 ──
  const MEGAPARTS = 200, MAXPARTS = 110; // 저사양 태블릿: 파편 수를 묶어 둔다
  const spray = (n, f) => { for (let i = 0; i < n && parts.length < (low ? MAXPARTS * .7 : st?.mega ? MEGAPARTS : MAXPARTS); i++) parts.push(f(i)); };
  const rnd = n => (Math.random() - .5) * n;
  const say2 = (text, x, y, size = 34, color = '#fff', t = 46) => floats.push({ text, x, y, size, color, t, max: t });
  // 큰 충돌에서 잠깐 느려지고 화면이 살짝 당겨진다. 연달아 걸리지 않게 사이를 둔다
  function hitstop(ms, power) { const now = performance.now(); if (now - slowAt < 420) return; slowAt = now; slow = ms; punch = Math.max(punch, power); }
  function chunks(e, glue) { // 깨진 조각은 그 블록 그림을 잘라 쓴다
    const i = img.skin[glue]?.[e.kind] || img[e.kind]; if (!i) return;
    const w = i.width / 3, h = i.height / 3, big = st.mega ? 1.9 : 1; spray(glue ? 7 : st.mega ? (e.kind > 'Z' ? 4 : 8) : 6, n => ({ x: e.x + rnd(40), y: e.y + rnd(40), vx: rnd(13 * big) + (st.mega ? 3 : 0), vy: (-Math.random() * 9 - 1) * big, r: (13 + Math.random() * 13) * (st.mega ? (e.kind > 'Z' ? .75 : 1.25) : 1), a: Math.random() * 6, img: i, sx: n % 3 * w, sy: (n / 3 | 0) % 3 * h, sw: w, sh: h, t: 55 }));
  }
  function effects() {
    let hits = 0;
    for (const e of sim.events.splice(0)) {
      if (e.t === 'hit' && st.mega && ++hits > 2) continue;
      if (e.t === 'break') { chunks(e, e.glue); const c = DUST[e.glue === 'ice' || e.kind === 'G' ? 'I' : e.kind] || DUST.S; spray(st.mega ? 2 : 5, i => ({ x: e.x, y: e.y, vx: rnd(9), vy: -Math.random() * 7, r: 4 + Math.random() * 7, a: Math.random() * 6, c: c[i % 2], t: 42 })); if (!st.mega || Math.random() < .25) noise(.18, e.glue === 'ice' || 'IG'.includes(e.kind) ? 7000 : 1500, st.mega ? .6 : .35); if (e.glue === 'ice' || e.kind === 'G') tone(2600 + rnd(900), 1500, .12, .08, 'triangle'); if (e.glue === 'stone') { shake = Math.max(shake, 11); hitstop(170, .035); } }
      if (e.t === 'boom' && e.mega) { booms.push({ x: e.x, y: e.y, t: 0, size: 1.9 }); flash = .75; shake = 42; hitstop(330, .09); noise(1.3, 260, 1); noise(.35, 2500, .8); tone(150, 28, .9, 1); spray(26, i => ({ x: e.x, y: e.y, vx: rnd(44), vy: rnd(36) - 8, r: 8 + Math.random() * 14, a: 0, c: ['#ffd36b', '#ff7a3d', '#4a444f', '#fff3c4'][i % 4], t: 46 })); spray(8, () => ({ x: e.x + rnd(150), y: e.y + rnd(90), vx: rnd(4), vy: -Math.random() * 3 - 1, r: 34 + Math.random() * 30, puff: 1, a: 0, c: '#8d8791', t: 42 })); }
      else if (e.t === 'boom') { booms.push({ x: e.x, y: e.y, t: 0 }); shake = 18; hitstop(260, .05); noise(.8, 320, 1); tone(120, 35, .5, .7); spray(12, i => ({ x: e.x, y: e.y, vx: rnd(24), vy: rnd(24), r: 6 + Math.random() * 8, a: 0, c: ['#ffd36b', '#f0855d', '#5b5560'][i % 3], t: 34 })); }
      if (e.t === 'split') noise(.1, 3000, .2);
      if (e.t === 'clink') { const c = DUST[e.kind === 'ice' ? 'I' : 'S']; spray(e.crack ? 11 : 4, i => ({ x: e.x, y: e.y, vx: rnd(10) - 2, vy: -Math.random() * 6, r: 5 + Math.random() * 6, a: Math.random() * 6, c: c[i % 2], t: 32 })); if (e.crack) { shake = Math.max(shake, 9); noise(.2, 1200, .5); } say2(e.kind === 'ice' ? '쩍!' : e.crack ? '쩌적!' : '퉁!', e.x, e.y - 34, 28, '#e8f3fb', 30); tone(e.kind === 'ice' ? 2300 : 420, e.kind === 'ice' ? 2100 : 200, .16, .2, 'triangle'); }
      if (e.t === 'save') { say2(sim.crown ? '골인!' : '구했다!', e.x, e.y - 50, 44, '#ffe08a', 60); [523, 784, 1047].forEach((f, i) => tone(f, f, .16, .2, 'triangle', i * .08)); spray(14, i => ({ x: e.x, y: e.y, vx: rnd(12), vy: -Math.random() * 9, r: 7 + Math.random() * 6, a: Math.random() * 6, c: ['#ffd34e', '#ff8fa0', '#8fd6ff'][i % 3], t: 48 })); }
      if (e.t === 'lost') { say2('앗!', e.x, e.y - 40, 40, '#ffb3a8'); tone(500, 160, .4, .2, 'sawtooth'); }
      if (e.t === 'stick') { say2('철썩!', e.x, e.y - 34, 28, '#e3cfff', 30); noise(.12, 600, .4); }
      if (e.t === 'crack') { say2('뚝!', e.x, e.y - 20, 30, '#e8f3fb', 30); tone(2300, 1500, .14, .2, 'triangle'); }
      if (e.t === 'ko') { say2(e.why === 'pet' ? '야옹!' : e.why === 'fall' ? '으악!' : '퍽!', e.x, e.y - 48, 36, '#ffe08a'); tone(1100, 260, .42, .25, 'sawtooth'); if (e.why !== 'fall') { shake = Math.max(shake, 9); hitstop(160, .03); } }
      if (e.t === 'poof') { spray(9, () => ({ x: e.x + rnd(30), y: e.y + rnd(20), vx: rnd(5), vy: -Math.random() * 3 - .5, r: 16 + Math.random() * 14, puff: 1, a: 0, c: '#ffffff', t: 30 })); noise(.16, 900, .4); }
      if (e.t === 'pop' || e.t === 'cut' || e.t === 'warp' || e.t === 'boing') { const c = e.t === 'pop' ? ['#e8453c', '#ff8a80'] : e.t === 'cut' ? ['#c99a55', '#8a6130'] : ['#bfe6ff', '#ffffff']; spray(10, i => ({ x: e.x, y: e.y, vx: rnd(8), vy: -Math.random() * 6, r: 4 + Math.random() * 6, a: Math.random() * 6, c: c[i % 2], t: 36 })); noise(.12, e.t === 'pop' ? 5000 : e.t === 'warp' ? 2400 : 900, .35); }
      if (e.t === 'hit' && e.v > 5) { shake = Math.max(shake, Math.min(10, e.v * .6)); if (e.v > 13) hitstop(90, .02); spray(4, () => ({ x: e.x, y: e.y, vx: rnd(6), vy: -Math.random() * 3, r: 5, a: 0, c: '#ffffff', t: 22 })); noise(.14, 700, Math.min(.6, e.v / 22)); }
    }
    // 연쇄: 한 발로 떨어뜨린 수. 몬스터는 2부터, 블록은 3부터
    if (combo && sim.down() - combo.base > combo.n) { combo.n = sim.down() - combo.base; if (combo.n >= (sim.monsters.length ? 2 : 3)) { combo.t = 80; tone(420 * 1.06 ** Math.min(24, combo.n * 2), 520 * 1.06 ** Math.min(24, combo.n * 2), .14, .18, 'triangle'); } }
    if (gustDue && !sim.balls.length) { gustDue = false; sim.wind = gust(shots.length); if (sim.monsters.length && combo && !combo.n && sim.down() < sim.monsters.length) tease = 90; }
  }
  function step() {
    active++; sim.step(); effects();
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .3; p.a += .15; p.t--; } parts = parts.filter(p => p.t > 0);
    for (const b of booms) b.t++; booms = booms.filter(b => b.t < 26); flash *= .72; shake *= .86; punch *= .9; if (tease) tease--; if (combo?.t) combo.t--;
    for (const f of floats) { f.y -= .7; f.t--; } floats = floats.filter(f => f.t > 0);
    recoil *= .85; if (snap && --snap.t <= 0) snap = null;
    if (over || !shots.length) { if (sim.live) dirty = true; return; }
    // 성공하면 무너지는 모습을 잠깐 보여 주고, 실패는 모두 멈춘 뒤에 정한다
    // 별 3개 목표를 넘기면 바로, 아니면 포탄을 다 쓰고 모두 멈춘 뒤에 끝낸다
    gauge();
    if (st !== BONUS && (sim.ruin() >= st.goal[2] || sim.done())) { sim.wonAt ||= sim.time; if (sim.time - sim.wonAt > 85) { over = 1; finish(); } }
    else if (!left() && (sim.settled() || sim.nearlyStill())) { over = 1; finish(); }
  }
  function spr(i, x, y, w, h, a) { g.save(); g.translate(x, y); if (a) g.rotate(a); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); }
  // 알까기식 조준: 대포의 손잡이를 잡고 당긴다. 원은 세기만큼 차오르고, 손가락까지 빛줄기가 이어진다
  const RING = 38, HD = 58, MAXPULL = 170; // 화면 왼쪽·아래 여백 안에서 끝까지 당길 수 있는 길이
  const GRAB = 140; // 손잡이에서 이 거리 안을 눌러야 잡힌다
  // 손잡이는 포신 위에 있다. 마지막으로 쏜 방향을 따라 포신과 함께 움직인다
  const facing = () => aim ? aim[0] : shotAngle; // 조준하는 동안 포신이 따라간다
  const hub = () => [PIVOT.x + HD * Math.cos(facing() * Math.PI / 180), PIVOT.y - HD * Math.sin(facing() * Math.PI / 180)];
  const glow = (x, y, r, rgb, a) => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(${rgb},${a})`); c.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const handle = (x, y) => { glow(x, y, 44, '255,150,60', .9); glow(x, y, 24, '255,255,255', 1); const c = g.createRadialGradient(x - 5, y - 6, 2, x, y, 17); c.addColorStop(0, '#ffd27a'); c.addColorStop(1, '#ee7b2b'); g.fillStyle = c; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); };
  function band([a, p]) {
    const r = a * Math.PI / 180, far = MAXPULL * p / 100, [hx, hy] = hub(), x = hx - Math.cos(r) * far, y = hy + Math.sin(r) * far;
    const rgb = p > 75 ? '226,82,44' : p > 45 ? '244,136,44' : '250,180,48', top = -Math.PI / 2, end = top + Math.PI * 2 * p / 100;
    g.save(); g.lineCap = 'round';
    // 원 둘레의 번지는 빛
    const halo = g.createRadialGradient(hx, hy, RING - 12, hx, hy, RING + 12);
    halo.addColorStop(0, `rgba(${rgb},0)`); halo.addColorStop(.5, `rgba(${rgb},.28)`); halo.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = halo; g.beginPath(); g.arc(hx, hy, RING + 12, 0, 7); g.arc(hx, hy, RING - 12, 0, 7, true); g.fill();
    g.lineWidth = 4; g.strokeStyle = '#ffffffb0'; g.beginPath(); g.arc(hx, hy, RING, 0, 7); g.stroke();
    g.shadowColor = `rgb(${rgb})`; g.shadowBlur = 12; g.lineWidth = 6; g.strokeStyle = `rgb(${rgb})`; g.beginPath(); g.arc(hx, hy, RING, top, end); g.stroke();
    g.shadowBlur = 0;
    glow(hx + Math.cos(end) * RING, hy + Math.sin(end) * RING, 12, '255,255,255', 1);
    // 당긴 곳으로 모이는 가는 빛줄기
    const face = Math.atan2(y - hy, x - hx), line = g.createLinearGradient(hx, hy, x, y);
    line.addColorStop(0, `rgba(${rgb},.25)`); line.addColorStop(1, `rgba(${rgb},1)`);
    g.strokeStyle = line; g.lineWidth = 3.5;
    if (far > RING + 8) for (const d of [-1.05, 1.05]) { g.beginPath(); g.moveTo(hx + Math.cos(face + d) * RING, hy + Math.sin(face + d) * RING); g.lineTo(x, y); g.stroke(); }
    handle(x, y);
    g.restore();
  }
  // 바람은 글자 대신 날리는 나뭇잎으로 보여 준다. 셀수록 많고 빠르다
  function breeze(w) {
    const t = performance.now() / 1000, n = 4 + Math.abs(w) * 5, speed = Math.abs(w) * 75, wrap = (v, m) => ((v % m) + m) % m;
    for (let i = 0; i < n; i++) {
      const x = wrap(i * 397 + Math.sign(w) * t * speed * (.8 + i % 5 * .1), W + 200) - 100, y = 90 + i * 211 % 600 + Math.sin(t * 2 + i) * 16;
      g.strokeStyle = '#ffffffb0'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - Math.sign(w) * speed * .12, y - 7, x - Math.sign(w) * speed * .25, y); g.stroke();
      g.fillStyle = ['#8cbf6a', '#b9cf63', '#e0b45c'][i % 3]; g.beginPath(); g.ellipse(x + Math.sign(w) * 8, y, 9, 4.5, t * w + i, 0, 7); g.fill();
    }
  }
  // 장치 그리기. 뒤에 있는 것(받침·탑·문·줄)부터
  function at(b, f) { g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle); f(); g.restore(); }
  function gears() {
    for (const q of sim.slopes) if (q.snow) T.snowHill(g, q.at, GY); else { const [x0, y0, x1, y1] = q.at; for (const t of [.12, .5, .88]) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + 10; g.drawImage(img['='], x - 8, y, 16, GY - y); } spr(img.plank, q.b.position.x, q.b.position.y, Math.hypot(x1 - x0, y1 - y0), 20, q.b.angle); }
    for (const c of sim.cushions) T.cushion(g, c, GY);
    if (sim.basket) T.basket(g, sim.basket);
    for (const d of sim.shelves) if (d.thin) { g.fillStyle = '#4aa3d880'; g.fillRect(d.x - d.w / 2 - 14, d.y + 26, d.w + 28, GY - d.y - 26); g.fillStyle = '#2f7fb890'; g.fillRect(d.x - d.w / 2 - 14, d.y + 70, d.w + 28, GY - d.y - 70); } else if (d.ship) T.ship(g, d, GY, img.plank); else { // 돌기둥 위의 선반. 매달린 선반은 기울어질 수 있다
      if (d.move) g.drawImage(img.plank, d.x - d.w / 2, d.y + d.h + 8, d.w + d.move[0], 18); // 레일
      if (d.pivot) g.drawImage(img.base, d.x - 42, d.y + d.h - 6, 84, 54);
      for (const p of d.posts) if (d.fuse) { const n = Math.max(1, Math.round((GY - p.top) / 62)), h = (GY - p.top) / n; for (let i = 0; i < n; i++) g.drawImage(img.W, p.x - 31, p.top + i * h, 62, h + 1); } else { const n = Math.max(1, Math.round((GY - p.top) / 120)), h = (GY - p.top) / n; for (let i = 0; i < n; i++) g.drawImage(img.P, p.x - 32, p.top + i * h, 64, h + 1); }
      if (d.ice) { const n = Math.max(1, Math.round(d.w / S)), w = d.w / n; for (let i = 0; i < n; i++) g.drawImage(img.I, d.x - d.w / 2 + i * w, d.y, w + 1, d.h); } else spr(img.plank, d.b.position.x, d.b.position.y, d.w, d.h + 2, d.b.angle);
    }
    for (const m of sim.mills) { g.globalAlpha = .6; g.drawImage(img.tower, m.x - 56, m.y - 34, 112, GY - m.y + 34); g.globalAlpha = 1; }
    for (const q of sim.portals) { g.drawImage(img.pin, q.x - 43, q.y - 62, 86, 124); g.drawImage(img.pout, q.to[0] - 43, q.to[1] - 62, 86, 124); }
    for (const o of sim.pads) { const p = o.b.position, h = o.w * .38; if (p.y < GY - 40) { g.save(); g.translate(p.x + 26, (p.y + GY) / 2); g.rotate(Math.PI / 2); g.drawImage(img.plank, -(GY - p.y) / 2, -11, GY - p.y, 22); g.restore(); } g.save(); g.translate(p.x, p.y); g.rotate(o.b.angle); g.scale(1, 1 - (o.t / 12) * .12); g.drawImage(img.pad, -o.w * .52, -h * .2, o.w * 1.04, h); g.restore(); }
    for (const w of sim.seesaws) { g.drawImage(img.base, w.x - 46, w.y - 8, 92, GY - w.y + 8); spr(img.plank, w.b.position.x, w.b.position.y, w.len, 28, w.b.angle); }
    for (const r of sim.ropes) { const seg = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay); g.save(); g.translate(ax, ay); g.rotate(-Math.atan2(bx - ax, by - ay)); g.drawImage(img.rope, -6, 0, 12, l); g.restore(); };
      if (!r.tie) seg(r.x, -40, r.x, r.y); if (r.cut) seg(r.x, r.y, r.x, r.y + 26); else { const k = sim.knot(r); seg(r.x, r.y, k.x, k.y); } }
    for (const b of sim.balloons) if (!b.popped) { const q = sim.balloonAt(b), p = b.d.b.position, a = b.d.b.angle; g.strokeStyle = '#6b5436'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.x + Math.cos(a) * b.off + Math.sin(a) * 12, p.y + Math.sin(a) * b.off - Math.cos(a) * 12); g.lineTo(q.x, q.y + b.r * 1.3); g.stroke(); g.drawImage(img.balloon, q.x - b.r, q.y - b.r * 1.1, b.r * 2, b.r * 2.65); }
    for (const p of sim.plates) if (!p.gone) { g.drawImage(img.I, p.b.position.x - p.w / 2, p.b.position.y - 9, p.w, 18); g.strokeStyle = '#6fb4dc'; g.lineWidth = 1.5; g.strokeRect(p.b.position.x - p.w / 2, p.b.position.y - 9, p.w, 18); }
    for (const q of sim.bridges) spr(img['='], q.b.position.x, q.b.position.y, 28, q.len, q.b.angle);
    for (const d of sim.decks) spr(img.plank, d.b.position.x, d.b.position.y, d.w, 26, d.b.angle);
    for (const o of sim.props) if (!o.gone) { const p = o.b.position; if (o.kind === 'C') at(o.b, () => T.icicle(g, o.len)); else if (o.kind === 'S') at(o.b, () => T.snowball(g, o.r)); else if (o.kind === 'T') at(o.b, () => T.cart(g)); else if (o.kind === 'O') at(o.b, () => T.boulder(g, o.r)); else if (o.kind === 'B') spr(img.B, p.x, p.y, 60, 60, o.b.angle); else { const h = o.r * 2 * 170 / 130, a = o.b.angle, dy = -(h / 2 - o.r); spr(img.iron, p.x - Math.sin(a) * dy, p.y + Math.cos(a) * dy, o.r * 2, h, a); } }
  }
  const fireball = document.createElement('canvas'); fireball.width = fireball.height = 128;
  { const q = fireball.getContext('2d'), c = q.createRadialGradient(64, 64, 6, 64, 64, 64); c.addColorStop(0, '#fffbe6'); c.addColorStop(.45, '#ffd36b'); c.addColorStop(.8, '#f0855d'); c.addColorStop(1, '#f0855d00'); q.fillStyle = c; q.fillRect(0, 0, 128, 128); }
  function draw() {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (!sim) return;
    const q = shake > .5 ? shake : 0, d = dpr * k; g.setTransform(d, 0, 0, d, ox * dpr + (Math.random() - .5) * q * d, oy * dpr + (Math.random() - .5) * q * d);
    if (punch > .002) { g.translate(W / 2, GY); g.scale(1 + punch, 1 + punch); g.translate(-W / 2, -GY); }
    // 땅에 닿은 것 아래에 그림자
    g.fillStyle = '#1d2d4026';
    const shade = (x, w) => { g.beginPath(); g.ellipse(x, GY + 2, w, 9, 0, 0, 7); g.fill(); };
    shade(176, 92);
    for (const s of sim.statics) if (s.b.position.y > GY - S) shade(s.b.position.x, s.w * .65);
    for (const b of sim.blocks) if (!b.gone && b.b.position.y > GY - S) shade(b.b.position.x, b.w * .65);
    gears(); // 밧줄이 바위 뒤에서 내려오도록 먼저
    for (const s of sim.statics) spr(s.ice ? img.I : img.rock, s.b.position.x, s.b.position.y, s.w, s.h);
    for (const b of sim.blocks) if (!b.gone && !b.mon && !b.pet && !b.gem && !b.crown) { const a = b.b.angle; spr(img.skin[b.glue || b.was]?.[b.kind] || img[b.kind], b.b.position.x - Math.sin(a) * b.oy, b.b.position.y + Math.cos(a) * b.oy, b.w, b.h, a); if (b.crack) crack(b, a); } // 지붕은 무게중심이 그림 가운데보다 아래
    const shot = sim.balls[0]?.body.position, now = performance.now() / 1000;
    sim.monsters.forEach((m, i) => { if (m.gone) return; const p = m.b.position; g.save(); g.translate(p.x + (shot && !m.out ? Math.sin(now * 60 + i) * 1.4 : 0), p.y); g.rotate(m.b.angle);
      monster(g, i, { out: m.out, scared: !!shot, tease: tease > 0, t: now + i * 1.7, look: shot ? Math.atan2(shot.y - p.y, shot.x - p.x) - m.b.angle : null }); g.restore(); });
    sim.pets.forEach((p, i) => { if (!p.gone) at(p.b, () => T.cat(g, i, { out: p.out, saved: p.saved, scared: !!shot, t: now + i })); });
    for (const p of sim.gems) if (!p.gone) at(p.b, () => T.gem(g)); if (sim.crown && !sim.crown.gone) { const c = sim.crown.b, k2 = sim.basket, lift = sim.crown.in ? Math.max(0, c.position.y - (k2.y - k2.h + 14)) : 0; g.save(); g.translate(0, -lift); at(c, () => T.crown(g)); g.restore(); } if (sim.basket) T.basket(g, sim.basket, true);
    const w = sim.wind || 0;
    if (w) breeze(w);
    for (const b of sim.balls) spr(img[b.type === 'n' && st.mega ? 'white' : b.type], b.body.position.x, b.body.position.y, b.r * 2, b.r * 2, b.body.angle);
    for (const m of sim.mills) spr(img.blades, m.x, m.y, m.len * 2.06, m.len * 2.06, sim.time * m.v); // 날개는 포탄보다 앞
    // 포신은 조준 방향을 따라 돌고, 쏘면 뒤로 밀렸다가 돌아온다.
    const rad = facing() * Math.PI / 180, back = recoil * 26, bx = -Math.cos(rad) * back, by = Math.sin(rad) * back * .3;
    const flip = Math.cos(rad) < 0 ? -1 : 1, tilt = flip < 0 ? 180 - facing() : facing(); // 왼쪽으로 쏠 때는 대포를 뒤집는다
    g.save(); g.translate(PIVOT.x + bx, PIVOT.y + by); g.scale(flip, 1); g.rotate((20 - tilt) * Math.PI / 180); g.drawImage(img.barrel, -90, -61, 200, 101); g.restore();
    g.save(); g.translate(PIVOT.x + bx * .6, 0); g.scale(flip, 1); g.drawImage(img.carriage, -86, 700, 160, 88); g.restore();
    if (aim) band(aim);
    else if (snap) band([snap.a, snap.p * snap.t / 8]);
    else if (finger) { // 첫 판: 손잡이를 잡고 뒤로 당기는 손가락을 반복해서 보여 줌
      const t = (performance.now() % 1800) / 1800, p = 100 * Math.min(1, t * 1.5), r = 45 * Math.PI / 180, far = MAXPULL * p / 100, [hx, hy] = hub();
      band([45, p]);
      glow(hx - Math.cos(r) * far, hy + Math.sin(r) * far, 52, '255,255,255', .85); handle(hx - Math.cos(r) * far, hy + Math.sin(r) * far);
    }
    else if (canAim()) { g.lineWidth = 4; g.strokeStyle = '#ffffffc0'; g.beginPath(); g.arc(...hub(), 27, 0, 7); g.stroke(); handle(...hub()); } // 잡는 곳
    for (const p of parts) { g.globalAlpha = Math.min(1, p.t / 20); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.a); if (p.img) g.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, -p.r, -p.r, p.r * 2, p.r * 2); else if (p.puff) { g.globalAlpha *= .8; g.beginPath(); g.arc(0, 0, p.r * (1.4 - p.t / 50), 0, 7); g.fill(); } else g.fillRect(-p.r / 2, -p.r / 2, p.r, p.r); g.restore(); }
    for (const b of booms) { const t = b.t / 26, r = (40 + 170 * (1 - (1 - t) ** 3)) * (b.size || 1); g.globalAlpha = 1 - t; g.drawImage(fireball, b.x - r, b.y - r, r * 2, r * 2); if (b.size) { g.lineWidth = 16 * (1 - t); g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(b.x, b.y, r * 1.25, 0, 7); g.stroke(); } }
    if (flash > .03) { g.globalAlpha = flash; g.fillStyle = '#fff6dc'; g.fillRect(-60, -60, W + 120, H + 120); }
    g.globalAlpha = 1;
    for (const f of floats) { g.globalAlpha = Math.min(1, f.t / 14); word(f.text, f.x, f.y, f.size * (1 + .5 * Math.max(0, 1 - (f.max - f.t) / 7)), f.color); }
    if (combo?.t && combo.n >= (sim.monsters.length ? 2 : 3)) { g.globalAlpha = Math.min(1, combo.t / 16); word(combo.n + '연쇄!', W / 2, 250, Math.min(110, 58 + combo.n * 4) * (1 + .3 * Math.max(0, (combo.t - 72) / 8)), '#ffb52e'); }
    g.globalAlpha = 1;
  }
  // 금: 한 번 맞은 벽. 블록마다 모양이 조금씩 다르다
  function crack(b, a) {
    g.save(); g.translate(b.b.position.x, b.b.position.y); g.rotate(a + (b.home.x * 7 + b.home.y) % 4 * 1.57); g.lineCap = g.lineJoin = 'round';
    for (const [c, w, o] of [['#ffffff90', 2, 1.5], ['#1c2233', 3.5, 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const l of [[-30, -8, -14, -3, -4, 4, 9, -2, 30, 6], [-4, 4, -10, 17, -3, 30], [9, -2, 5, -16, 14, -30], [-14, -3, -20, -20]]) { g.moveTo(l[0] + o, l[1] + o); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i] + o, l[i + 1] + o); } g.stroke(); }
    g.restore();
  }
  function word(t, x, y, size, color) { g.font = `700 ${size}px 'Gowun Dodum',sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = size * .2; g.strokeStyle = '#33415c'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); }
  let last = 0, acc = 0;
  function loop(t) {
    if (dead) return; requestAnimationFrame(loop);
    if (document.hidden) { last = 0; return; }
    const raw = t - (last || t), dt = Math.min(raw, st?.mega ? 34 : 80);
    // 움직이는 동안 느린 화면(초당 22장 아래)이 쌓이면 가벼운 화면으로 바꾼다
    if (!low && sim?.balls.length + parts.length > 0) { lag = raw > 45 ? lag + 1 : Math.max(0, lag - .25); if (lag > 12) { low = true; ctx.store.set('low', true); size(); } } acc += slow > 0 ? dt * .22 : dt; slow -= dt; last = t; let busy = false;
    while (acc >= 1000 / 60) { acc -= 1000 / 60; if (sim && !veil) { if (sim.live && !veil) { step(); busy = true; } else if (shots.length && (sim.balls.length || parts.length || booms.length || floats.length || tease || combo?.t || shake > .5 || !sim.settled() || (!over && (sim.wonAt || !left())))) { step(); busy = true; } else active++; } }
    if (busy || dirty || ((finger || sim?.wind || st?.aim) && !veil)) { draw(); dirty = false; } // 멈춰 있을 때는 그리지 않아 배터리를 아낀다
  }
  size(); requestAnimationFrame(loop);
  // 첫 발이 버벅이지 않게, 화면이 비는 동안 크게 터지는 계산을 한 번 미리 돌려 둔다
  { const s = STAGES.find(x => x.mega); let m, n = 0; const warm = () => { if (dead || st) return m?.destroy(); if (!m) { m = createSim(M, s); m.fire(24, 100, 'p'); } for (let i = 0; i < 8; i++, n++) m.step(); m.events.length = 0; if (n < 240) setTimeout(warm, 16); else m.destroy(); }; if (s) setTimeout(warm, 300); }
  const n = ALL.find(s => !info(s.id).ok); !ctx.demo && n === PRACTICE[0] ? play(n) : map();
  return { unmount() { abandon(); dead = true; ro.disconnect(); clearTimeout(sayT); document.removeEventListener('visibilitychange', onHide); sim?.destroy(); ac?.close(); box.remove(); }, debug: { get sim() { return sim; }, play: id => play(ID[id]) } };
}
