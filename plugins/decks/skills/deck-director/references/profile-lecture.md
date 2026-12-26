# Profile: lecture

For people who learn the matter now: a lecture, a class, a workshop, training. Start the folder with
`deck.mjs init my-deck --profile lecture`; it brings the larger type of `css/profile.css`.

Everything in `profile-academic.md` holds, except these lines. What the user says wins over both.

| Topic | Default | Why | Exception |
| --- | --- | --- | --- |
| Order | Show the thing being done before any table about it. Mark that picture with `data-scene`; `ledger` names a table that comes first. | A table is understood only after the thing itself. | None: a course for experts takes `academic`. |
| Size | Title 40, lead 24, body 22, label 18, source 13. `check` fails body text under 20 px. | The last row reads it too, and learners read slower than specialists. | Labels inside a paper's own figure. |
| Pictures | One large picture that carries the page, or up to three small ones that show steps of one thing. | A learner needs to know where to look. | A page that compares many samples. |
| Words | One idea a page, two or three short remarks beside the picture, each new word explained where it first stands. | What is not on the page is spoken. | A page of exercises. |
| Sources | Only under a figure or a number taken from someone else. The rest goes into the notes or one page at the end. | A learner does not look them up during the hour. | A course on reading papers. |
| Band | A question to think about, something to try, or the one sentence to keep. | The class does something with the page. | The last page sums up. |
| Empty space | `check` fails a page of which under 40 % holds anything. Do not fill it with facts. | Room around the picture helps here. | |

## A scene page

The picture stands left and large, the remarks follow what happens in it. Copy it, then change the number of remarks.

```html
<div class="body">
  <div class="scene" style="grid-template-columns: minmax(0, 1fr) 600px">
    <figure data-scene><img src="../assets/a.svg" alt="비가 내리는 빗물정원의 단면"><figcaption data-role="label">위에서부터 식물, 흙, <b>타일층</b>, 자갈</figcaption></figure>
    <div class="remarks">
      <article class="card remark" data-role="card"><span class="no">1</span><div><h3 data-role="heading">빗물 유입</h3><p data-role="body">도로를 씻은 빗물에 <mark class="key">녹은 인</mark>이 섞여 들어옴</p></div></article>
      <article class="card remark" data-role="card"><span class="no">2</span><div><h3 data-role="heading">타일층 통과</h3><p data-role="body">굴껍데기 타일이 물속의 <mark class="key">인을 흡착</mark></p></div></article>
      <article class="card remark" data-role="card"><span class="no">3</span><div><h3 data-role="heading">맑은 물 배출</h3><p data-role="body">자갈층을 지나 <mark class="key">배수관</mark>으로 이동</p></div></article>
    </div>
  </div>
  <div class="band"><h3 data-role="heading">생각해 볼 질문</h3><p data-role="body">타일을 자갈로 바꾸면 인은 <mark class="key">어디로</mark> 갈까?</p></div>
</div>
```
