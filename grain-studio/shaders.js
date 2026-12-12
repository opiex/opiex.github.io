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


dots:{name:'Dots',src:`
// background only: the dots are drawn as points (DOTS_VS/FS below)
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y; p-=C*.3;
  gl_FragColor=vec4(mix(c0,mix(c0,WHf(),.06),smoothstep(-.06,.64,p.y)),1.);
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

// Dots geometry: a field of fine points on a rippling surface seen in perspective; the pointer lifts a soft swell
window.DOTS_VS = `precision highp float;
attribute vec2 a;              // column, row
uniform vec2 R, C; uniform vec3 MS; uniform float T, SC, PXR, NU, NR;
varying float vA, vH;
const float TAU=6.28318530718, HC=.62, HOR=.2;
float hgt(vec2 w,float t){
  return .11*sin(w.x*1.5+t*3.)*cos(w.y*1.2-t*2.)
        +.06*sin(w.x*2.6-w.y*1.9+t*4.)
        +.05*sin(length(w-vec2(sin(t)*1.5,5.+cos(t)*2.))*3.2-t*5.);
}
void main(){
  float t=T*TAU, asp=R.x/R.y;
  float z=mix(.9,7.,pow((NR-1.-a.y)/(NR-1.),1.2));        // far rows first, so nearer dots land on top
  float u=a.x/(NU-1.)*2.-1.;
  vec2 w=vec2(u*(asp*.5+.08)*z,z)/SC;
  float h=hgt(w,t);
  vec2 q=vec2(u*(asp*.5+.08),HOR+(h-HC)/z);
  vec2 dm=q-MS.xy; float inf=MS.z*exp(-dot(dm,dm)/.018);
  q.y+=inf*(.05+.012*sin(length(dm)*60.-t*8.))/max(z*.45,1.);
  vH=clamp(h/.22*.5+.5+inf*.6,0.,1.);
  vA=smoothstep(7.,3.2,z)*smoothstep(.9,1.6,z)*(.35+.65*vH);
  q+=C*.3;
  gl_PointSize=clamp((2.6/z+.9)*PXR*(.75+.5*vH)*(1.+inf*.8),1.,8.*PXR);
  gl_Position=vec4(q.x*2./asp,q.y*2.,0.,1.);
}`;
window.DOTS_FS = `precision highp float;
uniform vec3 c0, c1, c2, c3;
varying float vA, vH;
float lumc(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float al=(1.-smoothstep(.55,1.,d))*vA*.8;
  float dk=1.-smoothstep(.1,.45,lumc(c0));
  vec3 col=mix(c1,c2,smoothstep(.3,.75,vH));
  col=mix(col,mix(mix(c1,c2,.5)*.7,c3,dk),smoothstep(.7,1.,vH)*.8);
  gl_FragColor=vec4(col,al);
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
