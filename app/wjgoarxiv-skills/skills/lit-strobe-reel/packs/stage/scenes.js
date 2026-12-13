// marks: a, b centre, s half size, f colour, h hole colour
const groove=(a,b,r,c,w)=>{x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.arc(a,b,r,0,7);x.stroke()};
MARK.record=(a,b,s,f,h)=>{disc(a,b,s,f);for(const k of[.78,.62])groove(a,b,s*k,h,Math.max(2,s*.03));disc(a,b,s*.28,h);disc(a,b,s*.06,f)};
MARK.knob=(a,b,s,f,h)=>{disc(a,b,s,f);x.save();x.translate(a,b);x.rotate(-.7);rect(-s*.09,-s*.92,s*.18,s*.62,h);x.restore()};
MARK.beam=(a,b,s,f)=>{x.fillStyle=f;x.beginPath();x.moveTo(a-s*.22,b-s);x.lineTo(a+s*.22,b-s);x.lineTo(a+s,b+s);x.lineTo(a-s,b+s);x.closePath();x.fill()};
DRAW.page=(a,b,w)=>{rect(a,b,w,w,K);MARK.record(a+w/2,b+w/2,w*.4,N,K)};
DRAW.strobe=(cx,ws,s,z,lit)=>MARK.beam(cx,540,Math.min(ws,s)*1.1,lit?L:z);
DRAW.flash=(i,a,h)=>ICON[i](DW/2,540,200,a,h);
// a photographed shot; with "captions" on in film.json, one small mono caption: the word it belongs to, and a level tick from the film's sound
const stageCap=(n,t)=>{if(!CFG.captions)return;const lv=LEVELS.level[t]||0;rect(X0,DH-92,GW*2,2,N);tx(WORD[n].toUpperCase(),X0,DH-52,MONO(26,600),N,{});rect(X0+GW*2+20,DH-62,Math.min(GW*3,lv*2600),8,L)};
const stageShot=(name,n,o,b,p,t,kick)=>{plate(name,b*12+Math.floor(p/2));stageCap(n,t);o.grain=.07;o.hal=1;o.ca=1.4;if(b===1){o.sh=kick*ex(p,8);o.zoom=.04*ex(p,8)}};
SCENE.platter=(o,b,p,t)=>stageShot('platter',0,o,b,p,t,10);
SCENE.synth=(o,b,p,t)=>stageShot('synth',1,o,b,p,t,6);
SCENE.rig=(o,b,p,t)=>{stageShot('rig',2,o,b,p,t,14);if(b===1&&p<4)o.exp=1.4};
