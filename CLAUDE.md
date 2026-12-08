# jobfestival 저장소

이 저장소에는 서로 독립된 세 가지가 들어 있다.

1. **잡페스티벌 서비스 + KMOU 취업박람회 홈페이지** — Next.js (`src/`, 루트 `package.json`). 첫 화면은 잡페스티벌 안내, KMOU 페이지는 `/kmou`. 설명은 `README.md`.
2. **하루 계획 (funnyrak)** — 개인용 단일 HTML 앱.
   - 배포되는 앱: `public/funnyrak/index.html` (Next 가 정적 파일로 그대로 서빙 → `jobfestival.co.kr/funnyrak/index.html`)
   - 그 밖의 모든 것(Apps Script · 테스트 · 문서): `funnyrak/` — 규칙은 `funnyrak/CLAUDE.md`
3. **건반 도우미 (keys)** — 개인용 단일 HTML 앱 (밴드 건반 반주 연습).
   - 배포되는 앱: `public/keys/` (→ `jobfestival.co.kr/keys/`)
   - 그 밖의 모든 것(테스트 · 문서): `keys/` — 규칙은 `keys/CLAUDE.md`, 음악 판단 근거는 `keys/docs/음악규칙.md`

하루 계획 · 건반 도우미 작업은 루트 `package.json` 이나 `src/` 를 건드리지 않는다. `main` 에 푸시하면 Vercel 이 곧바로 배포하므로, 앱 변경은 각 폴더(`funnyrak/`, `keys/`)의 테스트를 통과시킨 뒤 올린다.
