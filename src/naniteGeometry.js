// Each cell has a permanent identity and two physically mapped positions.
const TAU=Math.PI*2;
const rnd=i=>{const x=Math.sin((i+1)*91.71+.71)*53421.224;return x-Math.floor(x)};
const wrap=x=>((x+Math.PI)%(TAU)+TAU)%TAU-Math.PI;
const polar=(r,t,a)=>{const x=r*Math.cos(a)-t*Math.sin(a),y=r*Math.sin(a)+t*Math.cos(a);return [Math.hypot(x,y),Math.atan2(y,x)]};
export function buildNanites(){
 const data=[];
 const add=(a,b,kind,strength,coord,spread,twist)=>{
   // Outer shell plates are Tessellated, so each small component still
   // belongs to the same settled shape rather than appearing mid-transition.
   const count=kind===2?3:a[0]>=150?2:1;
   for(let n=0;n<count;n++){
     const offset=n-(count-1)/2,ap=polar(a[0],offset*a[2]/count,a[1]-Math.PI/2),bp=polar(b[0],offset*b[2]/count,b[1]-Math.PI/2);
     const aa=[ap[0],ap[1],a[2]/count*(count===1?1:.94),a[3]],bb=[bp[0],aa[1]+wrap(bp[1]-aa[1]),b[2]/count*(count===1?1:.94),b[3]];
     data.push({a:aa,b:bb,seed:rnd(data.length),spread,twist,kind,strength,coord});
   }
 };
 for(let i=0;i<90;i++){
  let a=i*TAU/90,b=Math.floor(i/5)*TAU/18+(i%5-2)*TAU/90*.62;
  add([94,a,3,1.4],[94,b,3.3,1.5],0,.53,i/90,15+10*rnd(i+924),.16+.16*rnd(i+124));
 }
 for(let i=0;i<96;i++){
  let a=i*TAU/96;add([113,a,5,1.15],[113,a,4.2,1.1],0,.62,i/96,(rnd(i+140)-.5)*30,.28+.10*rnd(i+280));
 }
 // Charge band: 96 identical persistent cells become 32 banks of three.
 for(let i=0;i<96;i++){
  let a=i*TAU/96,b=Math.floor(i/3)*TAU/32+(i%3-1)*TAU/32*.24;
  add([122,a,5.8,10],[122,b,5.8,11],1,1,i/96,(rnd(i+310)-.5)*49,.26+.21*rnd(i+650));
 }
 for(let i=0;i<144;i++){
  let a=i*TAU/144,b=Math.floor(i/6)*TAU/24+(i%6-2.5)*TAU/144*.74;
  add([148,a,2.5,4.4],[148,b,2.8,4.4],0,.70,i/144,-24+30*rnd(i+444),.20+.28*rnd(i+414));
 }
 for(let i=0;i<108;i++){
  let a=i*TAU/108,b=Math.floor(i/9)*TAU/12+(i%9-4)*TAU/108*.73;
  add([155,a,7.7,1.05],[155,b,7.0,1.2],0,.65,i/108,-18+25*rnd(i+151),.18+.21*rnd(i+611));
 }
 // Twelve small brackets flow into six large chassis. Both the cyan and
 // red structures are formed by these same 144 metal cells.
 for(let i=0;i<12;i++)for(let j=0;j<12;j++){
  const theta=i*TAU/12,bank=Math.floor(i/2),slot=(i%2)*12+j;
  let ar,t,aw,ah;
  if(j<8){t=(j-3.5)*5.9;ar=156-3*Math.abs(t)/21;aw=6;ah=4.4}
  else {t=(j%2?1:-1)*3;ar=142+Math.floor((j-8)/2)*5;aw=4.2;ah=4.4}
  const a=polar(ar,t,theta),row=Math.floor(slot/8),col=slot%8,bLocal=(col-3.5)*13;
  const br=(row===0?150:row===1?144:135)-8*Math.abs(bLocal)/46;
  const b=polar(br,bLocal,bank*TAU/6);
  add([a[0],a[1],aw,ah],[b[0],b[1],12.4,row===2?3.4:5.2],2,1,(i+j/12)/12,-10-19*rnd(i*12+j+400),.23+.20*rnd(i*12+j+700));
 }
 for(let i=0;i<72;i++){
  let a=i*TAU/72,b=Math.floor(i/12)*TAU/6+(i%12-5.5)*TAU/72*.69;
  add([132,a,2.4,1.45],[131,b,3.1,1.65],0,.55,i/72,-18+32*rnd(i+722),.17+.24*rnd(i+888));
 }
 return data;
}
export const cells=buildNanites();
const smooth=(a,b,t)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)};
// The permanent shell closes like a magnetic aperture. All cell identities
// survive the handoff; no free-flying fragments and no discontinuous swap.
export function stateAt(cell,p,fraction,radius=350*p,incoming=true,phase=p,ambient=0,signal=null,cut=p){
 const q=smooth(.06,.94,p),e=Math.sin(Math.PI*p),mix=(a,b)=>a+(b-a)*q;
 const seed=cell.seed,base=mix(cell.a[0],cell.b[0]);
 const rotation=cell.kind===2||cell.a[0]>140?ambient:cell.a[0]<116?-ambient:0;
 const winding=cell.a[0]>132?.91:cell.a[0]>116?-.51:.52;
 // Small deterministic subset of real outer shell cells folds away from
 // its socket, curves around the mechanism and returns before the lock.
 const outer=cell.a[0]>132, fringe=outer&&seed>.15, inner=cell.a[0]>112&&cell.a[0]<=132&&seed>.23;
 const delay=.08*(.5+.5*Math.sin(cell.a[1]*3))+.025*(1-seed);
 const nano=fringe?smooth(.075+delay,.29+delay,phase)*(1-smooth(.55+delay,.90+delay,phase)):inner?smooth(.16+delay,.34+delay,phase)*(1-smooth(.58+delay,.86+delay,phase)):0;
 const nanoArc=(outer?1:-.85)*nano*(.65+.38*seed);
 const angle=mix(cell.a[1],cell.b[1])+rotation+winding*e+cell.twist*.20*e+(incoming?1:-1)*nanoArc;
 const threshold=.37+.26*smooth(94,156,cell.a[0])+.024*Math.sin(cell.a[1]*3);
 const gate=smooth(0,.15,Math.abs(p-threshold)),red=p>=threshold;
 const sector=Math.floor((cell.a[1]+Math.PI*2)*12/(Math.PI*2))%12;
 const response=((signal?.level||0)*.52+(signal?.bands?.[sector]||0)*.48)*smooth(112,152,base)*(1-.65*e);
 const lock=smooth(.68,.84,phase)*(1-smooth(.87,1,phase)),unseat=smooth(0,.08,phase)*(1-smooth(.10,.23,phase));
 const r=88+(base-88)*(1-.39*e)+response*19+(cell.a[0]>132?3.1*lock+1.1*unseat:0)+nano*(outer?(seed>.52?26+16*seed:10+12*seed):-9-6*seed);
 const glint=(.90+.10*Math.cos(3*angle-ambient*4))*(1+.36*lock);
 return {x:r*Math.cos(angle),y:r*Math.sin(angle),angle:angle+Math.PI/2+(cell.a[0]>132?.34:cell.a[0]>116?-.15:.10)*e+(seed-.5)*e*.10+(outer?1:-1)*nano*.48,
  w:mix(cell.a[2],cell.b[2])*(1-.18*e)*(1-.54*nano),h:mix(cell.a[3],cell.b[3])*(1-.25*e+.85*response+.80*nano),
  hue:red?357:184,light:Math.min(1,(cell.kind===1&&cell.coord>fraction?.18:cell.strength)*(.13+.87*gate)*(1+.15*e)*glint*(1+.72*response)+.60*nano),kind:cell.kind,energy:e,flight:.82*nano};
}
