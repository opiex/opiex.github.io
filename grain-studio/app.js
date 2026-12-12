// Grain Studio app: renders the selected style to a full-screen canvas and wires up the panel.
(function(){
const S=window.STYLES,S_=window.STYLES, PRESETS=window.PRESETS, GRAINS=window.GRAINS;
const DEF={style:'orbs',cols:PRESETS.orchid.slice(),SC:1.11,BL:138,SPD:.5,G:.07,GT:0,FX:0,EA:.5,SCR:0,TX:0,TA:.4,GW:0,PC:0,LP:0,LT:0,LO:.25,LS:90};
const FORCE={TX:0};
const FIX={DI:1,SO:.5,GL:1,CX:0,CY:0,GS:1,GA:true,Q:1};
let st;
try{const saved=JSON.parse(localStorage.getItem('grain-studio3')||'{}');st=Object.assign({},DEF,saved);if(!S[st.style]&&!window.FOOTAGE[st.style])st.style='waves';st.LP=0;}catch(e){st=Object.assign({},DEF);}
Object.assign(st,FIX,FORCE);if(st.FX===5){st.GW=st.GW||.5;}if(st.FX===1||st.FX>3)st.FX=0;if(typeof st.SCR!=='number')st.SCR=0;
const persist=()=>{try{localStorage.setItem('grain-studio3',JSON.stringify({style:st.style,VID:st.VID,cols:st.cols,SC:st.SC,BL:st.BL,SPD:st.SPD,G:st.G,GT:st.GT,FX:st.FX,EA:st.EA,SCR:st.SCR,TX:st.TX,TA:st.TA,GW:st.GW,PC:st.PC,LP:st.LP,LT:st.LT,LO:st.LO,LS:st.LS}));}catch(e){}};

const cv=document.getElementById('c');
const gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});
function shd(t,s,name){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);
  if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(name,gl.getShaderInfoLog(o));return o;}
const vs=shd(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}','vs');
const U=['R','T','SC','DI','SO','GL','C','c0','c1','c2','c3','G','GS','GT','GA','MS'];
const P={};
const FOOT=window.FOOTAGE;const VID={};
// Opened straight from disk (file://), browsers won't let WebGL read a video file, so the clip is loaded from a
// small script that carries it as base64 and played from a same-origin blob URL instead.
function clipSrc(k,v){
  if(location.protocol!=='file:'){v.src=FOOT[k].src;return;}
  const use=()=>{const b=atob(window.FOOTAGE_DATA[k]),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);
    v.src=URL.createObjectURL(new Blob([a],{type:'video/mp4'}));v.load();};
  if(window.FOOTAGE_DATA&&window.FOOTAGE_DATA[k])return use();
  const sc=document.createElement('script');sc.src=FOOT[k].src.replace(/\.mp4$/,'.js');sc.onload=use;document.head.appendChild(sc);}
function video(k){if(VID[k])return VID[k];const v=document.createElement('video');clipSrc(k,v);v.muted=true;v.loop=true;v.playsInline=true;v.preload='auto';
  v.addEventListener('loadeddata',()=>{v.playbackRate=st.SPD;if(st.style===k&&!paused)v.play().catch(()=>{});});v.load();
  const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR));
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE));
  return VID[k]={v,tx};}
function prog(k){
  if(P[k])return P[k];
  if(FOOT[k]){const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,window.HEAD+window.VIDEO_SRC,k));gl.linkProgram(pr);
    const u={};U.concat(['vt','VR']).forEach(n=>u[n]=gl.getUniformLocation(pr,n));return P[k]={pr,u,a:gl.getAttribLocation(pr,'p')};}
  const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,window.HEAD+S[k].src,k));gl.linkProgram(pr);
  const u={};U.forEach(n=>u[n]=gl.getUniformLocation(pr,n));return P[k]={pr,u,a:gl.getAttribLocation(pr,'p')};
}
const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const LOOP0=30; const loopLen=()=>{const V=FOOT[st.style]&&VID[st.style];if(V&&V.v.duration)return V.v.duration/st.SPD;return LOOP0*(st.style==='waves'?3:1)/st.SPD;};
function size(w,h){cv.width=w;cv.height=h;}
const MO={x:0,y:0,tx:0,ty:0,s:0,at:-1e9};
addEventListener('pointermove',e=>{MO.tx=(e.clientX-innerWidth/2)/innerHeight;MO.ty=(innerHeight/2-e.clientY)/innerHeight;MO.at=performance.now();});
const CRISP=k=>k==='terrain'||k==='dots';
function fit(){const d=CRISP(st.style)?Math.min(devicePixelRatio||1,1.5):Math.min(devicePixelRatio||1,2)*.75;size(Math.round(innerWidth*d),Math.round(innerHeight*d));placeContent();}
/* offscreen targets for the focus blur */
function target(w,h,old){
  if(old&&old.w===w&&old.h===h)return old;
  if(old){gl.deleteTexture(old.tx);gl.deleteFramebuffer(old.fb);}
  const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR));
  [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE));
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);
  return {tx,fb,w,h};
}
let TS=null,TA=null,TB=null,exporting=false;
function glassRect(){
  const h=Math.min(innerHeight*.8,740),w=h*.5;return {x:innerWidth/2,y:innerHeight/2,w:w/2,h:h/2,r:Math.min(26,w*.07),W:w,H:h};}
function placeContent(){const g=glassRect(),el=document.getElementById('card');if(!el)return;
  el.style.left=(g.x-g.W/2)+'px';el.style.top=(g.y-g.H/2)+'px';el.style.width=g.W+'px';el.style.height=g.H+'px';el.style.borderRadius=g.r+'px';
  el.style.display=st.SCR?'':'none';el.className=st.SCR===2?'dark':'light';el.style.setProperty('--u',(g.H/760)+'');}
function simple(fs,name,unis){const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,fs,name));gl.linkProgram(pr);
  const u={};unis.forEach(n=>u[n]=gl.getUniformLocation(pr,n));return {pr,u,a:gl.getAttribLocation(pr,'p')};}
const BLUR=simple(`precision highp float;uniform sampler2D tx;uniform vec2 dir,RS;
void main(){vec2 uv=gl_FragCoord.xy/RS;vec4 c=texture2D(tx,uv)*.2270270270;
c+=(texture2D(tx,uv+dir*1.3846153846)+texture2D(tx,uv-dir*1.3846153846))*.3162162162;
c+=(texture2D(tx,uv+dir*3.2307692308)+texture2D(tx,uv-dir*3.2307692308))*.0702702703;gl_FragColor=c;}`,'blur',['tx','dir','RS']);
/* Terrain: ridgelines as geometry with a depth buffer, drawn nearest first so hidden rows cost almost nothing */
const TN=90,TM=200;
let TERR=null;
function terrainProg(){if(TERR)return TERR;
  const pr=gl.createProgram();gl.attachShader(pr,shd(gl.VERTEX_SHADER,window.TERRAIN_VS,'terrain-vs'));gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,window.TERRAIN_FS,'terrain-fs'));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))console.error(gl.getProgramInfoLog(pr));
  const u={};['R','C','T','SC','K0','CZ','PXR','M','c0','c1','c2','c3'].forEach(n=>u[n]=gl.getUniformLocation(pr,n));
  const v=[];const push=(k,j,s,kind)=>v.push(k,j,s,kind);
  for(let k=0;k<TN;k++){
    for(let j=0;j<TM-1;j++){push(k,j,0,0);push(k,j+1,0,0);push(k,j,1,0);push(k,j,1,0);push(k,j+1,0,0);push(k,j+1,1,0);}   // hiding strip
    for(let j=0;j<TM-1;j++){push(k,j,-1,1);push(k,j+1,-1,1);push(k,j,1,1);push(k,j,1,1);push(k,j+1,-1,1);push(k,j+1,1,1);} // line ribbon
  }
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
  return TERR={pr,u,b,n:v.length/4,a:gl.getAttribLocation(pr,'a')};}
function depthFor(T_){if(T_.db&&T_.dw===T_.w&&T_.dh===T_.h)return;if(T_.db)gl.deleteRenderbuffer(T_.db);
  T_.db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,T_.db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,T_.w,T_.h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,T_.fb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,T_.db);T_.dw=T_.w;T_.dh=T_.h;}
const DU=170,DR=110;let DOTS=null;
function drawDots(ph,sw,sh){
  if(!DOTS){const pr=gl.createProgram();gl.attachShader(pr,shd(gl.VERTEX_SHADER,window.DOTS_VS,'dots-vs'));gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,window.DOTS_FS,'dots-fs'));gl.linkProgram(pr);
    const u={};['R','C','MS','T','SC','PXR','NU','NR','c0','c1','c2','c3'].forEach(n=>u[n]=gl.getUniformLocation(pr,n));
    const v=[];for(let r=0;r<DR;r++)for(let c=0;c<DU;c++)v.push(c,r);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
    DOTS={pr,u,b,n:v.length/2,a:gl.getAttribLocation(pr,'a')};}
  const t=DOTS,u=t.u;gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
  gl.useProgram(t.pr);gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.enableVertexAttribArray(t.a);gl.vertexAttribPointer(t.a,2,gl.FLOAT,false,0,0);
  gl.uniform2f(u.R,sw,sh);gl.uniform2f(u.C,st.CX,st.CY);gl.uniform1f(u.T,ph);gl.uniform1f(u.SC,st.SC);gl.uniform1f(u.PXR,sw/innerWidth);gl.uniform1f(u.NU,DU);gl.uniform1f(u.NR,DR);
  gl.uniform3f(u.MS,MO.x,MO.y,MO.s);st.cols.forEach((c,i)=>gl.uniform3fv(u['c'+i],hex(c)));
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,0,t.n);gl.disable(gl.BLEND);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);}
function drawTerrain(ph,sw,sh){
  const t=terrainProg(),u=t.u,PER=6,DZ=9/TN,cz=ph*PER;
  depthFor(TS);gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
  gl.useProgram(t.pr);gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.enableVertexAttribArray(t.a);gl.vertexAttribPointer(t.a,4,gl.FLOAT,false,0,0);
  gl.uniform2f(u.R,sw,sh);gl.uniform2f(u.C,st.CX,st.CY);gl.uniform1f(u.T,ph);gl.uniform1f(u.SC,st.SC);
  gl.uniform1f(u.K0,Math.floor(cz/DZ)+1);gl.uniform1f(u.CZ,cz);gl.uniform1f(u.PXR,sw/innerWidth);gl.uniform1f(u.M,TM);
  st.cols.forEach((c,i)=>gl.uniform3fv(u['c'+i],hex(c)));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLES,0,t.n);
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);}
window.COMP_SRC=`
uniform sampler2D tx; uniform float FX,EA,TX,TA,GW; uniform vec3 P0,P1,P2,P3;   // palette sorted dark to light
uniform vec4 GR; uniform float GRR,GON,PXR;      // glass rect: center xy, half size zw (canvas px), radius
vec2 h2(vec2 p){return vec2(hash(p),hash(p+19.7));}
vec2 effectUV(vec2 uv,out float shade){
  shade=1.;
  if(FX<.5)return uv;
  float t=T*TAU;
  if(FX>3.5&&FX<4.5){                           // water: ripples like looking through moving water
    vec2 q=uv*vec2(R.x/R.y,1.)*5.;
    vec2 o=vec2(sin(q.y*1.3+t+2.*sin(q.x*.8-t)),cos(q.x*1.1-t+2.*sin(q.y*.9+t)));
    o+=(vec2(fbm(q*.8+vec2(cos(t),sin(t))),fbm(q*.8+7.+vec2(sin(t),cos(t))))-.5)*2.;
    return uv+o*.012*(.3+EA*1.4);
  }
  if(FX<1.5){
    vec2 q=uv*vec2(R.x/R.y,1.)*2.;
    vec2 w=vec2(fbm(q+vec2(cos(t),sin(t))*.55),fbm(q+vec2(5.2,1.3)+vec2(sin(t),-cos(t))*.55));
    vec2 w2=vec2(fbm(q+w*2.2+1.7+vec2(cos(t),sin(t))*.3),fbm(q+w*2.2+9.2));
    return uv+(w2-.5)*EA*.3;
  }
  return uv;
}
vec3 look(vec2 uv){float s;vec2 u=effectUV(uv,s);return texture2D(tx,u).rgb*s;}
vec3 textured(vec2 px){
  vec2 uv=px/R; float t=T*TAU;
  if(TX<.5)return look(uv);
  if(TX<1.5){                                   // scatter: fine particles swirling in place
    float cs=max(1.,1.5*PXR); vec2 cell=floor(px/cs);
    vec2 h=h2(cell);
    float a=h.x*TAU+t*(1.+floor(h.y*3.));
    float rad=(3.+40.*TA)*PXR*sqrt(hash(cell+3.3));
    return look((px+vec2(cos(a),sin(a))*rad)/R);
  }
  if(TX<2.5){                                   // sand: stipple of grains that form the shapes
    float cs=(1.+2.2*TA)*PXR; vec2 cell=floor(px/cs);
    vec2 h=h2(cell);
    float a=h.x*TAU+t*(1.+floor(h.y*2.));
    vec3 c=look((px+vec2(cos(a),sin(a))*(2.+10.*TA)*PXR)/R);
    float l=lumc(c), lb=lumc(c0);
    float tone=abs(l-lb)*1.6+.15;              // more grains where the image departs from the base
    float on=step(hash(cell+floor(h.y*4.+T*8.)*.37),clamp(tone,0.,1.));
    vec3 base=mix(c0,c,.35);
    return mix(base,c*1.08,on);
  }
  // particles: round dots, each drifting on its own path
  float S=(6.+20.*TA)*PXR; vec2 cell=floor(px/S);
  vec3 col=mix(c0,look(uv),.18);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 cc=cell+vec2(float(i),float(j)); vec2 h=h2(cc);
    float a=h.x*TAU+t*(1.+floor(h.y*2.));
    vec2 ctr=(cc+.5+vec2(cos(a),sin(a))*.35)*S;
    vec3 pc=look(ctr/R);
    float r=S*(.22+.3*clamp(abs(lumc(pc)-lumc(c0))*1.8,0.,1.));
    float m=smoothstep(r+PXR,r-PXR,length(px-ctr));
    col=mix(col,pc*1.05,m);
  }
  return col;
}
float sdBox(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 glass(vec3 col,vec2 px){
  if(GON<.5)return col;
  vec2 p=px-GR.xy; float d=sdBox(p,GR.zw,GRR);
  if(d>0.)return col;
  vec2 e=vec2(1.,0.);
  vec2 n=normalize(vec2(sdBox(p+e.xy,GR.zw,GRR)-sdBox(p-e.xy,GR.zw,GRR),sdBox(p+e.yx,GR.zw,GRR)-sdBox(p-e.yx,GR.zw,GRR))+1e-5);
  float edge=smoothstep(-34.*PXR,0.,d);          // 0 inside, 1 at the rim
  vec2 off=-n*pow(edge,2.2)*46.*PXR;             // lens bend near the edge
  // frosted: disc blur of the refracted background
  vec3 acc=vec3(0.); float br=16.*PXR;
  for(int k=0;k<12;k++){
    float an=float(k)*2.39996+hash(px)*6.28; float rr=br*sqrt((float(k)+.5)/12.);
    vec2 o=vec2(cos(an),sin(an))*rr;
    vec2 q=(px+off+o)/R;
    acc+=vec3(texture2D(tx,q+n*edge*.004).r,texture2D(tx,q).g,texture2D(tx,q-n*edge*.004).b);
  }
  vec3 g=acc/12.;
  float lightBg=smoothstep(.5,.85,lumc(c0));
  g=mix(mix(g,vec3(1.),.12)+.03, g*.68, lightBg); // white tint on dark backdrops, a deeper glass on light ones so white text reads
  float rim=smoothstep(2.2*PXR,0.,abs(d+1.4*PXR));
  float lit=.35+.65*clamp(dot(n,normalize(vec2(-.6,.8))),0.,1.);
  g+=rim*lit*.55;
  g+=smoothstep(-22.*PXR,0.,d)*.06;              // inner glow along the edge
  g+=smoothstep(-2.*PXR,-14.*PXR,d)*(1.-smoothstep(-14.*PXR,-30.*PXR,d))*.0;
  return g;
}
vec3 nearestPal(vec3 c){
  float l=lumc(c);
  vec3 a=P0; float d=abs(lumc(P0)-l);
  float d1=abs(lumc(P1)-l); if(d1<d){d=d1;a=P1;}
  float d2=abs(lumc(P2)-l); if(d2<d){d=d2;a=P2;}
  float d3=abs(lumc(P3)-l); if(d3<d){d=d3;a=P3;}
  return a;
}
uniform float PC;
vec3 pixColor(vec3 c,vec2 cell){
  if(PC<.5)return nearestPal(c);                                   // match
  if(PC<1.5){                                                      // flip: the palette turned upside down, light areas take dark palette colours and vice versa
    float l0=lumc(P0),l1=lumc(P1),l2=lumc(P2),l3=lumc(P3);
    float lo=min(min(l0,l1),min(l2,l3)),hi=max(max(l0,l1),max(l2,l3));
    float tl=lo+hi-lumc(c);
    vec3 a=P0; float d=abs(l0-tl);
    if(abs(l1-tl)<d){d=abs(l1-tl);a=P1;}
    if(abs(l2-tl)<d){d=abs(l2-tl);a=P2;}
    if(abs(l3-tl)<d){d=abs(l3-tl);a=P3;}
    return a;
  }
  if(PC<2.5){                                                      // contrast: the palette colour furthest from what's underneath
    vec3 a=P0; float d=distance(c,P0);
    float d1=distance(c,P1); if(d1>d){d=d1;a=P1;}
    float d2=distance(c,P2); if(d2>d){d=d2;a=P2;}
    float d3=distance(c,P3); if(d3>d){d=d3;a=P3;}
    return a;
  }
  float h=hash(cell+4.4);                                          // mix: a palette colour per block
  return h<.34?P1:(h<.67?P2:P3);
}
vec3 post(vec2 px){
  vec2 uv=px/R; float t=T*TAU;
  if(FX>1.5&&FX<2.5){                            // pixel: a colony that spreads and recedes like mould
    float S=(5.+22.*EA)*PXR;
    float grow=.5+.5*sin(t);
    float th=mix(.98,.7,grow);
    vec2 q0=vec2(R.x/R.y,1.)*2.4;
    // core gets big blocks, the edge small ones
    float bs=S*4.; vec2 cell=floor(px/bs); vec2 cc=(cell+.5)*bs;
    float f=fbm(cc/R*q0+3.7)+.35*fbm(cc/R*q0*3.1+9.);
    if(f-th<.16){bs=S*2.;cell=floor(px/bs);cc=(cell+.5)*bs;f=fbm(cc/R*q0+3.7)+.35*fbm(cc/R*q0*3.1+9.);}
    if(f-th<.06){bs=S;cell=floor(px/bs);cc=(cell+.5)*bs;f=fbm(cc/R*q0+3.7)+.35*fbm(cc/R*q0*3.1+9.);}
    float d=f-th;
    float spore=step(d,0.)*step(-.07,d)*step(.82,hash(cell+floor(T*12.)*.71));   // stray spores just outside the edge
    if(d>0.||spore>.5){
      vec3 c=look(cc/R);
      return pixColor(c,cell);
    }
    return look(uv);
  }
  if(FX>2.5&&FX<3.5){                            // map: gradient-map the image into the palette, dithered edges
    vec3 c=look(uv);
    float fr=floor(T*240.);
    float l=lumc(c)+(hash(floor(px/max(1.,PXR*1.2))+fr)-.5)*(.06+.3*EA);
    l=clamp((l-lumc(P0))/max(lumc(P3)-lumc(P0),.05),0.,1.);
    vec3 m=l<.25?P0:(l<.5?P1:(l<.75?P2:P3));
    return mix(c,m,clamp(.35+EA,0.,1.));
  }
  if(FX>3.5&&FX<4.5){                            // water: plus caustic light streaks
    vec3 c=look(uv);
    vec2 q=uv*vec2(R.x/R.y,1.)*3.;
    vec2 w=vec2(fbm(q+vec2(cos(t),sin(t))*.7),fbm(q+4.1+vec2(sin(t),-cos(t))*.7));
    float n=fbm(q*1.4+w*1.8);
    float caus=pow(1.-abs(sin(n*16.)),18.)*smoothstep(.25,.75,fbm(q*.7+w));
    return c+caus*(.08+.28*EA)*mix(c,vec3(1.),.7);
  }
  if(FX>4.5){                                    // glow: bright areas bloom with a warm halo
    vec3 c=look(uv), acc=vec3(0.);
    float r=(18.+70.*EA)*PXR;
    for(int k=0;k<14;k++){float an=float(k)*2.39996;float rr=r*sqrt((float(k)+.5)/14.);
      vec3 sm=look((px+vec2(cos(an),sin(an))*rr)/R);acc+=max(sm-.5,0.);}
    acc/=14.;
    vec3 warm=mix(vec3(1.,.72,.45),c3,.35);
    return c+acc*warm*(1.2+2.2*EA)+acc*acc*.6;
  }
  return look(uv);
}
vec3 bloom(vec3 c,vec2 px){
  if(GW<=0.)return c;
  vec3 acc=vec3(0.); float r=(20.+70.*GW)*PXR;
  for(int k=0;k<14;k++){float an=float(k)*2.39996;float rr=r*sqrt((float(k)+.5)/14.);
    vec3 sm=look((px+vec2(cos(an),sin(an))*rr)/R);acc+=max(sm-.5,0.);}
  acc/=14.;
  vec3 warm=mix(vec3(1.,.72,.45),c3,.35);
  return c+acc*warm*(.6+3.*GW)+acc*acc*.6*GW;
}
uniform float LP,LT,LO,LS;
vec2 rot2(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
float lineD(vec2 px){                                   // distance in px to the nearest pattern line
  float t=T*TAU; float S=LS*PXR; vec2 c=R*.5; vec2 p=px-c;
  if(LP<1.5){                                           // grid with diagonals, barely rotating
    vec2 q=rot2(p,.035*sin(t))/S; vec2 f=abs(fract(q+.5)-.5)*S;
    float d=min(f.x,f.y);
    float d1=abs(fract((q.x+q.y)*.5+.5)-.5)*S*1.4142, d2=abs(fract((q.x-q.y)*.5+.5)-.5)*S*1.4142;
    return min(d,min(d1,d2));
  }
  if(LP<2.5){                                           // rings drifting outward, one ring per loop
    float r=length(p)/S; return abs(fract(r-T+.5)-.5)*S;
  }
  if(LP<3.5){                                           // triangle lattice, slowly turning
    vec2 q=rot2(p,T*TAU/12.);
    float d=1e9;
    for(int i=0;i<3;i++){float a=float(i)*1.0472;float x=dot(q,vec2(cos(a),sin(a)))/S;d=min(d,abs(fract(x+.5)-.5)*S);}
    return d;
  }
  // bloom: overlapping circles on a hex lattice (petal shapes), slowly breathing
  vec2 q=rot2(p,-T*TAU/12.)/S;
  float rr=1.+.04*sin(t);
  vec2 b1=vec2(1.,0.),b2=vec2(.5,.8660254);
  mat2 inv=mat2(1.,0.,-.5773503,1.1547005);
  vec2 g=inv*q; vec2 gi=floor(g);
  float d=1e9;
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){vec2 cc=(gi.x+float(i))*b1+(gi.y+float(j))*b2;d=min(d,abs(length(q-cc)-rr));}
  return d*S;
}
vec3 lines(vec3 col,vec2 px){
  if(LP<.5||LO<=0.)return col;
  float d=lineD(px);
  float a=clamp(1.-d/(.8*PXR),0.,1.)*LO;
  return mix(col,LT<.5?vec3(0.):vec3(1.),a);
}
void main(){
  vec2 px=gl_FragCoord.xy;
  vec3 col=(FX>1.5&&FX<3.5)?post(px):textured(px);
  col=bloom(col,px);
  col=grain(col);
  col=lines(col,px);
  col=glass(col,px);
  gl_FragColor=vec4(col,1.);
}`;
const COMP=simple(window.HEAD+window.COMP_SRC,'comp',['R','T','G','GS','GT','GA','tx','FX','EA','TX','TA','c0','c3','P0','P1','P2','P3','GW','PC','LP','LT','LO','LS','GR','GRR','GON','PXR']);
function quad(o){gl.useProgram(o.pr);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(o.a);gl.vertexAttribPointer(o.a,2,gl.FLOAT,false,0,0);}
function draw(ph){
  const W=cv.width,H=cv.height,px=W/innerWidth;
  const ds=st.BL>0?1+st.BL/22:1;
  const sw=Math.max(8,Math.round(W/ds)),sh=Math.max(8,Math.round(H/ds));
  TS=target(sw,sh,TS);
  // 1. scene, no grain
  const sp=prog(st.style),u=sp.u;quad(sp);
  gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
  gl.uniform2f(u.R,sw,sh);gl.uniform1f(u.T,ph);
  gl.uniform1f(u.SC,st.SC);gl.uniform1f(u.DI,st.DI);gl.uniform1f(u.SO,st.SO);gl.uniform1f(u.GL,st.GL);gl.uniform2f(u.C,st.CX,st.CY);
  const isV=!!FOOT[st.style];
  (isV?st.cols.slice().sort((x,y)=>{const L=h=>{const v=hex(h);return v[0]*.299+v[1]*.587+v[2]*.114;};return L(x)-L(y);}):st.cols).forEach((c,i)=>gl.uniform3fv(u['c'+i],hex(c)));
  gl.uniform1f(u.G,0);
  if(isV){const V=video(st.style);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,V.tx);
    if(V.v.readyState>=2){try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V.v);}catch(e){if(!window.__vwarn){window.__vwarn=1;note('Footage needs the local server: run start.command');}}}
    gl.uniform1i(u.vt,1);gl.uniform2f(u.VR,V.v.videoWidth||16,V.v.videoHeight||9);gl.activeTexture(gl.TEXTURE0);}
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(st.style==='terrain')drawTerrain(ph,sw,sh);
  if(st.style==='dots'){MO.s+=((performance.now()-MO.at<1600?1:0)-MO.s)*.05;MO.x+=(MO.tx-MO.x)*.15;MO.y+=(MO.ty-MO.y)*.15;drawDots(ph,sw,sh);}
  let src=TS;
  // 2. focus blur, ping-pong
  if(st.BL>0){
    TA=target(sw,sh,TA);TB=target(sw,sh,TB);
    const r=st.BL*px/ds;quad(BLUR);gl.uniform2f(BLUR.u.RS,sw,sh);
    const steps=[r*.55,r*.3,r*.15];
    steps.forEach(st_=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,TA.fb);gl.viewport(0,0,sw,sh);gl.bindTexture(gl.TEXTURE_2D,src.tx);
      gl.uniform1i(BLUR.u.tx,0);gl.uniform2f(BLUR.u.dir,st_/3/sw*1.,0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,TB.fb);gl.bindTexture(gl.TEXTURE_2D,TA.tx);
      gl.uniform2f(BLUR.u.dir,0,st_/3/sh);gl.drawArrays(gl.TRIANGLES,0,3);
      src=TB;
      const t=TA;TA=TS===src?TA:TA; // keep refs stable
    });
  }
  // 3. composite: pattern + grain at full resolution
  quad(COMP);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tx);gl.uniform1i(COMP.u.tx,0);
  const c=COMP.u;gl.uniform2f(c.R,W,H);gl.uniform1f(c.T,ph);
  gl.uniform1f(c.FX,st.FX);gl.uniform1f(c.EA,st.EA);gl.uniform1f(c.TX,st.TX);gl.uniform1f(c.TA,st.TA);gl.uniform1f(c.GW,st.GW);gl.uniform1f(c.PC,st.PC||0);gl.uniform1f(c.LP,st.LP||0);gl.uniform1f(c.LT,st.LT||0);gl.uniform1f(c.LO,st.LO);gl.uniform1f(c.LS,st.LS);gl.uniform3fv(c.c0,hex(st.cols[0]));gl.uniform3fv(c.c3,hex(st.cols[3]));
  const lum=h=>{const v=hex(h);return v[0]*.299+v[1]*.587+v[2]*.114;};st.cols.slice().sort((a,b)=>lum(a)-lum(b)).forEach((h,i)=>gl.uniform3fv(c['P'+i],hex(h)));gl.uniform1f(c.PXR,px);
  const g=glassRect();gl.uniform1f(c.GON,0);gl.uniform4f(c.GR,g.x*px,H-g.y*px,g.w*px,g.h*px);gl.uniform1f(c.GRR,g.r*px);
  gl.uniform1f(c.G,st.G);gl.uniform1f(c.GS,st.GS*px);gl.uniform1f(c.GT,0);gl.uniform1f(c.GA,st.GA?1:0);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
let t0=performance.now(),paused=false,phase=0;
function loop(now){if(!paused)phase=(((now-t0)/1000)/loopLen())%1;draw(phase);requestAnimationFrame(loop);}

/* ---------- panel ---------- */
const $=id=>document.getElementById(id);
const styles=$('styles');
// Analytics: sends an event when Google Analytics is on the page (index.html), and does nothing otherwise
const track=(name,params)=>{try{if(window.gtag)window.gtag('event',name,params||{});}catch(e){}};
const setStyle=k=>{const was=st.style;Object.keys(VID).forEach(n=>{if(n!==k)VID[n].v.pause();});if(FOOT[k]){const V=video(k);V.v.playbackRate=st.SPD;V.v.play().catch(()=>{});}if(CRISP(k)&&!CRISP(was)){st.BL=0;st.G=0;}st.style=k;if(CRISP(k)!==CRISP(was))fit();if(FOOT[k])st.VID=k;t0=performance.now()-phase*loopLen()*1000;sync();};
for(const k of Object.keys(S).concat(['video'])){const b=document.createElement('button');b.textContent=k==='video'?'Video':S[k].name;b.dataset.k=k;
  b.onclick=()=>{setStyle(k==='video'?(FOOT[st.VID]?st.VID:Object.keys(FOOT)[0]):k);track('select_style',{style:k});};styles.appendChild(b);}
const vids=$('vids');for(const k of Object.keys(FOOT)){const b=document.createElement('button');b.textContent=FOOT[k].name;b.dataset.k=k;b.onclick=()=>{setStyle(k);track('select_video',{clip:k});};vids.appendChild(b);}
const fxs=$('fxs');[['None',0],['Pixel',2],['Map',3]].forEach(([n,i])=>{const b=document.createElement('button');b.textContent=n;b.dataset.i=i;b.onclick=()=>{st.FX=i;sync();};fxs.appendChild(b);});
const scrs=$('scrs');['Off','Light','Dark'].forEach((n,i)=>{const b=document.createElement('button');b.textContent=n;b.dataset.i=i;b.onclick=()=>{st.SCR=i;sync();};scrs.appendChild(b);});
const pcs=$('pcs');[['Match',0],['Flip',1],['Contrast',2],['Mix',3]].forEach(([n,i])=>{const b=document.createElement('button');b.textContent=n;b.dataset.i=i;b.onclick=()=>{st.PC=i;sync();};pcs.appendChild(b);});
const pres=$('presets');
for(const k in PRESETS){const b=document.createElement('button');b.title=k;
  PRESETS[k].forEach(c=>{const i=document.createElement('i');i.style.background=c;b.appendChild(i);});
  b.dataset.k=k;b.onclick=()=>{st.cols=PRESETS[k].slice();sync();track('select_palette',{palette:k});};pres.appendChild(b);}
const TEMPLATES=[
  {name:'Skyglass',thumb:'thumbs/skyglass.webp',style:'orbs',cols:['#eaf4ff','#7cc2ff','#0091ff','#d9ecff'],SC:.96,BL:51,GW:0,SPD:.6,FX:3,EA:.19,PC:0,G:.07},
  {name:'Undertow',thumb:'thumbs/undertow.webp',style:'satin',cols:['#050c0e','#0e6766','#2ee6c8','#c9fff4'],SC:1.41,BL:0,GW:.16,SPD:1.1,FX:3,EA:.37,PC:0,G:.06},
  {name:'Rosewater',thumb:'thumbs/rosewater.webp',style:'waves',cols:['#fbf3ef','#ff8ca6','#fcb8cc','#ffcfc4'],SC:1,BL:0,GW:0,SPD:2,FX:0,EA:.5,PC:0,G:.15},
  {name:'Nightbloom',thumb:'thumbs/nightbloom.webp',style:'petals',cols:['#0b0811','#7f3fa6','#ff4fa3','#ffd2f2'],SC:1,BL:0,GW:.25,SPD:.5,FX:3,EA:.7,PC:0,G:.08},
  {name:'Emberfall',thumb:'thumbs/emberfall.webp',style:'ink',cols:['#0b0706','#ff4d1a','#ff9a3c','#ffd6a3'],SC:.89,BL:39,GW:0,SPD:.6,FX:3,EA:.67,PC:1,G:.03},
  {name:'Lilac haze',thumb:'thumbs/lilac-haze.webp',style:'satin',cols:['#f4f0fb','#c3b2ff','#8fa8ff','#ffd9ef'],SC:.63,BL:41,GW:1,SPD:2,FX:3,EA:.5,PC:0,G:.15},
  {name:'Molten tide',thumb:'thumbs/molten-tide.webp',style:'water',cols:['#0b0706','#ff4d1a','#ff9a3c','#ffd6a3'],SC:.95,BL:55,GW:1,SPD:.35,FX:2,EA:.5,PC:0,G:.15}];
const tpls=$('tpls'),tplo=$('tplo'),tplb=$('tplb');
const STYLE_NAME=k=>S[k]?S[k].name:FOOT[k]?'Video · '+FOOT[k].name:k;
function swatch(style,c){
  if(style==='orbs')return 'radial-gradient(circle at 28% 38%,'+c[2]+' 0 16%,transparent 42%),radial-gradient(circle at 72% 66%,'+c[1]+' 0 18%,transparent 46%),radial-gradient(circle at 60% 20%,'+c[3]+' 0 8%,transparent 30%),'+c[0];
  if(style==='satin')return 'linear-gradient(118deg,'+c[0]+' 8%,'+c[1]+' 34%,'+c[2]+' 52%,'+c[3]+' 60%,'+c[1]+' 80%,'+c[0]+')';
  if(style==='waves')return 'linear-gradient(172deg,'+c[0]+' 18%,'+c[2]+' 40%,'+c[1]+' 58%,'+c[3]+' 74%,'+c[0]+' 92%)';
  if(style==='dots')return 'radial-gradient(circle,'+c[2]+' 0 28%,transparent 32%) 0 0/6px 6px,'+c[0];
  if(style==='terrain')return 'repeating-linear-gradient(176deg,'+c[0]+' 0 3px,'+c[1]+' 3px 4px),'+c[0];
  return 'radial-gradient(70% 60% at 35% 40%,'+c[2]+',transparent 70%),radial-gradient(60% 70% at 75% 70%,'+c[1]+',transparent 70%),linear-gradient(135deg,'+c[0]+','+c[3]+')';
}
const tick='<svg class="tick" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
TEMPLATES.forEach((T,i)=>{const b=document.createElement('button');b.type='button';b.className='opt';b.setAttribute('role','option');b.dataset.i=i;
  b.innerHTML='<i class="sw" style="background:center/cover url('+T.thumb+')"></i><span class="selt"><span>'+T.name+'</span><small>'+STYLE_NAME(T.style)+(T.FX===2?' · Pixel':T.FX===3?' · Map':'')+'</small></span>'+tick;
  b.onclick=()=>{const {name,...v}=T;Object.assign(st,v,{cols:T.cols.slice(),LP:0});t0=performance.now()-phase*loopLen()*1000;
    if(VID[st.style])Object.values(VID).forEach(V=>V.v.playbackRate=st.SPD);openTpl(false);tplb.focus();sync();track('select_template',{template:name});};
  tplo.appendChild(b);});
function openTpl(o){tpls.classList.toggle('open',o);tplb.setAttribute('aria-expanded',o?'true':'false');if(o){const s=tplo.querySelector('[aria-selected="true"]')||tplo.firstChild;s&&s.focus();}}
tplb.onclick=()=>openTpl(!tpls.classList.contains('open'));
tpls.addEventListener('keydown',e=>{if(e.key==='Escape'&&tpls.classList.contains('open')){openTpl(false);tplb.focus();e.stopPropagation();}
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&tpls.classList.contains('open')){const o=[...tplo.children],k=o.indexOf(document.activeElement);const n=o[(k+(e.key==='ArrowDown'?1:-1)+o.length)%o.length];n.focus();e.preventDefault();}});
document.addEventListener('click',e=>{if(!tpls.contains(e.target))openTpl(false);});
const cols=$('cols');['Base','Color 2','Color 3','Highlight'].forEach((n,i)=>{const l=document.createElement('label');const inp=document.createElement('input');inp.type='color';inp.dataset.i=i;l.appendChild(inp);l.title=n;cols.appendChild(l);
  inp.addEventListener('input',e=>{st.cols[i]=e.target.value;sync(true);});});
const sliders=['SC','BL','GW','EA','SPD','G'];
sliders.forEach(id=>{const el=$(id);el.addEventListener('input',()=>{st[id]=parseFloat(el.value);
  if(id==='SPD'){const lp=phase;t0=performance.now()-lp*loopLen()*1000;Object.values(VID).forEach(V=>V.v.playbackRate=st.SPD);}sync(true);});});
// Copy for Claude: a self-contained recipe (settings, shaders and a small WebGL engine) that recreates this exact background
// in any project, so different Claude sessions given the same text produce the same result.
function recipe(){
  const keys=['style','cols','SC','BL','GW','SPD','FX','EA','PC','G'];const o={};keys.forEach(k=>o[k]=st[k]);
  const isV=!!FOOT[st.style],terr=st.style==='terrain';
  const cfg=Object.assign({},o,{style:isV?'video':st.style});if(isV)cfg.video='YOUR/PATH/'+FOOT[st.style].src.split('/').pop();
  const S={HEAD:window.HEAD,STYLE:isV?window.VIDEO_SRC:S_[st.style].src,COMP:window.COMP_SRC};
  if(isV)S.VIDEO=1;if(terr){S.TVS=window.TERRAIN_VS;S.TFS=window.TERRAIN_FS;}if(st.style==='dots'){S.DVS=window.DOTS_VS;S.DFS=window.DOTS_FS;}
  const name=(isV?'Video · '+FOOT[st.style].name:S_[st.style].name);
  return ['# Grain Studio background: '+name,
'',
'Recreate this animated background exactly. Everything needed is below: the settings, the shaders and a small dependency-free WebGL engine. Use the code as given. Do not rewrite the shaders, change any number, or approximate it with CSS gradients, because the same text must give the same result in every project.',
'',
'Settings: '+JSON.stringify(o),
'',
'How to use it:',
'- Put a <canvas> where the background should be and size it with CSS (for a full-page background: position:fixed; inset:0; width:100%; height:100%; z-index:-1). The engine matches the canvas resolution to its CSS size on every frame, so resizing just works.',
'- Run the script once on the client after the canvas exists. In React, Vue, Svelte or similar, call it from a mount effect with a ref to the canvas, and call stop() on unmount.',
'- GrainBG(canvas, settings, shaders) returns {start(), stop(), still(phase)}. Call still() instead of start() when the user prefers reduced motion. The animation loops seamlessly.',
'- If WebGL is unavailable it returns null: fall back to the base color '+st.cols[0]+'.',
isV?'- This style plays a video clip recolored into the palette. Download '+FOOT[st.style].src.split('/').pop()+' from the Grain Studio repository (footage/ folder), host it with the site, and set settings.video to its URL (same origin, or served with CORS).':'',
'- Made with Grain Studio. Using the background needs no credit.',
'',
'```html',
'<canvas id="grain-bg" aria-hidden="true" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1;display:block"></canvas>',
'<script>',
'(function(){',
'var SETTINGS='+JSON.stringify(cfg)+';',
'var SHADERS='+JSON.stringify(S)+';',
GrainBG.toString(),
'var bg=GrainBG(document.getElementById("grain-bg"),SETTINGS,SHADERS);',
'if(bg){matchMedia("(prefers-reduced-motion: reduce)").matches?bg.still():bg.start();}',
'})();',
'</'+'script>',
'```'].filter(l=>l!=='').join('\n').replace(/\nHow to use/,'\n\nHow to use').replace(/\n```html/,'\n\n```html');
}
window.grainRecipe=recipe;
$('cpy').onclick=async()=>{
  const txt=recipe();track('copy_for_claude',{style:st.style});
  try{await navigator.clipboard.writeText(txt);$('cpy').textContent='Copied, paste it to Claude';}catch(e){prompt('Copy this for Claude',txt);}
  setTimeout(()=>$('cpy').textContent='Copy for Claude',2200);};

function togglePause(){paused=!paused;Object.values(VID).forEach(V=>paused?V.v.pause():V.v.play().catch(()=>{}));if(!paused)t0=performance.now()-phase*loopLen()*1000;}
const fmt=(id,v)=>id==='SPD'?(+v).toFixed(2)+'×':(id==='EA'||id==='TA'||id==='GW'||id==='LO')?Math.round(v*100)+'%':id==='LS'?v+'px':id==='BL'?v+'px':id==='PS'?v+'px':id==='SB'?v+'px':id==='GS'?(+v).toFixed(1)+'px':id==='Q'?(+v).toFixed(1)+'×':(+v).toFixed(2);
function sync(soft){
  styles.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.style||(b.dataset.k==='video'&&!!FOOT[st.style])));
  vids.style.display=FOOT[st.style]?'':'none';vids.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===st.style));
  fxs.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.i===st.FX));
  $('earow').style.display=st.FX?'':'none';
  $('pcrow').style.display=st.FX===2?'':'none';
  pcs.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.i===(st.PC||0)));
  placeContent();scrs.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.i===st.SCR));
  pres.querySelectorAll('button').forEach(b=>b.classList.toggle('on',PRESETS[b.dataset.k].join()===st.cols.join()));
  {let cur=-1;TEMPLATES.forEach((T,i)=>{if(T.style===st.style&&T.cols.join()===st.cols.join()&&T.FX===st.FX)cur=i;});
   [...tplo.children].forEach((b,i)=>b.setAttribute('aria-selected',i===cur?'true':'false'));
   $('tplname').textContent=cur<0?'Custom':TEMPLATES[cur].name;$('tplsub').textContent=STYLE_NAME(st.style)+(st.FX===2?' · Pixel':st.FX===3?' · Map':'');
   $('tplsw').style.background=cur<0?swatch(st.style,st.cols):'center/cover url('+TEMPLATES[cur].thumb+')';}
  cols.querySelectorAll('input').forEach((inp,i)=>{if(!soft||document.activeElement!==inp)inp.value=st.cols[i];});
  sliders.forEach(id=>{const el=$(id);if(document.activeElement!==el)el.value=st[id];el.nextElementSibling.textContent=fmt(id,st[id]);});
  persist();
  record();
}
const HK=['style','cols','SC','BL','GW','SPD','FX','EA','PC','G','SCR'];
const snap=()=>JSON.stringify(HK.reduce((o,k)=>(o[k]=st[k],o),{}));
let hist=[],fut=[],lastSnap=null,recT=0,undoing=false;
function hbtns(){$('undo').disabled=!hist.length;$('redo').disabled=!fut.length;}
function record(){if(undoing)return;clearTimeout(recT);recT=setTimeout(()=>{const s=snap();if(lastSnap===null){lastSnap=s;return;}
  if(s!==lastSnap){hist.push(lastSnap);if(hist.length>80)hist.shift();fut=[];lastSnap=s;}hbtns();},350);}
function apply(s){const o=JSON.parse(s);const styleChanged=o.style!==st.style;Object.assign(st,o);st.cols=o.cols.slice();lastSnap=s;
  if(styleChanged)t0=performance.now()-phase*loopLen()*1000;Object.values(VID).forEach(V=>V.v.playbackRate=st.SPD);
  undoing=true;sync();undoing=false;hbtns();}
function flush(){clearTimeout(recT);const cur=snap();if(lastSnap!==null&&cur!==lastSnap){hist.push(lastSnap);fut=[];lastSnap=cur;}}
function undo(){flush();const prev=hist.pop();if(!prev)return;fut.push(snap());apply(prev);}
function redo(){flush();const nx=fut.pop();if(!nx)return;hist.push(snap());apply(nx);}
$('undo').onclick=undo;$('redo').onclick=redo;
function note(m){const n=document.querySelector('.note');if(!n)return;n.dataset.o=n.dataset.o||n.textContent;n.textContent=m;setTimeout(()=>n.textContent=n.dataset.o,4000);}
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);}
function exportPNG(scale){
  const w=cv.width,h=cv.height;exporting=true;size(Math.round(innerWidth*scale),Math.round(innerHeight*scale));draw(phase);
  cv.toBlob(b=>{save(b,'grain-'+st.style+'-'+cv.width+'x'+cv.height+'.png');exporting=false;size(w,h);draw(phase);},'image/png');
}
$('png').onclick=()=>{exportPNG(2);track('export_png',{style:st.style});};

function togglePanel(){$('panel').classList.toggle('hide');document.body.classList.toggle('ph-hidden');placeContent();}
addEventListener('keydown',e=>{
  const a=document.activeElement;if(a&&a.type==='color')return;
  if((e.metaKey||e.ctrlKey)&&(e.key==='z'||e.key==='Z'||e.key==='y'||e.key==='Y')){if(a&&a.type==='range')a.blur();e.preventDefault();(e.shiftKey||e.key==='y'||e.key==='Y')?redo():undo();return;}
  if(e.key===' '){if(a&&(a.tagName==='BUTTON'||a.tagName==='A'))return;e.preventDefault();togglePause();}
});
addEventListener('resize',fit);
const qs=new URLSearchParams(location.search);
if(qs.get('style')&&(S[qs.get('style')]||FOOT[qs.get('style')]))st.style=qs.get('style');
if(qs.get('blur'))st.BL=+qs.get('blur');
if(qs.get('scale'))st.SC=+qs.get('scale');
if(qs.get('cols'))st.cols=qs.get('cols').split(',').map(c=>'#'+c);if(qs.get('linetone'))st.LT=+qs.get('linetone');if(qs.get('lineop'))st.LO=+qs.get('lineop');if(qs.get('linesize'))st.LS=+qs.get('linesize');
if(qs.get('pixcol'))st.PC=+qs.get('pixcol');if(qs.get('glow'))st.GW=+qs.get('glow');if(qs.get('speed'))st.SPD=+qs.get('speed');if(qs.get('fxamt'))st.EA=+qs.get('fxamt');if(qs.get('grain')&&!isNaN(+qs.get('grain')))st.G=+qs.get('grain');
if(qs.has('screen'))st.SCR=+(qs.get('screen')||1);if(qs.has('fx'))st.FX=+qs.get('fx');if(qs.get('fx'))st.FX=+qs.get('fx');if(qs.get('palette')&&PRESETS[qs.get('palette')])st.cols=PRESETS[qs.get('palette')].slice();
if(qs.has('nopanel'))togglePanel();
fit();sync();requestAnimationFrame(loop);
setTimeout(()=>Object.keys(FOOT).forEach(k=>video(k)),1200);
window.__set=ph=>{paused=true;phase=ph;};
})();
