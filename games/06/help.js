// ? 를 눌렀을 때 나오는 그림 설명. 428×360 안에 그린다
import { RGB } from './rules.js';
const WEDGE = -90; // 그림은 넓은 쪽이 왼쪽이라 90도 돌려야 아래를 본다
const u = (img, n, x, y, w, r = 0) => { const i = img[n], h = w * i.naturalHeight / i.naturalWidth; return `<image href="${i.src}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" transform="rotate(${r} ${x} ${y})"/>`; };
const ray = (d, k) => `<path d="${d}" fill="none" stroke="${RGB[k]}" stroke-width="20" opacity=".28" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${RGB[k]}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
const glow = (x, y, k) => `<circle cx="${x}" cy="${y}" r="74" fill="${RGB[k]}" opacity=".22"/><circle cx="${x}" cy="${y}" r="52" fill="${RGB[k]}" opacity=".22"/>`;
const lens = (x, y, k) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="20" fill="${RGB[k]}" opacity=".8"/>`;
const src = (img, x, y, k) => u(img, 'lamp', x, y, 92) + lens(x + 30, y, k), from = (img, x, y, k) => `<g transform="matrix(-1 0 0 1 ${2 * x} 0)">${src(img, x, y, k)}</g>`;
const plate = (x, y) => `<rect x="${x - 50}" y="${y - 50}" width="100" height="100" rx="16" fill="#46557d" stroke="#8496c4" stroke-width="4"/>` + [[-36, -36], [36, -36], [-36, 36], [36, 36]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="6" fill="#c3cfee"/>`).join('');
const disc = (x, y, c) => `<circle cx="${x}" cy="${y}" r="78" fill="${c}" style="mix-blend-mode:screen"/>`, say = (x, y, t) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="30" fill="#fff" font-family="Gowun Dodum, system-ui">${t}</text>`;
const pair = (a, b, x, y, z) => disc(168, 160, a) + disc(260, 160, b) + say(110, 290, x) + say(318, 290, y) + say(214, 52, z);
// 열쇠는 levels.js 의 help
export const help = (img, sky) => ({
  mirror: { title: '거울에서 빛이 꺾여요', panels: [
    { mark: 'o', sky: sky.cave, svg: ray('M90 280H320V100', 1) + glow(320, 90, 1) + src(img, 70, 280, 1) + u(img, 'mirror', 320, 280, 104, -45) + u(img, 'r-joy', 320, 90, 96), cap: '비스듬히 놓으면 빛이 옆으로 꺾여요' },
    { mark: 'x', sky: sky.cave, svg: ray('M90 280H268', 1) + src(img, 70, 280, 1) + u(img, 'mirror', 320, 280, 104, 0) + u(img, 'r', 320, 90, 82), cap: '빛과 나란하면 빛이 막혀요. 톡 눌러 돌려요' }] },
  plate: { title: '쇠판에 박힌 거울은 돌리기만 해요', panels: [
    { mark: '1', sky: sky.cave, svg: plate(290, 250) + ray('M90 250H290V90', 1) + src(img, 70, 250, 1) + u(img, 'mirror', 290, 250, 100, -45), cap: '톡 누르면 거울이 돌아가요' },
    { mark: '2', sky: sky.cave, svg: plate(290, 110) + ray('M90 110H290V290', 1) + src(img, 70, 110, 1) + u(img, 'mirror', 290, 110, 100, 45), cap: '돌리면 빛이 다른 쪽으로 꺾여요' }] },
  sleep: { title: '잠든 몬스터를 깨우지 마세요', panels: [
    { mark: 'o', sky: sky.cave, svg: ray('M90 270H220V90H300', 2) + glow(350, 90, 2) + src(img, 70, 270, 2) + u(img, 'mirror', 220, 270, 96, -45) + u(img, 'mirror', 220, 90, 96, -45) + u(img, 'g-joy', 350, 90, 90) + u(img, 'sleep', 350, 270, 88), cap: '빛이 비켜 가면 괜찮아요' },
    { mark: 'x', sky: sky.cave, svg: ray('M90 270H310', 2) + src(img, 70, 270, 2) + u(img, 'woken', 350, 270, 92) + u(img, 'g', 350, 90, 80), cap: '빛이 닿으면 깨요. 완성할 수 없어요' }] },
  half: { title: '반쪽 거울은 빛을 둘로 나눠요', panels: [
    { mark: 'o', sky: sky.cave, svg: ray('M90 250H360M220 250V100', 2) + glow(220, 80, 2) + glow(366, 250, 2) + src(img, 60, 250, 2) + u(img, 'half', 220, 250, 104, -45) + u(img, 'g-joy', 220, 80, 92) + u(img, 'g-joy', 366, 250, 92), cap: '반은 지나가고 반은 꺾여요' },
    { mark: 'x', sky: sky.cave, svg: ray('M90 250H220V100', 2) + glow(220, 80, 2) + src(img, 60, 250, 2) + u(img, 'mirror', 220, 250, 104, -45) + u(img, 'g-joy', 220, 80, 92) + u(img, 'g', 366, 250, 80), cap: '그냥 거울은 빛을 모두 꺾어요' }] },
  yellow: { title: '빛이 모이면 색이 섞여요', panels: [
    { mark: 'o', sky: sky.attic, svg: ray('M90 190H190', 1) + ray('M338 190H238', 2) + glow(214, 180, 3) + src(img, 56, 190, 1) + from(img, 372, 190, 2) + u(img, 'y-joy', 214, 180, 108), cap: '빨간빛과 초록빛이 섞이면 노란빛' },
    { mark: 'x', sky: sky.attic, svg: ray('M90 190H190', 1) + src(img, 56, 190, 1) + u(img, 'y', 214, 180, 92), cap: '한 가지 빛만으로는 안 돼요' }] },
  mix: { title: '빛이 모이면 색이 섞여요', panels: [
    { mark: '1', sky: sky.attic, svg: pair('#22d04a', '#2f6bff', '초록빛', '파란빛', '하늘빛'), cap: '빨강과 초록은 노란빛, 초록과 파랑은 하늘빛' },
    { mark: '2', sky: sky.attic, svg: pair('#ff3b30', '#2f6bff', '빨간빛', '파란빛', '분홍빛'), cap: '빨강과 파랑은 분홍빛, 셋 모두는 흰빛' }] },
  glass: { title: '색유리는 자기 색 빛만 지나가요', panels: [
    { mark: 'o', sky: sky.attic, svg: ray('M90 190H220', 7) + ray('M220 190H330', 1) + glow(360, 180, 1) + src(img, 56, 190, 7) + u(img, 'glass-r', 220, 190, 92) + u(img, 'r-joy', 360, 180, 96), cap: '흰빛이 빨간 유리를 지나면 빨간빛' },
    { mark: 'x', sky: sky.attic, svg: ray('M90 190H190', 2) + src(img, 56, 190, 2) + u(img, 'glass-r', 220, 190, 92) + u(img, 'r', 360, 180, 82), cap: '초록빛은 빨간 유리를 지나지 못해요' }] },
  yglass: { title: '노란 유리는 두 빛이 지나가요', panels: [
    { mark: '1', sky: sky.attic, svg: ray('M90 190H220', 7) + ray('M220 190H330', 3) + glow(360, 180, 3) + src(img, 56, 190, 7) + u(img, 'glass-y', 220, 190, 92) + u(img, 'y-joy', 360, 180, 96), cap: '흰빛에서 빨강과 초록이 남아 노란빛' },
    { mark: '2', sky: sky.attic, svg: ray('M90 190H150', 7) + ray('M150 190H260', 3) + ray('M260 190H330', 1) + glow(370, 180, 1) + src(img, 46, 190, 7) + u(img, 'glass-y', 155, 190, 78) + u(img, 'glass-r', 262, 190, 78) + u(img, 'r-joy', 370, 180, 88), cap: '노란빛이 빨간 유리를 지나면 빨간빛' }] },
  prism: { title: '프리즘은 흰빛을 세 색으로 나눠요', panels: [
    { mark: '1', sky: sky.cave, svg: ray('M70 130H200', 7) + ray('M200 130H400', 1) + ray('M200 130L380 310', 2) + ray('M200 130V330', 4) + src(img, 56, 130, 7) + u(img, 'prism', 200, 122, 112), cap: '넓은 쪽으로 꺾여요. 빨간빛은 곧게 가요' },
    { mark: '2', sky: sky.cave, svg: ray('M70 240H200', 7) + ray('M200 240H400', 1) + ray('M200 240L380 60', 2) + ray('M200 240V40', 4) + src(img, 56, 240, 7) + u(img, 'prism', 200, 248, 112, 180), cap: '톡 눌러 돌리면 꺾이는 쪽이 바뀌어요' }] },
  wedge: { title: '쐐기 유리는 빛을 비스듬히 꺾어요', panels: [
    { mark: '1', sky: sky.attic, svg: ray('M70 130H200L380 310', 2) + src(img, 56, 130, 2) + u(img, 'wedge', 200, 130, 108, WEDGE), cap: '넓은 쪽으로 비스듬히 꺾여요' },
    { mark: '2', sky: sky.attic, svg: ray('M70 240H200L380 60', 2) + src(img, 56, 240, 2) + u(img, 'wedge', 200, 240, 108, WEDGE + 180), cap: '톡 눌러 돌리면 꺾이는 쪽이 바뀌어요' }] },
});
