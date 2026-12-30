// 조작이 적은 단계에 줄을 더해 다시 푼다: node tools/harden.mjs 단계번호...
import { writeFile } from 'fs/promises';
import { SPECS, make } from './make-levels.mjs';
const PINS = [[640, 70, 1.3], [160, 70, 1.3], [720, 220, 1.2], [80, 230, 1.2], [400, 40, 1.4], [520, 110, 1.5], [280, 110, 1.5]];
for (const n of process.argv.slice(2).map(Number)) {
  const base = SPECS.find(s => s.n === n);
  let done = false;
  // 먼저 줄 두 개를 더해 보고, 안 되면 하나
  for (const count of [2, 1]) {
    for (let k = 0; k < PINS.length && !done; k++) {
      const add = count === 2 ? [PINS[k], PINS[(k + 3) % PINS.length]] : [PINS[k]];
      const m = base.o.ropes.length, idx = add.map((_, i) => 'c' + (m + i)).join(' ');
      const spec = { ...base, plans: [`${base.plans[0]} ${idx}`], o: { ...base.o, ropes: [...base.o.ropes, ...add] } };
      const b = make(spec, 260);
      if (b) { done = true; await writeFile(`/tmp/hard${n}.json`, JSON.stringify(b)); console.log(n, '조작', b.plan.length, '여유', b.min.toFixed(2)); }
    }
    if (done) break;
  }
  if (!done) console.log(n, '못 찾음');
}
