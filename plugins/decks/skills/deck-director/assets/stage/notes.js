// The user's notes on the running deck: click a part, write, save. Only `deck.mjs notes` adds this script to a page,
// so it never travels with the talk. While the server is off, notes wait in the browser.
(() => {
  const { deck, types } = document.currentScript.dataset;
  const TYPES = JSON.parse(types);
  const STATES = { open: "열림", ask: "확인 요청", done: "반영됨", hold: "보류" };
  const slides = [...document.querySelectorAll(".deck > .slide")];
  const KEY = `deck-notes-${deck}`;
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
  const store = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let items = load(KEY);
  let queue = load(`${KEY}-queue`);
  let picking = true;
  let draft = null;
  let online = true;

  // A page is known by its file name, which the build writes in a comment before it.
  const pages = slides.map((s) => {
    let n = s.previousSibling;
    while (n && n.nodeType !== Node.COMMENT_NODE) n = n.previousSibling;
    return n.data.trim().replace(/\.html$/, "");
  });
  const now = () => slides.findIndex((s) => s.classList.contains("on"));
  const pathOf = (el) => {
    const steps = [];
    for (let e = el; !e.classList.contains("slide"); e = e.parentElement) {
      const same = [...e.parentElement.children].filter((c) => c.localName === e.localName && c.namespaceURI === e.namespaceURI);
      steps.unshift(`${CSS.escape(e.localName)}:nth-of-type(${same.indexOf(e) + 1})`);
    }
    return steps.length ? `:scope > ${steps.join(" > ")}` : "";
  };
  const find = (x) => {
    const s = slides[pages.indexOf(x.page)];
    return s && (x.path ? s.querySelector(x.path) : s);
  };
  const holds = (el) => (el.getAttribute("src") || el.textContent || el.getAttribute("alt") || "").replace(/\s+/g, " ").trim().slice(0, 300);

  const host = document.createElement("div");
  host.id = "deck-notes";
  host.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    * { box-sizing: border-box; margin: 0; }
    :host { font: 400 14px/1.45 Pretendard, system-ui, sans-serif; color: #1b1d22; word-break: keep-all; }
    button, select, a.shot { font: 700 14px/1 Pretendard, system-ui, sans-serif; min-height: 44px; padding: 0 14px; border: 1px solid #8a909b; border-radius: 8px; background: #fff; color: #1b1d22; cursor: pointer; }
    a.shot { display: inline-flex; align-items: center; text-decoration: none; }
    button:hover, a.shot:hover { background: #eef1f5; }
    button.main { background: #1f5fd0; border-color: #1f5fd0; color: #fff; }
    button.main:hover { background: #184ca8; }
    button:disabled { color: #6b7280; cursor: default; }
    :focus-visible { outline: 3px solid #1f5fd0; outline-offset: 2px; }
    [hidden] { display: none !important; }
    .bar, .pop, .list { pointer-events: auto; position: fixed; background: #fff; border: 1px solid #8a909b; border-radius: 12px; box-shadow: 0 6px 24px rgb(0 0 0 / .22); }
    .bar { right: 12px; bottom: 12px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px; max-width: calc(100vw - 24px); }
    .bar span { padding: 0 6px; color: #4b515c; }
    .pop { width: min(360px, calc(100vw - 24px)); padding: 14px; display: grid; gap: 10px; }
    .quote { color: #4b515c; max-height: 42px; overflow: hidden; overflow-wrap: anywhere; }
    textarea { width: 100%; height: 96px; padding: 10px; border: 1px solid #8a909b; border-radius: 8px; font: inherit; font-size: 16px; color: inherit; background: #fff; resize: vertical; }
    select { width: 100%; font-weight: 400; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; }
    .row i { flex: 1; }
    .list { right: 12px; bottom: 84px; width: min(400px, calc(100vw - 24px)); max-height: min(60vh, 540px); overflow: auto; padding: 14px; }
    .bar.top { bottom: auto; top: 12px; }
    .list.top { bottom: auto; top: 84px; }
    .it { padding: 12px 0; border-top: 1px solid #dde1e7; display: grid; gap: 8px; }
    .it:first-child { border-top: 0; }
    .it p { white-space: pre-wrap; overflow-wrap: anywhere; }
    .it small { font-size: 13px; color: #4b515c; }
    .box { position: fixed; border: 2px solid #1f5fd0; background: rgb(31 95 208 / .1); border-radius: 3px; }
    .box.sel { border-width: 3px; }
    .pin { pointer-events: auto; position: fixed; width: 28px; height: 28px; min-height: 0; padding: 0; border-radius: 14px; border: 2px solid #fff; background: #b4410e; color: #fff; box-shadow: 0 1px 5px rgb(0 0 0 / .45); font-size: 13px; }
    .pin:hover { background: #8f330a; }
    .pin.ask { background: #6d28d9; }
    .pin.done, .pin.hold { background: #4b515c; }
  </style>
  <div class="box" id="hover" hidden></div><div class="box sel" id="sel" hidden></div><div id="pins"></div>
  <section class="list" id="list" aria-label="메모 목록" hidden></section>
  <div class="bar" id="bar" role="toolbar" aria-label="메모 도구"><button id="mode"></button><button id="toggle" aria-controls="list" aria-expanded="false"></button><button id="move">위로</button><span id="state" role="status"></span></div>
  <section class="pop" id="pop" role="dialog" aria-label="메모 쓰기" hidden>
    <div class="quote" id="quote"></div>
    <textarea id="text" aria-label="메모" placeholder="여기를 어떻게 고칠까요?"></textarea>
    <select id="type" aria-label="무엇에 대한 메모인가요"><option value="">종류는 고르지 않아도 됩니다</option></select>
    <div class="row"><button id="up">더 넓게</button><i></i><button id="cancel">취소</button><button id="save" class="main">저장</button></div>
  </section>`;
  document.body.append(host);
  const $ = (id) => root.getElementById(id);
  const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
  $("type").append(...Object.entries(TYPES).map(([value, label]) => make("option", label, { value })));

  // Every change waits in a queue until the server has taken it.
  let busy = false;
  const sync = async () => {
    if (busy) return;
    busy = true;
    try {
      while (queue.length) {
        const r = await fetch("/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(queue[0]) });
        if (!r.ok) throw new Error(r.status);
        queue.shift();
        store(`${KEY}-queue`, queue);
      }
      const r = await fetch("/notes", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const fresh = await r.json();
      if (!queue.length) store(KEY, items = fresh);
      online = true;
    } catch {
      online = false;
    }
    busy = false;
    draw();
  };
  const change = (op, next) => {
    items = next;
    queue.push(op);
    store(KEY, items);
    store(`${KEY}-queue`, queue);
    draw();
    sync();
  };

  const cover = (box, el) => {
    const r = el?.isConnected && el.getBoundingClientRect();
    box.hidden = !r || !r.width;
    if (!box.hidden) Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  };
  const aim = (el) => {
    draft.el = el;
    Object.assign(draft.item, { path: pathOf(el), tag: el.localName.toLowerCase(), content: holds(el) });
    $("up").disabled = el.classList.contains("slide");
    $("quote").textContent = draft.item.selected || el.getAttribute("alt") || draft.item.content;
  };
  const open = (el, x, y, item) => {
    draft = { el, item: item ? { ...item } : { id: [...crypto.getRandomValues(new Uint8Array(6))].map((b) => (b % 36).toString(36)).join(""), page: pages[now()], selected: String(getSelection()).trim().slice(0, 300) } };
    if (!item) aim(el);
    else {
      $("up").disabled = !el || el.classList.contains("slide");
      $("quote").textContent = el ? item.selected || el.getAttribute("alt") || item.content : "이 부분은 지금 쪽에 없습니다.";
    }
    $("text").value = item?.note ?? "";
    $("type").value = item?.type ?? "";
    $("hover").hidden = true;
    $("pop").hidden = false;
    const p = $("pop").getBoundingClientRect();
    $("pop").style.left = `${Math.max(12, Math.min(innerWidth - p.width - 12, x + 14))}px`;
    $("pop").style.top = `${Math.max(12, Math.min(innerHeight - p.height - 12, y + 14))}px`;
    $("text").focus();
    layout();
  };
  const close = () => {
    draft = null;
    $("pop").hidden = true;
    layout();
  };
  const save = () => {
    const note = $("text").value.trim();
    if (!note) return $("text").focus();
    const { id, page, path, tag, content, selected } = draft.item;
    const said = { id, page, path, tag, content, selected, note, type: $("type").value };
    const old = items.find((i) => i.id === id);
    const next = { ...old, ...said, state: old && old.note === note && old.path === path ? old.state : "open" };
    close();
    change({ save: said }, old ? items.map((i) => (i === old ? next : i)) : [...items, next]);
  };
  const turn = (x) => {
    if (pages.includes(x.page)) location.hash = `#${pages.indexOf(x.page) + 1}`;
  };

  function layout() {
    cover($("sel"), draft?.el);
    const page = pages[now()];
    for (const pin of root.querySelectorAll(".pin")) {
      const x = items.find((i) => i.id === pin.dataset.id);
      const r = x?.page === page && find(x)?.getBoundingClientRect();
      pin.hidden = !r || !r.width;
      if (pin.hidden) continue;
      const n = items.filter((i) => i.page === x.page && i.path === x.path).indexOf(x);
      pin.style.left = `${Math.max(2, Math.min(innerWidth - 30, r.left - 26 + n * 32))}px`;
      pin.style.top = `${Math.max(2, Math.min(innerHeight - 30, r.top - 14))}px`;
    }
  }
  const row = (x, i) => {
    const d = make("div", "", { className: "it" });
    const buttons = make("div", "", { className: "row" });
    const button = (label, onclick) => buttons.append(make("button", label, { onclick }));
    const where = pages.includes(x.page) ? `${pages.indexOf(x.page) + 1}쪽` : `${x.page} (없는 쪽)`;
    d.append(make("p", `${i + 1}. ${x.note}`), make("small", [where, STATES[x.state], TYPES[x.type]].filter(Boolean).join(" · ")));
    if (x.say) d.append(make("p", `답: ${x.say}`));
    button("고치기", () => { turn(x); setTimeout(() => open(find(x), 400, 120, x)); });
    button(x.state === "open" || x.state === "ask" ? "보류" : "다시 열기", () => {
      const state = x.state === "open" || x.state === "ask" ? "hold" : "open";
      change({ state: { id: x.id, state } }, items.map((o) => (o.id === x.id ? { ...o, state } : o)));
    });
    button("지우기", () => {
      if (draft?.item.id === x.id) close();
      change({ del: x.id }, items.filter((o) => o.id !== x.id));
    });
    if (x.state === "done") for (const [when, label] of [["before", "고치기 전"], ["after", "고친 뒤"]]) {
      buttons.append(make("a", label, { className: "shot", href: `/notes/${x.id}-${when}.png`, target: "_blank", rel: "noopener" }));
    }
    d.append(buttons);
    return d;
  };
  function draw() {
    $("mode").textContent = picking ? "메모 켜짐 (C)" : "메모 꺼짐 (C)";
    $("mode").className = picking ? "main" : "";
    $("mode").setAttribute("aria-pressed", picking);
    $("toggle").textContent = `목록 ${items.length}`;
    $("state").textContent = online ? "저장됨" : `서버가 꺼짐. ${queue.length}건은 이 브라우저에 보관 중`;
    document.documentElement.style.cursor = picking ? "crosshair" : "";
    $("pins").replaceChildren(...items.map((x, i) => {
      const pin = make("button", i + 1, { className: `pin ${x.state}`, title: x.note, onclick: (e) => open(find(x), e.clientX, e.clientY, x) });
      pin.dataset.id = x.id;
      pin.setAttribute("aria-label", `메모 ${i + 1} 고치기, ${STATES[x.state]}`);
      return pin;
    }));
    $("list").replaceChildren(...(items.length ? items.map(row) : [make("p", "아직 메모가 없습니다. 쪽에서 고칠 곳을 누르세요.")]));
    layout();
  }
  const pick = (on) => {
    picking = on;
    $("hover").hidden = true;
    draw();
  };

  $("mode").onclick = () => pick(!picking);
  $("toggle").onclick = () => {
    $("list").hidden = !$("list").hidden;
    $("toggle").setAttribute("aria-expanded", !$("list").hidden);
  };
  $("move").onclick = () => {
    const up = $("bar").classList.toggle("top");
    $("list").classList.toggle("top", up);
    $("move").textContent = up ? "아래로" : "위로";
  };
  $("save").onclick = save;
  $("cancel").onclick = close;
  $("up").onclick = () => {
    aim(draft.el.parentElement);
    layout();
  };

  const target = (e) => (picking && e.target !== host && e.target.closest?.(".slide") ? e.target : null);
  addEventListener("mousemove", (e) => { if (!draft) cover($("hover"), target(e)); }, true);
  addEventListener("click", (e) => {
    const el = target(e);
    if (!el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (draft) $("text").value.trim() ? save() : close();
    open(el, e.clientX, e.clientY);
  }, true);
  // Typing and pressing buttons must not turn the page.
  host.addEventListener("keydown", (e) => {
    const typing = $("pop").contains(root.activeElement);
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && draft) {
      e.preventDefault();
      save();
    }
    if (e.key === "Escape" && !e.isComposing) close();
    if (typing || e.key === "Enter" || e.key === " ") e.stopPropagation();
  });
  addEventListener("keydown", (e) => { if (e.code === "KeyC" && !e.metaKey && !e.ctrlKey && !e.altKey) pick(!picking); });
  addEventListener("focus", sync);
  addEventListener("resize", layout);
  setInterval(layout, 250);
  draw();
  sync();
})();
