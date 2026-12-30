// 단계 정의. map은 위에서 아래로 쌓은 모양이다.
// W 나무, S 돌, I 얼음, B 폭탄, F 깃발, [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는), par: 별 3개를 받는 포탄 수
const c = (x, map, base) => ({ x, map, base });
export const PRACTICE = [
  { id: 'p1', title: '쏴 보기', note: '중력 때문에 휘는 길', castles: [c(640, ['F', 'W'])], hint: '깃발을 떨어뜨리면 성공' },
  { id: 'p2', title: '방향', note: '45° 근처에서 가장 멀리', castles: [c(1200, ['F', 'W', 'W'])] },
  { id: 'p3', title: '힘', note: '힘이 클수록 더 멀리', walls: [[720, 4]], castles: [c(930, ['F', 'W'])], hint: '담 넘기기' },
  { id: 'p4', title: '달에서', world: 'moon', note: '달의 중력: 지구의 1/6', castles: [c(1200, ['F', 'W', 'W'])], hint: '여기는 달' },
];
export const STAGES = [
  // 1장 각도와 힘
  { ch: 1, castles: [c(1180, ['F', 'W', 'W'])], ammo: { n: 2 }, par: 1, note: '방향과 힘이 정하는 길' },
  { ch: 1, walls: [[720, 6]], castles: [c(900, ['F', 'W'])], ammo: { n: 2 }, par: 1, note: '높은 각도로 담 넘기' },
  { ch: 1, walls: [[1290, 3]], roofs: [[1092, 4, 3]], castles: [c(1150, ['F', 'W'])], ammo: { n: 2 }, par: 1, note: '지붕 아래는 낮은 각도로' },
  { ch: 1, castles: [c(700, ['F', 'W', 'W']), c(1300, ['F', 'W', 'W'])], ammo: { n: 3 }, par: 2, note: '가까우면 작은 힘, 멀면 큰 힘' },
  { ch: 1, castles: [c(1200, ['F', 'W'], 5)], ammo: { n: 2 }, par: 1, note: '높은 목표에는 더 큰 힘' },
  { ch: 1, walls: [[900, 4], [1100, 4]], castles: [c(967, ['F', 'W'])], ammo: { n: 2 }, par: 1, note: '위에서 떨어지는 가파른 길' },
  { ch: 1, walls: [[640, 4]], castles: [c(960, ['F...F', 'W...W', 'W.B.W', 'WWWWW'])], ammo: { n: 2 }, par: 1, note: '폭발은 둘레를 밀어냄' },
  { ch: 1, walls: [[560, 2], [1430, 3]], roofs: [[1232, 3, 3]], castles: [c(760, ['F', 'W']), c(1300, ['F', 'W'])], ammo: { n: 3 }, par: 2, note: '하나는 높게, 하나는 낮게' },
  // 2장 바람과 재료
  { ch: 2, wind: 4, walls: [[800, 7]], castles: [c(1340, ['F', 'W'])], ammo: { n: 2 }, par: 1, note: '뒷바람: 작은 힘으로 멀리' },
  { ch: 2, wind: -5, walls: [[700, 4]], castles: [c(960, ['.F.', '[-]', 'I.I', 'I.I'])], ammo: { n: 2 }, par: 1, note: '맞바람: 더 큰 힘' },
  { ch: 2, wind: 3, walls: [[900, 1], [1220, 3]], roofs: [[1022, 4, 3]], castles: [c(1085, ['F', 'I'])], ammo: { n: 2 }, par: 1, note: '바람이 바꾸는 낮은 길' },
  { ch: 2, wind: -3, castles: [c(960, ['S', 'S', 'S', 'S', 'S', 'S', 'S']), c(1066, ['F'])], ammo: { n: 2 }, par: 1, note: '돌은 무거워서 덜 움직임' },
  { ch: 2, wind: -4, castles: [c(560, ['F', 'W', 'W', 'W', 'W']), c(1100, ['F', 'W'], 4)], ammo: { n: 3 }, par: 2, note: '센 바람, 크게 휘는 길' },
  { ch: 2, wind: 5, walls: [[1080, 4], [1280, 4]], castles: [c(1147, ['F', 'W'])], ammo: { n: 2 }, par: 1, note: '바람까지 계산한 가파른 길' },
  // 3장 질량과 충돌
  { ch: 3, walls: [[1330, 3]], roofs: [[1132, 4, 3]], castles: [c(920, ['S', 'S']), c(1190, ['F', 'W'])], ammo: { n: 1, h: 1 }, par: 1, note: '무거운 포탄: 짧은 거리, 큰 충격' },
  { ch: 3, castles: [c(760, ['F', 'W']), c(1000, ['F', 'W', 'W']), c(1240, ['F', 'W', 'W', 'W'])], ammo: { s: 2, n: 1 }, par: 2, note: '갈라진 조각, 서로 다른 길' },
  { ch: 3, wind: -5, castles: [c(1080, ['F', 'S', 'S', 'S'])], ammo: { n: 1, h: 1 }, par: 1, note: '무거울수록 바람 영향 감소' },
  { ch: 3, walls: [[760, 4], [960, 4], [1160, 4]], castles: [c(827, ['F', 'W']), c(1027, ['F', 'W'])], ammo: { s: 2, n: 1 }, par: 2, note: '갈라서 두 곳 동시에' },
  { ch: 3, walls: [[1400, 3]], roofs: [[1202, 4, 3]], castles: [c(620, ['F', 'S', 'S', 'S']), c(1260, ['F', 'I'])], ammo: { h: 1, n: 1, s: 1 }, par: 2, note: '포탄마다 다른 쓰임' },
  { ch: 3, wind: -2, walls: [[520, 3]], castles: [c(640, ['F', 'W']), c(920, ['F', 'W'], 4), c(1300, ['F', 'W', 'W'])], ammo: { n: 2, h: 1, s: 1 }, par: 3, note: '질량과 속력에 따른 충돌' },
  // 4장 다른 별의 중력
  { ch: 4, world: 'moon', walls: [[760, 7]], castles: [c(940, ['F', 'W']), c(1400, ['F', 'W', 'W'])], ammo: { n: 3 }, par: 2, note: '달: 같은 힘, 훨씬 멀리' },
  { ch: 4, world: 'jupiter', walls: [[500, 4]], castles: [c(640, ['F', 'W'])], ammo: { n: 3 }, par: 1, note: '목성의 중력: 지구의 약 2.5배' },
  { ch: 4, world: 'moon', walls: [[640, 4], [1010, 3]], castles: [c(760, ['F', 'W']), c(1100, ['F', 'W'], 4), c(1350, ['F', 'W'])], ammo: { n: 2, h: 1, s: 1 }, par: 3, note: '달에서도 질량은 그대로' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ...s }));
export const BONUS = { id: 'bonus', title: '보너스', castles: [
  c(620, ['S', 'W', 'S', 'S']),
  c(800, ['....W....', '...[-]...', 'S..S.S..S', '[--]S[--]', 'S.W.S.W.S', '[-------]', 'S.S.B.S.S', 'SSS.S.SSS']),
  c(1460, ['I', 'S', 'S', 'S', 'S'])], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
