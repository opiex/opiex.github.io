/* Grain Studio embed engine: draws one background on a <canvas> with WebGL, no dependencies.
   Grain Studio pastes this function, with the shaders for one style, into the text that "Copy for Claude" makes,
   so the same settings give the same background in any project. */
function GrainBG(cv,cfg,S){
  var st=Object.assign({style:'orbs',cols:['#eaf4ff','#7cc2ff','#0091ff','#d9ecff'],SC:1,BL:0,GW:0,SPD:1,FX:0,EA:.5,PC:0,G:.06,
    LP:0,LT:0,LO:.25,LS:90,DI:1,SO:.5,GL:1,CX:0,CY:0,GS:1,GA:true,Q:.75,video:null},cfg);
  var gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false,alpha:false});
  if(!gl)return null;
  function shd(t,s){var o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));return o;}
  var vs=shd(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
  function prog(src,names){var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,src));gl.linkProgram(pr);
    var u={};names.forEach(function(n){u[n]=gl.getUniformLocation(pr,n);});return {pr:pr,u:u,a:gl.getAttribLocation(pr,'p')};}
  var SCN=prog(S.HEAD+S.STYLE,['R','T','SC','DI','SO','GL','C','c0','c1','c2','c3','G','GS','GT','GA','MS','vt','VR']);
  var BLR=prog('precision highp float;uniform sampler2D tx;uniform vec2 dir,RS;void main(){vec2 uv=gl_FragCoord.xy/RS;vec4 c=texture2D(tx,uv)*.2270270270;c+=(texture2D(tx,uv+dir*1.3846153846)+texture2D(tx,uv-dir*1.3846153846))*.3162162162;c+=(texture2D(tx,uv+dir*3.2307692308)+texture2D(tx,uv-dir*3.2307692308))*.0702702703;gl_FragColor=c;}',['tx','dir','RS']);
  var CP=prog(S.HEAD+S.COMP,['R','T','G','GS','GT','GA','tx','FX','EA','TX','TA','c0','c3','P0','P1','P2','P3','GW','PC','LP','LT','LO','LS','GR','GRR','GON','PXR']);
  var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  function quad(o){gl.useProgram(o.pr);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(o.a);gl.vertexAttribPointer(o.a,2,gl.FLOAT,false,0,0);}
  function hex(h){var n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];}
  function lum(h){var v=hex(h);return v[0]*.299+v[1]*.587+v[2]*.114;}
  var sorted=st.cols.slice().sort(function(x,y){return lum(x)-lum(y);});
  function target(w,h,old){if(old&&old.w===w&&old.h===h)return old;if(old){gl.deleteTexture(old.tx);gl.deleteFramebuffer(old.fb);}
    var tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);});
    [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);});
    var fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);return {tx:tx,fb:fb,w:w,h:h};}
  var TS=null,TA=null,TB=null,cssW=1,cssH=1;
  // pointer, for styles that react to it (Dots)
  var MO={x:0,y:0,tx:0,ty:0,s:0,at:-1e9};
  addEventListener('pointermove',function(e){var r=cv.getBoundingClientRect();if(!r.height)return;MO.tx=(e.clientX-r.left-r.width/2)/r.height;MO.ty=(r.height/2-(e.clientY-r.top))/r.height;MO.at=performance.now();});
  // footage (Video style): a looping clip recoloured into the palette
  var V=null;
  if(S.VIDEO&&st.video){var v=document.createElement('video');v.src=st.video;v.muted=true;v.loop=true;v.playsInline=true;v.crossOrigin='anonymous';
    v.addEventListener('loadeddata',function(){v.playbackRate=st.SPD;v.play().catch(function(){});});v.load();
    var vt=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,vt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
    [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);});
    [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(p){gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);});V={v:v,tx:vt};}
  // Terrain: ridgelines drawn as geometry over a depth buffer
  var TERR=null,TN=90,TM=200;
  function drawTerrain(ph,sw,sh,pxr){
    if(!TERR){var pr=gl.createProgram();gl.attachShader(pr,shd(gl.VERTEX_SHADER,S.TVS));gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,S.TFS));gl.linkProgram(pr);
      var u={};['R','C','T','SC','K0','CZ','PXR','M','c0','c1','c2','c3'].forEach(function(n){u[n]=gl.getUniformLocation(pr,n);});
      var d=[];function p(k,j,s,q){d.push(k,j,s,q);}
      for(var k=0;k<TN;k++){var j;for(j=0;j<TM-1;j++){p(k,j,0,0);p(k,j+1,0,0);p(k,j,1,0);p(k,j,1,0);p(k,j+1,0,0);p(k,j+1,1,0);}
        for(j=0;j<TM-1;j++){p(k,j,-1,1);p(k,j+1,-1,1);p(k,j,1,1);p(k,j,1,1);p(k,j+1,-1,1);p(k,j+1,1,1);}}
      var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);
      TERR={pr:pr,u:u,b:b,n:d.length/4,a:gl.getAttribLocation(pr,'a')};}
    if(!TS.db||TS.dw!==TS.w||TS.dh!==TS.h){TS.db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,TS.db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,TS.w,TS.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,TS.db);TS.dw=TS.w;TS.dh=TS.h;}
    var t=TERR,u2=t.u,DZ=9/TN,cz=ph*6;
    gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
    gl.useProgram(t.pr);gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.enableVertexAttribArray(t.a);gl.vertexAttribPointer(t.a,4,gl.FLOAT,false,0,0);
    gl.uniform2f(u2.R,sw,sh);gl.uniform2f(u2.C,st.CX,st.CY);gl.uniform1f(u2.T,ph);gl.uniform1f(u2.SC,st.SC);
    gl.uniform1f(u2.K0,Math.floor(cz/DZ)+1);gl.uniform1f(u2.CZ,cz);gl.uniform1f(u2.PXR,pxr);gl.uniform1f(u2.M,TM);
    st.cols.forEach(function(c,i){gl.uniform3fv(u2['c'+i],hex(c));});
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES,0,t.n);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindBuffer(gl.ARRAY_BUFFER,buf);}
  // Dots: fine points on a rippling surface, lifted by the pointer
  var DOTS=null,DU=170,DR=110;
  function drawDots(ph,sw,sh,pxr){
    if(!DOTS){var pr=gl.createProgram();gl.attachShader(pr,shd(gl.VERTEX_SHADER,S.DVS));gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,S.DFS));gl.linkProgram(pr);
      var u={};['R','C','MS','T','SC','PXR','NU','NR','c0','c1','c2','c3'].forEach(function(n){u[n]=gl.getUniformLocation(pr,n);});
      var d=[];for(var r=0;r<DR;r++)for(var c=0;c<DU;c++)d.push(c,r);
      var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);
      DOTS={pr:pr,u:u,b:b,n:d.length/2,a:gl.getAttribLocation(pr,'a')};}
    MO.s+=((performance.now()-MO.at<1600?1:0)-MO.s)*.05;MO.x+=(MO.tx-MO.x)*.15;MO.y+=(MO.ty-MO.y)*.15;
    var t=DOTS,u2=t.u;gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
    gl.useProgram(t.pr);gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.enableVertexAttribArray(t.a);gl.vertexAttribPointer(t.a,2,gl.FLOAT,false,0,0);
    gl.uniform2f(u2.R,sw,sh);gl.uniform2f(u2.C,st.CX,st.CY);gl.uniform1f(u2.T,ph);gl.uniform1f(u2.SC,st.SC);gl.uniform1f(u2.PXR,pxr);gl.uniform1f(u2.NU,DU);gl.uniform1f(u2.NR,DR);
    gl.uniform3f(u2.MS,MO.x,MO.y,MO.s);st.cols.forEach(function(c,i){gl.uniform3fv(u2['c'+i],hex(c));});
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.POINTS,0,t.n);gl.disable(gl.BLEND);gl.bindBuffer(gl.ARRAY_BUFFER,buf);}
  function size(){var r=cv.getBoundingClientRect();cssW=Math.max(1,r.width);cssH=Math.max(1,r.height);
    var crisp=st.style==='terrain'||st.style==='dots',d=crisp?Math.min(devicePixelRatio||1,1.5):Math.min(devicePixelRatio||1,2)*st.Q;
    var w=Math.max(8,Math.round(cssW*d)),h=Math.max(8,Math.round(cssH*d));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}}
  function draw(ph){
    var W=cv.width,H=cv.height,px=W/cssW;
    var ds=st.BL>0?1+st.BL/22:1,sw=Math.max(8,Math.round(W/ds)),sh=Math.max(8,Math.round(H/ds));
    TS=target(sw,sh,TS);
    quad(SCN);var u=SCN.u;gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
    gl.uniform2f(u.R,sw,sh);gl.uniform1f(u.T,ph);gl.uniform1f(u.SC,st.SC);gl.uniform1f(u.DI,st.DI);gl.uniform1f(u.SO,st.SO);gl.uniform1f(u.GL,st.GL);gl.uniform2f(u.C,st.CX,st.CY);
    (V?sorted:st.cols).forEach(function(c,i){gl.uniform3fv(u['c'+i],hex(c));});gl.uniform1f(u.G,0);
    if(V){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,V.tx);if(V.v.readyState>=2){try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,V.v);}catch(e){}}
      gl.uniform1i(u.vt,1);gl.uniform2f(u.VR,V.v.videoWidth||16,V.v.videoHeight||9);gl.activeTexture(gl.TEXTURE0);}
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(S.TVS)drawTerrain(ph,sw,sh,px);
    if(S.DVS)drawDots(ph,sw,sh,px);
    var src=TS;
    if(st.BL>0){TA=target(sw,sh,TA);TB=target(sw,sh,TB);var r=st.BL*px/ds;quad(BLR);gl.uniform2f(BLR.u.RS,sw,sh);
      [r*.55,r*.3,r*.15].forEach(function(s){gl.bindFramebuffer(gl.FRAMEBUFFER,TA.fb);gl.viewport(0,0,sw,sh);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tx);
        gl.uniform1i(BLR.u.tx,0);gl.uniform2f(BLR.u.dir,s/3/sw,0);gl.drawArrays(gl.TRIANGLES,0,3);
        gl.bindFramebuffer(gl.FRAMEBUFFER,TB.fb);gl.bindTexture(gl.TEXTURE_2D,TA.tx);gl.uniform2f(BLR.u.dir,0,s/3/sh);gl.drawArrays(gl.TRIANGLES,0,3);src=TB;});}
    quad(CP);var c=CP.u;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tx);gl.uniform1i(c.tx,0);
    gl.uniform2f(c.R,W,H);gl.uniform1f(c.T,ph);gl.uniform1f(c.FX,st.FX);gl.uniform1f(c.EA,st.EA);gl.uniform1f(c.TX,0);gl.uniform1f(c.TA,0);
    gl.uniform3fv(c.c0,hex(st.cols[0]));gl.uniform3fv(c.c3,hex(st.cols[3]));sorted.forEach(function(h,i){gl.uniform3fv(c['P'+i],hex(h));});
    gl.uniform1f(c.GW,st.GW);gl.uniform1f(c.PC,st.PC);gl.uniform1f(c.LP,st.LP);gl.uniform1f(c.LT,st.LT);gl.uniform1f(c.LO,st.LO);gl.uniform1f(c.LS,st.LS);
    gl.uniform1f(c.GON,0);gl.uniform1f(c.PXR,px);
    gl.uniform1f(c.G,st.G);gl.uniform1f(c.GS,st.GS*px);gl.uniform1f(c.GT,0);gl.uniform1f(c.GA,st.GA?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function loopLen(){if(V&&V.v.duration)return V.v.duration/st.SPD;return 30*(st.style==='waves'?3:1)/st.SPD;}
  var raf=0,t0=performance.now(),running=false;
  function tick(now){size();draw(((now-t0)/1000/loopLen())%1);if(running)raf=requestAnimationFrame(tick);}
  return {
    start:function(){if(running)return;running=true;if(V)V.v.play().catch(function(){});raf=requestAnimationFrame(tick);},
    stop:function(){running=false;cancelAnimationFrame(raf);if(V)V.v.pause();},
    still:function(phase){size();draw(phase==null?.15:phase);}
  };
}
