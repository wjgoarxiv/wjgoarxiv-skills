<p align="right"><a href="how-it-works.md">English</a> · <b>한국어</b></p>

# 동작 방식

스킬이 어디서 왔고 저장소 하나로 어떻게 일곱 에이전트를 지원하는지 설명합니다. 스킬을 쓰는 데는 필요 없습니다. [README](../README_ko-KR.md)로 돌아가기.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/big-picture.ko.dark.png">
    <img src="assets/diagrams/big-picture.ko.light.png" width="900" alt="일곱 LitFamily 제품이 핵심과 스텁(제품마다 열 개)을 지닌 채 wjgoarxiv-skills 저장소를 가리킨다. LitClaude는 패밀리 플러그인 여섯 개를, 나머지 여섯 제품은 variants 아래 자기 에디션 폴더를 가리킨다.">
  </picture>
</p>

LitFamily 제품마다 핵심(core)은 그대로 두고 스텁을 열 개 남겼습니다. 옮겨 간 스킬 아홉 개에 하나씩, 그리고 여기서 새로
쓴 `lit-xlsx`에 하나입니다. 스텁은 모두 이 저장소의 한 곳을 가리킵니다. LitClaude 스텁은 패밀리 플러그인 여섯 개를
가리키고, 나머지 여섯 제품의 스텁은 `variants/<product>/<id>/` 아래 스킬마다 혼자 돌아가는 자기 에디션 폴더를 가리킵니다.
`3dscenes`의 일곱 스킬은 나중에 여기서 쓴 것이라 아직 스텁이 없습니다. 그래서 제품 목록과 이 페이지의 두 그림에는 나오지
않습니다.

## 스킬을 이쪽으로 옮긴 이유

자체 오피스 런타임을 가진 발표자료 빌더, 문서 스튜디오, 세 종류의 그림 도구, 화면 디자인 키트, 영상 엔진까지, 이 스킬들은
LitFamily 제품마다 제일 무거운 덩어리였습니다. 대부분은 설치할 때마다 이걸 전부 받을 필요가 없어서, 핵심은 가볍고 그
자체로 완결되게 두고 스킬은 고치지 않은 채 이쪽으로 옮겼습니다. 쓰고 있는 LitFamily 제품 옆에 하나를 설치하면 같은
이름의 스텁이 이름으로 확장을 찾아 일을 넘기므로, LitFamily를 온전히 누릴 수 있습니다.

저장소는 <https://github.com/wjgoarxiv/wjgoarxiv-skills>에 공개되어 있습니다.

## 패밀리 플러그인과 그 출처

패밀리 플러그인에는 Claude Code용으로 쓴 LitClaude판이 고치지 않은 채 들어 있습니다. 여기서 새로 쓴 스킬과 옮긴 뒤 고친
파일은 [옮긴 뒤 고친 파일](edited-files_ko-KR.md#옮긴-뒤-고친-파일)에 적어 두었습니다.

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

## `variants/`의 에디션

다른 여섯 제품은 스킬을 옮기기 전까지 같은 아홉 스킬을 자기 하네스에 맞게 다시 쓴 에디션을 갖고 있었습니다. 저장소를
탱크 하나로, 하네스를 헤더 하나에서 갈라져 나가는 가지로 생각하면 쉽습니다. Claude Code 가지는 패밀리를 통째로 받아 가고,
나머지 가지는 각자 에디션에서 폴더 하나씩만 받아 갑니다.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="assets/schematic/editions-manifold.ko.dark.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/schematic/editions-manifold.ko.png">
    <source media="(prefers-color-scheme: dark)" srcset="assets/schematic/editions-manifold-loop.ko.dark.webp">
    <source media="(prefers-color-scheme: light)" srcset="assets/schematic/editions-manifold-loop.ko.webp">
    <img src="assets/schematic/editions-manifold-loop.ko.webp" width="900" alt="매니폴드 아이소메트릭 단면도: 여섯 패밀리가 담긴 wjgoarxiv-skills 저장소 탱크가 수직 헤더로 이어지고, 헤더에서 밸브 달린 가지 일곱 개가 나간다. 맨 위의 굵은 빨간 가지는 Claude Code(패밀리 플러그인 통째로)이고, 아래 여섯 가지는 Codex CLI, OpenCode, Grok Build, Muse Code, Antigravity CLI, Hermes Agent로 각자 variants 폴더 하나를 받는다.">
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
