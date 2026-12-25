#!/usr/bin/env node
// A flat diagram as one PowerPoint slide of real shapes: boxes, lines, arrows and text can be edited, and an arrow with data-from and
// data-to stays connected to its boxes. Each box is grouped with the text inside it, so both move together.
//   node export-pptx.mjs diagram.html --out diagram.pptx [--tokens deck-tokens.json]
// What has no PowerPoint shape here (gradients, patterns, images, clips, rotations, arcs) is listed as PICTURE and placed as a PNG.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { applyTokens, readTokens } from './apply-tokens.mjs';
import { decodeXmlCharacterReferences, officeCssUrlsAreSafe, officeHrefRefsAreSafe } from './office-safety.mjs';
import { probeRenderer, runAgentBrowser } from './renderer.mjs';
import { markerDefinitions, markerHeadLength } from './visual-quality.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const EMU=9525;                       // one viewBox unit is one CSS pixel
const ASCENT=1950/2048,LINE=2444/2048; // Pretendard's own line, so that a baseline lands where the drawing has it
const emu=(v)=>Math.round(v*EMU);
const decode=(s)=>s.replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(Number(d))).replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&apos;',"'").replaceAll('&nbsp;','\u00a0').replaceAll('&amp;','&');
const esc=(s)=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// ---------------------------------------------------------------- reading the SVG

function parse(svg){
  const top={name:'#top',attrs:{},children:[]},open=[top];
  for(const m of svg.replace(/<!--[\s\S]*?-->/g,'').matchAll(/<\/([\w:-]+)\s*>|<([\w:-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)){
    const node=open.at(-1);
    if(m[1]){if(open.length<2||node.name!==m[1])throw new Error('SVG_MALFORMED </'+m[1]+'> closes <'+node.name+'>');open.pop();}
    else if(m[2]){
      const attrs=Object.fromEntries([...m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a)=>[a[1],decode(a[2]??a[3])]));
      const child={name:m[2],attrs,children:[],source:m[0]};
      node.children.push(child);
      if(!m[4])open.push(child);
    }else node.children.push(decode(m[5]));
  }
  if(open.length!==1)throw new Error('SVG_MALFORMED <'+open.at(-1).name+'> is not closed');
  return top.children.find((c)=>c.name==='svg');
}
const raw=(node)=>typeof node==='string'?esc(node):'<'+node.name+Object.entries(node.attrs).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')+'>'+node.children.map(raw).join('')+'</'+node.name+'>';
const plain=(node)=>typeof node==='string'?node:node.children.map(plain).join('');

const INHERITED=['fill','stroke','stroke-width','stroke-dasharray','fill-opacity','stroke-opacity','font-size','font-weight','font-style','font-family','text-anchor','letter-spacing'];
function styled(node,parent){
  const own={...node.attrs};
  for(const part of (own.style??'').split(';')){const i=part.indexOf(':');if(i>0)own[part.slice(0,i).trim()]=part.slice(i+1).trim();}
  const style={dx:parent.dx,dy:parent.dy,opacity:parent.opacity*Number(own.opacity??1)};
  for(const key of INHERITED)style[key]=own[key]??parent[key];
  let why='';
  if(own.transform){
    const move=own.transform.match(/^\s*translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)\s*$/);
    if(move){style.dx+=Number(move[1]);style.dy+=Number(move[2]??0);}else why='transform '+own.transform;
  }
  for(const key of ['clip-path','mask','filter'])if(own[key]&&own[key]!=='none')why=key;
  return {own,style,why};
}
function colour(value,opacity){
  if(!value||value==='none'||value==='transparent')return null;
  let hex=value.trim().toLowerCase(),alpha=opacity;
  const rgb=hex.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/);
  if(rgb){hex='#'+rgb.slice(1,4).map((n)=>Math.min(255,Number(n)).toString(16).padStart(2,'0')).join('');alpha*=Number(rgb[4]??1);}
  if(/^#[0-9a-f]{3}$/.test(hex))hex='#'+[...hex.slice(1)].map((c)=>c+c).join('');
  hex={black:'#000000',white:'#ffffff'}[hex]??hex;
  if(!/^#[0-9a-f]{6}$/.test(hex))throw new Error('paint '+value);
  return {hex:hex.slice(1).toUpperCase(),alpha};
}
function pathParts(d){
  const parts=d.match(/[a-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi)??[],out=[];
  let i=0,cmd='',x=0,y=0,sx=0,sy=0;
  while(i<parts.length){
    if(/^[a-z]$/i.test(parts[i]))cmd=parts[i++];
    const up=cmd.toUpperCase(),rel=cmd!==up;
    if(up==='Z'){out.push(['Z']);x=sx;y=sy;cmd='';continue;}
    const need={M:2,L:2,H:1,V:1,C:6}[up];
    if(!need)throw new Error('path command '+(cmd||parts[i]));
    const n=parts.slice(i,i+need).map(Number);i+=need;
    if(n.length<need||n.some((v)=>!Number.isFinite(v)))throw new Error('path data');
    if(up==='C'){const p=n.map((v,k)=>v+(rel?(k%2?y:x):0));out.push(['C',...p]);[x,y]=p.slice(4);continue;}
    if(up==='H')x=n[0]+(rel?x:0);else if(up==='V')y=n[0]+(rel?y:0);else{x=n[0]+(rel?x:0);y=n[1]+(rel?y:0);}
    out.push([up==='M'?'M':'L',x,y]);
    if(up==='M'){sx=x;sy=y;cmd=rel?'l':'L';}
  }
  return out;
}

// ---------------------------------------------------------------- shapes

function read(svg){
  const markers=markerDefinitions(svg),tree=parse(svg),shapes=[];
  const view=(tree.attrs.viewBox??'').trim().split(/[\s,]+/).map(Number);
  if(view.length!==4||view.some((v)=>!Number.isFinite(v))||view[2]<=0||view[3]<=0)throw new Error('VIEWBOX_REQUIRED');
  const defs=[],SKIP=new Set(['title','desc','metadata','style']);
  const base={dx:-view[0],dy:-view[1],opacity:1,fill:'#000000',stroke:'none','stroke-width':'1','font-size':'16','font-weight':'400','font-family':'Pretendard','text-anchor':'start'};
  const picture=(node,style,why)=>shapes.push({kind:'picture',why:'<'+node.name+'> '+why,source:raw(node),style});
  const walk=(node,parent)=>{
    for(const child of node.children){
      if(typeof child==='string'||SKIP.has(child.name))continue;
      if(child.name==='defs'||child.name==='marker'){defs.push(raw(child));continue;}
      const {own,style,why}=styled(child,parent);
      if(why){picture(child,parent,why);continue;}
      if(child.name==='g'){
        if(style.opacity!==parent.opacity&&child.children.filter((c)=>typeof c!=='string').length>1)picture(child,parent,'group opacity');
        else walk(child,style);
        continue;
      }
      try{shapes.push(...shape(child,own,style,markers));}catch(error){picture(child,parent,error.message);}
    }
  };
  walk(tree,styled(tree,base).style);
  return {view,shapes,defs:defs.join('')};
}
function shape(node,own,style,markers){
  const num=(key,fallback=0)=>{const v=own[key]===undefined?fallback:Number(String(own[key]).replace(/px$/,''));if(!Number.isFinite(v))throw new Error(key+'="'+own[key]+'"');return v;};
  const fill=()=>colour(style.fill,Number(style['fill-opacity']??1)*style.opacity);
  const width=Number(String(style['stroke-width']).replace(/px$/,''));
  const stroke=()=>{const c=colour(style.stroke,Number(style['stroke-opacity']??1)*style.opacity);return c&&width>0?{...c,width,dash:/[1-9]/.test(style['stroke-dasharray']??'')?String(style['stroke-dasharray']).split(/[\s,]+/).map(Number):null,cap:own['stroke-linecap']}:null;};
  const {dx,dy}=style,name=own['data-node-id']??own['aria-label']??'';
  if(node.name==='rect'){
    const box={x:num('x')+dx,y:num('y')+dy,w:num('width'),h:num('height')};
    if(!(box.w>0&&box.h>0))return [];
    return [{kind:'box',geom:'rect',...box,r:Math.min(num('rx',num('ry')),box.w/2,box.h/2),fill:fill(),stroke:stroke(),node:own['data-node-id'],name}];
  }
  if(node.name==='circle'||node.name==='ellipse'){
    const rx=num(node.name==='circle'?'r':'rx'),ry=num(node.name==='circle'?'r':'ry');
    return rx>0&&ry>0?[{kind:'box',geom:'ellipse',x:num('cx')+dx-rx,y:num('cy')+dy-ry,w:2*rx,h:2*ry,fill:fill(),stroke:stroke(),name}]:[];
  }
  if(node.name==='text')return textLines(node,own,style);
  let parts;
  if(node.name==='line')parts=[['M',num('x1'),num('y1')],['L',num('x2'),num('y2')]];
  else if(node.name==='path')parts=pathParts(own.d??'');
  else if(node.name==='polygon'||node.name==='polyline'){
    const n=(own.points??'').match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi)?.map(Number)??[];
    parts=[];for(let i=0;i+1<n.length;i+=2)parts.push([i?'L':'M',n[i],n[i+1]]);
    if(node.name==='polygon')parts.push(['Z']);
  }else throw new Error('has no PowerPoint shape');
  if(parts.length<2)return [];
  parts=parts.map(([c,...n])=>[c,...n.map((v,i)=>v+(i%2?dy:dx))]);
  const ink=stroke(),paint=node.name==='line'?null:fill(),heads={};
  for(const end of ['start','end']){
    const ref=own['marker-'+end];
    if(!ref||ref==='none')continue;
    const marker=markers.get(ref.match(/#([^\s)'"]+)/)?.[1]);
    if(!marker?.points.length)throw new Error('marker '+ref);
    const scale=marker.units==='userSpaceOnUse'?1:width,sign=end==='end'?1:-1;
    heads[end]={length:markerHeadLength(marker)*scale,forward:Math.max(...marker.points.map(([x])=>sign*(x-marker.refX)))*scale,closed:marker.closed};
  }
  const straight=parts.every(([c],i)=>c===(i?'L':'M'));
  if(straight&&(!paint||parts.length===2)&&ink){
    // PowerPoint puts the tip of an arrowhead at the end of the line; the drawing may put it past the end.
    const points=parts.map((p)=>p.slice(1)).filter((p,i,all)=>!i||Math.hypot(p[0]-all[i-1][0],p[1]-all[i-1][1])>.01);
    if(points.length<2)return [];
    const push=(at,near,by)=>{const [a,b]=[points.at(at),points.at(near)],l=Math.hypot(a[0]-b[0],a[1]-b[1]);points[at<0?points.length+at:at]=[a[0]+(a[0]-b[0])/l*by,a[1]+(a[1]-b[1])/l*by];};
    if(heads.end)push(-1,-2,heads.end.forward);
    if(heads.start)push(0,1,heads.start.forward);
    return [{kind:'route',points,stroke:ink,heads,gap:own['data-gap-arrow']==='true',from:own['data-from'],to:own['data-to'],name:own['data-from']&&own['data-to']?own['data-from']+' to '+own['data-to']:name}];
  }
  if(heads.end?.forward>0&&parts.at(-1)[0]!=='Z'){
    const n=[...parts.at(-2).slice(1),...parts.at(-1).slice(1)],[bx,by,x,y]=n.slice(-4),l=Math.hypot(x-bx,y-by);
    if(l)parts.push(['L',x+(x-bx)/l*heads.end.forward,y+(y-by)/l*heads.end.forward]);
  }
  return [{kind:'free',parts,fill:paint,stroke:ink,heads,from:own['data-from'],to:own['data-to'],name}];
}
function textWidth(text,size){let units=0;for(const c of text)units+=/\s/.test(c)?.28:/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(c)?1:/[ilI.,:;!|]/.test(c)?.34:/[MW@#%]/.test(c)?.9:.62;return units*size;}
function textLines(node,own,style){
  const lines=[],px=(v)=>Number(String(v).replace(/px$/,''));
  let x=px(own.x??0)+px(own.dx??0),y=px(own.y??0)+px(own.dy??0),line=null;
  const add=(string,s,fresh)=>{
    const value=string.replace(/\s+/g,' ');
    if(!value.trim()&&!line)return;
    const paint=colour(s.fill,Number(s['fill-opacity']??1)*s.opacity);
    if(!paint)return;
    if(fresh||!line)lines.push(line={x,y,runs:[],anchor:s['text-anchor']});
    line.runs.push({text:value,size:px(s['font-size']),bold:s['font-weight']==='bold'||Number(s['font-weight'])>=600,italic:s['font-style']==='italic',fill:paint,spacing:px(s['letter-spacing']==='normal'?0:s['letter-spacing']??0),family:s['font-family'].split(',')[0].replace(/["']/g,'').trim()});
  };
  if(own['dominant-baseline']||own['baseline-shift']||own.textLength||own.rotate||own['writing-mode'])throw new Error('text attribute without a counterpart');
  for(const child of node.children){
    if(typeof child==='string'){add(child,style,false);continue;}
    if(child.name==='title')continue;
    if(child.name!=='tspan'||child.children.some((c)=>typeof c!=='string'))throw new Error('<'+child.name+'> inside text');
    const next=styled(child,style),a=next.own;
    if(next.why)throw new Error(next.why);
    const moves=a.x!==undefined||a.y!==undefined||Number(px(a.dy??0))!==0;
    if(a.x!==undefined)x=px(a.x);
    if(a.y!==undefined)y=px(a.y);
    y+=px(a.dy??0);
    if(moves)line=null;
    add(plain(child),{...next.style,opacity:next.style.opacity},moves);
  }
  const label=own['data-role']==='title'?'title':'';
  return lines.map((l)=>{
    l.runs[0].text=l.runs[0].text.trimStart();l.runs.at(-1).text=l.runs.at(-1).text.trimEnd();
    const size=Math.max(...l.runs.map((r)=>r.size)),w=l.runs.reduce((s,r)=>s+textWidth(r.text,r.size)+r.spacing*[...r.text].length,0)*1.06+2;
    if(![l.x,l.y,size,w].every(Number.isFinite))throw new Error('text position');
    const left=l.x+style.dx-(l.anchor==='middle'?w/2:l.anchor==='end'?w:0);
    return {kind:'text',x:left,y:l.y+style.dy-ASCENT*size,w,h:LINE*size,anchor:l.anchor,runs:l.runs,title:label==='title',edge:Boolean(own['data-edge-for'])};
  }).filter((l)=>l.runs.some((r)=>r.text));
}

// ---------------------------------------------------------------- DrawingML

const paintXml=(c)=>c?'<a:solidFill><a:srgbClr val="'+c.hex+'">'+(c.alpha<1?'<a:alpha val="'+Math.round(c.alpha*100000)+'"/>':'')+'</a:srgbClr></a:solidFill>':'<a:noFill/>';
function lineXml(stroke,heads={}){
  if(!stroke)return '<a:ln><a:noFill/></a:ln>';
  const size=(head)=>{const k=head.length/stroke.width;return k<2.5?'sm':k<4?'med':'lg';};
  const head=(tag,h)=>h?'<a:'+tag+' type="'+(h.closed?'triangle':'arrow')+'" w="'+size(h)+'" len="'+size(h)+'"/>':'';
  const dash=stroke.dash?'<a:custDash>'+(stroke.dash.length%2?[...stroke.dash,...stroke.dash]:stroke.dash).map((v,i,all)=>i%2?'':'<a:ds d="'+Math.round(v/stroke.width*100000)+'" sp="'+Math.round(all[i+1]/stroke.width*100000)+'"/>').join('')+'</a:custDash>':'';
  return '<a:ln w="'+emu(stroke.width)+'"'+(stroke.cap==='round'?' cap="rnd"':'')+'>'+paintXml(stroke)+dash+'<a:miter lim="800000"/>'+head('headEnd',heads.start)+head('tailEnd',heads.end)+'</a:ln>';
}
const xfrm=(b,more='',tag='a:xfrm',extra='')=>'<'+tag+more+'><a:off x="'+emu(b.x)+'" y="'+emu(b.y)+'"/><a:ext cx="'+emu(b.w)+'" cy="'+emu(b.h)+'"/>'+extra+'</'+tag+'>';
const props=(id,name,tag,more='',nv='')=>'<p:'+tag+'><p:cNvPr id="'+id+'" name="'+esc(name)+'"/>'+more+'<p:nvPr>'+nv+'</p:nvPr></p:'+tag+'>';

function boxXml(s,id){
  const geom=s.geom==='ellipse'?'<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>':s.r>0?'<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val '+Math.round(s.r/Math.min(s.w,s.h)*100000)+'"/></a:avLst></a:prstGeom>':'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
  return '<p:sp>'+props(id,s.name||'Shape '+id,'nvSpPr','<p:cNvSpPr/>')+'<p:spPr>'+xfrm(s)+geom+paintXml(s.fill)+lineXml(s.stroke)+'</p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:p><a:pPr algn="ctr"/><a:endParaRPr sz="1200"/></a:p></p:txBody></p:sp>';
}
function textXml(s,id,font){
  const runs=s.runs.filter((r)=>r.text).map((r)=>{
    const face=esc(font??r.family);
    return '<a:r><a:rPr lang="'+(/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/.test(r.text)?'ko-KR':'en-US')+'" sz="'+Math.round(r.size*75)+'" b="'+Number(r.bold)+'" i="'+Number(r.italic)+'"'+(r.spacing?' spc="'+Math.round(r.spacing*75)+'"':'')+'>'+paintXml(r.fill)+'<a:latin typeface="'+face+'"/><a:ea typeface="'+face+'"/><a:cs typeface="'+face+'"/></a:rPr><a:t>'+esc(r.text)+'</a:t></a:r>';
  }).join('');
  const label=s.runs.map((r)=>r.text).join('');
  return '<p:sp>'+props(id,s.title?'Title':label.slice(0,60),'nvSpPr','<p:cNvSpPr'+(s.title?'/>':' txBox="1"/>'),s.title?'<p:ph type="title"/>':'')+'<p:spPr>'+xfrm(s)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:p><a:pPr marL="0" indent="0" algn="'+({middle:'ctr',end:'r'}[s.anchor]??'l')+'"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc><a:spcBef><a:spcPts val="0"/></a:spcBef><a:buNone/></a:pPr>'+runs+'</a:p></p:txBody></p:sp>';
}
// Places a straight, one-bend or two-bend route as a PowerPoint connector; null when it has another form.
function connector(points){
  const [a,b]=[points[0],points.at(-1)],[dx,dy]=[b[0]-a[0],b[1]-a[1]],box={x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.abs(dx),h:Math.abs(dy)};
  if(points.length===2)return {prst:'line',box,flip:[dx<0,dy<0],rot:0};
  const flat=points.slice(1).map((p,i)=>Math.abs(p[1]-points[i][1])<.01?'H':Math.abs(p[0]-points[i][0])<.01?'V':'D').join('');
  if(!['HV','VH','HVH','VHV'].includes(flat)||!box.w||!box.h)return null;
  const level=flat[0]==='H',at=level?(points[1][0]-a[0])/dx:(points[1][1]-a[1])/dy;
  const prst=points.length===3?'bentConnector2':'bentConnector3',adj=points.length===3?null:Math.round(at*100000);
  if(level)return {prst,adj,box,flip:[dx<0,dy<0],rot:0};
  // One that leaves upright is the level one turned by 90 degrees about its middle.
  return {prst,adj,box:{x:box.x+(box.w-box.h)/2,y:box.y+(box.h-box.w)/2,w:box.h,h:box.w},flip:[dy<0,dx>0],rot:5400000};
}
const siteOf=(point,b)=>[Math.hypot(point[0]-b.x-b.w/2,point[1]-b.y),Math.hypot(point[0]-b.x,point[1]-b.y-b.h/2),Math.hypot(point[0]-b.x-b.w/2,point[1]-b.y-b.h),Math.hypot(point[0]-b.x-b.w,point[1]-b.y-b.h/2)].reduce((best,v,i,all)=>v<all[best]?i:best,0);
// An end is connected when it stands at its box: a message between lifelines names two boxes and touches neither.
const touches=(point,b,gap)=>b&&Math.hypot(Math.max(b.x-point[0],0,point[0]-b.x-b.w),Math.max(b.y-point[1],0,point[1]-b.y-b.h))<=(gap?Infinity:3);
function routeXml(s,id,boxes){
  const form=connector(s.points);
  if(!form)return null;
  const glue=(tag,node,point)=>{const b=node&&boxes.get(node);return touches(point,b,s.gap)?'<a:'+tag+' id="'+b.id+'" idx="'+siteOf(point,b)+'"/>':'';};
  const ends=glue('stCxn',s.from,s.points[0])+glue('endCxn',s.to,s.points.at(-1));
  const more=(form.rot?' rot="'+form.rot+'"':'')+(form.flip[0]?' flipH="1"':'')+(form.flip[1]?' flipV="1"':'');
  return '<p:cxnSp>'+props(id,s.name||'Line '+id,'nvCxnSpPr','<p:cNvCxnSpPr>'+ends+'</p:cNvCxnSpPr>')+'<p:spPr>'+xfrm(form.box,more)+'<a:prstGeom prst="'+form.prst+'"><a:avLst>'+(form.adj===null||form.adj===undefined?'':'<a:gd name="adj1" fmla="val '+form.adj+'"/>')+'</a:avLst></a:prstGeom>'+lineXml(s.stroke,s.heads)+'</p:spPr></p:cxnSp>';
}
function freeXml(s,id){
  const parts=s.parts??s.points.map((p,i)=>[i?'L':'M',...p]),n=parts.flatMap((p)=>p.slice(1)),xs=n.filter((_,i)=>i%2===0),ys=n.filter((_,i)=>i%2);
  const box={x:Math.min(...xs),y:Math.min(...ys)};box.w=Math.max(...xs)-box.x;box.h=Math.max(...ys)-box.y;
  const pts=(p)=>{let out='';for(let i=1;i<p.length;i+=2)out+='<a:pt x="'+emu(p[i]-box.x)+'" y="'+emu(p[i+1]-box.y)+'"/>';return out;};
  const body=parts.map((p)=>p[0]==='Z'?'<a:close/>':'<a:'+{M:'moveTo',L:'lnTo',C:'cubicBezTo'}[p[0]]+'>'+pts(p)+'</a:'+{M:'moveTo',L:'lnTo',C:'cubicBezTo'}[p[0]]+'>').join('');
  return '<p:sp>'+props(id,s.name||'Freeform '+id,'nvSpPr','<p:cNvSpPr/>')+'<p:spPr>'+xfrm(box)+'<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="'+emu(box.w)+'" h="'+emu(box.h)+'"'+(s.fill?'':' fill="none"')+'>'+body+'</a:path></a:pathLst></a:custGeom>'+paintXml(s.fill)+lineXml(s.stroke,s.heads)+'</p:spPr></p:sp>';
}
const boundsOf=(s)=>{
  if(s.w!==undefined)return s;
  const n=s.parts?s.parts.flatMap((p)=>p.slice(1)):s.points?.flat();
  if(!n)return null;
  const xs=n.filter((_,i)=>i%2===0),ys=n.filter((_,i)=>i%2);
  return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
};

export function slide({view,shapes},{font=null,pictures=new Map()}={}){
  const counts={boxes:0,connected:0,lines:0,freeforms:0,texts:0,pictures:0},notes=[];
  let id=1,background='FFFFFF';
  const first=shapes[0];
  if(first?.geom==='rect'&&first.fill?.alpha===1&&!first.node&&first.w>=view[2]-.5&&first.h>=view[3]-.5){background=first.fill.hex;shapes=shapes.slice(1);}
  // Everything that lies inside a named box and is drawn after it belongs to that box; of two boxes, the smaller.
  const boxes=new Map(),owner=new Map();
  for(const s of shapes)if(s.node&&!boxes.has(s.node))boxes.set(s.node,Object.assign(s,{id:0}));
  shapes.forEach((s,i)=>{
    if(s.node||s.edge||s.title||s.from||s.to||s.kind==='picture')return;
    const b=boundsOf(s),cx=b.x+b.w/2,cy=b.y+b.h/2,slack=s.kind==='text'?b.w*.06+2:.5;
    const inside=[...boxes.values()].filter((n)=>shapes.indexOf(n)<i&&cx>n.x&&cx<n.x+n.w&&cy>n.y&&cy<n.y+n.h&&b.x>=n.x-slack&&b.x+b.w<=n.x+n.w+slack&&b.y>=n.y-.5&&b.y+b.h<=n.y+n.h+.5);
    if(inside.length)owner.set(s,inside.reduce((a,n)=>n.w*n.h<a.w*a.h?n:a));
  });
  for(const s of boxes.values())s.id=++id;
  const draw=(s)=>{
    const own=s.id||++id;
    if(s.kind==='box'){counts.boxes++;return boxXml(s,own);}
    if(s.kind==='text'){counts.texts++;return textXml(s,own,font);}
    if(s.kind==='route'){
      const xml=routeXml(s,own,boxes);
      if(xml){counts.lines++;if(touches(s.points[0],boxes.get(s.from),s.gap)&&touches(s.points.at(-1),boxes.get(s.to),s.gap))counts.connected++;return xml;}
    }
    if(s.kind==='picture'){
      const p=pictures.get(s);counts.pictures++;notes.push('PICTURE '+s.why);
      return p?'<p:pic>'+props(own,'Picture: '+s.why,'nvPicPr','<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>')+'<p:blipFill><a:blip r:embed="'+p.rel+'"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>'+xfrm(p)+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>':'';
    }
    counts.freeforms++;
    if(s.from&&s.to)notes.push('UNCONNECTED '+s.from+' to '+s.to+' is a freeform: only straight, one-bend and two-bend arrows stay connected');
    return freeXml(s,own);
  };
  const body=shapes.filter((s)=>!owner.has(s)).map((s)=>{
    const mine=s.node?shapes.filter((t)=>owner.get(t)===s):[];
    if(!mine.length)return draw(s);
    const group=++id;
    return '<p:grpSp>'+props(group,s.node,'nvGrpSpPr','<p:cNvGrpSpPr/>')+'<p:grpSpPr>'+xfrm(s,'','a:xfrm','<a:chOff x="'+emu(s.x)+'" y="'+emu(s.y)+'"/><a:chExt cx="'+emu(s.w)+'" cy="'+emu(s.h)+'"/>')+'</p:grpSpPr>'+[s,...mine].map(draw).join('')+'</p:grpSp>';
  }).join('');
  return {xml:body,background,counts,notes};
}

// ---------------------------------------------------------------- the package

const NS='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships/',TYPE='application/vnd.openxmlformats-officedocument.';
const TREE='<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const rels=(list)=>HEAD+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+list.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+(type.includes(':')?type:REL+type)+'" Target="'+target+'"/>').join('')+'</Relationships>';
function theme(face,tokens){
  const c=(key,fallback)=>'<a:srgbClr val="'+(tokens?.color[key]??fallback).slice(1).toUpperCase()+'"/>';
  const [ground,ink,muted,line,one,two]=[c('ground','#f7f7f3'),c('ink','#202c2f'),c('muted','#536268'),c('line','#ccd2ce'),c('accent','#b85c42'),c('accent2','#2e7d7a')];
  const colours={dk1:ink,lt1:ground,dk2:muted,lt2:line,accent1:one,accent2:two,accent3:muted,accent4:line,accent5:one,accent6:two,hlink:one,folHlink:muted};
  const font='<a:latin typeface="'+esc(face)+'"/><a:ea typeface="'+esc(face)+'"/><a:cs typeface=""/>';
  const solid='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>',ln='<a:ln w="9525">'+solid+'</a:ln>',effect='<a:effectStyle><a:effectLst/></a:effectStyle>';
  return HEAD+'<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Diagram"><a:themeElements><a:clrScheme name="Diagram">'+Object.entries(colours).map(([k,v])=>'<a:'+k+'>'+v+'</a:'+k+'>').join('')+'</a:clrScheme><a:fontScheme name="Diagram"><a:majorFont>'+font+'</a:majorFont><a:minorFont>'+font+'</a:minorFont></a:fontScheme><a:fmtScheme name="Diagram"><a:fillStyleLst>'+solid.repeat(3)+'</a:fillStyleLst><a:lnStyleLst>'+ln.repeat(3)+'</a:lnStyleLst><a:effectStyleLst>'+effect.repeat(3)+'</a:effectStyleLst><a:bgFillStyleLst>'+solid.repeat(3)+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
}
function zip(files){
  const local=[],central=[];let at=0;
  for(const [name,content] of files){
    const data=Buffer.from(content),packed=deflateRawSync(data),label=Buffer.from(name),head=Buffer.alloc(30),entry=Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50,0);head.writeUInt16LE(20,4);head.writeUInt16LE(8,8);head.writeUInt16LE(0x21,12);
    head.writeUInt32LE(crc32(data),14);head.writeUInt32LE(packed.length,18);head.writeUInt32LE(data.length,22);head.writeUInt16LE(label.length,26);
    entry.writeUInt32LE(0x02014b50,0);entry.writeUInt16LE(20,4);head.copy(entry,6,4,30);entry.writeUInt32LE(at,42);
    local.push(head,label,packed);central.push(entry,label);at+=30+label.length+packed.length;
  }
  const size=central.reduce((s,b)=>s+b.length,0),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(size,12);end.writeUInt32LE(at,16);
  return Buffer.concat([...local,...central,end]);
}
export function pptx(drawing,{title,tokens=null,pictures=new Map()}){
  const {view}=drawing,made=slide(drawing,{font:tokens?.font.body??null,pictures}),face=tokens?.font.body??'Pretendard';
  const size=[emu(view[2]),emu(view[3])];
  if(size.some((v)=>v<914400||v>51206400))throw new Error('SLIDE_SIZE the viewBox must be between 96 and 5376 units on each side');
  const titleBox='<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>'+xfrm({x:view[2]*.05,y:view[3]*.05,w:view[2]*.9,h:view[3]*.1})+'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>Title</a:t></a:r></a:p></p:txBody></p:sp>';
  const media=[...pictures.values()];
  const files=[
    ['[Content_Types].xml',HEAD+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>'+[['ppt/presentation.xml','presentationml.presentation.main+xml'],['ppt/slideMasters/slideMaster1.xml','presentationml.slideMaster+xml'],['ppt/slideLayouts/slideLayout1.xml','presentationml.slideLayout+xml'],['ppt/slides/slide1.xml','presentationml.slide+xml'],['ppt/theme/theme1.xml','theme+xml'],['docProps/app.xml','extended-properties+xml']].map(([part,type])=>'<Override PartName="/'+part+'" ContentType="'+TYPE+type+'"/>').join('')+'<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ['_rels/.rels',rels([['rId1','officeDocument','ppt/presentation.xml'],['rId2','http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties','docProps/core.xml'],['rId3','extended-properties','docProps/app.xml']])],
    ['docProps/core.xml',HEAD+'<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>'+esc(title)+'</dc:title></cp:coreProperties>'],
    ['docProps/app.xml',HEAD+'<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Slides>1</Slides></Properties>'],
    ['ppt/presentation.xml',HEAD+'<p:presentation '+NS+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="'+size[0]+'" cy="'+size[1]+'"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'],
    ['ppt/_rels/presentation.xml.rels',rels([['rId1','slideMaster','slideMasters/slideMaster1.xml'],['rId2','slide','slides/slide1.xml'],['rId3','theme','theme/theme1.xml']])],
    ['ppt/theme/theme1.xml',theme(face,tokens)],
    ['ppt/slideMasters/slideMaster1.xml',HEAD+'<p:sldMaster '+NS+'><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="'+made.background+'"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>'+TREE+titleBox+'</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2400"/></a:lvl1pPr></p:titleStyle><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>'],
    ['ppt/slideMasters/_rels/slideMaster1.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],['rId2','theme','../theme/theme1.xml']])],
    ['ppt/slideLayouts/slideLayout1.xml',HEAD+'<p:sldLayout '+NS+' type="titleOnly"><p:cSld name="Title Only"><p:spTree>'+TREE+titleBox+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>'],
    ['ppt/slideLayouts/_rels/slideLayout1.xml.rels',rels([['rId1','slideMaster','../slideMasters/slideMaster1.xml']])],
    ['ppt/slides/slide1.xml',HEAD+'<p:sld '+NS+'><p:cSld><p:spTree>'+TREE+made.xml+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'],
    ['ppt/slides/_rels/slide1.xml.rels',rels([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],...media.map((p)=>[p.rel,'image','../media/'+p.rel+'.png'])])],
    ...media.map((p)=>['ppt/media/'+p.rel+'.png',p.png]),
  ];
  return {buffer:zip(files),...made};
}

// ---------------------------------------------------------------- pictures of what has no shape

// Chrome draws each leftover alone on nothing, three pixels to the unit, and tells where it lies.
function drawPictures({view,shapes,defs}){
  const left=shapes.filter((s)=>s.kind==='picture'),out=new Map();
  if(!left.length)return out;
  const renderer=probeRenderer();
  if(!renderer.ok)throw new Error('RENDERER_REQUIRED for '+left.map((s)=>s.why).join('; ')+'\nRun these steps yourself, then retry:\n  '+renderer.setup.join('\n  '));
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'diagram-pptx-')),session='lit-diagram-pptx-'+process.pid;
  const run=(...args)=>{const r=runAgentBrowser(['--session',session,...args],{env:{...process.env,AGENT_BROWSER_ALLOW_FILE_ACCESS:'true'},maxBuffer:256*1024*1024});if(r.status!==0)throw new Error('PICTURE_FAILED '+(r.stderr||r.stdout).trim());return r.stdout.trim();};
  try{
    const face=/<text\b/.test(left.map((s)=>s.source).join(''))?'<style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,'+fs.readFileSync(path.join(root,'assets/fonts/PretendardVariable.woff2')).toString('base64')+');font-weight:100 900}</style>':'';
    const items=left.map((s)=>{
      const st=s.style,attrs=INHERITED.filter((k)=>st[k]!==undefined).map((k)=>k+'="'+esc(st[k])+'"').join(' ');
      return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+view[2]+' '+view[3]+'" width="'+view[2]+'" height="'+view[3]+'">'+defs+face+'<g opacity="'+st.opacity+'" transform="translate('+st.dx+' '+st.dy+')" '+attrs+'>'+s.source+'</g></svg>';
    });
    const page=path.join(work,'page.html');
    fs.writeFileSync(page,'<!doctype html><meta charset="utf-8"><body>'+items.join('\n')+'</body>');
    run('open',pathToFileURL(page).href);
    const script='(async()=>{const out=[];for(const s of document.querySelectorAll("body>svg")){const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(s));await img.decode();const k=3,c=document.createElement("canvas");c.width=Math.ceil('+view[2]+'*k);c.height=Math.ceil('+view[3]+'*k);const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height).data;let x0=1e9,y0=1e9,x1=-1,y1=-1;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}if(x1<0){out.push(null);continue;}const e=document.createElement("canvas");e.width=x1-x0+1;e.height=y1-y0+1;e.getContext("2d").drawImage(c,-x0,-y0);out.push({x:x0/k,y:y0/k,w:e.width/k,h:e.height/k,png:e.toDataURL("image/png").split(",")[1]});}return JSON.stringify(out)})()';
    let found=JSON.parse(run('eval',script));
    if(typeof found==='string')found=JSON.parse(found);
    left.forEach((s,i)=>{if(found[i])out.set(s,{...found[i],png:Buffer.from(found[i].png,'base64'),rel:'pic'+(i+1)});});
    return out;
  }finally{runAgentBrowser(['--session',session,'close']);fs.rmSync(work,{recursive:true,force:true});}
}

export function readDiagram(source){
  const svg=source.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/i)?.[0];
  if(!svg)throw new Error('SVG_MISSING');
  const safe=decodeXmlCharacterReferences(svg);
  if(safe===null||/<foreignObject\b|\son[a-z]+\s*=|<script\b/i.test(safe)||!officeHrefRefsAreSafe(safe)||!officeCssUrlsAreSafe(safe))throw new Error('OFFICE_UNSAFE_ACTIVE_OR_EXTERNAL_CONTENT');
  // A style sheet inside the SVG can change any shape, and this reader looks at attributes only.
  if([...svg.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].some((m)=>m[1].replace(/@font-face\s*\{[^}]*\}/g,'').trim()))throw new Error('STYLE_SHEET_IN_SVG write fills, strokes and sizes as attributes');
  return {title:decode(svg.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??'Diagram').trim(),...read(svg)};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),value=(flag)=>{const i=args.indexOf(flag);return i<0?null:args[i+1];};
  const input=args.find((x,i)=>!x.startsWith('--')&&!args[i-1]?.startsWith('--')),out=value('--out');
  if(!input||!out||!/\.pptx$/i.test(out)){console.error('Usage: node scripts/export-pptx.mjs <diagram.html|diagram.svg> --out <file.pptx> [--tokens <deck-tokens.json>]');process.exit(2);}
  try{
    const tokens=value('--tokens')?readTokens(value('--tokens')):null,source=fs.readFileSync(input,'utf8');
    const drawing=readDiagram(tokens?applyTokens(source,tokens):source);
    const made=pptx(drawing,{title:drawing.title,tokens,pictures:drawPictures(drawing)});
    fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});
    fs.writeFileSync(out,made.buffer);
    for(const note of made.notes)console.log(note);
    console.log('PPTX '+out+' '+Object.entries(made.counts).map(([k,v])=>k+'='+v).join(' '));
  }catch(error){console.error(error.message);process.exit(1);}
}
