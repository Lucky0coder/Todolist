import {useLayoutEffect,useRef} from "react";
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=u=>u*u*(3-2*u);
const hash=n=>{const f=Math.sin(n*91.71+.71)*53421.224;return f-Math.floor(f)};
const hex=(ctx,x,y,r,theta,ys=1)=>{
 ctx.beginPath();
 for(let j=0;j<6;j++){const a=theta+j*Math.PI/3,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*ys;j?ctx.lineTo(px,py):ctx.moveTo(px,py)}
 ctx.closePath();
};
export default function NanoSweep(){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const canvas=ref.current,root=canvas.closest(".todo-page"),win=canvas.ownerDocument.defaultView;
  const ctx=canvas.getContext("2d",{alpha:true});if(!root||!ctx)return;
  let scene=null;
  const reset=()=>{
   if(scene)for(const z of scene.zones)z.el.style.removeProperty("--nano-local");
   ctx.clearRect(0,0,canvas.width,canvas.height);canvas.removeAttribute("data-nano-active");scene=null;
  };
  function setup(detail){
   const width=win.innerWidth,height=win.innerHeight,dpr=Math.min(1.5,win.devicePixelRatio||1);
   canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
   const rect=root.querySelector(".timer-section .dial")?.getBoundingClientRect();
   const cx=rect?Math.max(0,Math.min(width,rect.left+rect.width/2)):width/2;
   const cy=rect?Math.max(0,Math.min(height,rect.top+rect.height/2)):height/2;
   const max=Math.max(Math.hypot(cx,cy),Math.hypot(width-cx,cy),Math.hypot(cx,height-cy),Math.hypot(width-cx,height-cy))+60;
   const step=width<600?25:33,tiles=[];
   let k=0;
   for(let y=-step;y<height+step;y+=step*.866)for(let x=-step;x<width+step;x+=step){
    const px=x+((Math.round(y/(step*.866))&1)?step*.5:0),dx=px-cx,dy=y-cy;
    tiles.push({x:px,y,d:Math.hypot(dx,dy),a:Math.atan2(dy,dx),r:step*.44,seed:hash(++k)});
   }
   const zones=[...root.querySelectorAll(".top-row,.station,.today,.mission-log,.queue,.orbit-tools")].map(el=>{
    const r=el.getBoundingClientRect();
    return {el,d:Math.hypot(r.left+r.width/2-cx,r.top+r.height/2-cy)/max,start:el.style.getPropertyValue("--nano-local")!==""?Number(el.style.getPropertyValue("--nano-local")):detail.start};
   });
   return {width,height,dpr,cx,cy,max,step,tiles,zones,start:detail.start,target:detail.target};
  }
  function frame(e){
   const {t,start,target}=e.detail;
   if(t>=1){reset();return}
   if(!scene||scene.target!==target||scene.width!==win.innerWidth||scene.height!==win.innerHeight)scene=setup(e.detail);
   const {width,height,cx,cy,max,step,tiles,zones}=scene;
   ctx.clearRect(0,0,width,height);
   const fade=Math.sin(Math.PI*clamp(t*1.06))**.7;
   const front=clamp(t*1.19-.035)*max;
   const band=Math.max(95,max*.22);
   const incoming=target?"255,58,88":"62,236,255",outgoing=target?"62,236,255":"255,58,88";
   // A single expanding seam. The metal behind it is already the incoming material.
   for(const zone of zones){const progress=ease(clamp((t*1.27-zone.d+.025)/.27));zone.el.style.setProperty("--nano-local",String(zone.start+(target-zone.start)*progress))}
   canvas.setAttribute("data-nano-active","true");
   canvas.dataset.nanoRadius=String(Math.round(front));
   ctx.save();
   ctx.globalCompositeOperation="screen";
   for(const tile of tiles){
     const delta=(front-tile.d)/band;
     if(delta<-.30||delta>1.05)continue;
     const life=clamp((delta+.30)/1.35),lift=Math.sin(Math.PI*life);
     if(lift<.025)continue;
     const {x,y,a,r,seed}=tile,shift=lift*(6+seed*13);
     const bx=x+Math.cos(a)*shift,by=y+Math.sin(a)*shift;
     const theta=lift*(seed-.5)*1.4,ys=1-.32*lift;
     const c=delta<.05?outgoing:incoming;
     hex(ctx,bx,by,r*(.92+.11*lift),theta,ys);
     ctx.fillStyle="rgba("+c+","+(lift*fade*(.07+seed*.19))+")";ctx.fill();
     ctx.strokeStyle="rgba("+c+","+(lift*fade*(.2+seed*.48))+")";ctx.lineWidth=.65+seed*.8;ctx.stroke();
     if(seed>.57){
       ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+r*Math.cos(theta),by+r*Math.sin(theta)*ys);
       ctx.lineTo(bx+r*Math.cos(theta+Math.PI/3),by+r*Math.sin(theta+Math.PI/3)*ys);ctx.closePath();
       ctx.fillStyle="rgba("+c+","+(lift*fade*.25)+")";ctx.fill();
     }
     if(seed>.72){
      const tail=14*lift;
      ctx.beginPath();ctx.moveTo(bx-Math.cos(a)*tail,by-Math.sin(a)*tail);ctx.lineTo(bx,by);
      ctx.strokeStyle="rgba("+c+","+(lift*fade*.68)+")";ctx.lineWidth=1.3;ctx.stroke();
      ctx.fillStyle="rgba(235,249,255,"+(lift*fade*.92)+")";ctx.fillRect(bx-1,by-1,2,2);
     }
   }
   const rimAlpha=fade*.65;
   if(front>8){
    ctx.strokeStyle="rgba("+incoming+","+rimAlpha+")";ctx.lineWidth=1.25;
    ctx.beginPath();ctx.arc(cx,cy,front,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle="rgba("+incoming+","+(rimAlpha*.31)+")";ctx.lineWidth=5;
    ctx.beginPath();ctx.arc(cx,cy,Math.max(0,front-5),0,Math.PI*2);ctx.stroke();
    ctx.setLineDash([step*.24,step*.9]);ctx.lineWidth=1;
    ctx.strokeStyle="rgba("+outgoing+","+(rimAlpha*.75)+")";
    ctx.beginPath();ctx.arc(cx,cy,front+10,.05,Math.PI*2+.05);ctx.stroke();
    ctx.setLineDash([]);
   }
   ctx.restore();
  }
  root.addEventListener("orbit-nano-frame",frame);
  return()=>{root.removeEventListener("orbit-nano-frame",frame);reset()};
 },[]);
 return <canvas ref={ref} className="nano-sweep-screen" aria-hidden="true"/>;
}
