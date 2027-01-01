// ? 를 눌렀을 때 나오는 그림 설명. 428×360 안에 그린다
import { RGB } from './rules.js';
const u = (img, n, x, y, w, r = 0) => { const i = img[n], h = w * i.naturalHeight / i.naturalWidth; return `<image href="${i.src}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" transform="rotate(${r} ${x} ${y})"/>`; };
const ray = (d, k) => `<path d="${d}" fill="none" stroke="${RGB[k]}" stroke-width="20" opacity=".28" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${RGB[k]}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
const glow = (x, y, k) => `<circle cx="${x}" cy="${y}" r="74" fill="${RGB[k]}" opacity=".22"/><circle cx="${x}" cy="${y}" r="52" fill="${RGB[k]}" opacity=".22"/>`;
const lens = (x, y, k) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="20" fill="${RGB[k]}" opacity=".8"/>`;
export const help = (img, sky) => ({
  'l-mirror': { title: '거울에서 빛이 꺾여요', panels: [
    { mark: 'o', sky: sky.cave, svg: ray('M90 280H320V100', 1) + glow(320, 90, 1) + u(img, 'lamp', 70, 280, 96) + lens(101, 280, 1) + u(img, 'mirror', 320, 280, 104, -45) + u(img, 'r-joy', 320, 90, 96), cap: '비스듬히 놓으면 빛이 옆으로 꺾여요' },
    { mark: 'x', sky: sky.cave, svg: ray('M90 280H268', 1) + u(img, 'lamp', 70, 280, 96) + lens(101, 280, 1) + u(img, 'mirror', 320, 280, 104, 0) + u(img, 'r', 320, 90, 82), cap: '빛과 나란하면 빛이 막혀요. 톡 눌러 돌려요' }] },
  'l-half': { title: '반쪽 거울은 빛을 둘로 나눠요', panels: [
    { mark: 'o', sky: sky.cave, svg: ray('M90 250H360M220 250V100', 2) + glow(220, 80, 2) + glow(366, 250, 2) + u(img, 'lamp', 60, 250, 96) + lens(91, 250, 2) + u(img, 'half', 220, 250, 104, -45) + u(img, 'g-joy', 220, 80, 92) + u(img, 'g-joy', 366, 250, 92), cap: '반은 지나가고 반은 꺾여요' },
    { mark: 'x', sky: sky.cave, svg: ray('M90 250H220V100', 2) + glow(220, 80, 2) + u(img, 'lamp', 60, 250, 96) + lens(91, 250, 2) + u(img, 'mirror', 220, 250, 104, -45) + u(img, 'g-joy', 220, 80, 92) + u(img, 'g', 366, 250, 80), cap: '그냥 거울은 빛을 모두 꺾어요' }] },
  'l-yellow': { title: '빛이 모이면 색이 섞여요', panels: [
    { mark: 'o', sky: sky.attic, svg: ray('M90 190H190', 1) + ray('M338 190H238', 2) + glow(214, 180, 3) + u(img, 'lamp', 56, 190, 92) + lens(86, 190, 1) + `<g transform="matrix(-1 0 0 1 428 0)">${u(img, 'lamp', 56, 190, 92)}${lens(86, 190, 2)}</g>` + u(img, 'y-joy', 214, 180, 108), cap: '빨간빛과 초록빛이 섞이면 노란빛' },
    { mark: 'x', sky: sky.attic, svg: ray('M90 190H190', 1) + u(img, 'lamp', 56, 190, 92) + lens(86, 190, 1) + u(img, 'y', 214, 180, 92), cap: '한 가지 빛만으로는 안 돼요' }] },
  'l-prism': { title: '프리즘은 흰빛을 세 색으로 나눠요', panels: [
    { mark: '1', sky: sky.attic, svg: ray('M70 130H200', 7) + ray('M200 130H400', 1) + ray('M200 130L380 310', 2) + ray('M200 130V330', 4) + u(img, 'lamp', 56, 130, 92) + lens(86, 130, 7) + u(img, 'prism', 200, 122, 112), cap: '넓은 쪽으로 꺾여요. 빨간빛은 곧게 가요' },
    { mark: '2', sky: sky.attic, svg: ray('M70 240H200', 7) + ray('M200 240H400', 1) + ray('M200 240L380 60', 2) + ray('M200 240V40', 4) + u(img, 'lamp', 56, 240, 92) + lens(86, 240, 7) + u(img, 'prism', 200, 248, 112, 180), cap: '톡 눌러 돌리면 꺾이는 쪽이 바뀌어요' }] },
});
