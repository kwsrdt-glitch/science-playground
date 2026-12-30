// 단계 정의. map은 성의 모양이다. 아래 줄부터 차례로 얹는다.
// A 돌벽, N 창문, D 성문, H 무거운 돌, W 나무상자, I 얼음, B 폭탄, P 기둥(두 칸 높이)
// M- 톱니 성벽, R- 빨간 지붕, U- 파란 지붕 (두 칸 너비), [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, roofs: [x, 칸수, 높이] 바위 지붕, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는, x 폭발, r 고무, k 끈끈이)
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
  // 1 화약 성 (크게 터지는 시험판): 앞은 바위가 막고 있다. 검은 공을 높이 쏘아 마루를 뚫고 아래 화약을 터뜨리는 것이 약점
  { gear: '화약 성', aim: 'monster', mega: 1, gust: 1, goal: [50, 100, 100], ammo: { n: 1, p: 1, e: 1 }, walls: [[810, 3]], castles: [{ x: 880, cell: 33, map: ['..R.....R.....R.....', '..aqqa..aqqa..aqqa..', '..aaaa..aaaa..aaaa..', 'aqaZ.aaaaaaaaaaZ.aqa', 'aaaa..aaaaaaaa..aaaa', '[------------------]', 'aaaawwwwwwwwwwwwaaaa', 'aqaZ.ww..Z...wwaZ.qa', 'aaaa..ww......ww.aaa', '[------------------]', 'wwwww..........wwwww', 'wwwwwB.B.B.B.B.wwwww'] }], note: '충돌과 폭발로 전해지는 힘' },
  // 2 기둥 신전: 첫 기둥을 넘기면 줄줄이
  { gear: '도미노', gust: 1, goal: [60, 85, 100], shelves: [{ x: 560, y: 660, pad: [10, 0], map: ['........R-', '........[]', 'ddddddddPP'] }], note: '충돌로 이어지는 힘' },
  // 3 화약 창고: 톱니 지붕 아래 몬스터와 폭탄
  { gear: '몬스터', aim: 'monster', gust: 2, walls: [[610, 3]], shelves: [{ x: 800, y: 680, pad: [0, 0], map: ['.R-R-R-.', '[------]', 'ZBPZ.PBZ'] }], note: '폭발은 둘레를 밀어냄' },
  // 4 두꺼운 돌벽 요새: 무거운 포탄은 한 번에 뚫고, 보통 포탄은 한 발에 한 칸. 위의 나무상자는 보통으로도 날아간다
  { gear: '돌벽', aim: 'monster', gust: 2, ammo: { n: 2, h: 1 }, shelves: [{ x: 640, y: 690, glue: 'stone', pad: [0, 0], map: ['W..Z..W', '[-----]', 'AA...AA', 'AAZ.ZAA'] }], note: '질량이 클수록 큰 충격' },
  // 5 해자 성: 줄을 끊어 다리를 내리고 왕관을 굴려 바구니에
  { gear: '도개교', aim: 'crown', par: 1, gust: 1, ammo: { n: 2, h: 1 }, walls: [[1050, 2]], bridges: [{ x: 834, y: 566, len: 215, tie: [600, 270] }], basket: [1205, 210], shelves: [{ x: 686, y: 560, pad: [0, 0], map: ['WK'] }], note: '줄이 끊기면 중력이 다리를 내림' },
  // 6 쌍둥이 성문: 다리로 건너편 폭탄을 내려친다
  { gear: '도개교', goal: [45, 70, 90], gust: 2, ammo: { n: 2, h: 1 }, bridges: [{ x: 762, y: 640, len: 270, mass: 60, tie: [560, 250] }], shelves: [{ x: 616, y: 640, pad: [0, 0], map: ['U-', 'NN', 'HD'] }, { x: 960, y: 650, pad: [0, 0], map: ['.U-...', '.[]...', 'BHHBdd'] }], note: '떨어지는 다리의 충돌' },
  // 7 꽁꽁 언 얼음 궁전: 성은 폭발에만 깨지는데, 앞의 얇은 얼음벽에 닿으면 거기서 터져 버린다. 벽 열기 → 밑동 폭파 → 남은 것 밀어내기
  { gear: '얼음 궁전', goal: [45, 70, 90], gust: 2, ammo: { n: 1, h: 1, x: 1 }, guards: [{ x: 540, base: 2, map: ['G'] }], shelves: [{ x: 900, y: 660, ice: 1, glue: 'ice', pad: [0, 0], map: ['..U-..', 'U-NNU-', 'NAAAAN', '[----]', '..PP..'] }], note: '충돌로 길 열기, 폭발로 받침 없애기' },
  // 8 동굴 성: 천장 고드름을 떨어뜨린다
  { gear: '고드름', aim: 'monster', gust: 2, ammo: { n: 2, x: 1 }, walls: [[740, 3]], roofs: [[740, 9, 6]], icicles: [[909, 394], [1041, 394, 130], [1239, 394]], shelves: [{ x: 810, y: 690, pad: [0, 0], map: ['HZHZHHZ'] }], note: '매달린 것에도 중력은 늘 작용' },
  // 9 계단 피라미드: 돌공으로 왕관을 밀어 계단 아래 바구니로
  { gear: '돌공', aim: 'crown', gust: 1, ammo: { n: 2, h: 1 }, walls: [[700, 2], [766, 3], [832, 4], [898, 5], [964, 4], [1030, 3], [1096, 2], [1162, 1]], boulders: [{ x: 830, y: 526, r: 38 }], basket: [1330, 190], shelves: [{ x: 865, y: 456, bare: 1, pad: [0, 0], map: ['K'] }], note: '충돌로 전해지는 운동' },
  // 10 열기구 마을: 풍선을 조금만 터뜨려 살살 내리기
  { gear: '열기구', aim: 'pet', gust: 1, ammo: { n: 1, s: 2 }, lifts: [{ x: 700, y: 480, map: ['C'] }, { x: 950, y: 400, map: ['C'] }, { x: 1220, y: 460, map: ['C'] }], note: '떠받치는 힘이 줄면 천천히 하강' },
  // 11 눈 언덕 요새: 눈덩이를 굴려 덮치기
  { gear: '눈덩이', aim: 'monster', gust: 2, ammo: { n: 2, h: 1 }, slopes: [{ at: [560, 470, 1130, 752], snow: 1 }], snowballs: [{ x: 590, y: 480, max: 92 }], roofs: [[1170, 5, 4]], shelves: [{ x: 1140, y: 760, bare: 1, pad: [0, 0], map: ['ZWZWZ'] }], note: '구를수록 커지는 질량과 충격' },
  // 12 설산 절벽 성: 고드름 커튼 너머 왕관
  { gear: '고드름', aim: 'crown', par: 1, gust: 1, ammo: { n: 1, x: 1, s: 1 }, walls: [[600, 6], [666, 5], [732, 5]], roofs: [[534, 6, 9]], icicles: [[560, 196, 200], [606, 196, 180]], slopes: [{ at: [765, 470, 1130, 690], snow: 1 }], basket: [1300, 150], shelves: [{ x: 732, y: 456, bare: 1, pad: [0, 0], map: ['K'] }], note: '비탈에서는 중력이 물체를 끌어내림' },
  // 13 이중벽 보물고: 뒤에서 튕겨 넣기. 보석은 남기기
  { gear: '고무', aim: 'gem', gust: 1, ammo: { n: 1, r: 2 }, walls: [[720, 5], [1200, 5]], roofs: [[786, 3, 4]], pads: [{ x: 1470, y: 540, a: -66, w: 300 }], shelves: [{ x: 790, y: 690, pad: [0, 0], map: ['ZJZJ.Z'] }], note: '탄성력: 튕겨도 빠르기가 남음' },
  // 14 광산 탑: 광차를 굴려 밑동 들이받기
  { gear: '광차', goal: [60, 85, 100], gust: 2, ammo: { n: 2, x: 1 }, slopes: [{ at: [520, 500, 900, 640] }], carts: [{ x: 575, y: 512 }], shelves: [{ x: 930, y: 660, pad: [0, 0], map: ['R-', 'NN', 'AA', 'NN', 'HH', 'HH'] }], note: '무거운 물체가 빠를수록 큰 충격' },
  // 15 수상 가옥: 얼음판을 깨서 빠뜨리기
  { gear: '얼음 호수', aim: 'monster', gust: 2, ammo: { n: 1, h: 2 }, shelves: [{ x: 720, y: 690, thin: 1, pad: [0, 0], map: ['.R-..R-.', 'ZHHZ.HHZ'] }], note: '받치는 힘이 사라지면 낙하' },
  // 16 양팔 저울 성: 왼쪽 무게를 날려 기울이기
  { gear: '저울', aim: 'crown', gust: 1, ammo: { n: 1, k: 2 }, basket: [1300, 260], shelves: [{ x: 800, y: 560, pivot: 1, pad: [0, 0], map: ['H....', 'H.K.N'] }], note: '한쪽이 가벼워지면 반대로 기움' },
  // 17 풍차 마을
  { gear: '풍차', goal: [38, 62, 87], gust: 1, ammo: { n: 2, s: 1 }, walls: [[760, 2]], roofs: [[760, 1, 6], [760, 1, 7], [760, 1, 8], [826, 8, 6]], mills: [{ x: 700, y: 560, len: 130, v: .034 }], shelves: [{ x: 850, y: 660, pad: [0, 0], map: ['R-', 'NN'] }, { x: 1100, y: 690, pad: [0, 0], map: ['R-', 'NN', 'AA'] }], note: '도는 날개, 때를 맞춘 발사' },
  // 18 해적선: 갑판 안, 돛대 위, 뱃머리
  { gear: '해적선', aim: 'monster', gust: 2, goal: [75, 100, 100], ammo: { r: 1, k: 1, x: 1 }, pads: [{ x: 1500, y: 560, a: -62, w: 240 }], shelves: [{ x: 760, y: 660, ship: 1, lip: 2, back: 2, pad: [0, 0], map: ['...Z...', '...[]..', '...PP..', 'Z..PP.Z'] }, { x: 1300, y: 560, pad: [0, 0], map: ['Z'] }], note: '붙이고, 튕기고, 터뜨리고' },
  // 19 마법사 쌍탑: 문으로 들어가 도둑만
  { gear: '순간이동 문', aim: 'gem', gust: 1, ammo: { n: 2, r: 1 }, walls: [[880, 7], [1408, 7]], roofs: [[880, 9, 7]], portals: [{ x: 690, y: 420, to: [990, 440] }], shelves: [{ x: 1000, y: 660, pad: [0, 0], map: ['.Z...', 'JHZ.J'] }], note: '방향과 빠르기는 그대로, 위치만 바뀜' },
  // 20 달 기지
  { gear: '풍선', goal: [42, 58, 85], gust: 1, world: 'moon', ammo: { n: 1, s: 1, k: 1 }, walls: [[640, 4]], shelves: [{ x: 760, y: 640, pad: [0, 0], map: ['U-', 'HH'] }, { x: 1330, y: 640, pad: [0, 0], map: ['NN', 'AA'] }], balloons: [{ x: 990, y: 520, n: 3, r: 40, sway: 20, up: 260, map: ['.U-.', 'NHHN'] }], note: '달의 중력: 지구의 약 1/6' },
  // 21 나무 위 오두막: 알맞은 줄을 끊어 눈더미로
  { gear: '눈더미', aim: 'pet', gust: 1, goal: [100, 100, 100], ammo: { n: 1, h: 1, k: 1 }, roofs: [[700, 6, 9]], icicles: [[950, 196, 130], [1010, 196, 160]], cushions: [[1110, 270, 690]], shelves: [{ x: 800, y: 430, hang: 130, pad: [10, 10], map: ['.C.'] }], note: '힘의 균형이 깨지면 기움' },
  // 22 목성 요새
  { gear: '도미노', goal: [50, 75, 100], gust: 1, world: 'jupiter', ammo: { h: 1, x: 1, r: 1 }, shelves: [{ x: 560, y: 660, pad: [0, 0], map: ['.......U-.', 'ddd..d.HHB'] }], note: '강한 중력: 짧고 빠른 낙하' },
  // 23 왕의 성: 모두 써서
  { gear: '왕의 성', goal: [40, 60, 85], gust: 2, ammo: { n: 1, s: 1, k: 1, x: 1 }, guards: [{ x: 500, base: 2, map: ['G'] }], mills: [{ x: 760, y: 420, len: 120, v: .03 }], shelves: [{ x: 960, y: 680, glue: 'ice', pad: [0, 0], map: ['..U-..', 'U-NNU-', 'NAAAAN', '[----]', 'P....P'] }], slopes: [{ at: [1370, 640, 1580, 380], snow: 1 }], snowballs: [{ x: 1545, y: 415 }], note: '배운 힘과 운동을 모두' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ch: Math.min(4, 1 + Math.floor(i / 6)), castles: [], ammo: { n: 3 }, goal: s.aim === 'crown' || s.aim === 'gem' ? [100, 100, 100] : s.aim ? [66, 100, 100] : [50, 70, 100], ...s }));
for (const p of PRACTICE) p.goal = [50, 50, 50];
export const BONUS = { id: 'bonus', title: '보너스', castles: [], gust: 1, shelves: [
  { x: 560, y: 660, pad: [0, 0], map: ['R-', 'NN', 'HH'] },
  { x: 800, y: 640, fuse: 1, pad: [0, 0], map: ['.U-.', 'M-M-', 'NNNN', 'HBBH'] },
  { x: 1370, y: 620, ice: 1, pad: [10, 10], map: ['R-', 'NN', 'AA'] }],
  balloons: [{ x: 1140, y: 480, n: 2, r: 44, up: 260, map: ['M-', 'NN'] }], ammo: { n: 1, h: 1, x: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
