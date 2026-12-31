# 과학 놀이터

자유학기 주제선택 수업용 웹앱. 차시마다 다른 과학 게임을 하고, 기록은 구글 시트에 모은다.

| 위치 | 내용 |
|---|---|
| `index.html`, `shared/` | 로그인, 게임 선택, 기록 전송 |
| `shared/config.js` | 서버 주소 두 개. 비어 있으면 체험판(기록이 그 기기에만 남음) |
| `games/NN/` | 차시별 게임 |
| `admin.html` | 관리자 화면. Apps Script에 `Admin`으로 붙여 넣는 파일이기도 하다 |
| `server/Code.gs` | 구글 시트에 붙이는 서버. 새 게임을 추가해도 바꿀 필요 없다 |

## 구글 시트 연결
1. 관리자로 쓸 구글 계정으로 새 시트를 만들고 **확장 프로그램 > Apps Script**를 연다.
2. `Code.gs`에 `server/Code.gs` 내용을 붙여 넣는다. **+ > HTML**로 `Admin` 파일을 만들고 `admin.html` 내용을 붙여 넣는다.
3. **배포 > 새 배포 > 웹 앱**을 두 번 한다.
   - 학생용: 실행 `나`, 액세스 `모든 사용자` → 주소를 `API_URL`에
   - 관리자용: 실행 `나`, 액세스 `나만` → 주소를 `ADMIN_URL`에
4. 관리자 화면에서 1차시를 연다. 학생은 홈페이지(dscience) 계정으로 들어오고, 처음 한 번 학번을 적는다. 비밀번호 초기화와 계정 삭제는 홈페이지에서 한다.

관리자는 시트 주인의 구글 로그인으로만 판단하므로 계정 주소를 코드에 적지 않는다.

## 새 차시 추가
`games/NN/game.js`에서 `export async function mount(root, ctx)`를 만들고 `shared/games.js`에 `ready: true`로 표시한다.
`ctx.record({ s: 단계, r: 'win'|'fail'|'quit'|'skip', st: 별 0~3, sc: 점수, d: 초, l: 화면이탈, sh: 과정 }, stats, 정리배열)` (한 줄 = 단계·결과·문제 상황·관련 개념·방법 등을 ' | '로 이은 글)을 단계가 끝날 때 부르면 저장, 점수 합산, 엑셀까지 이어진다. 게임 총점은 1000점이 최고. `{ unmount() }`을 돌려준다.

## 점검
`node tools/check-server.mjs` 저장과 꼼수 규칙, `node tools/check-levels.mjs` 25단계가 풀리는지, 줄이 겹치지 않는지 확인한다(번호를 붙이면 그 단계만). 줄 끊기는 사탕만 먹으면 통과하고 점수는 별 수에 따라 10·16·26·40점이다.

## 배포
Vercel 프로젝트 science-playground 의 Production Branch 는 `claude/project-thread-8kvss5`. 이 브랜치에 push 하면 배포된다.
