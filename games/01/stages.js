// 단계 정의. map은 성의 모양이다. 아래 줄부터 차례로 얹는다.
// A 돌벽, N 창문, D 성문, H 무거운 돌, W 나무상자, I 얼음, B 폭탄, P 기둥(두 칸 높이)
// M- 톱니 성벽, R- 빨간 지붕, U- 파란 지붕 (두 칸 너비), [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, roofs: [x, 칸수, 높이] 바위 지붕, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는, x 폭발)
// goal: 별 1·2·3개를 받는 '선반에서 떨어뜨린 비율(%)'. tools/check-stages.mjs 로 자동 발사해 정한다.
export const PRACTICE = [
  { id: 'p1', title: '쏴 보기', note: '중력 때문에 휘는 길', shelves: [{ x: 640, y: 670, pad: [0, 0], map: ['M-', 'AA'] }], hint: '성을 선반에서 떨어뜨리기' },
  { id: 'p2', title: '방향', note: '45° 근처에서 가장 멀리', shelves: [{ x: 1150, y: 680, pad: [0, 0], map: ['R-', 'NA'] }] },
  { id: 'p3', title: '힘', note: '힘이 클수록 더 멀리', walls: [[720, 3]], shelves: [{ x: 930, y: 670, pad: [0, 0], map: ['M-', 'NN', 'AA'] }], hint: '담 넘기기' },
  { id: 'p4', title: '달에서', world: 'moon', note: '달의 중력: 지구의 1/6', shelves: [{ x: 1150, y: 640, pad: [0, 0], map: ['U-', 'NN', 'AA'] }], hint: '여기는 달' },
];
// shelves 선반: 떨어진 블록만 센다. pad 옆 빈자리, lip 앞턱, ice 얼음, hang 줄에 매달기. swings 진자 쇠공
// move [거리, 걸리는 스텝] 오가는 선반, pivot 가운데만 받친 선반, fuse 폭발에 부서지는 나무 기둥
// aim 'monster': 몬스터를 모두 떨어뜨리기(별: 하나 남기면 1, 모두 2, 포탄을 남기고 모두 3), glue 굳은 성(stone 무거운 포탄, ice 폭발 포탄에만), gust 무작위 바람의 최대 세기
// 장치: ropes 밧줄에 매단 쇠구슬·폭탄, seesaws 시소, balloons 풍선 성, pads 트램펄린, mills 풍차, portals 순간이동 문, 성의 ice 얼음 바닥
export const STAGES = [
  // 1 선반
  { shelves: [{ x: 760, y: 650, pad: [-10, -10], map: ['R-', 'NN', 'AA', 'DA'] }], hint: '성을 선반에서 떨어뜨리기', note: '방향과 힘이 정하는 길' },
  // 2 선반 + 폭탄: 무거운 돌이라 직접 맞혀서는 떨어지지 않는다
  { gear: '폭탄', shelves: [{ x: 870, y: 630, pad: [30, 30], map: ['.R-', 'BHH', 'BHH'] }], note: '폭발은 둘레를 밀어냄' },
  // 3 화약 창고: 톱니 지붕 아래 몬스터와 폭탄
  { gear: '몬스터', aim: 'monster', gust: 2, walls: [[610, 3]], shelves: [{ x: 800, y: 680, pad: [0, 0], map: ['.R-R-R-.', '[------]', 'ZBPZ.PBZ'] }], note: '폭발은 둘레를 밀어냄' },
  // 4 두꺼운 돌벽 요새: 무거운 포탄은 한 번에 뚫고, 보통 포탄은 한 발에 한 칸. 위의 나무상자는 보통으로도 날아간다
  { gear: '돌벽', aim: 'monster', gust: 2, ammo: { n: 2, h: 1 }, shelves: [{ x: 640, y: 690, glue: 'stone', pad: [0, 0], map: ['W..Z..W', '[-----]', 'AA...AA', 'AAZ.ZAA'] }], note: '질량이 클수록 큰 충격' },
  // 5 얼음 선반 + 담
  { gear: '얼음 바닥', walls: [[610, 2]], shelves: [{ x: 920, y: 670, ice: 1, pad: [40, 10], map: ['R-', 'NN', 'DA'] }], note: '마찰이 작으면 멈추기 어려움' },
  // 6 진자 쇠공 + 담 + 먼 선반
  { gear: '진자', goal: [60, 75, 100], walls: [[770, 3]], swings: [{ x: 910, y: 150, len: 360, a: 55, mass: 120, tie: [457, 233] }], shelves: [{ x: 890, y: 620, pad: [0, 0], map: ['U-', 'HH', 'HD'] }, { x: 1270, y: 570, pad: [0, 0], map: ['U-', 'NN'] }], note: '높은 곳의 쇠공: 위치 에너지가 운동 에너지로' },
  // 7 꽁꽁 언 얼음 궁전: 성은 폭발에만 깨지는데, 앞의 얇은 얼음벽에 닿으면 거기서 터져 버린다. 벽 열기 → 밑동 폭파 → 남은 것 밀어내기
  { gear: '얼음 궁전', goal: [45, 70, 90], gust: 2, ammo: { n: 1, h: 1, x: 1 }, guards: [{ x: 540, base: 2, map: ['G'] }], shelves: [{ x: 900, y: 660, ice: 1, glue: 'ice', pad: [0, 0], map: ['..U-..', 'U-NNU-', 'NAAAAN', '[----]', '..PP..'] }], note: '충돌로 길 열기, 폭발로 받침 없애기' },
  // 8 얼음 선반 + 맞바람
  {gear: '바람', goal: [40, 70, 100], wind: -3, walls: [[720, 3]], shelves: [{x: 810, y: 630, ice: 1, pad: [20, 10], map: ['U-', 'NN', 'AA']}, {x: 1170, y: 650, ice: 1, pad: [0, 0], map: ['NN']}], note: '맞바람과 미끄러운 바닥'},
  // 9 풍선 선반 둘
  {gear: '풍선', goal: [55, 75, 100], balloons: [{x: 750, y: 580, n: 2, r: 44, up: 280, map: ['.U-.', 'HNNH', 'HDAH']}, {x: 1230, y: 480, n: 2, r: 44, up: 260, map: ['M-', 'HH']}], note: '뜨는 힘을 잃으면 낙하'},
  // 10 바람에 흔들리는 풍선 선반 + 가까운 선반
  {gear: '바람', goal: [55, 80, 100], wind: 4, shelves: [{x: 580, y: 670, pad: [0, 0], map: ['M-', 'NN']}], balloons: [{x: 970, y: 540, n: 3, r: 44, sway: 30, up: 270, map: ['.U-.', 'HNNH', 'HDAH']}], note: '바람이 바꾸는 포탄의 길'},
  // 11 담에 가린 선반: 트램펄린에 튕겨 뒤에서
  {gear: '트램펄린', goal: [30, 65, 100], walls: [[860, 5]], pads: [{x: 1450, y: 580, a: -72, w: 320}], shelves: [{x: 580, y: 640, pad: [0, 0], map: ['M-']}, {x: 1060, y: 630, pad: [0, 0], map: ['M-', 'NN']}], note: '튕겨도 줄지 않는 빠르기'},
  // 12 폭탄을 떨어뜨려 기둥 부수기, 무거운 포탄
  {gear: '기둥', goal: [50, 75, 100], ammo: {n: 2, h: 1}, walls: [[870, 3]], ropes: [{x: 940, y: 196, len: 220, kind: 'B'}], shelves: [{x: 1000, y: 590, fuse: 1, pad: [0, 0], map: ['R-', 'NN', 'HH']}, {x: 1370, y: 650, pad: [0, 0], map: ['M-', 'NN']}], note: '받치던 힘이 사라지면 낙하'},
  // 13 풍차가 막은 동굴 안 선반
  { gear: '풍차', goal: [40, 70, 100], walls: [[760, 2]], roofs: [[760, 1, 5], [760, 1, 6], [760, 1, 7], [826, 5, 5]], mills: [{ x: 670, y: 639, len: 110, v: 0.018 }], shelves: [{ x: 890, y: 630, pad: [0, 0], map: ['R-', 'NN', 'DA'] }, { x: 1140, y: 700, pad: [0, 0], map: ['NN'] }], note: '도는 날개, 때를 맞춘 발사' },
  // 14 담 뒤에서 오가는 선반 + 풍차
  { gear: '움직이는 선반', goal: [50, 75, 100], walls: [[720, 3]], mills: [{ x: 690, y: 540, len: 160, v: 0.01 }], shelves: [{ x: 890, y: 640, pad: [0, 0], move: [330, 300], map: ['M-', 'NN', 'DA'] }, { x: 1410, y: 600, pad: [0, 0], map: ['U-'] }], note: '움직이는 곳은 도착할 때를 계산' },
  // 15 선반 셋, 가운데는 풍선
  {gear: '갈라지는 포탄', goal: [75, 85, 100], ammo: {s: 2, n: 1}, walls: [[590, 2]], balloons: [{x: 1030, y: 560, n: 2, r: 40, sway: 30, up: 270, map: ['U-R-', 'HNNH']}], shelves: [{x: 740, y: 640, pad: [0, 0], map: ['U-']}, {x: 1340, y: 630, pad: [0, 0], map: ['NN']}], note: '한 발로 여러 곳'},
  // 16 턱 있는 선반 + 문으로만 닿는 선반
  {gear: '순간이동 문', goal: [50, 75, 100], walls: [[880, 7], [1408, 7]], portals: [{x: 690, y: 420, to: [1000, 460], dir: 10}], shelves: [{x: 580, y: 680, lip: 1, pad: [0, 0], map: ['U-']}, {x: 1130, y: 660, pad: [-10, -10], map: ['R-', 'NN']}], roofs: [[880, 9, 7]], note: '빠르기는 그대로, 방향만 바뀜'},
  // 17 문 안쪽 얼음 선반의 폭탄
  {gear: '순간이동 문', goal: [70, 85, 100], walls: [[920, 7], [1448, 7]], portals: [{x: 660, y: 410, to: [1020, 398], dir: 10}], shelves: [{x: 540, y: 690, pad: [0, 0], map: ['M-']}, {x: 1150, y: 660, ice: 1, pad: [10, 10], map: ['U-', 'HH', 'BB']}], roofs: [[920, 9, 7]], note: '안쪽에서 터뜨려 밀어내기'},
  // 18 가운데만 받친 선반 + 바람에 흔들리는 풍선
  {gear: '기우뚱', goal: [75, 85, 100], ammo: {n: 2, h: 1}, wind: 3, shelves: [{x: 680, y: 630, pivot: 1, pad: [66, 66], map: ['M-.M-', 'HH.HH']}], balloons: [{x: 1150, y: 580, n: 2, r: 54, sway: 40, up: 240, map: ['U-R-', 'HNNH']}], note: '한쪽이 무거워지면 기움'},
  // 19 달의 2층 선반: 위는 줄, 아래는 트램펄린
  {gear: '트램펄린', goal: [50, 75, 100], ammo: {n: 2}, world: 'moon', walls: [[830, 5]], pads: [{x: 1470, y: 560, a: -64, w: 320}], shelves: [{x: 1090, y: 660, pad: [0, 0], map: ['U-', 'NN']}, {x: 960, y: 370, hang: 60, pad: [0, 0], map: ['U-']}], roofs: [[830, 5, 5]], note: '달: 약한 중력, 길게 이어지는 튕김'},
  // 20 풍차 사이로 문에 넣어 움직이는 선반 맞히기
  {gear: '움직이는 선반', goal: [60, 80, 100], ammo: {n: 2}, walls: [[920, 6], [1514, 6]], roofs: [[920, 10, 6]], portals: [{x: 700, y: 420, to: [1030, 524], dir: 10}], mills: [{x: 640, y: 440, len: 110, v: 0.02}], shelves: [{x: 1120, y: 660, pad: [0, 0], move: [130, 300], map: ['U-', 'NN', 'DA']}], note: '때와 길을 함께 계산'},
  // 21 목성: 풍차를 피해 시소로 폭탄을 던져 기둥 부수기 + 가까운 선반
  {gear: '기둥', goal: [50, 75, 100], ammo: {n: 2}, world: 'jupiter', walls: [[710, 3]], mills: [{x: 400, y: 400, len: 80, v: 0.014}], seesaws: [{x: 480, len: 280, to: [9.5, 22.5], kind: 'B'}], shelves: [{x: 900, y: 660, fuse: 1, pad: [20, 20], map: ['M-', 'NN']}, {x: 560, y: 520, hang: 60, pad: [0, 0], map: ['U-']}], note: '강한 중력에서는 지레로 멀리'},
  // 22 달: 풍차를 피해 문으로 들어가 풍선 터뜨리기 + 가까운 선반
  {gear: '순간이동 문', goal: [70, 85, 100], ammo: {n: 2}, world: 'moon', walls: [[910, 9]], roofs: [[910, 1, 9], [910, 1, 10], [910, 1, 11], [910, 1, 12]], mills: [{x: 710, y: 400, len: 110, v: 0.02}], portals: [{x: 730, y: 400, to: [1030, 500], dir: 20}], balloons: [{x: 1240, y: 570, n: 2, r: 32, sway: 40, up: 300, map: ['.R-.', 'NNNN']}], shelves: [{x: 510, y: 690, pad: [0, 0], map: ['NN']}], note: '긴 길도 같은 법칙'},
  // 23 선반 셋: 갈라지는 포탄, 폭탄과 기둥, 풍선, 얼음
  {gear: '갈라지는 포탄', goal: [75, 90, 100], ammo: {s: 1, n: 1}, shelves: [{x: 650, y: 660, fuse: 1, pad: [0, 0], map: ['M-', 'BN']}, {x: 1300, y: 640, ice: 1, pad: [0, 0], map: ['M-']}], balloons: [{x: 920, y: 570, n: 2, r: 48, sway: 25, up: 270, map: ['R-R-', 'NBBN']}], note: '배운 힘과 운동을 모두'},
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ch: Math.min(4, 1 + Math.floor(i / 6)), castles: [], ammo: { n: 3 }, goal: s.aim ? [66, 100, 100] : [50, 70, 100], ...s }));
for (const p of PRACTICE) p.goal = [50, 50, 50];
export const BONUS = { id: 'bonus', title: '보너스', castles: [], shelves: [
  { x: 600, y: 660, pad: [0, 0], map: ['R-', 'NN', 'HH'] },
  { x: 860, y: 620, fuse: 1, pad: [0, 0], map: ['.U-.', 'M-M-', 'NNNN', 'HBBH'] },
  { x: 1350, y: 600, ice: 1, pad: [10, 10], map: ['R-', 'NN'] }],
  balloons: [{ x: 1150, y: 500, n: 2, r: 44, up: 260, map: ['M-', 'NN'] }], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
