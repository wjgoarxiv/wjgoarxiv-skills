<p align="right"><a href="README.md">English</a> · <b>한국어</b></p>

<p align="center">
  <a href="docs/assets/cover/cover-dark.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/cover/poster-dark.webp">
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/cover/poster-light.webp">
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/cover/cover-dark.webp">
      <source media="(prefers-color-scheme: light)" srcset="docs/assets/cover/cover-light.webp">
      <img src="docs/assets/cover/cover-dark.webp" width="960" alt="스킬 스물네 개가 일곱 패밀리(발표자료, 문서, 그림, 디자인, 영상 커버, 엑셀, 3D)로 놓인 선반에서 한 번에 하나씩 선을 따라 일곱 코딩 에이전트(Claude Code, Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity, Hermes Agent) 중 하나로 설치되는 모습. 점선으로 그린 일곱 스킬은 Claude Code 전용이다.">
    </picture>
  </a>
</p>

<p align="center">
  <b>코딩 에이전트에게 파일을 부탁하면, 검사까지 마친 파일이 옵니다.</b><br>
  발표자료, 보고서, 엑셀, 그림, 화면, 영상, 3D 장면까지. 일곱 코딩 에이전트와 Claude 앱에서 씁니다.<br>
  <sub><a href="#빠른-시작">빠른 시작</a> · <a href="#만들-수-있는-것">만들 수 있는 것</a> · <a href="#claude-앱">Claude 앱</a> · <a href="#다른-코딩-에이전트">다른 에이전트</a> · <a href="CHANGELOG.md">바뀐 점(영어)</a></sub>
</p>

# LitFamily Extensions

코딩 에이전트는 혼자서도 발표자료를 만들고 배관 도면을 그리지만, 결과물을 사람이 다시 손봐야 할 때가 많습니다. 여기 있는
스킬은 파일 종류마다 만드는 방법과 넘기기 전에 검사할 항목을 에이전트에게 가르쳐 줍니다. 일곱 패밀리에 스킬 스물네 개가
있고, 필요한 것만 골라 설치하면 됩니다.

LitFamily는 제가 만든 코딩 에이전트용 애드온 묶음입니다. 이 스킬들은 LitFamily와 함께 쓰도록 만들었지만, 없어도 잘 돌아갑니다.

## 새로 나온 것: 도면에서 3D 모델까지

새 패밀리 `3dscenes`는 3D 장면과 렌더, three.js 페이지를 만듭니다. 그중 `3d-plant`는 P&ID나 실험 장치 도면을 읽고, 거기
그려진 설비를 3D로 만듭니다.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/examples/view-cell-1-drawing.webp" alt="모든 부품을 실제 형상의 정면도로 그린 검은 선의 가스 하이드레이트 장치 P&ID. 메탄 실린더 GC-101, 시린지 펌프 P-102, 수조 WB-101에 잠긴 뷰셀 R-101, 고무호스 두 줄로 이어진 칠러 CH-101, 가스 크로마토그래프 AT-101, 데이터 수집 장치 PK-101과 범례, 표제란이 있다."></td>
    <td width="50%"><img src="docs/assets/examples/view-cell-2-model.webp" alt="같은 장치의 등각 선 도면. 실린더, 시린지 펌프와 가스 크로마토그래프와 수조가 놓인 실험대, 바닥의 칠러에 모두 태그가 붙어 있고 부품표가 있다."></td>
  </tr>
  <tr>
    <td><sub><b>1. P&ID.</b> <code>lit-schematic</code>으로 그리고, 부품 형상은 3D 모델에서 투영</sub></td>
    <td><sub><b>2. 등각 도면.</b> 같은 3D 모델에서 뽑은 선 도면</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/examples/view-cell-3-render.webp" alt="같은 장치를 실험실에 놓고 렌더한 그림. 빨간 가스 실린더, 시린지 펌프와 가스 크로마토그래프가 놓인 실험대, 투명한 수조에 잠긴 스테인리스 뷰셀, 검은 고무호스 두 줄로 수조와 이어진 칠러가 보인다."></td>
  </tr>
  <tr>
    <td colspan="2"><sub><b>3. 렌더.</b> 같은 모델을 Blender에서 렌더한 결과</sub></td>
  </tr>
</table>

NX, Creo, SolidWorks, FreeCAD에서 열리는 STEP 파일과 렌더, 그리고 도면에 없어서 스킬이 가정한 치수 목록을 받습니다. 모델과
도면을 맞대어 보는 검사가 있어서 배관, 밸브, 태그가 하나라도 빠지면 통과하지 못합니다. 위 장치는 예시로 지어낸 것이고,
세 그림 모두 컴퓨터로 만들었습니다. P&ID의 부품은 이 모델을 정면에서 투영한 선 그림입니다. 심볼로 그려 달라고 하면
같은 도면이 ISA 심볼로 나옵니다. 파일은 [`hydrate-gc`](plugins/3dscenes/skills/3d-plant/examples/hydrate-gc/) 폴더에 있습니다.

**아홉 가지 모두 보기:** 약품 주입 스키드부터 증류탑까지, [도면과 3D 모델](docs/drawings_ko-KR.md)을 나란히 모았습니다.

> [!IMPORTANT]
> `3d-plant`가 만든 모델은 도면에 있는 것을 보여 줄 뿐입니다. 수력, 응력, 규격 적합성을 계산한 설계가 아니므로 이 모델로
> 실제 설비를 제작하지 마세요.

## 만들 수 있는 것

| 패밀리 | 이런 걸 부탁하세요 | 스킬 | 받는 것 |
| --- | --- | --- | --- |
| [`decks`](docs/skills_ko-KR.md#decks) | 발표자료, 가진 그림으로 만드는 발표 | `lit-pptx`, `deck-director`\* | 차트를 고칠 수 있는 `.pptx`. `deck-director`는 글과 도형을 고칠 수 있는 `.pptx`와 PDF |
| [`documents`](docs/skills_ko-KR.md#documents) | 보고서, 메모, 논문 원고 | `lit-docx` | `.docx`, PDF, Markdown |
| [`sheets`](docs/skills_ko-KR.md#sheets) | 예산표, 재무 모델, 대시보드 | `lit-xlsx` | 수식이 살아 있는 `.xlsx` |
| [`figures`](docs/skills_ko-KR.md#figures) | 그래프, 다이어그램, P&ID, 컷어웨이 | `lit-scientific-visualization`, `lit-diagram-drawer`, `lit-schematic` | SVG, PDF, PNG |
| [`design`](docs/skills_ko-KR.md#design) | 웹 페이지나 앱 화면 만들기와 고치기, 만든 화면 점검 | `ui-direction`\*, `frontend-ui-ux`, `visual-qa`, `design-critique`\* | 작동하는 페이지, 스크린샷, 평가 |
| [`video-covers`](docs/skills_ko-KR.md#video-covers) | 짧은 영상, README 커버, 음악 클립 | `lit-typographic-motion`, `readme-studio`, `video`\*, `lit-strobe-reel`\*, `agentvfx`\*, `video-review`\* | MP4, WebP, README |
| [`3dscenes`](docs/skills_ko-KR.md#3dscenes) | 3D 장면, 렌더, 도면의 3D 모델 | `3d-director`, `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`, `3d-plant` | `.blend`, STEP, 스틸, 클립, three.js 페이지 |

<sub>\* Claude 전용입니다. `ui-direction`과 `design-critique`는 Claude Code와 Claude 앱에서, 나머지 다섯은 Claude Code에서
돌아갑니다. 다른 스킬 열일곱 개는 에이전트마다 에디션이 있습니다.</sub>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/examples/fat-skid.ko.png" alt="공장 인수 시험 중인 스키드형 펌프와 열교환기의 아이소메트릭 컷어웨이. 양쪽에 이름표가 있다."></td>
    <td width="50%"><img src="docs/assets/app/claude-app-lit-xlsx.jpg" alt="Claude 앱 화면. 월 예산표를 부탁한 대화와, 오른쪽 패널에 수식 합계가 든 완성된 시트가 보인다."></td>
  </tr>
  <tr>
    <td><sub><code>lit-schematic</code>으로 그린 설비 컷어웨이</sub></td>
    <td><sub>Claude 앱에서 <code>lit-xlsx</code>로 만든 예산표</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/examples/bakery.webp" alt="위에서 내려다본 길모퉁이 렌더. 빨간색과 흰색 차양을 단 작은 빵집, 자전거, 벤치, 화분이 있다."></td>
    <td><img src="docs/assets/examples/co2-skid.webp" alt="플랜트 건물 안에 놓인 2단 CO2 압축 스키드 렌더. 세로 드럼 두 개, 청록색 모터가 달린 압축기, 쉘앤튜브 냉각기 두 대와 배관이 있다."></td>
  </tr>
  <tr>
    <td><sub><code>3dscenes</code>로 만든 거리 장면. Poly Haven의 CC0 모델과 텍스처를 썼습니다</sub></td>
    <td><sub><code>3d-plant</code>가 P&ID를 읽고 만든 CO2 압축 스키드</sub></td>
  </tr>
</table>

요청과 결과를 더 보고 싶거나 패밀리마다 무엇을 검사하는지 궁금하면 [스킬별로 만드는 것](docs/skills_ko-KR.md)을 보세요.

<details>
<summary>스킬 지도: 어떤 스킬이 어디로 결과물을 넘기는지</summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/diagrams/skill-map.ko.dark.png">
    <img src="docs/assets/diagrams/skill-map.ko.light.png" width="900" alt="일곱 패밀리로 묶은 스물네 스킬의 지도. 차트와 다이어그램은 figures 스킬에서 lit-docx, lit-pptx, deck-director로, 고른 방향은 ui-direction에서 frontend-ui-ux를 거쳐 visual-qa와 design-critique로, P&ID는 lit-schematic에서 3d-plant로 간다. 3dscenes에서는 3d-director, 3d-build, 3d-lookdev, 3d-review 순으로 이어진다.">
  </picture>
</p>

</details>

## 빠른 시작

터미널에서 쓰는 Claude Code용입니다. Codex CLI나 OpenCode 같은 다른 에이전트를 쓴다면
[다른 코딩 에이전트](#다른-코딩-에이전트)로 가세요. 두 줄이면 일곱 패밀리가 모두 설치됩니다.

```bash
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install wjgoarxiv-skills-code@wjgoarxiv-skills
```

그다음 평소 말투로 부탁하면 됩니다.

> notes.md로 발표 슬라이드 다섯 장 만들어 줘

스킬은 `decks:lit-pptx`처럼 `<family>:<id>` 이름으로 응답합니다.

<details>
<summary>원하는 패밀리만 설치하기</summary>

필요한 줄만 남겨서 실행하세요.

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

</details>

`~/.claude/skills/`에 같은 이름의 스킬이 이미 있다면 먼저 옮겨 두세요. 방법은
[설치 안내의 빠른 시작](docs/install_ko-KR.md#빠른-시작)에 있습니다. 업데이트할 때는 `claude plugin marketplace update`를
실행한 뒤 `claude plugin update <family>@wjgoarxiv-skills`를 실행합니다.

### Claude 앱

claude.ai와 데스크톱 앱용이며 터미널이 필요 없습니다.

1. 사용자 지정, 플러그인, 추가, 마켓플레이스 추가를 차례로 열고 `https://github.com/wjgoarxiv/wjgoarxiv-skills`를 넣습니다.
2. `wjgoarxiv-skills-app`을 설치합니다. 플러그인 하나에 스킬 열두 개가 들어 있습니다.
3. 새 대화를 열고 "예산표를 .xlsx로 만들어 줘"처럼 파일 형식을 넣어 부탁합니다.

3D 스킬과 `deck-director`, Claude Code 전용 영상 스킬 네 개는 앱에서 돌아가지 않거나 아직 시험하지 않아서 뺐습니다.
마켓플레이스를 추가할 수 없다면
[`wjgoarxiv-skills-app.zip`](https://github.com/wjgoarxiv/wjgoarxiv-skills/releases/latest/download/wjgoarxiv-skills-app.zip)을
받아 올리면 됩니다. 화면 캡처와 주의할 점은 [설치 안내의 Claude 앱](docs/install_ko-KR.md#claude-앱)에 있습니다.

### 다른 코딩 에이전트

3D 스킬 일곱 개를 포함해 스킬 열일곱 개는 다른 에이전트에서도 씁니다. 터미널에서 쓰는 에이전트의 줄을 실행하세요.

| 에이전트 | 제품 | 스킬 하나 설치 |
| --- | --- | --- |
| Codex CLI | LitCodex | `npx @litfamily/litcodex@latest extensions install lit-pptx` |
| OpenCode | LitOpenCode | `npx @litfamily/litopencode@latest extensions install lit-pptx` |
| Grok Build | LitGrok | `npx @litfamily/litgrok@latest extensions install lit-pptx` |
| Muse Code | LitMuse | `npx @litfamily/litmuse@latest extensions install lit-pptx` |
| Antigravity CLI | LitGravity | `npx @litfamily/litgravity@latest extensions install lit-pptx` |
| Hermes Agent | LitHermes | `npx @litfamily/lithermes@latest extensions install lit-pptx` |
| pi, oh-my-pi | LitPi | `npx @litfamily/litpi@latest extensions install lit-pptx` |

할 일을 먼저 보여 주고 y/N으로 묻습니다. 열일곱 개를 모두 설치하려면 `lit-pptx` 자리에 `--all`을 쓰고, 스킬 이름은
`extensions list`로 봅니다. 자세한 내용은 [제품별 명령](docs/install_ko-KR.md#이미-litfamily-제품을-쓰고-있다면)에 있습니다.

- **LitFamily 제품 없이 쓰려면** 이 저장소를 클론하고 폴더 하나를 복사합니다.
  [에이전트별 명령](docs/install_ko-KR.md#하네스별-참고)을 보세요.
- **Claude Code용보다 오래된 에디션이 있습니다.** 다른 에이전트용 `frontend-ui-ux`에는 `design` 0.3.8에 들어간 기존 페이지
  고치기와 웹 라이브러리 목록이 아직 없습니다.

## 알아 둘 점

- **다른 프로그램이 필요한 스킬이 있습니다.** 3D 렌더에는 Blender 5.1 이상과 ffmpeg가, `lit-xlsx`에는 LibreOffice가
  필요합니다. `deck-director`에는 Node.js와 Google Chrome 또는 Chromium이 필요합니다. 그 밖의 실행 환경은 스킬이 처음 필요할 때 내려받습니다.
- **발표 파일에는 글꼴이 들어 있습니다.** Pretendard를 파일 안에 넣고, Mac용과 Windows용 PowerPoint에서 확인했습니다. 글꼴이 없는
  Windows 컴퓨터에서 슬라이드를 PNG로 저장하면 글꼴이 바뀌니 PDF로 저장하세요. `decks` 0.3.1 이전에 만든 발표는 Pretendard가 없는 컴퓨터에서 글꼴이 바뀔 수 있으니 다시 만드세요. 다른 여섯
  에이전트용 `lit-pptx`에는 이 수정이 아직 없습니다.
- **번쩍이는 영상이 있습니다.** `lit-strobe-reel`은 점멸 효과를 만들고 점멸 안전 검사를 하지 않습니다. 빛에 민감한 사람이 볼
  수 있는 곳에는 쓰지 마세요. `lit-typographic-motion`은 만든 영상을 검사합니다.
- **3D 에셋에는 각자의 라이선스가 있습니다.** 장면마다 `credits.md`에 적어 둡니다. 기본 설정은 비상업적 사용을 전제로 하니,
  결과물을 판매하려면 그 파일부터 확인하세요.

## 문서

| 문서 | 내용 |
| --- | --- |
| [스킬별로 만드는 것](docs/skills_ko-KR.md) | 패밀리별 설명과 검사, 요청 예시와 결과 |
| [도면과 3D 모델](docs/drawings_ko-KR.md) | P&ID와 장치 도면 아홉 장, 각각의 3D 모델 |
| [설치, 업데이트, 제거](docs/install_ko-KR.md) | 일곱 에이전트와 Claude 앱, 문제 해결 |
| [동작 방식](docs/how-it-works_ko-KR.md) | 스킬이 어디서 왔고 에디션을 어떻게 만드는지 |
| [바뀐 점](CHANGELOG.md) | 날짜와 버전별 변경 기록(영어) |
| [참고 자료](docs/reference_ko-KR.md) | 저장소 구성, 규칙, 검사. 관리하는 사람용 |
| [옮긴 뒤 고친 파일](docs/edited-files_ko-KR.md) | 옮겨 온 뒤 여기서 고친 파일 목록. 관리하는 사람용 |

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
그림은 이 문서들을 위해 만든 것이고, 그 안의 글꼴은 렌더링된 픽셀로만 들어 있습니다.
