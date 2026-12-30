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
  { ch: 1, castles: [c(860, ['.F.', '[-]', 'W.W', 'W.W'])], ammo: { n: 2 }, par: 1, note: '방향과 힘이 정하는 길' },
  { ch: 1, castles: [c(1150, ['F', 'W', 'W', 'W', 'W', 'W'])], ammo: { n: 2 }, par: 1, note: '높은 탑은 위를 밀면 잘 넘어짐' },
  { ch: 1, walls: [[700, 5]], castles: [c(900, ['.F.', '[-]', 'W.W', 'WWW'])], ammo: { n: 3 }, par: 1, note: '높은 각도로 담 넘기' },
  { ch: 1, castles: [c(1120, ['.F.', '[-]', 'W.W', 'W.W'], 3)], ammo: { n: 2 }, par: 1, note: '높은 목표에는 더 큰 힘' },
  { ch: 1, castles: [c(960, ['..F..', '[---]', 'W.B.W', 'W.W.W'])], ammo: { n: 2 }, par: 1, note: '폭발은 둘레를 밀어냄' },
  { ch: 1, walls: [[560, 6]], castles: [c(700, ['F.', 'WW', 'WW', 'WW'])], ammo: { n: 3 }, par: 1, note: '한 목표, 두 가지 각도' },
  { ch: 1, castles: [c(780, ['W', 'W', 'W', 'W']), c(1240, ['..F..', '[---]', 'W.W.W', '[---]', 'WBWBW'])], ammo: { n: 3 }, par: 1, note: '45°에서 멀어질수록 짧은 거리' },
  { ch: 1, walls: [[660, 3]], castles: [c(960, ['...F...', '..[-]..', '..W.W..', '[-----]', 'W.WBW.W', 'W.WWW.W'])], ammo: { n: 3 }, par: 1, note: '받침이 없으면 낙하' },
  // 2장 바람과 재료
  { ch: 2, wind: 2, castles: [c(1050, ['.F.', '[-]', 'W.W', '[-]', 'W.W'])], ammo: { n: 2 }, par: 1, note: '뒷바람: 더 멀리' },
  { ch: 2, wind: -3, castles: [c(1000, ['.F.', '[-]', 'I.I', 'I.I'])], ammo: { n: 2 }, par: 1, note: '맞바람: 더 큰 힘' },
  { ch: 2, wind: 3, walls: [[760, 5]], castles: [c(1000, ['.F.', '[-]', 'S.S', 'I.I'])], ammo: { n: 3 }, par: 1, note: '받침이 깨지면 돌도 낙하' },
  { ch: 2, wind: -2, castles: [c(900, ['S', 'S', 'S']), c(1180, ['..F..', '[---]', 'I.B.I', 'S.I.S'])], ammo: { n: 3 }, par: 1, note: '무거울수록 덜 움직임' },
  { ch: 2, wind: -4, castles: [c(860, ['..F..', '[---]', 'I.I.I', '[---]', 'W.B.W'], 2)], ammo: { n: 3 }, par: 1, note: '센 바람, 크게 휘는 길' },
  { ch: 2, wind: 4, walls: [[620, 4], [1350, 6]], castles: [c(980, ['..F..', '..I..', '[---]', 'S.I.S', 'SBIBS'])], ammo: { n: 3 }, par: 1, note: '뒷바람: 작은 힘으로 멀리' },
  // 3장 질량과 충돌
  { ch: 3, castles: [c(880, ['.F.', '[-]', 'S.S', 'S.S'])], ammo: { n: 1, h: 2 }, par: 1, note: '무거운 포탄: 짧은 거리, 큰 충격' },
  { ch: 3, wind: -4, castles: [c(960, ['..F..', '[---]', 'S.S.S', 'S.S.S'])], ammo: { n: 1, h: 2 }, par: 1, note: '무거울수록 바람 영향 감소' },
  { ch: 3, castles: [c(900, ['.F.', 'I.I', '[-]', 'I.I', 'WWW'], 1)], ammo: { n: 1, s: 2 }, par: 1, note: '갈라진 조각, 서로 다른 길' },
  { ch: 3, walls: [[640, 6]], castles: [c(820, ['..F..', '[---]', 'S.I.S', 'S.B.S'])], ammo: { n: 1, h: 1, s: 1 }, par: 1, note: '높은 담은 위에서 공략' },
  { ch: 3, wind: 3, castles: [c(840, ['S', 'S', 'S', 'S', 'S']), c(1080, ['..F..', '[---]', 'W.W.W', '[---]', 'S.B.S'])], ammo: { n: 1, h: 1, s: 1 }, par: 1, note: '질량이 클수록 큰 관성' },
  { ch: 3, wind: -2, walls: [[600, 3]], castles: [c(880, ['...F...', '..[-]..', '..S.S..', '[-----]', 'S.IBI.S', 'S.SSS.S'])], ammo: { n: 1, h: 2, s: 1 }, par: 1, note: '질량과 속력에 따른 충돌' },
  // 4장 다른 별의 중력
  { ch: 4, world: 'moon', walls: [[800, 6]], castles: [c(1150, ['.F.', '[-]', 'W.W', 'W.W'])], ammo: { n: 3 }, par: 1, note: '달: 같은 힘, 훨씬 멀리' },
  { ch: 4, world: 'jupiter', castles: [c(600, ['.F.', '[-]', 'W.W', 'WBW'])], ammo: { n: 3 }, par: 1, note: '목성의 중력: 지구의 약 2.5배' },
  { ch: 4, world: 'moon', walls: [[620, 3], [1530, 5]], castles: [c(980, ['...F...', '..[-]..', '..I.I..', '[-----]', 'S.WBW.S', 'SWWWWWS'])], ammo: { n: 1, h: 2, s: 1 }, par: 1, note: '달에서도 질량은 그대로' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ...s }));
export const BONUS = { id: 'bonus', title: '보너스', castles: [
  c(620, ['S', 'W', 'S', 'S']),
  c(800, ['....W....', '...[-]...', 'S..S.S..S', '[--]S[--]', 'S.W.S.W.S', '[-------]', 'S.S.B.S.S', 'SSS.S.SSS']),
  c(1460, ['I', 'S', 'S', 'S', 'S'])], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
