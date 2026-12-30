import {useEffect,useRef,useState} from "react";

const BRIDGE="http://127.0.0.1:5573";
const zero=signal=>{signal.current.level=0;signal.current.bands.fill(0);signal.current.active=false};
export default function FocusPulseControls({signal,enabled=true}){
 const [state,setState]=useState("off"),[note,setNote]=useState(""),[receiving,setReceiving]=useState(false),[pairOpen,setPairOpen]=useState(false),[pairKey,setPairKey]=useState("");
 const generation=useRef(0),resources=useRef(null),mounted=useRef(true),meter=useRef(null);
 const release=(resource)=>{
  if(!resource)return;
  cancelAnimationFrame(resource.raf);clearTimeout(resource.poll);resource.abort?.abort();if(resource.kind==="windows"&&resource.connected)fetch(BRIDGE+"/stop",{method:"POST",headers:{"X-Orbit-Key":resource.bridgeKey},credentials:"omit",redirect:"error",keepalive:true}).catch(()=>{});
  resource.stream?.getTracks().forEach(track=>{track.onended=null;track.stop()});
  resource.context?.close().catch(()=>{});
 };
 function stop(message=""){
  generation.current++;release(resources.current);resources.current=null;zero(signal);
  if(mounted.current){setState("off");setNote(message);setReceiving(false);setPairOpen(false)}
 }
 useEffect(()=>{
  mounted.current=true;
  const hidden=()=>{const r=resources.current;if(document.hidden&&r?.kind==="mic"&&r.connected)stop("Microphone paused while away.");else if(!document.hidden&&r?.connected&&r.context&&r.context.state!=="running")r.context.resume().catch(()=>{})};
  document.addEventListener("visibilitychange",hidden);
  return ()=>{mounted.current=false;document.removeEventListener("visibilitychange",hidden);stop()};
 },[]);
 useEffect(()=>{if(!enabled)stop()},[enabled]);
 async function start(kind){
  if(!enabled)return;
  stop();const request=++generation.current;
  setState("pending");setNote(kind==="computer"?"Choose an entire screen or tab and enable Share audio.":"Allow microphone access.");
  let resource={stream:null,context:null,raf:0,kind,connected:false};
  resources.current=resource;
  try{
   const media=navigator.mediaDevices;
   if(kind==="computer"&&!media?.getDisplayMedia)throw new Error("Computer audio sharing is not supported here. Try microphone.");
   if(kind==="mic"&&!media?.getUserMedia)throw new Error("Microphone access is unavailable in this browser.");
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)throw new Error("Audio analysis is not supported in this browser.");
   resource.context=new Context();
   resource.context.resume().catch(()=>{});
   const stream=kind==="computer"?await media.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false},systemAudio:"include"}):await media.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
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
   resource.connected=true;signal.current.active=true;setState(kind);setNote("");let lastStatus=0,lastReceiving=false;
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

 async function startWindows(keyValue){
  if(!enabled)return;
  const key=keyValue.trim().toLowerCase();
  if(!/^[a-f0-9]{32}$/.test(key)){setNote("Paste the 32-character pairing key from Orbit Audio Companion.");setPairOpen(true);return}
  stop();setPairOpen(false);const request=++generation.current;
  const resource={kind:"windows",bridgeKey:key,abort:new AbortController(),poll:0,connected:false};
  resources.current=resource;setState("pending");setNote("Connecting to the local Windows companion. Allow local network access if asked.");
  let lastStatus=0,lastReceiving=false;
  const receive=async()=>{
   if(!mounted.current||request!==generation.current)return;
   try{
    const requestSignal=resource.connected&&AbortSignal.any&&AbortSignal.timeout?AbortSignal.any([resource.abort.signal,AbortSignal.timeout(2500)]):resource.abort.signal;const result=await fetch(BRIDGE+"/meter",{headers:{"X-Orbit-Key":key},cache:"no-store",credentials:"omit",redirect:"error",signal:requestSignal});
    if(!result.ok)throw new Error(result.status===403?"Pairing key is incorrect. Copy the current key.":"Local companion unavailable.");
    const payload=await result.json();
    if(!mounted.current||request!==generation.current)return;
    if(!payload.armed)throw new Error("Enable the output meter in the Windows companion first.");
    if(payload.error)throw new Error("Windows output unavailable. Check your default audio device.");
    if(typeof payload.level!=="number"||!Number.isFinite(payload.level))throw new Error("Invalid output meter signal.");
    if(!resource.connected){resource.connected=true;signal.current.active=true;setState("windows");setNote("");setPairKey("");try{sessionStorage.setItem("orbit-windows-key",key)}catch{}}
    const level=Math.sqrt(Math.max(0,Math.min(1,payload.level))*1.65),data=signal.current;
    data.level+=(Math.min(1,level)-data.level)*(level>data.level?.65:.22);
    // Windows returns one output intensity, not a frequency spectrum.
    // Apply the same real measured peak around the ring.
    for(let i=0;i<12;i++)data.bands[i]+=(data.level*.7-data.bands[i])*.5;
    if(meter.current)meter.current.style.setProperty("--audio-level",String(data.level));
    const now=performance.now();if(now-lastStatus>400){lastStatus=now;const audible=data.level>.035;if(audible!==lastReceiving){lastReceiving=audible;setReceiving(audible)}}
    resource.poll=setTimeout(receive,45);
   }catch(error){
    if(request!==generation.current)return;
    try{sessionStorage.removeItem("orbit-windows-key")}catch{}
    stop(error.name==="TimeoutError"?"Windows companion stopped responding. Reconnect.":error.message==="Failed to fetch"?"Companion unavailable or local network access denied. Open Orbit Audio Companion and allow the connection.":error.message||"Windows audio disconnected.");
    setPairOpen(true);
   }
  };
  receive();
 }
 const chooseWindows=()=>{if(state==="windows"){stop();return}let key="";try{key=sessionStorage.getItem("orbit-windows-key")||""}catch{}if(key)startWindows(key);else{stop();setPairOpen(true)}};

 const active=state==="mic"||state==="computer"||state==="windows";
 return <div className="focus-audio" data-state={state} aria-label="Reactor audio controls">
  <span className="focus-audio-status" role="status"><i data-live={active}/>{state==="pending"?"Awaiting permission":active?(state==="mic"?"Microphone active":state==="windows"?"Windows audio active":"Computer audio active"):"Pulse audio off"}{active&&<span className="pulse-signal-label">{receiving?" · Signal":" · Listening"}</span>}</span>
  <div className="focus-audio-buttons"><button type="button" aria-pressed={state==="windows"} disabled={state==="pending"} onClick={chooseWindows} title="Use the local Windows output meter without screen sharing">Windows audio</button>
   <button type="button" aria-pressed={state==="mic"} disabled={state==="pending"} onClick={()=>state==="mic"?stop():start("mic")}>Microphone</button>
   <button type="button" aria-pressed={state==="computer"} disabled={state==="pending"||!navigator.mediaDevices?.getDisplayMedia} title={!navigator.mediaDevices?.getDisplayMedia?"Computer audio is not available on this browser":undefined} onClick={()=>state==="computer"?stop():start("computer")}>Computer audio</button>
   {(active||state==="pending")&&<button type="button" onClick={()=>stop()}>Stop</button>}{active&&note.includes("suspended")&&<button type="button" onClick={()=>resources.current?.context?.resume().catch(()=>{})}>Resume audio</button>}
  </div>
  {pairOpen&&<form className="orbit-meter-pair" onSubmit={e=>{e.preventDefault();startWindows(pairKey)}}><input aria-label="Windows pairing key" placeholder="Paste pairing key" type="password" value={pairKey} autoComplete="off" onChange={e=>setPairKey(e.target.value)}/><button type="submit">Connect</button><button type="button" onClick={()=>setPairOpen(false)}>Cancel</button></form>}{active&&<span className="pulse-signal-meter" ref={meter} aria-hidden="true"><i/></span>}{note&&<small role="status">{note}</small>}{active&&!receiving&&!note&&<small>{state==="computer"?"Play sound in the shared source. Sharing stops when you exit Focus or press Stop.":state==="windows"?"Play sound through your default Windows output.": "Speak or play sound near the microphone."}</small>}
 </div>
}
