// GLSL for the desk and the pages. Everything is lit by one candle that follows the pointer.

const common = /* glsl */ `
precision highp float;
uniform vec3 uLight;     // candle, screen px; z is height above the desk
uniform vec2 uView;      // viewport, css px
uniform float uTime, uFlicker;
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=hash12(i),b=hash12(i+vec2(1,0)),c=hash12(i+vec2(0,1)),d=hash12(i+vec2(1,1)); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*vnoise(p); p=m*p; a*=.5; } return s; }
// distance to the nearest cell edge: used for cracks in the gold leaf
float cells(vec2 p){ vec2 n=floor(p),f=fract(p); float d1=8.,d2=8.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=hash22(n+g); vec2 r=g+o-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; } return sqrt(d2)-sqrt(d1); }
vec3 toLin(vec3 c){ return pow(c,vec3(2.2)); }
const vec3 CANDLE=vec3(1.0,.70,.42);
const vec3 FILL=vec3(.050,.058,.080);
// light arriving at a surface point
vec3 candle(vec3 pos,vec3 n,out vec3 L){ vec3 d=uLight-pos; float dist=length(d); L=d/dist; float diag=length(uView); float att=1./(1.+pow(dist/(diag*.62),2.)); return CANDLE*att*uFlicker*2.15; }
vec3 finish(vec3 c){ // filmic-ish curve, warm grade, vignette, grain
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));
  float g=hash12(gl_FragCoord.xy+fract(uTime*7.)*113.)-.5;
  return c+g*.018;
}
`;

export const deskVert = /* glsl */ `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos,0.999,1.); }`;

export const deskFrag = /* glsl */ `#version 300 es
${common}
uniform vec4 uRect;   // page rect, css px
uniform float uDpr;
out vec4 o;
float sdBox(vec2 p,vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
void main(){
  vec2 p=vec2(gl_FragCoord.x,uView.y*uDpr-gl_FragCoord.y)/uDpr;   // css px, y down
  // walnut, grain running left to right
  vec2 q=p/vec2(1100.,150.);
  float w=fbm(q*vec2(1.,5.)+vec2(0.,fbm(q*1.7)*1.6));
  float ring=.5+.5*sin((q.y*1.2+w*1.4)*17.);
  vec3 dark=vec3(.040,.020,.010), mid=vec3(.115,.058,.026);
  vec3 alb=mix(dark,mid,ring*.55+w*.45);
  alb*=.82+.36*vnoise(p*vec2(.012,.55));
  alb*=.9+.2*smoothstep(.55,.75,vnoise(p*vec2(.004,.09)));
  vec3 pos=vec3(p,0.), n=vec3(0,0,1), L;
  vec3 li=candle(pos,n,L);
  float spec=pow(max(dot(n,normalize(L+vec3(0,0,1))),0.),40.)*.08;
  vec3 c=alb*(li*max(dot(n,L),0.)+FILL)+li*spec*w;
  // the page's shadow, thrown away from the candle
  vec2 ctr=uRect.xy+uRect.zw*.5; vec2 off=(ctr-uLight.xy)*.045;
  float sd=sdBox(p-ctr-off,uRect.zw*.5);
  float sh=1.-.78*exp(-max(sd,0.)/22.)*smoothstep(-40.,0.,-sd+40.);
  c*=mix(.25,1.,clamp(sh,0.,1.));
  o=vec4(finish(c),1.);
}`;

export const pageVert = /* glsl */ `#version 300 es
precision highp float;
in vec2 aUv;
uniform vec4 uRect;      // page rect, css px
uniform vec2 uView;
uniform float uCurl;     // 1 for the page being turned
uniform vec3 uFold;      // fold normal (xy) and position along it (z), page px
uniform float uR;        // radius of the curl
uniform float uLift;
uniform vec2 uShake;
out vec2 vUv; out vec3 vPos; out vec3 vN; out float vTh;
void main(){
  vec2 p=aUv*uRect.zw; vec3 N=vec3(0,0,1); float z=0., th=0.;
  if(uCurl>.5){
    vec2 n=uFold.xy; float f=uFold.z; float u=dot(p,n), d=u-f;
    if(d>0.){
      float pr=3.14159265*uR, up;
      if(d<pr){ th=d/uR; up=f+uR*sin(th); z=uR*(1.-cos(th)); }
      else { th=3.14159265; up=f-(d-pr); z=2.*uR; }
      p+=n*(up-u); N=vec3(-sin(th)*n,cos(th));
    }
  }
  z+=uLift;
  vec2 s=uRect.xy+p+uShake;
  vUv=aUv; vPos=vec3(s,z); vN=N; vTh=th;
  float D=uView.y*2.6; vec2 c=uView*.5; float k=D/(D-z);
  vec2 sp=c+(s-c)*k;
  gl_Position=vec4(sp.x/uView.x*2.-1.,1.-sp.y/uView.y*2.,-z/(uView.y*4.),1.);
}`;

export const pageFrag = /* glsl */ `#version 300 es
${common}
in vec2 vUv; in vec3 vPos; in vec3 vN; in float vTh;
uniform sampler2D uInk, uMat, uSeal;
uniform vec4 uRect;
uniform float uSeed;
uniform sampler2D uBInk, uBMat; // what is written on the back of this leaf, if anything
uniform float uHasBack, uBSeed;
float gSeed;
uniform float uCurl, uUnder, uR, uAlpha;
uniform vec3 uFold;
uniform vec4 uSealP;    // centre x,y (page px), radius, rotation
uniform vec3 uSealA;    // scale, opacity, has seal
uniform vec3 uWax;      // colour of the wax, linear
uniform float uPress;   // seconds since the seal landed
uniform vec4 uReveal;   // title rect, page px
uniform float uRevealT; // 0..1, quill progress
uniform float uGutter;  // open book: +1 the spine is at this page's left edge, -1 at its right
out vec4 o;

vec3 paperAlb(vec2 p,float verso){
  float s=gSeed+verso*7.;
  float stain=fbm(p/340.+s);
  float blot=fbm(p/90.+s*3.);
  float fibre=vnoise(p*vec2(.9,.11)+s)*.5+vnoise(p*vec2(.14,1.1)+s*2.)*.5;
  float follicle=smoothstep(.985,1.,vnoise(p*.21+s*5.))*.6+smoothstep(.993,1.,vnoise(p*.47+s));
  vec3 a=vec3(.80,.69,.50);                       // vellum, linear
  a*=.92+.10*stain-.04*smoothstep(.55,.8,blot);
  a*=.97+.05*fibre;
  a=mix(a,vec3(.48,.34,.20),follicle*.35);
  // fox marks and a darker, thumbed rim
  float fox=smoothstep(.73,.8,fbm(p/60.+s*9.));
  a=mix(a,a*vec3(.80,.62,.44),fox*.5);
  vec2 e=min(vUv,1.-vUv)*uRect.zw; float edge=min(e.x,e.y);
  a*=mix(.70,1.,smoothstep(0.,38.,edge+fbm(p/24.)*16.));
  return a;
}
vec3 paperN(vec2 p){
  float e=2.; float h0=fbm(p/180.+gSeed), hx=fbm((p+vec2(e,0))/180.+gSeed), hy=fbm((p+vec2(0,e))/180.+gSeed);
  float g0=vnoise(p*.35), gx=vnoise((p+vec2(e,0))*.35), gy=vnoise((p+vec2(0,e))*.35);
  vec2 g=vec2(hx-h0,hy-h0)*14.+vec2(gx-g0,gy-g0)*.18;
  return normalize(vec3(-g,1.));
}

void main(){
  vec2 p=vUv*uRect.zw;                  // page px, unwarped
  bool front=gl_FrontFacing;
  // the back of a turning leaf is the next facing page: same ink, gold and skin it will show once it lands
  bool lettered=front||uHasBack>.5;
  vec2 uv=front?vUv:vec2(1.-vUv.x,vUv.y);
  if(!front&&uHasBack>.5) p.x=uRect.z-p.x;
  gSeed=front?uSeed:(uHasBack>.5?uBSeed:uSeed);
  vec3 geoN=normalize(vN)*(front?1.:-1.);
  vec3 pn=paperN(p); if(!front&&uHasBack<.5) pn.xy=-pn.xy;
  // tilt the bumped normal into the curled frame
  vec3 t1=normalize(cross(vec3(0,1,0),geoN)+vec3(1e-4,0,0)); vec3 t2=cross(geoN,t1);
  vec3 N=normalize(t1*pn.x+t2*pn.y+geoN*pn.z);
  vec3 alb=paperAlb(p,lettered?0.:1.);
  vec4 inkF=texture(uInk,vUv), matF=texture(uMat,vUv), inkB=texture(uBInk,uv), matB=texture(uBMat,uv);
  vec4 ink=front?inkF:(uHasBack>.5?inkB:inkF);
  vec4 mat=front?matF:(uHasBack>.5?matB:matF);
  vec3 L; vec3 li=candle(vPos,N,L);
  li=max(li,CANDLE*1.25*uFlicker);   // the far corners stay legible: the candle is mood, not a reading lamp
  float spec=0.; vec3 col;

  // the title is written in as you watch
  float rev=1.;
  if(front&&uRevealT<1.&&p.x>uReveal.x-20.&&p.x<uReveal.x+uReveal.z+20.&&p.y>uReveal.y&&p.y<uReveal.y+uReveal.w){
    float x=(p.x-uReveal.x)/max(uReveal.z,1.); float j=(fbm(p/14.)-.5)*.10+(p.y-uReveal.y)/max(uReveal.w,1.)*.04;
    rev=smoothstep(uRevealT*1.12,uRevealT*1.12-.06,x+j);
  }

  if(lettered){
    float a=clamp(ink.a*1.25,0.,1.)*rev;   // fill in the antialiased edges: thin strokes read as ink, not as grey
    // iron-gall ink soaks into the skin: a faint halo and uneven density
    float haloF=textureLod(uInk,vUv,2.5).a, haloB=textureLod(uBInk,uv,2.5).a;
    float halo=(front?haloF:haloB)*rev;
    vec3 inkc=toLin(ink.rgb+1e-4)*(.85+.2*vnoise(p*.6));
    alb=mix(alb,alb*vec3(.86,.80,.72),clamp(halo-a,0.,1.)*.55);
    alb=mix(alb,inkc,a*.97);
    // ruled lines and pricking are already in the ink; gold is in the mat
    float g=mat.g*rev;
    if(g>.002){
      vec2 tx=1./vec2(textureSize(uMat,0));
      float h0=mat.r;
      float hx,hy;
      if(front){
        hx=textureLod(uMat,vUv+vec2(tx.x,0),0.).r-textureLod(uMat,vUv-vec2(tx.x,0),0.).r;
        hy=textureLod(uMat,vUv+vec2(0,tx.y),0.).r-textureLod(uMat,vUv-vec2(0,tx.y),0.).r;
      } else {
        hx=textureLod(uBMat,uv+vec2(tx.x,0),0.).r-textureLod(uBMat,uv-vec2(tx.x,0),0.).r;
        hy=textureLod(uBMat,uv+vec2(0,tx.y),0.).r-textureLod(uBMat,uv-vec2(0,tx.y),0.).r;
      }
      vec3 gn=normalize(vec3(-hx*.55,-hy*.55,1.));   // leaf is thin: a slight cushion, not a relief
      gn=normalize(t1*gn.x+t2*gn.y+geoN*gn.z);
      float crack=smoothstep(.0,.045,cells(p/9.5+gSeed));
      float burnish=vnoise(p*vec2(.05,.9)+gSeed)*.5+vnoise(p*.18)*.5;
      vec3 gold=vec3(1.0,.66,.22)*(.78+.32*burnish);
      vec3 V=normalize(vec3((uView*.5-vPos.xy)/length(uView)*.35,1.));
      vec3 H=normalize(L+V);
      float nh=max(dot(gn,H),0.);
      vec3 R=reflect(-V,gn);
      vec3 lg=min(li,vec3(1.1,.95,.8));   // leaf under a flame glows, it does not flare
      // the room, as gold sees it: dark panelling, a warm pool where the flame is
      float toward=max(dot(normalize(R.xy+1e-4),normalize(uLight.xy-vPos.xy)),0.);
      vec3 env=mix(vec3(.17,.105,.04),vec3(.42,.27,.11),toward*.6*smoothstep(-.2,.9,R.z));
      vec3 gl=gold*(env*.9+lg*(.16*max(dot(gn,L),0.)+.2*pow(nh,46.)+.12*pow(nh,9.)));
      // red bole shows through cracks and at the edges of the leaf
      vec3 bole=vec3(.36,.08,.04)*(li*max(dot(gn,L),0.)+FILL);
      gl=mix(bole,gl,crack*smoothstep(.15,.55,g)*smoothstep(.0,.1,h0+.05));
      vec3 base=alb*(li*max(dot(N,L),0.)+FILL);
      col=mix(base,gl,smoothstep(.0,.6,g));
    } else {
      col=alb*(li*max(dot(N,L),0.)*(.92+.08*fbm(p/8.))+FILL);
      col+=li*pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),24.)*.035;
    }
    // the quill's wet front glints
    if(front&&uRevealT<1.&&rev>.01&&rev<.99) col+=CANDLE*.25*(ink.a+mat.g)*rev*(1.-rev)*4.;
  } else {
    // the verso: the same skin, the ink of the recto showing faintly through
    float a=ink.a*.13+mat.g*.06;
    alb=mix(alb,alb*vec3(.55,.48,.42),a);
    col=alb*(li*max(dot(N,L),0.)+FILL);
  }

  // an open book sinks into its gutter
  if(uGutter!=0.&&(front||uHasBack>.5)){
    float gx=(uGutter>0.&&front)?p.x:uRect.z-p.x;
    col*=1.-.42*exp(-gx/(uRect.z*.05))-.10*exp(-gx/(uRect.z*.22));
  }
  // the turning page throws a soft shadow on the one beneath
  if(uUnder>0.){
    float u=dot(p,uFold.xy), d=u-uFold.z;
    float sh=d>0.?exp(-d/(uR*1.7))*.72:0.;
    col*=1.-sh*uUnder;
  }
  // the curl darkens in its hollow and brightens on its spine
  if(vTh>0.) col*=.86+.14*cos(vTh*1.0)+.25*pow(sin(vTh*.5),6.)*float(front);

  // the seal
  if(uSealA.z>.5&&front){
    float sc=uSealA.x; vec2 d=(p-uSealP.xy)/(uSealP.z*sc);
    float cr=cos(uSealP.w), sr=sin(uSealP.w); vec2 q=mat2(cr,-sr,sr,cr)*d;
    // shadow first, falling away from the candle, softer while it is still in the air
    vec2 lo=normalize(vPos.xy-uLight.xy)*(.07+.5*(sc-1.));
    vec2 qs=mat2(cr,-sr,sr,cr)*(d-lo)*mix(1.,.8,clamp(sc-1.,0.,1.));
    vec4 ss=textureLod(uSeal,qs*.5+.5,3.);
    float shadow=ss.g*smoothstep(1.,.75,length(qs))*mix(.55,.28,clamp(sc-1.,0.,1.))*uSealA.y;
    col*=1.-shadow;
    // the paper takes the blow
    if(uPress>0.){ float r=length(p-uSealP.xy)/uSealP.z; float ring=exp(-pow((r-1.-uPress*2.4)*3.,2.))*exp(-uPress*3.2); col*=1.-ring*.25; }
    // sampled outside the branch: inside it the mip level is undefined along the branch's edge,
    // which drew a faint dashed square round the seal
    vec4 s=texture(uSeal,clamp(q*.5+.5,0.,1.));
    if(abs(q.x)<.98&&abs(q.y)<.98){
      float m=s.g*uSealA.y;
      if(m>.002){
        vec2 tx=1./vec2(textureSize(uSeal,0));
        vec2 su=q*.5+.5;
        float hx=textureLod(uSeal,su+vec2(tx.x,0),0.).r-textureLod(uSeal,su-vec2(tx.x,0),0.).r;
        float hy=textureLod(uSeal,su+vec2(0,tx.y),0.).r-textureLod(uSeal,su-vec2(0,tx.y),0.).r;
        vec2 gg=mat2(cr,sr,-sr,cr)*vec2(hx,hy);
        vec3 wn=normalize(vec3(-gg*9.,1.));
        vec3 wl; vec3 wli=candle(vPos+vec3(0,0,8.*s.r),wn,wl);
        vec3 wax=uWax*(.85+.3*vnoise(p*.4));
        float nl=max(dot(wn,wl),0.);
        vec3 H=normalize(wl+vec3(0,0,1));
        vec3 wc=wax*(wli*(.35+.65*nl)+FILL*1.5)+wli*pow(max(dot(wn,H),0.),70.)*.55+wli*pow(max(dot(wn,H),0.),12.)*.05;
        wc+=uWax*.6*wli*.18*(1.-s.r);   // light caught inside the wax
        col=mix(col,wc,smoothstep(0.,.5,m));
      }
    }
  }
  o=vec4(finish(col)*uAlpha,uAlpha);
}`;
