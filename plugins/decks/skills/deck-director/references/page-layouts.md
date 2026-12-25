# Page layouts

A left picture with text beside it on page after page is the sign that nobody chose a layout. These four carry most of a
research talk. `init` puts their styles into `css/base.css`; the colours come from `deck-tokens.json`. Copy a block,
then change the number of cells to fit the material. The body runs from x 56 to 1224 and y 160 to 676.

| The page says | Layout | Pictures |
| --- | --- | --- |
| What a study found | evidence board | 4 to 12 figures, the papers' own ones small and whole |
| How something is done, or will be | steps | one or two in each step |
| Two to four sides of one matter: background, options, risks | columns | one or two in each column |
| Several things under the same criteria: limits, plans, alternatives | matrix | one or two in each row |

A scene for teaching or for how a thing works is the exception: one large picture, short words, fewer cards.

Every content page opens the same way: the strip, the title as a label, the lead with the result.

```html
<div class="strip"><span><b>02</b>수행 연구</span><span data-role="label">5 / 12</span></div>
<h2 data-role="title" data-in><b>수행 연구 I:</b> 소성 온도별 인 흡착량</h2>
<p class="lead" data-role="lead" data-in><b data-fact="best">800 °C</b> 소성에서 <b>최대 흡착량</b>, 더 높은 온도에서는 기공이 막혀 감소</p>
```

## Evidence board

Three cards on the left name the materials or the methods. The right side shows what was measured, each figure with a
caption that names it. The band holds what follows from them.

```html
<div class="body">
  <div class="board">
    <div class="stack">
      <article class="card flat" data-role="card"><h3 data-role="heading">시료</h3><p data-role="body">굴껍데기 분말, 분쇄와 체질 뒤 두 시간 소성<br>비교 시료: 소성하지 않은 분말</p><p class="src" data-role="source">저자 외, 학술지, 연도</p></article>
      <article class="card flat" data-role="card"><h3 data-role="heading">흡착 실험</h3><p data-role="body">농도를 바꾼 등온 실험, 세 번 반복<br>오차 막대: 표준편차</p><p class="src" data-role="source">저자 외, 학술지, 연도</p></article>
      <article class="card flat" data-role="card"><h3 data-role="heading">표면 분석</h3><p data-role="body">전자현미경 관찰과 비표면적 측정<br>소성 전후를 같은 배율로 비교</p><p class="src" data-role="source">저자 외, 학술지, 연도</p></article>
    </div>
    <div class="figs" style="grid-template-columns: repeat(3, 1fr)">
      <figure><img src="../assets/a.svg" alt="소성 온도별 흡착량"><figcaption data-role="label"><b>최대 흡착량</b>과 소성 온도, 등온선 적합값</figcaption></figure>
      <figure><img src="../assets/b.svg" alt="흡착 등온선"><figcaption data-role="label"><b>등온선</b>, 점은 측정값, 선은 모델</figcaption></figure>
      <figure><img src="../assets/c.svg" alt="시간에 따른 흡착"><figcaption data-role="label"><b>흡착 속도</b>, 평형에 이르는 시간</figcaption></figure>
      <figure><img src="../assets/d.svg" alt="소성 전 표면"><figcaption data-role="label"><b>소성 전</b> 표면, 기공이 드문 상태</figcaption></figure>
      <figure><img src="../assets/e.svg" alt="소성 후 표면"><figcaption data-role="label"><b>소성 후</b> 표면, 작은 기공 증가</figcaption></figure>
      <figure><img src="../assets/f.svg" alt="비표면적 비교"><figcaption data-role="label"><b>비표면적</b> 비교, 질소 흡착법</figcaption></figure>
    </div>
  </div>
  <div class="band"><h3 data-role="heading">핵심 발견</h3><p data-role="body"><mark class="key">소성으로 기공 증가</mark>, 흡착량도 함께 증가</p><p data-role="body">지나친 온도에서는 <mark class="key">기공 막힘</mark>으로 감소</p><p data-role="body">묽은 농도의 흡착은 <mark class="key">추가 실험</mark> 필요</p></div>
</div>
```

## Steps

The order runs along the rows. The light band ties the page to what came before and what comes next.

```html
<div class="body">
  <div class="steps">
    <article class="card step" data-role="card"><div><span class="no">1</span><h3 data-role="heading">수거와 분쇄</h3><p data-role="body">양식장 껍데기를 씻어 염분을 없앤 뒤 분쇄, 체로 입도 선별</p><p class="sub" data-role="label">장비: 분쇄기, 표준체</p></div><div class="figs" style="grid-template-columns: 1fr 1fr"><figure><img src="../assets/a.svg" alt="껍데기 더미"><figcaption data-role="label">수거한 껍데기, 세척 전</figcaption></figure><figure><img src="../assets/b.svg" alt="분쇄한 가루"><figcaption data-role="label">분쇄 뒤 입도 분포</figcaption></figure></div></article>
    <article class="card step" data-role="card"><div><span class="no">2</span><h3 data-role="heading">소성</h3><p data-role="body">공기 중에서 온도와 유지 시간을 바꾼 소성, 상온까지 노 안에서 냉각</p><p class="sub" data-role="label">장비: 전기로</p></div><div class="figs" style="grid-template-columns: 1fr 1fr"><figure><img src="../assets/c.svg" alt="전기로 단면"><figcaption data-role="label">전기로 단면, 시료 위치</figcaption></figure><figure><img src="../assets/d.svg" alt="온도 이력"><figcaption data-role="label">승온과 유지, 냉각 이력</figcaption></figure></div></article>
    <article class="card step" data-role="card"><div><span class="no">3</span><h3 data-role="heading">현장 설치</h3><p data-role="body">식재 토양과 배수층 사이에 타일층 설치, 유입수와 유출수 채취</p><p class="sub" data-role="label">비교구: 같은 두께의 자갈</p></div><div class="figs" style="grid-template-columns: 1fr 1fr"><figure><img src="../assets/e.svg" alt="정원 단면"><figcaption data-role="label">정원 단면, 층별 두께</figcaption></figure><figure><img src="../assets/f.svg" alt="유입과 유출 농도"><figcaption data-role="label">강우별 유입과 유출 농도</figcaption></figure></div></article>
    <article class="card step" data-role="card"><div><span class="no">4</span><h3 data-role="heading">비료 활용</h3><p data-role="body">회수한 타일을 부수어 토양에 섞고 작물의 생체중 측정</p><p class="sub" data-role="label">조건: 온실, 6주</p></div><div class="figs" style="grid-template-columns: 1fr 1fr"><figure><img src="../assets/g.svg" alt="작물 무게"><figcaption data-role="label">처리별 생체중, 표준편차</figcaption></figure><figure><img src="../assets/h.svg" alt="타일 단면"><figcaption data-role="label">회수 타일 단면, 인 분포</figcaption></figure></div></article>
  </div>
  <div class="band light"><h3 data-role="heading">선행 연구</h3><p data-role="body">수행 연구 I의 <mark class="key">소성 조건</mark>을 그대로 사용</p><h3 data-role="heading">이어지는 연구</h3><p data-role="body">교체 시점을 <mark class="key">현장 확대 계획</mark>의 입력으로 사용</p></div>
</div>
```

## Columns

Two flat pictures fit one above the other; a picture near square stands alone and larger.

```html
<div class="body">
  <div class="columns">
    <article class="card" data-role="card"><h3 data-role="heading">굴껍데기 처리</h3><p data-role="body">해마다 나오는 껍데기의 야적과 매립<br>악취와 처리 비용이 지역의 부담으로 누적<br>주성분은 <mark class="key">탄산칼슘</mark>, 소성하면 인과 결합</p><figure><img src="../assets/a.svg" alt="야적된 껍데기"><figcaption data-role="label">해안 야적장, 처리를 기다리는 껍데기</figcaption></figure><p class="src" data-role="source">기관, 연도</p></article>
    <article class="card" data-role="card"><h3 data-role="heading">빗물 속 인</h3><p data-role="body">도로 빗물을 따라 호수로 드는 인<br>농도는 낮아도 양이 많아 <mark class="key">여름 녹조</mark>의 원인<br>하수 처리장을 거치지 않아 현장 처리 필요</p><figure><img src="../assets/c.svg" alt="녹조가 핀 호수"><figcaption data-role="label">녹조 발생 호수, 빗물 유입부 근처</figcaption></figure><p class="src" data-role="source">저자 외, 학술지, 연도</p></article>
    <article class="card" data-role="card"><h3 data-role="heading">인 비료 수급</h3><p data-role="body">매장량이 한정된 인광석, 대부분 수입에 의존<br>가격 변동이 그대로 농가의 부담으로 연결<br>빗물에서 <mark class="key">회수한 인</mark>으로 일부 대체 가능</p><figure><img src="../assets/e.svg" alt="인광석 가격"><figcaption data-role="label">인광석 가격 추이, 연평균</figcaption></figure><p class="src" data-role="source">기관, 연도</p></article>
  </div>
  <div class="band"><h3 data-role="heading">연구 목표</h3><p data-role="body">버려지는 껍데기로 <mark class="key">빗물의 인 회수</mark></p><p data-role="body">회수한 인의 <mark class="key">농지 환원</mark></p></div>
</div>
```

## Matrix

Three rows, short words in the middle, the thing on the left and its plot or plan on the right. A page of text rows
without pictures is a report.

```html
<div class="body">
  <table class="matrix">
    <tr><th data-role="heading">지금까지의 자료</th><th data-role="heading">현재 한계</th><th data-role="heading">연구 계획</th><th data-role="heading">계획한 조건</th></tr>
    <tr><td><img src="../assets/a.svg" alt="실험 농도 범위"></td><td data-role="body"><b>농도 범위</b><br>현장 빗물보다 진한 농도에서만 흡착량 측정<br>탄산과 황산 등 공존 이온의 영향은 미확인<br>묽은 구간의 등온선은 외삽한 값</td><td data-role="body"><b>저농도 흡착 실험</b><br>현장 농도에서 <mark class="key">흡착량 재측정</mark><br>공존 이온을 하나씩 더해 감소 폭 비교<br>확인 항목: 저농도 모델 적합도</td><td><img src="../assets/b.svg" alt="저농도 실험 조건"></td></tr>
    <tr><td><img src="../assets/c.svg" alt="정원 위치"></td><td data-role="body"><b>현장 수</b><br>한 장소에서 한 해 동안 운전한 자료<br>토양과 유입수가 다른 곳의 성능은 미확인<br>결빙기에는 유출수를 채취하지 못해 자료 공백</td><td data-role="body"><b>둘째 현장 운전</b><br>토양이 다른 곳에서 <mark class="key">교체 시점 확인</mark><br>결빙기를 포함한 연속 측정으로 공백 보완<br>확인 항목: 제거율의 재현성</td><td><img src="../assets/d.svg" alt="둘째 현장 배치"></td></tr>
    <tr><td><img src="../assets/e.svg" alt="재배 기간"></td><td data-role="body"><b>재배 기간</b><br>온실에서 6주 동안 기른 한 작물의 결과<br>녹지 않고 남은 인의 장기 효과는 미확인<br>강우와 기온이 변하는 노지 조건은 미반영</td><td data-role="body"><b>노지 재배</b><br>한 철 재배로 <mark class="key">장기 비료 효과</mark> 평가<br>작물 두 종을 같은 밭에서 나란히 재배<br>확인 항목: 수확량, 토양의 인 함량</td><td><img src="../assets/f.svg" alt="노지 재배 일정"></td></tr>
  </table>
  <div class="band"><h3 data-role="heading">추진 순서</h3><p data-role="body">단기: 저농도 실험과 <mark class="key">내구성 시험</mark></p><p data-role="body">중기: <mark class="key">둘째 현장</mark>과 노지 재배</p></div>
</div>
```
