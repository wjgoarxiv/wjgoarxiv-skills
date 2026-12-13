export default({T,beat,hum,click,boom,kick,G,tick,stab,hat,add,nz,gate,ring})=>({
// the needle drops, the record comes up to speed, the first kick lands on the second beat
platter(){click(T(0)+.08,.5);add(T(0)+.1,beat*.9,u=>.05*nz()*Math.min(1,u*3));for(let i=0;i<6;i++)tick(T(0)+.2+i*.05,900+i*140,.08);kick(T(1),1.15);boom(T(1));hat(T(1.5),.4)},
// a held chord opens its filter, then a gated line on sixteenths
synth(){stab(T(0),55,beat*.95,.22);hum(T(0),beat,.025);[55,65.4,82.4,110,82.4,65.4,98,73.4].forEach((f,i)=>gate(T(1+i/8),.05,60,f,.26));kick(T(1),1);hat(T(1.75),.35)},
// the lamps strike one by one, then the whole rig hits with the kick
rig(){for(let i=0;i<4;i++){click(T(i/4),.35);tick(T(i/4)+.01,2200-i*240,.12)}kick(T(1),1.2);boom(T(1));ring(T(1),.12);G(1,.12,82,.2)}
});
