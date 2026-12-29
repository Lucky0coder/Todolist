const sections=".top-row,.station,.dial,.today,.mission-log,.queue,.orbit-tools,.modes,.modes button,.pulse-toggle,.command-toggle,.target input,.target button,.timer-controls button,.focus-view-toggle,.float,.timer-config,.thoughts,.progress-track,.bar-track,.mission-log summary,.task-item,.add-row input,.add-row button,.filters button,.keyboard-help";
const radialLabels=".timer-heading,.target small,.today>small,.timer-config summary span,.progress-labels span:last-child,.mission-log summary span:first-child,.timer-button,.add-button";
// A shared physical origin is measured once per layout, not once per frame.
export function measureShockwave(root,node,view){
 const origin=node.getBoundingClientRect(),frame=root.getBoundingClientRect();
 if(!origin.width||!frame.width)return null;
 const x=origin.left-frame.left+origin.width/2,y=origin.top-frame.top+origin.height/2;
 const maxY=Math.min(frame.height,Math.max(view.innerHeight, y+view.innerHeight));
 const span=Math.max(origin.width,Math.hypot(Math.max(x,frame.width-x),Math.max(y,maxY-y)))+24;
 const put=(el,key,value)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)};
 const targets=[{el:root,threshold:.23}],labels=[];
 for(const el of root.querySelectorAll(sections)){
   const b=el.getBoundingClientRect();if(!b.width||!b.height)continue;
   const dx=b.left-frame.left+b.width/2-x,dy=b.top-frame.top+b.height/2-y;
   const threshold=Math.min(.97,Math.max(.02,Math.hypot(dx,dy)/span));targets.push({el,threshold});
 }
 for(const el of root.querySelectorAll(radialLabels)){
   const b=el.getBoundingClientRect();if(!b.width||!b.height)continue;
   const lx=origin.left+origin.width/2-b.left,ly=origin.top+origin.height/2-b.top;

   // Clip the control's local radius to its visible range. Most labels are
   // completely untouched or converted and therefore need no frame updates.
   const near=Math.hypot(Math.max(0,-lx,lx-b.width),Math.max(0,-ly,ly-b.height));
   const far=Math.hypot(Math.max(Math.abs(lx),Math.abs(b.width-lx)),Math.max(Math.abs(ly),Math.abs(b.height-ly)));
   labels.push({el,lx,ly,near:Math.max(0,near-2),far:far+2,last:parseFloat(el.style.getPropertyValue("--local-wave-radius"))});
 }
 // All geometry reads precede writes, to avoid repeatedly forcing layout.
 put(root,"--wave-origin-x",x+"px");put(root,"--wave-origin-y",y+"px");put(root,"--wave-span",span+"px");
 for(const {el,lx,ly} of labels){put(el,"--local-wave-x",lx+"px");put(el,"--local-wave-y",ly+"px")}
 put(node,"--field-left",(frame.left-origin.left)+"px");put(node,"--field-top",(frame.top-origin.top)+"px");put(node,"--field-width",frame.width+"px");put(node,"--field-height",Math.max(maxY,origin.bottom-frame.top)+"px");return {span,unit:350/origin.width,x,y,width:frame.width,height:Math.max(maxY,origin.bottom-frame.top),targets,labels};
}
