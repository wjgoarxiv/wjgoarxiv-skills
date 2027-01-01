<p align="right"><a href="edited-files.md">English</a> · <b>한국어</b></p>

# 옮긴 뒤 고친 파일

옮겨 온 파일은 받은 그대로 두고, 아래 세 가지 수정만 합니다. 첫째는 제품이 나중에 없앤 LitFamily 제품 명령을 실행하라고
사용자(또는 모델)에게 말하는 줄입니다. 그런 줄은 설치된 플러그인이 혼자 실행할 수 있는 명령으로 바꾸고 파일의 나머지는
건드리지 않습니다. 둘째는 옮긴 뒤 LitClaude가 같은 파일에서 고친 버그입니다. 그 수정은 바이트 그대로 가져와서 두 사본이
같게 유지됩니다. 셋째는 이 저장소에서 한 변경입니다. lit-typographic-motion과 readme-studio는 LitClaude 1.0.50에서
빠졌으므로 이제 이들과 다른 패밀리 스킬은 이 저장소에서 고칩니다. 수정마다 그 수정이 들어간 버전을 함께 적습니다.

<details open>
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
- 플러그인 전체(새로 씀, 영수증 파일 없음): `skills/lit-xlsx/`와 `lib/` 아래의 자체 Python 런타임.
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

`design` 0.3.5 (여기서 고친 내용. 작업 중에는 조절 패널을 쓰고, 넘기는 페이지에는 남기지 않습니다):
- `skills/frontend-ui-ux/SKILL.md`: 작업용 페이지와 대시보드에 조절 패널(주요 토큰을 묶은 슬라이더, 프리셋, 전후 비교)이
  들어갑니다. 요청에서 빼 달라고 했거나 결과물이 정적이면 넣지 않습니다. 이미 배포된 제품 안의 변경에도 들어갑니다. 넘기기
  전에 `scripts/freeze-controls.mjs`가 고른 값을 페이지에 써넣고 패널을 지웁니다. 자세한 내용은
  `references/live-controls.md`와 모듈 `kit/live-controls.js`에 있습니다(셋 다 여기서 작성, 영수증 행 없음).
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: 모든 페이지를 `?controls=0`으로 열어 스크린샷에 패널이 찍히지 않습니다.
  작업본에서는 LC-001을 검사합니다(패널이 없으면 실패. `--no-live-controls`로 실행하거나 페이지에 꺼짐 표시가 있으면 예외).
  `--final`에서는 LC-002를 검사해, 넘길 페이지에 패널 흔적이 남아 있으면 실패합니다(`scripts/interface-probe-live.mjs`, 여기서
  작성, 영수증 행 없음).
- `skills/visual-qa/references/capture-playbook.md`: 조절 패널이 찍힌 웹 캡처는 무효입니다.

`video-covers` 0.1.25 (여기서 고친 내용. 작업 중에는 조절 패널을 쓰고, 결과물에는 남기지 않습니다):
- `skills/agentvfx/SKILL.md`: 라이브 페이지의 작업본에 기능별로 묶은 공용 조절 패널이 들어갑니다(`web-bindings/live-panel.js`,
  여기서 작성, 영수증 행 없음). 넘기기 전에 `web-bindings/freeze.mjs`가 고른 값을 써넣고 패널을 지우며,
  `web-bindings/check-panel.mjs --final`은 흔적이 남은 폴더를 통과시키지 않습니다. 렌더한 클립에는 패널이 나오지 않습니다.
- `skills/lit-typographic-motion/SKILL.md`, `skills/lit-typographic-motion/references/stage.md`,
  `skills/lit-typographic-motion/engine/node/scaffold.mjs`: 스테이지 경로에서 값을 바로 조절합니다. 스캐폴드가 `TUNE` 블록을
  쓰고, `scripts/tune.mjs`(여기서 작성, 영수증 행 없음)가 패널이 붙은 페이지를 띄웁니다. 렌더러는 패널을 불러오지 않으므로
  영상에 남지 않습니다. `engine/node/stage-lint.mjs`(여기서 작성)가 TUNE 묶음을 보고합니다.

`figures` 0.1.6 (여기서 고친 내용. 조절 패널은 작업용이고, 넘기는 페이지에는 남기지 않습니다):
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/cutaway-outputs.md`,
  `skills/lit-schematic/references/kit-api.md`, `skills/lit-schematic/scripts/lib/interactive.mjs`: 대화형 단면 페이지는 패널 없이
  나옵니다. `tune: true`를 주면 공용 조절 패널이 붙은 작업용 사본을 쓰고(`scripts/lib/live-controls.js`, 여기서 작성, 영수증 행
  없음), `tuned`는 양쪽 모두에 고른 값을 넣습니다.
- `skills/lit-schematic/scripts/qa.mjs`: `--page`가 페이지를 검사하고(`scripts/lib/page-check.mjs`, 여기서 작성, 영수증 행
  없음), `--page --final`은 넘길 페이지에 패널 흔적이 있으면 실패합니다.

`figures` 0.1.8 (여기서 고친 내용. P&ID에 부품의 실제 형상을 그릴 수 있습니다. 0.1.7은 배포한 적이 없습니다):
- `skills/lit-schematic/SKILL.md`, `skills/lit-schematic/references/pid-drafting.md`,
  `skills/lit-schematic/references/verification.md`, `skills/lit-schematic/references/kit-api.md`: 실제 형상과 ISA 심볼 중 하나를
  사용자가 고릅니다. 실제 형상은 `scripts/outlines.mjs`(여기서 작성, 영수증 행 없음)가 2D 투영 선으로 그립니다.
- `skills/lit-schematic/scripts/lib/pid.mjs`: `unit()`이 `kind`를 받아, 상자가 탱크나 펌프를 나타낼 수 있습니다.
- `skills/lit-schematic/scripts/lib/sheet.mjs`: `pipe({ hose: true })`가 고무호스를 선에 표시합니다.

`decks` 0.3.0 (여기서 고친 내용. 그림이 많은 발표를 위한 규칙. `skills/deck-director/`는 여기서 새로 써서 영수증 행 없음):
- `skills/lit-pptx/scripts/compile-deck.js`, `skills/lit-pptx/scripts/lib/template-registry.js`,
  `skills/lit-pptx/scripts/lib/layout-resolver.js`, `skills/lit-pptx/scripts/lib/render-pack.js`,
  `skills/lit-pptx/scripts/craft_extras.py`, `skills/lit-pptx/references/title-treatments.md`: `profile: academic`이면
  제목 처리를 하나로 통일하고 다양성 규칙은 권고로 바꿉니다. `tokens:`는 색을 파일에서 읽습니다.
- `skills/lit-pptx/scripts/lib/render-adapter-pptx.js`, `skills/lit-pptx/scripts/lib/render-pack.js`: WebP 그림은 PNG로
  바꿉니다. 읽을 수 없는 그림이나 그림을 빠뜨리는 레이아웃은 컴파일을 멈춥니다. `photo-grid`에는 여섯 장까지 들어가고,
  발표자 메모가 파일에 들어갑니다.
- `skills/lit-pptx/scripts/qa_deck.py`: 온도 3도를 그림 번호로 읽지 않습니다.
- `skills/lit-pptx/SKILL.md`, `skills/lit-pptx/references/authoring-guide.md`,
  `skills/lit-pptx/references/layout-families.md`, `skills/lit-pptx/references/tonalities/atlas.md`,
  `skills/lit-pptx/references/stages/autopilot.md`, `skills/lit-pptx/references/stages/plan.md`,
  `skills/lit-pptx/references/agents/analyst.md`, `skills/lit-pptx/references/agents/antithesis.md`,
  `skills/lit-pptx/references/agents/architect.md`, `skills/lit-pptx/references/agents/thesis.md`: 같은 규칙을
  적었고, 예전 다섯 레이아웃 대신 레이아웃 패밀리를 가리킵니다.

`figures` 0.1.9 (여기서 고친 내용. 검사할 수 있는 간트 차트):
- `skills/lit-diagram-drawer/scripts/verify-type.mjs`, `skills/lit-diagram-drawer/references/type-gantt.md`,
  `skills/lit-diagram-drawer/assets/examples/type-gantt-light.html`,
  `skills/lit-diagram-drawer/assets/examples/type-gantt-dark.html` and
  `skills/lit-diagram-drawer/assets/examples/type-gantt-full.html`: 작업 상태 세 가지, 막대마다 적는 날짜,
  막대가 날짜에 맞는 자리에 있는지 보는 검사.
- `skills/lit-diagram-drawer/references/type-flowchart.md`: 어떤 스크립트가 무엇을 검사하는지 적었습니다.
- `skills/lit-scientific-visualization/SKILL.md`: 모든 그래프가 축선 네 변을 모두 그립니다.

`design` 0.3.6 (여기서 고친 내용):
- `skills/frontend-ui-ux/references/brand-and-imagery.md`, `skills/frontend-ui-ux/references/slop-register.md`: `deck-director`로
  만든 슬라이드는 그 스킬의 프로필을 따릅니다.

`decks` 0.3.1 (여기서 고친 내용. PowerPoint가 받아들이는 글꼴):
- `skills/lit-pptx/scripts/embed_fonts.py`: `embed()`가 발표 자체의 글꼴 파일도 받습니다. `deck-director`의 변환기가 씁니다.
  글꼴은 이제 EOT 머리말로 감싸 넣습니다. 감싸지 않으면 그 글꼴이 없는 컴퓨터의
  Mac용 PowerPoint가 .otf에는 경고를 띄우고 .ttf는 Calibri로 바꿔 그렸습니다.

`figures` 0.1.10 (여기서 고친 내용. 발표 색을 따르는 그림):
- `skills/lit-schematic/scripts/lib/iso.mjs`, `skills/lit-schematic/scripts/lib/figure.mjs`,
  `skills/lit-schematic/scripts/lib/theme.mjs`, `skills/lit-schematic/scripts/lib/qa-core.mjs`,
  `skills/lit-schematic/scripts/render.mjs`, `skills/lit-schematic/scripts/qa.mjs`,
  `skills/lit-schematic/scripts/scaffold.mjs`, `skills/lit-schematic/SKILL.md`,
  `skills/lit-schematic/references/isometric-craft.md`, `skills/lit-schematic/references/verification.md`
  `skills/lit-schematic/references/kit-api.md`: 부품이 적고
  글자가 큰 설명용 그림, `deck-tokens.json`의 색, 종이 바탕 없는 그림.
- `skills/lit-diagram-drawer/scripts/visual-quality.mjs`, `skills/lit-diagram-drawer/scripts/verify-type.mjs`,
  `skills/lit-diagram-drawer/scripts/verify-all.mjs`, `skills/lit-diagram-drawer/SKILL.md`,
  `skills/lit-diagram-drawer/references/type-process.md`, `skills/lit-diagram-drawer/references/office-pptx-docx.md`
  `skills/lit-diagram-drawer/references/verifier-guide.md`: 교육 과정용 배치,
  상자 사이 빈칸에 놓는 화살표, PowerPoint 내보내기와 발표 색 안내.
- `skills/lit-scientific-visualization/SKILL.md`: 슬라이드용 스타일과 표에서 다시 그린 그래프를 안내합니다.

`design` 0.3.7 (여기서 고친 내용. 발표자료):
- `skills/visual-qa/scripts/cli.mjs`, `skills/visual-qa/SKILL.md`: `image-diff --max-diff` 옵션과 발표자료 보는 법.
- `skills/frontend-ui-ux/SKILL.md`: 발표는 `deck-director`로 보냅니다. 슬라이드처럼 쓰는 웹 페이지의 조건도 적었습니다.

`design` 0.3.8 (여기서 고친 내용. 이미 있는 화면 고치기와 라이브러리 목록):
- `skills/frontend-ui-ux/SKILL.md`: 먼저 네 가지 범위(`fix`, `improve`, `overhaul`, `new`) 중 하나를 고르고, 고치기 전에
  지금 상태를 재 두며, 라이브러리를 찾는 단계가 생겼습니다. 새 페이지에 대한 긴 설명은 참고 문서로 옮겼습니다.
- `skills/frontend-ui-ux/scripts/interface-probe.mjs`: `--scope`와 `--baseline`. 전부터 있던 문제는 목록에만 남고 막지
  않습니다. 사라진 링크, 버튼, 입력칸, 글은 알려 줍니다.
- `skills/frontend-ui-ux/references/operating-lanes.md`, `skills/frontend-ui-ux/references/redesign-playbook.md`,
  `skills/frontend-ui-ux/references/craft-floor.md`, `skills/frontend-ui-ux/references/house-styles.md`,
  `skills/frontend-ui-ux/references/motion-guide.md`, `skills/frontend-ui-ux/references/complete-contract.md`: 네 가지
  범위에 맞췄고 라이브러리 검색을 안내합니다.
- `skills/frontend-ui-ux/scripts/interface-probe-page.mjs`, `skills/frontend-ui-ux/scripts/interface-probe-lock.mjs`,
  `skills/frontend-ui-ux/scripts/interface-probe-rules.mjs`: 찾은 문제를 모두 기록합니다. 화면에 찍는 표만 규칙마다 열두
  곳에서 멈춥니다. 그래서 새 문제가 옛 문제 뒤에 숨지 않습니다.
- `skills/frontend-ui-ux/ATTRIBUTION.md`: 목록의 출발점이 된 사이트를 밝혔습니다.

</details>
