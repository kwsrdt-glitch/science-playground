// 다리 건설 단계. 길이는 칸, 길의 높이가 0. 놓는 자리는 정해져 있지 않다
// anchors 땅에 붙일 수 있는 자리, slide 길의 얹힌 끝(옆으로 밀리므로 길을 빨랫줄처럼 당겨 건너는 지름길이 막힌다), base 처음부터 놓인 길·받침판
// mats 쓸 수 있는 재료, money 쓸 수 있는 돈, save 이만큼 남기면 별, max 재료 개수 한도, land 땅속(못 놓음), clear 비워 둘 자리
// loads 지나가거나 올리는 것. 앞의 것은 통과, 뒤의 것은 1.5배 무거운 손님(별). axles [앞에서부터 거리, 무게], stop 그 자리에 서는 것
// view 화면에 담는 넓이 [왼쪽, 아래, 오른쪽, 위], art 땅 그림, z 배경
const road = n => Array.from({ length: n }, (_, i) => [i, 0, i + 1, 0, 'road']);
const bus = { img: 'bus', w: 1.55, axles: [[0, 1], [-.9, 1]], v: 1.9 }, truck = { img: 'truck', w: 2.05, axles: [[0, 1], [-.9, 1], [-1.25, 1]], v: 1.7, from: -3.4 };
export const LEVELS = [
  { no: 1, id: 'b1', n: '버스 다리', z: 0, art: 'soil', x0: 0, x1: 6, anchors: [[0, 0], [6, 0], [0, -1.5], [6, -1.5]], slide: [[6, 0]], base: road(6), mats: ['wood'], money: 24, save: 6, top: 2.2, floor: -3.4, land: [[-9, -9, 0, 0], [6, -9, 15, 0]], loads: [bus, truck], view: [-2.6, -2.9, 8.6, 2.5],
    tip: '동그라미에서 끌면 막대가 나와요', problem: '지나가는 차의 무게에 길이 내려앉는 문제', force: '힘의 분산, 중력' },
  { no: 6, id: 'b6', n: '물탱크 두 개', z: 1, art: null, anchors: [[0, 0], [1, 0]], goal: [[-1, 3], [0, 3], [1, 3], [2, 3]], base: [[-1, 3, 0, 3, 'wood'], [0, 3, 1, 3, 'wood'], [1, 3, 2, 3, 'wood']], mats: ['wood', 'rope'], money: 20, save: 4, top: 3.01, floor: 0, land: [[-9, -9, 15, 0]], wind: 4, loads: [{ put: 1.2, ramp: 2, hold: 2.5 }, { put: .6, ramp: 1.5, hold: 2.5 }], view: [-4, -.9, 5, 5.3],
    tip: '좁은 땅에서 두 물탱크를 받쳐 주세요', problem: '좁은 바닥 위에 무거운 물탱크를 높이 받치는 문제', force: '무게중심, 힘의 분산' },
  { no: 7, id: 'b7', n: '절벽 전망대', z: 3, art: 'rock', x0: 0, x1: 4.4, anchors: [[0, 0], [0, -2], [0, 1.5]], base: road(4), mats: ['wood', 'rope'], money: 15, save: 4, max: { rope: 2 }, top: 2.2, floor: -3.6, land: [[-9, -9, 0, 1.75]], loads: [{ who: ['cheer', 'sit', 'walk'], axles: [[0, .5], [-.6, .5], [-1.2, .5]], v: 1.3, from: -.3, stop: 3.7, hold: 1.2 }, { who: ['fat'], axles: [[0, .75]], v: 1.2, from: -1.6, stop: 1.85, hold: 1.5 }], view: [-2.4, -2.9, 6, 2.5],
    tip: '밑에서 받치거나 위에서 당겨 보세요', problem: '한쪽 끝만 붙은 전망대가 사람의 무게로 기우는 문제', force: '무게중심, 누르는 힘과 당기는 힘' },
  { no: 12, id: 'b12', n: '배가 지나는 다리', z: 2, art: 'rock', x0: 0, x1: 8, anchors: [[0, 0], [8, 0], [-.5, 0], [8.5, 0], [-2, 0], [10, 0]], slide: [[8, 0]], base: road(8), mats: ['wood', 'steel', 'rope'], money: 48, save: 14, top: 2.7, floor: -2.6, land: [[-9, -9, 0, 0], [8, -9, 17, 0]], clear: [[.6, -9, 7.4, -.3]], sea: -2.5, loads: [bus, truck], view: [-2.7, -3.1, 10.7, 3],
    tip: '배가 지나갈 아래쪽은 비워 두세요', problem: '아래를 받칠 수 없는 긴 다리가 차의 무게에 내려앉는 문제', force: '힘의 분산, 누르는 힘과 당기는 힘' },
];
