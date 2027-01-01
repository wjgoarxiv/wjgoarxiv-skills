<p align="right"><a href="skills.md">English</a> · <b>한국어</b></p>

# 스킬별로 만드는 것

패밀리마다 스킬이 무엇을 만들고 어떻게 검사하는지, 그리고 요청과 돌아온 결과물을 모았습니다. [README](../README_ko-KR.md)로 돌아가기.

스킬은 각자 한 종류의 파일을 만들고, 그중 몇몇은 만든 걸 다른 스킬에 넘깁니다. 지도의 화살표는 스킬의 `SKILL.md`가 그
연결을 직접 적어 둔 곳에만 그렸고, 점선 하나는 README와 잘 어울리는 짝이라서 이어 둔 겁니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/skill-map.ko.dark.png">
    <img src="assets/diagrams/skill-map.ko.light.png" width="900" alt="일곱 패밀리로 묶은 스물네 스킬과 각자 만드는 결과물. lit-scientific-visualization의 차트 PNG는 lit-docx와 lit-pptx로, lit-diagram-drawer의 다이어그램 PNG는 lit-pptx로, 차트와 다이어그램은 deck-director로도, lit-schematic의 P&ID SVG는 3d-plant로 가고, lit-typographic-motion의 커버 루프는 readme-studio와 짝을 이룬다. design에서는 ui-direction이 고정한 world를 frontend-ui-ux에 넘기고, 완성된 화면은 visual-qa와 design-critique로 간다. 3dscenes에서는 3d-director의 장면 브리프가 3d-build로 가고, 3d-assets가 모델과 HDRI를 보태며, 3d-lookdev가 렌더하고 3d-review가 결과를 점검한다. Claude Code 전용으로 표시된 스킬은 일곱 개다. deck-director, ui-direction, design-critique, video, lit-strobe-reel, agentvfx, video-review.">
  </picture>
</p>

| 부탁할 것 | 스킬(패밀리) | 받는 것 |
| --- | --- | --- |
| 발표자료 | `lit-pptx` (`decks`) | 고칠 수 있는 `.pptx` |
| 가지고 있는 그림으로 만드는, 직접 설 발표 | `deck-director` (`decks`, Claude Code 전용) | 편집 가능한 `.pptx`와 PDF. 쪽마다 말할 대본이 있고 숫자마다 출처가 있음 |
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
`lit-pptx`로, 완성된 화면은 `frontend-ui-ux`에서 `visual-qa`로 갑니다. `deck-director`는 발표에 빠진 그림을 `figures`와
`3dscenes` 스킬에 맡겨 그립니다. `lit-typographic-motion`의 커버 루프는
`readme-studio`와 짝을 이룹니다. `lit-schematic`의 P&ID SVG는 `3d-plant`로 갑니다. `3dscenes` 안에서는 `3d-director`, `3d-build`,
`3d-lookdev`, `3d-review` 순으로 작업이 이어지고, `3d-assets`가 에셋을 보탭니다.

발표에 쓸 때는 `figures`의 세 스킬이 발표의 `deck-tokens.json`에서 색과 글꼴을 읽고, `3d-lookdev`는 배경 없이 물체를
그립니다. 그래서 네 가지 그림이 한 쪽에 같은 모습으로 놓입니다.

</details>

이 문서들에 있는 그림도 견본입니다. [README](../README_ko-KR.md) 맨 위의 커버가 바로 `video-covers`가 만드는 종류, 소리 없이 끊김 없이 도는
README 커버 루프입니다. 전체 그림, 스킬 지도, 설치 경로는 `lit-diagram-drawer`로, 공정 플랜트와 매니폴드는
`lit-schematic`으로 그리고 내보냈습니다.

## 사용 예

평소처럼 한국어로 적은 요청 세 개와 그 결과물입니다. 같은 요청 세 개를 2026-12-13에 Claude 앱에서도 보냈고, 같은 스킬이
받았습니다.

**1. P&ID** · `lit-schematic`, 부품 형상은 `3d-plant`

> P&ID 그려 줘: 원료 탱크 → 원심 펌프 → 쉘앤튜브 열교환기 → 반응기. 반응기 레벨 제어 루프와 열교환기 출구 온도 제어 루프
> 포함, ISA-5.1 태그 사용

<p align="center">
  <img src="assets/examples/pid.png" width="900" alt="부품을 실제 형상의 정면도로 그린 반응기 원료 공급 계통의 A2 P&ID. 원료 탱크 TK-101, 원심 펌프 P-101, 쉘앤튜브 가열기 E-101, 교반 반응기 R-101과 레벨 루프 LT-101·LIC-101·LV-101, 온도 루프 TT-201·TIC-201·TV-201, 범례, 주석, 표제란.">
</p>

ISA-5.1 태그, 제어 루프 두 개, 범례, 표제란이 들어간 A2 도면이 SVG, PDF, PNG로 나옵니다. 어떤 방식으로 그릴지는
스킬이 물어봅니다. 실제 형상을 고르면 `3d-plant`가 같은 도면으로 만든 3D 모델을 정면에서 투영해 부품을 그리며, Claude Code
같은 터미널 에이전트가 있어야 합니다. ISA 심볼을 고르면 같은 도면이 표준 심볼로 나오고, 모델을 만들 수 없는 환경에서도
심볼로 나옵니다. 위 도면은 2026-12-23에 실제 형상으로 다시 그렸습니다. 요청에 없던 치수와 설정값은 도면 주석에
임시값으로 적어 둡니다.

**2. FAT(공장 인수 시험) 중인 설비** · `lit-schematic`

> FAT(공장 인수 시험) 중인 스키드형 펌프·열교환기 설비를 아이소메트릭 컷어웨이로 그려 줘. 스테인리스 배관, 계기, 밸브, 시험용
> 임시 배관까지 실사처럼

<p align="center">
  <img src="assets/examples/fat-skid.ko.png" width="900" alt="FAT 중인 스키드형 펌프·열교환기 아이소메트릭 컷어웨이. 모터와 단흡입 펌프, 창을 내어 튜브 다발과 배플을 보여 주는 쉘앤튜브 열교환기, 스테인리스 배관, 밸브, 계기, 유량계, 빨간 순환 호스와 임시 유틸리티 탱크로 된 시험용 임시 배관에 양옆 이름표.">
</p>

이름표가 달린 아이소메트릭 컷어웨이가 SVG, PDF, PNG로 나옵니다. 펌프, 속을 열어 튜브와 배플을 보여 주는 열교환기,
밸브와 계기, 시험용 스풀과 호스, 탱크까지 그립니다. 재질 색을 입힌 음영 일러스트라서 "실사처럼"이라고 적어도 사진 같은
렌더가 나오지는 않습니다.

**3. 논문용 그래프** · `lit-scientific-visualization`

> 이 데이터로 논문용 그래프 그려 줘. 온도(°C) 10, 20, 30, 40, 50 / 용해도(g/L) 1.2, 2.0, 2.9, 4.1, 5.6, 오차 ±0.2

<p align="center">
  <img src="assets/examples/plot.png" width="560" alt="온도에 따른 용해도 그래프 두 칸. ±0.2 g/L 오차 막대가 달린 다섯 점, 가중 지수 피팅 곡선과 ±1σ 음영, 피팅 매개변수, 아래 칸의 잔차.">
</p>

오차 막대, 매개변수가 적힌 피팅 곡선, 잔차 칸이 들어간 그래프가 PNG, PDF, SVG로 나옵니다. 요청에 피팅 모델이 없으면
스킬이 고르니, 논문에 넣기 전에 확인하세요.

## 품질 관문

`3dscenes`와 `video-review`가 들어오기 전의 선반을 공정 플랜트로 그려 보면 요청이 어떻게 파일이 되는지 보입니다. 왼쪽으로 들어온 요청은 그 파일을 만드는
패밀리로 가고, 관문을 통과한 초안은 산출물로 나가며, 걸린 초안은 다시 작업하러 돌아갑니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/schematic/skill-plant.ko.dark.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/schematic/skill-plant.ko.png">
    <img src="assets/schematic/skill-plant.ko.png" width="900" alt="wjgoarxiv-skills를 공정 플랜트로 그린 PFD: 요청이 여섯 패밀리 유닛으로 나뉘고, 초안은 QA 분석계를 지나 분기 밸브에서 산출물로 가거나 재작업으로 돌아간다. 아래 스트림 표에 패밀리별 스킬과 산출물이 정리되어 있다.">
  </picture>
</p>

관문은 패밀리의 스킬이 원래 하던 검사를 그대로 가져다 만든 것입니다. 그림 아래쪽 스트림 표에는 플러그인과
스킬, 나오는 결과물이 적혀 있고, 일곱 패밀리 전체는 아래 표에 있습니다.

| 패밀리 | 관문이 보는 것 |
| --- | --- |
| `decks` | 넘침과 대비 |
| `documents` | 무결성과 문장 린트 |
| `figures` | 도면 QA 게이트와 렌더 확인 |
| `design` | 뷰포트 매트릭스 |
| `video-covers` | 섬광 검사와 이음새 |
| `sheets` | 재계산, 수식 감사, 시트마다 한 장씩 뽑은 PNG |
| `3dscenes` | 프레임 관문, 수치 감사(크기, 배치, 접촉, 노출, 카메라, 조명), 모든 항목이 통과해야 하는 비평. 플랜트 모델은 3D 모델을 도면과 대조하는 왕복 관문 |

## `decks`

`lit-pptx`는 요청이나 메모, 원본 파일을 받아서 편집 가능한 네이티브 차트와 Pretendard 글꼴을 넣은 PowerPoint
발표자료를 완성본으로 만듭니다. 차트는 `lit-scientific-visualization`에서, 다이어그램은 `lit-diagram-drawer`에서 받아 쓸 수
있습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/decks.ko.dark.png">
    <img src="assets/families/decks.ko.light.png" width="640" alt="스킬 지도의 일부: lit-scientific-visualization의 차트와 lit-diagram-drawer의 다이어그램이 lit-pptx로 들어가 .pptx 발표자료가 되고, Claude Code 전용 deck-director로도 들어가 .pptx와 PDF 발표가 된다.">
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

`deck-director`(Claude Code 전용)는 사람이 직접 서서 하는 발표에 씁니다. 학회나 과제 발표, 학위 심사, 채용 발표, 예전
슬라이드와 논문, 사진으로 만드는 강의가 여기에 듭니다. 평범한 발표자료나 차트까지 PowerPoint에서 고칠 발표는 `lit-pptx`가
맡습니다. `deck-director`는 HTML로 만들고, 편집할 수 있는 `.pptx`와 PDF로 내보냅니다.
그래프와 모식도는 PowerPoint에 그림으로 들어갑니다.

<details>
<summary>deck-director가 발표를 만드는 순서</summary>

1. 요청을 정리하고 어떤 발표로 만들지 말해 줍니다. 근거를 따지는 청중에게는 `academic`, 배우는 청중에게는 `lecture`(큰
   글자, 표보다 장면이 먼저), 결정할 사람에게는 `briefing`(결정할 일이 첫 쪽)입니다. 간단한 보고는 `lit-pptx`로 보냅니다.
   마감이 있으면 견본과 검토를 몇 번 할 수 있는지 알려 줍니다. 그다음 예전 슬라이드와 논문, 사진 폴더에서 이미 있는 그림을 모읍니다.
2. 슬라이드보다 먼저 쪽마다 전할 말 하나, 말할 대본, 다음 쪽으로 잇는 말을 씁니다. 숫자는 모두 출처와 함께 목록에
   적습니다. 새 그림은 `figures`와 `3dscenes` 스킬이 그리므로 두 패밀리도 함께 설치하세요.
3. 성격이 다른 서너 쪽을 완성해 보여 주고, 고른 다음에 나머지를 만듭니다.
4. 검사가 쪽마다 브라우저로 열어 잘린 그림, 작거나 겹친 글자, 약한 대비, 넓은 빈 곳, 내용이 적은 쪽, 그림 없는 쪽, 출처 없는 숫자를
   알려 줍니다.
5. 처음 보는 검수자가 초안을 두세 번 읽고, 지적마다 다른 검수자가 맞는지 확인합니다. 그다음 브라우저에서 발표를 열어 고칠
   곳을 누르고 메모를 남기면 됩니다. 메모는 이 컴퓨터에만 저장됩니다.
6. PowerPoint 파일과 PDF, 글꼴을 한 폴더에 넣어 줍니다. 글과 카드는 고칠 수 있고 대본은 발표자 노트에 들어갑니다. Mac용
   PowerPoint가 있으면 직접 열어 글자 위치까지 잽니다. 시험용 발표는 Windows용 PowerPoint에서도 제대로 열렸습니다. 원하면
   발표자용 대본도 PDF로 만듭니다. 쪽마다 슬라이드와 시간, 할 말, 다음 쪽으로 잇는 말, 예상 질문과 답이 들어갑니다. 검사는 결함만 찾고 밋밋한 쪽은 찾지 못하니, 쪽마다 직접 보세요.

Node.js와 Google Chrome 또는 Chromium이 필요하고, PowerPoint 파일을 만들 때는 `lit-pptx`와 같은 오피스 런타임을 씁니다.

</details>

## `documents`

`lit-docx`는 보고서, 브리프, 매뉴얼, 제안서, 메모, 학술지 원고 같은 워드 문서를 완성본으로 만들어 줍니다. DOCX나 PDF를
깔끔한 Markdown으로 바꾸는 일, 기존 .docx를 그 자리에서 고치는 일, PDF로 렌더링하는 일도 합니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/documents.ko.dark.png">
    <img src="assets/families/documents.ko.light.png" width="640" alt="스킬 지도의 일부: lit-scientific-visualization의 차트 PNG가 lit-docx로 들어가 .docx 문서가 된다.">
  </picture>
</p>

<details>
<summary>lit-docx가 문서를 꾸미고 검사하는 방식</summary>

- **스타일:** 내용에 맞는 톤을 고르거나, 지정한 출판사 양식(Elsevier, ACS, IEEE, Nature, 한국어 일반 양식)을 따릅니다.
- **검사:** 마지막에는 렌더링한 페이지를 놓고 무결성, 문장, 디자인을 검사합니다.

</details>

## `figures`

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
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/figures.ko.dark.png">
    <img src="assets/families/figures.ko.light.png" width="640" alt="스킬 지도의 일부: lit-scientific-visualization, lit-diagram-drawer, lit-schematic으로 이루어진 figures 패밀리와, 이들이 lit-docx와 lit-pptx로 넘기는 차트와 다이어그램 PNG.">
  </picture>
</p>

## `design`

`frontend-ui-ux`는 화면을 새로 만들고, 이미 있는 화면도 다룹니다. 작은 수정, 개선, 전면 개편을 모두 합니다. 화면이 다 만들어지면 그다음은 `visual-qa`가 넘겨받아 확인합니다. 여기서
새로 쓴 두 스킬이 그 앞뒤에 섭니다. `ui-direction`이 먼저 컨셉을 정하고, `design-critique`가 결과를 평가합니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/design.ko.dark.png">
    <img src="assets/families/design.ko.light.png" width="640" alt="스킬 지도의 일부: Claude Code 전용인 ui-direction이 고정한 world를 frontend-ui-ux에 넘긴다. 완성된 화면은 시각 QA 보고서를 쓰는 visual-qa와, 역시 Claude Code 전용으로 메모 다섯 개와 판정을 돌려주는 design-critique로 간다.">
  </picture>
</p>

<details>
<summary>디자인 스킬마다 뒤에 붙은 것</summary>

- **`frontend-ui-ux`는** 하나로 고정한 하우스 스타일, 레이아웃 계열, 디자인 키트를 바탕으로 일합니다. 여기에 디자인 계약,
  디자인 지식 데이터베이스, 반응형 매트릭스 전체를 훑는 인터페이스 프로브가 같이 붙습니다. 이미 있는 화면은 고치기 전에
  먼저 재 둡니다. 그래서 전부터 있던 문제가 작은 수정을 막지 않고, 사라진 링크, 버튼, 입력칸, 글은 알려 줍니다. 웹
  라이브러리 425개에서 알맞은 것을 최대 다섯 개까지 크기, 라이선스와 함께 찾아 줍니다. 그중 40개는 시험한 예제가 있고,
  버전을 고정하고 해시를 확인한 파일을 스크립트가 페이지에 넣어 줍니다.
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

## `video-covers`

`lit-typographic-motion`은 한 줄짜리 요청 하나로 짧은 영상을 끝까지 연출하고, 커버 모드로는 README 맨 위에 있는 것 같은
소리 없이 끊김 없이 도는 README 커버 루프를 만듭니다. `readme-studio`는 저장소를 직접 읽고 사실에 맞는 README를 씁니다.
`lit-strobe-reel`은 단어 세 개와 설정 파일 하나로 글자, 심볼, Blender로 찍은 사물을 이어 붙인 16:9 릴을 소리까지 붙여
만듭니다. 룩 다섯 가지 가운데 하나가 영상 전체의 색, 글꼴, 템포, 점멸, 질감, 프레임을 정합니다. `agentvfx`는 FX 스코어를 써서 agentvfx npm 엔진으로 렌더합니다. 음악에 반응하는 셰이더 클립, 페스티벌 루프, 웹
페이지용 실시간 효과를 만들고, 렌더마다 섬광 검사를 거칩니다. 두 스킬 모두 Claude Code 전용이며, 다른 하네스용 에디션은 없습니다.
`video`는 입구 역할을 합니다. 스킬 이름 없이 들어온 영상 요청을 읽고, 나머지 다섯 스킬 가운데 하나를 골라 불러 줍니다. 고르는 대상
셋이 Claude Code 전용이라 이 스킬도 Claude Code 전용입니다. `video-review`는 이 스킬로 만들었든 다른 곳에서 왔든 이미 있는
영상을 점검하고, 파일은 바꾸지 않습니다. 스트림과 컨테이너의 색 태그, 프레임 간격, 한 프레임짜리 튐과 평평한 구간을 보고,
정확한 프레임을 모은 시트, 음량을 맞춘 비교 청취 페이지, 한 시계에 맞춘 두 클립, 참고 영상의 프레임별 분석을 만듭니다.
Claude Code 전용입니다.

> **점멸 경고.** 점멸을 켠 `lit-strobe-reel` 영상은 화면 전체를 초당 최대 30번 반전하며 WCAG 2.3.1 섬광 한계를 넘습니다.
> 이 스킬로 만든 영상에는 섬광 검사가 없습니다(점멸을 끈 영상도 마찬가지입니다). 공개할 때는
> 영상 앞에 경고를 붙이세요. 섬광 검사를 거친 영상이 필요하면 `lit-typographic-motion`을 쓰세요.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/video-covers.ko.dark.png">
    <img src="assets/families/video-covers.ko.light.png" width="640" alt="스킬 지도의 일부: lit-typographic-motion이 영상과 커버 루프를 만들고, 커버 루프는 README를 만드는 readme-studio와 짝을 이룬다. video, agentvfx, lit-strobe-reel, video-review는 Claude Code 전용으로 표시되어 있다.">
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
  일이 없습니다. [옮긴 뒤 고친 파일](edited-files_ko-KR.md#옮긴-뒤-고친-파일)을 보세요.
- `recipes/painted-light/expected.json`은 LitClaude 저장소의 테스트 픽스처를 가리키는데, 그 픽스처는 가져오지
  않았습니다. 그래서 레시피의 참고 이미지는 설명으로만 남아 있습니다.

</details>

## `sheets`

`lit-xlsx`는 누가 숫자 하나를 바꿔도 계속 맞게 돌아가는 엑셀 파일을 만듭니다. 시나리오가 있는 재무모델, 예산 대비 실적,
보고용 표, KPI 대시보드를 만들고, CSV를 가져오거나 이미 있는 파일을 고치는 일도 합니다. 합계와 비율은 모두 수식으로 두고,
입력값은 파란색, 수식은 검은색, 다른 시트를 읽는 수식은 초록색으로 구분합니다. 넘기기 전에는 LibreOffice로 모든 수식을
계산하고, `#REF!`, `#NAME?`, 수식 안에 박힌 숫자, 실패한 점검 항목을 감사 단계에서 찾고, 시트마다 PNG로 렌더해 모델이 직접
봅니다. 기본 모양은 차분합니다(먹색 제목 띠와 머리글, 옅은 회색 구역 띠, 왼쪽 여백, 바탕색 없는 본문). 대시보드를
부탁하면 같은 틀에 진한 KPI 상자와 차트가 붙습니다. 한글은 맑은 고딕으로 씁니다. 이 저장소에서 새로 쓴 스킬이고, 다른 여섯 하네스용 에디션
(`variants/<product>/lit-xlsx/`)은 이 플러그인에서 복사해 만들었습니다.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/sheets.ko.dark.png">
    <img src="assets/families/sheets.ko.light.png" width="340" alt="스킬 지도의 일부: sheets 패밀리의 lit-xlsx가 수식이 살아 있는 엑셀 파일(.xlsx)을 만든다.">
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

## `3dscenes`

엔진 하나에 묶이지 않는 3D 작업용 스킬 일곱 개입니다. `3d-director`가 요청을 미터 단위 크기와 물체 사이 관계가 담긴 씬
브리프로 바꾸고, 엔진과 스킬을 고릅니다. 실사 스틸과 클립은 Blender, 웹과 인터랙티브 페이지는 three.js, 정밀한 부품은
외부 솔리드 모델러가 설치되어 있을 때 그것을 씁니다. `3d-build`는 화면 없이 모델링하고 고치되 늘 새 버전 사본으로
저장합니다. `3d-lookdev`는 카메라·조명·재질·후처리를 정해 렌더하고, `3d-assets`는 공개 API에서 모델·텍스처·HDRI를
받아 `credits.md`를 씁니다. `3d-web`은 브라우저 패스트레이싱까지 포함해 three.js 씬을 만들고 캡처하며, `3d-review`는
재고 비평할 뿐 아무것도 바꾸지 않습니다.


<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/families/3dscenes.ko.dark.png">
    <img src="assets/families/3dscenes.ko.light.png" width="900" alt="스킬 지도의 일부: 3d-director의 장면 브리프가 3d-build로 가고, 3d-assets가 모델과 HDRI를 보태며, 3d-lookdev가 렌더하고 3d-review가 결과를 점검한다. 3d-plant는 도면을 모델로 만들고 3d-web은 three.js 페이지를 만든다.">
  </picture>
</p>

`3d-plant`는 P&ID, PFD, 실험 장치 도면(lit-schematic SVG, 또는 눈으로 읽고 오버레이로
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
