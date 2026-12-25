#!/usr/bin/env node
// Redraw a diagram in the colours and the font of a slide deck: node apply-tokens.mjs diagram.html --tokens deck-tokens.json --out new.html
// Greys go to the nearest of ground, line, muted and ink by lightness; the hue of the focal step (else the first hue drawn) goes to
// accent and a second hue to accent2. Pale and dark forms of a hue stay pale and dark. Geometry and wording are untouched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KEYS=['ground','ink','muted','line','accent','accent2'];
const rgb=(hex)=>[1,3,5].map((i)=>parseInt(hex.slice(i,i+2),16));
const mix=(a,b,t)=>'#'+rgb(a).map((v,i)=>Math.round(v+(rgb(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');
const long=(hex)=>(hex.length===4?'#'+[...hex.slice(1)].map((c)=>c+c).join(''):hex).toLowerCase();
function hsl(hex){
  const [r,g,b]=rgb(hex).map((v)=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;
  const h=!d?0:max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  return {h:h*60,chroma:d,l};
}
const apart=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));

export function readTokens(file){
  const tokens=JSON.parse(fs.readFileSync(file,'utf8'));
  const bad=KEYS.filter((key)=>!/^#[0-9a-f]{6}$/i.test(tokens.color?.[key]??''));
  if(bad.length)throw new Error('TOKENS_INVALID '+file+': color.'+bad.join(', color.')+' must be a colour like #1d2433');
  if(!tokens.font?.body||/["'<>&;]/.test(tokens.font.body))throw new Error('TOKENS_INVALID '+file+': font.body must be a font name');
  return tokens;
}

export function applyTokens(source,tokens){
  const {color,font}=tokens;
  const svg=source.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/i)?.[0];
  if(!svg)throw new Error('SVG_MISSING');
  const HEX=/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b(?=["';\s])/gi;
  const focal=svg.match(/<rect\b[^>]*\bdata-focal="true"[^>]*>/i)?.[0]??'';
  const used=[...new Set([...(focal.match(HEX)??[]),...(svg.match(HEX)??[])].map(long))];
  const paper=long(svg.match(/<rect\b[^>]*\bfill="(#[0-9a-f]{3,6})"/i)?.[1]??'#ffffff'),dark=hsl(paper).l<.5;
  // A pale wash is too weak to open a family of its own; it joins the family of a hue already seen.
  const hues=[];
  for(const hex of used){const c=hsl(hex);if(c.chroma>=.2&&!hues.some((h)=>apart(h,c.h)<=25))hues.push(c.h);}
  if(hues.length>2)throw new Error('TOKENS_TOO_FEW_ACCENTS the drawing uses '+hues.length+' hues and the deck has two accents; give the extra zones a grey fill and a name');
  const greys=[color.ground,color.line,color.muted,color.ink];
  const stops=dark?[.1,.26,.72,.95]:[.96,.81,.38,.15];
  const next=new Map();
  for(const hex of used){
    const c=hsl(hex);
    const family=hues.findIndex((h)=>apart(h,c.h)<=25);
    const wash=dark?c.l<.3:c.l>.85;
    if(hex===paper)next.set(hex,color.ground);
    else if(hex==='#ffffff'&&!dark)next.set(hex,mix(color.ground,'#ffffff',.6));
    else if(family>=0&&(c.chroma>=.2||(wash&&c.chroma>=.045))){
      const accent=family?color.accent2:color.accent;
      next.set(hex,wash?mix(accent,color.ground,.86):accent);
    }else next.set(hex,greys[stops.reduce((best,stop,i)=>Math.abs(c.l-stop)<Math.abs(c.l-stops[best])?i:best,0)]);
  }
  const family='font-family="'+(font.body==='Pretendard'?'':font.body+', ')+'Pretendard, sans-serif"';
  const recoloured=svg.replace(HEX,(hex)=>next.get(long(hex))).replace(/font-family="[^"]*"/gi,family);
  return source.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/i,(all,open,css,close)=>open+css.replace(/background:\s*#[0-9a-f]{3,6}/gi,'background:'+color.ground)+close).replace(svg,()=>recoloured);
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),value=(flag)=>{const i=args.indexOf(flag);return i<0?null:args[i+1];};
  const [tokens,out]=[value('--tokens'),value('--out')],input=args.find((x,i)=>!x.startsWith('--')&&!args[i-1]?.startsWith('--'));
  if(!input||!tokens||!out||path.resolve(input)===path.resolve(out)){console.error('Usage: node scripts/apply-tokens.mjs <diagram.html> --tokens <deck-tokens.json> --out <another file>');process.exit(2);}
  try{
    // The font URL is relative to the source, so it is written again for the new place.
    const from=path.dirname(path.resolve(input)),to=path.dirname(path.resolve(out));
    const source=applyTokens(fs.readFileSync(input,'utf8'),readTokens(tokens)).replace(/url\((["']?)(?!data:|#|https?:|\/)([^"')]+)\1\)/g,(all,q,url)=>'url("'+path.relative(to,path.resolve(from,url)).split(path.sep).join('/')+'")');
    fs.mkdirSync(to,{recursive:true});
    fs.writeFileSync(out,source);
    console.log('TOKENS_APPLIED '+out);
  }catch(error){console.error(error.message);process.exit(1);}
}
