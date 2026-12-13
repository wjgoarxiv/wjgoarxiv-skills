// core blocks and their length in beats; a pack adds its own in packs/<pack>/data.mjs
// how a core block sits in the frame: as written, shrunk into a grid window, blown up past an edge, cropped to a band
export const LAYOUTS=["full","inset","bleed","band"];
/** the layout of one block, from the film's seed and the block's name only, so moving a block keeps its pick */
export function pickLayout(seed,block){let h=2166136261;for(const ch of `${seed}:${block}`){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}h^=h>>>13;h=Math.imul(h,1274126177)>>>0;return((h^h>>>16)>>>0)%LAYOUTS.length}
export const CORE={impact:1,crop:1,panels:2,crt:1,score:1,count:1,page:2,field:2,scan:1,strobe:2,index:2,modules:2,dither:1,rest:1,slash:1,pieces:1,copies:2,bands:1,swap:1,lock:4,print:4,flow:2};
