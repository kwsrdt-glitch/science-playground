// ? 를 눌렀을 때 나오는 그림 설명. 428×360 안에 그린다. 열쇠는 levels.js 의 help
const u = (img, n, x, y, w) => { const i = img[n], h = w * i.naturalHeight / i.naturalWidth; return `<image href="${i.src}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`; };
const way = (d, w = 62) => `<path d="${d}" fill="none" stroke="#f4bf86" stroke-width="${w + 10}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#1d434b" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const wet = (d, c = '#42a0e8', w = 26) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const puff = (...a) => a.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".85"/>`).join('');
const stone = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#767a97" stroke="#2a2238" stroke-width="4"/>`, ice = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#d5f3ff" stroke="#8fcbe6" stroke-width="4"/>`;
const tub = (img, m, x, y) => u(img, m, x, y - 34, 78) + u(img, 'tub', x, y + 16, 118), MUD = '#b2783b';
const bolt = (x, y, w) => `<rect x="${x - w / 2}" y="${y - 20}" width="${w}" height="40" rx="6" fill="#ffd23f" stroke="#2a2238" stroke-width="4"/><circle cx="${x}" cy="${y}" r="10" fill="#a06a12"/>`; // 노란 문
const pad = (x, y, on) => `<rect x="${x - 34}" y="${y - 16 + on * 8}" width="68" height="14" rx="5" fill="#ffd23f" stroke="#2a2238" stroke-width="4"/><rect x="${x - 46}" y="${y - 4}" width="92" height="14" rx="5" fill="#4a4560" stroke="#2a2238" stroke-width="4"/>`;
const LAND = '<rect y="84" width="428" height="276" fill="#b87443"/><path d="M0 190q110-22 214 0t214 0V360H0z" fill="#a5633a"/><path d="M0 300q110 18 214 0t214 0V360H0z" fill="#98582f"/>'; // 게임 화면과 같은 흙색
export const help = (img, sky) => { const all = pages(img, sky); for (const k in all) for (const p of all[k].panels) p.svg = LAND + p.svg; return all; };
const pages = (img, sky) => ({
  dig: { title: '흙을 파면 물이 아래로 흘러요', panels: [
    { mark: 'o', sky, svg: way('M70 110L330 230') + wet('M70 122L330 244') + tub(img, 'drink', 350, 270), cap: '아래로 이어지게 파면 물이 흘러요' },
    { mark: 'x', sky, svg: way('M70 110L190 280L330 210') + wet('M150 250L190 292L240 268', '#42a0e8', 30) + tub(img, 'wait', 360, 220), cap: '길이 다시 올라가면 물이 고여서 멈춰요' }] },
  steam: { title: '뜨거운 돌은 데우고 찬 돌은 식혀요', panels: [
    { mark: '1', sky, svg: way('M90 270H330M210 270V60') + wet('M90 284H190') + puff([215, 225, 24], [200, 175, 22], [220, 125, 20], [208, 75, 18]) + u(img, 'hot-stone', 220, 328, 160), cap: '뜨거운 돌에 닿은 물은 수증기가 되어 올라가요' },
    { mark: '2', sky, svg: way('M110 150H230L370 260M150 300V150') + puff([150, 280, 22], [150, 225, 22], [165, 165, 22]) + wet('M225 162L370 274') + u(img, 'cold-stone', 180, 92, 170), cap: '찬 돌에 닿은 수증기는 물이 되어 흘러요' }] },
  lid: { title: '단추에 물이 차면 굴뚝이 닫혀요', panels: [
    { mark: 'x', sky, svg: way('M60 290H360M214 290V60') + wet('M60 304H150') + puff([215, 240, 24], [205, 190, 22], [222, 135, 20], [210, 85, 18]) + bolt(120, 168, 50) + u(img, 'hot-stone', 220, 338, 170), cap: '굴뚝이 열려 있으면 수증기가 날아가요' },
    { mark: 'o', sky, svg: way('M60 290H200M310 290V60') + wet('M60 300H200', '#42a0e8', 40) + `<rect x="96" y="316" width="70" height="16" rx="6" fill="#ffd23f" stroke="#2a2238" stroke-width="4"/>` + bolt(310, 168, 66) + puff([300, 280, 22], [320, 235, 22]), cap: '노란 단추에 물이 차면 뚜껑이 닫혀요' }] },
  gate: { title: '단추에 물이 차면 같은 색 문이 움직여요', panels: [
    { mark: '1', sky, svg: way('M60 150H360M110 300H190') + wet('M60 164H240') + bolt(290, 150, 56) + pad(150, 330, 0), cap: '문이 막고 있으면 물이 지나가지 못해요' },
    { mark: '2', sky, svg: way('M60 150H360M110 300H190') + wet('M60 164H360') + bolt(290, 96, 56) + wet('M110 304H190', '#42a0e8', 40) + pad(150, 330, 1), cap: '단추에 물이 차면 문이 열려요. 반대로 닫히는 문도 있어요' }] },
  melt: { title: '수증기가 닿으면 얼음이 녹아요', panels: [
    { mark: 'x', sky, svg: way('M60 130H200') + wet('M60 144H200') + ice(210, 100, 130, 110) + ice(168, 120, 44, 50), cap: '얼음에 물을 부으면 물까지 얼어요' },
    { mark: 'o', sky, svg: way('M60 290H250V190L360 250') + ice(200, 100, 110, 70) + puff([120, 285, 22], [180, 280, 22], [240, 240, 22], [225, 195, 20]) + wet('M280 205L360 262') + u(img, 'hot-stone', 130, 338, 150), cap: '수증기가 닿으면 얼음과 수증기가 모두 물이 돼요' }] },
  mud: { title: '끓이면 흙은 남고 물만 올라가요', panels: [
    { mark: 'o', sky, svg: way('M80 270H330M240 270V70') + wet('M80 284H200', MUD) + puff([245, 225, 24], [232, 175, 22], [248, 120, 20], [238, 75, 18]) + u(img, 'hot-stone', 250, 328, 160), cap: '수증기에는 흙이 없어서 식으면 깨끗한 물이 돼요' },
    { mark: 'x', sky, svg: way('M60 110L320 220') + wet('M60 122L320 234', MUD) + tub(img, 'muddy', 350, 270), cap: '흙탕물이 욕조에 들어가면 실패예요' }] },
  ice: { title: '찬 돌에 닿은 물은 얼어요', panels: [
    { mark: '1', sky, svg: way('M60 130H370') + stone(70, 175, 120, 180) + stone(238, 175, 120, 180) + `<rect x="190" y="160" width="48" height="200" fill="#1d434b"/>` + wet('M60 146H214V340'), cap: '보통 바위틈으로는 물이 계속 빠져요' },
    { mark: '2', sky, svg: way('M60 130H370') + `<rect x="190" y="160" width="48" height="200" fill="#1d434b"/>` + ice(194, 176, 40, 120) + u(img, 'cold-stone', 125, 225, 140) + u(img, 'cold-stone', 303, 225, 140), cap: '찬 돌에 닿은 물은 얼음이 돼요' }] },
});
