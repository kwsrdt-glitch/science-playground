// 단계 정의. map은 성의 모양이다. 아래 줄부터 차례로 얹는다.
// A 돌벽, N 창문, D 성문, H 무거운 돌, W 나무상자, I 얼음, B 폭탄, P 기둥(두 칸 높이)
// M- 톱니 성벽, R- 빨간 지붕, U- 파란 지붕 (두 칸 너비), [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, roofs: [x, 칸수, 높이] 바위 지붕, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는)
// goal: 별 1·2·3개를 받는 '무너뜨린 비율(%)'. tools/check-stages.mjs 로 자동 발사해 정한다.
const c = (x, map, base) => ({ x, map, base });
export const PRACTICE = [
  { id: 'p1', title: '쏴 보기', note: '중력 때문에 휘는 길', shelves: [{ x: 640, y: 670, pad: [0, 0], map: ['M-', 'AA'] }], hint: '성을 선반에서 떨어뜨리기' },
  { id: 'p2', title: '방향', note: '45° 근처에서 가장 멀리', shelves: [{ x: 1150, y: 680, pad: [0, 0], map: ['R-', 'NA'] }] },
  { id: 'p3', title: '힘', note: '힘이 클수록 더 멀리', walls: [[720, 3]], shelves: [{ x: 930, y: 670, pad: [0, 0], map: ['M-', 'NN', 'AA'] }], hint: '담 넘기기' },
  { id: 'p4', title: '달에서', world: 'moon', note: '달의 중력: 지구의 1/6', shelves: [{ x: 1150, y: 640, pad: [0, 0], map: ['U-', 'NN', 'AA'] }], hint: '여기는 달' },
];
// shelves 선반: 떨어진 블록만 센다. pad 옆 빈자리, lip 앞턱, ice 얼음, hang 줄에 매달기. swings 진자 쇠공
// 장치: ropes 밧줄에 매단 쇠구슬·폭탄, seesaws 시소, balloons 풍선 성, pads 트램펄린, mills 풍차, portals 순간이동 문, 성의 ice 얼음 바닥
const ice = (x, map, base) => ({ x, map, base, ice: true });
export const STAGES = [
  // 1 선반
  { shelves: [{ x: 760, y: 650, pad: [-10, -10], map: ['R-', 'NN', 'AA', 'DA'] }], hint: '성을 선반에서 떨어뜨리기', note: '방향과 힘이 정하는 길' },
  // 2 선반 + 폭탄: 무거운 돌이라 직접 맞혀서는 떨어지지 않는다
  { gear: '폭탄', shelves: [{ x: 870, y: 630, pad: [30, 30], map: ['.R-', 'BHH', 'BHH'] }], note: '폭발은 둘레를 밀어냄' },
  // 3 매달린 선반: 줄을 끊어 기울이기
  { gear: '밧줄', shelves: [{ x: 1030, y: 520, hang: 90, pad: [40, 40], map: ['U-R-', 'HNNH', 'HDAH'] }], note: '기울면 미끄러짐: 중력과 마찰' },
  // 4 앞턱 있는 선반 + 먼 선반
  { gear: '앞턱', goal: [35, 70, 100], shelves: [{ x: 850, y: 670, lip: 1, pad: [0, 0], map: ['R-', 'NN', 'DA'] }, { x: 1150, y: 640, pad: [0, 0], map: ['R-', 'NN'] }], note: '높이 쏘면 위에서 아래로' },
  // 5 얼음 선반 + 담
  { gear: '얼음 바닥', walls: [[610, 2]], shelves: [{ x: 920, y: 670, ice: 1, pad: [40, 10], map: ['R-', 'NN', 'DA'] }], note: '마찰이 작으면 멈추기 어려움' },
  // 6 진자 쇠공 + 담 + 먼 선반
  { gear: '진자', goal: [60, 75, 100], walls: [[770, 3]], swings: [{ x: 910, y: 150, len: 360, a: 55, mass: 120, tie: [457, 233] }], shelves: [{ x: 890, y: 620, pad: [0, 0], map: ['U-', 'HH', 'HD'] }, { x: 1270, y: 570, pad: [0, 0], map: ['U-', 'NN'] }], note: '높은 곳의 쇠공: 위치 에너지가 운동 에너지로' },
  // 7 시소 + 폭탄
  { walls: [[810, 3]], seesaws: [{x: 590, len: 320, to: [8.5, 15], kind: 'B'}], castles: [{x: 980, map: ['.R-.', '.NN.', '[--]', 'PBBP']}], note: '지레로 던진 폭탄' },
  // 8 바람 + 얼음
  { gear: '바람', wind: -2, walls: [[620, 1]], castles: [{x: 870, map: ['R-', 'NN', 'M-', 'AA'], base: 1, ice: true}], note: '맞바람과 미끄러운 바닥' },
  // 9 풍선
  { gear: '풍선', balloons: [{x: 830, y: 590, n: 2, r: 54, up: 310, map: ['.R-.', 'ANNA', 'ADAA']}], note: '뜨는 힘을 잃으면 낙하' },
  // 10 풍선 + 바람
  { wind: 4, balloons: [{x: 950, y: 500, n: 2, sway: 50, r: 50, up: 280, map: ['U-R-', 'NNNN', 'AADA']}], note: '바람이 바꾸는 포탄의 길' },
  // 11 트램펄린
  { gear: '트램펄린', walls: [[890, 2]], pads: [{x: 1450, y: 610, a: -82, w: 320}], castles: [{x: 1160, map: ['M-', 'NN', 'DA']}], note: '튕겨도 줄지 않는 빠르기' },
  // 12 트램펄린 + 밧줄
  { walls: [[780, 4]], ropes: [{x: 1146, y: 220, len: 90, r: 44}], pads: [{x: 1460, y: 650, a: -82, w: 320}], castles: [{x: 1080, map: ['M-', 'AA']}], note: '반사된 길로 숨은 줄 끊기' },
  // 13 풍차
  { gear: '풍차', walls: [[1440, 6]], roofs: [[912, 9, 6]], mills: [{x: 620, y: 410, len: 180}], castles: [{x: 1050, map: ['R-', 'NN', 'AA']}], note: '도는 날개, 때를 맞춘 발사' },
  // 14 풍차 + 시소
  { walls: [[780, 3]], mills: [{x: 730, y: 320, len: 130}], seesaws: [{x: 580, len: 380, to: [7, 16]}], castles: [{x: 1000, map: ['M-', 'NN', 'DA']}], note: '때와 지레를 함께' },
  // 15 갈라지는 포탄 + 풍선
  { gear: '갈라지는 포탄', ammo: {s: 2, n: 1}, balloons: [{x: 680, y: 590, n: 1, r: 46, up: 290, map: ['M-', 'NA']}, {x: 1000, y: 480, n: 1, r: 44, up: 290, map: ['R-', 'NN']}, {x: 1280, y: 590, n: 1, r: 44, up: 290, map: ['M-', 'AN']}], note: '한 발로 여러 곳' },
  // 16 순간이동 문
  { gear: '순간이동 문', walls: [[900, 5], [1428, 5]], roofs: [[900, 9, 5]], portals: [{ x: 700, y: 360, to: [985, 560], dir: 0 }], castles: [c(1130, ['M-', 'NN', 'AA', 'DA'])], note: '빠르기는 그대로, 방향만 바뀜' },
  // 17 문 + 폭탄 + 얼음
  { walls: [[840, 7], [1500, 7]], roofs: [[840, 11, 7]], portals: [{x: 630, y: 320, to: [930, 460], dir: 5}], castles: [{x: 1120, map: ['M-', 'NN', 'BB'], base: 2, ice: true}], ammo: {n: 2}, note: '안쪽에서 터뜨려 밀어내기' },
  // 18 시소 + 풍선 + 바람
  { wind: 3, walls: [[820, 3]], seesaws: [{x: 540, len: 340, to: [9, 16]}], balloons: [{x: 1270, y: 450, n: 2, r: 50, sway: 30, up: 230, map: ['R-', 'NN', 'AA']}], castles: [{x: 930, map: ['M-', 'NN', 'DA']}], note: '두 가지 힘의 차례' },
  // 19 달 + 트램펄린
  { goal: [40, 60, 80], world: 'moon', walls: [[760, 5]], roofs: [[650, 4, 9]], pads: [{x: 1510, y: 590, a: -73, w: 300}], castles: [{x: 900, map: ['NN', 'AA']}, {x: 1150, map: ['R-', 'NN', 'DA']}], note: '달: 약한 중력, 길게 이어지는 튕김' },
  // 20 풍차 + 문 + 바람
  { wind: -2, walls: [[930, 6], [1480, 6]], roofs: [[930, 9, 6]], mills: [{x: 480, y: 350, len: 120, v: 0.02}], portals: [{x: 740, y: 420, to: [1010, 550], dir: 10}], castles: [{x: 1160, map: ['R-', 'NN', 'AA', 'AA']}], note: '때와 길을 함께 계산' },
  // 21 목성 + 시소 + 폭탄
  { world: 'jupiter', walls: [[700, 3]], seesaws: [{x: 480, len: 260, to: [9, 24], kind: 'B'}], castles: [{x: 830, map: ['.R-.', '.NN.', '[--]', 'ABBA']}], ammo: {n: 2}, note: '강한 중력에서는 지레로 멀리' },
  // 22 달 + 풍선 + 문
  { world: 'moon', walls: [[900, 9]], portals: [{x: 650, y: 260, to: [990, 680], dir: 55}], balloons: [{x: 1170, y: 530, n: 3, r: 32, sway: 40, up: 360, map: ['U-R-', 'NNNN', 'AHHA']}], ammo: {n: 2}, note: '긴 길도 같은 법칙' },
  // 23 최종 보스
  { wind: -1, walls: [[1540, 9]], roofs: [[1210, 5, 9]], mills: [{x: 500, y: 320, len: 110, v: 0.018}], ropes: [{x: 1260, y: 196, len: 120, kind: 'B'}], balloons: [{x: 700, y: 410, n: 2, r: 48, sway: 25, up: 210, map: ['R-', 'NN']}], castles: [{x: 760, map: ['M-M-', '[--]', 'P..P']}, {x: 1130, map: ['..U-..', '..NN..', '[----]', 'PBBBBP']}], ammo: {n: 2, h: 1, s: 1}, goal: [40, 60, 80], note: '배운 것 모두' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ch: Math.min(4, 1 + Math.floor(i / 6)), castles: [], ammo: { n: 3 }, goal: [50, 70, s.shelves ? 100 : 90], ...s }));
for (const p of PRACTICE) p.goal = [50, 50, 50];
export const BONUS = { id: 'bonus', title: '보너스', castles: [
  c(600, ['R-', 'NN', 'HH', 'HH']),
  c(780, ['....U-....', '...M-M-...', '[--------]', 'PNB.NN.BNP', '[--------]', 'AAHHDDHHAA']),
  c(1452, ['R-', 'PP'])], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
