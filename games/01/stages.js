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
  // 1 화약 성: 높이 쏜 검은 공으로 마루를 뚫고 화약
  { mega: 1, tough: 1, aim: 'monster', gust: 1, gear: '화약 성', roofs: [[950, 8, 7]], ammo: { n: 1, p: 1, e: 1 }, walls: [[810, 3]], castles: [{ x: 880, cell: 33, map: ['..R.....R.....R.....', '..aqqa..aqqa..aqqa..', '..aaaa..aaaa..aaaa..', 'aqaZ.aaaaaaaaaaZ.aqa', 'aaaa..aaaaaaaa..aaaa', '[------------------]', 'aaaawwwwwwwwwwwwaaaa', 'aqaZ.ww..Z...wwaZ.qa', 'aaaa..ww......ww.aaa', '[------------------]', 'wwwww..........wwwww', 'wwwwwB.B.B.B.B.wwwww'] }], note: '충돌과 폭발로 전해지는 힘' },
  // 2 받침: 담 너머 마루 밑의 화약 기둥
  { mega: 1, aim: 'monster', gust: 1, gear: '받침', ammo: { n: 2, p: 1 }, walls: [[800, 5]], castles: [{ x: 900, cell: 33, map: ['..R.......R.....', '..Z.aaaa..Z.aa..', 'aqaaaaqqaaaaaqa.', '.Z.aaaZ.aaaZ.aa.', '[--------------]', '.P.aaaaaa..P....', '.P.aqqqqa..P....', '.B.aaaaaa..B....', '.aaaaaaaaaaaa...'] }], note: '받치는 힘이 사라지면 무너짐' },
  // 3 큰 바위: 줄을 끊어 담 안으로
  { mega: 1, aim: 'monster', gust: 1, gear: '큰 바위', ammo: { n: 1, p: 1, e: 1 }, walls: [[880, 5], [1380, 5]], ropes: [{ x: 1130, y: 60, len: 170, r: 62 }], castles: [{ x: 940, cell: 33, map: ['.R......R...', '.qqaaaaqq...', 'aZ.qaaaqZ.a.', '[----------]', 'aaaaaaaaaaaa', 'aZ.wwZ.wwZ.a', 'aaaawwwwaaaa', 'wwwwwwwwwwww'] }], note: '높은 곳의 물체를 떨어뜨리는 중력' },
  // 4 구르는 바위: 지붕 밑 성
  { mega: 1, aim: 'monster', gust: 1, gear: '구르는 바위', ammo: { n: 1, p: 1, e: 1 }, slopes: [{ at: [560, 420, 920, 700] }], boulders: [{ x: 610, y: 440, r: 52 }], roofs: [[960, 9, 4]], castles: [{ x: 960, cell: 33, map: ['qqaaaaaaaaqq..', 'aZ.aaZ.aaZ.a..', '[------------]', 'wwZ.wwwwZ.ww..', 'wwaawwwwaaww..', 'wwaawwwwaaww..'] }], note: '비탈에서 빨라지는 물체' },
  // 5 공중 폭발: 높은 담 너머
  { mega: 1, aim: 'monster', gust: 1, gear: '공중 폭발', ammo: { n: 1, e: 2 }, walls: [[860, 6], [1330, 5]], castles: [{ x: 910, cell: 33, map: ['aZ.aaZ.aaZ.a', 'aaaaaaaaaaaa', '[----------]', 'wZ.wZ.wwZ.w.', 'wwwwwwwwwwww'] }], note: '폭발의 힘은 가까울수록 큼' },
  // 6 세 방: 열린 방 하나에서 연쇄
  { mega: 1, aim: 'monster', gust: 1, gear: '세 방', ammo: { n: 1, p: 2 }, walls: [[760, 5], [1024, 5], [1288, 5]], roofs: [[826, 3, 6], [1090, 3, 6]], castles: [{ x: 800, cell: 33, map: ['qaaq..', 'Z.aaZ.', '[----]', 'aB.aa.', 'aaaaaa'] }, { x: 1064, cell: 33, map: ['aaaa..', 'aaZ...', '[----]', 'aB.Z..', 'aaaaaa'] }, { x: 1328, cell: 33, map: ['.R....', 'Z.aZ..', '[----]', 'aB.aa.', 'aaaaaa'] }], note: '하나의 폭발이 다음 폭발로' },
  // 7 낮은 동굴: 낮게 뚫기
  { mega: 1, aim: 'monster', gust: 1, gear: '낮은 동굴', ammo: { n: 1, p: 1, e: 1 }, roofs: [[900, 10, 4]], castles: [{ x: 900, cell: 33, map: ['wwwwqqZ.aaZ.qqZ.aa..', 'wwww..[------------]', 'wwww..aZ.aaaaZ.aaaa.', 'wwww..aaaaaaaaaaaaa.'] }], note: '빠르고 무거울수록 잘 뚫음' },
  // 8 뒷문: 트램펄린에 튕겨 뒤로
  { mega: 1, aim: 'monster', gust: 1, gear: '뒷문', ammo: { n: 1, p: 1, e: 1 }, walls: [[880, 6]], roofs: [[880, 6, 6]], pads: [{ x: 1500, y: 600, a: -68, w: 260 }], castles: [{ x: 930, cell: 33, map: ['.R....R...', 'aaaaaaaa..', 'Z.aaZ.aa..', '[--------]', 'aaZ.aaZ...', 'aaaaaaaa..', 'wwwwwwww..', 'wwwwwwww..'] }], note: '튕겨 방향을 바꾸는 탄성력' },
  // 9 지렛대: 화약을 날려 보냄
  { mega: 1, aim: 'monster', gust: 1, gear: '지렛대', ammo: { n: 1, p: 1, e: 1 }, walls: [[900, 5]], seesaws: [{ x: 640, kind: 'B', to: [7, 12] }], castles: [{ x: 960, cell: 33, map: ['.R.......R....', 'aZ.aaZ.aaZ.a..', '[------------]', 'aaZ.wwwwwZ.aa.', 'aaaa..B...aaaa'] }], note: '지레의 반대쪽이 솟는 힘' },
  // 10 매달린 화약
  { mega: 1, aim: 'monster', gust: 1, gear: '매달린 화약', ammo: { n: 1, p: 1, e: 1 }, walls: [[880, 5], [1340, 5]], roofs: [[946, 2, 6], [1208, 2, 6]], ropes: [{ x: 1110, y: 60, len: 180, kind: 'B' }], castles: [{ x: 930, cell: 33, map: ['aa..........aa', 'aZ.a..B...aZ.a', '[------------]', 'aaaaaaaaaaaaaa', 'aZ.wwZ.wwZ.aaa', 'wwwwwwwwwwwwww'] }], note: '떨어진 곳에서 터지는 힘' },
  // 11 나무다리 성: 다리를 노리기
  { mega: 1, aim: 'monster', gust: 1, gear: '나무다리', ammo: { n: 1, p: 1, e: 1 }, walls: [[800, 3]], shelves: [{ x: 960, y: 520, fuse: 1, pad: [0, 0], map: ['.R-..R-.', 'ZNNZZNNZ', 'AAAAAAAA'] }], note: '받침을 잃으면 떨어짐' },
  // 12 두 성: 공을 나눠 쓰기
  { mega: 1, aim: 'monster', gust: 1, gear: '두 성', ammo: { n: 1, p: 1, e: 1 }, walls: [[1150, 5]], roofs: [[760, 5, 4]], castles: [{ x: 790, cell: 33, map: ['aqqaaqqa.', 'ww.Z.aZ..', 'ww.[----]', 'ww.aZ.aa.', 'wwaaaaaa.'] }, { x: 1210, cell: 33, map: ['.R....', 'aaaaa.', 'aZ.aa.', '[----]', 'aB.Z..', 'aaaaa.', 'qaaaq.'] }], note: '성질이 다른 공을 골라 쓰기' },
  // 13 바위와 화약
  { mega: 1, aim: 'monster', gust: 1, gear: '바위와 화약', ammo: { n: 1, p: 1, e: 1 }, slopes: [{ at: [540, 380, 860, 640] }], boulders: [{ x: 590, y: 402, r: 48 }], walls: [[1420, 4]], roofs: [[930, 8, 5]], castles: [{ x: 920, cell: 33, map: ['aZ.aaaaaZ.aa..', '[------------]', 'wwwwZ.aZ.wwww.', 'wwwwaaaaBBwwZ.'] }], note: '굴러간 운동이 폭발을 부름' },
  // 14 두 줄: 어느 것부터
  { mega: 1, aim: 'monster', gust: 1, gear: '두 줄', ammo: { n: 1, p: 1, e: 1 }, walls: [[760, 3], [1100, 4]], ropes: [{ x: 930, y: 60, len: 150, r: 54 }, { x: 1320, y: 60, len: 200, r: 54 }], castles: [{ x: 820, cell: 33, map: ['aqaaqa..', 'aZ.aaZ..', '[------]', 'aaZ.aaa.', 'aaaaaaaa', 'wwwwwwww'] }, { x: 1180, cell: 33, map: ['aqaaqa....', 'aZ.aaZ.a..', '[--------]', 'aaZ.aaaa..', 'aaaaaaaa..', 'wwwwwwww..'] }], note: '끊는 때와 순서' },
  // 15 왕의 성
  { mega: 1, aim: 'monster', gust: 1, gear: '왕의 성', ammo: { n: 1, p: 1, e: 1 }, walls: [[800, 3]], ropes: [{ x: 1370, y: 40, len: 90, r: 58 }], castles: [{ x: 880, cell: 33, map: ['....R.....R.........', '..aaaaaa..aaaaaa....', '..aZ.aqqZ.aaZ.qa....', '[------------------]', 'aqaZ.aaa..aaaZ.aaaaa', 'aaaa..aaa..aaa..aaaa', '[------------------]', 'wwZ.wwwB.wwB.wwwZ.ww', 'wwwwwwww..ww..wwwwww'] }], note: '배운 힘을 모두 쓰기' },
].map((s, i) => ({ id: 'm' + (i + 1), no: i + 1, ch: Math.min(4, 1 + Math.floor(i / 4)), castles: [], goal: [50, 100, 100], ...s }));
for (const p of PRACTICE) p.goal = [50, 50, 50];
export const BONUS = { id: 'bonus', title: '보너스', mega: 1, gust: 1, ammo: { n: 1, p: 1, e: 1 }, note: '',
  castles: [{ x: 700, cell: 33, map: ['..R.....R.....R', '..aqqa..aqqa..aqqa', '..aaaa..aaaa..aaaa', 'aaaaaaaaaaaaaaaaaaaaaaaa', '[----------------------]', 'aa..ww....aa....ww....aa', 'aa..ww....aa....ww....aa', '[----------------------]', 'wwwwB.wwwwB.wwwwB.wwwwww'] }] };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
