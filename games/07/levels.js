// 단계 자료. R 처음 크기, pull 1초에 줄어드는 크기, wave 숨 쉬듯 빨라졌다 느려짐[세기, 초], orbit 행성이 도는 크기(여기까지 부풀면 삼킴), power 밀어내는 힘
// time 버틸 시간(초) 또는 goal 만들 수, q 공 차례, keep 별 2개와 3개에 남겨야 하는 공, mix 보여 줄 합치는 방법, rings 눈금. problem·about·way 는 생활기록부 자료
const H = 0, He = 1, O = 3, Si = 4, rep = (n, a) => Array.from({ length: n }, () => a).flat();
export const LEVELS = [
  { no: 1, id: 's-stay', R: 105, pull: 5.5, orbit: 150, time: 30, init: [[H, 20, 0], [H, -20, 0]], q: rep(60, [H]), keep: [20, 29], mix: [0, 1], help: 'base', aim: '30초 동안 별을 꺼뜨리지 마세요', problem: '별의 크기를 지키며 30초 버티기', about: '중력과 핵융합의 평형, 수소 핵융합', way: '별이 줄어들면 수소 4개를 모아 융합하고, 부풀면 기다리며 별의 크기를 지킴' },
  { no: 2, id: 's-planet', R: 92, pull: 6, wave: [5, 14], orbit: 125, power: 1.2, time: 35, init: [[H, 0, 0], [H, 36, 0]], q: rep(68, [H]), keep: [26, 35], mix: [0, 1, 2], help: 'planet', aim: '별이 행성을 삼키지 않게 35초 버티세요', problem: '줄어드는 빠르기가 바뀌는 별의 크기 지키기', about: '맥동 변광성, 중력과 압력의 평형', way: '줄어드는 빠르기의 변화를 보고 융합할 때를 늦추거나 당김' },
  { no: 3, id: 's-squeeze', R: 118, pull: 4.6, orbit: 135, power: 1.3, goal: [0, 0, 3, 0, 0, 0], init: [[He, 0, 0], [He, 36, 0], [H, 0, -50]], q: rep(9, [H, H, H, H, He]), keep: [10, 18], mix: [0, 1, 2], rings: 2, help: 'squeeze', aim: '탄소를 3개 만드세요', problem: '별을 줄여 헬륨을 탄소로 융합하기', about: '중심부의 온도와 헬륨 핵융합', way: '융합을 멈추고 별이 줄어 뜨거워지기를 기다렸다가 헬륨 3개를 탄소로 융합함' },
  { no: 4, id: 's-nova', R: 100, pull: 2.8, orbit: 140, power: 1.6, goal: [0, 0, 0, 0, 0, 2], init: [[Si, 0, 0], [Si, 62, 0], [O, -52, 0]], q: rep(8, [O, O, H, H, H, H]), keep: [12, 24], mix: [0, 1, 3, 4], rings: 3, nova: 1, help: 'nova', aim: '철을 2개 만들어 초신성을 일으키세요', problem: '철까지 융합해 초신성 일으키기', about: '무거운 원소의 핵융합, 초신성', way: '꺼지기 직전까지 별을 줄여 산소와 규소를 융합하고, 위험할 때 수소로 별을 부풀림' },
];
