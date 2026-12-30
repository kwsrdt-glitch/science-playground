// 단계 정의. map은 위에서 아래로 쌓은 모양이다.
// W 나무, S 돌, I 얼음, B 폭탄, F 깃발, [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는), par: 별 3개를 받는 포탄 수
const c = (x, map, base) => ({ x, map, base });
export const PRACTICE = [
  { id: 'p1', title: '쏴 보기', note: '중력이 포탄을 아래로 당겨서 길이 휘어요.', castles: [c(640, ['F', 'W'])], hint: '깃발을 떨어뜨리면 성공' },
  { id: 'p2', title: '방향', lock: { power: 80 }, note: '같은 힘이면 45° 근처에서 가장 멀리 가요.', castles: [c(1200, ['F', 'W', 'W'])], hint: '힘은 그대로, 방향만 바꿔요' },
  { id: 'p3', title: '힘', lock: { angle: 60 }, note: '세게 쏠수록 빨라서 더 멀리 가요.', walls: [[720, 4]], castles: [c(930, ['F', 'W'])], hint: '방향은 그대로, 힘만 바꿔요' },
  { id: 'p4', title: '달에서', world: 'moon', note: '달은 당기는 힘(중력)이 지구의 6분의 1이에요.', castles: [c(1200, ['F', 'W', 'W'])], hint: '여기는 달! 살살 쏴 보세요' },
];
export const STAGES = [
  // 1장 각도와 힘
  { ch: 1, castles: [c(860, ['.F.', '[-]', 'W.W', 'W.W'])], ammo: { n: 4 }, par: 1, note: '방향과 힘, 두 가지가 포탄의 길을 정해요.' },
  { ch: 1, castles: [c(1150, ['F', 'W', 'W', 'W', 'W', 'W'])], ammo: { n: 4 }, par: 1, note: '높은 탑은 위쪽을 밀면 쉽게 넘어가요.' },
  { ch: 1, walls: [[700, 5]], castles: [c(900, ['.F.', '[-]', 'W.W', 'WWW'])], ammo: { n: 4 }, par: 1, note: '높이 쏘면 담을 넘어 위에서 떨어져요.' },
  { ch: 1, castles: [c(1120, ['.F.', '[-]', 'W.W', 'W.W'], 3)], ammo: { n: 4 }, par: 1, note: '높은 곳에 닿으려면 더 큰 힘이 필요해요.' },
  { ch: 1, castles: [c(960, ['..F..', '[---]', 'W.B.W', 'W.W.W'])], ammo: { n: 4 }, par: 1, note: '폭탄 상자가 터지면 둘레를 세게 밀어내요.' },
  { ch: 1, walls: [[560, 6]], castles: [c(700, ['F.', 'WW', 'WW', 'WW'])], ammo: { n: 4 }, par: 1, note: '같은 곳도 낮게, 높게 두 가지 길로 갈 수 있어요.' },
  { ch: 1, castles: [c(780, ['W', 'W', 'W', 'W']), c(1240, ['..F..', '[---]', 'W.W.W', '[---]', 'WBWBW'])], ammo: { n: 5 }, par: 1, note: '45°보다 높여도, 낮춰도 거리가 줄어요.' },
  { ch: 1, walls: [[660, 3]], castles: [c(960, ['...F...', '..[-]..', '..W.W..', '[-----]', 'W.WBW.W', 'W.WWW.W'])], ammo: { n: 5 }, par: 2, note: '받침이 무너지면 위에 있던 것도 떨어져요.' },
  // 2장 바람과 재료
  { ch: 2, wind: 2, castles: [c(1050, ['.F.', '[-]', 'W.W', '[-]', 'W.W'])], ammo: { n: 4 }, par: 1, note: '뒤에서 부는 바람은 포탄을 더 멀리 보내요.' },
  { ch: 2, wind: -3, castles: [c(1000, ['.F.', '[-]', 'I.I', 'I.I'])], ammo: { n: 4 }, par: 1, note: '맞바람이 불면 더 세게 쏴야 해요. 얼음은 잘 깨져요.' },
  { ch: 2, wind: 3, walls: [[760, 5]], castles: [c(1000, ['.F.', '[-]', 'S.S', 'I.I'])], ammo: { n: 4 }, par: 1, note: '무거운 돌도 받치는 얼음이 깨지면 떨어져요.' },
  { ch: 2, wind: -2, castles: [c(900, ['S', 'S', 'S']), c(1180, ['..F..', '[---]', 'I.B.I', 'S.I.S'])], ammo: { n: 4 }, par: 1, note: '돌은 무거워서 같은 포탄에도 덜 움직여요.' },
  { ch: 2, wind: -4, castles: [c(860, ['..F..', '[---]', 'I.I.I', '[---]', 'W.B.W'], 2)], ammo: { n: 4 }, par: 1, note: '바람이 셀수록 포탄의 길이 더 많이 휘어요.' },
  { ch: 2, wind: 4, walls: [[620, 4], [1350, 6]], castles: [c(980, ['..F..', '..I..', '[---]', 'S.I.S', 'SBIBS'])], ammo: { n: 5 }, par: 2, note: '바람을 타면 작은 힘으로도 멀리 가요.' },
  // 3장 질량과 충돌
  { ch: 3, castles: [c(880, ['.F.', '[-]', 'S.S', 'S.S'])], ammo: { n: 2, h: 2 }, par: 1, note: '무거운 포탄은 덜 날아가지만 더 세게 밀어요.' },
  { ch: 3, wind: -4, castles: [c(960, ['..F..', '[---]', 'S.S.S', 'S.S.S'])], ammo: { n: 2, h: 3 }, par: 1, note: '무거운 포탄은 바람에 덜 밀려요.' },
  { ch: 3, castles: [c(900, ['.F.', 'I.I', '[-]', 'I.I', 'WWW'], 1)], ammo: { n: 1, s: 3 }, par: 1, note: '갈라진 포탄은 저마다 다른 길로 떨어져요.' },
  { ch: 3, walls: [[640, 6]], castles: [c(820, ['..F..', '[---]', 'S.I.S', 'S.B.S'])], ammo: { n: 1, h: 1, s: 2 }, par: 1, note: '높은 담 너머는 위에서 떨어뜨려야 해요.' },
  { ch: 3, wind: 3, castles: [c(840, ['S', 'S', 'S', 'S', 'S']), c(1080, ['..F..', '[---]', 'W.W.W', '[---]', 'S.B.S'])], ammo: { n: 1, h: 2, s: 2 }, par: 1, note: '질량이 클수록 움직이기도, 멈추기도 어려워요.' },
  { ch: 3, wind: -2, walls: [[600, 3]], castles: [c(880, ['...F...', '..[-]..', '..S.S..', '[-----]', 'S.IBI.S', 'S.SSS.S'])], ammo: { n: 2, h: 2, s: 2 }, par: 2, note: '가볍고 빠르게, 무겁고 느리게. 부딪힌 결과가 달라요.' },
  // 4장 다른 별의 중력
  { ch: 4, world: 'moon', walls: [[800, 6]], castles: [c(1150, ['.F.', '[-]', 'W.W', 'W.W'])], ammo: { n: 4 }, par: 1, note: '달에서는 같은 힘으로 훨씬 멀리 가요.' },
  { ch: 4, world: 'jupiter', castles: [c(600, ['.F.', '[-]', 'W.W', 'WBW'])], ammo: { n: 4 }, par: 1, note: '목성은 지구보다 약 2.5배 세게 당겨요.' },
  { ch: 4, world: 'moon', walls: [[620, 3], [1530, 5]], castles: [c(980, ['...F...', '..[-]..', '..I.I..', '[-----]', 'S.WBW.S', 'SWWWWWS'])], ammo: { n: 2, h: 2, s: 1 }, par: 2, note: '달에서도 질량은 그대로라 돌은 여전히 밀기 힘들어요.' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ...s }));
export const BONUS = { id: 'bonus', title: '보너스', castles: [
  c(620, ['S', 'W', 'S', 'S']),
  c(800, ['....W....', '...[-]...', 'S..S.S..S', '[--]S[--]', 'S.W.S.W.S', '[-------]', 'S.S.B.S.S', 'SSS.S.SSS']),
  c(1460, ['I', 'S', 'S', 'S', 'S'])], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
