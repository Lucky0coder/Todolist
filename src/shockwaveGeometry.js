const surfaces=".top-row,.station,.dial,.today,.mission-log,.queue,.orbit-tools,.modes,.voice,.voice .settings,.cue,.timer-config,.thoughts,.progress-track,.bar-track,.task-item,.completed-archive,.focus-audio,.focus-header,.task-schedule,.subtask-section,.rest,.command-palette,.keyboard-guide,.orbit-backup,.orbit-install,.mission-objectives,.objective-track,button,input,select,summary";
const labelSelector=".timer-heading,.target small,.today>small,.timer-config summary span,.progress-labels span:last-child,.mission-log summary span:first-child,.sweep-label,.brand-lockup,.brand-lockup small,.focus-brand span,.focus-brand small,.focus-header-status span,.today-target strong,.today-target small,.queue h2 small,.focus-audio-status,.keyboard-shell header small,.keyboard-shell kbd,.objective-heading b,.week-day small,.credit,.priority-tag,.empty-icon";
const all=surfaces+","+labelSelector+",.progress-fill,.objective-track i,.bar-track i,.target strong,.task-text,.stats b,.today-date,h1,h2,h3";
export const sweepCut=(p,start)=>Math.max(0,Math.min(1,(p-start)/.72));
// A shared physical origin is measured once per layout, not once per frame.
export function measureShockwave(root,node,view){
 const origin=node.getBoundingClientRect(),frame=root.getBoundingClientRect();
 if(!origin.width||!frame.width)return null;
 const x=origin.left-frame.left+origin.width/2,y=origin.top-frame.top+origin.height/2;
 const maxY=Math.min(frame.height,Math.max(view.innerHeight, y+view.innerHeight));
 const span=Math.max(origin.width,Math.hypot(Math.max(x,frame.width-x),Math.max(y,maxY-y)))+24;
 const put=(el,key,value)=>{if(el.style.getPropertyValue(key)!==value)el.style.setProperty(key,value)};
 const startFor=b=>.035+.235*Math.max(0,Math.min(1,(b.left+b.width/2-frame.left)/frame.width));
 const coreStart=startFor(origin),targets=[{el:root,start:.15,last:null,threshold:.47,lastIris:null}],labels=[];
 for(const el of root.querySelectorAll(all)){
   const b=el.getBoundingClientRect();if(!b.width||!b.height)continue;
   const start=startFor(b);
   const distance=Math.hypot(b.left+b.width/2-origin.left-origin.width/2,b.top+b.height/2-origin.top-origin.height/2);
   const threshold=.43+.16*Math.min(1,distance/span);
   targets.push({el,start,threshold,lastIris:null,isSelector:el.matches(".modes"),lastSeat:null,steps:Math.max(18,Math.min(100,Math.ceil(b.width/2.25))),last:parseFloat(el.style.getPropertyValue("--sweep-cut"))});
   if(el.matches(labelSelector))labels.push({el,text:true});
   else if(el.matches(".target strong,.task-text,.stats b,h1,h2,h3,.today-date"))labels.push({el,text:true,neutral:true});
 }
 // All geometry reads precede writes, to avoid repeatedly forcing layout.
 put(root,"--wave-origin-x",x+"px");put(root,"--wave-origin-y",y+"px");put(root,"--wave-span",span+"px");
 for(const {el,text,neutral} of labels){if(text)el.dataset.sweepText=neutral?"neutral":"accent"}
 // The magnetic mechanism stays inside its own casing. Limit the actual
 // GPU field to the dial plus enough clearance for live audio expansion.
 const pad=Math.ceil(origin.width*.085),width=origin.width+2*pad,height=origin.height+2*pad;
 put(node,"--field-left",(-pad)+"px");put(node,"--field-top",(-pad)+"px");put(node,"--field-width",width+"px");put(node,"--field-height",height+"px");
 return {span,unit:350/origin.width,x:width/2,y:height/2,width,height,targets,labels,coreStart};
}
