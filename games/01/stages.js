// 단계 정의. map은 성의 모양이다. 아래 줄부터 차례로 얹는다.
// A 돌벽, N 창문, D 성문, H 무거운 돌, W 나무상자, I 얼음, B 폭탄, P 기둥(두 칸 높이)
// M- 톱니 성벽, R- 빨간 지붕, U- 파란 지붕 (두 칸 너비), [--] 들보, . 빈칸
// walls: [x, 높이] 부서지지 않는 바위 담, roofs: [x, 칸수, 높이] 바위 지붕, base: 성 아래 바위 언덕 높이
// ammo: 포탄 수 (n 보통, h 무거운, s 갈라지는)
// goal: 별 1·2·3개를 받는 '무너뜨린 비율(%)'. tools/check-stages.mjs 로 자동 발사해 정한다.
const c = (x, map, base) => ({ x, map, base });
export const PRACTICE = [
  { id: 'p1', title: '쏴 보기', note: '중력 때문에 휘는 길', castles: [c(640, ['M-', 'AA'])], hint: '성벽 무너뜨리기' },
  { id: 'p2', title: '방향', note: '45° 근처에서 가장 멀리', castles: [c(1150, ['R-', 'NA'])] },
  { id: 'p3', title: '힘', note: '힘이 클수록 더 멀리', walls: [[720, 4]], castles: [c(930, ['M-', 'NN', 'AA'])], hint: '담 넘기기' },
  { id: 'p4', title: '달에서', world: 'moon', note: '달의 중력: 지구의 1/6', castles: [c(1150, ['U-', 'NN', 'AA'])], hint: '여기는 달' },
];
export const STAGES = [
  // 1장 각도와 힘
  // 1 망루
  { ch: 1, castles: [c(1000, ['R-', 'NN', 'AA', 'DA'])], note: '방향과 힘이 정하는 길' },
  // 2 쌍둥이 성문
  { ch: 1, castles: [c(820, ['R-....R-', 'NA.M-.AN', '[------]', 'AA....AA', 'AD....DA'])], goal: [45, 60, 75], note: '받침이 없으면 낙하' },
  // 3 열주 신전
  { ch: 1, castles: [c(920, ['..U-..', '..NN..', '[----]', 'P.PP.P'])], note: '아래가 빠지면 위도 무너짐' },
  // 4 긴 성벽
  { ch: 1, castles: [c(860, ['M-M-M-', 'NANNAN', 'AADDAA'])], goal: [50, 65, 80], note: '넓은 성은 끝보다 가운데' },
  // 5 절벽 위 요새
  { ch: 1, castles: [c(1040, ['R-..U-', 'NAM-AN', 'AAAAAA'], 3)], goal: [50, 65, 80], note: '높은 목표에는 더 큰 힘' },
  // 6 담 뒤의 성
  { ch: 1, walls: [[700, 3]], castles: [c(900, ['.R-.', '.NN.', 'M-M-', 'ANNA', 'ADDA'])], note: '높은 각도로 담 넘기' },
  // 7 화약 창고
  { ch: 1, castles: [c(900, ['..U-..', '..NN..', '[----]', 'PB..BP'])], note: '폭발은 둘레를 밀어냄' },
  // 8 성문과 두 망루
  { ch: 1, castles: [c(660, ['R-', 'NN', 'AA']), c(940, ['M-M-', '[--]', 'P..P']), c(1340, ['U-', 'NN', 'AA', 'AA'])], goal: [55, 70, 85], note: '가까우면 작은 힘, 멀면 큰 힘' },
  // 2장 바람과 재료
  // 9 첨탑 셋
  { ch: 2, wind: 4, castles: [c(780, ['R-', 'PP']), c(1040, ['U-', 'NN', 'PP']), c(1300, ['R-', 'PP'])], note: '뒷바람: 더 멀리' },
  // 10 얼음 궁전
  { ch: 2, wind: -5, castles: [c(860, ['..U-..', '..II..', '[----]', 'I.II.I', '[----]', 'I....I'])], note: '맞바람: 더 큰 힘' },
  // 11 동굴 창고
  { ch: 2, wind: 3, walls: [[1300, 4]], roofs: [[972, 5, 4]], castles: [c(940, ['M-M-', 'NBNA', 'ADAA'])], goal: [55, 70, 85], note: '지붕 아래는 낮은 각도로' },
  // 12 돌 방패 뒤의 저택
  { ch: 2, wind: -3, castles: [c(760, ['M-', 'HH', 'HH']), c(980, ['R-R-', 'NANA', 'AADA'])], goal: [50, 65, 80], note: '무거운 돌은 덜 움직임' },
  // 13 계단 성
  { ch: 2, wind: -4, castles: [c(860, ['......R-', '....M-NA', '..M-NAAA', 'M-NAAADA'])], goal: [30, 45, 60], note: '센 바람, 크게 휘는 길' },
  // 14 협곡의 탑
  { ch: 2, wind: 5, walls: [[800, 2], [1320, 4]], castles: [c(970, ['U-', 'NN', 'M-', 'AA', 'PP'])], note: '바람까지 계산한 가파른 길' },
  // 3장 질량과 충돌
  // 15 철벽 요새
  { ch: 3, castles: [c(860, ['M-M-', 'HHHH', '[--]', 'ANNA', 'ADDA']), c(1300, ['R-', 'PP'])], ammo: { n: 1, h: 2 }, note: '무거운 포탄: 짧은 거리, 큰 충격' },
  // 16 세 마을
  { ch: 3, castles: [c(640, ['R-', 'NA']), c(940, ['U-', 'NN', 'AD']), c(1260, ['R-', 'NN', 'AA', 'DA'])], ammo: { s: 2, n: 1 }, note: '갈라진 조각, 서로 다른 길' },
  // 17 높은 본성
  { ch: 3, wind: -5, castles: [c(900, ['..U-..', '..NN..', '.M-M-.', '.[--].', '.P..P.', '[----]', 'PAHHAP'])], ammo: { n: 1, h: 2 }, note: '무거울수록 바람 영향 감소' },
  // 18 도미노 기둥
  { ch: 3, castles: [c(660, ['M-', 'PP']), c(850, ['M-', 'PP']), c(1040, ['M-', 'PP']), c(1230, ['M-', 'PP']), c(1420, ['R-', 'PP'])], ammo: { s: 2, n: 1 }, note: '충돌은 옆으로 전달' },
  // 19 동굴 속 성
  { ch: 3, walls: [[1360, 5]], roofs: [[1096, 4, 5]], castles: [c(620, ['M-', 'HA']), c(860, ['R-', 'NN', 'AB', 'AA']), c(1030, ['M-M-', 'NBNA', 'ADDA'])], ammo: { h: 1, n: 1, s: 1 }, goal: [55, 70, 85], note: '포탄마다 다른 쓰임' },
  // 20 대성
  { ch: 3, wind: -2, castles: [c(700, ['R-', 'NN', 'AA', 'AA']), c(900, ['..U-..', 'M-NNM-', '[----]', 'A.IBA.', '[----]', 'AADDAA']), c(1360, ['R-', 'NN', 'PP'])], ammo: { n: 2, h: 1, s: 1 }, goal: [30, 45, 60], note: '질량과 속력에 따른 충돌' },
  // 4장 다른 별의 중력
  // 21 달 기지
  { ch: 4, world: 'moon', walls: [[760, 3]], castles: [c(940, ['U-', 'NN', 'PP']), c(1300, ['M-M-', 'NBNA', 'ADDA'])], goal: [45, 60, 75], note: '달: 같은 힘, 훨씬 멀리' },
  // 22 목성 요새
  { ch: 4, world: 'jupiter', castles: [c(540, ['R-', 'NN', 'AB', 'DA'])], note: '목성의 중력: 지구의 약 2.5배' },
  // 23 달의 성
  { ch: 4, world: 'moon', walls: [[620, 3]], castles: [c(760, ['R-', 'HH', 'HH']), c(1000, ['..U-..', '..NN..', '[----]', 'P.IB.P', '[----]', 'AADDAA']), c(1440, ['U-', 'PP'])], ammo: { n: 2, h: 1, s: 1 }, goal: [30, 35, 50], note: '달에서도 질량은 그대로' },
].map((s, i) => ({ id: 's' + (i + 1), no: i + 1, ammo: { n: 3 }, goal: [60, 75, 90], ...s }));
for (const p of PRACTICE) p.goal = [50, 50, 50];
export const BONUS = { id: 'bonus', title: '보너스', castles: [
  c(600, ['R-', 'NN', 'HH', 'HH']),
  c(780, ['....U-....', '...M-M-...', '[--------]', 'PNB.NN.BNP', '[--------]', 'AAHHDDHHAA']),
  c(1452, ['R-', 'PP'])], ammo: { n: 1, h: 1, s: 1 }, note: '' };
export const CHAPTERS = [, '각도와 힘', '바람과 재료', '질량과 충돌', '달과 목성'];
