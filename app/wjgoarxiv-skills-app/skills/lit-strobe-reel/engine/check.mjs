// loads film.json with its pack and refuses wrong settings by name
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url"; import { CORE, LAYOUTS, pickLayout } from "./blocks.mjs"; import { blockCues } from "./audio.mjs"; import { slop, echoes } from "./copy.mjs";
export class Bad extends Error{}
const PACKS=path.join(path.dirname(fileURLToPath(import.meta.url)),"../packs"),LOOKS=path.join(path.dirname(fileURLToPath(import.meta.url)),"../looks");
// faces a film may pick; "system" ones must be installed, the rest ship in the plugin (see FONTS in make.mjs)
export const FACES={display:["helvetica","archivo","archivo-condensed","archivo-expanded","jetbrains","vt323","silkscreen"],mono:["jetbrains","jetbrains-nf","vt323","silkscreen"],hangul:["pretendard"]};
/** the frame size a film may ask for: [width, height], 16:9, 640 to 3840 wide; 1280 x 720 when left out */
export function sizeOf(v,bad){if(v===undefined)return[1280,720];if(!Array.isArray(v)||v.length!==2||!v.every(Number.isInteger))bad('"size" must be [width, height] in whole pixels');const[w,h]=v;if(w<640||w>3840)bad('size: the width must be 640 to 3840 pixels');if(w*9!==h*16)bad(`size: ${w} x ${h} is not 16:9 (try ${w-w%16} x ${(w-w%16)*9/16})`);return[w,h]}
/** transitions a film may put on a block's first beat; the page (engine/reel.html) reads them by this index */
export const CUT_KINDS=["push","whip","wipe","zoom","leak","luma"];
export const POST=["grain","dust","hal","vig","ca","crt","ton","tint","scan"];
// the engine helpers make.mjs writes onto the page beside the pack; a top-level pack name like one of them breaks the page
const PAGE_NAMES=/^\s*(?:function\*?|const|let|var|class)\s+(resolvePost|causeFinish|drift|frameInset|drawFrame|soften|phase)\b/m;
/** the look a film names (poster when none), with the film's own settings laid over it */
export function lookOf(cfg,bad){const name=cfg.look===undefined?"poster":String(cfg.look),f=path.join(LOOKS,name+".json");
 if(!/^[a-z]+$/.test(name)||!existsSync(f))bad(`no look "${name}" (have ${readdirSync(LOOKS).filter(n=>n.endsWith(".json")).map(n=>n.slice(0,-5)).join(", ")})`);
 const L=JSON.parse(readFileSync(f,"utf8")),obj=(k,v)=>{if(v!==undefined&&(!v||typeof v!=="object"||Array.isArray(v)))bad(`"${k}" must be an object`);return v||{}};
 const type={...L.type,...obj("type",cfg.type)};for(const k in type)if(!FACES[k]?.includes(type[k]))bad(`type.${k}: "${type[k]}" is not one of ${(FACES[k]||[]).join(", ")||"display, mono, hangul"}`);
 const grid={...L.grid,...obj("grid",cfg.grid)};if(!Number.isInteger(grid.cols)||grid.cols<2||grid.cols>24)bad("grid.cols must be a whole number from 2 to 24");if(!Number.isFinite(grid.margin)||grid.margin<0||grid.margin>300)bad("grid.margin must be 0 to 300");
 const bpm=cfg.bpm??L.bpm;if(!Number.isFinite(bpm)||bpm<60||bpm>150)bad('"bpm" must be 60 to 150 (the picture runs at bpm × 0.4 frames a second)');
 const strobe=cfg.strobe??L.strobe;if(!["off","bursts","full"].includes(strobe))bad('"strobe" must be off, bursts or full');
 const post={...L.post,...obj("post",cfg.post)};for(const[k,v]of Object.entries(post)){if(k==="halTint"){if(!Array.isArray(v)||v.length!==3||!v.every(n=>Number.isFinite(n)&&n>=0&&n<=1))bad("post.halTint must be three numbers from 0 to 1 (red, green, blue)");continue}if(!POST.includes(k))bad(`post.${k}: not one of ${POST.join(", ")}`);if(!Number.isFinite(v)||v<0||v>3)bad(`post.${k} must be 0 to 3`)}
 const frame=cfg.frame??L.frame;if(!["off","grain","rule","plate","rack","corners","hud"].includes(frame))bad('"frame" must be off, grain, rule, plate, rack, corners or hud');
 const finish=cfg.finish??L.finish;if(finish!==undefined&&finish!=="cause")bad('"finish" must be "cause" or left out');
 const shake=cfg.shake??L.shake??"drift";if(!["drift","white"].includes(shake))bad('"shake" must be "drift" (the default) or "white"');
 return{look:name,palette:{...L.palette,...cfg.palette},type,grid,bpm,strobe,post,frame,...(finish?{finish}:{}),shake}}
export async function loadFilm(dir){
 const bad=m=>{throw new Bad("film.json: "+m)},file=path.join(dir,"film.json");if(!existsSync(file))throw new Bad("no film.json in "+dir);let cfg;try{cfg=JSON.parse(readFileSync(file,"utf8"))}catch{bad("not valid JSON")}if(!cfg||typeof cfg!=="object")bad("not valid JSON");
 if(!Number.isFinite(cfg.seed))bad('"seed" must be a number');
 for(const k of["words","sub"])if(!Array.isArray(cfg[k])||cfg[k].length!==3||cfg[k].some(w=>typeof w!=="string"||!w))bad(`"${k}" needs exactly three entries`);
 if(!/^[A-Za-z0-9]{1,8}$/.test(cfg.words[0]))bad(`the first word is drawn in pixel type: 1 to 8 letters or digits, got "${cfg.words[0]}"`);
 if(!cfg.acts?.length||cfg.acts.some(a=>!a?.label||!Array.isArray(a.blocks)||!a.blocks.length))bad('"acts" needs at least one { label, blocks }');const order=cfg.acts.flatMap(a=>a.blocks);
 const look=lookOf(cfg,bad);Object.assign(cfg,look);cfg.size=sizeOf(cfg.size,bad);
 for(const k of["ink","paper","flood","accent","signal","phosphor"])if(!/^#[0-9a-f]{6}$/i.test(cfg.palette?.[k]||""))bad(`palette.${k} must be a #rrggbb colour`);
 const own=existsSync(path.join(dir,"pack")),name=own?"own":String(cfg.pack||"keys"),pdir=own?path.join(dir,"pack"):path.join(PACKS,name);if(!own&&(!/^[a-z0-9-]+$/.test(name)||!existsSync(path.join(pdir,"data.mjs"))))bad(`no pack "${name}" (have ${readdirSync(PACKS).join(", ")}, or put the film's own in pack/)`);
 for(const f of["data.mjs","scenes.js","shots.py","cues.mjs"])if(!existsSync(path.join(pdir,f)))throw new Bad(`pack ${name}: no ${f}`);
 const load=f=>import(pathToFileURL(path.join(pdir,f))),{default:data,check}=await load("data.mjs"),cues=await load("cues.mjs");
 const err=check?.(cfg);if(err)bad(err);const pack=data(cfg),broken=m=>{throw new Bad(`pack ${name}: ${m}`)};
 if(pack.marks?.filter(Boolean).length!==3)broken("three marks are needed");
 const len={...CORE,...pack.blocks},unknown=order.filter(b=>!Object.hasOwn(len,b)),twice=Object.keys(pack.blocks).find(b=>Object.hasOwn(CORE,b));if(twice)broken(twice+" is a block of every pack");if(unknown.length)bad("unknown block: "+unknown.join(", "));
 if(new Set(order).size!==order.length)bad("a block is listed twice");
 // version 2: the film states the one image it is about and the one rule it keeps, each in a sentence
 if(cfg.version!==undefined&&cfg.version!==1&&cfg.version!==2)bad('"version" must be 1 or 2 (left out, 1)');
 if(cfg.version===2)for(const[k,what]of[["motif","names the one image that stands for the subject"],["rule","is the one rule the film keeps"]]){const v=cfg[k];if(typeof v!=="string"||!v.trim())bad(`"${k}" ${what} (a version-2 film needs it)`);if(v.split(/[.!?](?:\s|$)/).filter(s=>s.trim()).length>1)bad(`"${k}" must be one sentence`)}
 let refs=[];if(cfg.refs!==undefined){if(!Array.isArray(cfg.refs)||cfg.refs.length<1||cfg.refs.length>4||cfg.refs.some(r=>typeof r!=="string"||!r))bad('"refs" lists one to four of your own frames, as paths inside the film folder');
  refs=cfg.refs.map(r=>{const p=path.resolve(dir,r);if(!p.startsWith(path.resolve(dir)+path.sep))bad(`refs: ${r} must be inside the film folder`);if(!/\.(jpe?g|png|webp)$/i.test(r))bad(`refs: ${r} is not an image (jpg, png or webp)`);if(!existsSync(p))bad(`refs: no ${r} in the film folder`);if(!realpathSync(p).startsWith(realpathSync(dir)+path.sep))bad(`refs: ${r} must be inside the film folder`);return p})}
 let track=null;if(cfg.track!==undefined){const r=cfg.track;if(typeof r!=="string"||!/\.wav$/i.test(r))bad('"track" is your own record, a wav file inside the film folder');const p=path.resolve(dir,r);
  if(!p.startsWith(path.resolve(dir)+path.sep))bad(`track: ${r} must be inside the film folder`);if(!existsSync(p))bad(`track: no ${r} in the film folder`);if(!realpathSync(p).startsWith(realpathSync(dir)+path.sep))bad(`track: ${r} must be inside the film folder`);track=p}
 const kind=b=>Object.hasOwn(CORE,b)?"type":"object",warnings=[];
 // one continuous take (a pack with one shot and no type block in the film) is a single shot, not a run of blocks
 const take=Object.keys(pack.shots).length===1&&order.every(b=>!Object.hasOwn(CORE,b));
 if(cfg.version===2&&!take)for(let i=0,j;i<order.length;i=j){for(j=i+1;j<order.length&&kind(order[j])===kind(order[i]);j++);if(j-i>=3)warnings.push(`${j-i} ${kind(order[i])} blocks in a row: ${order.slice(i,j).join(", ")} (put a${kind(order[i])==="type"?"n object":" type"} block between them)`)}
 if(cfg.cuts!==undefined){if(!cfg.cuts||typeof cfg.cuts!=="object"||Array.isArray(cfg.cuts))bad('"cuts" maps a block to { kind, beats }');
  for(const[b,c]of Object.entries(cfg.cuts)){if(!order.includes(b))bad(`cuts.${b}: the film has no block "${b}"`);if(b===order[0])bad(`cuts.${b}: the first block has nothing to cut from`);
   if(!c||typeof c!=="object"||!CUT_KINDS.includes(c.kind))bad(`cuts.${b}.kind must be one of ${CUT_KINDS.join(", ")}`);const n=c.beats??.5;
   if(!Number.isFinite(n)||n<.25||n>2)bad(`cuts.${b}.beats must be 0.25 to 2`);if(n>len[b])bad(`cuts.${b}.beats is longer than the block (${len[b]} beat${len[b]>1?"s":""})`)}}
 if(cfg.captions!==undefined&&typeof cfg.captions!=="boolean")bad('"captions" must be true or false');
 for(const k of["lines","labels"])if(cfg[k]!==undefined&&(!Array.isArray(cfg[k])||cfg[k].some(l=>typeof l!=="string"||!l)))bad(`"${k}" must be a list of texts`);
 for(const l of[...cfg.acts.map(a=>a.label),...cfg.page||[],...cfg.card||[],...cfg.lines||[],...cfg.labels||[],...pack.signs||[]])if(slop(l))bad(`production data is not copy: "${l}"`);
 if(cfg.request!==undefined){if(typeof cfg.request!=="string"||!cfg.request.trim())bad('"request" is the request as the user wrote it');if(typeof cfg.motif!=="string"||!cfg.motif.trim())bad('"motif" names the one image that stands for the subject');
  const echo=echoes(cfg.request);for(const l of[...cfg.words,...cfg.sub,...cfg.acts.map(a=>a.label),...cfg.page||[],...cfg.card||[],...cfg.lines||[],...cfg.labels||[]]){const w=echo(l);if(w)bad(`"${l}" repeats the request word "${w}": let the motif imply it`)}}
 for(const[k,v]of Object.entries(cfg.layout||{})){if(!order.includes(k))bad(`layout.${k}: the film has no block "${k}"`);if(!Object.hasOwn(CORE,k))bad(`layout.${k}: only core blocks have layouts`);if(!Number.isInteger(v)||v<0||v>=LAYOUTS.length)bad(`layout.${k} must be a whole number from 0 to ${LAYOUTS.length-1} (${LAYOUTS.join(", ")})`)}
 cfg.layouts=Object.fromEntries(order.filter(b=>Object.hasOwn(CORE,b)).map(b=>[b,cfg.layout?.[b]??pickLayout(cfg.seed,b)]));
 if(order.includes("page")&&!cfg.page?.length)bad('"page" needs its lines');
 const js=readFileSync(path.join(pdir,"scenes.js"),"utf8");{const m=js.match(PAGE_NAMES);if(m)broken(`scenes.js declares ${m[1]}, a name the engine puts on the page; rename it`)}for(const m of pack.marks)if(!js.includes(`MARK.${m}=`))broken("no mark "+m);for(const b of Object.keys(pack.blocks))if(!js.includes(`SCENE.${b}=`))broken("no scene for "+b);
 const py=readFileSync(path.join(pdir,"shots.py"),"utf8");for(const k of Object.keys(pack.shots))if(!py.includes(`def ${k}()`))broken("no shot "+k);
 // a shot with no block of its own name is footage that any block may cut into, so it is always needed
 const need=new Set([...Object.keys(pack.shots).filter(k=>order.includes(k)||!Object.hasOwn(pack.blocks,k)),...order.includes("dither")?pack.dither.map(d=>d[0]):[],...order.includes("field")?["cols"]:[],...order.filter(b=>b==="index"||b==="print")]);
 const plates={};for(const[k,n]of Object.entries({...pack.shots,cols:24,index:8,print:36}))if(need.has(k))plates[k]=n;if(plates[pack.card]&&!cfg.card?.length)bad('"card" needs the lines of the card');
 // footage: frames of a shot already rendered elsewhere (an earlier film's out/plates), copied in instead of rendered again
 const footage={};if(cfg.footage!==undefined){if(!cfg.footage||typeof cfg.footage!=="object"||Array.isArray(cfg.footage))bad('"footage" maps a shot to the folder that holds its frames');
  for(const[k,v]of Object.entries(cfg.footage)){if(!Object.hasOwn(pack.shots,k))bad(`footage: pack ${name} has no shot "${k}"`);if(typeof v!=="string"||!v)bad(`footage.${k} must be a folder`);const d=path.resolve(dir,v);if(d===path.resolve(dir,"out","plates"))bad(`footage.${k} is this film's own plates`);
   for(let i=0;i<pack.shots[k];i++){const f=`${k}-${String(i).padStart(2,"0")}.jpg`;if(!existsSync(path.join(d,f)))bad(`footage.${k}: no ${f} in ${v}`)}footage[k]=d}}
 const film={cfg,name,pdir,pack,cues,order,len,plates,js,footage,refs,track,warnings};const has=blockCues(film);for(const b of Object.keys(len))if(!has[b])broken("no sound for "+b);
 film.map=[];cfg.acts.forEach((a,i)=>a.blocks.forEach(b=>{for(let k=0;k<len[b];k++)film.map.push({beat:film.map.length,block:b,act:i,at:k,...(Object.hasOwn(cfg.layouts,b)?{layout:cfg.layouts[b]}:{})})}));
 return film}
/** the frames the review sheet shows: early, middle and late in the first beat of every block (24 frames a beat) */
export function sheetFrames(map){return map.filter((m,i)=>!i||m.block!==map[i-1].block).flatMap(m=>[2,12,22].map(k=>m.beat*24+k))}
