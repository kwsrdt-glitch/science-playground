import { W, H, LEVELS } from './levels.js';
import { createSim, step, cut, STEP } from './sim.js';

const here = p => new URL(p, import.meta.url).href;
const NAMES = ['mon-idle', 'mon-open', 'mon-eat', 'mon-happy', 'mon-sad', 'candy', 'star', 'pin', 'rope', 'star-on', 'star-off', 'back', 'retry'];
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

export async function mount(root, ctx) {
  if (!document.querySelector('link[data-g1]')) { const l = el('link'); l.rel = 'stylesheet'; l.href = here('game.css'); l.dataset.g1 = 1; document.head.append(l); }
  const img = {};
  await Promise.all(NAMES.map(n => new Promise(ok => { const i = img[n] = new Image(); i.onload = i.onerror = ok; i.src = here(`img/${n}.webp`); })));

  const level = LEVELS[0];
  const box = el('div', 'g1'), cv = el('canvas'), g = cv.getContext('2d');
  const button = (name, fn) => { const b = el('button'), i = el('img'); i.src = here(`img/${name}.webp`); b.append(i); b.onclick = fn; return b; };
  const hint = el('div', 'hint', level.hint);
  box.append(cv, el('div', 'top', button('back', () => ctx.exit()), el('div', 'num', '1단계'), button('retry', () => restart())), hint);
  root.append(box);

  // 화면에 맞춤. 저사양 태블릿을 위해 픽셀 수는 1.5배까지만
  let scale = 1, ratio = 1;
  const fit = () => { scale = Math.min(box.clientWidth / W, box.clientHeight / H) || 1; ratio = Math.min(devicePixelRatio || 1, 1.5);
    cv.style.width = W * scale + 'px'; cv.style.height = H * scale + 'px'; cv.width = W * scale * ratio; cv.height = H * scale * ratio; };
  addEventListener('resize', fit); fit();

  let sim, sparks, trail, endAt, end, saved, spent, leaves, last = 0, acc = 0, raf, dead = false;
  const tried = () => ctx.data.stages[level.id]?.c || 0;

  // 끊은 판만 기록한다. 중간에 나가거나 다시 하면 '중단'으로 남는다
  function save(result) {
    if (saved || !sim.cuts) return; saved = true;
    const won = result === 'win', st = won ? sim.got : 0, n = tried() + 1;
    const line = ['1단계', won || ctx.data.stages[level.id]?.ok ? '해결' : '미해결', n + '번', level.problem, level.force, won ? level.how : '', '', '', '', '', '', ''].join(' | ');
    ctx.record({ s: level.id, r: result, st, sc: won ? 4 + st * 12 : 0, d: Math.round(spent), l: leaves, sh: `끊기 ${sim.cuts}, 별 ${sim.got}` }, {}, [line]);
  }
  function restart() {
    if (sim) save('quit');
    end?.remove(); end = null; sim = createSim(level); sparks = []; trail = []; endAt = 0; saved = false; spent = 0; leaves = 0; hint.hidden = tried() > 0;
  }
  function finish() {
    const stars = el('div', 'stars', ...[0, 1, 2].map(i => { const x = el('img'); x.src = here(`img/star-${i < sim.got ? 'on' : 'off'}.webp`); return x; }));
    end = el('div', 'end', stars, el('div', 'btns', button('back', () => ctx.exit()), button('retry', () => restart())));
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
    for (const s of sim.stars) if (!s.got) draw('star', s.x, s.y + Math.sin(t / 380 + s.y) * 4, 66, Math.sin(t / 600 + s.y) * .12);
    if (sim.state !== 'win') draw('candy', c.x, c.y, 66, Math.max(-.5, Math.min(.5, (c.x - c.px) * .08)));
    for (const p of sparks) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, 7 * p.life + 2, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    [0, 1, 2].forEach(i => draw(i < sim.got ? 'star-on' : 'star-off', 300 + i * 58, i === 1 ? 44 : 50, 50));
    g.lineCap = 'round'; g.strokeStyle = '#fff';
    trail = trail.filter(s => performance.now() - s[4] < 140);
    for (const [x1, y1, x2, y2, born] of trail) { g.lineWidth = 9 * (1 - (performance.now() - born) / 140); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  }
  const burst = (x, y, color, n) => { for (let i = 0; i < n; i++) { const a = i / n * 7, v = 120 + Math.random() * 220; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color }); } };

  function frame(t) {
    if (dead) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
    for (acc += dt; acc >= STEP; acc -= STEP) step(sim);
    if (sim.state === 'play') spent += dt;
    for (const e of sim.events.splice(0)) {
      if (e.t === 'star') burst(e.x, e.y, '#ffc83d', 14);
      if (e.t === 'cut') burst(e.x, e.y, '#c9945a', 7);
      if (e.t === 'eat') { endAt = sim.time; burst(...level.monster, '#ff8fab', 22); save('win'); }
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
