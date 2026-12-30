import {useEffect,useRef,useState} from "react";

const zero=signal=>{signal.current.level=0;signal.current.bands.fill(0);signal.current.active=false};
export default function FocusPulseControls({signal,enabled=true}){
 const [state,setState]=useState("off"),[note,setNote]=useState(""),[receiving,setReceiving]=useState(false);
 const generation=useRef(0),resources=useRef(null),mounted=useRef(true),meter=useRef(null);
 const release=(resource)=>{
  if(!resource)return;
  cancelAnimationFrame(resource.raf);
  resource.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
  resource.context?.close().catch(()=>{});
 };
 function stop(message=""){
  generation.current++;release(resources.current);resources.current=null;zero(signal);
  if(mounted.current){setState("off");setNote(message);setReceiving(false)}
 }
 useEffect(()=>{
  mounted.current=true;try{sessionStorage.removeItem("orbit-windows-key")}catch{}
  const hidden=()=>{const r=resources.current;if(!document.hidden&&r?.connected&&r.context&&r.context.state!=="running")r.context.resume().catch(()=>{})};
  document.addEventListener("visibilitychange",hidden);
  return ()=>{mounted.current=false;document.removeEventListener("visibilitychange",hidden);stop()};
 },[]);
 useEffect(()=>{if(!enabled)stop()},[enabled]);
 async function start(){
  if(!enabled)return;
  stop();const request=++generation.current;
  setState("pending");setNote("Choose Entire screen and enable Share system audio for all output, or select an audio tab.");
  let resource={stream:null,context:null,raf:0,connected:false};
  resources.current=resource;
  try{
   const media=navigator.mediaDevices;
   if(!media?.getDisplayMedia)throw new Error("Computer audio sharing is unavailable in this browser.");

   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)throw new Error("Audio analysis is not supported in this browser.");
   resource.context=new Context();
   resource.context.resume().catch(()=>{});
   const stream=await media.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false},systemAudio:"include"});
   resource.stream=stream;
   if(!mounted.current||request!==generation.current){release(resource);return}
   // Keep permitted companion video track alive for Chromium system audio; never read, display, record or transmit video.
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==="ended"){stop("No audio was shared. Enable Share audio when selecting the source.");return}
   resource.context.resume().catch(()=>{});
   if(!mounted.current||request!==generation.current){release(resource);return}
   const ctx=resource.context,src=ctx.createMediaStreamSource(new MediaStream([track])),filter=ctx.createBiquadFilter(),analyser=ctx.createAnalyser();
   filter.type="highpass";filter.frequency.value=38;src.connect(filter).connect(analyser);
   analyser.fftSize=2048;analyser.smoothingTimeConstant=.55;
   const pcm=new Float32Array(analyser.fftSize),freq=new Uint8Array(analyser.frequencyBinCount);
   stream.getTracks().forEach(t=>{t.onended=()=>{if(request===generation.current)stop("Audio disconnected.")}});
   resource.connected=true;signal.current.active=true;setState("computer");setNote("");let lastStatus=0,lastReceiving=false;
   function frame(now=performance.now()){
    if(!mounted.current||request!==generation.current)return;
    analyser.getFloatTimeDomainData(pcm);analyser.getByteFrequencyData(freq);
    let sum=0;for(const x of pcm)sum+=x*x;
    const rms=Math.sqrt(sum/pcm.length),level=Math.min(1,Math.sqrt(Math.max(0,rms-.0007)*18));
    const data=signal.current;data.level+=(level-data.level)*(level>data.level?.60:.17);
    for(let i=0;i<12;i++){
      const lo=Math.max(1,Math.round(40*Math.pow(100,i/12)*analyser.fftSize/ctx.sampleRate));
      const hi=Math.min(freq.length-1,Math.max(lo+1,Math.round(40*Math.pow(100,(i+1)/12)*analyser.fftSize/ctx.sampleRate)));
      let peak=0;for(let j=lo;j<=hi;j++)peak=Math.max(peak,freq[j]);
      const target=peak/255*data.level;
      data.bands[i]+=(target-data.bands[i])*.46;
    }
    if(meter.current)meter.current.style.setProperty("--audio-level",String(data.level));if(now-lastStatus>450){lastStatus=now;const audible=data.level>.035;if(audible!==lastReceiving){lastReceiving=audible;setReceiving(audible)}setNote(ctx.state!=="running"?"Audio suspended. Tap Resume audio.":track.muted?"Source muted. Check shared audio.":"")}resource.raf=requestAnimationFrame(frame);
   }
   frame();
  }catch(error){
   if(request!==generation.current){release(resource);return}
   stop(error.name==="NotAllowedError"?"Permission declined or cancelled.":error.message||"Audio source unavailable.");
  }
 }
 const active=state==="computer",supported=Boolean(navigator.mediaDevices?.getDisplayMedia);
 return <div className="focus-audio" data-state={state} aria-label="Reactor audio controls">
  <span className="focus-audio-status" role="status"><i data-live={active}/>{state==="pending"?"Awaiting permission":active?"Computer audio active":"Pulse audio off"}{active&&<span className="pulse-signal-label">{receiving?" ┬╖ Signal":" ┬╖ Listening"}</span>}</span>
  <div className="focus-audio-buttons">
   <button type="button" aria-pressed={active} disabled={!supported&&state==="off"} title={!supported?"Computer audio is unavailable in this browser":undefined} onClick={()=>active||state==="pending"?stop():start()}>{active?"Stop":state==="pending"?"Cancel":"Computer audio"}</button>
   {active&&note.includes("suspended")&&<button type="button" onClick={()=>resources.current?.context?.resume().catch(()=>{})}>Resume audio</button>}
  </div>
  {active&&<span className="pulse-signal-meter" ref={meter} aria-hidden="true"><i/></span>}{!supported&&!note&&<small>Computer audio is not available in this browser.</small>}{note&&<small role="status">{note}</small>}{active&&!receiving&&!note&&<small>Play sound in the shared source. Sharing stops when you exit Focus or press Stop.</small>}
 </div>
}
