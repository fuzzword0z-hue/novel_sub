# 개인용 웹소설 번역기 — 설계

혼자 쓰는 딥시크 번역기입니다. **소설 페이지 주소를 넣으면 본문을 가져와 바로 번역**하고, [다음 화]를 누르면 다음 페이지도 자동으로 가져와 번역합니다.

## 1. 전체 구조

```
[폰/PC 브라우저]  index.html (GitHub Pages)
   ├─ 설정·API 키 ─────────── localStorage (이 브라우저에만)
   ├─ 작품·화·용어집·읽던 위치 ─ IndexedDB  (이 브라우저에만)
   ├─ 번역 ──────────────── api.deepseek.com (직접 호출, 스트리밍)
   └─ 본문 가져오기 ───────── 내 Cloudflare Worker(worker.js) → 소설 사이트
```

왜 Worker가 필요한가: 브라우저는 보안 규칙(CORS) 때문에 다른 사이트의 본문을 직접 읽을 수 없습니다. GitHub Pages는 화면 파일만 보여주는 곳이라 대신 가져와 줄 수도 없습니다. 그래서 무료 Cloudflare Worker가 페이지를 대신 받아 넘겨줍니다(하루 10만 요청 무료).

## 2. 주소로 번역하는 흐름

1. 주소 입력(또는 북마클릿, `index.html?url=주소`) → Worker가 HTML을 가져옴(GBK 등 인코딩 자동 변환)
2. 본문 추출: 주요 사이트 선택자(syosetu, kakuyomu, 起点, 晋江, 69书吧, 笔趣阁류 `#content` 등) → 없으면 글 밀도로 추정
3. 제목·작품명·**다음 화/이전 화 링크** 찾기(下一章, 次へ, Next Chapter, 다음 화 …). 한 화가 `…_2.html`로 나뉜 사이트는 下一页를 따라가 이어 붙임
4. 작품 자동 분류: 같은 책 주소(경로)·이전 화 링크로 기존 작품을 찾고, 없으면 새 작품을 만듦
5. 언어 자동 감지(일본어/중국어/영어) → 용어집 적용해 번역, 화면에 실시간 출력 → 저장
6. 이미 번역한 주소는 다시 돈을 쓰지 않고 바로 열림. [다시 번역]으로 강제 재번역 가능
7. 선택: "다음 화 미리 번역"을 켜면 읽는 동안 다음 화를 백그라운드로 번역

## 3. 검색엔진에 안 나오게 하기

| 조치 | 상태 |
|---|---|
| `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">` (+googlebot, bingbot) | 적용됨 |
| `<meta name="referrer" content="no-referrer">` | 적용됨 |
| Worker 응답에 `X-Robots-Tag: noindex`, 비밀값(TOKEN) 없으면 403 | 적용됨 |
| 페이지 주소를 SNS·README·저장소 Website 칸에 적지 않기 | 직접 지킬 것 |

`robots.txt`는 `아이디.github.io/novel_sub` 같은 프로젝트 주소에선 효과가 없어 메타 태그로 대신합니다.

## 4. 기능

| 기능 | 동작 |
|---|---|
| 주소로 번역 | 위 2번 흐름. 클립보드 붙여넣기 버튼, 북마클릿, `?url=` 지원 |
| 붙여넣기 번역 | 주소가 안 되는 사이트용. 원문 직접 붙여넣기 |
| 용어집 자동 등록 | 번역 뒤 `<<<TERMS>>>` + JSON으로 새 고유명사를 받아 자동 등록. 다음 번역엔 그 화에 나오는 용어만 넣어 토큰 절약 |
| 용어 수정 일괄 반영 | `린 → 하준`으로 고치면 이전 화 전부 + 조사 보정(`린이→하준이`, `하준이→유나가`, `으로/로`). 앞 글자가 한글이면(`아린`) 그대로 |
| 읽기 | 이전/다음 화(번역 안 된 다음 화는 자동 번역), 위치 자동 저장, 원문 같이 보기 |
| 화면 설정 | 배경 4종, 명조/고딕, 글자 크기, 줄 간격 |
| 백업 | JSON 파일 저장/복원(API 키·TOKEN 제외), 7일 지나면 알림 |

## 5. 설치

### ① 딥시크
platform.deepseek.com → 소액 충전 → API Keys에서 키 발급.

### ② GitHub Pages
저장소 Settings → Pages → Branch `main` / `(root)` → Save → 1~2분 뒤 주소 생성.

### ③ Cloudflare Worker (주소로 번역에 필수)
1. dash.cloudflare.com 가입 → **Workers & Pages → Create → Create Worker** → 이름 정하고 Deploy.
2. **Edit code** → 기존 코드를 지우고 이 저장소의 `worker.js` 내용을 붙여넣기 → Deploy.
3. Worker의 **Settings → Variables and Secrets → Add** → 종류 Secret, 이름 `TOKEN`, 값은 아무 긴 문자열(예: 비밀번호 생성기로 30자).
4. 주소(`https://이름.계정.workers.dev`)를 복사.

### ④ 번역기 설정
폰에서 Pages 주소 열기 → 설정 탭 → 딥시크 키, Worker 주소, TOKEN 입력 → **연결 테스트**, **Worker 테스트** → 브라우저 메뉴 "홈 화면에 추가".

### 딥시크 연결 테스트가 "Failed to fetch"면
브라우저에서 딥시크 직접 호출이 막힌 경우입니다. Worker 변수에 `DEEPSEEK` = `1`(Text)을 추가하고, 설정의 **API 주소**를 `https://내워커.workers.dev/deepseek`으로 바꾸세요.

## 6. 한계
- 로그인·유료 화, Cloudflare 봇 차단 사이트, 본문을 자바스크립트로 그리는 사이트는 가져오지 못할 수 있습니다 → 붙여넣기 사용.
- 본문 추정이 틀리면(메뉴·광고가 섞임) 사이트별 선택자를 `index.html`의 `CONTENT_SEL`에 추가하면 됩니다.
- 데이터는 기기별로 따로 저장됩니다. 기기를 옮길 땐 백업 파일로.

## 7. 지킬 것
- API 키·TOKEN을 코드·저장소에 적지 않기(설정 칸에만).
- 딥시크는 소액만 충전.
- 브라우저 데이터를 지우면 번역 기록도 사라짐 → 주기적으로 백업.
