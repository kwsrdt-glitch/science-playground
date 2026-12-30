// 단계 배치. 화면은 1280×800. pin: 줄을 거는 못, len: 줄 길이(없으면 팽팽하게)
export const W = 1280, H = 800;
export const LEVELS = [
  { id: 'm1', candy: [640, 288], ropes: [{ pin: [640, 80] }], stars: [[640, 385], [640, 460], [640, 535]], monster: [640, 655],
    hint: '줄을 손가락으로 그어 끊기', problem: '사탕을 아래의 몬스터에게 보내야 함', force: '중력', how: '줄을 끊어 사탕을 떨어뜨림' },
];
