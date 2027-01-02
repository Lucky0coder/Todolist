import {useEffect,useRef,useState} from "react";

const zero=signal=>{signal.current.level=0;signal.current.bands.fill(0);signal.current.active=false};
export default function FocusPulseControls({signal,enabled=true}){
 const [state,setState]=useState("off"),[note,setNote]=useState(""),[receiving,setReceiving]=useState(false);
 const generation=useRef(0),resources=useRef(null),mounted=useRef(true),meter=useRef(null);
 const release=(resource)=>{
  if(!resource)return;
  cancelAnimationFrame(resource.raf);
  resource.visibilityCancel?.();
  resource.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
  resource.context?.close().catch(()=>{});
 };
 function stop(message=""){
  generation.current++;release(resources.current);resources.current=null;zero(signal);
  if(mounted.current){setState("off");setNote(message);setReceiving(false)}
 }
 useEffect(()=>{
  mounted.current=true;try{sessionStorage.removeItem("orbit-windows-key")}catch{}
  const hidden=()=>{const r=resources.current;if(document.hidden&&r?.kind==="mic"&&r.connected){stop("Microphone stopped when Focus lost visibility.");return}if(!document.hidden&&r?.connected&&r.context&&r.context.state!=="running")r.context.resume().catch(()=>{})};
  document.addEventListener("visibilitychange",hidden);
  return ()=>{mounted.current=false;document.removeEventListener("visibilitychange",hidden);stop()};
 },[]);
 useEffect(()=>{if(!enabled)stop()},[enabled]);
 async function start(kind){
  if(!enabled)return;
  stop();const request=++generation.current;
  setState("pending");setNote(kind==="mic"?"Allow microphone access to react to sound around you.":"Choose Entire screen and enable Share system audio for all output, or select an audio tab.");
  let resource={kind,stream:null,context:null,raf:0,connected:false};
  resources.current=resource;
  try{
   const media=navigator.mediaDevices;
   if(kind==="mic"?!media?.getUserMedia:!media?.getDisplayMedia)throw new Error(kind==="mic"?"Microphone access is unavailable in this browser.":"Computer audio sharing is unavailable in this browser.");

   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)throw new Error("Audio analysis is not supported in this browser.");
   resource.context=new Context();
   resource.context.resume().catch(()=>{});
   const stream=kind==="mic"?await media.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false}):await media.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false},systemAudio:"include"});
   resource.stream=stream;
   if(!mounted.current||request!==generation.current){release(resource);return}
   // Native permission UI may temporarily hide the window. On grant, wait
   // briefly for visibility with input disabled; no hidden analysis.
   if(kind==="mic"&&document.hidden){
    stream.getAudioTracks().forEach(t=>{t.enabled=false});
    await new Promise(resolve=>{
      let timeout; const finish=()=>{clearTimeout(timeout);document.removeEventListener("visibilitychange",visible);resource.visibilityCancel=null;resolve()};
      const visible=()=>{if(!document.hidden)finish()};
      resource.visibilityCancel=finish;document.addEventListener("visibilitychange",visible);
      timeout=setTimeout(finish,1500);visible();
    });
    if(!mounted.current||request!==generation.current){release(resource);return}
    if(document.hidden){stop("Microphone stopped when Focus lost visibility.");return}
    stream.getAudioTracks().forEach(t=>{t.enabled=true});
   }
   // Keep permitted companion video track alive for Chromium system audio; never read, display, record or transmit video.
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==="ended"){stop(kind==="mic"?"No microphone input was available.":"No audio was shared. Enable Share audio when selecting the source.");return}
   resource.context.resume().catch(()=>{});
   if(!mounted.current||request!==generation.current){release(resource);return}
   const ctx=resource.context,src=ctx.createMediaStreamSource(new MediaStream([track])),filter=ctx.createBiquadFilter(),analyser=ctx.createAnalyser();
   filter.type="highpass";filter.frequency.value=38;src.connect(filter).connect(analyser);
   analyser.fftSize=2048;analyser.smoothingTimeConstant=.55;
   const pcm=new Float32Array(analyser.fftSize),freq=new Uint8Array(analyser.frequencyBinCount);
   stream.getTracks().forEach(t=>{t.onended=()=>{if(request===generation.current)stop("Audio disconnected.")}});
   resource.connected=true;signal.current.active=true;setState(kind);setNote("");let lastStatus=0,lastReceiving=false;
   function frame(now=performance.now()){
    if(!mounted.current||request!==generation.current)return;
    analyser.getFloatTimeDomainData(pcm);analyser.getByteFrequencyData(freq);
    let sum=0;for(const x of pcm)sum+=x*x;
    const rms=Math.sqrt(sum/pcm.length),level=Math.min(1,Math.sqrt(Math.max(0,rms-(kind==="mic"?.00015:.0007))*(kind==="mic"?42:18)));
    const data=signal.current;data.level+=(level-data.level)*(level>data.level?.60:.17);
    for(let i=0;i<12;i++){
      const lo=Math.max(1,Math.round(40*Math.pow(100,i/12)*analyser.fftSize/ctx.sampleRate));
      const hi=Math.min(freq.length-1,Math.max(lo+1,Math.round(40*Math.pow(100,(i+1)/12)*analyser.fftSize/ctx.sampleRate)));
      let peak=0;for(let j=lo;j<=hi;j++)peak=Math.max(peak,freq[j]);
      const target=peak/255*data.level;
      data.bands[i]+=(target-data.bands[i])*.46;
    }
    if(meter.current)meter.current.style.setProperty("--audio-level",String(data.level));if(now-lastStatus>450){lastStatus=now;const audible=data.level>.035;if(audible!==lastReceiving){lastReceiving=audible;setReceiving(audible)}setNote(ctx.state!=="running"?"Audio suspended. Tap Resume audio.":track.muted?(kind==="mic"?"Microphone muted. Check input.":"Source muted. Check shared audio."):"")}resource.raf=requestAnimationFrame(frame);
   }
   frame();
  }catch(error){
   if(request!==generation.current){release(resource);return}
   stop(kind==="mic"&&error.name==="NotAllowedError"?"Microphone permission declined or blocked. Allow microphone access in this site's browser settings and retry."
     :kind==="mic"&&error.name==="NotFoundError"?"No microphone detected. Check Windows sound input."
     :kind==="mic"&&error.name==="NotReadableError"?"Microphone unavailable. Check Windows sound input or close apps using the microphone."
     :error.name==="NotAllowedError"?"Permission declined or cancelled.":error.message||"Audio source unavailable.");
  }
 }
 const active=state==="computer"||state==="mic",computerSupported=Boolean(navigator.mediaDevices?.getDisplayMedia),micSupported=Boolean(navigator.mediaDevices?.getUserMedia);
 const pending=state==="pending";
 return <div className="focus-audio" data-state={state} aria-label="Reactor audio controls">
  <span className="focus-audio-status" role="status"><i data-live={active}/>{pending?"Awaiting permission":state==="mic"?"Microphone active":state==="computer"?"Computer audio active":"Pulse audio off"}{active&&<span className="pulse-signal-label">{receiving?" · Signal":" · Listening"}</span>}</span>
  <div className="focus-audio-buttons">
   <button type="button" aria-pressed={state==="computer"} disabled={!computerSupported||pending} title={!computerSupported?"Computer audio is unavailable in this browser":undefined} onClick={()=>state==="computer"?stop():start("computer")}>Computer audio</button>
   <button type="button" aria-pressed={state==="mic"} disabled={!micSupported||pending} title={!micSupported?"Microphone is unavailable in this browser":undefined} onClick={()=>state==="mic"?stop():start("mic")}>Microphone</button>
   {(active||pending)&&<button type="button" onClick={()=>stop()}>{pending?"Cancel":"Stop"}</button>}
   {active&&note.includes("suspended")&&<button type="button" onClick={()=>resources.current?.context?.resume().catch(()=>{})}>Resume audio</button>}
  </div>
  {active&&<span className="pulse-signal-meter" ref={meter} aria-hidden="true"><i/></span>}
  {!computerSupported&&!micSupported&&!note&&<small>Audio input is not available in this browser.</small>}{note&&<small role="status">{note}</small>}
  {active&&!receiving&&!note&&<small>{state==="mic"?"Speak or play nearby sound. Microphone stops if you leave or hide Focus.":"Play sound in the shared source. Sharing stops when you exit Focus or press Stop."}</small>}
 </div>
}
