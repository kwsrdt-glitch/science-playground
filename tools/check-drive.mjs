// 험지 주행 점검: 무거운 짐을 놓은 자리마다 계속 밟기와 조심 운전으로 몰아 본 결과. node tools/check-drive.mjs [full|care]
import { Drive, rest } from '../games/09/rules.js';
import { LEVELS } from '../games/09/levels.js';
const L = LEVELS[0], put = xs => { const l = [null, null, null]; for (let i = 0; i < 3; i++) if (!(l[i] = rest(L.cargo, l, i, xs[i]))) return null; return l; };
const care = d => { const X = d.x, pitch = d.car.getAngle() - Math.atan2(d.road.h(X + 2.9) - d.road.h(X), 2.9), g = d.road.holes[0][0]; if (pitch > .28) return [0, 0]; if (X > g - 12 && X < g) return d.speed < 7 ? [1, 0] : [0, 0]; const t = [1.5, 4, 6].some(k => 'bh'.includes(d.road.kind(X + k)?.t || '-')) ? 3 : X < 30 ? 9 : 4; return d.speed < t ? [1, 0] : d.speed > t + 1.2 ? [0, 1] : [0, 0]; };
const run = (load, p) => { const d = new Drive(L, load); let m = 0, at = 0; for (let n = 0; n < 4200 && d.state === 'go' && n - at < 360; n++) { if (d.x > m + .3) { m = d.x; at = n; } d.step(...p(d)); } return d; };
for (const [name, p] of Object.entries({ full: () => [1, 0], care })) {
  if (process.argv[2] && process.argv[2] !== name) continue; console.log(name === 'full' ? '계속 밟기' : '조심 운전');
  for (const s of [-.53, -.25, 0, .25, .5, .75, 1, 1.2, 1.43]) { const seen = new Set(), c = {}; let n = 0;
    for (const a of [-.68, -.2, .2, .6, 1, 1.58]) for (const b of [-.68, -.2, .2, .6, 1, 1.58]) { const l = put([s, a, b]), k = JSON.stringify(l); if (!l || seen.has(k)) continue; seen.add(k); n++; const d = run(l, p), r = d.state === 'win' ? '★' + d.stars() : d.why || 'stuck'; c[r] = (c[r] || 0) + 1; }
    console.log(String(s).padStart(6), n, JSON.stringify(c)); }
}
