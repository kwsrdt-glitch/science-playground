import { W, H, LEVELS } from './levels.js';
import { createSim, step, cut, STEP } from './sim.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['mon-idle', 'mon-open', 'mon-eat', 'mon-happy', 'mon-sad', 'candy', 'pin', 'rope'];
const STAR = 'M50 6c3 0 5 2 6 5l8 20 22 2c7 1 9 7 4 11L74 58l5 22c2 7-4 11-10 7L50 76 31 87c-6 4-12 0-10-7l5-22L10 44c-5-4-3-10 4-11l22-2 8-20c1-3 3-5 6-5z';
const starSvg = () => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${STAR}"/></svg>`;
const starRow = cls => { const r = el('div', cls); for (let i = 0; i < 3; i++) { const x = el('i'); x.innerHTML = starSvg(); r.append(x); } return r; };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

export async function mount(root, ctx) {
  if (!document.querySelector('link[data-g1]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = here('game.css'); l.dataset.g1 = 1; document.head.append(l); }
  const img = {}, star = new Path2D(STAR);
  await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));

  const num = () => LEVELS.indexOf(level) + 1, solved = l => !!ctx.data.stages[l.id]?.ok;
  let level = LEVELS.find(l => !solved(l)) || LEVELS[0], map = null;
  const box = el('div', 'g1'), cv = el('canvas'), g = cv.getContext('2d');
  const back = el('button', 'back'); back.onclick = () => openMap(); back.setAttribute('aria-label', '단계 고르기');
  const retry = el('button', 'ico'); retry.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.5-5.8M6 2.5v4h4"/></svg>'; retry.onclick = () => restart(); retry.setAttribute('aria-label', '다시');
  const hud = starRow('got'), tip = el('span'), hint = el('div', 'hint', tip);
  box.append(cv, el('div', 'top', back, retry), hud, hint);
  root.append(box);

  // 화면에 맞춤. 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let scale = 1, ratio = 1;
  const fit = () => { scale = Math.min(box.clientWidth / W, box.clientHeight / H) || 1; ratio = Math.min(devicePixelRatio || 1, 1.5);
    cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px'; cv.width = W * scale * ratio; cv.height = H * scale * ratio; };
  addEventListener('resize', fit); fit();

  let sim, sparks, trail, endAt, end, saved, spent, leaves, last = 0, acc = 0, raf, dead = false;
  const tried = () => ctx.data.stages[level.id]?.c || 0;

  // 단계 고르기. 수업에서는 앞 단계를 깨야 다음이 열린다(체험판은 모두 열림)
  function openMap() {
    if (sim) save('quit'); saved = true; finger = null;
    map?.remove();
    const out = el('button', 'back', '나가기'); out.onclick = () => ctx.exit();
    const cards = LEVELS.map((l, i) => {
      const b = el('button', 'card', el('b', '', String(i + 1))), st = ctx.data.stages[l.id]?.b || 0, row = starRow('mini');
      [...row.children].forEach((x, k) => x.classList.toggle('on', k < st)); b.append(row);
      b.disabled = !ctx.demo && i > 0 && !solved(LEVELS[i - 1]); b.onclick = () => { level = l; map.remove(); map = null; restart(); };
      return b;
    });
    map = el('div', 'map', el('div', 'top', out), el('div', 'cards', ...cards)); box.append(map);
  }

  // 끊은 판만 기록한다. 중간에 나가거나 다시 하면 '중단'으로 남는다
  function save(result) {
    if (saved || !sim.cuts) return; saved = true;
    const won = result === 'win', st = won ? sim.got : 0, n = tried() + 1;
    const line = [num() + '단계', won || ctx.data.stages[level.id]?.ok ? '해결' : '미해결', n + '번', level.problem, level.force, won ? level.how : '', '', '', '', '', '', ''].join(' | ');
    ctx.record({ s: level.id, r: result, st, sc: won ? 4 + st * 12 : 0, d: Math.round(spent), l: leaves, sh: `끊기 ${sim.cuts}, 별 ${sim.got}` }, {}, [line]);
  }
  function restart() {
    if (sim) save('quit');
    end?.remove(); end = null; sim = createSim(level); sparks = []; trail = []; endAt = 0; saved = false; spent = 0; leaves = 0; back.textContent = num() + '단계'; tip.textContent = level.hint || ''; hint.hidden = !level.hint || tried() > 0;
  }
  function finish() {
    const stars = starRow('stars'); [...stars.children].forEach((x, i) => x.classList.toggle('on', i < sim.got));
    const next = LEVELS[num()], out = el('button', '', '단계'), again = el('button', next ? '' : 'main', '다시'), go = next && el('button', 'main', '다음');
    if (go) go.onclick = () => { level = next; restart(); };
    out.onclick = () => openMap(); again.onclick = () => restart();
    end = el('div', 'end', stars, el('div', 'btns', out, again, ...(go ? [go] : [])));
    box.append(end);
  }

  // 손가락으로 긋기
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };
  let finger = null;
  cv.onpointerdown = e => { finger = { id: e.pointerId, p: at(e) }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (finger?.id !== e.pointerId) return; const p = at(e); trail.push([...finger.p, ...p, performance.now()]); if (cut(sim, ...finger.p, ...p)) hint.hidden = true; finger.p = p; };
  cv.onpointerup = cv.onpointercancel = () => finger = null;

  const hidden = () => { if (document.hidden) { finger = null; if (sim.state === 'play') leaves++; } else last = 0; };
  document.addEventListener('visibilitychange', hidden);

  const draw = (name, x, y, h, turn = 0, sy = 1) => { const i = img[name], w = h * i.width / i.height; g.save(); g.translate(x, y); g.rotate(turn); g.scale(1, sy); g.drawImage(i, -w / 2, -h / 2, w, h); g.restore(); };
  function paint(t) {
    g.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#dff1f7'); sky.addColorStop(1, '#fdf3e3'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#cfe8bd'; g.beginPath(); g.ellipse(W * .2, H + 120, 620, 190, 0, 0, 7); g.ellipse(W * .85, H + 140, 640, 210, 0, 0, 7); g.fill();
    const c = sim.candy, [mx, my] = level.monster;
    const near = Math.hypot(c.x - mx, c.y - my) < 250;
    const face = sim.state === 'win' ? (sim.time - endAt < .7 ? 'mon-eat' : 'mon-happy') : sim.state === 'fail' ? 'mon-sad' : near ? 'mon-open' : 'mon-idle';
    const breath = 1 + Math.sin(t / 420) * (face === 'mon-eat' ? .06 : .015);
    draw(face, mx, my - (breath - 1) * 80, 170, 0, breath);
    // 줄
    for (const l of sim.links) {
      const a = l.fade === undefined ? 1 : 1 - (sim.time - l.fade - .5) * 2;
      if (l.cut || a <= 0) continue;
      const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, len = Math.hypot(dx, dy), i = img.rope;
      g.save(); g.globalAlpha = Math.min(1, a); g.translate(l.a.x, l.a.y); g.rotate(Math.atan2(dy, dx)); g.drawImage(i, 40, 0, 40, i.height, -2, -6, len + 4, 12); g.restore();
    }
    for (const r of level.ropes) draw('pin', ...r.pin, 40);
    for (const s of sim.stars) if (!s.got) { g.save(); g.translate(s.x, s.y + Math.sin(t / 380 + s.y) * 3); g.scale(.56, .56); g.translate(-50, -50); g.fillStyle = '#f5a623'; g.fill(star); g.restore(); }
    if (sim.state !== 'win') draw('candy', c.x, c.y, 66, Math.max(-.5, Math.min(.5, (c.x - c.px) * .08)));
    for (const p of sparks) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, 7 * p.life + 2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    [...hud.children].forEach((x, i) => x.classList.toggle('on', i < sim.got));
    g.lineCap = 'round'; g.strokeStyle = '#fff';
    trail = trail.filter(s => performance.now() - s[4] < 140);
    for (const [x1, y1, x2, y2, born] of trail) { g.lineWidth = 9 * (1 - (performance.now() - born) / 140); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  }
  const burst = (x, y, color, n) => { for (let i = 0; i < n; i++) { const a = i / n * 7, v = 120 + Math.random() * 220; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color }); } };

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
    for (acc += dt; acc >= STEP; acc -= STEP) step(sim);
    if (sim.state === 'play' && !map) spent += dt;
    for (const e of sim.events.splice(0)) {
      if (e.t === 'star') burst(e.x, e.y, '#f5a623', 6);
      if (e.t === 'cut') burst(e.x, e.y, '#c9945a', 4);
      if (e.t === 'eat') { endAt = sim.time; burst(...level.monster, '#ff8fab', 8); save('win'); }
      if (e.t === 'miss') { endAt = sim.time; save('fail'); }
    }
    for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt * 1.8; }
    sparks = sparks.filter(p => p.life > 0);
    if (sim.state === 'win' && sim.time - endAt > 1.5 && !end) finish();
    if (sim.state === 'fail' && sim.time - endAt > 1) restart();
    paint(t);
  }
  restart(); raf = requestAnimationFrame(frame);

  return { unmount() { save('quit'); dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); document.removeEventListener('visibilitychange', hidden); } };
}
