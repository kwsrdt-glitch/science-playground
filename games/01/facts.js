// 생활기록부는 선생님이 쓴다. 여기서는 그 재료가 되는 사실만 단계마다 한 줄로 정리한다.
// 한 줄 = COLS 순서대로 ' | ' 로 이은 글. 관리자 화면이 나눠서 엑셀 '해결 과정' 시트에 넣는다. 의도나 이해는 적지 않는다.
// shots: [[각도, 힘, 종류, 바람], ...]
export const COLS = ['단계', '결과', '시도', '문제 상황', '관련 힘과 개념', '사용한 방법', '첫 발', '성공한 발', '시도하며 바꾼 것', '조건'];
export function digest(s, stage, shots, result, used = []) {
  if (!shots.length) return s;
  s.shots = (s.shots || 0) + shots.length;
  // 한 단계 안에서 하나만 고정하고 다른 하나를 연달아 바꾼 최대 횟수
  // 힘과 각도는 1 단위라 3 안의 차이는 '같게 유지한 것'으로 본다. 처음 값(base)과 비교해 조금씩 밀려가는 것은 막는다.
  if (s.run?.id !== stage.id) s.run = { id: stage.id, last: null, a: 1, p: 1 };
  const r = s.run;
  for (const [a, p] of shots) {
    if (r.last) {
      const da = Math.abs(a - r.last[0]) > 3, dp = Math.abs(p - r.last[1]) > 3;
      if (Math.abs(p - r.bp) <= 3) r.a += da; else { r.a = 1; r.bp = r.last[1]; if (Math.abs(p - r.bp) <= 3) r.a += da; else r.bp = p; }
      if (Math.abs(a - r.ba) <= 3) r.p += dp; else { r.p = 1; r.ba = r.last[0]; if (Math.abs(a - r.ba) <= 3) r.p += dp; else r.ba = a; }
      r.ma = Math.max(r.ma || 0, r.a); r.mp = Math.max(r.mp || 0, r.p);
    }
    else { r.ba = a; r.bp = p; }
    r.last = [a, p];
  }
  const st = (s.st ||= {})[stage.id] ||= { first: shots[0], n: 0 };
  st.n++; st.t = [...new Set([...(st.t || []), ...shots.map(x => x[2])])]; st.ra = Math.max(st.ra || 0, r.ma || 0); st.rp = Math.max(st.rp || 0, r.mp || 0);
  if (result === 'win') {
    const w = shots[shots.length - 1];
    st.u = [...new Set([...(st.u || []), ...used])];
    if (!st.win) { st.win = w; st.at = st.n; }
  }
  return s;
}
// 단계를 깰 때 실제로 쓴 것(sim.used) → [문제 상황, 관련 힘과 개념, 사용한 방법]
const HOW = {
  '무거운': ['두꺼운 벽 뒤에 목표가 있음', '질량과 충돌', '질량이 큰 물체를 충돌시켜 벽을 뚫음'],
  '폭발': ['단단히 이어진 구조물이라 부딪쳐도 부서지지 않음', '폭발의 힘, 중력', '일부를 폭발로 부수어 받침을 잃은 부분이 무너지게 함'],
  '밧줄': ['목표에 직접 닿기 어려움', '중력', '줄을 끊어 매달린 물체가 떨어지게 함'],
  '기둥': ['높은 받침 위에 구조물이 있음', '중력, 받치는 힘', '받치던 기둥을 없애 떨어지게 함'],
  '트램펄린': ['벽 뒤에 목표가 있음', '탄성력', '탄성체에 튕겨 방향을 바꿈'],
  '시소': ['높은 벽 너머에 목표가 있음', '지레의 원리', '지레의 한쪽에 힘을 가해 반대쪽 물체를 날려 보냄'],
  '풍선': ['구조물이 공중에 떠 있음', '떠받치는 힘과 중력', '풍선을 터뜨려 떨어지게 함'],
  '기우뚱': ['받침이 가운데 한 곳뿐인 구조물', '무게중심과 균형', '한쪽에 힘을 가해 기울어지게 함'],
  '문': ['막힌 공간 안에 목표가 있음', '운동 방향과 속력', '속력은 그대로 두고 방향이 바뀌는 통로로 보냄'],
  '풍차': ['움직이는 장애물이 길을 막음', '운동하는 물체의 위치 변화', '장애물이 비키는 때에 맞춰 보냄'],
  '폭탄': ['여러 물체가 흩어져 있음', '폭발의 힘과 거리', '폭탄을 터뜨려 둘레의 물체를 밀어냄'],
};
const GEARS = { '얼음 바닥': ['여러 물체를 밀어내야 함', '마찰력', '마찰력이 작은 면에서 옆으로 밀어 미끄러뜨림'], '앞턱': ['앞이 턱으로 막혀 있음', '포물선 운동과 중력', '높이 쏘아 위에서 떨어지게 함'] };
const BASE = ['떨어진 곳의 구조물을 받침에서 떨어뜨려야 함', '힘의 방향과 크기, 중력', '날려 보낸 물체를 직접 충돌시킴'];
const BALL = { n: '보통', h: '질량이 큰 것', s: '셋으로 나뉘는 것', x: '폭발하는 것' }, GRAV = { moon: '중력이 지구의 약 1/6', jupiter: '중력이 지구의 약 2.5배' };
export function notes(s, stages) {
  const st = s.st || {}, shot = x => x ? `방향 ${x[0]}° 힘 ${x[1]}` : '', uniq = a => [...new Set(a)].join(', ');
  return stages.filter(x => x.no && st[x.id]).map(x => {
    const v = { t: [], ...st[x.id] }, tags = v.win ? Object.keys(HOW).filter(t => v.u?.includes(t)).slice(0, 3).map(t => HOW[t]) : [], rows = tags.length ? tags : [GEARS[x.gear] || BASE];
    const change = [v.ra >= 3 && `힘을 같게 두고 방향을 ${v.ra}가지로 바꿈`, v.rp >= 3 && `방향을 같게 두고 힘을 ${v.rp}가지로 바꿈`, v.t.length > 1 && `물체의 종류를 바꿈(${v.t.map(t => BALL[t]).join(', ')})`].filter(Boolean).join(', ');
    const w = v.win ? v.win[3] ?? x.wind : 0, cond = [GRAV[x.world], w && (w < 0 ? '맞바람' : '뒷바람')].filter(Boolean).join(', ');
    return [x.no + '단계', v.win ? '해결' : '미해결', v.win ? `${v.at}번째에 해결 (모두 ${v.n}번)` : `${v.n}번`, v.win || rows[0] !== BASE ? uniq(rows.map(r => r[0])) : '', uniq(rows.map(r => r[1])), v.win ? uniq(rows.map(r => r[2])) : '', shot(v.first), shot(v.win), change, cond].join(' | ');
  });
}
