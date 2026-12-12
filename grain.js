/* grain.js: live grainy 3D backgrounds for portfolio slides (from Grain Studio).
   A scene opts in with <script type="application/json" class="grain">{settings}</script>.
   Elements inside the scene with data-glass="<blur px>" get a live blurred copy of the background behind them. */
(function(){
// Grain Studio shaders. Every style loops seamlessly: all motion is periodic in T (0..1).
window.HEAD = `precision highp float;
uniform vec2 R; uniform float T;
uniform float SC, DI, SO, GL;      // scale, distortion, softness, glow
uniform vec2 C;                    // center / camera offset
uniform vec3 c0, c1, c2, c3;       // palette: base, color 2, color 3, highlight
uniform float G, GS, GT, GA;       // grain amount, size, type, animated
#define TAU 6.28318530718
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
float bayer2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}
float bayer8(vec2 a){return bayer2(.25*a)*.0625+bayer2(.5*a)*.25+bayer2(a);}
vec3 grain(vec3 col){
  if(G<=0.) return col;
  float fr=GA>.5?floor(T*480.):0.;
  vec2 fc=gl_FragCoord.xy/GS;
  float lum=dot(col,vec3(.299,.587,.114));
  if(GT<.5){                         // film: mono grain, strongest in mid-tones
    float n=hash(floor(fc)+fr*1.731)-.5;
    col+=n*G*(.6+.8*lum*(1.-lum)*2.);
  }else if(GT<1.5){                  // fine: crisp single-pixel grain, lighter in shadows
    float n=hash(floor(gl_FragCoord.xy)+fr*3.17)-.5;
    col+=n*G*.8*(.35+.65*smoothstep(0.,.5,lum));
  }else if(GT<2.5){                  // dust: sparse light and dark specks over a soft film
    float h=hash(floor(fc*.5)+fr*2.3);
    float sp=smoothstep(.985,1.,h)-smoothstep(.985,1.,hash(floor(fc*.5)+fr*5.1+9.));
    col+=sp*G*3.2+(hash(floor(fc)+fr)-.5)*G*.35;
  }else if(GT<3.5){                  // chroma: soft colored grain, like a scanned negative
    vec2 q=floor(fc/1.6)+fr*1.31;
    vec3 n=vec3(noise(q*.9),noise(q*.9+17.),noise(q*.9+41.))-.5;
    col+=n*G*1.1+(hash(floor(fc)+fr)-.5)*G*.3;
  }else{                             // soft: rounder, analog clumps
    vec2 q=fc/2.2+fr*.917;
    float n=(noise(q)-.5)*1.2+(noise(q*2.7+5.)-.5)*.5;
    col+=n*G;
  }
  return col;
}
float lumc(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 WHf(){return mix(c3*.6,vec3(1.),smoothstep(.12,.6,lumc(c0)));}
float DKf(){return 1.-smoothstep(.1,.45,lumc(c0));}
vec3 sky(vec3 rd,vec3 sun){
  float h=clamp(rd.y*1.6+.15,0.,1.);
  vec3 s=mix(mix(c0,vec3(1.),.25),c0,h);
  float g=pow(max(dot(rd,sun),0.),6.)*.38+pow(max(dot(rd,sun),0.),60.)*.3;
  return s+mix(c3,vec3(1.),.5)*g*GL;
}
`;

window.STYLES = {

waves:{name:'Waves',src:`
vec3 pal(float k){float m=mod(k,3.);return m<.5?c1:(m<1.5?c2:c3);}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y; float x=p.x-C.x, y=p.y+.5-C.y; float t=T*TAU;
  float hor=.64;
  vec3 WH=WHf();
  vec3 col=mix(c0,mix(c0,WH,.35),smoothstep(hor,1.,y));
  float glow=exp(-pow(length(vec2(x*.45,(y-hor)*1.6)),2.)*6.)*GL*.6;
  col=mix(col,WH,clamp(glow,0.,1.));
  vec3 haze=mix(c0,WH,clamp(glow,0.,1.)*.6);
  float f=fract(T*3.), base=floor(T*3.);
  for(int j=0;j<9;j++){
    float pr=(float(j)+f)/9.;
    float d=mix(9.,.32,pow(pr,.85));
    float k=float(j)-base; float sd=mod(k,3.)*2.1;
    float X=x*d/SC;
    float hg=(.6*sin(X*1.05+sd+t)+.3*sin(X*2.1-sd*1.3-t)+.12*sin(X*4.2+sd*2.+2.*t))*DI;
    float crest=hor-(.3-.17*hg)/d;
    float soft=.003+.07*smoothstep(.55,1.,pr)*(.4+SO*1.6);
    float cov=smoothstep(crest+soft,crest-soft,y);
    float below=(crest-y)*d;
    vec3 c=pal(k);
    vec3 deep=mix(c*vec3(.82,.78,.86),c0*1.2,DKf()*.75);
    float dk=DKf(); vec3 cb=mix(c,c*.35+c0*.5,dk*.55);
    vec3 wc=mix(mix(cb,WH,.5),cb,smoothstep(0.,.04,below));
    wc=mix(wc,deep,smoothstep(.02,.22,below)*.85);
    wc=mix(wc,mix(cb,WH,.45*(1.-dk)),smoothstep(.22,.7,below));
    wc=mix(wc,haze,pow(1.-pr,2.2)*.92);
    col=mix(col,wc,cov*smoothstep(0.,.18,pr));
  }
  gl_FragColor=vec4(grain(col),1.);
}`},


satin:{name:'Satin',src:`
float H(vec2 q){
  float t=T*TAU; vec2 s=q/SC;
  float f1=s.x*.9+s.y*.25+.8*sin(s.y*.5-t)+t;
  float f2=s.x*1.7-s.y*.6-2.*t+1.;
  float h=.55*sin(f1)
         +.35*(1.-abs(sin(f2*.5)))      // crisp creases
         +.16*sin(s.y*1.9+s.x*.5+t+2.)
         +.05*sin(s.x*4.3+s.y*1.1-3.*t);
  return h*DI*.55;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
  vec3 ro=vec3(C.x*2.,2.6+C.y*1.5,-1.5);
  vec3 fw=normalize(vec3(0.,-.55,1.)),rt=normalize(cross(vec3(0,1,0),fw)),up=cross(fw,rt);
  vec3 rd=normalize(p.x*rt+p.y*up+1.4*fw);
  vec3 sun=normalize(vec3(-.85,.32,.35));
  float t=.5,hit=0.;
  for(int i=0;i<100;i++){
    vec3 q=ro+rd*t; float d=q.y-H(q.xz);
    if(d<.0015*t){hit=1.;break;}
    t+=max(.01,d*.45); if(t>30.)break;
  }
  vec3 WH=WHf(); float dk=DKf();
  vec3 bg=mix(c0,mix(c0,WH,.35),smoothstep(-.3,.5,p.y));
  vec3 col=bg;
  if(hit>.5){
    vec3 q=ro+rd*t; float e=.012;
    vec3 n=normalize(vec3(H(q.xz-vec2(e,0.))-H(q.xz+vec2(e,0.)),2.*e,H(q.xz-vec2(0.,e))-H(q.xz+vec2(0.,e))));
    float wrap=mix(.05,.5,SO);
    float dif=clamp((dot(n,sun)+wrap)/(1.+wrap),0.,1.);
    vec3 hv=normalize(sun-rd);
    float spec=pow(clamp(dot(n,hv),0.,1.),mix(120.,30.,SO));
    float sheen=pow(1.-clamp(dot(n,-rd),0.,1.),3.);
    vec3 alb=mix(c2,c1,smoothstep(.1,.9,dif));
    alb=mix(alb,mix(c0*1.4,alb,pow(dif,2.2)),dk);
    vec3 shade=alb*(.35+.8*dif)+spec*mix(c3,WH,.6)*.55*GL+sheen*mix(c3,WH,.5)*.3*GL;
    float fog=1.-exp(-max(t-3.,0.)*.07);
    col=mix(shade,bg,fog);
  }
  gl_FragColor=vec4(grain(col),1.);
}`},

orbs:{name:'Orbs',src:`
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float map(vec3 p){
  float t=T*TAU; float s=1.; float a=.6+.5*DI;
  float d=length(p-vec3(cos(t)*.9,sin(t)*.35,sin(t)*.3)*a)-.62*s;
  d=smin(d,length(p-vec3(cos(-t+2.1)*1.1,cos(2.*t)*.45,sin(-t+1.)*.4)*a)-.5*s,.35+.5*SO);
  d=smin(d,length(p-vec3(sin(2.*t+4.)*.7,sin(t+1.5)*.6,cos(t)*.3)*a)-.42*s,.35+.5*SO);
  d=smin(d,length(p-vec3(cos(t+3.)*1.4,-.25+sin(-t)*.3,.2)*a)-.36*s,.35+.5*SO);
  d=smin(d,length(p-vec3(-1.2+sin(t)*.2,.55*cos(t+.5),.1)*a)-.3*s,.35+.5*SO);
  return d;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
  vec3 ro=vec3(-C.x*3.,-C.y*3.,-4.2/SC);
  vec3 rd=normalize(vec3(p,1.6));
  vec3 WH=WHf();
  vec3 col=mix(c0,mix(c0,WH,.45),smoothstep(-.6,.6,p.y));
  col+=mix(c3,WH,.5)*exp(-dot(p-vec2(.25,.3),p-vec2(.25,.3))*4.)*.25*GL;
  float t=0.,hit=0.;
  for(int i=0;i<90;i++){float d=map(ro+rd*t);if(d<.001){hit=1.;break;}t+=d;if(t>12.)break;}
  if(hit>.5){
    vec3 q=ro+rd*t; vec2 e=vec2(.002,0.);
    vec3 n=normalize(vec3(map(q+e.xyy)-map(q-e.xyy),map(q+e.yxy)-map(q-e.yxy),map(q+e.yyx)-map(q-e.yyx)));
    vec3 L=normalize(vec3(-.6,.7,-.5));
    float dif=clamp(dot(n,L)*.5+.5,0.,1.);
    float fr=pow(1.-clamp(dot(n,-rd),0.,1.),2.5);
    float spec=pow(clamp(dot(reflect(rd,n),L),0.,1.),mix(60.,14.,SO));
    float ao=clamp(map(q+n*.25)/.25,0.,1.);
    vec3 alb=mix(c2,c1,clamp(n.y*.5+.5+n.x*.25,0.,1.));
    vec3 sh=alb*(.4+.75*dif)*(.65+.35*ao);
    sh=mix(sh,mix(c3,WH,.4),fr*.55*GL);
    sh+=spec*.6*GL;
    col=sh;
  }
  gl_FragColor=vec4(grain(col),1.);
}`},


terrain:{name:'Terrain',src:`
// background only: the ridgelines themselves are drawn as geometry (TERRAIN_VS/FS below), which is far lighter
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y; p-=C*.3;
  gl_FragColor=vec4(mix(c0,mix(c0,WHf(),.08),smoothstep(-.06,.64,p.y)),1.);
}`},
};
// Terrain geometry: each ridgeline is a thin ribbon of triangles, with a strip under it that hides the rows behind.
// Heights are computed per vertex, so the cost no longer grows with every pixel on screen.
window.TERRAIN_COMMON = `
const float PER=6., HC=1.0, HOR=.24, DZ=9./90., FAR=9., TAU=6.28318530718;
float hsh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float pn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  float y0=mod(i.y,per),y1=mod(i.y+1.,per);
  return mix(mix(hsh(vec2(i.x,y0)),hsh(vec2(i.x+1.,y0)),f.x),mix(hsh(vec2(i.x,y1)),hsh(vec2(i.x+1.,y1)),f.x),f.y);}
float Ht(vec2 w,float T,float SC){
  float t=T*TAU;
  w+=vec2(.55*sin(t+w.y*TAU/PER),.45*cos(t+w.x*.7));        // hills drift and breathe on their own
  float s=0.,a=.62,fq=.55;
  for(int o=0;o<2;o++){s+=a*pn(w*fq,PER*fq);a*=.38;fq*=2.;}
  s=smoothstep(.04,.86,s);
  float r=1.-abs(pn(w*.5+vec2(3.7,0.),PER*.5)*2.-1.);         // a ridge layer gives the range crests and saddles
  float m=pow(s,1.5)*(.75+.55*r*r*r);
  m+=.35*smoothstep(.55,1.,s)*r;                              // taller peaks where hills and ridges meet
  float roll=.5+.5*sin(w.x*.8+w.y*TAU/PER*2.-t);
  return (m*(1.1+.25*sin(t+w.x*.5))+.08*roll)*SC*.8;
}`;
window.TERRAIN_VS = `precision highp float;
attribute vec4 a;            // row, sample, side, kind (0 = hiding strip, 1 = line)
uniform vec2 R, C; uniform float T, SC, K0, CZ, PXR, M;
varying float vS, vA, vH, vK;
` + window.TERRAIN_COMMON + `
void main(){
  float zw=(K0+a.x)*DZ, d=zw-CZ, asp=R.x/R.y;
  float x=mix(-.5*asp-.03,.5*asp+.03,a.y/(M-1.));
  float h=Ht(vec2(x*d,zw),T,SC);
  vec2 q=vec2(x,HOR+(h-HC)/d);
  vH=clamp(h/(SC*.8*1.05),0.,1.); vA=smoothstep(FAR,FAR*.3,d)*smoothstep(.25,.9,d); vK=a.w; vS=a.z;
  if(a.w<.5){
    // the strip only needs to reach down to the next nearer ridge: below that, the nearer strip already hides everything
    if(a.z>.5){ float dn=d-DZ; q.y=(a.x<.5||dn<.15)?-1.:HOR+(Ht(vec2(x*dn,zw-DZ),T,SC)-HC)/dn-1.5/R.y; }
  }
  else{
    float e=.006;
    vec2 q2=vec2(x+e,HOR+(Ht(vec2((x+e)*d,zw),T,SC)-HC)/d);
    vec2 tg=normalize(q2-q); q+=vec2(-tg.y,tg.x)*a.z*(.6*PXR+.9)/R.y;
  }
  q+=C*.3;
  float z=clamp(d/FAR,0.,1.)*2.-1.-a.w*.0006;
  gl_Position=(d>FAR||d<.15)?vec4(9.,9.,9.,1.):vec4(q.x*2./asp,q.y*2.,z,1.);
}`;
window.TERRAIN_FS = `precision highp float;
uniform vec2 R, C; uniform vec3 c0, c1, c2, c3; uniform float PXR;
varying float vS, vA, vH, vK;
float lumc(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  float dk=1.-smoothstep(.1,.45,lumc(c0));
  if(vK<.5){                                   // hiding strip: same color as the background behind it
    vec3 WH=mix(c3*.6,vec3(1.),smoothstep(.12,.6,lumc(c0)));
    vec2 p=(gl_FragCoord.xy-.5*R)/R.y; p-=C*.3;
    gl_FragColor=vec4(mix(c0,mix(c0,WH,.08),smoothstep(-.06,.64,p.y)),1.); return;
  }
  float dist=abs(vS)*(.6*PXR+.9);
  float al=(1.-smoothstep(.12*PXR,.12*PXR+.9,dist))*vA;
  vec3 lc=mix(c1,c2,smoothstep(.15,.6,vH));
  lc=mix(lc,mix(mix(c1,c2,.5)*.7,c3,dk),smoothstep(.55,1.,vH)*.85);
  gl_FragColor=vec4(lc,al);
}`;


// footage styles: a video texture recolored into the palette by brightness
window.FOOTAGE = {petals:{name:'Petals',src:'footage/petals.mp4'},ink:{name:'Ink',src:'footage/ink.mp4'},water:{name:'Water',src:'footage/water.mp4'}};
window.VIDEO_SRC = `
uniform sampler2D vt; uniform vec2 VR;
void main(){
  vec2 uv=gl_FragCoord.xy/R;
  float ar=R.x/R.y, vr=VR.x/VR.y;
  vec2 s=ar>vr?vec2(1.,vr/ar):vec2(ar/vr,1.);
  uv=(uv-.5)*s/SC+.5+C*.2; uv.y=1.-uv.y;
  vec3 v=texture2D(vt,clamp(uv,0.,1.)).rgb;
  float l=smoothstep(.04,.96,dot(v,vec3(.299,.587,.114)));
  vec3 m=l<.33?mix(c0,c1,l/.33):(l<.66?mix(c1,c2,(l-.33)/.33):mix(c2,c3,(l-.66)/.34));
  gl_FragColor=vec4(mix(m,v,.1),1.);
}`;
window.PRESETS = {
  // light
  blush:  ['#fbf3ef','#ff8ca6','#fcb8cc','#ffcfc4'],
  sky:    ['#eaf4ff','#7cc2ff','#0091ff','#d9ecff'],
  pearl:  ['#eef7f6','#74d3cc','#b4a4ff','#f7e9ff'],
  apricot:['#fff4ea','#ffb27a','#ff7a8a','#ffe3c2'],
  lilac:  ['#f4f0fb','#c3b2ff','#8fa8ff','#ffd9ef'],
  // near-black with glowing accents
  aurora: ['#06070d','#3b2bff','#00c2ff','#b6f3ff'],
  ember:  ['#0b0706','#ff4d1a','#ff9a3c','#ffd6a3'],
  orchid: ['#0b0811','#7f3fa6','#ff4fa3','#ffd2f2'],
  abyss:  ['#050c0e','#0f6b6a','#2ee6c8','#c9fff4'],
  neon:   ['#080b12','#ff2e88','#24d8ff','#e9f6ff']
};
window.GRAINS = [['Film',0],['Fine',1],['Dust',2],['Chroma',3],['Soft',4]];

const COMP_SRC=window.HEAD+`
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
  if(PC<1.5){                                                      // invert: a true photo negative of what's underneath
    return clamp(1.-c,0.,1.);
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
const BLUR_SRC=`precision highp float;uniform sampler2D tx;uniform vec2 dir,RS;
void main(){vec2 uv=gl_FragCoord.xy/RS;vec4 c=texture2D(tx,uv)*.2270270270;
c+=(texture2D(tx,uv+dir*1.3846153846)+texture2D(tx,uv-dir*1.3846153846))*.3162162162;
c+=(texture2D(tx,uv+dir*3.2307692308)+texture2D(tx,uv-dir*3.2307692308))*.0702702703;gl_FragColor=c;}`;
const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
const lumh=h=>{const v=hex(h);return v[0]*.299+v[1]*.587+v[2]*.114;};
function GrainBG(cv,cfg,opts){
  opts=opts||{};
  const st=Object.assign({style:'orbs',cols:['#eaf4ff','#7cc2ff','#0091ff','#d9ecff'],SC:1,BL:0,GW:0,SPD:1,FX:0,EA:.5,PC:0,G:.06,LP:0,LT:0,LO:.25,LS:90,
    DI:1,SO:.5,GL:1,CX:0,CY:0,GS:1,GA:true,Q:.75},cfg);
  const gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false,alpha:false});
  if(!gl)return null;
  function shd(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));return o;}
  const vs=shd(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
  function prog(src,names){const pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,src));gl.linkProgram(pr);
    const u={};names.forEach(n=>u[n]=gl.getUniformLocation(pr,n));return {pr,u,a:gl.getAttribLocation(pr,'p')};}
  const U=['R','T','SC','DI','SO','GL','C','c0','c1','c2','c3','G','GS','GT','GA','MS'];
  const SCN=prog(window.HEAD+window.STYLES[st.style].src,U);
  const BL=prog(BLUR_SRC,['tx','dir','RS']);
  const CP=prog(COMP_SRC,['R','T','G','GS','GT','GA','tx','FX','EA','TX','TA','c0','c3','P0','P1','P2','P3','GW','PC','LP','LT','LO','LS','GR','GRR','GON','PXR']);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  function quad(o){gl.useProgram(o.pr);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(o.a);gl.vertexAttribPointer(o.a,2,gl.FLOAT,false,0,0);}
  function target(w,h,old){if(old&&old.w===w&&old.h===h)return old;if(old){gl.deleteTexture(old.tx);gl.deleteFramebuffer(old.fb);}
    const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR));
    [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(p=>gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE));
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);return {tx,fb,w,h};}
  let TS=null,TA=null,TB=null,cssW=1;
  const MO={x:0,y:0,tx:0,ty:0,s:0,at:-1e9};
  addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();if(!r.height)return;MO.tx=(e.clientX-r.left-r.width/2)/r.height;MO.ty=(r.height/2-(e.clientY-r.top))/r.height;MO.at=performance.now();});
  const sorted=st.cols.slice().sort((x,y)=>lumh(x)-lumh(y));
  function size(){const r=cv.getBoundingClientRect();cssW=Math.max(1,r.width);const d=Math.min(devicePixelRatio||1,2)*st.Q;
    const w=Math.max(8,Math.round(r.width*d)),h=Math.max(8,Math.round(r.height*d));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}}
  /* Terrain: ridgelines drawn as geometry over a depth buffer (see Grain Studio) */
  const TN=90,TM=200;let TERR=null;
  function drawTerrain(ph,sw,sh,pxr){
    if(!TERR){const pr=gl.createProgram();gl.attachShader(pr,shd(gl.VERTEX_SHADER,window.TERRAIN_VS));gl.attachShader(pr,shd(gl.FRAGMENT_SHADER,window.TERRAIN_FS));gl.linkProgram(pr);
      const u={};['R','C','T','SC','K0','CZ','PXR','M','c0','c1','c2','c3'].forEach(n=>u[n]=gl.getUniformLocation(pr,n));
      const v=[];const p=(k,j,s,q)=>v.push(k,j,s,q);
      for(let k=0;k<TN;k++){for(let j=0;j<TM-1;j++){p(k,j,0,0);p(k,j+1,0,0);p(k,j,1,0);p(k,j,1,0);p(k,j+1,0,0);p(k,j+1,1,0);}
        for(let j=0;j<TM-1;j++){p(k,j,-1,1);p(k,j+1,-1,1);p(k,j,1,1);p(k,j,1,1);p(k,j+1,-1,1);p(k,j+1,1,1);}}
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);
      TERR={pr,u,b,n:v.length/4,a:gl.getAttribLocation(pr,'a')};}
    if(!TS.db||TS.dw!==TS.w||TS.dh!==TS.h){TS.db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,TS.db);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,TS.w,TS.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,TS.db);TS.dw=TS.w;TS.dh=TS.h;}
    const t=TERR,u=t.u,PER=6,DZ=9/TN,cz=ph*PER;
    gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
    gl.useProgram(t.pr);gl.bindBuffer(gl.ARRAY_BUFFER,t.b);gl.enableVertexAttribArray(t.a);gl.vertexAttribPointer(t.a,4,gl.FLOAT,false,0,0);
    gl.uniform2f(u.R,sw,sh);gl.uniform2f(u.C,st.CX,st.CY);gl.uniform1f(u.T,ph);gl.uniform1f(u.SC,st.SC);
    gl.uniform1f(u.K0,Math.floor(cz/DZ)+1);gl.uniform1f(u.CZ,cz);gl.uniform1f(u.PXR,pxr);gl.uniform1f(u.M,TM);
    st.cols.forEach((c,i)=>gl.uniform3fv(u['c'+i],hex(c)));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES,0,t.n);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindBuffer(gl.ARRAY_BUFFER,buf);}
  function draw(ph){
    const W=cv.width,H=cv.height,px=W/cssW;
    const ds=st.BL>0?1+st.BL/22:1;const sw=Math.max(8,Math.round(W/ds)),sh=Math.max(8,Math.round(H/ds));
    TS=target(sw,sh,TS);
    quad(SCN);const u=SCN.u;gl.bindFramebuffer(gl.FRAMEBUFFER,TS.fb);gl.viewport(0,0,sw,sh);
    gl.uniform2f(u.R,sw,sh);gl.uniform1f(u.T,ph);gl.uniform1f(u.SC,st.SC);gl.uniform1f(u.DI,st.DI);gl.uniform1f(u.SO,st.SO);gl.uniform1f(u.GL,st.GL);gl.uniform2f(u.C,st.CX,st.CY);
    st.cols.forEach((c,i)=>gl.uniform3fv(u['c'+i],hex(c)));gl.uniform1f(u.G,0);
    if(u.MS){MO.s+=((performance.now()-MO.at<1600?1:0)-MO.s)*.06;MO.x+=(MO.tx-MO.x)*.18;MO.y+=(MO.ty-MO.y)*.18;gl.uniform3f(u.MS,MO.x,MO.y,MO.s);}
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(st.style==='terrain')drawTerrain(ph,sw,sh,px);
    let src=TS;
    if(st.BL>0){TA=target(sw,sh,TA);TB=target(sw,sh,TB);const r=st.BL*px/ds;quad(BL);gl.uniform2f(BL.u.RS,sw,sh);
      [r*.55,r*.3,r*.15].forEach(s=>{gl.bindFramebuffer(gl.FRAMEBUFFER,TA.fb);gl.viewport(0,0,sw,sh);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tx);
        gl.uniform1i(BL.u.tx,0);gl.uniform2f(BL.u.dir,s/3/sw,0);gl.drawArrays(gl.TRIANGLES,0,3);
        gl.bindFramebuffer(gl.FRAMEBUFFER,TB.fb);gl.bindTexture(gl.TEXTURE_2D,TA.tx);gl.uniform2f(BL.u.dir,0,s/3/sh);gl.drawArrays(gl.TRIANGLES,0,3);src=TB;});}
    quad(CP);const c=CP.u;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tx);gl.uniform1i(c.tx,0);
    gl.uniform2f(c.R,W,H);gl.uniform1f(c.T,ph);gl.uniform1f(c.FX,st.FX);gl.uniform1f(c.EA,st.EA);gl.uniform1f(c.TX,0);gl.uniform1f(c.TA,0);
    gl.uniform3fv(c.c0,hex(st.cols[0]));gl.uniform3fv(c.c3,hex(st.cols[3]));sorted.forEach((h,i)=>gl.uniform3fv(c['P'+i],hex(h)));
    gl.uniform1f(c.GW,st.GW);gl.uniform1f(c.PC,st.PC);gl.uniform1f(c.LP,st.LP);gl.uniform1f(c.LT,st.LT);gl.uniform1f(c.LO,st.LO);gl.uniform1f(c.LS,st.LS);
    gl.uniform1f(c.GON,0);gl.uniform1f(c.PXR,px);
    gl.uniform1f(c.G,st.G);gl.uniform1f(c.GS,st.GS*px);gl.uniform1f(c.GT,0);gl.uniform1f(c.GA,1);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  /* live glass: blurred copies of the background behind [data-glass] elements */
  let mirrors=[];
  function setGlass(els){mirrors=els.map(el=>{const m=document.createElement('canvas');m.setAttribute('aria-hidden','true');
    m.style.cssText='position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;pointer-events:none';
    el.insertBefore(m,el.firstChild);if(getComputedStyle(el).position==='static')el.style.position='relative';
    return {el,m,ctx:m.getContext('2d'),b:+el.dataset.glass||30,s:el.dataset.glassSat||'1.5',br:el.dataset.glassBright||'1'};});}
  function drawMirrors(){if(!mirrors.length)return;const cr=cv.getBoundingClientRect();if(!cr.width)return;const fx=cv.width/cr.width,fy=cv.height/cr.height;
    mirrors.forEach(o=>{const er=o.el.getBoundingClientRect();if(!er.width||!er.height)return;
      const k=er.width/(o.el.offsetWidth||er.width);const pad=o.b*k*2;
      const w=Math.max(4,Math.round(er.width*.5)),h=Math.max(4,Math.round(er.height*.5));if(o.m.width!==w||o.m.height!==h){o.m.width=w;o.m.height=h;}
      const sx=(er.left-cr.left-pad)*fx,sy=(er.top-cr.top-pad)*fy,sw=(er.width+2*pad)*fx,shh=(er.height+2*pad)*fy;
      const ctx=o.ctx;ctx.filter='blur('+(o.b*k*.5)+'px) saturate('+o.s+') brightness('+o.br+')';
      ctx.clearRect(0,0,w,h);ctx.drawImage(cv,sx,sy,sw,shh,-pad*.5,-pad*.5,w+pad,h+pad);});}
  const loopLen=()=>30*(st.style==='waves'?3:1)/st.SPD;
  let raf=0,t0=performance.now()-Math.random()*1000*loopLen(),running=false;
  function tick(now){size();draw(((now-t0)/1000/loopLen())%1);drawMirrors();if(running)raf=requestAnimationFrame(tick);}
  return {
    start(){if(running)return;running=true;raf=requestAnimationFrame(tick);},
    stop(){running=false;cancelAnimationFrame(raf);},
    still(){size();draw(.15);drawMirrors();},
    setGlass,
    refresh(){size();}
  };
}
window.GrainBG=GrainBG;
})();
