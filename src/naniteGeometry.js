// Each cell has a permanent identity and two physically mapped positions.
const TAU=Math.PI*2;
const rnd=i=>{const x=Math.sin((i+1)*91.71+.71)*53421.224;return x-Math.floor(x)};
const wrap=x=>((x+Math.PI)%(TAU)+TAU)%TAU-Math.PI;
const polar=(r,t,a)=>{const x=r*Math.cos(a)-t*Math.sin(a),y=r*Math.sin(a)+t*Math.cos(a);return [Math.hypot(x,y),Math.atan2(y,x)]};
export function buildNanites(){
 const data=[];
 const add=(a,b,kind,strength,coord,spread,twist)=>{
   const seed=rnd(data.length);a=[a[0],a[1]-Math.PI/2,a[2],a[3]];b=[b[0],a[1]+wrap(b[1]-Math.PI/2-a[1]),b[2],b[3]];
   data.push({a,b,seed,spread,twist,kind,strength,coord});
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
export function stateAt(cell,p,fraction){
 const e0=Math.sin(Math.PI*p),q=Math.max(0,Math.min(1,p+e0*(.12*Math.sin(cell.a[1]+Math.PI/2)+(cell.seed-.5)*.10))),e=Math.sin(Math.PI*q),mix=(a,b)=>a+(b-a)*q;
 const r=mix(cell.a[0],cell.b[0])+cell.spread*e,angle=mix(cell.a[1],cell.b[1])+cell.twist*e;
 return {x:r*Math.cos(angle),y:r*Math.sin(angle),angle:angle+Math.PI/2+(cell.seed-.5)*e*.95,w:mix(cell.a[2],cell.b[2])*(1-.20*e),h:mix(cell.a[3],cell.b[3])*(1-.12*e),hue:184+173*q,light:Math.min(1,(cell.kind===1&&cell.coord>fraction?.18:cell.strength)*(1+.5*e)),kind:cell.kind,energy:e};
}
