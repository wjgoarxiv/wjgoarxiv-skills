# Profile: briefing

For people who decide: a report to a head of department, a request for money or approval, a status meeting.

**The lane first.** A briefing goes to the composition lane: load `decks:lit-pptx`, hand it the order below, and leave
`profile:` out of its frontmatter (it knows only `academic`). Stay here only when the briefing rests on many figures or
needs a layout of its own; then start with `deck.mjs init my-deck --profile briefing`.

Everything in `profile-academic.md` holds, except these lines. What the user says wins over both.

| Topic | Default | Why | Exception |
| --- | --- | --- | --- |
| Order | The first content page asks for the decision and gives two or three reasons. Then the options, the evidence, the open risks. Mark the request with `data-decision`; `ledger` names a first page without it. | They may stop you after one page, and that page must be enough. | A report that asks for nothing: say on the first page what changed. |
| Options | Side by side under the same criteria, the present way among them, the proposal marked as such. | A proposal alone cannot be judged. | Only one way is allowed. |
| Unknowns | Write what is not known yet, cost first, with who finds it out. Never fill it in. | They will ask, and a guess costs trust. | |
| Size | Title 38, lead 22, body 19, label 16, source 12. `check` fails body text under 18 px. | It is read in a meeting room and again on paper. | |
| Pictures | One a page is enough. A plot must be readable at its size; otherwise write its number large and show the thing. | A small plot says only that there is data. | |
| Sources | One line at the foot of the page. | They ask who says so, not on which page. | |
| Empty space | `check` fails a page of which under 40 % holds anything. | Few words are the aim here. | |

## A decision page

What is asked stands left, the reasons right, each with its number.

```html
<div class="body">
  <div class="decision" data-decision>
    <div class="ask"><h3 data-role="heading">승인을 요청하는 내용</h3><p class="what" data-role="ask">타일 바닥 채택과<br>교체 주기</p><figure><img src="../assets/a.svg" alt="타일층을 넣은 빗물정원"></figure><p data-role="body">대상: 새로 짓는 빗물정원</p></div>
    <div class="reasons">
      <article class="card reason" data-role="card"><p class="big" data-role="big">효과</p><div><h3 data-role="heading">빗물 속 인 제거</h3><p data-role="body">같은 비에서 자갈보다 높은 제거율, 여러 번의 강우에서 확인</p></div><figure><img src="../assets/b.svg" alt="굴껍데기 타일"></figure></article>
      <article class="card reason" data-role="card"><p class="big" data-role="big">기간</p><div><h3 data-role="heading">한 번 깔고 쓰는 기간</h3><p data-role="body">교체 기준에 닿을 때까지 계절이 여러 번 지나도 사용</p></div><figure><img src="../assets/c.svg" alt="인으로 찬 타일"></figure></article>
      <article class="card reason" data-role="card"><p class="big" data-role="big">재사용</p><div><h3 data-role="heading">다 쓴 타일의 비료 효과</h3><p data-role="body">화학 비료에 가까운 상추 생체중, 온실 재배로 확인</p></div><figure><img src="../assets/d.svg" alt="타일로 기른 상추"></figure></article>
    </div>
  </div>
  <p class="src" data-role="source">저자 외, 학술지, 연도</p>
</div>
```

For options, use the columns of `page-layouts.md` with `class="card option"`, a `<span class="chip" data-role="label">` on
top of each and `class="card option chosen"` on the proposal.
