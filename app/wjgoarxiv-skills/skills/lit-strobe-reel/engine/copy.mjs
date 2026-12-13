// the words a film may show. Everything drawn has to come from its own copy; production data never does.
const norm=s=>String(s).normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}+-]+/gu," ").trim();
export const copyOf=(cfg,pack)=>[[...cfg.words,...cfg.sub].join(" "),...cfg.acts.map(a=>a.label),...cfg.page||[],...cfg.card||[],...cfg.lines||[],...cfg.labels||[],...pack.signs||[]].map(norm);
/** a test for drawn text: a whole line of the copy, a run of whole words of one, the head of a word, or a single glyph */
export function judge(cfg,pack){const copy=copyOf(cfg,pack),heads=cfg.words.map(norm);return s=>{const t=norm(s);return[...t].length<2||copy.some(c=>(" "+c+" ").includes(" "+t+" "))||heads.some(w=>w.startsWith(t))}}
// words of the request a film may not draw: the subject is implied by the motif, never named. Quoted words are the user's copy and stay usable.
const STOCK=new Set("영상 비디오 뮤직 비주얼 짧은 대한 관한 위한 하는 되는 video film clip music visual short about the and with for".split(" "));
const PARTICLE=["에서","으로","까지","에게","처럼","이며","이","가","은","는","을","를","에","의","로","과","와","도","만","들","엔","며"];
const stem=w=>{for(const p of PARTICLE)if(w.endsWith(p)&&[...w].length-[...p].length>=2)return w.slice(0,-p.length);return w};
const terms=s=>norm(s).split(" ").map(stem).filter(w=>[...w].length>=(/^[a-z0-9+-]+$/.test(w)?3:2)&&!STOCK.has(w));
/** a test for drawn text: the request word it repeats, or null */
export function echoes(request){const said=terms(String(request).replace(/["“”‘’「」『』][^"“”‘’「」『』]*["“”‘’「」『』]/g," "));
 return s=>{for(const t of terms(s))for(const w of said)if(w.startsWith(t)||t.startsWith(w))return w;return null}}
/** production data: counts with a unit, codes, timecodes, sizes, fractions */
export const slop=s=>/\d[\d.,]*\s*(stars?|points?|pts|px|f|fps|bpm|frames?|beats?|s|sec|ms|%|db|hz|cm\/s)(?![\p{L}\p{N}])|(?<!\p{L})(seed|fig|frame|step|beat|take|x|y)\.?\s*\d|\d\s*[x×]\s*\d|\d\s*\/\s*\d|\d\d:\d\d/iu.test(s);
