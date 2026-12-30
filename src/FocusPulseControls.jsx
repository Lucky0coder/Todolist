import {useEffect,useRef,useState} from "react";

const zero=signal=>{signal.current.level=0;signal.current.bands.fill(0)};
export default function FocusPulseControls({signal,enabled=true}){
 const [state,setState]=useState("off"),[note,setNote]=useState("");
 const generation=useRef(0),resources=useRef(null),mounted=useRef(true);
 const release=(resource)=>{
  if(!resource)return;
  cancelAnimationFrame(resource.raf);
  resource.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
  resource.context?.close().catch(()=>{});
 };
 function stop(message=""){
  generation.current++;release(resources.current);resources.current=null;zero(signal);
  if(mounted.current){setState("off");setNote(message)}
 }
 useEffect(()=>{
  mounted.current=true;
  const hidden=()=>{if(document.hidden)stop("Audio paused while away.")};
  document.addEventListener("visibilitychange",hidden);
  return ()=>{mounted.current=false;document.removeEventListener("visibilitychange",hidden);stop()};
 },[]);
 useEffect(()=>{if(!enabled)stop()},[enabled]);
 async function start(kind){
  if(!enabled)return;
  stop();const request=++generation.current;
  setState("pending");setNote(kind==="computer"?"Select a sharing source with audio.":"Allow microphone access.");
  let resource={stream:null,context:null,raf:0};
  resources.current=resource;
  try{
   const media=navigator.mediaDevices;
   if(kind==="computer"&&!media?.getDisplayMedia)throw new Error("Computer audio sharing is not supported here. Try microphone.");
   if(kind==="mic"&&!media?.getUserMedia)throw new Error("Microphone access is unavailable in this browser.");
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)throw new Error("Audio analysis is not supported in this browser.");
   resource.context=new Context();
   const ready=resource.context.resume().catch(()=>{});
   const stream=kind==="computer"?await media.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false},systemAudio:"include"}):await media.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   resource.stream=stream;
   if(!mounted.current||request!==generation.current){release(resource);return}
   stream.getVideoTracks().forEach(track=>track.stop());
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==="ended"){stop("No audio was shared. Choose a source with audio.");return}
   await ready;
   if(!mounted.current||request!==generation.current){release(resource);return}
   const ctx=resource.context,src=ctx.createMediaStreamSource(new MediaStream([track])),filter=ctx.createBiquadFilter(),analyser=ctx.createAnalyser();
   filter.type="highpass";filter.frequency.value=75;src.connect(filter).connect(analyser);
   analyser.fftSize=2048;analyser.smoothingTimeConstant=.68;
   const pcm=new Float32Array(analyser.fftSize),freq=new Uint8Array(analyser.frequencyBinCount);
   track.onended=()=>{if(request===generation.current)stop("Audio disconnected.")};
   setState(kind);setNote("");
   function frame(){
    if(!mounted.current||request!==generation.current)return;
    analyser.getFloatTimeDomainData(pcm);analyser.getByteFrequencyData(freq);
    let sum=0;for(const x of pcm)sum+=x*x;
    const rms=Math.sqrt(sum/pcm.length),level=Math.min(1,Math.sqrt(Math.max(0,rms-.004)*10));
    const data=signal.current;data.level+=(level-data.level)*(level>data.level?.46:.13);
    for(let i=0;i<12;i++){
      const lo=Math.max(1,Math.round(80*Math.pow(44,i/12)*analyser.fftSize/ctx.sampleRate));
      const hi=Math.min(freq.length-1,Math.max(lo+1,Math.round(80*Math.pow(44,(i+1)/12)*analyser.fftSize/ctx.sampleRate)));
      let peak=0;for(let j=lo;j<=hi;j++)peak=Math.max(peak,freq[j]);
      const target=peak/255*data.level;
      data.bands[i]+=(target-data.bands[i])*.34;
    }
    resource.raf=requestAnimationFrame(frame);
   }
   frame();
  }catch(error){
   if(request!==generation.current){release(resource);return}
   stop(error.name==="NotAllowedError"?"Permission declined or cancelled.":error.message||"Audio source unavailable.");
  }
 }
 const active=state==="mic"||state==="computer";
 return <div className="focus-audio" aria-label="Reactor audio controls">
  <span className="focus-audio-status" role="status"><i data-live={active}/>{state==="pending"?"Awaiting permission":active?(state==="mic"?"Microphone active":"Computer audio active"):"Pulse audio off"}</span>
  <div className="focus-audio-buttons">
   <button type="button" aria-pressed={state==="mic"} disabled={state==="pending"} onClick={()=>state==="mic"?stop():start("mic")}>Microphone</button>
   <button type="button" aria-pressed={state==="computer"} disabled={state==="pending"||!navigator.mediaDevices?.getDisplayMedia} title={!navigator.mediaDevices?.getDisplayMedia?"Computer audio is not available on this browser":undefined} onClick={()=>state==="computer"?stop():start("computer")}>Computer audio</button>
   {(active||state==="pending")&&<button type="button" onClick={()=>stop()}>Stop</button>}
  </div>
  {note&&<small role="status">{note}</small>}
 </div>
}
