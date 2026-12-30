// 모든 단계 점검: node tools/check-levels.mjs
// 풀이대로 하면 별 3개인지, 아무렇게나 해서 / 시작하자마자 다 끊어서 별 3개가 나오는지
import { readFile } from 'fs/promises';
import { LEVELS } from '../games/01/levels.js';
import { run } from './make-levels.mjs';
const sol = JSON.parse(await readFile(new URL('solutions.json', import.meta.url)));
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let bad = 0;
for (const [n, L] of LEVELS.entries()) {
  const { s } = run(L, sol[L.id]), ok = s.state === 'win' && s.got === 3; if (!ok) bad++;
  const names = [...L.ropes.map((_, i) => 'c' + i), ...(L.balloon || L.bubbles ? ['p'] : [])];
  let lucky = 0; const N = Number(process.env.N || 100);
  for (let t = 0; t < N; t++) {
    const order = [...names].sort(() => rnd() - .5).slice(0, 1 + rnd() * names.length | 0);
    const r = run(L, order.map(a => [a, rnd() * 300 | 0]), null, 500).s; if (r.state === 'win' && r.got === 3) lucky++;
  }
  console.log(String(n + 1).padStart(2), ok ? '풀림' : `안 풀림 ${s.state} 별${s.got}`, '아무렇게나 별3', Math.round(lucky / N * 100) + '%');
}
console.log(bad ? bad + '개 안 풀림' : '모두 풀림');
