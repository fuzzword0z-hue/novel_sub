# 개인용 웹소설 번역기 — 설계

혼자 쓰는 Google Gemini 번역기입니다. **소설 페이지 주소를 넣으면 본문을 가져와 바로 번역**하고, [다음 화]를 누르면 다음 페이지도 자동으로 가져와 번역합니다.

## 1. 전체 구조

```
[폰/PC 브라우저]  index.html (GitHub Pages)
   ├─ 설정·API 키 ─────────── localStorage (이 브라우저에만)
   ├─ 작품·화·용어집·읽던 위치 ─ IndexedDB  (이 브라우저에만)
   ├─ 번역 ──────────────── Google Gemini API (브라우저에서 직접 호출, 스트리밍)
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
| 화면 설정 | 배경 4종, 글꼴 7종(KoPub 바탕·KoPub 돋움·리디바탕·마루 부리·프리텐다드·폰 기본 명조/고딕), 글자 크기, 줄 간격. 글꼴은 `fonts/`에 직접 보관(라이선스는 `fonts/README.md`) |
| 백업 | JSON 파일 저장/복원(API 키·TOKEN 제외), 7일 지나면 알림 |

## 5. 설치

### ① Google Gemini API 키
1. aistudio.google.com 접속 → Google 계정 로그인 → **Get API key → Create API key** (`AIza…`로 시작).
2. 무료로도 쓸 수 있지만 분당·하루 요청 한도가 있고, 무료 등급에선 입력 내용이 Google 서비스 개선에 쓰일 수 있습니다. 많이 쓰거나 이게 싫으면 AI Studio에서 결제(Billing)를 연결하세요.
3. 결제를 연결했다면 Google Cloud 콘솔에서 **예산 알림**을 걸어 두세요(키가 새도 피해를 바로 알 수 있게).
4. 키 보호: Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → 키 편집 → **API 제한: Generative Language API만**, (선택) **웹사이트 제한: 내 Pages 주소** (`https://아이디.github.io/*`).

### ② GitHub Pages
저장소 Settings → Pages → Branch `main` / `(root)` → Save → 1~2분 뒤 주소 생성.

### ③ Cloudflare Worker (주소로 번역에 필수)
1. dash.cloudflare.com 가입 → **Workers & Pages → Create → Create Worker** → 이름 정하고 Deploy.
2. **Edit code** → 기존 코드를 지우고 이 저장소의 `worker.js` 내용을 붙여넣기 → Deploy.
3. Worker의 **Settings → Variables and Secrets → Add** → 종류 Secret, 이름 `TOKEN`, 값은 아무 긴 문자열(예: 비밀번호 생성기로 30자).
4. 주소(`https://이름.계정.workers.dev`)를 복사.

### ④ 번역기 설정
폰에서 Pages 주소 열기 → 설정 탭 → Google API 키, Worker 주소, TOKEN 입력 → (선택) **모델 목록 불러오기** → **연결 테스트**, **Worker 테스트** → 브라우저 메뉴 "홈 화면에 추가".

### 모델 고르기
- 기본값 `gemini-flash-lite-latest`: 가장 가볍고 저렴한 Flash-Lite 최신 모델로 Google이 자동 연결해 줍니다. 웹소설 번역엔 보통 충분합니다.
- `gemini-flash-latest`: 번역 품질이 조금 더 좋고 조금 더 비쌈 · `gemini-pro-latest`: 품질 최고, 느리고 비쌈.
- 서버 혼잡(503)·한도 초과 시 다른 모델로 자동 전환합니다. 내 키로 쓸 수 있는 모델 목록을 받아(하루 한 번 갱신) **Flash-Lite 최신 버전 → 이전 버전 → Flash 최신 버전** 순으로 고르므로, 새 버전(예: Gemini 4, 5)이 나와도 고칠 필요가 없습니다. 설정에서 끌 수 있습니다.
- "생각(추론) 최소화"를 켜 두면 속도·비용이 줄어듭니다. 번역 품질이 아쉬우면 꺼 보세요.
- 소설 내용(폭력·성인 묘사) 때문에 막히지 않도록 안전 필터는 가장 느슨하게(BLOCK_NONE) 설정되어 있습니다. 그래도 막히면 "Google이 응답을 막았습니다" 오류가 뜹니다.
- 무료 한도 초과(429) 시 5초·10초·20초 기다렸다 자동 재시도합니다.

## 6. 한계
- 로그인·유료 화, Cloudflare 봇 차단 사이트, 본문을 자바스크립트로 그리는 사이트는 가져오지 못할 수 있습니다 → 붙여넣기 사용.
- 본문 추정이 틀리면(메뉴·광고가 섞임) 사이트별 선택자를 `index.html`의 `CONTENT_SEL`에 추가하면 됩니다.
- 데이터는 기기별로 따로 저장됩니다. 기기를 옮길 땐 백업 파일로.

## 7. 지킬 것
- API 키·TOKEN을 코드·저장소에 적지 않기(설정 칸에만).
- 결제를 연결했다면 예산 알림 설정, API 키는 Generative Language API로만 제한.
- 브라우저 데이터를 지우면 번역 기록도 사라짐 → 주기적으로 백업.
