# 아르카디아 체스 연대기: 별빛 원정대

아빠와 아이가 한 화면에서 함께 두는 체스 모험 앱입니다.
대한민국 **17개 시·도 정복 지도**(실제 행정구역 경계), 결정적 순간 복기 스튜디오,
기사단 필살기 훈련소(8개 퍼즐), 2인 대결 모드를 담은 단일 HTML 앱입니다.
빌드 도구 없이 GitHub Pages에서 바로 동작합니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 본문 (HTML + CSS + JS 한 파일, 지도 SVG 경로 포함) |
| `manifest.webmanifest` | PWA 매니페스트 |
| `icon-192.png`, `icon-512.png` | 홈 화면 아이콘 (플랫 2D) |
| `Code.gs` | 구글 시트 연동용 Google Apps Script (개인정보 없음) |

## 게임 구성

- **대한민국 정복 지도**: 서울·부산·대구·인천·광주·대전·울산·세종·경기·강원·충북·충남·전북·전남·경북·경남·제주 17개 시·도.
  지역을 누르면 오른쪽(모바일은 아래)에 보스·난이도 카드가 뜨고 ‘출전’으로 대국을 시작합니다.
  이긴 지역은 에메랄드→골드 그라데이션으로 칠해지고 🚩 표시가 붙습니다.
- **8단계 난이도**: Lv.1 입문(~400) ~ Lv.8 마왕(~1600). 지역마다 기본 난이도가 있고,
  지도 상단 `👑 관리자` 를 켜면 17개 지역 어느 곳이든 Lv.1~8로 바꿔 저장할 수 있습니다.
  (관리자 모드는 새로 열 때마다 꺼진 상태로 시작합니다.)
- **전투 도구**: 보스 카드 아래 1줄 아이콘 바 — 🛡️ 수호 방패 · 📡 매의 눈 · 💡 작전 힌트 ·
  ↩️ 한 수 무르기 · 🔄 다시 시작 · ☁️ 시트 저장 · ⚙️ 설정. 기능 설명과 토글은 ⚙️ 설정창에 있습니다.
- **기물 점수 현황**: 보스 카드에 `우리 39 : 39 적` 점수 비교와 `♟1×8 ♞3×2 ♝3×2 ♜5×2 ♛9×1`
  (기물별 배점 × 남은 수) 한 줄 칩을 표시합니다.

## 지도 데이터

`index.html` 의 `KR_REGIONS` 는 통계청 SGIS(2013) 시·도 경계(단순화본)를 더 단순화해
viewBox(320×402) 좌표로 변환한 인라인 SVG 경로입니다. 외부 요청 없이 오프라인에서도 그려집니다.

- 원본: `southkorea/southkorea-maps` 저장소의 `kostat/2013/json/skorea_provinces_geo_simple.json`
  (출처: 통계청 SGIS 센서스용 행정구역 경계). 지도 경계는 공공데이터를 단순화해 사용했습니다.
- 다시 만들 때: 로컬 도구 `tools/make_korea_map.py` 로 경로를 뽑아
  `index.html` 의 `const KR_REGIONS = { ... }` 블록을 교체합니다.
  `KR_DOTS`(울릉도·독도), `KR_METRO`(작은 광역시 목록)도 함께 출력됩니다.
  (생성·점검 스크립트는 로컬 작업용이라 저장소에는 넣지 않습니다.)

## 구글 시트 연동 (선택)

대국 기록·지역 정복/난이도를 비공개 스프레드시트에 쌓고, 기보를 바탕으로 코치 노트를 주고받을 수 있습니다.
시트 ID나 웹앱 주소는 코드에 넣지 않고, 브라우저 localStorage에만 저장합니다.

1. 비공개 스프레드시트를 만들고 `확장 프로그램 → Apps Script`를 엽니다.
2. `Code.gs` 내용을 붙여넣고 저장합니다 (`games`, `progress` 탭은 첫 호출 때 자동 생성).
3. `배포 → 새 배포 → 웹 앱`, 실행 `나`, 액세스 `모든 사용자`로 배포합니다.
4. 나온 웹 앱 URL(`.../exec`)을 앱의 `⚙️ 설정 → 구글 시트 연대기`에 붙여넣거나,
   `index.html#s=<웹앱 URL>` 형태로 한 번 열어 자동 연결합니다.

`games` 탭 열: `id, date, mode, result, moves_count, shield_count, pgn, final_fen, coach_status, coach_feedback, created_at, updated_at`
`progress` 탭 열: `id, date, chapters, dojo, levels, updated_at` — `levels` 는 `{"1":3,"9":5}` 같은 JSON입니다.
예전 5열(`levels` 없음) 시트는 첫 호출 때 `levels` 열이 자동으로 끼워 넣어집니다.
**이미 배포한 웹앱이 있다면 새 `Code.gs`를 다시 붙여넣고 `배포 → 배포 관리 → 수정 → 새 버전`으로 올려야
지역별 난이도까지 시트에 동기화됩니다.** (예전 배포 그대로여도 앱은 정상 동작하고, 난이도만 이 기기에 저장됩니다.)

`coach_status`가 `requested`인 행의 `pgn`을 보고 `coach_feedback`과 `done`을 적으면 앱의 `모봉 코치 노트`에 표시됩니다.

## 배포 구조

- `main` 브랜치가 원본입니다.
- GitHub Pages는 `gh-pages` 브랜치를 바라봅니다. 사이트 파일을 고쳤다면 두 브랜치를 함께 갱신하세요.

```bash
# main에 커밋한 뒤 gh-pages로 사이트 파일만 반영
rm -rf /tmp/site && mkdir /tmp/site && cp index.html manifest.webmanifest icon-192.png icon-512.png README.md /tmp/site/ && touch /tmp/site/.nojekyll
cd /tmp/site && git init -b gh-pages && git add -A && git commit -m "사이트 갱신" && git push --force https://github.com/<owner>/<repo>.git gh-pages
```
