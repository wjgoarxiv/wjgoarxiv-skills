<p align="right"><a href="drawings.md">English</a> · <b>한국어</b></p>

# 도면 아홉 장과 3D 모델

아래 도면은 모두 `lit-schematic`(figures 플러그인)으로 그렸고, 옆의 3D 모델은 `3d-plant`(`3dscenes` 플러그인)가 그 도면을 보고 만든 것입니다. 그림을 누르면 원본 파일이 열립니다. [README](../README_ko-KR.md)로 돌아가기.

도면에 적힌 값(유량, 압력, 설정값, 크기)은 모두 예시로 지어낸 것입니다. 모델은 배치와 부품을 보여 줄 뿐, 수력이나 응력, 규격 적합성을 검토한 설계가 아닙니다. 하이드레이트 뷰셀과 반응기 원료 공급 설비를 뺀 나머지 모델 그림은 작업 초기에 단순하게 뽑은 화면이며, 이후 모델에 들어간 작은 수정은 반영되어 있지 않습니다. 예제별 파일은 [examples 폴더](../plugins/3dscenes/skills/3d-plant/examples/)에 있습니다.

## 하이드레이트 뷰셀

| P&ID | 등각 도면 |
| --- | --- |
| [![공정선 위에 렌더한 장비 그림을 올린 P&ID. 메탄 실린더, 레귤레이터 둘, 질량유량 제어기, 시린지 펌프, 투명한 수조에 잠긴 뷰셀, 고무호스 두 줄로 이어진 칠러, 가스 크로마토그래프, 데이터 수집 장치가 있다.](assets/examples/view-cell-1-drawing.webp)](assets/examples/view-cell-1-drawing.webp) | [![모든 장비에 태그가 붙고 부품표가 있는 같은 장치의 등각 선 도면.](assets/examples/view-cell-2-model.webp)](assets/examples/view-cell-2-model.webp) |

작업대 위에 놓는 실험 장치입니다. 실린더의 메탄과 시린지 펌프의 물이 고압 뷰셀로 들어가고, 뷰셀은 투명한 수조에 잠겨 있습니다. 칠러는 고무호스 두 줄과 밀폐 코일로 수조를 식힙니다. 가스 크로마토그래프가 뷰셀 위쪽 기체를 받아 조성을 재고, 릴리프 밸브는 벤트로 빠집니다. 칠러와 크로마토그래프의 겉 치수는 제조사가 공개한 값(Jeio Tech HL-10, Agilent 7890)을 따랐고, 형상은 직접 만들었으며 로고는 넣지 않았습니다.

3D 모델은 이 P&ID의 배관과 태그를 읽어 만들었습니다. P&ID에 올린 장비 그림, 등각 도면, 렌더는 모두 그 모델에서 나왔으므로 같은 태그는 세 그림에서 같은 장비를 가리킵니다. 아래 그림은 같은 카메라로 본 장면이며, 왼쪽은 선 도면이고 오른쪽은 렌더입니다.

[![둘로 나눈 한 장의 그림. 왼쪽은 실린더와 시린지 펌프의 선 도면, 오른쪽은 크로마토그래프, 수조에 잠긴 뷰셀, 칠러의 렌더이며 배관과 모서리가 경계에서 그대로 이어진다.](assets/examples/view-cell-4-same-view.webp)](assets/examples/view-cell-4-same-view.webp)

완성된 렌더:

[![실험실에 놓인 장치 렌더. 빨간 실린더, 시린지 펌프와 크로마토그래프가 놓인 작업대, 투명한 수조에 잠긴 뷰셀, 검은 호스 두 줄로 이어진 칠러가 있다.](assets/examples/view-cell-3-render.webp)](assets/examples/view-cell-3-render.webp)

STEP 파일에서는 호스 두 줄이 곧은 관으로 들어 있고, 늘어진 호스는 렌더에만 있습니다.

폴더: [`hydrate-gc`](../plugins/3dscenes/skills/3d-plant/examples/hydrate-gc/). 수조와 크로마토그래프 없이 재킷 셀만 있는 이전 버전은 [`hydrate-view-cell`](../plugins/3dscenes/skills/3d-plant/examples/hydrate-view-cell/)에 있습니다. 위 그림은 P&ID에 그림을 올리는 단계를 플러그인에 넣기 전에 만든 것이라, 폴더에 든 P&ID와 세부가 조금 다릅니다.

## 반응기 원료 공급 설비

| 도면 | 모델 렌더 |
| --- | --- |
| [![배관 위에 렌더한 장비 그림을 올린 A2 크기의 반응기 원료 공급 설비 P&ID. 원료 탱크, 원심 펌프, 쉘앤튜브 가열기, 교반 반응기, 빨간 핸들이 달린 파란 밸브, 노란 제어 밸브 둘, 계기 기호, 범례가 있다.](assets/examples/drawings/reactor-feed-train-drawing.webp)](assets/examples/drawings/reactor-feed-train-drawing.webp) | [![플랜트실 강철 바닥 위에 놓인 같은 설비의 렌더. 왼쪽에 원료 탱크, 가운데에 펌프와 가열기, 오른쪽에 키 큰 교반 반응기가 있다.](assets/examples/drawings/reactor-feed-train-render.webp)](assets/examples/drawings/reactor-feed-train-render.webp) |

원료 탱크, 원심 펌프, 쉘앤튜브 가열기, 교반 반응기에 레벨 제어 루프, 온도 제어 루프, 릴리프 밸브가 붙습니다. `3d-plant`가 이 P&ID의 배관과 태그를 읽어 모델을 만들고 부품을 하나씩 렌더하면, `lit-schematic`이 그 그림을 다시 배관 위에 올립니다. 계기 기호, 신호선, 태그, 배관 번호는 여느 P&ID와 같습니다.

폴더: [`reactor-feed-train`](../plugins/3dscenes/skills/3d-plant/examples/reactor-feed-train/)

## 2단 CO2 압축 설비

| 도면 | 모델 |
| --- | --- |
| [![594 x 340 mm 크기의 2단 CO2 압축 설비 P&ID. 녹아웃 드럼 둘, 모터가 달린 압축기 둘, 중간 냉각기, 후단 냉각기, 스필백 루프, 냉각수 배관이 있다.](assets/examples/drawings/co2-compression-drawing.webp)](assets/examples/drawings/co2-compression-drawing.webp) | [![CO2 압축 설비의 3D 모델. 긴 강철 프레임 위에 세운 드럼 둘, 압축기 둘, 냉각기와 배관이 있다.](assets/examples/drawings/co2-compression-model.webp)](assets/examples/drawings/co2-compression-model.webp) |

압축기 두 단 앞에 각각 녹아웃 드럼이 있고, 중간 냉각기와 후단 냉각기, 스필백 루프, 릴리프 밸브, 냉각수 온도 제어 루프가 붙습니다. 장비 8개, 배관 33개입니다. 규모가 큰 예제입니다. 단과 단 사이 배관이 약 5 m 올라가는데, 규칙에는 맞지만 보기에는 좋지 않습니다.

폴더: [`co2-compression`](../plugins/3dscenes/skills/3d-plant/examples/co2-compression/)

완성된 렌더:

[![플랜트 룸에서 본 완성된 CO2 압축 설비 렌더. 긴 스키드 위에 세운 드럼 둘과 압축기가 있고, 뒤쪽 벽을 따라 배관이 지난다.](assets/examples/co2-skid.webp)](assets/examples/co2-skid.webp)

## 차아염소산나트륨 주입 스키드

| 도면 | 모델 |
| --- | --- |
| [![A3 크기의 차아염소산나트륨 주입 스키드 P&ID. 저장 탱크, 보정 컬럼, 체크 밸브와 차단 밸브가 달린 상용·예비 계량 펌프, 릴리프 밸브, 레벨 제어 루프가 있다.](assets/examples/drawings/dosing-skid-drawing.webp)](assets/examples/drawings/dosing-skid-drawing.webp) | [![주입 스키드의 3D 모델. 어두운 강철 프레임 위에 큰 흰색 탱크와 벤트 배관 둘이 서 있고, 오른쪽에 밸브 묶음과 펌프 둘이 있다.](assets/examples/drawings/dosing-skid-model.webp)](assets/examples/drawings/dosing-skid-model.webp) |

탱크, 체크 밸브와 차단 밸브가 달린 상용·예비 계량 펌프, 보정 컬럼, 릴리프 밸브, 레벨 제어 루프가 PVC-U Schedule 80 배관으로 이어집니다. 기준이 되는 예제로, 모든 단계를 끝까지 거쳤습니다. 일부러 넣은 오류를 검사 단계가 잡아내는지도 확인했습니다.

폴더: [`dosing-skid`](../plugins/3dscenes/skills/3d-plant/examples/dosing-skid/)

완성된 렌더:

[![플랜트 룸에서 본 완성된 주입 스키드 렌더. 강철 바닥판 위에 흰색 탱크가 있고, 오른쪽에 펌프와 밸브 묶음이 있다.](assets/examples/drawings/dosing-skid-render.webp)](assets/examples/drawings/dosing-skid-render.webp)

## 벤젠-톨루엔 증류

| 도면 | 모델 |
| --- | --- |
| [![420 x 335 mm 크기의 벤젠-톨루엔 증류탑 공정 흐름도. 재비기, 응축기, 환류 드럼, 펌프 둘, 제어 루프 셋, 스트림 표가 있다.](assets/examples/drawings/distillation-pfd-drawing.webp)](assets/examples/drawings/distillation-pfd-drawing.webp) | [![증류 설비의 3D 모델. 강철 바닥판 위에 사다리가 달린 키 큰 탑이 서 있고, 탑 아래쪽 옆에 열교환기, 가로 드럼, 펌프 둘이 있다.](assets/examples/drawings/distillation-pfd-model.webp)](assets/examples/drawings/distillation-pfd-model.webp) |

공정 흐름도(PFD)입니다. 재비기, 응축기, 환류 드럼, 펌프 둘이 달린 트레이식 증류탑과 제어 루프 셋, 스트림 단자, 스트림 표가 있습니다. PFD는 P&ID보다 배관 중간 부품이 적어서(여기는 3개, 주입 스키드는 15개), 모델을 만들 때 참고할 세부 정보가 적습니다. 모델 그림에서는 탑 꼭대기의 벤트 배관 끝이 잘려 있습니다.

폴더: [`distillation-pfd`](../plugins/3dscenes/skills/3d-plant/examples/distillation-pfd/)

## 3종 가스 혼합 매니폴드

| 도면 | 모델 |
| --- | --- |
| [![3종 가스 혼합 매니폴드 P&ID. 실린더 셋이 각각 차단 밸브, 레귤레이터, 질량유량 제어기, 체크 밸브를 거쳐 하나의 매니폴드로 모이고, 이어서 버퍼 용기와 가스 분석기가 있다.](assets/examples/drawings/gas-mixing-manifold-drawing.webp)](assets/examples/drawings/gas-mixing-manifold-drawing.webp) | [![매니폴드의 3D 모델. 빨강, 회색, 검정 가스 실린더 셋이 서 있고 각각 위로 높은 배관이 지나며, 옆에 가스 분석기가 놓인 작업대가 있다.](assets/examples/drawings/gas-mixing-manifold-model.webp)](assets/examples/drawings/gas-mixing-manifold-model.webp) |

실린더 셋이 각각 차단 밸브, 레귤레이터, 질량유량 제어기, 체크 밸브를 거쳐 하나의 매니폴드로 합쳐지고, 압력 전송기와 릴리프 밸브가 달린 버퍼 용기와 가스 분석기로 이어집니다. 실험실 장치라서 실린더는 작업대 옆 바닥에 서 있습니다.

폴더: [`gas-mixing-manifold`](../plugins/3dscenes/skills/3d-plant/examples/gas-mixing-manifold/)

## 카트리지 여과 스키드

| 도면 | 모델 |
| --- | --- |
| [![A3 크기의 상용·예비 카트리지 여과 스키드 P&ID. 공급 펌프, 나란히 놓인 필터 하우징 둘, 벤트와 드레인, 두 하우징 양쪽의 차압 전송기가 있다.](assets/examples/drawings/filtration-skid-drawing.webp)](assets/examples/drawings/filtration-skid-drawing.webp) | [![여과 스키드의 3D 모델. 어두운 강철 프레임 위에 공급 펌프와 세워 둔 필터 하우징 둘이 있고, 파란 밸브가 달린 굵은 배관으로 이어진다.](assets/examples/drawings/filtration-skid-model.webp)](assets/examples/drawings/filtration-skid-model.webp) |

공급 펌프와 똑같은 필터 하우징 둘(하나는 상용, 하나는 예비)에 벤트, 드레인, 두 하우징 양쪽의 차압 전송기가 붙습니다. 같은 하우징이 나란히 놓이므로 배치가 제대로 되는지 시험하기 좋습니다.

폴더: [`filtration-skid`](../plugins/3dscenes/skills/3d-plant/examples/filtration-skid/)

## 파과 흡착 장치

| 도면 | 모델 |
| --- | --- |
| [![두 패널로 된 논문용 그림. 왼쪽은 가스 실린더 둘, 질량유량 제어기 둘, 컬럼이 든 오븐, 밸브, 압력 전송기, 질량분석기로 이어지는 흐름도이고, 오른쪽은 이름표가 붙은 충전 컬럼의 아이소메트릭 단면도이다.](assets/examples/drawings/adsorption-rig-drawing.webp)](assets/examples/drawings/adsorption-rig-drawing.webp) | [![흡착 장치의 3D 모델. 갈색과 회색 가스 실린더가 서 있고, 옆의 작업대 위에 계측기 상자가 놓였으며, 실린더에서 작업대로 배관이 이어진다.](assets/examples/drawings/adsorption-rig-model.webp)](assets/examples/drawings/adsorption-rig-model.webp) |

패널 둘로 된 논문용 그림입니다. 하나는 흐름도이고 다른 하나는 충전 컬럼의 아이소메트릭 단면도입니다. P&ID가 아니어서, SVG에서 P&ID를 읽는 도구는 이 그림을 받아들이지 않습니다. 그림을 눈으로 읽고 겹쳐 놓은 화면으로 확인했습니다.

폴더: [`adsorption-rig`](../plugins/3dscenes/skills/3d-plant/examples/adsorption-rig/)

## 쉘 앤 튜브 열교환기

| 도면 | 모델 |
| --- | --- |
| [![쉘 앤 튜브 열교환기의 아이소메트릭 창 단면도. 튜브측과 쉘측의 입구와 출구, 쉘, 튜브 다발, 채널 플랜지, 배플, 새들 지지대의 이름이 붙어 있다.](assets/examples/drawings/heat-exchanger-drawing.webp)](assets/examples/drawings/heat-exchanger-drawing.webp) | [![열교환기의 3D 모델. 양 끝에 플랜지가 있는 긴 가로 쉘이 새들 지지대 둘 위에 놓였고, 아래에 어두운 강철 프레임이 있다.](assets/examples/drawings/heat-exchanger-model.webp)](assets/examples/drawings/heat-exchanger-model.webp) |

기계 한 대를 이름표가 붙은 아이소메트릭 단면도로 그렸습니다. 흡착 장치처럼 P&ID가 아니라 눈으로 읽은 그림입니다. 장비가 하나이고 배관을 놓을 곳이 없어서, 그림을 읽어 만드는 경로만 따로 시험합니다.

폴더: [`heat-exchanger`](../plugins/3dscenes/skills/3d-plant/examples/heat-exchanger/)

## 직접 만들어 보기

`lit-schematic`에 P&ID를 그려 달라고 한 다음, `3d-plant`에 그 도면으로 모델을 만들어 달라고 하면 됩니다. 예를 들면 이렇게 요청합니다.

> A3 크기로 작은 물 이송 스키드의 P&ID를 그려 줘. 일일 탱크 하나, 앞뒤에 차단 밸브, 토출 쪽에 체크 밸브가 달린 원심 펌프 하나, 유량 전송기, 탱크의 레벨 전송기가 있어야 해. 장비와 배관에 번호를 붙여 줘.

그다음에는 이렇게 요청합니다.

> 이 P&ID로 3D 모델을 만들어 줘. 강철 프레임 위에 올리고, 아이소메트릭 화면을 보여 주고, 가정한 크기가 무엇인지 알려 줘.

`3d-plant`는 가정한 크기의 목록을 남기고, 도면의 모든 배관, 밸브, 태그가 모델에 들어갔는지 확인합니다.
