#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { analyzeFile, root } from './diagram-metrics.mjs';
import { buildBlockRegistry } from './block-registry.mjs';
import { parseRoutes, rectangles, sequenceQuality } from './visual-quality.mjs';

const args=process.argv.slice(2);
const typeArg=args.find((x)=>x.startsWith('--type='));
const type=typeArg?.slice('--type='.length);
const file=args.find((x)=>!x.startsWith('--'));
if(!type||!file){console.error('Usage: node scripts/verify-type.mjs --type=<catalog-id> <file.html|file.svg>');process.exit(2);}
const catalog=JSON.parse(fs.readFileSync(path.join(root,'references/type-catalog.json'),'utf8'));
const entry=catalog.entries.find((x)=>x.id===type);
if(!entry){console.error('TYPE_UNKNOWN '+type);process.exit(2);}
const source=fs.readFileSync(file,'utf8');
const result=analyzeFile(file);
const issues=[];
if(!source.includes('data-type="'+type+'"')&&!source.includes('id="diagram-'+type+'-')) issues.push('TYPE_ID_MISMATCH');
if(!fs.existsSync(path.join(root,'references',entry.reference))) issues.push('TYPE_GUIDE_MISSING');
if(!/data-variant\s*=\s*["'](?:light|dark|full)["']/i.test(source)&&!/id="diagram-[a-z0-9-]+-(?:light|dark|full)"/i.test(source)) issues.push('VARIANT_MISSING');
if(entry.family==='quantitative'&&result.textCount<3) issues.push('QUANTITATIVE_LABELS_MISSING');
if(type==='heatmap'&&(source.match(/<rect\b/gi)||[]).length<16) issues.push('HEATMAP_GRID_TOO_SMALL');
if(type==='treemap'&&(source.match(/<rect\b/gi)||[]).length<6) issues.push('TREEMAP_TILES_TOO_FEW');
if(type==='sankey'&&!/<path\b[^>]*stroke-width\s*=\s*["'][1-9]/i.test(source)) issues.push('SANKEY_RIBBON_WIDTH_MISSING');
if(type==='waterfall'&&(source.match(/<rect\b/gi)||[]).length<5) issues.push('WATERFALL_STEPS_TOO_FEW');
if(type==='beeswarm'&&(source.match(/<circle\b/gi)||[]).length<20) issues.push('BEESWARM_MARKS_TOO_FEW');
if(type==='bubble'&&(source.match(/<circle\b/gi)||[]).length<6) issues.push('BUBBLE_MARKS_TOO_FEW');
if(type==='polar'&&!/<polygon\b/i.test(source)) issues.push('POLAR_SHAPE_MISSING');
if(type==='radar'&&!/<polygon\b/i.test(source)) issues.push('RADAR_SHAPE_MISSING');
if(type==='sequence'||type==='sequence-oauth')issues.push(...sequenceQuality(source).map((issue)=>'SEQUENCE '+issue));
if(type==='tree-block-decomposition'){
  try{
    const svg=source.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/i)?.[0]||'';
    const registry=buildBlockRegistry(svg,path.basename(file));
    const visible=[...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)].map((match)=>match[1].replace(/<[^>]*>/g,'').trim());
    for(const block of registry.blocks){
      for(const field of ['name','input','output','constraint','assumption','impl']) if(!block[field])issues.push('BLOCK_FIELD_MISSING '+block.id+'.'+field);
      if(!visible.includes(block.id))issues.push('BLOCK_BADGE_MISSING '+block.id);
      if(block.name&&!visible.includes(block.name))issues.push('BLOCK_NAME_MISSING '+block.id);
    }
  }catch(error){issues.push('BLOCK_REGISTRY_INVALID '+error.message);}
}
if(type==='policy-trace-animated'&&!/(rule|policy|allow|deny)/i.test(source)) issues.push('POLICY_TRACE_SEMANTIC_MISSING');
if(type==='queue-animated'&&!/(queue|buffer|drain|fan-in)/i.test(source)) issues.push('QUEUE_SEMANTIC_MISSING');
if(type==='paved-road-animated'&&!/(boundary|guardrail|secure|policy)/i.test(source)) issues.push('PAVED_ROAD_SEMANTIC_MISSING');
if(type==='process'&&/\bdata-layout\s*=\s*["']curriculum["']/i.test(source)) issues.push(...curriculumIssues(source));
if(type==='gantt') issues.push(...ganttIssues(source));
// Curriculum: the steps of a course in order, without owners, with the step of today marked in colour and in words.
function curriculumIssues(html){
  const svg=html.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/i)?.[0]||'',steps=rectangles(svg),routes=parseRoutes(svg),found=[];
  if(steps.length<3||steps.length>12)found.push('CURRICULUM_STEP_COUNT '+steps.length+' steps; draw 3 to 12');
  const focal=[...svg.matchAll(/<rect\b[^>]*\bdata-focal="true"[^>]*>/gi)].map((m)=>m[0].match(/\bdata-node-id="([^"]*)"/i)?.[1]);
  if(focal.length!==1)found.push('CURRICULUM_FOCAL_COUNT '+focal.length+' marked steps; mark exactly one with data-focal="true"');
  for(const id of focal)if(![...svg.matchAll(/<text\b[^>]*\bdata-focal-label="([^"]*)"[^>]*>\s*[^<\s]/gi)].some((m)=>m[1]===id))found.push('CURRICULUM_FOCAL_UNNAMED '+id+' needs a visible text data-focal-label="'+id+'", colour alone is not enough');
  const order=steps.slice(1).map((step,i)=>steps[i].id+'|'+step.id),drawn=routes.map((route)=>route.from+'|'+route.to);
  for(const pair of order)if(!drawn.includes(pair))found.push('CURRICULUM_ARROW_MISSING '+pair);
  for(const pair of drawn)if(!order.includes(pair))found.push('CURRICULUM_ARROW_EXTRA '+pair+' is not the next step');
  return found;
}
// Gantt: the dates written on each bar must agree with where the bar is drawn. See references/type-gantt.md.
function ganttIssues(html){
  const svg=html.replace(/<!--[\s\S]*?-->/g,'');
  const attrs=(tag)=>Object.fromEntries([...tag.matchAll(/\s([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m)=>[m[1],m[2]??m[3]]));
  const tags=(name)=>[...svg.matchAll(new RegExp('<'+name+'\\b[^>]*>','g'))].map((m)=>attrs(m[0]));
  const texts=[...svg.matchAll(/(<text\b[^>]*>)([\s\S]*?)<\/text>/g)].map((m)=>({...attrs(m[1]),label:m[2].replace(/<[^>]*>/g,'').trim()}));
  const day=(value)=>{
    const time=/^\d{4}-\d{2}-\d{2}$/.test(value??'')?Date.parse(value+'T00:00:00Z'):NaN;
    return Number.isFinite(time)&&new Date(time).toISOString().startsWith(value)?time/86400000:null;
  };
  const found=[];
  const drawing=tags('svg')[0]||{};
  const from=day(drawing['data-range-start']),to=day(drawing['data-range-end']);
  const hasRange=from!==null&&to!==null&&to>from;
  if(!hasRange)found.push('GANTT_RANGE_INVALID svg needs data-range-start and a later data-range-end (YYYY-MM-DD)');
  const axis=tags('line').find((line)=>line['data-time-axis']!==undefined);
  const left=Number(axis?.x1),right=Number(axis?.x2);
  const hasAxis=right>left;
  if(!hasAxis)found.push('GANTT_AXIS_MISSING one line needs data-time-axis with x1 at the range start and x2 at the range end');
  const at=(value)=>left+(value-from)/(to-from)*(right-left);
  const bars=tags('rect').filter((rect)=>rect['data-task']!==undefined);
  if(bars.length<3||bars.length>12)found.push('GANTT_TASK_COUNT '+bars.length+' tasks; draw 3 to 12');
  const states=new Set();
  for(const bar of bars){
    const id=bar['data-task'],state=bar['data-state'];
    if(!['confirmed','expected','undecided'].includes(state)){found.push('GANTT_STATE_INVALID '+id+' data-state must be confirmed, expected or undecided');continue;}
    states.add(state);
    const open=state==='undecided'&&bar['data-end']===undefined;
    const start=day(bar['data-start']),end=open?null:day(bar['data-end']);
    if(start===null||(!open&&end===null)){found.push('GANTT_DATE_INVALID '+id+' needs real YYYY-MM-DD dates');continue;}
    if(!open&&end<start){found.push('GANTT_END_BEFORE_START '+id);continue;}
    const x=Number(bar.x),width=Number(bar.width);
    if(end===start||!(width>0)){found.push('GANTT_ZERO_WIDTH_BAR '+id+' draw a point event as a data-milestone mark');continue;}
    if(open&&(!(Number.parseFloat(bar['stroke-dasharray'])>0)||!texts.some((text)=>text['data-for']===id&&text.label.includes('미정'))))
      found.push('GANTT_OPEN_BAR_UNMARKED '+id+' a bar without an end date needs stroke-dasharray and a text data-for="'+id+'" reading 미정');
    if(!hasRange)continue;
    if(start<from||start>=to||(!open&&end>to)){found.push('GANTT_OUT_OF_RANGE '+id);continue;}
    if(!hasAxis)continue;
    // An open bar has no end to map, so it only has to stay on the scale.
    const widthWrong=open?x+width>right+1:!(Math.abs(width-(at(end)-at(start)))<=1);
    if(!(Math.abs(x-at(start))<=1)||widthWrong)found.push('GANTT_BAR_MISPLACED '+id+' x='+bar.x+' width='+bar.width+' expected x='+at(start).toFixed(1)+(open?'':' width='+(at(end)-at(start)).toFixed(1)));
  }
  const focal=bars.filter((bar)=>bar['data-focal']==='true').length;
  if(focal>1)found.push('GANTT_FOCAL_COUNT '+focal+' focal bars; at most one');
  if(states.size>1)for(const state of states)if(!texts.some((text)=>text['data-legend']===state&&text.label))found.push('GANTT_LEGEND_MISSING '+state);
  return found;
}
if(issues.length){console.error('TYPE_FAIL '+type+' '+file);for(const issue of issues)console.error('- '+issue);process.exitCode=1;}
else console.log('TYPE_PASS '+type+' family='+entry.family);
