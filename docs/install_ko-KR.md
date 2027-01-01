<p align="right"><a href="install.md">English</a> · <b>한국어</b></p>

# 설치, 업데이트, 제거

일곱 코딩 에이전트와 pi, oh-my-pi, Claude 앱의 설치 방법을 모두 모았습니다. 짧은 안내는 [README](../README_ko-KR.md#빠른-시작)에 있습니다.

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
| LitPi | pi, oh-my-pi | `npx @litfamily/litpi@latest extensions` | `variants/litopencode/<id>/`를 `~/.agents/skills/`에 |

`litcodex` 자리에 쓰는 제품의 이름을 넣습니다.

```bash
npx @litfamily/litcodex extensions install --all
npx @litfamily/litcodex extensions install --family figures
npx @litfamily/litcodex extensions install lit-pptx
npx @litfamily/litcodex extensions list
```

첫 세 줄 가운데 하나를 고릅니다. 위에서부터 17개 전부, 패밀리 하나, 스킬 하나입니다. 마지막 줄은 설치된 것을 보여
줍니다. 스크립트에서는 `--yes`를 붙이면 묻지 않습니다. 할 일만 보여 주고 묻지 않은 채 끝난다면 제품이 예전 버전이니,
제품을 업데이트하거나 `--yes`를 붙이세요. 2026-12-19에 임시 홈 폴더에서 일곱 제품 모두 `y` 한 번으로 `lit-pptx`가
설치되는 것을 확인했습니다.
제품이 받아 둔 저장소 대신 내 클론에서 설치하려면 `--from <path to your wjgoarxiv-skills clone>`을 붙입니다. Claude
전용 스킬 일곱 개(`deck-director`, `ui-direction`, `design-critique`, `video`, `lit-strobe-reel`, `agentvfx`, `video-review`)는 이 17개에 들어 있지
않고, Claude Code에서는 각자의 패밀리 플러그인과 함께 설치됩니다. `3d-*` 스킬 일곱 개는 2026-12-23에
나온 제품 버전부터 들어 있습니다. 목록에 보이지 않으면 제품을 먼저 업데이트하거나
제품 이름 뒤에 `@latest`를 붙이세요(`npx @litfamily/litcodex@latest extensions list`). LitPi에는 `--family`가 없고, 직접 넣은
같은 이름의 스킬은 그대로 둡니다. 업데이트와 제거는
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

## 하네스별로 스킬 하나 설치하기

설치하는 길은 두 가지이고, 어느 쪽으로 갈지는 쓰는 에이전트가 정해 줍니다. 그림에 두 길이 모두 나옵니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/install-paths.ko.dark.png">
    <img src="assets/diagrams/install-paths.ko.light.png" width="900" alt="스킬 하나를 설치하는 두 가지 길: Claude Code는 마켓플레이스 추가 후 패밀리 플러그인 설치, 다른 여섯 하네스(Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI, Hermes Agent)는 쓰는 LitFamily 제품이 npx @litfamily/&lt;product&gt; extensions install &lt;id&gt; --yes 한 줄로 스킬 하나를 설치한다. 제품이 없으면 저장소를 한 번 클론해 폴더 하나를 직접 복사한다. 아래에는 하네스별 제품 명령과 스킬이 놓이는 곳.">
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
  <img src="assets/app/app-desk.en.webp" width="900" alt="3D로 렌더링한 책상과 와이드 모니터. 화면에는 손대지 않은 Claude 앱 캡처가 들어 있습니다. 채팅에서 lit-xlsx에 월 예산표 엑셀을 요청했고, 단계 목록에 wjgoarxiv-skills-app의 lit-xlsx 스킬을 불러온 기록이 있으며, 오른쪽 패널에 완성된 예산 시트가 보입니다.">
</p>
<p align="center"><sub>책상과 모니터는 3D 렌더링입니다. 화면은 2026-12-13에 찍은 실제 Claude 앱 캡처를 다시 그리지 않고
그대로 넣었습니다.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="assets/app/claude-app-lit-xlsx.jpg" alt="Claude 앱 캡처: 항목 5개, 예산·실적·차이 열, 수식 합계가 들어간 월 예산표 .xlsx 요청. 단계 목록에 wjgoarxiv-skills-app의 lit-xlsx 스킬 불러옴, 빌드 스크립트, 재계산과 감사, 시트 렌더링이 보이고, 오른쪽 패널에 합계 행까지 있는 통합 문서가 열려 있습니다."></td>
    <td width="50%"><img src="assets/app/claude-app-lit-schematic.jpg" alt="Claude 앱 캡처: 원심 펌프 한 대와 열교환기, ISA 태그, 유량 제어 루프가 들어간 냉각수 루프 P&ID 요청. 단계 목록에 wjgoarxiv-skills-app의 lit-schematic 스킬 불러옴과 A3로 답한 시트 크기 질문이 보이고, 오른쪽 패널에 범례와 표제란이 있는 P&ID가 열려 있습니다."></td>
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
- **`wjgoarxiv-skills-app`에는 `video`, `lit-strobe-reel`, `agentvfx`, `video-review`, `deck-director`가 없습니다.** 앞의 셋은 Blender나 agentvfx npm 엔진이
  필요한데, 채팅 샌드박스에는 둘 다 없습니다. `video-review`는 Claude Code용으로 만들었고 앱에서는 아직 돌려 보지 않았습니다. `deck-director`는 컴퓨터에 있는 브라우저를 움직여야 합니다. 앱에서 영상은 `lit-typographic-motion`이 만듭니다. `video-covers` 패밀리를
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
    <td width="62%"><img src="assets/app/claude-duet-lit-xlsx-chat.jpg" alt="Claude Duet 대화: lit-xlsx로 수식이 들어간 월 예산표를 만들어 달라는 요청에 Duet이 lit-xlsx 작업을 시작하고, 수식이 살아 있고 오류가 없는 월_예산표.xlsx를 돌려줌"></td>
    <td width="38%"><img src="assets/app/claude-duet-lit-xlsx-workbook.jpg" alt="Duet이 만든 월_예산표.xlsx 미리보기: 요약, 수입, 고정지출, 변동지출, 저축 블록과 합계, 파란 칸은 입력 칸"></td>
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

## 업데이트와 제거

LitFamily 제품이 있으면 제품의 명령으로 업데이트하고 제거합니다(`litcodex` 자리에 쓰는 제품의 이름을 넣습니다).

```bash
npx @litfamily/litcodex extensions update --all
npx @litfamily/litcodex extensions remove lit-pptx
```

둘 다 할 일을 보여 주고 y/N으로 물은 뒤에만 바꿉니다.
`update`는 설치된 스킬 가운데 파일이 바뀐 것을 다시 설치합니다. LitOpenCode, LitGravity, LitPi에서는
`--all`을 뺍니다. LitOpenCode의 `--all`은 설치하지 않은 스킬이 하나라도 있으면 멈추고, LitPi의 `update`에는 그 옵션이 없기 때문입니다. `remove`는 복사본을 하네스의
`extension-backups/`로 옮길 뿐 아무것도 지우지 않습니다. LitClaude에서는 패밀리 플러그인에 `claude plugin uninstall`을
실행합니다. LitPi는 고친 적 없는 복사본은 지우고, 고친 복사본은 `~/.litpi/put-aside/`에 남깁니다.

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
[LitClaude 밖에서 영상 스킬 쓰기](skills_ko-KR.md#video-covers)를 보세요.
