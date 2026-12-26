// From measurements to findings. Nothing here opens a file or a browser.
// A finding is { page, code, level: "fail" | "warn", where, note }.

export const CODES = ["CROP", "LOW", "BROKEN", "DUP", "CLIP", "SAFE", "SMALL", "EMPTY", "THIN", "NOPIC", "OVERLAP", "CONTRAST", "CENTER", "PAD", "RANK", "EMPH", "TITLE", "LEAD", "WORD", "STATE", "FACT"];
const UNITS = ["%p?", "‰", "°C?", "℃", "[nµμmck]?m[²³23]?(?:/s)?", "mm/h", "k?g(?:/m³)?", "[mµμ]g(?:/L)?", "t", "ms", "s", "min", "h", "[kMG]?Hz", "[mk]?V", "mA", "A", "[mkMG]?Wh?", "[kM]?J(?:/\\S+)?", "mJ/cm²", "[kMG]?Pa", "bar", "m?L(?:/\\S+)?", "m?mol(?:/\\S+)?", "[mµμ]?S/c?m", "pp[mb]", "dB", "[KMGT]B", "만 ?원", "억 ?원", "조 ?원", "원", "명", "건", "배", "톤"];
const NUMBER = String.raw`(?<![\d.,A-Za-z가-힣-])[-−+]?\d[\d,]*(?:\.\d+)?`;
const WITH_UNIT = new RegExp(`${NUMBER} ?(?:${UNITS.join("|")})(?![A-Za-z0-9²³])`, "gu");
const BARE = new RegExp(`${NUMBER}(?![\\d.,]*\\d)`, "gu");
const flat = (s) => String(s).replace(/[\s,]/gu, "").replace(/μ/gu, "µ").replace(/−/gu, "-");
const cut = (s, n = 32) => (s.length > n ? `${s.slice(0, n)}…` : s);
const px = (n) => `${Number(n.toFixed(1))} px`;
const pct = (n) => `${Number((n * 100).toFixed(1))} %`;

// A title names its topic. Korean is read on its last word, English for a final period or a finite verb; a question is
// not a claim. The same reading as OF-114 in lit-pptx (scripts/craft_extras.py).
const KO_SENTENCE = /(?:니다|[어아해세에예네지군래게]요|죠|[었았였했겠됐](?:다|음)|[가-힣]다|[가-힣](?:함|됨)|[있없]음)$/u;
const KO_NOUNS = new Set(["바다", "판다", "소다", "람다", "캐나다", "어젠다", "아젠다", "포함", "보다", "감사합니다", "고맙습니다"]);
const EN_SENTENCE = /\b(?:is|are|was|were|has|have|had|will|would|can|could|should|must|does|did|\w+n't)\b|(?<=\S\s)\b(?:gr[eo]ws?|rose|rises|fell|falls|doubled|doubles|tripled|triples|halved|halves|increased|decreased|decreases|declined|improved|improves|dropped|climbed|climbs|beats|outperforms|outperformed|leads|drives|drove|shows|showed|needs|makes|reached|reaches|exceeded|exceeds|stays|stayed|remains|remained|takes|took|works|worked|saves|saved|explains|explained|matters|wins|won|lost|loses|cuts|lifts|lifted|slowed|slows|fails|failed)\b/iu;
export function sentenceTitle(text) {
  const t = text.replace(/\s+/gu, " ").trim().replace(/\s*\([^()]*\)$/u, "").replace(/["'”’]+$/u, "");
  if (!t || t.endsWith("?") || /^[“"「『‘']/u.test(t)) return false;
  if (!/[가-힣]/u.test(t)) return /[.!]$/u.test(t) || EN_SENTENCE.test(t);
  const last = t.split(" ").at(-1).replace(/[.!…]+$/u, "");
  return !KO_NOUNS.has(last) && KO_SENTENCE.test(last);
}

/** Maker words, private words and unexplained abbreviations in running text. `once` remembers what was seen. */
function wordFindings(texts, { words, terms, profile }, once) {
  const out = [];
  const lists = (from) => [
    ...(from?.words ?? []).map((w) => new RegExp(/^[\w -]+$/u.test(w) ? `\\b${w}\\b` : w.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "iu")),
    ...(from?.patterns ?? []).map((p) => new RegExp(p, "iu")),
  ];
  const sure = lists(words);
  const maybe = lists(words.maybe);
  for (const { text, where, role, ok } of texts) {
    // A private word is never repeated in a report, and neither is the text around it.
    const secret = words.private.filter((w) => w && text.toLowerCase().includes(w.toLowerCase())).length;
    if (secret) out.push({ code: "WORD", where, note: `${secret} private word${secret > 1 ? "s" : ""}`, ok });
    const found = (list) => new Set(list.map((re) => text.match(re)?.[0]).filter(Boolean));
    const hits = found(sure);
    for (const hit of hits) if (!secret) out.push({ code: "WORD", where: `${where} "${cut(text)}"`, note: `"${hit}" is about making the deck`, ok });
    // A talk may be about approvals or recordings: these words are only pointed out.
    for (const hit of found(maybe)) if (!secret) out.push({ code: "WORD", level: "warn", where: `${where} "${cut(text)}"`, note: `"${hit}" may be about making the deck`, ok });
    if (role === "source" || (text.split(" ").length > 1 && text === text.toUpperCase() && !/[가-힣]/u.test(text))) continue;
    for (const m of text.matchAll(/(?<![A-Za-z0-9&-])[A-Z]{2,6}(?=s?(?![A-Za-z0-9₀-₉&]|\.[a-z]))/gu)) {
      const short = m[0];
      if (once.has(short) || hits.has(short) || profile.knownAbbreviations.includes(short)) continue;
      once.add(short);
      const explained = new RegExp(`${short}s?\\s*[(（]|[(（][^)）]*${short}s?[^)）]*[)）]`, "u").test(text) || terms?.some((t) => t.toUpperCase().split(/[^A-Z0-9가-힣]+/u).includes(short));
      if (!explained) out.push({ code: "WORD", level: terms ? "fail" : "warn", where: secret ? where : `${where} "${cut(text)}"`, note: `${short} is not explained where it first appears`, ok });
    }
  }
  return out;
}

/** Numbers that no row of facts.json covers. In a PPTX (no marks) a number is covered when it equals a fact. */
function numberFindings(texts, facts) {
  const out = [];
  const known = new Set(facts.filter((f) => f.state !== "withdrawn").map((f) => flat(`${f.value}${f.unit ?? ""}`)));
  for (const { text, where, role, ok, marked } of texts) {
    if (role === "source") continue;
    let rest = text;
    for (const m of text.matchAll(WITH_UNIT)) {
      rest = rest.replace(m[0], " ");
      if (marked || !known.has(flat(m[0]))) out.push({ code: "FACT", where: `${where} "${cut(text)}"`, note: `${m[0]} is not tied to facts.json`, ok });
    }
    for (const m of rest.matchAll(BARE)) {
      const digits = m[0].replace(/\D/gu, "");
      if (digits.length < 3 || /^(?:19|20)\d\d$/u.test(m[0]) || (!marked && known.has(flat(m[0])))) continue;
      out.push({ code: "FACT", level: "warn", where: `${where} "${cut(text)}"`, note: `${m[0]} has no row in facts.json`, ok });
    }
  }
  return out;
}

/** Judge pages of a built deck. `facts` and `terms` are null when there is no ledger. */
export function judge(pages, { profile, words, terms = [], facts = null }) {
  const findings = [];
  const accepted = [];
  const look = [];
  const add = (page, list) => {
    for (const { ok = {}, level = "fail", code, where, note } of list) {
      if (ok[code]) accepted.push({ page, code, where, reason: ok[code] });
      else findings.push({ page, code, level, where, note });
    }
  };
  const once = new Set();
  const roles = pages.some((p) => p.roles);

  for (const p of pages) {
    const out = [];
    const content = p.kind === "content";
    const spoken = p.blocks.filter((b) => !b.quiet);
    const drawn = spoken.filter((b) => !b.svg);
    const named = (b) => `${b.where} "${cut(b.text, 24)}"`;

    const sources = new Set();
    for (const q of p.pictures) {
      if (q.broken) {
        out.push({ code: "BROKEN", where: q.name, note: "does not load", ok: q.ok });
        continue;
      }
      // A strip under one pixel is rounding. A cover or a section page may cut a picture for its look: only pointed out.
      const strip = (1 - q.visible) * Math.max(q.box[2] - q.box[0], q.box[3] - q.box[1]);
      if (q.visible < profile.crop.visible && strip >= profile.crop.px) out.push({ code: "CROP", level: content ? "fail" : "warn", where: q.name, note: `${pct(1 - q.visible)} cut away`, ok: q.ok });
      if (q.scale > profile.low.scale) out.push({ code: "LOW", where: q.name, note: `${q.pixels.join(" by ")} shown ${q.scale.toFixed(2)} times larger`, ok: q.ok });
      else if (q.scale * profile.low.wideScreen > profile.low.scale) out.push({ code: "LOW", level: "warn", where: q.name, note: `${(q.scale * profile.low.wideScreen).toFixed(2)} times larger on a 1920 screen`, ok: q.ok });
      if (q.src && q.box[2] - q.box[0] > profile.dup.width) {
        if (sources.has(q.src)) out.push({ code: "DUP", where: q.name, note: "twice on this page", ok: q.ok });
        sources.add(q.src);
      }
    }

    for (const b of drawn) {
      const over = Math.max(...b.runs.map((r) => r.cut));
      if (over > profile.clip.px) out.push({ code: "CLIP", where: named(b), note: `${px(over)} of the text cut off`, ok: b.ok });
      if (b.box && b.box[3] > profile.safe.bottom) out.push({ code: "SAFE", where: named(b), note: `ends at y ${Math.round(b.box[3])}, limit ${profile.safe.bottom - 1}`, ok: b.ok });
      const smallest = Math.max(profile.small.px, b.role === "body" ? profile.small.body ?? 0 : 0);
      const tiny = b.runs.filter((r) => !r.small && r.size < smallest);
      if (tiny.length) out.push({ code: "SMALL", where: named(b), note: `${px(Math.min(...tiny.map((r) => r.size)))}, at least ${smallest}`, ok: b.ok });
    }

    if (content && p.empty) {
      const level = p.empty.share > profile.empty.fail ? "fail" : p.empty.share > profile.empty.warn ? "warn" : null;
      if (level) out.push({ code: "EMPTY", level, where: `x ${p.empty.box[0]} to ${p.empty.box[2]}, y ${p.empty.box[1]} to ${p.empty.box[3]}`, note: `${pct(p.empty.share)} of the body is one empty rectangle`, ok: p.ok });
    }
    if (content && p.filled !== undefined && p.filled < profile.thin.warn) {
      out.push({ code: "THIN", level: p.filled < profile.thin.fail ? "fail" : "warn", where: "page", note: `${pct(p.filled)} of the body carries something, at least ${pct(p.filled < profile.thin.fail ? profile.thin.fail : profile.thin.warn)}`, ok: p.ok });
    }
    const letters = spoken.reduce((n, b) => n + b.text.replace(/\s/gu, "").length, 0);
    // Lettering inside a picture is mostly outlines and cannot be counted; the limits were measured the same way.
    if (content && letters < profile.thin.letters) {
      out.push({ code: "THIN", level: letters < profile.thin.fewLetters ? "fail" : "warn", where: "text", note: `${letters} letters outside the pictures, usually at least ${profile.thin.letters}: conditions, counts, comparisons`, ok: p.ok });
    }
    if (content) {
      // Several middling pictures carry a page as well as one large picture does, so their areas are added up.
      const area = p.pictures.filter((q) => !q.broken).map((q) => [q.box[2] - q.box[0], q.box[3] - q.box[1]])
        .reduce((sum, [w, h]) => sum + (Math.min(w, h) >= profile.nopic.side ? w * h : 0), 0) / (1280 * 720);
      if (area < profile.nopic.share) out.push({ code: "NOPIC", where: "page", note: `pictures cover ${pct(area)} of the page, at least ${pct(profile.nopic.share)}`, ok: p.nopic ? { NOPIC: p.nopic } : p.ok });
      else if (profile.nopic.pictures) {
        const count = p.pictures.filter((q) => !q.broken && Math.min(q.box[2] - q.box[0], q.box[3] - q.box[1]) >= profile.nopic.side).length;
        if (count < profile.nopic.pictures) out.push({ code: "NOPIC", where: "page", note: `${count} picture${count === 1 ? "" : "s"}, at least ${profile.nopic.pictures}, a study 4 or more; give each its own box and caption`, ok: p.nopic ? { NOPIC: p.nopic } : p.ok });
      }
    }

    drawn.forEach((a, i) => {
      for (let j = i + 1; j < drawn.length; j++) {
        const b = drawn[j];
        if (a.under.includes(p.blocks.indexOf(b)) || b.under.includes(p.blocks.indexOf(a))) continue;
        let most = null;
        for (const q of a.runs.flatMap((r) => r.rects)) for (const r of b.runs.flatMap((r) => r.rects)) {
          const w = Math.min(q[2], r[2]) - Math.max(q[0], r[0]);
          const h = Math.min(q[3], r[3]) - Math.max(q[1], r[1]);
          if (w > profile.overlap.px && h > profile.overlap.px && w * h > (most?.[0] ?? 0) * (most?.[1] ?? 0)) most = [w, h];
        }
        if (most) out.push({ code: "OVERLAP", where: `${named(a)} and ${named(b)}`, note: `share ${Math.round(most[0])} by ${Math.round(most[1])} px`, ok: { ...a.ok, ...b.ok } });
      }
    });

    for (const b of drawn) {
      const low = b.runs.filter((r) => r.contrast != null).map((r) => ({ ...r, need: r.size >= profile.contrast.largePx || (r.bold && r.size >= profile.contrast.largeBoldPx) ? profile.contrast.large : profile.contrast.text })).filter((r) => r.contrast < r.need).sort((x, y) => x.contrast / x.need - y.contrast / y.need)[0];
      if (low) out.push({ code: "CONTRAST", where: `${b.where} "${cut(low.text.trim(), 24)}"`, note: `${low.contrast.toFixed(2)}, at least ${low.need}`, ok: b.ok });
    }

    for (const l of p.labels) {
      const h = l.box[3] - l.box[1];
      const mid = (b, i) => (b[i] + b[i + 2]) / 2;
      const off = [l.across ? Math.abs(mid(l.text, 0) - mid(l.box, 0)) : 0, Math.abs(mid(l.text, 1) - mid(l.box, 1))];
      if (Math.max(...off) > profile.center.px && Math.max(...off) > profile.center.share * h) out.push({ code: "CENTER", where: l.where, note: `text is ${px(Math.max(...off))} off the middle of its box`, ok: l.ok });
    }
    for (const c of p.cards) {
      const uneven = [["left", "right"], ["top", "bottom"]].filter(([a, b]) => {
        const [x, y] = [c.pad[a], c.pad[b]];
        return x !== undefined && Math.abs(x - y) > profile.pad.px && Math.max(x, y) > profile.pad.ratio * Math.max(0, Math.min(x, y));
      });
      // Content that is merely shorter than its card leaves room below: a warning, EMPTY judges the size of the hole.
      const short = uneven.every(([a]) => a === "top" && c.pad.bottom > c.pad.top);
      if (uneven.length) out.push({ code: "PAD", level: short ? "warn" : "fail", where: c.where, note: uneven.map(([a, b]) => `${a} ${Math.round(c.pad[a])}, ${b} ${Math.round(c.pad[b])} px`).join("; "), ok: c.ok });
      if (!c.card || (c.hangul < profile.emph.hangul && c.latin < profile.emph.words)) continue;
      if (c.keys !== 1) out.push({ code: "EMPH", where: c.where, note: c.keys ? `${c.keys} key phrases, one is enough` : "a long card without a key phrase", ok: c.ok });
      if (c.marked > profile.emph.marked) out.push({ code: "EMPH", level: "warn", where: c.where, note: `${pct(c.marked)} of the text is marked`, ok: c.ok });
    }

    for (const b of drawn) if (b.role === "title" && sentenceTitle(b.text)) out.push({ code: "TITLE", where: named(b), note: "a sentence; name the topic and put the claim in the lead", ok: b.ok });
    for (const b of drawn) if (b.role !== "title" && /^h[2-6]\b/u.test(b.where) && sentenceTitle(b.text)) out.push({ code: "TITLE", level: "warn", where: named(b), note: "a heading that is a sentence", ok: b.ok });
    if (content && roles && profile.lead) {
      const lead = drawn.find((b) => b.role === "lead");
      if (!lead) out.push({ code: "LEAD", where: "page", note: "no line under the title that says the result", ok: p.ok });
      else if (lead.box && lead.box[3] - lead.box[1] > 1.7 * lead.size) out.push({ code: "LEAD", level: "warn", where: named(lead), note: "runs over one line", ok: lead.ok });
    }

    const texts = spoken.map((b) => ({ text: b.text, where: b.where, role: b.role, ok: b.ok }));
    out.push(...wordFindings([...texts, ...p.alts.map((text) => ({ text, where: "alt text", role: "source", ok: {} }))], { words, terms, profile }, once));

    const other = Object.entries(p.states ?? {}).find(([, text]) => text !== p.text);
    if (other) {
      const [name, text] = other;
      out.push({ code: "STATE", where: difference(p.text, text), note: `${name} shows other text than the still page`, ok: p.ok });
    }

    if (facts) {
      out.push(...numberFindings(spoken.map((b) => ({ ...b, text: b.loose, marked: true })), facts));
      for (const f of p.facts) {
        const row = facts.find((x) => x.id === f.id);
        const where = `data-fact ${f.id}`;
        if (!row) out.push({ code: "FACT", where, note: "has no row in facts.json", ok: f.ok });
        else if (row.state === "withdrawn") out.push({ code: "FACT", where, note: "was withdrawn", ok: f.ok });
        else if (flat(f.text) !== flat(`${row.value}${row.unit ?? ""}`)) out.push({ code: "FACT", where, note: `shows "${f.text}", facts.json says "${`${row.value} ${row.unit ?? ""}`.trim()}"`, ok: f.ok });
      }
    }
    add(p.page, out);
    for (const e of p.edges ?? []) look.push({ page: p.page, code: "BAKED", where: e.name, note: `drawing reaches the ${e.sides.join(", ")} edge; look whether the file itself is cut` });
  }

  // One airy page or one sentence title can have a reason. On many pages it is the look of the deck, so it no longer counts.
  for (const code of ["THIN", "TITLE"]) {
    const same = accepted.filter((a) => a.code === code);
    const excused = new Set(same.map((a) => a.page)).size;
    if (excused <= Math.max(1, profile.thin.excused * pages.filter((p) => p.kind === "content").length)) continue;
    for (const a of same) {
      accepted.splice(accepted.indexOf(a), 1);
      findings.push({ page: a.page, code, level: "fail", where: a.where, note: `excused on ${excused} pages, too many for an exception: "${cut(a.reason)}"` });
    }
  }

  if (roles) for (const [page, list] of rank(pages, profile)) add(page, list);
  const order = new Map(pages.map((p, i) => [p.page, i]));
  findings.sort((a, b) => order.get(a.page) - order.get(b.page) || CODES.indexOf(a.code) - CODES.indexOf(b.code));
  const skipped = [];
  if (!roles) skipped.push({ codes: ["RANK", "EMPH", "TITLE", "LEAD"], reason: "no element carries data-role" });
  if (!facts) skipped.push({ codes: ["FACT"], reason: "there is no facts.json" });
  return { findings, accepted, look, skipped };
}

/** The first words two texts do not share. */
function difference(a, b) {
  const [x, y] = [a.split(" "), b.split(" ")];
  const i = x.findIndex((w, k) => w !== y[k]);
  const at = i < 0 ? x.length : i;
  return `"${cut(x.slice(at, at + 4).join(" "))}" against "${cut(y.slice(at, at + 4).join(" "))}"`;
}

/** Sizes by role: the source below the body, and one size per role over all content pages. */
function rank(pages, profile) {
  const out = [];
  const content = pages.filter((p) => p.kind === "content");
  const sized = (p) => p.blocks.filter((b) => b.role && !b.quiet && !b.svg);
  const usual = new Map();
  for (const p of content) for (const b of sized(p)) {
    const sizes = usual.get(b.role) ?? usual.set(b.role, new Map()).get(b.role);
    sizes.set(b.size, (sizes.get(b.size) ?? 0) + 1);
  }
  for (const [role, sizes] of usual) usual.set(role, [...sizes].sort((a, b) => b[1] - a[1])[0][0]);
  for (const p of content) {
    const list = [];
    const body = Math.min(...sized(p).filter((b) => b.role === "body").map((b) => b.size));
    for (const b of sized(p)) {
      const where = `${b.where} "${cut(b.text, 24)}"`;
      if (b.role === "source" && b.size >= body) list.push({ code: "RANK", where, note: `source text of ${px(b.size)}, body text is ${px(body)}`, ok: b.ok });
      else if (Math.abs(b.size - usual.get(b.role)) > profile.rank.px) list.push({ code: "RANK", where, note: `${b.role} of ${px(b.size)}, ${px(usual.get(b.role))} elsewhere`, ok: b.ok });
    }
    out.push([p.page, list]);
  }
  return out;
}

/** WORD and FACT over plain slide texts, for a PPTX. */
export function judgeText(slides, { profile, words, terms = [], facts = null }) {
  const once = new Set();
  const findings = slides.flatMap(({ page, texts }) => {
    const rows = texts.map((text) => ({ text, where: "text" }));
    return [...wordFindings(rows, { words, terms, profile }, once), ...(facts ? numberFindings(rows, facts) : [])]
      .map(({ code, level = "fail", where, note }) => ({ page, code, level, where, note }));
  });
  const skipped = [{ codes: CODES.filter((c) => c !== "WORD" && c !== "FACT"), reason: "a PPTX is read for its text only" }];
  if (!facts) skipped.push({ codes: ["FACT"], reason: "there is no facts.json" });
  return { findings, accepted: [], look: [], skipped };
}
