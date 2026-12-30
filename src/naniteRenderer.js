import {cells,stateAt} from "./naniteGeometry";
const VERTEX="#version 300 es\nprecision highp float;\nlayout(location=0) in vec2 corner;\nlayout(location=1) in vec4 a;\nlayout(location=2) in vec4 b;\nlayout(location=3) in vec4 meta;\nlayout(location=4) in vec2 info;\nuniform float p;\nuniform float fraction;\nuniform float waveRadius;\nuniform float waveIncoming;\nuniform float wavePhase;\nuniform float ambient;\nuniform float audioLevel;\nuniform float sweepCut;\nuniform float audioBands[12];\nuniform vec2 fieldSize;\nuniform vec2 fieldOrigin;\nuniform float fieldUnit;\nout vec2 uv;\nout vec3 tint;\nout float strength;\nout float kind;\nout float energy;\nout float flight;\nvec3 hsl(float h,float s,float l){\n vec3 k=mod(vec3(0.,8.,4.)+h*12.,12.);\n float amp=s*min(l,1.-l);\n return vec3(l)-amp*max(vec3(-1.),min(min(k-3.,9.-k),vec3(1.)));\n}\nvoid main(){\n float q=smoothstep(.06,.94,p);\n float e=sin(3.14159265*p);\n float base=mix(a.x,b.x,q);\n float rotation=meta.w==2.||a.x>140.?ambient:a.x<116.?-ambient:0.;\n float winding=a.x>132.?.91:a.x>116.?-.51:.52;\n bool outer=a.x>132.;\n bool fringe=outer&&meta.x>.15;\n bool inner=a.x>112.&&a.x<=132.&&meta.x>.23;\n float delay=.08*(.5+.5*sin(a.y*3.))+.025*(1.-meta.x);\n float nano=fringe?smoothstep(.075+delay,.29+delay,wavePhase)*(1.-smoothstep(.55+delay,.90+delay,wavePhase)):inner?smoothstep(.16+delay,.34+delay,wavePhase)*(1.-smoothstep(.58+delay,.86+delay,wavePhase)):0.;\n float nanoArc=(outer?1.:-.85)*nano*(.65+.38*meta.x);\n float angle=mix(a.y,b.y,q)+rotation+winding*e+meta.z*.20*e+mix(-1.,1.,waveIncoming)*nanoArc;\n float threshold=.37+.26*smoothstep(94.,156.,a.x)+.024*sin(a.y*3.);\n float gate=smoothstep(0.,.15,abs(p-threshold));\n float red=step(threshold,p);\n int sector=int(mod(floor((a.y+6.2831853)*1.9098593),12.));\n float response=(audioLevel*.52+audioBands[sector]*.48)*smoothstep(112.,152.,base)*(1.-.65*e);\n float lock=smoothstep(.68,.84,wavePhase)*(1.-smoothstep(.87,1.,wavePhase));\n float unseat=smoothstep(0.,.08,wavePhase)*(1.-smoothstep(.10,.23,wavePhase));\n float r=88.+(base-88.)*(1.-.39*e)+response*19.+(a.x>132.?3.1*lock+1.1*unseat:0.)+nano*(outer?(meta.x>.52?26.+16.*meta.x:10.+12.*meta.x):-9.-6.*meta.x);\n vec2 pos=vec2(cos(angle),sin(angle))*r;\n float theta=angle+1.5707963+(a.x>132.?.34:a.x>116.?-.15:.10)*e+(meta.x-.5)*e*.10+(outer?1.:-1.)*nano*.48;\n vec2 x=vec2(cos(theta),sin(theta)),y=vec2(-sin(theta),cos(theta));\n vec2 size=mix(a.zw,b.zw,q)*vec2((1.-.18*e)*(1.-.54*nano),1.-.25*e+.85*response+.80*nano);\n vec2 world=pos+x*corner.x*size.x*.5+y*corner.y*size.y*.5;\n vec2 screen=(fieldOrigin+world/fieldUnit)/fieldSize;\n gl_Position=vec4(screen.x*2.-1.,1.-screen.y*2.,0.,1.);\n uv=corner;\n tint=hsl(mix(184.,357.,red)/360.,1.,mix(.692,.722,red));\n kind=meta.w;strength=info.x*(meta.w==1.&&info.y>fraction?.18:1.)*(.13+.87*gate)*(1.+.15*e)*(.90+.10*cos(3.*angle-ambient*4.))*(1.+response*.72)*(1.+.36*lock)+.60*nano;energy=e;flight=.82*nano;\n}";
const FRAGMENT="#version 300 es\nprecision mediump float;\nin vec2 uv;\nin vec3 tint;\nin float strength;\nin float kind;\nin float energy;\nin float flight;\nout vec4 pixel;\nvoid main(){\n vec2 d=abs(uv)-vec2(.88,.86);\n float dist=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.);\n float body=1.-smoothstep(-.02,.13,dist);\n float halo=(1.-smoothstep(.08,.42,dist))*.20;\n float edge=smoothstep(.63,.94,max(abs(uv.x),abs(uv.y)))*body;\n float top=1.-smoothstep(-.78,-.22,uv.y);\n vec3 col=tint*(.53+.30*top+.13*energy);\n float bevel=smoothstep(.72,.91,abs(uv.x))*body;\n float groove=(1.-smoothstep(.035,.15,abs(uv.x)))*smoothstep(.2,.8,abs(uv.y));\n col*=1.-.17*groove;\n col=mix(col,tint*1.14,bevel*.36);\n if(kind==2.)col=mix(tint*.65,tint*.98,top);\n col=mix(col,vec3(1.),edge*mix(.13,.30,energy)+top*.12);\n float trail=mix(1.,1.-.68*smoothstep(-.40,1.05,uv.y),flight);\n vec3 tip=mix(col,mix(col,vec3(1.),.22),flight*(1.-smoothstep(-1.,-.35,uv.y)));\n col=tip;\n float alpha=clamp((body+halo)*strength*trail,0.,1.);\n if(alpha<.008)discard;\n pixel=vec4(col,alpha);\n}";

function makeShader(gl,type,source){
 const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(error)}
 return shader;
}
export function createWebGLRenderer(canvas){
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:false,failIfMajorPerformanceCaveat:true});
 if(!gl)return null;
 const debug=gl.getExtension("WEBGL_debug_renderer_info");
 if(debug&&/swiftshader|llvmpipe|software|microsoft basic render|lavapipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))return null;
 const vs=makeShader(gl,gl.VERTEX_SHADER,VERTEX),fs=makeShader(gl,gl.FRAGMENT_SHADER,FRAGMENT),program=gl.createProgram();
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.deleteShader(vs);gl.deleteShader(fs);
 const vao=gl.createVertexArray(),quad=gl.createBuffer(),items=gl.createBuffer();gl.bindVertexArray(vao);
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1.35,-1.35,1.35,-1.35,-1.35,1.35,1.35,1.35]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 const packed=new Float32Array(cells.length*14);
 cells.forEach((cell,i)=>packed.set([...cell.a,...cell.b,cell.seed,cell.spread,cell.twist,cell.kind,cell.strength,cell.coord],i*14));
 gl.bindBuffer(gl.ARRAY_BUFFER,items);gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);
 for(const [id,count,offset] of [[1,4,0],[2,4,16],[3,4,32],[4,2,48]]){
  gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,count,gl.FLOAT,false,56,offset);gl.vertexAttribDivisor(id,1);
 }
 gl.bindVertexArray(null);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
 const progress=gl.getUniformLocation(program,"p"),arc=gl.getUniformLocation(program,"fraction"),waveRadius=gl.getUniformLocation(program,"waveRadius"),waveIncoming=gl.getUniformLocation(program,"waveIncoming"),wavePhase=gl.getUniformLocation(program,"wavePhase"),fieldSize=gl.getUniformLocation(program,"fieldSize"),fieldOrigin=gl.getUniformLocation(program,"fieldOrigin"),fieldUnit=gl.getUniformLocation(program,"fieldUnit"),ambient=gl.getUniformLocation(program,"ambient"),audioLevel=gl.getUniformLocation(program,"audioLevel"),sweepCut=gl.getUniformLocation(program,"sweepCut"),audioBands=gl.getUniformLocation(program,"audioBands[0]");
 const silentBands=new Float32Array(12);
 return {name:"webgl2",resize(){gl.viewport(0,0,canvas.width,canvas.height)},draw(p,fraction,radius,incoming,phase,wave,rotation=0,signal=null,cut=p){
  gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1f(progress,p);gl.uniform1f(arc,fraction);gl.uniform1f(waveRadius,radius);gl.uniform1f(waveIncoming,incoming?1:0);gl.uniform1f(wavePhase,phase);gl.uniform1f(ambient,rotation);gl.uniform1f(audioLevel,signal?.level||0);gl.uniform1f(sweepCut,cut);gl.uniform1fv(audioBands,signal?.bands||silentBands);gl.uniform2f(fieldSize,wave.width,wave.height);gl.uniform2f(fieldOrigin,wave.x,wave.y);gl.uniform1f(fieldUnit,wave.unit);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cells.length);
 },dispose(){gl.deleteBuffer(quad);gl.deleteBuffer(items);gl.deleteVertexArray(vao);gl.deleteProgram(program)}};
}
export function createCanvasRenderer(canvas){
 const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return null;
 return {name:"canvas2d",resize(){},draw(p,fraction,radius,incoming,phase,wave,rotation=0,signal=null,cut=p){
   const sx=canvas.width/wave.width,sy=canvas.height/wave.height,scale=1/wave.unit;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
   for(const c of cells){
    const v=stateAt(c,p,fraction,radius,incoming,phase,rotation,signal,cut),a=v.angle,cs=Math.cos(a)*scale,sn=Math.sin(a)*scale;
    ctx.setTransform(cs*sx,sn*sy,-sn*sx,cs*sy,(wave.x+v.x*scale)*sx,(wave.y+v.y*scale)*sy);
    ctx.fillStyle="hsla("+v.hue+",100%,70%,"+v.light+")";ctx.fillRect(-v.w/2,-v.h/2,v.w,v.h);
    if(v.kind===1||v.kind===2){ctx.fillStyle="rgba(240,251,255,"+(.2*v.light)+")";ctx.fillRect(-v.w/2,-v.h/2,v.w,Math.min(.8,v.h/3))}
   }
   ctx.setTransform(1,0,0,1,0,0);
 },dispose(){}};
}
