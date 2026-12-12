# 아르카디아 체스 연대기: 별빛 원정대

아빠와 아이가 한 화면에서 함께 두는 체스 모험 앱입니다.
원정 지도(5개 챕터), 결정적 순간 복기 스튜디오, 기사단 필살기 훈련소(8개 퍼즐),
2인 대결 모드를 담은 단일 HTML 앱입니다. 빌드 도구 없이 GitHub Pages에서 바로 동작합니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 본문 (HTML + CSS + JS 한 파일) |
| `manifest.webmanifest` | PWA 매니페스트 |
| `icon-192.png`, `icon-512.png` | 홈 화면 아이콘 (플랫 2D) |
| `Code.gs` | 구글 시트 연동용 Google Apps Script (개인정보 없음) |

## 구글 시트 연동 (선택)

대국 기록·진행도를 비공개 스프레드시트에 쌓고, 기보를 바탕으로 코치 노트를 주고받을 수 있습니다.
시트 ID나 웹앱 주소는 코드에 넣지 않고, 브라우저 localStorage에만 저장합니다.

1. 비공개 스프레드시트를 만들고 `확장 프로그램 → Apps Script`를 엽니다.
2. `Code.gs` 내용을 붙여넣고 저장합니다 (`games`, `progress` 탭은 첫 호출 때 자동 생성).
3. `배포 → 새 배포 → 웹 앱`, 실행 `나`, 액세스 `모든 사용자`로 배포합니다.
4. 나온 웹 앱 URL(`.../exec`)을 앱 화면의 `시트 연결`에 붙여넣거나,
   `index.html#s=<웹앱 URL>` 형태로 한 번 열어 자동 연결합니다.

`games` 탭 열: `id, date, mode, result, moves_count, shield_count, pgn, final_fen, coach_status, coach_feedback, created_at, updated_at`
`progress` 탭 열: `id, date, chapters, dojo, updated_at`

`coach_status`가 `requested`인 행의 `pgn`을 보고 `coach_feedback`과 `done`을 적으면 앱의 `모봉 코치 노트`에 표시됩니다.

## 배포 구조

- `main` 브랜치가 원본입니다.
- GitHub Pages는 `gh-pages` 브랜치를 바라봅니다. 사이트 파일을 고쳤다면 두 브랜치를 함께 갱신하세요.

```bash
# main에 커밋한 뒤 gh-pages로 사이트 파일만 반영
rm -rf /tmp/site && mkdir /tmp/site && cp index.html manifest.webmanifest icon-192.png icon-512.png README.md /tmp/site/ && touch /tmp/site/.nojekyll
cd /tmp/site && git init -b gh-pages && git add -A && git commit -m "사이트 갱신" && git push --force https://github.com/<owner>/<repo>.git gh-pages
```
