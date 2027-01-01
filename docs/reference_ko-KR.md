<p align="right"><a href="reference.md">English</a> · <b>한국어</b></p>

# 참고 자료

[README](../README_ko-KR.md) 뒤에 있는 관리용 목록입니다. 파일이 어디에 있는지, 패밀리 플러그인이 스킬 말고 무엇을
담고 있는지, 무언가를 바꿀 때 따르는 규칙이 무엇인지 정리했습니다. 처음 쓰는 분에게는 필요 없는 내용입니다.

## 저장소 구성

아래 경로는 모두 저장소 루트 기준입니다.

```text
README.md, README_ko-KR.md          첫 화면의 영어판과 한국어판
docs/skills.md                      패밀리별 설명, 품질 관문, 요청 예시(docs 문서마다 _ko-KR 짝이 있음)
docs/install.md                     하네스별 설치, 업데이트, 제거와 설치 표
docs/drawings.md                    도면 아홉 장과 3D 모델
docs/how-it-works.md                패밀리 플러그인과 에디션의 출처
docs/edited-files.md                옮긴 뒤 고친 파일 목록
docs/reference.md                   이 문서
docs/assets/                        커버, 다이어그램, 도면, 패밀리별 그림, 예시 그림
scripts/figures/                    커버와 스킬 지도, 패밀리별 그림을 그리는 스크립트
.claude-plugin/marketplace.json     패밀리 플러그인마다 항목 하나
plugins/<family>/.claude-plugin/plugin.json
plugins/<family>/skills/<id>/       그대로 복사한 스킬 폴더
plugins/<family>/lib/               스킬이 ../../lib로 읽는 공용 런타임 파일, 그대로 복사
plugins/<family>/vendor/            (figures) 어댑터가 ../../vendor로 읽는 원본 소스. doctor는 lib/에 있음
plugins/<family>/LICENSE            파일이 원래 따르던 라이선스
plugins/wjgoarxiv-skills-code/      스킬 없음. plugin.json의 dependencies에 모든 패밀리를 적어, 한 번 설치로 전부 받음
scripts/app-zips.mjs                업로드 검사를 거쳐 Claude 앱용 zip을 dist/app/에 씀(패밀리별 zip과 전부를 묶은 wjgoarxiv-skills-app-<version>.zip). --tree는 묶음만 플러그인 폴더로 씀
app/wjgoarxiv-skills-app/           그 묶음 폴더. --tree로 만들고 손으로 고치지 않음. 마켓플레이스 항목 wjgoarxiv-skills-app이 Claude 앱에 이것을 설치함
receipts/<family>.sha256            복사한 파일마다 sha256, 원본 경로, 대상 경로(sheets는 없음)
variants/<product>/<id>/            다른 제품이 만든 그 스킬의 에디션, 혼자 돌아가도록 손본 것
variants/<product>/CHANGES.md       원본 복사 뒤에 그 에디션에서 바뀐 것과 이유
receipts/variants-<product>.sha256  sha256, 그 제품 커밋에서의 원본 경로, 원본 복사본의 대상 경로
receipts/variants-<product>-<id>.sha256  나중에 이 저장소의 플러그인에서 복사한 에디션(lit-xlsx)의 같은 기록
test/                               매니페스트, 영수증, 설치 표를 확인하는 node --test 검사
```

## 패밀리마다 담긴 것

LitClaude판 스킬은 자기 폴더 밖의 파일을 읽는 경우가 많아서, 패밀리 플러그인은 그 파일도 바꾸지 않고 같은 상대 위치에
담고 있습니다. 여기 나오는 폴더 중 `SKILL.md`가 없는 것은 스킬이 아니라 보조 폴더입니다.

### `decks`와 `documents`

`decks`에는 LitClaude 오피스 런타임 파일 16개가 `lib/`에 들어 있습니다. 처음 쓸 때 도는 설치
프로그램(`office-runtime.mjs`와 잠금 파일), Python 부트스트랩, 데이터, 무결성, 렌더, 마크 도우미와 이들이 불러오는
모듈입니다. `documents`에도 lit-docx용으로 같은 16개 파일이 들어 있습니다. LitClaude는 이제 오피스 런타임을 직접
배포하지 않습니다. lit-pptx는 `decks` 0.2.0부터 여기서 바뀝니다. `scripts/poster_checks.py`와
`scripts/lib/poster-scrim.js`는 여기서 새로 썼고 영수증 줄이 없습니다. `skills/deck-director/`는 Claude Code 전용으로 여기서
새로 써서 영수증 줄과 `variants/` 폴더가 없고, Claude 앱 묶음에서도 빠집니다.

| 항목 | 내용 |
| --- | --- |
| 설치 위치 | 처음 쓸 때 `${XDG_CACHE_HOME:-~/.cache}/litclaude/office-runtime`에 설치(버전 고정) |
| 공유 캐시 | 예전 LitClaude 릴리스가 쓰던 캐시와 같은 자리라서, `decks`와 `documents`, 예전 LitClaude가 같이 있어도 한 번만 설치 |
| 단 하나의 차이 | `office-runtime.mjs`: `documents` 쪽은 lit-docx가 쓰는 Python 부분이 설치되면 상태가 `ready`로 표시 |

### `figures`

`figures`는 세 스킬이 자기 폴더 밖에서 읽는 파일을 담고 있습니다.
- **`lib/`:** 마크 도우미와 그것이 불러오는 모듈, 그리고 다이어그램 렌더러용 `npm-invocation.mjs`.
- **`skills/lit-humanizer/`:** 다이어그램 검증기와 doctor가 화면에 보이는 글자를 검사할 때 쓰는 `rules.json`과 스크립트
  네 개만 있습니다. `SKILL.md`가 없으니 여기서는 스킬이 아니고, lit-humanizer 전체는 LitFamily 제품에 남아 있습니다.
- **`vendor/scientific-visualization/`:** `lit-scientific-visualization`이 플롯을 그리기 전에 읽는 원본 소스 16개 파일과
  출처, MIT 라이선스.
- **`lib/litclaude-scientific-visualization-doctor.js`와 `lib/bundled-skills-integrity.mjs`:** 읽기만 하는 doctor. 무결성
  검사가 `vendor/handoff/`(파일 4개, 출처와 라이선스 포함)까지 보기 때문에 그 사본도 여기 있지만, 다른 곳에서는 쓰지
  않습니다.

lit-schematic은 Pretendard를 먼저 `lit-diagram-drawer/assets/fonts/`에서 찾고, 이 폴더는 `figures`에 들어 있습니다. 두
번째로 찾는 `lit-pptx/fonts/`는 복사하지 않았습니다.

### `design`

`design`은 frontend-ui-ux와 visual-qa가 자기 폴더 밖에서 읽는 파일을 담고 있습니다.
- **`lib/`:** 프로브, 증거 검사기, 리뷰 규칙이 불러오는 `strict-json.mjs`, `rename-aliases.mjs`, `secret-shapes.mjs`.
- **`skills/browser-drive/scripts/capability-probe.mjs`:** 인터페이스 프로브가 브라우저 드라이버를 찾고 확인할 때 씁니다.
  옆에 `SKILL.md`는 없고, browser-drive 자체는 LitFamily 제품에 남아 있습니다.
- **`skills/lit-diagram-drawer/assets/fonts/`와 `skills/lit-typographic-motion/fonts/jetbrains-mono/`:** OFL 라이선스가
  딸린 Pretendard와 JetBrains Mono 글꼴. 디자인 키트의 `kit/fonts.json`이 경로로 복사하고 sha256으로 확인합니다. 이
  폴더들에도 `SKILL.md`는 없습니다.

`frontend-ui-ux`의 일부는 여기서 새로 썼고 receipt 행이 없습니다.
- **`data/web-libraries.json`:** 웹 라이브러리 425개의 버전, 해시, 크기, 라이선스 조건, 쓰임새. 이 저장소의
  `scripts/web-libraries.mjs`가 만들고 검사합니다.
- **`scripts/find-library.mjs`와 `scripts/add-library.mjs`:** 검색, 그리고 버전을 고정한 패키지를 받아 해시를 확인한 뒤
  필요한 파일만 복사하는 단계. 패키지의 코드는 실행하지 않습니다.
- **`recipes/`:** 라이브러리 하나씩을 쓴 작은 페이지 40개와 설명. `node scripts/check-recipes.mjs`가 모두 그려 봅니다.
- **`scripts/interface-probe-baseline.mjs`:** 고치기 전에 무엇이 있었고 무엇이 사라졌는지 봅니다.

LitClaude는 웹 화면 수정을 이 프로브로 확인하기 때문에, frontend-ui-ux 스텁 안에 인터페이스 프로브 스크립트 사본을 남겨
두었습니다.

`design`의 두 스킬은 여기서 새로 썼고 receipt 행이 따로 붙지 않습니다.
- **`skills/ui-direction/`:** `scripts/world.mjs`가 seed에서 `litfamily.frontend-style/v1` 스키마의 스타일 파일을 만들고,
  `scripts/check-contract.mjs`가 방향 계약서가 다 채워졌는지 확인합니다. `scripts/check-imagery.mjs`는 표시 폭의 두 배보다
  작은 이미지를 거절합니다. `finish/`에는 world가 선언해야 켜지는 효과 레이어(grain, depth, glass, 포인터 조명)가 있고,
  `scripts/check-effects.mjs`가 페이지를 그 선언과 대조합니다. `finish/hero.js`는 필드 세 가지와 포스터 폴백을 가진 WebGL2 hero이고, 동작 줄이기 설정에서는 정지 프레임 하나만 그립니다. `shader`를 선언한 `experience` world에서만 돌아갑니다(`references/shader-hero.md`). 옮겨온 스킬에서 가져다 쓰는 코드는 하나도
  들어 있지 않습니다. `test/design-direction.test.mjs`가 이 스킬이 만든 world를 `design-lock.mjs`가 받아들이는지 확인합니다.
- **`skills/design-critique/`:** `scripts/score.mjs`가 비평 라운드의 결과를 판정하고,
  `scripts/sample-contrast.mjs`가 스크린샷의 픽셀로 글자 대비를 잽니다. 프로젝트의 계약서, world, 라운드
  파일은 플러그인이 아니라 그 프로젝트의 `.design/` 폴더에 둡니다.

### `video-covers`

`video-covers`는 lit-typographic-motion과 readme-studio가 자기 폴더 밖에서 읽는 파일을 담고 있습니다.
- **`lib/`:** 커버 마크와 엔드 카드를 그리는 마크 도우미(`mark.mjs`, `mark-logo.png`, `output_mark.py`), 그리고
  `project-state-root.mjs`와 그것이 불러오는 `rules/` 모듈 세 개, LitClaude의 Stop 훅이 돌리던 완료 검사 게이트
  `motion-render-gate.mjs`.
- **`hooks/`:** 플러그인을 위해 새로 쓴 파일이라 영수증 줄이 없습니다. `hooks.json`과 `motion-hook.mjs`가 프롬프트,
  도구, 종료 이벤트에서 그 게이트를 돌립니다.
- **`skills/lit-pptx/fonts/pretendard/`:** OFL 라이선스가 딸린 Pretendard Regular와 Bold. 영상 엔진의 `fonts/manifest.json`이
  경로로 읽고 sha256으로 확인합니다. 여기에는 `SKILL.md`가 없고, lit-pptx 자체는 `decks`에 있습니다.

- **`skills/lit-strobe-reel/`:** Claude Code만을 위해 여기서 새로 쓴 스킬이라 영수증 줄과 `variants/` 폴더가 없습니다. 엔진, 룩 다섯
  개, 팩 여덟 개, 예시 설정 파일이 스킬 폴더 안에 있습니다. 시스템 글꼴 밖의 글꼴은 `skills/lit-typographic-motion/fonts/`에서 읽습니다.
- **`skills/agentvfx/`:** agentvfx-plugin 커밋 `9377e19`에서 바이트 그대로 복사했고, 영수증 줄과 Apache-2.0 `LICENSE`, `NOTICE`가
  함께 있습니다. Claude Code 전용입니다. 엔진은 들어 있지 않고, 스킬이 npm 패키지 `agentvfx`를 불러 씁니다.
  그 옆의 `web-bindings/`는 여기서 새로 썼고 영수증 줄이 없습니다. 내보낸 효과에 포인터 위치, 섹션의 스크롤 진행도, 보이는
  섹션을 넘겨줍니다.
- **`skills/readme-studio/compositions/`:** 여기서 새로 썼고 영수증 줄이 없습니다. world 파일에서 팔레트를 읽고, 함께 실린
  Archivo와 Pretendard로 글자를 윤곽선으로 바꾸는 커버 컴포지션 다섯 가지(poster, object, spec, procedural, animated)입니다.
- **`skills/video/`:** Claude Code만을 위해 여기서 새로 쓴 스킬이라 영수증 줄과 `variants/` 폴더가 없습니다. `SKILL.md` 하나로
  영상 요청을 옆의 스킬 가운데 하나로 보냅니다.
- **`skills/video-review/`:** Claude Code만을 위해 여기서 새로 쓴 스킬이라 영수증 줄과 `variants/` 폴더가 없고, 앱 번들에서도
  빠집니다. `scripts/review.mjs`가 이미 있는 영상에 `check`, `sheets`, `listen`, `pair`, `study`를 돌려 새 점검 폴더에 쓰고,
  입력 파일은 바꾸지 않습니다. `lib/`에 영상 엔진의 PNG 기록기와 섬광 검출기 사본이 따로 있어 혼자서도 불러집니다.
  `NOTICE`에 다시 쓴 방법의 출처가 있고, 옮긴 뒤 더한 영상 검사의 출처는 `skills/lit-typographic-motion/NOTICE-methods`에 있습니다.

옮겨 온 lit-typographic-motion 문서 가운데 LitClaude에만 있는 부품을 말하는 줄은 README의
[LitClaude 밖에서 영상 스킬 쓰기](skills_ko-KR.md#video-covers)에 정리했습니다.

### `sheets`

`sheets`는 옮겨 온 것이 아니라 여기서 새로 썼기 때문에 `receipts/sheets.sha256`이 없습니다. 여섯 하네스용 에디션
`variants/<product>/lit-xlsx/`는 이 플러그인을 복사하면서 `lib/`를 스킬 폴더 안으로 옮긴 것이고, 에디션마다
`receipts/variants-<product>-lit-xlsx.sha256` 영수증이 따로 있습니다. 플러그인에 필요한 것은 모두 플러그인 안에 있습니다.
- **`lib/sheets-runtime.mjs`, `lib/sheets-runtime-lock/requirements.lock`, `lib/sheets_bootstrap.py`:** openpyxl,
  XlsxWriter, defusedxml, lxml, Pillow를 처음 쓸 때 설치하는 자체 설치기입니다. 캐시는
  `${XDG_CACHE_HOME:-~/.cache}/litfamily/sheets-runtime`(또는 `$LIT_XLSX_RUNTIME`)이고, 잠금 파일, 플랫폼, Python 마이너
  버전으로 키를 만듭니다. `decks`·`documents`의 오피스 런타임과 가상환경을 같이 쓰지 않으므로, 한쪽 잠금 파일을 바꿔도
  다른 쪽은 다시 만들어지지 않습니다.
- **`skills/lit-xlsx/scripts/`:** 빌드 키트, 하나뿐인 템플릿 생성기, 재계산·감사·렌더 스크립트입니다. 재계산과 렌더는
  임시 폴더 아래 새 폴더를 `-env:UserInstallation`으로 넘겨 LibreOffice를 띄우고 끝나면 지웁니다. 사용자가 쓰는
  LibreOffice 프로필은 열지 않습니다.
- **`skills/lit-xlsx/NOTICE`:** lit-xlsx가 기법을 참고해 자기 말로 새로 쓴 Apache-2.0 스킬들을 밝힙니다.

`test/sheets.test.mjs`는 목록을 확인하고, 모든 템플릿을 만들고, `#REF!`를 심어 둔 파일을 재계산하고, 보이는 시트마다 PNG
한 장을 렌더하고, 공유 LibreOffice 프로필을 전후로 비교합니다. 런타임, LibreOffice, Poppler가 없으면 Python 테스트는
건너뜁니다. 런타임은 `node plugins/sheets/lib/sheets-runtime.mjs ensure`로 설치합니다.

### `3dscenes`

`3dscenes`는 옮겨 온 것이 아니라 여기서 새로 썼으므로 `receipts/3dscenes.sha256`이 없습니다. 스킬 일곱 개(`3d-director`,
`3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`, `3d-plant`)가 공용 런타임 하나를 씁니다.
- **`lib/scene-run.mjs`와 `lib/boot.py`:** Blender 작업을 돌리는 유일한 실행기입니다. Blender를
  (`THREEDSCENES_BLENDER`, macOS 앱 경로, `PATH` 순서로) 찾고, 작업마다 새 실행 폴더에서 화면 없이 시간 제한을 걸어
  돌리며, 0(정상), 2(Blender 없음 또는 잘못된 사용), 3(작업 오류), 4(시간 초과), 5(검사 탈락)로 끝납니다.
- **`lib/receipt.mjs`:** `receipt.json`(스키마 `3dscenes.receipt.v1`)에 실행 결과, 검사마다의 결과, 레퍼런스 일치,
  사용자 승인을 따로 적고, 엔진 사이로 넘기는 파일은 모두 `manifest.json`에 해시를 남깁니다.
- **`lib/checks/`:** 프레임, 노출, 타일링, 레이어, 심도, 크기, 배치, 접촉, 카메라, 조명, 비평, 수정 장부 검사를
  Node로 씁니다. 프레임은 ffmpeg로, 씬은 JSON 보고서로 읽으므로 Blender 없이 돌아갑니다.
- **`lib/web/`:** three.js 페이지용 헤드리스 브라우저 캡처와 성능 측정 도구입니다.
- **`lib/cad/cad.mjs`:** `3d-plant`가 쓰는 정밀 형상 커널입니다. `ensureCad()`가 `uv`로 Python 3.12와 버전을 고정한
  build123d(OpenCascade 기반)를 `${XDG_CACHE_HOME:-~/.cache}/3dscenes/cad`에 잠금과 임시 폴더 교체 방식으로 받아 오고,
  `runCad()`가 같은 종료 코드로 Python 작업을 돌립니다. 커널은 저장소에 들어 있지 않습니다.
- **`skills/3d-plant/`:** `scripts/`가 도면을 `plant.json`으로 읽고(lit-schematic SVG는 `from-svg.mjs`, 사진처럼 눈으로 읽은
  도면은 `overlay.mjs`로 확인), 표준에서 치수를 정하고(`size.mjs`, `data/standards.mjs`), 배치와 배관을 짜고
  (`layout.mjs`, `route.mjs`), 모델을 도면과 대조하고(`check-plant.mjs`), 납품 파일(`export.mjs`: STEP AP242, STL, glTF,
  엔지니어용 README)을 쓰고, 렌더하고(`render.mjs`), P&ID에 쓸 부품 외형선을 투영합니다(`outlines.mjs`). `parts/`에는 정밀한 공정·실험 장치 부품이, `examples/`에는 예제 도면
  열 장이 있습니다. 네이티브 `.prt`는 쓰지 않습니다.
- **`ATTRIBUTION.md`:** 방법을 다시 써 온 허용 라이선스 프로젝트들을 밝힙니다.

캐시는 `${XDG_CACHE_HOME:-~/.cache}/3dscenes/`에 둡니다. `test/3dscenes-*.test.mjs`가 목록과 모든 스크립트를
확인하며, Blender·GPU·브라우저·CAD 커널이 필요한 테스트는 없으면 이유를 출력하고 건너뜁니다(`THREEDSCENES_REAL=1`이면 커널을
설치해 돌립니다). 앱 번들에는 이 스킬 일곱 개가 빠집니다.

## 이 저장소의 규칙

이 규칙들은 모든 복사본을 원본과 대조해 증명할 수 있게 하고, 사용자가 늘 최신 복사본을 받게 합니다.

- **스킬은 바이트 그대로.** 옮겨 오는 스킬은 바이트 단위로 그대로 복사합니다. 영수증과 일치해야 하며, `npm test`가 이를
  확인합니다. 예외는 제품이 나중에 없앤 제품 명령을 실행하라는 줄 하나뿐입니다. 그런 파일은
  [옮긴 뒤 고친 파일](edited-files_ko-KR.md#옮긴-뒤-고친-파일)에 올리고, 영수증 행에 `edited-from:<sha256>`을 붙입니다.
- **에디션도 처음엔 바이트 그대로.** `variants/`의 하네스 에디션은 처음에 그 제품이 마지막으로 배포한 커밋에서 바이트
  단위로 그대로 들어오고, 파일마다 영수증 행을 남겨 영수증과 같은 커밋에 넣습니다. 혼자 돌아가도록 손보는 변경은 그 뒤
  별도 커밋으로 하고, 그 제품의 `CHANGES.md`에 적습니다.
- **스텁 명령은 함께 바뀝니다.** 제품 스텁의 설치 명령이 바뀌면, 같은 커밋에서 설치 표와 하네스별 참고, 그리고
  `npm test`가 둘을 대조하는 `test/stub-install-lines.json`도 바꿉니다.
- **내용이 바뀌면 버전도 올립니다.** 패밀리 플러그인의 내용을 바꿀 때마다 `plugins/<family>/.claude-plugin/plugin.json`의
  `version`을 올립니다. `claude plugin update`는 이 버전이 바뀌었을 때만 새 복사본을 설치하므로, 버전을 올리지 않은 변경은
  이미 플러그인을 가진 사람에게 끝내 닿지 않습니다. 마켓플레이스 항목에 `version`이 생기면 그것도 같이 올립니다.
- **패밀리 이전은 릴리스 한 번에.** 패밀리는 그 제품의 한 릴리스에서, 제품 스텁과 함께 옮깁니다.
- **제품 없이도 동작.** 패밀리 플러그인은 LitFamily 제품이 하나도 없어도 동작해야 합니다.

## 확인

이 페이지가 약속하는 내용은 `npm test`가 지킵니다. 무엇이든 바꾼 뒤에는 플러그인 검사와 함께 돌리세요.

<details>
<summary><code>npm test</code>가 확인하는 것과 검사 명령</summary>

| `npm test`가 확인하는 것 | 대조하는 곳 |
| --- | --- |
| 패밀리 플러그인이 담은 스킬마다 설치 표 행이 하나씩 있는지 | 마켓플레이스 |
| 하네스별 명령이 글자 하나까지 같은지 | 스텁의 명령을 담아 둔 `test/stub-install-lines.json` |
| 그 명령이 스킬마다 가리키는 폴더가 실제로 있는지 | 이 저장소 |
| 영수증이 맞는지(`edited-from:` 행 포함) | 복사한 파일의 바이트 |
| lit-xlsx 템플릿, 심어 둔 `#REF!`의 재계산, 시트마다 PNG 한 장, 일회용 LibreOffice 프로필 | sheets 플러그인(런타임, LibreOffice, Poppler가 없으면 건너뜀) |

저장소 루트에서 실행하세요:

```bash
npm test
claude plugin validate .
claude plugin validate plugins/decks
claude plugin validate plugins/documents
claude plugin validate plugins/figures
claude plugin validate plugins/design
claude plugin validate plugins/video-covers
claude plugin validate plugins/sheets
claude plugin validate plugins/3dscenes
claude plugin validate plugins/wjgoarxiv-skills-code
```

</details>
