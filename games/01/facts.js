// 발사 기록에서 '실제로 한 조작'만 골라 생활기록부 참고 문장을 만든다. 의도나 이해는 적지 않는다.
// shots: [[각도, 힘, 종류], ...]
const ro = n => n + ([0, 3, 6].includes(n % 10) ? '으로' : '로'), eul = n => n + ([2, 4, 5, 9].includes(n % 10) ? '를' : '을');
const avg = a => a && a[1] ? Math.round(a[0] / a[1]) : 0;
const plus = (s, k, v) => { const a = s[k] || [0, 0]; s[k] = [a[0] + v, a[1] + 1]; };
export function digest(s, stage, shots, result, before, stars, booms) {
  if (!shots.length) return s;
  s.shots = (s.shots || 0) + shots.length; s.boom = (s.boom || 0) + (booms || 0);
  // 한 단계 안에서 하나만 고정하고 다른 하나를 연달아 바꾼 최대 횟수
  // 힘과 각도는 1 단위라 3 안의 차이는 '같게 유지한 것'으로 본다. 처음 값(base)과 비교해 조금씩 밀려가는 것은 막는다.
  if (s.run?.id !== stage.id) s.run = { id: stage.id, last: null, a: 1, p: 1 };
  const r = s.run, locked = !!stage.lock;
  for (const [a, p] of shots) {
    if (r.last) {
      const da = Math.abs(a - r.last[0]) > 3, dp = Math.abs(p - r.last[1]) > 3;
      if (Math.abs(p - r.bp) <= 3) r.a += da; else { r.a = 1; r.bp = r.last[1]; if (Math.abs(p - r.bp) <= 3) r.a += da; else r.bp = p; }
      if (Math.abs(a - r.ba) <= 3) r.p += dp; else { r.p = 1; r.ba = r.last[0]; if (Math.abs(a - r.ba) <= 3) r.p += dp; else r.ba = a; }
      const ka = locked ? 'prA' : 'runA', kp = locked ? 'prP' : 'runP';
      if (stage.lock?.angle == null) s[ka] = Math.max(s[ka] || 0, r.a);
      if (stage.lock?.power == null) s[kp] = Math.max(s[kp] || 0, r.p);
    }
    else { r.ba = a; r.bp = p; }
    r.last = [a, p];
  }
  const st = (s.st ||= {})[stage.id] ||= { first: shots[0], n: 0 };
  st.n++; st.t = [...new Set([...(st.t || []), ...shots.map(x => x[2])])];
  if (result === 'win') {
    const w = shots[shots.length - 1];
    if (!st.win) { st.win = w; st.at = st.n; }
    if (w[0] <= 40) st.low = w[0]; if (w[0] >= 55) st.high = w[0];
    if (stage.no) plus(s, stage.world || 'earth', w[1]);
    if (before > 0 && stars > before) st.up = [st.up ? st.up[0] : before, stars];
  }
  return s;
}
export function sentences(s, stages) {
  const out = [], st = s.st || {}, by = Object.fromEntries(stages.map(x => [x.id, x])), won = Object.keys(st).filter(k => st[k].win && by[k]?.no);
  const no = k => by[k].no + '단계';
  if (s.runA >= 3) out.push(`발사하는 힘을 거의 같게 유지하고 각도를 연속 ${s.runA}가지로 바꾸어 포탄이 날아간 거리의 차이를 확인함.`);
  else if (s.prA >= 3) out.push(`연습에서 힘이 고정된 상태로 각도를 ${s.prA}가지로 바꾸어 포물선 경로의 차이를 확인함.`);
  if (s.runP >= 3) out.push(`발사 각도를 거의 같게 유지하고 힘을 연속 ${s.runP}가지로 바꾸어 도달 거리의 차이를 확인함.`);
  else if (s.prP >= 3) out.push(`연습에서 각도가 고정된 상태로 힘을 ${s.prP}가지로 바꾸어 도달 거리의 차이를 확인함.`);
  const both = won.find(k => st[k].low && st[k].high);
  if (both) out.push(`${no(both)}를 낮은 각도(${st[both].low}°)와 높은 각도(${st[both].high}°)로 모두 통과하여 서로 다른 포물선 경로로 같은 목표에 도달함.`);
  const wind = won.filter(k => by[k].wind).map(k => [k, st[k].first, st[k].win, by[k].wind]).find(([, a, b, w]) => w < 0 ? b[1] > a[1] : b[1] < a[1]);
  if (wind) out.push(wind[3] < 0
    ? `맞바람이 부는 ${no(wind[0])}에서 발사하는 힘을 ${wind[1][1]}에서 ${ro(wind[2][1])} 높여 통과함.`
    : `뒤에서 바람이 부는 ${no(wind[0])}에서 발사하는 힘을 ${wind[1][1]}에서 ${ro(wind[2][1])} 낮춰 통과함.`);
  const mass = won.find(k => st[k].t?.includes('h') && st[k].t.length > 1);
  if (mass) out.push(`${no(mass)}에서 질량이 다른 포탄을 모두 발사하여 충돌 결과의 차이를 확인하고 ${st[mass].win[2] === 'h' ? '질량이 큰 포탄' : '질량이 작은 포탄'}으로 통과함.`);
  const e = avg(s.earth), m = avg(s.moon), j = avg(s.jupiter);
  if (m && m < e) out.push(`중력이 지구의 약 6분의 1인 달에서 평균 발사 힘을 ${e}에서 ${ro(m)} 낮춰 통과함.`);
  if (j) out.push(`중력이 지구의 약 2.5배인 목성에서 평균 발사 힘 ${ro(j)} 성을 선반에서 떨어뜨려 통과함.`);
  if (s.boom >= 3) out.push(`폭탄을 터뜨려 성을 선반에서 떨어뜨리는 방법을 ${s.boom}회 사용함.`);
  const hard = won.filter(k => st[k].at >= 4).sort((a, b) => st[b].at - st[a].at)[0];
  if (hard) out.push(`${no(hard)}를 ${st[hard].at}번째 도전에서 통과하였으며, 첫 발의 각도 ${st[hard].first[0]}°·힘 ${eul(st[hard].first[1])} ${st[hard].win[0]}°·${ro(st[hard].win[1])} 조정함.`);
  const up = won.filter(k => st[k].up).length;
  if (up) out.push(`이미 통과한 ${up}개 단계에 다시 도전하여 떨어뜨린 비율을 높임.`);
  return out;
}
