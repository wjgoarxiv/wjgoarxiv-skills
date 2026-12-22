<p align="right"><a href="README.md">English</a> · <b>한국어</b></p>

<p align="center">
  <a href="docs/assets/cover/cover-dark.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/cover/poster-dark.webp">
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover/poster-light.webp">
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cover/cover-dark.webp">
      <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover/cover-light.webp">
      <img src="docs/assets/cover/cover-dark.webp" width="960" alt="스킬 열다섯 개가 여섯 패밀리(덱, 문서, 도표, 디자인, 영상 커버, 엑셀)로 놓인 선반에서 한 번에 하나씩 선을 따라 일곱 코딩 에이전트(Claude Code, Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity, Hermes Agent) 중 하나로 설치되는 모습. 점선으로 그린 다섯 스킬은 Claude Code 전용이다.">
    </picture>
  </a>
</p>

<p align="center">
  <b>일곱 코딩 에이전트에서 쓰는 LitFamily 확장.</b><br>
  발표자료, 문서, 그림, 화면, 영상, README까지. 패밀리 단위로도, 폴더 하나 단위로도 설치할 수 있습니다.<br>
  <sub>소리 없는 커버 영상: <a href="docs/assets/cover/cover-dark.mp4">어두운 테마 MP4</a> · <a href="docs/assets/cover/cover-light.mp4">밝은 테마 MP4</a></sub>
</p>

# LitFamily Extensions

저장소 이름은 `wjgoarxiv-skills`입니다. Claude Code와 Claude 앱, 그리고 다른 하네스 여섯 곳에서 쓰며, Claude 마켓플레이스
이름도 같아서 아래 설치 명령에 이 이름이 들어갑니다.

이 저장소에는 LitFamily용 콘텐츠 스킬 열 개가 들어 있습니다. LitFamily는 계획, 루프, 목표, 리뷰로 이어지는 같은 작업
방식을 일곱 코딩 에이전트에 붙여 주는, 제가 만든 애드온 묶음입니다. 발표자료, 문서, 엑셀 통합 문서, 그림, 화면, 영상, README를 만들고, 필요한 것만
골라 설치하며, LitFamily 제품 없이도 하나씩 따로 쓸 수 있습니다. Claude에는 다른 에이전트에 없는 스킬이
여섯 개 더 있습니다. 화면용 `ui-direction`과 `design-critique`(Claude Code와 Claude 앱), 영상용 `video`, `lit-strobe-reel`,
`agentvfx`, `video-review`(Claude Code 전용)입니다.

> [!TIP]
> **한눈에 보기**
> - **이렇게 부탁합니다:** 발표자료, 워드 보고서, 그래프, P&ID, 웹 페이지, 짧은 영상, 엑셀 통합 문서.
> - **스킬이 실제 파일을 만듭니다.** `.pptx`, `.docx`, PNG/SVG/PDF, HTML, WebP/MP4, `.xlsx`를 만들고, 넘기기 전에 직접
>   검사합니다. [사용 예](#사용-예)에서 결과를 볼 수 있습니다.
> - **Claude Code:** [빠른 시작](#빠른-시작)에서 패밀리 하나를 설치합니다. **Claude 앱:** [Claude 앱](#claude-앱)에서
>   플러그인 하나를 설치합니다. **다른 에이전트:** 쓰고 있는 LitFamily 제품이 명령 한 줄로 설치합니다.
>   [이미 LitFamily 제품을 쓰고 있다면](#이미-litfamily-제품을-쓰고-있다면)을 보세요. 제품이 없으면 한 번 클론하고 폴더
>   하나만 복사합니다. [하네스별로 스킬 하나 설치하기](#하네스별로-스킬-하나-설치하기)를 보세요.

## 어디서 시작할까

| 하려는 일 | 할 일 | 바로 가기 |
| --- | --- | --- |
| 스킬마다 무엇을 만드는지 보기 | 스킬 표와 패밀리 그림 보기 | [만들 수 있는 것](#만들-수-있는-것) |
| 실제 결과부터 보기 | P&ID, 설비 컷어웨이, 그래프와 각각을 만든 요청 | [사용 예](#사용-예) |
| 쓰고 있는 LitFamily 제품으로 설치 | 제품의 `extensions install` 명령 실행 | [이미 LitFamily 제품을 쓰고 있다면](#이미-litfamily-제품을-쓰고-있다면) |
| Claude Code에 설치 | 마켓플레이스 추가, 패밀리 하나 설치 | [빠른 시작](#빠른-시작) |
| Claude 앱(claude.ai, 데스크톱)에 설치 | 사용자 지정에서 마켓플레이스 추가, 플러그인 하나 설치 | [Claude 앱](#claude-앱) |
| 제품 없이 다른 하네스에 설치 | 한 번 클론, 폴더 하나 복사 | [하네스별로 스킬 하나 설치하기](#하네스별로-스킬-하나-설치하기) |
| 복사본 업데이트·제거 | 제품의 `update`나 `remove` 실행, 또는 같은 줄을 다시 돌리기 | [업데이트와 제거](#업데이트와-제거) |
| 에디션의 출처 알기 | 원본 커밋과 바뀐 점 보기 | [동작 방식](#동작-방식) |
| 이 저장소 관리 | 구성, 고친 파일, 규칙, 검사 | [참고 자료](#참고-자료) |

## 이미 LitFamily 제품을 쓰고 있다면

LitFamily 제품에는 모두 `extensions` 명령이 있어서, 이 스킬들을 그 제품의 에이전트에 설치해 줍니다. 제품이 이 저장소를
따로 받아 두고, 같은 이름의 스킬이 있는지 먼저 살피고, 옛 복사본은 덮어쓰지 않고 옆으로 옮긴 뒤 설치 기록을 남깁니다.
그래서 직접 클론하거나 복사할 것이 없습니다. 명령 한 줄을 실행해 할 일을 읽어 보고 `y`라고 답하면 됩니다. Enter는
"아니요"이며 아무것도 바뀌지 않습니다.

명령이 아예 필요 없을 때도 많습니다. 터미널에서 제품을 설치하거나 업데이트하면 끝에 스킬 전부를 설치할지 y/N으로 한 번
묻고, 거절하면 기억해 둡니다. 에이전트에게 파일을 부탁했는데 그 스킬이 없으면 에이전트가 한 번 묻고, 좋다고 답하면 설치까지 대신합니다.

| 제품 | 에이전트 | 명령 | 설치되는 것 |
| --- | --- | --- | --- |
| LitClaude | Claude Code | `npx @litfamily/litclaude extensions` | 스킬이 든 패밀리 플러그인(`claude plugin install`로) |
| LitCodex | Codex CLI | `npx @litfamily/litcodex extensions` | `variants/litcodex/<id>/`를 Codex의 skills 폴더에 |
| LitOpenCode | OpenCode | `npx @litfamily/litopencode extensions` | `variants/litopencode/<id>/`를 포인터 폴더 자리에 |
| LitGrok | Grok Build | `npx @litfamily/litgrok extensions` | `variants/litgrok/<id>/`를 Grok 플러그인으로 |
| LitMuse | Muse Code | `npx @litfamily/litmuse extensions` | `variants/litmuse/<id>/`를 `muse skills install`로 |
| LitGravity | Antigravity CLI | `npx @litfamily/litgravity extensions` | `variants/litgravity/<id>/`를 agy 사용자 스킬에(`--project`면 이 작업 공간에) |
| LitHermes | Hermes Agent | `npx @litfamily/lithermes extensions` | `variants/lithermes/<id>/`를 Hermes 프로필의 skills에 |

`litcodex` 자리에 쓰는 제품의 이름을 넣습니다.

```bash
npx @litfamily/litcodex extensions install --all
npx @litfamily/litcodex extensions install --family figures
npx @litfamily/litcodex extensions install lit-pptx
npx @litfamily/litcodex extensions list
```

첫 세 줄 가운데 하나를 고릅니다. 위에서부터 열 개 전부, 패밀리 하나, 스킬 하나입니다. 마지막 줄은 설치된 것을 보여
줍니다. 스크립트에서는 `--yes`를 붙이면 묻지 않습니다. 할 일만 보여 주고 묻지 않은 채 끝난다면 제품이 예전 버전이니,
제품을 업데이트하거나 `--yes`를 붙이세요. 2026-12-19에 임시 홈 폴더에서 일곱 제품 모두 `y` 한 번으로 `lit-pptx`가
설치되는 것을 확인했습니다.
제품이 받아 둔 저장소 대신 내 클론에서 설치하려면 `--from <path to your wjgoarxiv-skills clone>`을 붙입니다. Claude
전용 스킬 여섯 개(`ui-direction`, `design-critique`, `video`, `lit-strobe-reel`, `agentvfx`, `video-review`)는 이 열 개에 들어 있지
않고, Claude Code에서는 각자의 패밀리 플러그인과 함께 설치됩니다. 업데이트와 제거는
[업데이트와 제거](#업데이트와-제거)에 있습니다.

## 빠른 시작

이 단계는 터미널의 Claude Code용입니다. Claude 앱(claude.ai나 데스크톱 앱)이라면 [Claude 앱](#claude-앱)을 따르세요.
Claude Code는 GitHub에서 패밀리를 바로 설치하므로 가장 짧은 길입니다. 다른 하네스라면
[하네스별 참고](#하네스별-참고)에 있는 그 하네스의 명령을 따르세요.

1. [설치 표](#하네스별로-스킬-하나-설치하기)에서 스킬과 그 패밀리를 찾습니다.
2. 확인 명령을 돌립니다. 첫 줄은 이름이 같은 내 스킬을 보여 주고, 둘째·셋째 줄은 개인 복사본이나 프로젝트 복사본을 옆으로
   옮깁니다.
3. 설치 명령을 돌립니다. 한 줄로 모든 패밀리를 설치하거나, 원하는 패밀리 줄만 남깁니다.
4. 스킬이 만드는 것을 부탁합니다. 발표자료, 문서, 그림, 화면, 영상, README, 엑셀 파일 무엇이든 됩니다.

설치하기 전에 프로젝트 폴더에서 실행하세요:

```bash
ls -d ~/.claude/skills/lit-pptx .claude/skills/lit-pptx 2>/dev/null
d="$HOME/.claude/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$d" && mv ~/.claude/skills/lit-pptx "$d"/
d=".claude/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$d" && mv .claude/skills/lit-pptx "$d"/
```

그다음 아무 폴더에서나 실행하세요. `wjgoarxiv-skills-code` 플러그인 하나로 모든 패밀리가 한 번에 설치됩니다:

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install wjgoarxiv-skills-code@wjgoarxiv-skills
```

원하는 패밀리만 설치하려면 그 패밀리 줄만 남겨서 돌리세요:

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install decks@wjgoarxiv-skills
claude plugin install documents@wjgoarxiv-skills
claude plugin install figures@wjgoarxiv-skills
claude plugin install design@wjgoarxiv-skills
claude plugin install video-covers@wjgoarxiv-skills
claude plugin install sheets@wjgoarxiv-skills
claude plugin install 3dscenes@wjgoarxiv-skills
```

스킬이 `decks:lit-pptx`(다른 스킬이라면 `<family>:<id>`)라는 이름으로 응답하면 준비가 끝난 겁니다.

## 만들 수 있는 것

스킬은 각자 한 종류의 파일을 만들고, 그중 몇몇은 만든 걸 다른 스킬에 넘깁니다. 지도의 화살표는 스킬의 `SKILL.md`가 그
연결을 직접 적어 둔 곳에만 그렸고, 점선 하나는 README와 잘 어울리는 짝이라서 이어 둔 겁니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/skill-map.ko.dark.png">
    <img src="docs/assets/diagrams/skill-map.ko.light.png" width="900" alt="여섯 패밀리로 묶은 열다섯 스킬과 각자 만드는 결과물. lit-scientific-visualization의 차트 PNG는 lit-docx와 lit-pptx로, lit-diagram-drawer의 다이어그램 PNG는 lit-pptx로 가고, lit-typographic-motion의 커버 루프는 readme-studio와 짝을 이룬다. design에서는 ui-direction이 고정한 world를 frontend-ui-ux에 넘기고, 완성된 화면은 visual-qa와 design-critique로 간다. sheets 패밀리의 lit-xlsx는 수식이 살아 있는 엑셀 파일을 만든다. Claude Code 전용으로 표시된 스킬은 다섯 개다. ui-direction, design-critique, video(맞는 영상 스킬을 골라 줌), lit-strobe-reel(소리까지 붙은 점멸 릴), agentvfx(음악에 반응하는 셰이더 클립).">
  </picture>
</p>

| 부탁할 것 | 스킬(패밀리) | 받는 것 |
| --- | --- | --- |
| 발표자료 | `lit-pptx` (`decks`) | 고칠 수 있는 `.pptx` |
| 보고서, 메모, 원고 | `lit-docx` (`documents`) | `.docx`, 깔끔한 Markdown, PDF |
| 3D 씬, 실사 렌더, three.js 페이지 | `3d-director` (`3dscenes`). 상황에 맞게 `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`, `3d-plant` 중 하나를 고름 | `.blend` 버전 사슬, 검사를 통과한 스틸이나 클립, three.js 페이지나 캡처, 그리고 영수증·비평 파일·에셋 출처 |
| P&ID, PFD, 실험 장치 도면을 3D 모델로, 또는 스키드·장치의 STEP 파일 | `3d-plant` (`3dscenes`) | 태그 이름이 붙은 STEP AP242 조립품, STL, glTF, 가정 목록, 엔지니어용 README, 렌더. 도면의 모든 배관·밸브·태그가 모델에 있는지 왕복 검사로 확인 |
| 엑셀 표, 재무모델, 엑셀 대시보드 | `lit-xlsx` (`sheets`) | 수식이 살아 있고, 재계산과 감사를 거치고, 시트마다 눈으로 확인한 `.xlsx` |
| 측정 데이터 플롯 | `lit-scientific-visualization` (`figures`) | 논문용 플롯 |
| 아이디어나 시스템 다이어그램 | `lit-diagram-drawer` (`figures`) | HTML/SVG, PNG, Office 호환 SVG |
| 실제 장비 도면 | `lit-schematic` (`figures`) | 밀리미터 단위 SVG, 600 dpi 렌더 |
| 화면을 만들기 전의 컨셉 | `ui-direction` (`design`, Claude Code와 Claude 앱) | 고를 수 있는 방향 계약서 셋, 고른 방향을 고정한 world |
| 화면 | `frontend-ui-ux` (`design`) | 완성된 화면 |
| 완성된 화면 점검 | `visual-qa` (`design`) | 스크린샷, 증거 목록, QA 보고서 |
| 완성된 화면이 좋은지에 대한 판정 | `design-critique` (`design`, Claude Code와 Claude 앱) | 근거가 달린 노트 최대 다섯 개, 이전 라운드와의 맹검 비교 |
| 영상인데 어떤 스킬인지 모를 때 | `video` (`video-covers`, Claude Code 전용) | 아래 다섯 스킬 가운데 맞는 하나를 골라 실행 |
| 짧은 영상이나 커버 루프 | `lit-typographic-motion` (`video-covers`) | 영상이나 소리 없는 커버 루프 |
| 분위기, 음악, 점멸 릴 | `lit-strobe-reel` (`video-covers`, Claude Code 전용) | 룩 다섯 가지(poster, dawn, nightglass, blueprint, acidscan) 가운데 하나로 만든, 소리까지 붙은 16:9 릴 |
| 음악에 반응하는 VFX 클립 | `agentvfx` (`video-covers`, Claude Code 전용) | 3~5초 셰이더 클립, 루프, 웹 실시간 효과 |
| README | `readme-studio` (`video-covers`) | 커버까지 붙은 사실에 맞는 README |
| 이미 있는 영상 점검 | `video-review` (`video-covers`, Claude Code 전용) | 색 태그, 프레임 간격, 한 프레임짜리 튐을 시각과 함께 짚은 결과, 프레임 시트, 음량을 맞춘 비교 청취 페이지, 한 시계에 맞춘 두 클립 |

<details>
<summary>어떤 스킬이 무엇을 어디로 넘기나</summary>

차트 PNG는 `lit-scientific-visualization`에서 `lit-docx`와 `lit-pptx`로, 다이어그램 PNG는 `lit-diagram-drawer`에서
`lit-pptx`로, 완성된 화면은 `frontend-ui-ux`에서 `visual-qa`로 갑니다. `lit-typographic-motion`의 커버 루프는
`readme-studio`와 짝을 이룹니다.

</details>

사실 이 페이지에 있는 그림들이 곧 견본입니다. 맨 위 커버가 바로 `video-covers`가 만드는 종류, 소리 없이 끊김 없이 도는
README 커버 루프입니다. 전체 그림, 스킬 지도, 설치 경로는 `lit-diagram-drawer`로, 공정 플랜트와 매니폴드는
`lit-schematic`으로 그리고 내보냈습니다.

### 사용 예

평소처럼 한국어로 적은 요청 세 개와 그 결과물입니다. 같은 요청 세 개를 2026-12-13에 Claude 앱에서도 보냈고, 같은 스킬이
받았습니다.

**1. P&ID** · `lit-schematic`

> P&ID 그려 줘: 원료 탱크 → 원심 펌프 → 쉘앤튜브 열교환기 → 반응기. 반응기 레벨 제어 루프와 열교환기 출구 온도 제어 루프
> 포함, ISA-5.1 태그 사용

<p align="center">
  <img src="docs/assets/examples/pid.png" width="900" alt="반응기 원료 공급 계통의 A3 P&ID. 원료 탱크 TK-101, 원심 펌프 P-101, 쉘앤튜브 가열기 E-101, 교반 반응기 R-101과 레벨 루프 LT-101·LIC-101·LV-101, 온도 루프 TT-201·TIC-201·TV-201, 범례, 주석, 표제란.">
</p>

ISA-5.1 태그, 제어 루프 두 개, 범례, 표제란이 들어간 A3 도면이 SVG, PDF, PNG로 나옵니다. 요청에 없던 치수와 설정값은
도면 주석에 임시값으로 적어 둡니다.

**2. FAT(공장 인수 시험) 중인 설비** · `lit-schematic`

> FAT(공장 인수 시험) 중인 스키드형 펌프·열교환기 설비를 아이소메트릭 컷어웨이로 그려 줘. 스테인리스 배관, 계기, 밸브, 시험용
> 임시 배관까지 실사처럼

<p align="center">
  <img src="docs/assets/examples/fat-skid.ko.png" width="900" alt="FAT 중인 스키드형 펌프·열교환기 아이소메트릭 컷어웨이. 모터와 단흡입 펌프, 창을 내어 튜브 다발과 배플을 보여 주는 쉘앤튜브 열교환기, 스테인리스 배관, 밸브, 계기, 유량계, 빨간 순환 호스와 임시 유틸리티 탱크로 된 시험용 임시 배관에 양옆 이름표.">
</p>

이름표가 달린 아이소메트릭 컷어웨이가 SVG, PDF, PNG로 나옵니다. 펌프, 속을 열어 튜브와 배플을 보여 주는 열교환기,
밸브와 계기, 시험용 스풀과 호스, 탱크까지 그립니다. 재질 색을 입힌 음영 일러스트라서 "실사처럼"이라고 적어도 사진 같은
렌더가 나오지는 않습니다.

**3. 논문용 그래프** · `lit-scientific-visualization`

> 이 데이터로 논문용 그래프 그려 줘. 온도(°C) 10, 20, 30, 40, 50 / 용해도(g/L) 1.2, 2.0, 2.9, 4.1, 5.6, 오차 ±0.2

<p align="center">
  <img src="docs/assets/examples/plot.png" width="560" alt="온도에 따른 용해도 그래프 두 칸. ±0.2 g/L 오차 막대가 달린 다섯 점, 가중 지수 피팅 곡선과 ±1σ 음영, 피팅 매개변수, 아래 칸의 잔차.">
</p>

오차 막대, 매개변수가 적힌 피팅 곡선, 잔차 칸이 들어간 그래프가 PNG, PDF, SVG로 나옵니다. 요청에 피팅 모델이 없으면
스킬이 고르니, 논문에 넣기 전에 확인하세요.

### 품질 관문

같은 선반을 공정 플랜트로 그려 보면 요청이 어떻게 파일이 되는지 보입니다. 왼쪽으로 들어온 요청은 그 파일을 만드는
패밀리로 가고, 관문을 통과한 초안은 산출물로 나가며, 걸린 초안은 다시 작업하러 돌아갑니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/schematic/skill-plant.ko.dark.png">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/schematic/skill-plant.ko.png">
    <img src="docs/assets/schematic/skill-plant.ko.png" width="900" alt="wjgoarxiv-skills를 공정 플랜트로 그린 PFD: 요청이 여섯 패밀리 유닛으로 나뉘고, 초안은 QA 분석계를 지나 분기 밸브에서 산출물로 가거나 재작업으로 돌아간다. 아래 스트림 표에 패밀리별 스킬과 산출물이 정리되어 있다.">
  </picture>
</p>

관문은 패밀리의 스킬이 원래 하던 검사를 그대로 가져다 만든 것입니다. 그림 아래쪽 스트림 표는 저장소 전체를 표 한 장에
담은 것으로, 어떤 플러그인에 어떤 스킬이 있고 무엇이 나오는지 한눈에 보입니다.

| 패밀리 | 관문이 보는 것 |
| --- | --- |
| `decks` | 넘침과 대비 |
| `documents` | 무결성과 문장 린트 |
| `figures` | 도면 QA 게이트와 렌더 확인 |
| `design` | 뷰포트 매트릭스 |
| `video-covers` | 섬광 검사와 이음새 |
| `sheets` | 재계산, 수식 감사, 시트마다 한 장씩 뽑은 PNG |
| `3dscenes` | 프레임 관문, 수치 감사(크기, 배치, 접촉, 노출, 카메라, 조명), 모든 항목이 통과해야 하는 비평. 플랜트 모델은 3D 모델을 도면과 대조하는 왕복 관문 |

### `decks`

`lit-pptx`는 요청이나 메모, 원본 파일을 받아서 편집 가능한 네이티브 차트와 Pretendard 글꼴을 넣은 PowerPoint
발표자료를 완성본으로 만듭니다. 차트는 `lit-scientific-visualization`에서, 다이어그램은 `lit-diagram-drawer`에서 받아 쓸 수
있습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/decks.ko.dark.png">
    <img src="docs/assets/families/decks.ko.light.png" width="640" alt="스킬 지도의 일부: lit-diagram-drawer의 다이어그램 PNG와 lit-scientific-visualization의 차트 PNG가 lit-pptx로 들어가 .pptx 발표자료가 된다.">
  </picture>
</p>

<details>
<summary>lit-pptx가 발표자료를 만드는 순서</summary>

1. 먼저 청중과 내용에 맞는 디자인 방향을 정합니다.
2. 슬라이드를 Markdown으로 쓴 다음, 편집 가능한 네이티브 차트와 Pretendard 글꼴을 넣어 컴파일합니다.
3. QA 게이트가 넘치는 글, 약한 대비, 비었거나 허전한 슬라이드를 잡아냅니다. `poster-field`나 `poster-image`로 선언한
   슬라이드(색면이나 전면 사진 위에 포스터 크기 문장 하나)는 전용 검사 네 가지를 받고, 덱 안에서 연속 두 장, 전체의
   4분의 1까지만 쓸 수 있습니다.
4. 렌더링한 페이지까지 직접 확인해야 완성으로 칩니다.

</details>

### `documents`

`lit-docx`는 보고서, 브리프, 매뉴얼, 제안서, 메모, 학술지 원고 같은 워드 문서를 완성본으로 만들어 줍니다. DOCX나 PDF를
깔끔한 Markdown으로 바꾸는 일, 기존 .docx를 그 자리에서 고치는 일, PDF로 렌더링하는 일도 합니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/documents.ko.dark.png">
    <img src="docs/assets/families/documents.ko.light.png" width="640" alt="스킬 지도의 일부: lit-scientific-visualization의 차트 PNG가 lit-docx로 들어가 .docx 문서가 된다.">
  </picture>
</p>

<details>
<summary>lit-docx가 문서를 꾸미고 검사하는 방식</summary>

- **스타일:** 내용에 맞는 톤을 고르거나, 지정한 출판사 양식(Elsevier, ACS, IEEE, Nature, 한국어 일반 양식)을 따릅니다.
- **검사:** 마지막에는 렌더링한 페이지를 놓고 무결성, 문장, 디자인을 검사합니다.

</details>

### `figures`

그림은 "읽는 사람이 지금 뭘 보게 되나"라는 질문 하나에서 시작합니다. 측정한 데이터면 플롯, 아이디어나 시스템이면
다이어그램, 실제 장비면 도면입니다.

| 스킬 | 읽는 사람이 보는 것 | 만드는 것 |
| --- | --- | --- |
| `lit-scientific-visualization` | 측정 데이터 | 원본 scientific-visualization 스킬을 바탕으로 한 논문용 플롯 |
| `lit-diagram-drawer` | 아이디어나 시스템 | HTML/SVG 개념도와 기술 다이어그램, PNG와 Office 호환 SVG로 내보내기 |
| `lit-schematic` | 실물 장비 | 밀리미터 단위 SVG, QA 게이트와 600 dpi 렌더 |

`lit-diagram-drawer`는 발표자료와 문서에 넣을 형태로 내보냅니다. `lit-schematic`은 P&ID, PFD, BFD, 장비 배치도, 실험
장치도, 아이소메트릭 컷어웨이를 다룹니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/figures.ko.dark.png">
    <img src="docs/assets/families/figures.ko.light.png" width="640" alt="스킬 지도의 일부: lit-scientific-visualization, lit-diagram-drawer, lit-schematic으로 이루어진 figures 패밀리와, 이들이 lit-docx와 lit-pptx로 넘기는 차트와 다이어그램 PNG.">
  </picture>
</p>

### `design`

`frontend-ui-ux`는 화면을 만들고 살펴봅니다. 화면이 다 만들어지면 그다음은 `visual-qa`가 넘겨받아 확인합니다. 여기서
새로 쓴 두 스킬이 그 앞뒤에 섭니다. `ui-direction`이 먼저 컨셉을 정하고, `design-critique`가 결과를 평가합니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/design.ko.dark.png">
    <img src="docs/assets/families/design.ko.light.png" width="640" alt="스킬 지도의 일부: Claude Code 전용인 ui-direction이 고정한 world를 frontend-ui-ux에 넘긴다. 완성된 화면은 시각 QA 보고서를 쓰는 visual-qa와, 역시 Claude Code 전용으로 메모 다섯 개와 판정을 돌려주는 design-critique로 간다.">
  </picture>
</p>

<details>
<summary>디자인 스킬마다 뒤에 붙은 것</summary>

- **`frontend-ui-ux`는** 하나로 고정한 하우스 스타일, 레이아웃 계열, 디자인 키트를 바탕으로 일합니다. 여기에 디자인 계약,
  디자인 지식 데이터베이스, 반응형 매트릭스 전체를 훑는 인터페이스 프로브가 같이 붙습니다.
- **`visual-qa`는** 여러 뷰포트 크기에서 상태를 하나씩 바꿔 보며 스크린샷을 찍고 증거 목록을 남깁니다. 확인을 막는 게
  있으면 정확히 무엇이 막았는지 짚어 줍니다.
- **`ui-direction`은** 한 번 읽고 지나가는 페이지를 위해 방향 계약서 셋을 씁니다. 계약서에는 주제, 이미지 소스, 타입
  크기, 피해야 할 기본 페이지가 들어갑니다. 셋이 서로 다른지 확인한 뒤, 고른 하나를 world로 바꿉니다. world는 짧은
  seed에서 모든 색 역할을 유도하고 라이트와 다크 양쪽에서 글자 대비가 4.5:1 이상이 되도록 조정한 완전한 스타일 파일입니다.
  `frontend-ui-ux`가 이 파일을 `design-lock.mjs init --from`으로 고정하고 그 안에서 만듭니다. `shader`를 선언한
  `experience` world는 함께 실린 WebGL2 hero를 쓸 수 있고, 쓸 수 없는 환경에서는 포스터 이미지가 보입니다.
- **`design-critique`는** 스크린샷과 계약서를 빌드 맥락을 모르는 읽는 사람에게 넘깁니다. 노트는 최대 다섯 개이고, 각
  노트에는 어디서 보이는지와 무엇을 바꿀지가 붙습니다. 두 번째 라운드부터는 새 결과와 이전 결과를 어느 쪽인지 모른 채
  비교하고, 새 결과가 이겼을 때만 그 라운드를 인정합니다.

</details>

### `video-covers`

`lit-typographic-motion`은 한 줄짜리 요청 하나로 짧은 영상을 끝까지 연출하고, 커버 모드로는 이 페이지 맨 위에 있는 것 같은
소리 없이 끊김 없이 도는 README 커버 루프를 만듭니다. `readme-studio`는 저장소를 직접 읽고 사실에 맞는 README를 씁니다.
`lit-strobe-reel`은 단어 세 개와 설정 파일 하나로 글자, 심볼, Blender로 찍은 사물을 이어 붙인 16:9 릴을 소리까지 붙여
만듭니다. 룩 다섯 가지 가운데 하나가 영상 전체의 색, 글꼴, 템포, 점멸, 질감, 프레임을 정합니다. `agentvfx`는 FX 스코어를 써서 agentvfx npm 엔진으로 렌더합니다. 음악에 반응하는 셰이더 클립, 페스티벌 루프, 웹
페이지용 실시간 효과를 만들고, 렌더마다 섬광 검사를 거칩니다. 두 스킬 모두 Claude Code 전용이며, 다른 하네스용 에디션은 없습니다.
`video`는 입구 역할을 합니다. 스킬 이름 없이 들어온 영상 요청을 읽고, 네 스킬 가운데 하나를 골라 불러 줍니다. 고르는 대상
둘이 Claude Code 전용이라 이 스킬도 Claude Code 전용입니다. `video-review`는 이 스킬로 만들었든 다른 곳에서 왔든 이미 있는
영상을 점검하고, 파일은 바꾸지 않습니다. 스트림과 컨테이너의 색 태그, 프레임 간격, 한 프레임짜리 튐과 평평한 구간을 보고,
정확한 프레임을 모은 시트, 음량을 맞춘 비교 청취 페이지, 한 시계에 맞춘 두 클립, 참고 영상의 프레임별 분석을 만듭니다.
Claude Code 전용입니다.

> **점멸 경고.** 점멸을 켠 `lit-strobe-reel` 영상은 화면 전체를 초당 최대 30번 반전하며 WCAG 2.3.1 섬광 한계를 넘습니다.
> 이 스킬로 만든 영상에는 섬광 검사가 없습니다(점멸을 끈 영상도 마찬가지입니다). 공개할 때는
> 영상 앞에 경고를 붙이세요. 섬광 검사를 거친 영상이 필요하면 `lit-typographic-motion`을 쓰세요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/video-covers.ko.dark.png">
    <img src="docs/assets/families/video-covers.ko.light.png" width="640" alt="스킬 지도의 일부: lit-typographic-motion이 영상과 커버 루프를 만들고, 커버 루프는 README를 만드는 readme-studio와 짝을 이룬다. video, agentvfx, lit-strobe-reel은 Claude Code 전용으로 표시되어 있다.">
  </picture>
</p>

<details>
<summary>영상과 README가 만들어지는 과정</summary>

- **영상 단계:** `lit-typographic-motion`은 트리트먼트를 먼저 쓰고, 본 렌더 전에 눈으로 볼 수 있는 스토리보드 단계를
  거칩니다. 그다음 직접 만든 음악과 룩 조정, 그리고 섬광, 가독성, 결정성, 소리를 보는 QA 게이트를 지납니다.
- **영상 종류:** 키네틱 타이포그래피, 가사나 인용구 영상, 타이틀 시퀀스, stage 영상까지 만듭니다.
- **점멸 릴:** `lit-strobe-reel`은 룩(`poster`, `dawn`, `nightglass`, `blueprint`, `acidscan`)을 고르고, 사물 팩 여섯 가지(keys, transit, tape, stones, pads, stage)나, 실사 같은 긴 Blender 샷 하나를
  릴로 자르는 `glasses`, `train` 팩 가운데 하나의 예시 설정 파일을 복사하고 설정을 검사합니다. 박자마다 한 장씩 모은 시트를 먼저 보여 준 다음 영상을 렌더합니다. `train`은
  지나가는 열차의 창문이 점멸을 만듭니다.
- **README 덧붙임:** `readme-studio`는 검수한 커버, 윤곽선으로 바꾼 제목 글자, 원하면 움직이는 커버까지 붙여 줍니다.
  `compositions/` 폴더는 world 파일의 팔레트로 커버 다섯 가지를 그리고, 그중 하나는 약 39 KB짜리 움직이는 SVG입니다.
- **라이브 효과:** `agentvfx/web-bindings/`는 내보낸 효과를 포인터, 섹션의 스크롤 진행도, 보이는 섹션으로 움직입니다.
- **post kit:** `lit-typographic-motion`의 stage 영상은 `post` 항목으로 grain, halation, chromatic aberration을 켤 수
  있습니다. 적지 않으면 꺼져 있고, grain은 파일 크기를 크게 늘립니다.

</details>

<details>
<summary>LitClaude 밖에서 영상 스킬 쓰기</summary>

옮겨 온 lit-typographic-motion 문서는 LitClaude를 기준으로 쓴 거라서, 몇 줄은 이 플러그인에 따라오지 않는 LitClaude 부품
얘기를 합니다.
- `SKILL.md`, `references/look.md`, `references/cover.md`에는 Stop 훅이 완료 목록을 확인하고 턴을 붙잡는다고 적혀
  있습니다. 이 훅은 LitClaude 1.0.49까지 LitClaude에 있었고, video-covers 0.1.1부터는 플러그인이 직접 돌립니다
  (`hooks/hooks.json`이 LitClaude의 `lib/motion-render-gate.mjs`를 그대로 복사한 파일을 부릅니다). LitClaude는 프롬프트
  라우터로 이 훅을 켰고, 플러그인은 모델이 lit-typographic-motion을 불러오거나 그 `motion.mjs`를 실행할 때 켭니다.
  새 프롬프트가 오면 꺼집니다. 상태는 LitClaude가 쓰던 `.litclaude/motion/turn.json`에 두고, 그 폴더는 스스로 Git에서
  빠집니다.
- 미리 받기 명령은 원래 `litclaude-ai motion-runtime install`이었는데, LitClaude 1.0.50에서 빠졌습니다. 이제는
  플러그인이 직접 실행합니다: `node <plugin>/skills/lit-typographic-motion/scripts/motion-runtime.mjs install` (또는
  `status`). `litclaude doctor`가 보여 주던 점검 항목은 `scripts/motion-doctor.mjs`가 보여 줍니다. BLOCKED 14와 15
  메시지는 모두 설치된 스크립트의 절대 경로로 이 명령을 알려 줍니다. 설치 위치는 LitClaude가 쓰던 캐시인
  `${XDG_CACHE_HOME:-~/.cache}/litclaude/motion-runtime`이라서, LitClaude 1.0.49 이하로 미리 받아 둔 컴퓨터라면 새로 할
  일이 없습니다. [옮긴 뒤 고친 파일](#옮긴-뒤-고친-파일)을 보세요.
- `recipes/painted-light/expected.json`은 LitClaude 저장소의 테스트 픽스처를 가리키는데, 그 픽스처는 가져오지
  않았습니다. 그래서 레시피의 참고 이미지는 설명으로만 남아 있습니다.

</details>

### `sheets`

`lit-xlsx`는 누가 숫자 하나를 바꿔도 계속 맞게 돌아가는 엑셀 파일을 만듭니다. 시나리오가 있는 재무모델, 예산 대비 실적,
보고용 표, KPI 대시보드를 만들고, CSV를 가져오거나 이미 있는 파일을 고치는 일도 합니다. 합계와 비율은 모두 수식으로 두고,
입력값은 파란색, 수식은 검은색, 다른 시트를 읽는 수식은 초록색으로 구분합니다. 넘기기 전에는 LibreOffice로 모든 수식을
계산하고, `#REF!`, `#NAME?`, 수식 안에 박힌 숫자, 실패한 점검 항목을 감사 단계에서 찾고, 시트마다 PNG로 렌더해 모델이 직접
봅니다. 기본 모양은 차분합니다(먹색 제목 띠와 머리글, 옅은 회색 구역 띠, 왼쪽 여백, 바탕색 없는 본문). 대시보드를
부탁하면 같은 틀에 진한 KPI 상자와 차트가 붙습니다. 한글은 맑은 고딕으로 씁니다. 이 저장소에서 새로 쓴 스킬이고, 다른 여섯 하네스용 에디션
(`variants/<product>/lit-xlsx/`)은 이 플러그인에서 복사해 만들었습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/families/sheets.ko.dark.png">
    <img src="docs/assets/families/sheets.ko.light.png" width="340" alt="스킬 지도의 일부: sheets 패밀리의 lit-xlsx가 수식이 살아 있는 엑셀 파일(.xlsx)을 만든다.">
  </picture>
</p>

<details>
<summary>sheets 플러그인에 들어 있는 것과 필요한 것</summary>

- **템플릿:** 생성 스크립트 하나가 운영 모델(시나리오, 5년 모델, 민감도 표, 점검), 시나리오 선택이 있는 한국어 예산 대비
  실적, 한국어 보고용 표, 한국어 KPI 대시보드를 만듭니다.
- **재계산:** LibreOffice는 매번 임시 폴더 아래 새 프로필 폴더로 실행되므로 내가 쓰는 LibreOffice 설정은 건드리지
  않습니다. 계산된 값만 원래 파일에 다시 써 넣습니다.
- **런타임:** openpyxl, XlsxWriter, defusedxml, lxml, Pillow는 처음 쓸 때
  `${XDG_CACHE_HOME:-~/.cache}/litfamily/sheets-runtime`에 설치되며, documents·decks 캐시와는 따로 둡니다. 재계산과
  렌더에는 LibreOffice와 Poppler(`pdftoppm`)가 필요하고, 없으면 스킬이 검사를 못 했다고 말합니다.

</details>

### `3dscenes`

엔진 하나에 묶이지 않는 3D 작업용 스킬 일곱 개입니다. `3d-director`가 요청을 미터 단위 크기와 물체 사이 관계가 담긴 씬
브리프로 바꾸고, 엔진과 스킬을 고릅니다. 실사 스틸과 클립은 Blender, 웹과 인터랙티브 페이지는 three.js, 정밀한 부품은
외부 솔리드 모델러가 설치되어 있을 때 그것을 씁니다. `3d-build`는 화면 없이 모델링하고 고치되 늘 새 버전 사본으로
저장합니다. `3d-lookdev`는 카메라·조명·재질·후처리를 정해 렌더하고, `3d-assets`는 공개 API에서 모델·텍스처·HDRI를
받아 `credits.md`를 씁니다. `3d-web`은 브라우저 패스트레이싱까지 포함해 three.js 씬을 만들고 캡처하며, `3d-review`는
재고 비평할 뿐 아무것도 바꾸지 않습니다. `3d-plant`는 P&ID, PFD, 실험 장치 도면(lit-schematic SVG, 또는 눈으로 읽고 오버레이로
확인받은 그림)을 정밀한 솔리드로 만듭니다. 부품 치수는 배관 표준에서 정하고 도면에 없던 값은 가정 목록에 하나씩
적으며, 배치와 배관은 설계 계산이 아니라, 제작 현장에서 납득할 만한 배치인지를 따지는 타당성 규칙으로 짭니다. 마지막에 도면의 모든
배관, 밸브, 태그, 연결이 모델에 있는지 왕복 관문으로 증명한 다음, 태그 이름을 단 STEP AP242(NX·Creo·SolidWorks·FreeCAD에서
열림, 네이티브 `.prt`는 만들지 않음), STL, glTF, 엔지니어용 README, 실사 렌더를 냅니다. 수력 설계나 응력·규격 적합성
계산은 하지 않습니다. 실행마다 무엇이 돌았는지와 무엇을 검사했는지를 나눠 적은 `receipt.json`이
남고, 최종본은 비평이 모두 통과한 버전에서만 나옵니다. 공개된 프로젝트들의 방법을 공부해 이 저장소에서 새로 썼고,
출처는 `plugins/3dscenes/ATTRIBUTION.md`에 밝혀 두었습니다.

<details>
<summary>3dscenes 플러그인에 들어 있는 것과 필요한 것</summary>

- **공용 런타임:** `lib/scene-run.mjs`가 모든 Blender 작업을 화면 없이, 시간 제한과 정해진 종료 코드로 실행합니다.
  `lib/checks/`는 프레임을 ffmpeg로, 씬 보고서를 JSON으로 읽으므로 Blender 없이도 돌아갑니다.
- **엔진:** Blender 5.1 이상(평소 위치에 없으면 `THREEDSCENES_BLENDER`를 지정), ffmpeg, three.js 캡처용 헤드리스
  Chromium. 브라우저는 처음 쓸 때 `${XDG_CACHE_HOME:-~/.cache}/3dscenes/`에 설치됩니다. Sculta는 선택 사항이며
  번들하지 않습니다.
- **CAD 커널:** `3d-plant`는 자체 Python 3.12 안의 build123d(OpenCascade)로 돌며, 처음 쓸 때 `uv`로
  `${XDG_CACHE_HOME:-~/.cache}/3dscenes/cad`에 받아 옵니다. 저장소에는 들어 있지 않습니다.
- **에셋:** 문서화된 API만, 플러그인 자체 User-Agent로 부릅니다. 라이선스 모드 기본값은 `noncommercial`이고,
  Sketchfab 토큰은 환경 변수에서만 읽고 저장하지 않습니다. Claude 앱 번들에는 이 스킬들이 빠집니다.

</details>

## 하네스별로 스킬 하나 설치하기

설치하는 길은 두 가지이고, 어느 쪽으로 갈지는 쓰는 에이전트가 정해 줍니다. 그림에 두 길이 모두 나옵니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/install-paths.ko.dark.png">
    <img src="docs/assets/diagrams/install-paths.ko.light.png" width="900" alt="스킬 하나를 설치하는 두 가지 길: Claude Code는 마켓플레이스 추가 후 패밀리 플러그인 설치, 다른 여섯 하네스(Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI, Hermes Agent)는 쓰는 LitFamily 제품이 npx @litfamily/&lt;product&gt; extensions install &lt;id&gt; --yes 한 줄로 스킬 하나를 설치한다. 제품이 없으면 저장소를 한 번 클론해 폴더 하나를 직접 복사한다. 아래에는 하네스별 제품 명령과 스킬이 놓이는 곳.">
  </picture>
</p>

왼쪽 열에서 스킬을 찾으세요. Claude Code는 그 옆에 적힌 패밀리 플러그인을 GitHub에서 바로 설치하고, 나머지 여섯
하네스는 그 스킬을 자기 하네스에 맞게 고친 에디션을 로컬 클론에서 가져갑니다.

| 스킬 | 패밀리 | Claude Code가 설치하는 것 | 나머지 여섯이 복사하는 폴더 |
| --- | --- | --- | --- |
| `lit-pptx` | `decks` | `decks@wjgoarxiv-skills` | `variants/<product>/lit-pptx/` |
| `lit-docx` | `documents` | `documents@wjgoarxiv-skills` | `variants/<product>/lit-docx/` |
| `lit-xlsx` | `sheets` | `sheets@wjgoarxiv-skills` | `variants/<product>/lit-xlsx/` |
| `lit-diagram-drawer` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-diagram-drawer/` |
| `lit-schematic` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-schematic/` |
| `lit-scientific-visualization` | `figures` | `figures@wjgoarxiv-skills` | `variants/<product>/lit-scientific-visualization/` |
| `frontend-ui-ux` | `design` | `design@wjgoarxiv-skills` | `variants/<product>/frontend-ui-ux/` |
| `visual-qa` | `design` | `design@wjgoarxiv-skills` | `variants/<product>/visual-qa/` |
| `lit-typographic-motion` | `video-covers` | `video-covers@wjgoarxiv-skills` | `variants/<product>/lit-typographic-motion/` |
| `readme-studio` | `video-covers` | `video-covers@wjgoarxiv-skills` | `variants/<product>/readme-studio/` |
| `3d-director` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-director/` |
| `3d-build` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-build/` |
| `3d-lookdev` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-lookdev/` |
| `3d-assets` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-assets/` |
| `3d-web` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-web/` |
| `3d-review` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-review/` |
| `3d-plant` | `3dscenes` | `3dscenes@wjgoarxiv-skills` | `variants/<product>/3d-plant/` |

나머지 여섯 하네스는 먼저 `git clone https://github.com/wjgoarxiv/wjgoarxiv-skills`를 한 번 돌리고
`<path to your wjgoarxiv-skills clone>` 자리에 그 폴더 경로를 넣으면 됩니다.

### 패밀리 통째로, 또는 폴더 하나

Claude Code에서 패밀리 플러그인을 통째로 설치하는 건 LitClaude판 스킬이 옆에 있는 공용 파일(`lib/`, `vendor/`, 보조
폴더)을 읽기 때문입니다. 다만 설치되는 건 그 패밀리 하나뿐입니다. 다른 하네스는 각 제품이 만든 자기 에디션 폴더 하나만
설치하는데, 스킬이 읽는 파일이 이 폴더 안에 다 들어 있습니다.

OpenCode에서는 복사본이 같은 이름의 LitOpenCode 안내 폴더 자리에 들어갑니다. 다른 하네스에서는 복사본이 제품 스텁 옆에
다른 이름으로 자리 잡고, 제품 설치 프로그램도 업그레이드할 때 이 폴더는 건드리지 않습니다. Grok Build에는 폴더 경로 그대로
넘겨야 하는데, 저장소의 `#` 하위 폴더 형식으로 넘기면 스킬마다 `.git`까지 포함해 저장소 전체를 복사해 버리기 때문입니다.

### 설치 명령이 내 파일을 지키는 방식

설치하다가 새 복사본이 옛 복사본에 섞이거나, 스킬 옆에 넣어 둔 내 파일이 사라지면 곤란합니다. 그래서 하네스마다 명령은
먼저 살펴보는 줄로 시작하고, 명령이 폴더를 직접 복사하는 하네스에서는 아래 네 단계를 밟습니다.

| 단계 | 하는 일 | 이유 |
| --- | --- | --- |
| 살펴보기 | 읽기만 하며, 하네스가 함께 불러올 같은 이름의 폴더를 모두 알려 줌 | 이름이 같은 스킬이 둘이면 부딪치고, 하네스는 말없이 하나만 남김 |
| 옆으로 옮기기 | 기존 복사본을 통째로 하네스 홈 안의 날짜별 `extension-backups/` 폴더로 옮김 | 스킬을 읽는 어느 폴더에도 속하지 않아, 내 파일은 남고 두 번째 스킬로 불려 오지 않음 |
| 복사 | 비운 자리에 에디션을 복사 | 새 복사본이 옛 복사본 위에 얹히지 않음 |
| 영수증 | 복사본 안에 `.litfamily-extension.json`(id, 출처, 에디션, 설치 시각)을 씀 | 복사본이 어디서 왔는지 스스로 기록 |

> [!NOTE]
> Grok Build와 Muse Code는 설치 기록을 스스로 남기고 이미 있는 이름 위에는 설치를 거부하므로, 살펴보고, 부딪치는
> 복사본을 옮기고, 설치하는 줄만 있습니다.

폴더를 지우는 줄은 하나도 없어서 남겨 둔 파일이 사라지지 않습니다. 업데이트와 제거도 이 명령을 다시 씁니다.
[업데이트와 제거](#업데이트와-제거)를 보세요.

### 다른 스킬의 명령

이 페이지의 명령은 모두 `lit-pptx`를 예로 적었습니다. 그 하네스의 LitFamily 스텁이 안내하는 명령을 그대로 옮겨 온 거라서,
스텁과 이 페이지는 늘 같은 말을 합니다. 다른 스킬이라면 `lit-pptx` 자리에 그 스킬의 id를(Claude Code라면 `decks` 자리에 그
패밀리도) 넣으면 되고, 그 스킬의 스텁도 이름을 채운 같은 명령을 보여 줍니다.

<details>
<summary>lit-scientific-visualization, Antigravity CLI, OpenCode 영상 스텁에 대한 덧붙임</summary>

- **`lit-scientific-visualization`:** 원본 scientific-visualization 스킬을 감싸는 어댑터입니다. 패밀리 플러그인은 그 원본을
  `plugins/figures/vendor/scientific-visualization/`에 두고, `variants/`의 에디션은 원본 사본을 스킬 폴더 안에 같이 담고
  있어서 한 번 설치하면 둘 다 들어옵니다.
- **Antigravity CLI:** 스텁이 같은 복사를 작업 공간에만 하는 `.agents/skills/` 형식도 함께 안내합니다
  ([Antigravity CLI](#antigravity-cli) 참고).
- **OpenCode 영상 스텁:** 복사한 다음 런타임 설치를 한 단계 더 합니다:
  `node ~/.config/opencode/skills/lit-typographic-motion/runtime.mjs install`. 나머지 에디션은 처음 쓸 때 엔진을 알아서
  설치합니다.

</details>

## 하네스별 참고

하네스마다 스킬을 읽는 폴더가 다르고, 이름이 같은 스킬을 정리하는 방식도 다릅니다. 그래서 하네스마다 명령이 따로
있습니다.

| 하네스 | 들어가는 것 | 명령 |
| --- | --- | --- |
| [Claude Code](#claude-code) | 패밀리 플러그인 하나 | 살펴보기, 옆으로 옮기기, 설치 |
| [Claude 앱](#claude-앱) | `wjgoarxiv-skills-app` 플러그인 | 마켓플레이스 추가, 설치 |
| [Codex CLI](#codex-cli) | `variants/litcodex/<id>/` | 살펴보기, 옆으로 옮기기, 복사, 영수증 |
| [OpenCode](#opencode) | `variants/litopencode/<id>/` | 살펴보기, 옆으로 옮기기, 복사, 영수증 |
| [Grok Build](#grok-build) | `variants/litgrok/<id>/`를 플러그인으로 | 확인 두 줄, 설치 |
| [Muse Code](#muse-code) | `variants/litmuse/<id>/` | 살펴보기, 옆으로 옮기기, 설치 |
| [Antigravity CLI](#antigravity-cli) | `variants/litgravity/<id>/` | 살펴보기, 옆으로 옮기기, 복사, 영수증 |
| [Hermes Agent](#hermes-agent) | `variants/lithermes/<id>/` | 이름 정하기, 살펴보기, 옆으로 옮기기, 복사, 영수증 |

### Claude Code

Claude Code에서는 패밀리를 이 마켓플레이스의 플러그인으로 받으므로, 쓰는 패밀리만 골라 설치하면 됩니다. 확인 명령과
설치 명령은 [빠른 시작](#빠른-시작)에 있습니다. LitClaude가 있으면
`npx @litfamily/litclaude extensions install lit-pptx`가 y/N으로 물은 뒤 필요할 때 마켓플레이스를 추가하고, 스킬이 든 패밀리
플러그인(여기서는 `decks`)을 `claude plugin install`로 설치합니다.

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 살펴보기 | `~/.claude/skills`나 프로젝트 `.claude/skills`의 `lit-pptx` 폴더를 보여 줌 | 그 폴더가 `decks:lit-pptx` 옆에 함께 불려 와 부딪침 | 없음 |
| 옆으로 옮기기 | 개인 복사본(둘째 줄)이나 프로젝트 복사본(셋째 줄)을 `.claude` 옆 날짜별 `extension-backups/`로 통째로 옮김 | Claude Code는 이 폴더를 읽지 않음 | 폴더 하나 이동 |
| 마켓플레이스 추가 | `wjgoarxiv/wjgoarxiv-skills`를 등록 | 패밀리 플러그인이 여기서 옴 | 있음 |
| 설치 | `wjgoarxiv-skills-code`(모든 패밀리를 의존성으로 함께 설치)나 적은 패밀리를 설치 | 한 줄로 전부, 또는 쓰는 패밀리만 받음 | 있음 |

</details>

- **세션 안에서:** `/plugin marketplace add wjgoarxiv/wjgoarxiv-skills`를 실행하고
  `/plugin install decks@wjgoarxiv-skills`처럼 설치합니다.
- **오프라인:** 마켓플레이스를 로컬 클론으로 지정합니다:
  `claude plugin marketplace add <path to your wjgoarxiv-skills clone>`.

**설치 뒤:** 스킬은 `decks:lit-pptx`, `documents:lit-docx`, `figures:lit-diagram-drawer`, `figures:lit-schematic`,
`design:frontend-ui-ux`, `design:visual-qa`, `video-covers:lit-typographic-motion`, `video-covers:readme-studio`,
`sheets:lit-xlsx` 같은 이름으로 응답하고, 나머지 스킬도 같은 방식입니다. 먼저 `/reload-plugins`를 실행하거나 새 세션을
여세요. LitClaude의 `lit` 라우팅도 발표자료, 문서, 통합 문서, 그림, 화면, 영상, README 요청에서 그대로 동작합니다.
스킬이 설치돼 있으면 라우팅이 불러오는 스텁이 그 스킬을 가리키기 때문입니다.

> [!NOTE]
> `lit-scientific-visualization`도 이제 다른 스킬처럼 불러옵니다. 측정 데이터 그래프를 요청하면 Claude가 고를 수 있고,
> LitClaude는 `lit` 없이 요청해도 후보로 알려 줍니다. `/figures:lit-scientific-visualization <request>`로 직접 불러도 됩니다.

### Claude 앱

Claude 앱(claude.ai와 데스크톱 앱)도 같은 마켓플레이스에서 플러그인을 받지만, 설치 방식이 Claude Code와 달라서 단계가
따로 있습니다. 아래 세 단계는 터미널 없이 진행합니다.

1. 사용자 지정, 플러그인, 추가, 마켓플레이스 추가를 열고 `https://github.com/wjgoarxiv/wjgoarxiv-skills`를 넣습니다.
2. 목록에서 `wjgoarxiv-skills-app`을 설치합니다. 모든 패밀리의 스킬이 이 플러그인 하나에 들어 있습니다.
3. 새 채팅을 열고 스킬이 만드는 것을 요청합니다. 스킬은 `wjgoarxiv-skills-app:lit-xlsx`, `wjgoarxiv-skills-app:lit-pptx`
   같은 이름으로 응답합니다.

<p align="center">
  <img src="docs/assets/app/app-desk.en.webp" width="900" alt="3D로 렌더링한 책상과 와이드 모니터. 화면에는 손대지 않은 Claude 앱 캡처가 들어 있습니다. 채팅에서 lit-xlsx에 월 예산표 엑셀을 요청했고, 단계 목록에 wjgoarxiv-skills-app의 lit-xlsx 스킬을 불러온 기록이 있으며, 오른쪽 패널에 완성된 예산 시트가 보입니다.">
</p>
<p align="center"><sub>책상과 모니터는 3D 렌더링입니다. 화면은 2026-12-13에 찍은 실제 Claude 앱 캡처를 다시 그리지 않고
그대로 넣었습니다.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-xlsx.jpg" alt="Claude 앱 캡처: 항목 5개, 예산·실적·차이 열, 수식 합계가 들어간 월 예산표 .xlsx 요청. 단계 목록에 wjgoarxiv-skills-app의 lit-xlsx 스킬 불러옴, 빌드 스크립트, 재계산과 감사, 시트 렌더링이 보이고, 오른쪽 패널에 합계 행까지 있는 통합 문서가 열려 있습니다."></td>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-schematic.jpg" alt="Claude 앱 캡처: 원심 펌프 한 대와 열교환기, ISA 태그, 유량 제어 루프가 들어간 냉각수 루프 P&ID 요청. 단계 목록에 wjgoarxiv-skills-app의 lit-schematic 스킬 불러옴과 A3로 답한 시트 크기 질문이 보이고, 오른쪽 패널에 범례와 표제란이 있는 P&ID가 열려 있습니다."></td>
  </tr>
  <tr>
    <td><sub>Claude 앱의 lit-xlsx, 2026-12-13 캡처</sub></td>
    <td><sub>Claude 앱의 lit-schematic, 2026-12-13 캡처</sub></td>
  </tr>
</table>

| | Claude Code | Claude 앱 |
| --- | --- | --- |
| 마켓플레이스 추가 | `claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills` | 사용자 지정, 플러그인, 추가, 마켓플레이스 추가에 GitHub 주소 |
| 한 번에 전부 | `wjgoarxiv-skills-code`(패밀리를 의존성으로 함께 설치) | `wjgoarxiv-skills-app`(스킬이 안에 들어 있음) |
| 일부 패밀리만 | 패밀리를 하나씩 설치 | 패밀리를 하나씩 설치하고 `wjgoarxiv-skills-app`은 빼기 |
| 스킬 이름 | `<family>:<id>`, 예: `sheets:lit-xlsx` | `wjgoarxiv-skills-app:<id>`, 패밀리로 설치하면 `<family>:<id>` |
| 새 버전 | `claude plugin marketplace update` 뒤 `claude plugin update <plugin>@wjgoarxiv-skills` | 마켓플레이스 메뉴의 업데이트 확인, 또는 동기화 |
| 마켓플레이스 없이 | `claude plugin marketplace add <path to your wjgoarxiv-skills clone>` | [`wjgoarxiv-skills-app.zip`](https://github.com/wjgoarxiv/wjgoarxiv-skills/releases/latest/download/wjgoarxiv-skills-app.zip)을 받아 사용자 지정, 플러그인, 플러그인 업로드로 올리기 |

- **앱에서는 `wjgoarxiv-skills-code`를 설치하지 마세요.** 앱은 `dependencies`를 따라 설치하지 않아서 이것만으로는 스킬이
  생기지 않습니다.
- **한 가지 방법만 쓰세요.** 묶음, 패밀리, zip은 같은 스킬을 불러오므로, 두 가지를 함께 설치하면 모든 스킬이 두 번
  불려 옵니다.
- **zip은 저절로 업데이트되지 않습니다.** 마켓플레이스를 추가할 수 있다면 그쪽이 낫습니다. zip으로 설치했다면 새 버전이
  나올 때 최신 릴리스를 받아 다시 올리세요.
- **업데이트:** 동기화를 켜려면 Claude GitHub 앱에 저장소 접근 권한을 줘야 합니다. 권한 없이는 업데이트 확인을 씁니다.
- **채팅마다 샌드박스가 새로 만들어집니다.** 채팅에서 처음 영상을 만들 때는 영상 런타임부터 그 자리에서 설치합니다.
- **`wjgoarxiv-skills-app`에는 `video`, `lit-strobe-reel`, `agentvfx`, `video-review`가 없습니다.** 앞의 셋은 Blender나 agentvfx npm 엔진이
  필요한데, 채팅 샌드박스에는 둘 다 없습니다. `video-review`는 Claude Code용으로 만들었고 앱에서는 아직 돌려 보지 않았습니다. 앱에서 영상은 `lit-typographic-motion`이 만듭니다. `video-covers` 패밀리를
  따로 설치하면 넷도 함께 들어오지만, 앱에서는 시험하지 않았습니다.
- 앱에서 lit-xlsx, lit-docx, lit-pptx, lit-scientific-visualization, lit-schematic(P&ID와 컷어웨이), frontend-ui-ux,
  lit-typographic-motion이 파일을 만들고 자체 검사를 통과했습니다.
- **스킬 이름이나 파일 형식을 함께 적으세요.** 앱에는 슬라이드(Claude Slides), 워드 파일(기본 `docx` 스킬), 페이지(Claude
  Design)를 만드는 자체 도구가 있어서, 슬라이드나 워드 문서, 랜딩 페이지를 그냥 요청하면 그쪽이 받습니다. "발표 슬라이드
  5장을 .pptx로 만들어 줘", "lit-docx 스킬로 회의록 양식 만들어 줘", "frontend-ui-ux 스킬로 카페 랜딩 페이지 만들어 줘"처럼
  형식이나 스킬 이름을 넣으면 됩니다. 2026-12-13 시험에서 엑셀과 영상 요청은 이름 없이도 lit-xlsx와
  lit-typographic-motion으로 갔습니다.
- **그래프 요청이 Claude Science 설정 제안에서 멈출 수 있습니다.** "나중에"를 누르면 스킬이 이어서 진행합니다. 같은
  시험에서 스킬 이름을 넣은 요청은 멈추지 않았습니다.
- **Claude Duet:** 위 방법대로 Claude 앱에 `wjgoarxiv-skills-app`을 설치하면 Duet에서도 그대로 쓸 수 있고, Duet용 설치가
  따로 없습니다. Anthropic의 [Duet 도움말](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet)에
  Claude에서 설정한 스킬이 Duet에도 넘어간다고 적혀 있고, 2026-12-13 시험에서 이 마켓플레이스도 그렇게 됐습니다. Duet이
  스킬 목록을 보여 주었고, lit-xlsx가 Duet의 클라우드 컴퓨터에서 동작하는 예산표 엑셀을 만들었습니다. Duet에서
  돌려 본 것은 아직 lit-xlsx뿐이고, 다른 패밀리도 같은 방식으로 동작할 것으로 보지만 시험 전입니다.

<table>
  <tr>
    <td width="62%"><img src="docs/assets/app/claude-duet-lit-xlsx-chat.jpg" alt="Claude Duet 대화: lit-xlsx로 수식이 들어간 월 예산표를 만들어 달라는 요청에 Duet이 lit-xlsx 작업을 시작하고, 수식이 살아 있고 오류가 없는 월_예산표.xlsx를 돌려줌"></td>
    <td width="38%"><img src="docs/assets/app/claude-duet-lit-xlsx-workbook.jpg" alt="Duet이 만든 월_예산표.xlsx 미리보기: 요약, 수입, 고정지출, 변동지출, 저축 블록과 합계, 파란 칸은 입력 칸"></td>
  </tr>
  <tr>
    <td><sub>Claude Duet의 lit-xlsx, 2026-12-14 캡처</sub></td>
    <td><sub>Duet이 돌려준 엑셀 파일, 2026-12-14 캡처</sub></td>
  </tr>
</table>

### Codex CLI

Codex는 자기 `skills` 폴더와 `~/.agents/skills`, 그리고 프로젝트의 `.agents/skills`와 `.codex/skills`에서 스킬을 읽습니다.
같은 이름의 스킬은 그 이름을 가진 폴더마다 한 번씩 목록에 올리고, 스킬 폴더 안에 중첩된 `SKILL.md`도 올리기 때문에,
복사는 이미 차 있는 폴더에는 절대 들어가지 않습니다.

LitCodex가 있으면 아무 폴더에서나 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 위의 네 곳을 살피고, 옛 복사본을
`extension-backups/`로 옮긴 뒤 에디션을 복사하고 영수증을 씁니다. 그다음 Codex 세션을 새로 시작합니다.

```bash
npx @litfamily/litcodex extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 살펴보기 | 네 곳에서 같은 이름의 폴더마다 `found:`를 출력 | Codex가 그 모두를 목록에 올림 | 없음 |
| 옆으로 옮기기 | `${CODEX_HOME:-$HOME/.codex}/skills`의 복사본을 그 안의 `extension-backups/<date-time>/lit-pptx`로 옮김 | Codex는 이 폴더를 읽지 않음 | 복사본이 있을 때만 |
| 복사 | `variants/litcodex/lit-pptx`를 스킬 폴더로 복사 | 차 있는 폴더 앞에서는 멈춤 | 있음 |
| 영수증 | 복사본 안에 `.litfamily-extension.json`을 씀 | id, 출처, 에디션, 시각 기록 | 파일 하나 |

</details>

네 줄을 프로젝트 폴더에서 돌리세요. 줄마다 경로를 스스로 정하므로 한 줄만 붙여 넣어도 동작합니다:

```bash
cx="${CODEX_HOME:-$HOME/.codex}"; p="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"; for d in "$cx/skills" "$HOME/.agents/skills" "$p/.agents/skills" "$p/.codex/skills"; do [ -e "$d/lit-pptx" ] && echo "found: $d/lit-pptx"; done; echo "check done"
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/lit-pptx" ]; then b="$cx/extension-backups/$(date +%Y%m%d-%H%M%S)"; mkdir -p "$b" && [ ! -e "$b/lit-pptx" ] && mv "$cx/skills/lit-pptx" "$b/lit-pptx" && echo "moved aside: $b/lit-pptx"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; if [ -e "$cx/skills/lit-pptx" ]; then echo "stopped: $cx/skills/lit-pptx still exists"; else mkdir -p "$cx/skills" && cp -R "<path to your wjgoarxiv-skills clone>/variants/litcodex/lit-pptx" "$cx/skills/lit-pptx"; fi
cx="${CODEX_HOME:-$HOME/.codex}"; [ -f "$cx/skills/lit-pptx/SKILL.md" ] && printf '{"id":"lit-pptx","source":"%s","variant":"litcodex","installed_at":"%s"}\n' "<path to your wjgoarxiv-skills clone>/variants/litcodex/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$cx/skills/lit-pptx/.litfamily-extension.json"
```

**설치 뒤:** Codex 세션을 새로 시작하세요.

<details>
<summary><code>found:</code> 줄 읽는 법</summary>

- **`${CODEX_HOME:-$HOME/.codex}/skills` 아래:** 옛 복사본입니다. 둘째 줄이 그것을 통째로
  `${CODEX_HOME:-$HOME/.codex}/extension-backups/<date-time>/lit-pptx`로 옮깁니다.
- **다른 곳:** Codex가 함께 올릴 같은 이름의 둘째 스킬이니, 그 폴더는 직접 옮겨 두세요.

</details>

</details>

### OpenCode

OpenCode는 `~/.config/opencode/skills`, `~/.agents/skills`, `~/.claude/skills`와 프로젝트의 `.opencode/`, `.agents/`,
`.claude/` 스킬을 읽고, 이름 하나에 스킬 하나만 둡니다. 그래서 확장은 같은 이름의 LitOpenCode 안내 폴더 자리에
들어갑니다.

LitOpenCode가 있으면 아무 폴더에서나 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 포인터 폴더를 `extension-backups/`로 옮긴 뒤
에디션을 복사하고 영수증을 씁니다. 그다음 세션을 새로 시작합니다.

```bash
npx @litfamily/litopencode extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 살펴보기 | OpenCode가 읽는 같은 이름의 폴더를 보여 줌 | `~/.config/opencode/skills` 밖에 있는 것은 직접 치워 두기 | 없음 |
| 옆으로 옮기기 | 안내 폴더를 통째로 날짜별 백업으로 옮김 | `extension-backups/`에서 불려 오는 스킬은 없음 | 있을 때만 |
| 복사 | `variants/litopencode/lit-pptx`를 복사 | 확장이 안내 폴더 자리에 들어감 | 있음 |
| 영수증 | 복사본 안에 `.litfamily-extension.json`을 씀 | id, 출처, 에디션, 시각 기록 | 파일 하나 |

</details>

아무 폴더에서나 실행하세요:

```bash
ls -d ~/.config/opencode/skills/lit-pptx ~/.agents/skills/lit-pptx ~/.claude/skills/lit-pptx 2>/dev/null
d=~/.config/opencode/extension-backups/$(date +%Y%m%d-%H%M%S); [ ! -e ~/.config/opencode/skills/lit-pptx ] || { mkdir -p "$d" && mv ~/.config/opencode/skills/lit-pptx "$d/"; }
mkdir -p ~/.config/opencode/skills && cp -R "<path to your wjgoarxiv-skills clone>/variants/litopencode/lit-pptx" ~/.config/opencode/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litopencode","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litopencode/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > ~/.config/opencode/skills/lit-pptx/.litfamily-extension.json
```

**설치 뒤:** 세션을 새로 시작하세요.

> [!NOTE]
> `XDG_CONFIG_HOME`을 쓰고 있다면 `~/.config/opencode/` 대신 `$XDG_CONFIG_HOME/opencode/`를 넣으세요.

</details>

### Grok Build

Grok Build는 에디션을 스킬 하나짜리 플러그인으로 자기 플러그인 저장소에 설치하고, 어디서 왔는지도 거기 기록합니다. 그래서
이 명령은 영수증을 따로 쓰지 않습니다.

LitGrok이 있으면 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 LitGrok이 따로 받아 둔 이 저장소에서 에디션 폴더를
`grok plugin install --trust`로 설치합니다. `--trust`는 Grok Build가 이 스킬의 코드를 신뢰한다는 뜻입니다. 그다음 세션을 새로 시작하거나 Plugins 탭에서 r을 누릅니다.

```bash
npx @litfamily/litgrok extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 클론 | 이 저장소를 한 번 클론 | 설치가 로컬 폴더를 읽음 | 새 폴더 |
| 세기 | 설치된 `lit-pptx` 복사본 수를 셈 | 0보다 크면 설치를 건너뜀. 다시 설치하면 `already installed`로 멈춤 | 없음 |
| 찾기 | Grok이 읽는 스킬 폴더의 개인 복사본을 보여 줌 | LitGrok 안내문보다 먼저 `/lit-pptx` 이름을 차지함 | 없음 |
| 설치 | 에디션 폴더를 `--trust`로 설치 | Grok이 그 폴더만 복사 | 있음 |

</details>

프로젝트 루트에서 읽기만 하는 확인 두 줄을 돌린 다음 설치 줄을 돌리세요:

```bash
git clone https://github.com/wjgoarxiv/wjgoarxiv-skills
grok plugin list --json | grep -cF '"name": "lit-pptx"'
grep -L '^description: "Moved: lit-pptx ' {.grok,.agents,.claude,.cursor,~/.grok,~/.agents,~/.claude,~/.cursor}/skills/lit-pptx/SKILL.md 2>/dev/null
grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/lit-pptx" --trust
```

둘째 확인이 경로를 보여 줬다면, 그 경로에서 `/SKILL.md`를 뺀 폴더를 먼저 통째로 옮기세요(안내문 자체는 확인에서
건너뜁니다):

```bash
mkdir -p ~/.grok/extension-backups && mv "<that folder>" "$(mktemp -d ~/.grok/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXXXX)/"
```

**설치 뒤:** 복사본은 Grok 플러그인 저장소에 있고, `grok plugin update`는 로컬 폴더를 다시 복사하지 않습니다.
[업데이트와 제거](#업데이트와-제거)를 보세요.

</details>

### Muse Code

Muse는 Muse 사용자 스킬, Muse가 함께 읽는 `~/.claude/skills`와 `~/.codex/skills`, 프로젝트의 `.agents/skills`와
`.claude/skills`에서 `lit-pptx`를 불러올 수 있습니다. 이미 있는 폴더 위에는 설치를 거부하고, `--force`를 쓰면 새 파일을 옛
파일에 섞어 버리므로, 명령은 차 있는 폴더를 먼저 옆으로 옮깁니다.

LitMuse가 있으면 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 이미 있는 폴더를 옆으로 옮긴 뒤 `muse skills install`을 실행하고,
Muse의 lock이 영수증이 됩니다. 새 Muse 세션에서 바로 보입니다.

```bash
npx @litfamily/litmuse extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 살펴보기 | Muse가 `lit-pptx`로 불러올 수 있는 폴더를 모두 보여 줌 | 같은 이름의 복사본이 확장과 순위를 다툼 | 없음 |
| 옆으로 옮기기 | Muse 쪽 복사본을 Muse 스킬 옆의 `extension-backups/`로 옮김 | Muse는 차 있는 폴더를 거부함 | 있을 때만 |
| 설치 | `muse skills install … --scope user` 실행 | Muse 잠금 파일이 복사본을 기록 | 있음 |

</details>

프로젝트 폴더에서 실행하세요:

```bash
command ls -d "${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/lit-pptx" "$HOME/.claude/skills/lit-pptx" "$HOME/.codex/skills/lit-pptx" .agents/skills/lit-pptx .claude/skills/lit-pptx 2>/dev/null
D="${XDG_CONFIG_HOME:-$HOME/.config}/muse/skills/lit-pptx"; B="${XDG_CONFIG_HOME:-$HOME/.config}/muse/extension-backups/$(date +%Y%m%d-%H%M%S)"; [ -e "$D" ] && mkdir -p "$B" && mv "$D" "$B/" && echo "moved to $B/lit-pptx"
muse skills install <path to your wjgoarxiv-skills clone>/variants/litmuse/lit-pptx --scope user
```

**설치 뒤:** Muse는 출처와 시각, 파일마다 해시를 자기 잠금 파일 `$CONFIG_DIR/skills/.muse/lock.json`에 남기므로 다른
영수증은 필요 없습니다. `~/.claude/skills`나 `~/.codex/skills`의 개인 복사본은 설치한 확장보다 순위가 낮아서
가려진(shadowed) 것으로 나옵니다.

> [!WARNING]
> 프로젝트의 `.agents/skills`나 `.claude/skills` 복사본은 그 프로젝트 안에서 확장보다 앞섭니다. 거기서 확장을 쓰려면 그
> 복사본을 옮기거나 이름을 바꾸세요.

</details>

### Antigravity CLI

agy는 작업 공간의 `.agents/skills`와 `_agents/skills`, 그다음 `~/.gemini/config/skills`와 `~/.gemini/skills`에서 스킬을
불러오고, 이름이 같은 스킬은 아무 말 없이 하나만 남깁니다. 스킬 폴더 안에 남긴 백업이 진짜 복사본을 이기기도 해서, 백업은
agy가 절대 읽지 않는 `~/.gemini/extension-backups/`로 보냅니다.

LitGravity가 있으면 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 agy가 읽는 폴더를 살피고, 옛 복사본을
`~/.gemini/extension-backups/`로 옮긴 뒤 에디션을 `~/.gemini/config/skills`에 복사하고 영수증을 씁니다. 이 작업 공간의 `.agents/skills`에만 설치하려면
`--project`를 붙입니다. 그다음 대화를 새로 시작하거나 `/skills reload`를 입력합니다.

```bash
npx @litfamily/litgravity extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 살펴보기 | 네 곳에서 이름이 `lit-pptx`인 `SKILL.md`를 모두 찾음 | agy는 말없이 하나만 남김 | 없음 |
| 옆으로 옮기기 | 사용자 복사본을 날짜별 `~/.gemini/extension-backups/` 폴더로 옮김 | agy는 이 폴더를 읽지 않음 | 있을 때만 |
| 복사 | `variants/litgravity/lit-pptx`를 agy 사용자 스킬로 복사 | 모든 작업 공간이 함께 봄 | 있음 |
| 영수증 | 복사본 안에 `.litfamily-extension.json`을 씀 | id, 출처, 에디션, 시각 기록 | 파일 하나 |

</details>

agy를 쓰는 작업 공간에서 네 줄을 한 줄씩 붙여 넣으세요:

```bash
find .agents/skills _agents/skills ~/.gemini/config/skills ~/.gemini/skills -maxdepth 2 -name SKILL.md -exec grep -l -E '^name: *"?lit-pptx"? *$' {} + 2>/dev/null
if [ -e ~/.gemini/config/skills/lit-pptx ] || [ -L ~/.gemini/config/skills/lit-pptx ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S); mkdir -p "$b" && mv ~/.gemini/config/skills/lit-pptx "$b/" && echo "moved to $b/lit-pptx"; fi
mkdir -p ~/.gemini/config/skills && [ ! -e ~/.gemini/config/skills/lit-pptx ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" ~/.gemini/config/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > ~/.gemini/config/skills/lit-pptx/.litfamily-extension.json
```

**설치 뒤:** 대화를 새로 시작하거나 `/skills reload`를 입력하세요.

<details>
<summary>한 작업 공간에만 설치하기</summary>

위의 첫 줄을 돌린 뒤, 작업 공간 루트에서 다음 세 줄을 돌리세요:

```bash
if [ -e .agents/skills/lit-pptx ] || [ -L .agents/skills/lit-pptx ]; then b=~/.gemini/extension-backups/$(date +%Y%m%d-%H%M%S)-project; mkdir -p "$b" && mv .agents/skills/lit-pptx "$b/" && echo "moved to $b/lit-pptx"; fi
mkdir -p .agents/skills && [ ! -e .agents/skills/lit-pptx ] && cp -R "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" .agents/skills/lit-pptx
printf '{"id":"%s","source":"%s","variant":"litgravity","installed_at":"%s"}\n' lit-pptx "<path to your wjgoarxiv-skills clone>/variants/litgravity/lit-pptx" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > .agents/skills/lit-pptx/.litfamily-extension.json
```

</details>

</details>

### Hermes Agent

Hermes는 프로필의 `skills/` 폴더(그 안의 카테고리 폴더 포함), 신뢰한 프로젝트의 `.hermes/skills`와 `.agents/skills`,
그리고 설정한 `external_dirs`에서 스킬을 읽습니다.

LitHermes가 있으면 아래 한 줄을 실행합니다. 할 일을 보여 주고 `Install now? [y/N]`로 묻습니다. `y`라고 답하면 옛 복사본을 프로필의 `extension-backups/`로 옮긴 뒤 에디션을
`skills/`에 복사하고 영수증을 씁니다. Hermes가 설치되어 있어야 합니다(`~/.hermes`, 다른 프로필은 `--hermes-home`으로 지정). 그다음 Hermes 세션을 새로 시작합니다.

```bash
npx @litfamily/lithermes extensions install lit-pptx
```

<details>
<summary>제품 없이: 폴더를 직접 복사</summary>

<details>
<summary>단계마다 하는 일과 바뀌는 것</summary>

| 단계 | 하는 일 | 이유 | 바뀌는 것 |
| --- | --- | --- | --- |
| 이름 정하기 | `H`, `ID`, `SRC`를 정함 | 나머지 줄이 이 이름을 쓰므로 한꺼번에 붙여 넣기 | 없음 |
| 살펴보기 | `taken:`이나 `free:`, 같은 이름의 스킬, `external_dirs` 설정을 보여 줌 | 부딪칠 것을 미리 확인 | 없음 |
| 옆으로 옮기기 | 폴더를 프로필의 `extension-backups/<date-time>/`로 옮김 | 폴더가 있을 때만 동작 | 그때만 |
| 복사 | 비어 있는 `skills/lit-pptx/`에 에디션을 복사 | 폴더가 남아 있으면 멈춤 | 있음 |
| 영수증 | 복사본 안에 `.litfamily-extension.json`을 씀 | id, 출처, 에디션, 시각 기록 | 파일 하나 |

</details>

프로젝트 최상위 폴더에서 bash나 zsh에 한꺼번에 붙여 넣으세요:

```bash
H="${HERMES_HOME:-$HOME/.hermes}"; ID=lit-pptx; SRC="<path to your wjgoarxiv-skills clone>/variants/lithermes/lit-pptx"
[ -e "$H/skills/${ID:?}" ] && echo "taken: $H/skills/$ID" || echo "free: $H/skills/$ID"; grep -rlE --include=SKILL.md "^name: *[\"']?${ID}[\"']? *\$" "$H/skills" .hermes/skills .agents/skills 2>/dev/null; grep -A3 -E '^ *(external_dirs|create_dir):' "$H/config.yaml" 2>/dev/null
if [ -e "$H/skills/${ID:?}" ]; then mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"; fi
if [ -e "$H/skills/${ID:?}" ]; then echo "stopped: $H/skills/$ID is still there"; else mkdir -p "$H/skills" && cp -R "$SRC" "$H/skills/$ID" && echo "copied: $H/skills/$ID"; fi
printf '{"id":"%s","source":"%s","variant":"lithermes","installed_at":"%s"}\n' "${ID:?}" "$SRC" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$H/skills/$ID/.litfamily-extension.json"
```

**설치 뒤:** 복사본 안의 `.litfamily-extension.json`이 어디서 왔는지 기록합니다.

> [!WARNING]
> `skills/` 아래에 같은 이름의 서로 다른 복사본이 둘 있으면 비겨서 Hermes는 둘 다 불러오지 않습니다.

</details>

## 동작 방식

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/big-picture.ko.dark.png">
    <img src="docs/assets/diagrams/big-picture.ko.light.png" width="900" alt="일곱 LitFamily 제품이 핵심과 스텁(제품마다 열 개)을 지닌 채 wjgoarxiv-skills 저장소를 가리킨다. LitClaude는 패밀리 플러그인 여섯 개를, 나머지 여섯 제품은 variants 아래 자기 에디션 폴더를 가리킨다.">
  </picture>
</p>

LitFamily 제품마다 핵심(core)은 그대로 두고 스텁을 열 개 남겼습니다. 옮겨 간 스킬 아홉 개에 하나씩, 그리고 여기서 새로
쓴 `lit-xlsx`에 하나입니다. 스텁은 모두 이 저장소의 한 곳을 가리킵니다. LitClaude 스텁은 패밀리 플러그인 여섯 개를
가리키고, 나머지 여섯 제품의 스텁은 `variants/<product>/<id>/` 아래 스킬마다 혼자 돌아가는 자기 에디션 폴더를 가리킵니다.

### 스킬을 이쪽으로 옮긴 이유

자체 오피스 런타임을 가진 발표자료 빌더, 문서 스튜디오, 세 종류의 그림 도구, 화면 디자인 키트, 영상 엔진까지, 이 스킬들은
LitFamily 제품마다 제일 무거운 덩어리였습니다. 대부분은 설치할 때마다 이걸 전부 받을 필요가 없어서, 핵심은 가볍고 그
자체로 완결되게 두고 스킬은 고치지 않은 채 이쪽으로 옮겼습니다. 쓰고 있는 LitFamily 제품 옆에 하나를 설치하면 같은
이름의 스텁이 이름으로 확장을 찾아 일을 넘기므로, LitFamily를 온전히 누릴 수 있습니다.

저장소는 <https://github.com/wjgoarxiv/wjgoarxiv-skills>에 공개되어 있습니다.

### 패밀리 플러그인과 그 출처

패밀리 플러그인에는 Claude Code용으로 쓴 LitClaude판이 고치지 않은 채 들어 있습니다. 여기서 새로 쓴 스킬과 옮긴 뒤 고친
파일은 [옮긴 뒤 고친 파일](#옮긴-뒤-고친-파일)에 적어 두었습니다.

<details>
<summary>패밀리 플러그인마다 옮겨 온 LitClaude 커밋</summary>

| 플러그인 | 옮겨 온 LitClaude 커밋 |
| --- | --- |
| `decks` | `fc0fe5d` (1.0.48) |
| `documents` | `8c736ce` (1.0.49와 decks 이전분) |
| `figures` | `2381bfe` (파일은 1.0.49와 같음) |
| `design` | `aaea364` (파일은 1.0.49와 같음) |
| `video-covers` | `4d03ca8` (파일은 1.0.49와 같음) |
| `sheets` | 없음: 여기서 새로 써서 플러그인에는 영수증이 없음. `variants/<product>/lit-xlsx` 에디션마다 `receipts/variants-<product>-lit-xlsx.sha256` 영수증이 따로 있음. LitClaude에 이쪽을 가리키는 같은 이름의 `lit-xlsx` 스텁이 있음 |
| `3dscenes` | 없음: 여기서 새로 써서 플러그인에는 영수증이 없음. `variants/<product>/<id>` 에디션마다 `receipts/variants-<product>-<id>.sha256` 영수증이 따로 있음 |

</details>

### `variants/`의 에디션

다른 여섯 제품은 스킬을 옮기기 전까지 같은 아홉 스킬을 자기 하네스에 맞게 다시 쓴 에디션을 갖고 있었습니다. 저장소를
탱크 하나로, 하네스를 헤더 하나에서 갈라져 나가는 가지로 생각하면 쉽습니다. Claude Code 가지는 패밀리를 통째로 받아 가고,
나머지 가지는 각자 에디션에서 폴더 하나씩만 받아 갑니다.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/schematic/editions-manifold.ko.dark.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/schematic/editions-manifold.ko.png">
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/schematic/editions-manifold-loop.ko.dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/schematic/editions-manifold-loop.ko.webp">
    <img src="docs/assets/schematic/editions-manifold-loop.ko.webp" width="900" alt="매니폴드 아이소메트릭 단면도: 여섯 패밀리가 담긴 wjgoarxiv-skills 저장소 탱크가 수직 헤더로 이어지고, 헤더에서 밸브 달린 가지 일곱 개가 나간다. 맨 위의 굵은 빨간 가지는 Claude Code(패밀리 플러그인 통째로)이고, 아래 여섯 가지는 Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI, Hermes Agent로 각자 variants 폴더 하나를 받는다.">
  </picture>
</p>

에디션은 처음에 `variants/<product>/<id>/` 아래로 아무것도 안 바꾼 채 들어왔습니다. 그 제품이 마지막으로 배포한 커밋에서
바이트 단위로 그대로 복사했고, 제품마다 영수증을 하나씩 `receipts/variants-<product>.sha256`에 남겼습니다. 그다음 제품마다
커밋을 하나씩 더 해서 폴더가 혼자 돌아가게 만들었고, 무엇을 왜 바꿨는지는 `variants/<product>/CHANGES.md`에 적어 두었습니다.
lit-xlsx는 나중에 이 저장소에서 왔습니다. 제품마다 복사본의 영수증이 `receipts/variants-<product>-lit-xlsx.sha256`에 따로
있고, 손본 커밋도 따로 있습니다.

<details>
<summary>에디션마다 복사해 온 제품 커밋</summary>

| 폴더 | 하네스 | 복사한 곳 |
| --- | --- | --- |
| `variants/litcodex/` | Codex CLI | LitCodex `b82ad1c` (1.0.38과 skills lock), `plugins/litcodex/skills/<id>/` |
| `variants/litopencode/` | OpenCode | LitOpenCode `dc56845` (1.0.43과 skills lock), `skills/<id>/` |
| `variants/litgrok/` | Grok Build | LitGrok `8fd2c96` (1.0.34와 skills lock), `.grok/skills/<id>/` |
| `variants/litgravity/` | Antigravity CLI | LitGravity `9f2533c` (0.1.8과 skills lock), `plugin/skills/<id>/` |
| `variants/litmuse/` | Muse Code | LitMuse `e966b07` (0.1.11과 skills lock), `plugin/skills/<id>/` |
| `variants/lithermes/` | Hermes Agent | LitHermes `a2466f2` (1.0.39와 skills lock), `packages/lithermes-installer/assets/lithermes-plugin/skills/<id>/` |

</details>

<details>
<summary>그 커밋에서 바뀐 것과 남은 것</summary>

- **에디션이 기대던 것:** 제품 안에 있을 때 각 에디션은 폴더 하나만 설치해서는 따라오지 않는 것들에 기댔습니다.
  런타임 명령, 환경 변수, 훅과 완료 관문, doctor 항목, 에이전트 정의, 그리고 이웃 스킬이나 제품 공용 `lib/`, `vendor/`
  폴더에 있는 파일들입니다.
- **바뀐 것:** 읽는 파일은 폴더 안으로 복사하고, 제품 명령은 폴더 안의 스크립트로 바꾸고, 폴더 밖으로 나가는 경로는 전부
  없앴습니다.
- **남은 것:** 절차, 참고 자료, 엔진, QA 게이트는 그대로 두었습니다. Codex 에디션만 LitCodex 플러그인 내부를 돌리던
  테스트를 뺐습니다.
- **일부러 남긴 내부 이름:** 측정해 둔 기댓값이나 저장된 파일이 그 이름에 기대고 있어서입니다. `litfamily.*` 같은 스키마
  id와 제품 접두사가 붙은 id, 견본 커버 레시피의 브랜드 단어, 그리고 Codex 에디션 스크립트의 `LITCODEX_*` 설정값과 오류
  코드가 그렇습니다.
- **해시로 고정한 외부 자료**(frontend-ui-ux의 `references/_canonical-corpus/` 등)는 받은 그대로 두므로, 그 안에 다른
  코딩 에이전트 이름이 나올 수도 있습니다.

</details>

## 업데이트와 제거

LitFamily 제품이 있으면 제품의 명령으로 업데이트하고 제거합니다(`litcodex` 자리에 쓰는 제품의 이름을 넣습니다).

```bash
npx @litfamily/litcodex extensions update --all
npx @litfamily/litcodex extensions remove lit-pptx
```

둘 다 할 일을 보여 주고 y/N으로 물은 뒤에만 바꿉니다.
`update`는 설치된 스킬 가운데 파일이 바뀐 것을 다시 설치합니다. LitOpenCode와 LitGravity에서는 `--all`을 뺍니다.
LitOpenCode의 `--all`은 설치하지 않은 스킬이 하나라도 있으면 멈추기 때문입니다. `remove`는 복사본을 하네스의
`extension-backups/`로 옮길 뿐 아무것도 지우지 않습니다. LitClaude에서는 패밀리 플러그인에 `claude plugin uninstall`을
실행합니다.

제품이 없으면 업데이트는 같은 줄을 다시 돌리면 되고, 복사본을 없앨 때는 대개 옆으로 옮기므로 없앤 복사본은 백업 폴더에 남아 있습니다.
Claude Code와 Grok Build는 각자의 명령으로 업데이트하고, Hermes Agent는 한 줄을 더 돌려 제거합니다. 세 가지 모두 표 아래에
있습니다.

| 하네스 | 업데이트 | 제거 |
| --- | --- | --- |
| Claude Code | 마켓플레이스를 새로 받고 패밀리를 업데이트 | `claude plugin uninstall decks@wjgoarxiv-skills` |
| Codex CLI | 클론을 pull한 뒤 네 줄을 다시 | 옆으로 옮기는 줄만 |
| OpenCode | 네 줄을 다시 | 둘째 줄. 그러면 `litopencode install`이 안내 폴더를 다시 놓아 줌 |
| Grok Build | pull, 센 복사본 수만큼 제거, 다시 설치 | `grok plugin uninstall lit-pptx`. 원본은 클론에 남음 |
| Muse Code | 세 줄을 다시 | 둘째 줄 뒤 `muse skills uninstall lit-pptx` |
| Antigravity CLI | 같은 줄을 다시 | 둘째 줄만 |
| Hermes Agent | 클론을 pull한 뒤 같은 줄을 다시 붙여 넣기 | 첫 줄을 붙여 넣고 아래 제거 줄 |

그다음에는 그 하네스의 **설치 뒤** 줄대로 다시 시작합니다(Claude Code는 `/reload-plugins`). Grok Build, Muse Code, Hermes
Agent는 다시 시작할 필요가 없습니다.

<details>
<summary>Claude Code와 Grok Build의 업데이트 명령, Hermes Agent의 제거 명령</summary>

**Claude Code.** 두 줄을 이 순서대로 돌립니다. 첫 줄이 마켓플레이스를 새로 받고, 둘째 줄이 받은 내용과 플러그인 버전을
비교합니다. Claude Code는 버전이 바뀌었을 때만 새 복사본을 설치하고, 새 복사본은 `/reload-plugins` 뒤에 불려 옵니다.

```bash
claude plugin marketplace update wjgoarxiv-skills
claude plugin update decks@wjgoarxiv-skills
```

**Grok Build.** 같은 폴더를 다시 설치하면 `already installed`로 멈추므로, 첫 확인에서 센 복사본 수만큼 제거합니다. 아무
폴더에서나 실행하세요:

```bash
git -C "<path to your wjgoarxiv-skills clone>" pull
grok plugin uninstall lit-pptx
grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/lit-pptx" --trust
```

**Hermes Agent.** 복사본을 없애려면 Hermes 첫 줄을 붙여 넣고 이 줄을 이어서 돌리세요. 폴더를 백업으로 옮길 뿐 아무것도
지우지 않습니다:

```bash
[ -e "$H/skills/${ID:?}" ] && mkdir -p "$H/extension-backups" && B=$(mktemp -d "$H/extension-backups/$(date +%Y%m%d-%H%M%S)-XXXX") && mv "$H/skills/$ID" "$B/" && echo "moved aside: $B/$ID"
```

</details>

- **Antigravity CLI:** 업데이트하면 옛 복사본은 새 날짜별 백업으로 옮겨지고 영수증은 새로 쓰입니다. 필요 없어진 백업은
  `~/.gemini/extension-backups/`에서 직접 정리하면 됩니다.

> [!WARNING]
> Muse Code에서 업데이트할 때 `--force`와 `muse skills update lit-pptx`는 쓰지 마세요. 둘 다 새 에디션에서 빠진 파일을 그대로
> 남깁니다.

## 문제 해결과 자주 묻는 질문

**LitFamily 제품이 꼭 있어야 하나요?** 아닙니다. 패밀리 플러그인은 LitFamily 제품이 하나도 없어도 동작합니다. 제품이 있으면
그 라우팅이 이름으로 옮겨 간 스킬을 찾아갑니다.

**스킬 이름에 왜 `lit-`이 남아 있나요?** 접두사는 스킬이 어디서 왔는지 달아 둔 이름표라서, lit이라는 이름의 무언가를 따로
설치할 필요는 없습니다. 각 제품 스텁이 같은 id를 써야 라우팅이 옮겨 간 스킬을 찾고, 여기서 이름을 바꾸면 그 연결이 끊기며
복사본이 원본과 같다는 걸 증명하는 영수증도 더는 맞지 않게 됩니다.

**하네스가 엉뚱한 복사본을 불러와요.** 이름이 같은 스킬이 둘이면 부딪치고 하네스는 말없이 하나만 남깁니다. 그 하네스의
살펴보기 줄을 돌리고 다른 폴더를 옆으로 옮기세요.

**영상 스킬이 없는 Stop 훅 얘기를 해요.** video-covers 0.1.1부터 플러그인에 들어 있습니다. 플러그인을 업데이트하고
(`claude plugin marketplace update` 다음 `claude plugin update video-covers@wjgoarxiv-skills`)
[LitClaude 밖에서 영상 스킬 쓰기](#video-covers)를 보세요.

## 참고 자료

여기부터는 저장소를 관리하는 사람을 위한 내용이라, 처음 쓰는 분은 건너뛰어도 됩니다. 긴 목록은
[docs/reference_ko-KR.md](docs/reference_ko-KR.md)에 있습니다.

| 주제 | 위치 |
| --- | --- |
| 저장소 구성 | [docs/reference_ko-KR.md › 저장소 구성](docs/reference_ko-KR.md#저장소-구성) |
| 패밀리 플러그인이 스킬 말고 담고 있는 것 | [docs/reference_ko-KR.md › 패밀리마다 담긴 것](docs/reference_ko-KR.md#패밀리마다-담긴-것) |
| 이 저장소의 규칙 | [docs/reference_ko-KR.md › 이 저장소의 규칙](docs/reference_ko-KR.md#이-저장소의-규칙) |
| 옮긴 뒤 고친 파일 | [옮긴 뒤 고친 파일](#옮긴-뒤-고친-파일) |
| `npm test`가 확인하는 것 | [확인](#확인) |

### 옮긴 뒤 고친 파일

옮겨 온 파일은 받은 그대로 두고, 아래 세 가지 수정만 합니다. 첫째는 제품이 나중에 없앤 LitFamily 제품 명령을 실행하라고
사용자(또는 모델)에게 말하는 줄입니다. 그런 줄은 설치된 플러그인이 혼자 실행할 수 있는 명령으로 바꾸고 파일의 나머지는
건드리지 않습니다. 둘째는 옮긴 뒤 LitClaude가 같은 파일에서 고친 버그입니다. 그 수정은 바이트 그대로 가져와서 두 사본이
같게 유지됩니다. 셋째는 이 저장소에서 한 변경입니다. lit-typographic-motion과 readme-studio는 LitClaude 1.0.50에서
빠졌으므로 이제 이들과 다른 패밀리 스킬은 이 저장소에서 고칩니다. 수정마다 그 수정이 들어간 버전을 함께 적습니다.

<details>
<summary>패밀리별로 고친 파일</summary>

고친 파일도 영수증 행을 그대로 두되, 첫 칸에 지금의 sha256을 적고 넷째 칸에
`edited-from:<sha256 of the unchanged copy>`(원래 복사본의 sha256)를 붙입니다. `npm test`는 둘 다 확인하고, 고친 파일이 모두 영어 README의 같은 목록에
올라 있는지도 확인합니다. 캐시 경로는 그대로라서, 예전 제품 릴리스가 설치해 둔 런타임을 다시 씁니다.

`video-covers` (LitClaude 1.0.50에서 `litclaude-ai motion-runtime`과 모션 doctor 줄이 빠짐):
- `skills/lit-typographic-motion/engine/node/runtime.mjs`: BLOCKED 14·15 메시지, status, doctor가 모두 출력하는
  `INSTALL_COMMAND`가 `node "<absolute skill dir>/scripts/motion-runtime.mjs" install`입니다.
- `skills/lit-typographic-motion/engine/node/stage-serve.mjs`: 스테이지 글꼴 BLOCKED 메시지 두 개가 이 명령을 출력합니다.
- `skills/lit-typographic-motion/scripts/motion-runtime.mjs`: 사용법 안내가 스크립트 자신을 가리킵니다.
- `skills/lit-typographic-motion/SKILL.md`: exit 14 행.
- `skills/lit-typographic-motion/references/runtime.md`: 설치 표, 미리 받기 절(미리 받기, doctor, status를 스크립트로),
  exit 14 행, 오디오 경고.
- `skills/lit-typographic-motion/engine/audio/beat_grid.py`, `skills/lit-typographic-motion/fonts/manifest.json`,
  `skills/lit-typographic-motion/engine/models/word-timing.json`, `skills/lit-typographic-motion/engine/THIRD_PARTY_NOTICES`:
  설치 프로그램을 가리키는 줄.

`engine/package.json`과 `engine/audio/requirements.lock`에는 옛 명령이 일부러 남아 있습니다. 이 두 파일의 바이트가 캐시
폴더 이름(`node-<lockdigest>-...`, `audio-<digest>`)에 해시로 들어가서, 고치면 이미 받아 둔 캐시를 모두 버리게 됩니다.

`video-covers` 0.1.2 (여기서 한 변경, LitClaude에는 이제 영상 스킬이 없음):
- `skills/lit-typographic-motion/engine/node/pipeline.mjs`, `skills/lit-typographic-motion/engine/node/stage.mjs`:
  두 렌더 경로 모두 인코딩된 영상에 `engine/node/film-qa.mjs`(여기서 새로 쓴 파일, 영수증 행 없음)를 돌리고, 그 결과를
  WARN만 내는 규칙(FILM-CUTS, FILM-FREEZE, FILM-BLACK, SOUND-TRUEPEAK, SOUND-SHORTTERM, SOUND-DC)으로 게이트 보고서에
  더합니다.
- `skills/lit-typographic-motion/references/craft-loop.md`: 그 규칙들의 게이트 표 두 행.

`video-covers` 0.1.3 (여기서 한 변경):
- `skills/lit-typographic-motion/engine/node/stage.mjs`, `skills/lit-typographic-motion/engine/node/stage-capture.mjs`,
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: 스테이지 경로가 마스터 프레임마다 서브프레임 캡처를 선형광에서
  평균해 그립니다(모션 블러, `engine/node/blend.mjs`는 여기서 새로 쓴 파일, 영수증 행 없음). 결정성 재생도 같은 서브프레임을
  씁니다. 셔터는 컷을 넘지 않습니다. 서브프레임이 자기 샷 안에 머무르므로 하드 컷이 반반 섞인 프레임으로 번지지 않습니다.
- `skills/lit-typographic-motion/engine/node/styles.mjs`: 디자인 질문이 요청에 적는 `Style: paper`가 이제 paper 스타일을 가리킵니다.
  그래서 앞 영상이 남긴 하우스 스타일이 사용자의 선택을 덮어쓰지 않습니다.
- `skills/lit-typographic-motion/engine/core/constants.mjs`: `STAGE_BLUR`(샘플 16개, 셔터 0.45, 최대 32개). 시네마틱
  영상에서만 기본으로 켜지고, 다른 영상은 `motionBlur`로 켭니다.
- `skills/lit-typographic-motion/engine/node/treatment.mjs`: 선택 필드 `motionBlur`와 그 범위, 그리고 숫자로 적는 샷 시트(`shots[]`,
  샷마다 문구 최대 두 줄)를 갖춘 `cinematic` 레지스터.
- `skills/lit-typographic-motion/engine/node/stage-qa.mjs`: 시네마틱 영상에서는 `TEXT-LABELS`와 `RICH-FILL`이 N/A입니다. 섬광 검사를
  포함한 나머지 규칙은 전과 같이 돕니다.
- `skills/lit-typographic-motion/engine/node/scaffold.mjs`, `skills/lit-typographic-motion/engine/node/stage-serve.mjs`: 3D 스캐폴드가
  뎁스 키트(`engine/stage/depth-kit.js`, `engine/stage/depth-math.js`, 여기서 새로 쓴 파일, 영수증 행 없음)를 불러옵니다.
  피사계 심도, 렌즈와 색온도 도우미, 캐릭터 리그, 닫힌 식의 스프링과 점프가 들어 있습니다. 키트는 `/lit/depth-kit.js`로 제공되고,
  카메라와 조명은 샷 시트에서 정합니다.
- `skills/lit-typographic-motion/engine/node/look.mjs`, `skills/lit-typographic-motion/engine/node/done.mjs`: 룩 라운드에 블라인드 비평가의
  메모를 담을 수 있고, 메모마다 답이 있어야 합니다. 시네마틱 영상에는 그런 라운드가 세 번 필요합니다.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/treatment.md`,
  `skills/lit-typographic-motion/references/studio.md`, `skills/lit-typographic-motion/references/look.md`,
  `skills/lit-typographic-motion/references/depth.md`: 레지스터, 필드, 비평가, 뎁스 키트 설명.

`sheets` 0.1.0:
- 플러그인 전체(새로 씀, 영수증 파일 없음, Claude Code 전용): `skills/lit-xlsx/`와 `lib/` 아래의 자체 Python 런타임.
  `skills/lit-xlsx/NOTICE`에 기법을 빌려 온 Apache-2.0 스킬들을 밝혀 두었습니다.

`3dscenes` 0.1.0:
- 플러그인 전체(새로 씀, 영수증 파일 없음): `skills/3d-*/` 아래 스킬 일곱 개와 `lib/` 아래 공용 런타임.
  `ATTRIBUTION.md`에 방법을 다시 써 온 허용 라이선스 프로젝트들을 밝혀 두었습니다.

`video-covers` 0.1.12:
- `skills/lit-typographic-motion/engine/node/look.mjs`, `engine/node/done.mjs`, `references/look.md`: 맹검 critic
  라운드에 `verdict`(recapture, rebuild, fix, ship)를 적을 수 있고, 2라운드부터는 이름표 없는 두 렌더 중 critic이 고른
  쪽을 `pair`로 기록합니다. 둘 다 선택 항목이고 모든 영상에 쓸 수 있습니다. critic이 새 라운드를 고르지 않았거나 마지막
  판정이 rebuild 또는 recapture이면 답변에 남는 미해결 항목이 되고, 끝난 영상을 붙잡지는 않습니다.

`video-covers` 0.1.23(기법 출처는 여기서 쓴 `skills/video-review/NOTICE`와
`skills/lit-typographic-motion/NOTICE-methods`):
- `skills/lit-typographic-motion/engine/node/film-qa.mjs`(여기서 씀): `FILM-STREAM`, `SOUND-INTEGRATED`, `FILM-PACE`,
  `SOUND-SYNC`가 완성 파일을 다시 읽어 확인합니다. 넷 모두 경고만 합니다.
- `engine/node/pipeline.mjs`, `engine/node/stage.mjs`(옮긴 뒤 고침): ffprobe, 소리 모드, 큐 파일, 이벤트 스템을 영상
  검사에 넘깁니다. `references/look.md`, `skills/lit-typographic-motion/references/sound.md`(옮긴 뒤 고침): 6번, 8번 질문과 소리 설명이 그 줄을
  가리킵니다.
- `skills/lit-typographic-motion/engine/node/rehearse.mjs`(여기서 씀), `skills/lit-typographic-motion/scripts/motion.mjs`
  (옮긴 뒤 고침): `motion.mjs rehearse`가 보드 전에 문구를 계획된 시각에 놓아 보고, 읽기 하한보다 짧은 줄을 짚고, 글자만
  나오는 페이지를 씁니다. `engine/node/look.mjs`, `SKILL.md`(옮긴 뒤 고침): 룩 1라운드에 그 리허설이 있어야 합니다.
- `skills/lit-typographic-motion/engine/node/stills.mjs`(옮긴 뒤 고침): 보드와 최종 렌더가 도입부만 담은 16프레임짜리
  `stills/first-look.png`도 씁니다. `engine/node/look.mjs`, `references/look.md`, `references/studio.md`, `SKILL.md`(옮긴 뒤
  고침): 룩 1라운드가 그 시트만 본 맹검 독자의 한 문장을 `firstLook`으로 남깁니다.
- `skills/lit-typographic-motion/engine/node/score.mjs`, `skills/lit-typographic-motion/engine/node/sound.mjs`,
  `engine/node/treatment.mjs`, `references/sound.md`, `references/treatment.md`(옮긴 뒤 고침): 이벤트에 `pan: [[t, x], ...]`를
  달면 그 소리가 화면 속 물체를 따라 좌우로 움직이고, `sound-cues.json`에 `panPath`가 남습니다.
- `skills/lit-typographic-motion/engine/stage/stage-kit.js`, `skills/lit-typographic-motion/engine/node/gallery.mjs`,
  `engine/node/styles.mjs`, `scripts/motion.mjs`, `references/stage.md`(옮긴 뒤 고침): 두 레이어 사이 전환 `orderReveal`,
  `blockCut`, `seamSplit`와 `motion.mjs styles --transitions` 보드. `engine/node/stage-lint.mjs`(여기서 씀)가 페이지가 부르는
  전환을 적고, `stage-recipes/pixel-handoff/`가 `blockCut`을 씁니다.

`video-covers` 0.1.22:
- `skills/lit-typographic-motion/fonts/licences/Apache-2.0.txt`(새 파일, 여기서 씀): Meslo 폰트에 딸린 Apache-2.0
  원문으로, 고정된 `cfc7749b…` 파일과 바이트가 같습니다. `fonts/manifest.json`과 `engine/node/runtime.mjs`(옮긴 뒤
  고침)는 이 파일을 내려받지 않고 스킬 안에서 복사합니다. Claude 앱을 비롯한 일부 샌드박스에서는 www.apache.org가
  403을 내기 때문입니다.
- `scripts/motion-runtime.mjs`(옮긴 뒤 고침): `HTTPS_PROXY`가 있으면 `install`이 `NODE_USE_ENV_PROXY=1`을 켜고 자신을
  다시 실행합니다. 그래서 Node의 내려받기가 프록시를 거칩니다.
- `SKILL.md`(옮긴 뒤 고침): Claude 앱에서 exit 14가 나면 채팅의 샌드박스가 유일한 셸이므로, 세션 밖 터미널을 요구하지
  않고 그 자리에서 설치를 실행합니다.

`video-covers` 0.1.21:
- `lib/motion-render-gate.mjs`(옮긴 뒤 고침): `node <path>/motion.mjs <subcommand>` 호출만 렌더로 칩니다. CLI 이름이
  들어 있을 뿐인 echo, heredoc, grep은 더 이상 완료 검사를 켜서 턴을 붙잡지 않습니다. 세션 기록 파일이 디스크에 없으면
  (Claude 앱에는 없습니다) 스틸을 하나도 열지 않았다고 판정하지 않고 그 검사만 건너뜁니다. 그래서 앱에서 끝난 영상이
  더 이상 막히지 않습니다.

`video-covers` 0.1.20:
- `skills/lit-strobe-reel/SKILL.md`(여기서 작성, 영수증 행 없음): Claude 앱이 지키는 1024자 한도 안으로 설명을 줄였습니다.
  기본값을 720p로 적고 작법 단어 세 개를 뺐습니다. 스킬 동작은 그대로입니다.

`video-covers` 0.1.19:
- `skills/lit-strobe-reel/SKILL.md`(여기서 씀, 영수증 줄 없음): "A quiet film" 절에 6번째 단계가 생겼습니다. 통과한
  영상 두 편에서 얻은 교훈입니다. 사용자의 음원이 없으면 샷의 비트 목록으로 스크립트를 써서 음악을 만듭니다. 밤 장면은
  어둡게 둡니다. 카메라는 대상이 늘어선 방향으로 두고, 초안 스틸을 먼저 확인합니다. 그리고 실제 Blender plate를 씁니다.
  블라인드 테스트에서 2D 페이지로는 이 느낌이 나지 않았기 때문입니다.

`video-covers` 0.1.18:
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): 영상보다 긴 `track`은 이제 마지막 50 ms 동안 소리를 줄여서
  끝에 딸깍 소리가 나지 않습니다. 모노와 스테레오를 모두 받고, 일부 오디오 프로그램이 쓰는 확장 헤더의 16비트 wav도
  읽습니다. 헤더가 깨졌거나 채널이 셋 이상이면 그 원인을 이름으로 밝히고 거절합니다. `soften()`은 장면이 바꿔 둔 투명도와 상관없이
  온전히 그리고, `phase()`는 음수 지연에 그림을 내지 않습니다. 팩의 장면 코드가 엔진이 페이지에 넣는 이름(`soften`,
  `phase`와 다른 도우미)을 선언하면 그 이름을 적고 거절합니다.

`video-covers` 0.1.17:
- `skills/lit-typographic-motion/references/look.md`: 사용자가 준 레퍼런스 프레임이 있으면 3번 질문에서 그 프레임을 Read로 열어
  콘택트 시트와 나란히 비교합니다. 레퍼런스가 없어 상상한 런치 영상과 비교할 때는 그렇다고 적습니다. 질문 목록은
  lit-strobe-reel이 관리하는 생성 영상 티 목록(banned list)으로 연결됩니다.
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): 카메라 흔들림이 기본으로 손에 든 카메라처럼 부드럽게
  움직입니다(블라인드 테스트 6회 모두 승리, 예전 흔들림은 `shake: "white"`). `nightglass`는 이제 나트륨등 조명 아래의 밤입니다.
  푸른 기가 도는 검정, 옅고 차가운 초록, 호박색 불빛 하나, 더 옅은 안개와 손때 묻은 표면으로 바뀌었습니다(예전 nightglass와의
  블라인드 테스트 6회 모두 승리). 조용한 영상을 위해 글자는 선명하게 두고 그림만 흐리는 `soften()`, 영상의 소리로 스코프 그림을
  그리는 `phase()`, 엔진 사운드 대신 내 음원을 쓰는 `film.json`의 `track`이 생겼습니다. 그 밖에 선택 항목 `finish: "cause"`,
  `motif`와 `rule`을 적는 버전 2 영상, `refs` 슬롯과 `--refs`, 블록마다 세 순간을 보여 주는 시트, `references/banned.md`가
  생겼습니다.

`video-covers` 0.1.16:
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): 모든 룩의 기본 테두리가 `grain`입니다(장면이 화면을 채우고 작은
  표시 하나만 남습니다). `rack`, `corners`, `hud`는 영상이 직접 지정할 때 쓰입니다. stage 팩이 촬영 샷 아래에 그리던 단어
  태그와 레벨 막대는 `film.json`에 `captions`를 true로 적을 때만 나옵니다.

`video-covers` 0.1.15:
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): `engine/hw.py`의 `env(name, strength, turn)`이 Blender에 들어
  있는 HDRI 하나로 샷을 비춥니다. 금속과 유리에 비칠 장소가 생기고, 카메라에는 여전히 룩의 하늘이 보입니다.

`video-covers` 0.1.14:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage-qa.mjs`,
  `skills/lit-typographic-motion/engine/stage/qa.js`: stage 영상이 `typeLane: "expressive"`를 선언할 수 있습니다. 그러면
  고정 텍스트 규칙(title-safe, 겹침, 영역, 대비, 읽는 시간, 글자 크기 단계)은 N/A가 되고 `TEXT-LEGIBLE`이 대신 돕니다.
  `copy.lines`의 줄마다 온전히 보이고, 짧은 변의 2.4% 이상 크기에 대비 4.5:1 이상인 구간이 엔진의 읽는 시간만큼 있어야
  합니다. 섬광 검사, 다른 게이트 숫자, 선언하지 않은 영상은 그대로입니다.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/studio.md`,
  `skills/lit-typographic-motion/references/stage.md`: type lane 설명과 stage 예시 안내.
- `skills/lit-typographic-motion/stage-recipes/`와 `engine/node/stage-lint.mjs`(여기서 씀, 영수증 줄 없음): 완성된 stage
  페이지 네 개(써지는 선, 합이 1인 교차 디졸브를 쓰는 종이 오리기, 거리에 따라 blur가 커지는 깊이 장면, 장면 안의 글자)와,
  균일한 stagger, 합이 1을 넘는 교차 페이드, 모든 층에 같은 blur를 알려 주는 점검 도구입니다. 게이트는 아닙니다.
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): `references/film-grammar.md`는 영상 종류별로 잰 범위,
  `references/plate-composition.md`는 plate 19장에서 읽은 구도 규칙, `engine/plate-check.mjs`는 plate의 피사체 비율,
  닿은 변, 검은 영역 비율을 알려 줍니다.

`video-covers` 0.1.13:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `skills/lit-typographic-motion/engine/node/stage.mjs`,
  `skills/lit-typographic-motion/engine/node/stage-capture.mjs`,
  `skills/lit-typographic-motion/engine/node/frame-worker.mjs`: stage 영상에 선택 항목 `post`(halation, ca, grain)를
  적을 수 있습니다. 적지 않으면 꺼져 있습니다. kit은 `engine/node/film-post.mjs`(여기서 씀, 영수증 줄 없음)에서 sub-frame을
  합친 뒤에 돌아가므로 grain의 양이 그대로 남고, 프레임 번호로 seed를 정합니다. `film.mp4`에만 들어갑니다.
  `engine/node/film-qa.mjs`에는 경고만 내는 `FILM-GRAIN` 줄이 생겼습니다.
- `skills/lit-typographic-motion/references/treatment.md`, `skills/lit-typographic-motion/references/stage.md`,
  `skills/lit-typographic-motion/references/engine-contract.md`,
  `skills/lit-typographic-motion/references/craft-loop.md`: `post` 항목, 돌아가는 위치, 파일 크기에 드는 비용.
- `skills/lit-strobe-reel/`(여기서 씀, 영수증 줄 없음): 영상에 `size`를 적을 수 있습니다(16:9, 너비 640부터 3840, 적지
  않으면 1280x720). `engine/motion.mjs`는 어떤 mp4든 정지 구간, 컷, 컷 리듬, 밝기 변화를 재고 영상의 beat map과
  대조합니다. `references/motion-baseline.md`에 지금까지 만든 영상의 수치가 있습니다.
- `skills/agentvfx/web-bindings/`(여기서 씀, 영수증 줄 없음. 복사해 온 agentvfx 파일은 그대로): `export-web`으로 내보낸
  효과에 포인터, 스크롤, 섹션 입력을 연결합니다.
- `skills/readme-studio/compositions/`(여기서 씀, 영수증 줄 없음. 옮겨 온 readme-studio 파일은 그대로): world 파일에서
  팔레트를 읽는 커버 컴포지션 다섯 가지이고, 그중 하나는 움직이는 SVG입니다.

`video-covers` 0.1.11:
- `skills/lit-strobe-reel/engine/frame.mjs`, `engine/reel.html`, `engine/check.mjs`: 화면 전체를 쓰는 테두리 세 가지
  (`grain`, `rule`, `plate`)를 넣었습니다. 글자는 두 줄까지만 쓰고 미터는 없습니다. 룩은 아직 지금 테두리를 그대로 쓰고,
  새 테두리는 영상의 `frame` 설정으로 고릅니다.
- `skills/lit-strobe-reel/engine/stage.py`, `engine/hw.py`: 카메라 경로는 기본 50mm 렌즈를 40-85mm 안에서 쓰고, 처음과
  끝을 잠깐 멈추며 더 천천히 움직입니다. 조명 리그 네 가지(`lights`)와 낡은 표면 재질(`worn`)을 넣었고, stage 팩의
  플래터 샷이 이를 씁니다.
- `skills/lit-strobe-reel/SKILL.md`: 전체 렌더 전에 대표 장면 한 장을 확인하는 단계와 "Shot craft" 절을 넣었습니다.

`video-covers` 0.1.10:
- `skills/lit-typographic-motion/engine/node/treatment.mjs`, `references/treatment.md`, `SKILL.md`: 모든 트리트먼트에
  주제를 대신하는 이미지 하나인 `motif`를 적습니다. 설명형(explainer)이 아닌 영상에서는 요청의 단어를 되풀이하거나 자기 샷에
  보이는 것을 그대로 말하는 지어낸 자막, 요청의 단어를 되풀이하는 월드 라벨을 검사에서 걸러 냅니다.
- `skills/lit-strobe-reel/engine/check.mjs`, `engine/copy.mjs`, `SKILL.md`: `film.json`에 `request`와 `motif`를 적고,
  요청이 있으면 화면에 그리는 글자가 요청의 단어를 되풀이할 수 없습니다(따옴표로 묶은 단어는 예외). 룩 예시 영상 네 편은
  모티프를 적고 카운트다운 블록을 뺐습니다.

`video-covers` 0.1.9:
- `skills/lit-strobe-reel/looks/`, `engine/check.mjs`: 룩 다섯 가지(`poster`, `dawn`, `nightglass`, `blueprint`,
  `acidscan`)와 영상 설정 `look`, `type`, `grid`, `bpm`, `strobe`, `post`, `frame`, `labels`, `layout`을 넣었습니다.
  템포가 프레임 레이트를 정하고, 함께 든 글꼴은 `lit-typographic-motion/fonts/`에서 읽습니다. 기존 영상은 `poster`, 150 bpm으로
  읽혀 길이가 그대로입니다.
- `skills/lit-strobe-reel/engine/post.mjs`, `frame.mjs`, `blocks.mjs`, `reel.html`: 영상 전체에 걸리는 질감과 한 색 틴트,
  시드가 고르는 코어 블록 레이아웃 네 가지, 영상의 소리로 움직이는 프레임 층(rack, corners, HUD).
- `skills/lit-strobe-reel/engine/stage.py`, `engine/hw.py`: Blender 샷용 카메라 경로(orbit, push, crane, fly)와 모션 블러,
  룩별 월드(안개, 발광, 와이어프레임, 점 구름).
- `skills/lit-strobe-reel/packs/stage/`와 새 룩마다 하나씩 예시 영상 네 편(`tune-wait-open`, `patch-gate-loop`,
  `wake-cross-arrive`, `set-read-keep`).
- `skills/video/SKILL.md`: 고르는 표를 영상의 쓰임별로 묶고, 룩 다섯 가지를 적었습니다.

`video-covers` 0.1.8:
- `skills/lit-strobe-reel/SKILL.md`: "A scene that makes its own strobe" 절을 새로 넣었습니다. 점멸할 이유를 화면 안에서
  찾고, 그 일정표 하나로 빛, 컷, 소리를 같이 움직이고, 렌더 전에 프레임 몇 장으로 먼저 확인하는 방법입니다.
- `skills/lit-strobe-reel/packs/train/`, `skills/lit-strobe-reel/films/wait-pass-gone/`: 그 방법의 예시. 지나가는 열차의
  창문이 점멸을 만듭니다.

`video-covers` 0.1.7:
- `skills/video/`(새로 씀, 영수증 줄 없음, Claude Code 전용): 영상 요청의 입구입니다. 요청을 읽고 lit-typographic-motion,
  lit-strobe-reel, agentvfx, readme-studio 가운데 하나를 골라 불러 줍니다.

`video-covers` 0.1.6:
- `skills/agentvfx/`(`SKILL.md`, `LICENSE`, `NOTICE`): agentvfx-plugin 커밋 `9377e19`(agentvfx 0.3.6)에서 바이트 그대로
  복사했고 영수증 줄이 있습니다. Claude Code 전용이며, 스킬은 npm에서 agentvfx 엔진을 불러 씁니다.

`video-covers` 0.1.5 (여기서 한 변경):
- `skills/lit-strobe-reel/engine/check.mjs`, `skills/lit-strobe-reel/make.mjs`: `film.json`의 `footage`는 이미 렌더한 폴더(앞
  영상의 `out/plates`)에서 샷의 프레임을 복사해 와서 Blender로 다시 렌더하지 않습니다. 같은 이름의 블록이 없는 샷은 푸티지로
  보고, 그 팩의 모든 영상이 그 샷을 씁니다.
- `skills/lit-strobe-reel/packs/glasses/`, `skills/lit-strobe-reel/films/two-glasses/`: 실사 같은 긴 샷 하나를 릴로 자르는
  팩과 그 예시 영상. `skills/lit-strobe-reel/SKILL.md`에 방법을 적었습니다.

`video-covers` 0.1.4 (여기서 한 변경):
- `skills/lit-strobe-reel/` (새로 쓴 스킬, 영수증 행 없음, Claude Code 전용): `film.json` 하나와 장면 블록 표, 검사 모드,
  Blender 샷 팩(`keys`, `transit`, `tape`, `stones`, `pads`)으로 만드는 브루탈리스트 타이포 스트로브 릴. 예시 영상 여섯 편이
  들어 있습니다. `kits/strobe-reel/`을 대신하며, 그 폴더는 지웠습니다.

`figures` 0.1.4 (여기서 고친 내용):
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: P-101B를 아래로 내리고 105번 라인이 헤더에 더 아래에서
  합류하게 해, 104번과 105번 라인에 번호가 들어갈 만큼 곧은 구간이 생겼습니다. FIC-101도 내려 신호선이 105번 분기점을
  피하고, 주입점 커넥터는 도면 영역 안에 들도록 왼쪽으로 2 mm 옮겼습니다.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: Shell 콜아웃을 왼쪽에 두어 지시선이 셸 입구 노즐과
  플랜지를 가로지르지 않습니다.

`figures` 0.1.3 (여기서 고친 내용):
- `skills/lit-schematic/scripts/lib/qa-core.mjs`: 도면의 의미를 보는 검사 네 가지를 넣었습니다. `LOOP.FINAL`은 출력이
  밸브, 펌프, 구동부 어디에도 닿지 않는 제어기를, `LOOP.SPARE`는 운전/대기 쌍 중 한 대만 제어하는 루프를,
  `NOZZLE.PAIRS`는 입구만 있고 출구가 없는 유체를, `FLOW.PANELS`는 같은 장치가 한 패널에서는 위로, 다른 패널에서는
  아래로 들어가는 그림을 FAIL로 처리합니다.
- `skills/lit-schematic/scripts/lib/sheet.mjs`: `FLOW.PANELS`에 쓰도록 스트림이 들어가고 나오는 장치를 기록하고,
  `zone(..., { fill })`로 영역을 점선 상자 대신 선 뒤의 음영으로 그릴 수 있게 했습니다.
- `skills/lit-schematic/examples/pid-dosing-skid/build.mjs`: FIC-101이 두 펌프를 모두 제어하고, 펌프마다 흡입·토출
  격리 밸브가 있습니다. 0-40 L/h에 맞게 오리피스를 Coriolis 유량계로 바꾸고, 교정 컬럼과 배압 밸브, 라인 번호를
  더했습니다(리비전 B).
- `skills/lit-schematic/examples/journal-adsorption-rig/build.mjs`: 두 패널 모두 컬럼을 하향류로 그립니다. 오븐은 음영
  영역, MS 벤트는 시료 스트림으로 바꿔 점선이 한 가지 뜻만 갖게 했고, 전송기 태그는 PT-101입니다.
- `skills/lit-schematic/examples/iso-heat-exchanger/scene.mjs`: 셸 측과 튜브 측 출구 노즐을 넣었습니다. 콜아웃을 양쪽에
  나눠 지시선이 열교환기를 가로지르지 않고, Shell 점은 닫힌 외피 위에 있습니다.
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/verification.md`,
  `skills/lit-schematic/references/kit-api.md`: 네 검사와 `zone` 음영 옵션.
- `skills/lit-diagram-drawer/scripts/visual-quality.mjs`: `SEQUENCE_UNANSWERED`는 뒤에 응답이 없는 시퀀스 요청을 FAIL로
  처리합니다(`data-async="true"`이면 예외). 라벨은 경계선에서 4 px 이상 떨어져야 합니다.
- `skills/lit-diagram-drawer/examples/01-service-architecture/after.html`: HTTPS 라벨이 신뢰 경계선에 닿지 않습니다.
- `skills/lit-diagram-drawer/examples/04-oauth-sequence/after.html`,
  `skills/lit-diagram-drawer/examples/04-oauth-sequence/brief.md`: PKCE 교환 전체를 메시지 여덟 개로 그리고, 요청마다
  응답이 있습니다.
- `skills/lit-diagram-drawer/SKILL.md`: 위 두 규칙.

`figures` 0.1.2 (여기서 고친 내용. Claude 앱에 올릴 수 있게 합니다):
- `lib/litclaude-scientific-visualization-doctor.js`: `bin/`에서 내용 그대로 옮겼습니다. 앱은 최상위 `bin/` 폴더가 있는
  플러그인을 받지 않고, 이 파일은 어느 폴더에 있든 `..`로 플러그인 루트를 찾습니다.
- `skills/lit-scientific-visualization/SKILL.md`: 4단계가 옮긴 자리의 doctor를 가리킵니다.

`figures` 0.1.1:
- `skills/lit-scientific-visualization/SKILL.md`: 프런트매터에서 `disable-model-invocation` 줄을 뺐습니다. 이제 측정 데이터
  플롯 요청에 Claude가 이 스킬을 불러올 수 있습니다. `/figures:lit-scientific-visualization`을 직접 입력해도 됩니다.

`figures` (LitClaude 1.0.50에서 `litclaude doctor`의 scientific-visualization doctor가 빠짐):
- `skills/lit-scientific-visualization/SKILL.md`: 4단계는 번들 doctor만 실행하고, 더는 `litclaude doctor`를 권하지 않습니다.

`design` (LitClaude 1.0.54의 버그 수정. LitClaude 풀 리퀘스트 #8과 WSL 보고에서 왔습니다):
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: 약 100 KB 페이지 스크립트를 stdin으로 드라이버에 넘깁니다
  (`eval --stdin`). base64 인자 하나로 넘기면 Linux에서는 `E2BIG`, Windows에서는 `ENAMETOOLONG`으로 실패했습니다.
- `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`: 반투명 색을 `getImageData`가 준 값 그대로 읽습니다. 알파로 한 번
  더 나누면 색이 부풀어서 틀린 대비 경고가 나왔습니다.
- `skills/browser-drive/scripts/capability-probe.mjs`: 입력을 넘기는 드라이버 호출은 stdin 파이프를 받습니다. Windows에서는
  `PATH`와 `PATHEXT`로 agent-browser를 찾고, npm `.cmd` 심을 따라가 실제 실행 파일을 쓰고, 출력을 임시 파일로 받아서
  데몬을 띄우는 호출이 시간 초과까지 기다리지 않습니다.

`design` 0.2.1 (여기서 고친 내용. `ui-direction`의 world가 포스터 크기 글자를 쓸 수 있게 합니다):
- `skills/frontend-ui-ux/scripts/design-lock.mjs`: lock이 스타일의 디스플레이 행간을 `type.moment_leading`으로 기록합니다.
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`와 `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`:
  `data-ui-moment`로 표시한 요소 안에서는 CF-102가 제목 행간을 그 기록값까지 받아들입니다. 그 밖에서는 기준이 그대로이고,
  0.2.1 이전에 쓴 lock은 전과 똑같이 동작합니다.

`design` 0.3.3 (여기서 고친 내용. Claude 앱에서 이 스킬이 선택되게 합니다):
- `skills/frontend-ui-ux/SKILL.md`: 설명에 이 스킬이 만드는 것과 사람들이 그것을 부르는 말(landing page, website, HTML
  page, dashboard, 랜딩 페이지, 웹사이트), 나머지를 맡는 형제 스킬을 적었습니다. 예전 한 줄 설명으로는 앱이 랜딩 페이지
  요청에 자체 내장 디자인 스킬을 골랐습니다.

`design` 0.3.2 (여기서 고친 내용. 페이지를 실제 레퍼런스와 나란히 비교합니다):
- `skills/frontend-ui-ux/SKILL.md`: 사용자가 모아 둔 레퍼런스 화면이 있으면 4단계에서 `scripts/ref-compare.mjs`(여기서 작성,
  영수증 행 없음)를 실행하고, `references/reference-compare.md`(여기서 작성)를 안내합니다.

`decks` 0.2.0 (여기서 고친 내용. 포스터 레이아웃 `poster-field`와 `poster-image`, 그리고 전용 게이트 검사):
- `skills/lit-pptx/scripts/compile-deck.js`, `skills/lit-pptx/scripts/lib/layout-resolver.js`,
  `skills/lit-pptx/scripts/lib/grid-resolver.js`, `skills/lit-pptx/scripts/lib/render-pack.js`: 두 레이아웃, 슬라이드
  높이의 20-35%에 맞춘 문장 크기, `scripts/lib/poster-scrim.js`(여기서 씀, 영수증 줄 없음)가 사진 위에서 잰 scrim.
- `skills/lit-pptx/scripts/qa_deck.py`, `skills/lit-pptx/scripts/deck_craft.py`,
  `skills/lit-pptx/scripts/craft_extras.py`: 포스터 슬라이드는 sparse 규칙 대신 `scripts/poster_checks.py`(여기서 씀,
  영수증 줄 없음. OF-121부터 OF-124)가 검사합니다. 다른 슬라이드는 모든 규칙이 그대로입니다.
- `skills/lit-pptx/SKILL.md`, `skills/lit-pptx/references/layout-families.md`,
  `skills/lit-pptx/references/authoring-guide.md`, `skills/lit-pptx/references/anti-slop-checklist.md`: 레이아웃,
  소스 문법, 네 가지 검사.

`documents`는 고칠 게 없고, `decks`도 런타임 때문에 고친 것은 없습니다. 오피스 런타임은 `lib/office-runtime.mjs`가 처음 쓸 때 스스로 설치하고, 그
`status`도 플러그인에서 돌아갑니다. `variants/`의 에디션들은 이미 혼자 돌아가도록 손봤고(각 `CHANGES.md` 참고), 제품이 없앤
명령을 가리키는 에디션은 없습니다.

</details>

### 확인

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

## 라이선스

루트의 `LICENSE`(MIT)는 저장소 자체의 파일, 곧 스크립트와 테스트와 문서에 적용됩니다. 패밀리 플러그인은 원래 파일이
따르던 라이선스를 `plugins/<family>/LICENSE`에 담고, `plugin.json`에 밝혀 두었습니다. 모든 플러그인이 MIT이고, `design`은 Apache-2.0을,
`video-covers`는 OFL-1.1과 Apache-2.0을 더합니다.

<details>
<summary>플러그인마다 밝힌 라이선스와 그 출처</summary>

| 플러그인 | 밝힌 라이선스 | 출처 |
| --- | --- | --- |
| `decks` | MIT | LitClaude 자체 파일 |
| `documents` | MIT | LitClaude 자체 파일 |
| `figures` | MIT | LitClaude 자체 파일. `vendor/` 아래 사본은 각자의 출처와 라이선스 파일을 그대로 지닙니다 |
| `design` | MIT AND Apache-2.0 | frontend-ui-ux의 `LICENSE`(MIT)와 `THIRD-PARTY-NOTICE.txt`가 디자인 데이터를, `references/_canonical-corpus/legal/`의 Apache-2.0 라이선스가 참고 코퍼스를 다룹니다 |
| `video-covers` | MIT AND OFL-1.1 AND Apache-2.0 | LitClaude 자체 파일, OFL 라이선스를 따르는 Pretendard 글꼴, Apache-2.0을 따르는 `skills/agentvfx/`(옆에 `LICENSE`와 `NOTICE`가 있음). Cinetic v3(MIT)에서 방법만 가져와 새로 쓴 기법의 출처는 `skills/video-review/NOTICE`와 `skills/lit-typographic-motion/NOTICE-methods`에 있음 |
| `sheets` | MIT | 여기서 새로 쓴 파일. `skills/lit-xlsx/NOTICE`가 기법을 빌려 온 Apache-2.0 스킬들을 밝히며, 그 글이나 코드는 옮기지 않았음 |
| `3dscenes` | MIT | 여기서 새로 쓴 파일. `ATTRIBUTION.md`가 방법을 다시 써 온 프로젝트들을 밝히며, 그 글이나 코드는 옮기지 않았음. 받아 온 에셋은 씬마다 `credits.md`에 자기 라이선스가 남음 |

</details>

Pretendard와 JetBrains Mono 글꼴은 수정하지 않은 채 각자의 OFL 라이선스 파일과 함께 들어 있습니다. `variants/`의
에디션은 제품이 스킬 폴더 안에 넣어 배포하던 라이선스와 글꼴 라이선스 파일을 그대로 갖고 있습니다. `docs/assets/`의
그림은 이 페이지를 위해 만든 것이고, 그 안의 글꼴은 렌더링된 픽셀로만 들어 있습니다.
