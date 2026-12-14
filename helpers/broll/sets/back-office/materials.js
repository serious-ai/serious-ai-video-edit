// HDR linear light until the final lens pass. Material IDs live in room.js.
const shadowCode=`
uniform mat4 lightVP;
uniform sampler2D sunMap;
uniform vec3 sun;
vec3 shadowCoord(vec3 p){return (lightVP*vec4(p,1.)).xyz*.5+.5;}
float visible(vec3 p){return step(p.z,texture(sunMap,p.xy).r);}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`
const surfaceVS=`
attribute vec3 albedo, irradiance;
attribute vec2 finish;
varying vec3 P,N,A,E;
varying vec2 F,U;
varying float Z;
void main(){
 P=position;N=normal;A=albedo;E=irradiance;F=finish;U=uv;
 vec4 v=viewMatrix*vec4(position,1.);Z=-v.z;gl_Position=projectionMatrix*v;
}`
const surfaceFS=shadowCode+`
uniform sampler2D noiseTex;
varying vec3 P,N,A,E;
varying vec2 F,U;
varying float Z;
const vec3 sunshine=vec3(5.1,2.79,1.23);
float grainNoise(vec2 p){return texture(noiseTex,p/512.).r;}
float grit(vec2 p){return grainNoise(p)*.51+grainNoise(p*2.11)*.27+grainNoise(p*4.34)*.145+grainNoise(p*9.19)*.075;}
float rect(vec2 uv,vec2 c,vec2 d,float blur){
 vec2 s=abs(uv-c)-d*.5;
 return 1.-smoothstep(-blur,blur,max(s.x,s.y));
}
vec3 display(vec2 uv){
 vec3 base=vec3(.29,.44,.62);
 base=mix(base,vec3(.045,.105,.21),rect(uv,vec2(.5,.934),vec2(1.,.126),.021));
 base=mix(base,vec3(.089,.19,.31),rect(uv,vec2(.096,.41),vec2(.197,.89),.012));
 base=mix(base,vec3(.55,.65,.74),rect(uv,vec2(.594,.444),vec2(.737,.766),.015));
 for(int i=0;i<11;i++){
  float k=float(i);
  float y=.749-k*.059;
  base=mix(base,vec3(.24,.39,.52),rect(uv,vec2(.589,y),vec2(.67,.027),.019)*(.13+.33*mod(k,2.)));
  base=mix(base,vec3(.09,.19,.32),rect(uv,vec2(.394,y),vec2(.21+.075*sin(k*15.),.014),.018)*.59);
  base+=vec3(.125,.179,.19)*rect(uv,vec2(.087,y),vec2(.101,.014),.013);
 }
 return base*(.87+.1*uv.y);
}
float printGrid(vec2 u){
 float a=rect(u,vec2(.5,.5),vec2(.914,.89),.003);
 vec2 g=abs(fract((u-.05)*vec2(6.,23.))-.5);
 vec2 w=fwidth(u)*vec2(6.,23.);
 vec2 q=smoothstep(vec2(.492)-w*.5,vec2(.501)+w*.5,g);
 float lines=max(q.x,q.y)*a;
 lines+=rect(u,vec2(.5,.748),vec2(.908,.031),.003)*.44+rect(u,vec2(.5,.343),vec2(.908,.021),.002)*.4;
 return clamp(lines,0.,1.);
}
float sunVisibility(vec3 p,vec3 n){
 vec3 sc=shadowCoord(p+n*.00175+sun*.00032);
 float dist=max(.01,(p.x+2.43)*1.29);
 // Resolve contact detail at the centre. Far blockers subtend a larger
 // penumbra. Allow the low sun to spread over most of a gap on the far desk.
 float size=.031*(1.-exp(-pow(dist*.306,1.26)));
 float gap=(sc.z-texture(sunMap,sc.xy).r)*14.;
 if(gap>.003&&gap<.42)size=min(size,.0012+gap*.008);
 float sum=0.;
 vec3 R=normalize(cross(vec3(0.,1.,0.),sun)),B=cross(sun,R);
 vec2 slope=vec2(dot(n,R),dot(n,B))/max(.13,dot(n,sun))/14.;
 float phase=hash(gl_FragCoord.xy)*6.283185;
 vec2 offset=vec2(cos(phase),sin(phase));
 mat2 rot=mat2(-.73737,.67549,-.67549,-.73737);
 for(int j=0;j<48;j++){
  offset=rot*offset;
  vec2 q=offset*sqrt((float(j)+.5)/48.)*(size+.00085)/vec2(6.8,5.4);
  sum+=visible(sc+vec3(q,dot(q*vec2(6.8,5.4),slope)));
 }
 return sum/48.;
}
void main(){
 int id=int(F.y+.5);
 vec3 n=normalize(N),v=normalize(cameraPosition-P),base=A;
 vec3 an=abs(n);
 vec2 q=an.y>.60?P.xz:an.x>.60?P.zy:P.xy;
 float rough=F.x;
 float m=grit(q*14.)-.5, fine=grainNoise(q*813.)-.5, micro=grainNoise(q*2460.)-.5;
 vec2 bumps=texture(noiseTex,q*1.8).gb-.5;
 float diffuse=m*.044+fine*.043+micro*.048;
 float bump=.016;
 if(id==13){
  vec2 s=P.zy+v.zy*.77;
  float trees=grit(s*4.)+.18*grit(s*11.);
  float sky=smoothstep(1.1,2.4,P.y+trees*1.6-.81);
  vec3 col=mix(vec3(1.21,1.32,.73)*(.32+trees*trees*3.),vec3(4.8,4.36,3.71),sky);
  col+=vec3(13.,6.4,2.3)*pow(max(0.,dot(-v,sun)),24.);
  gl_FragColor=vec4(col,Z);return;
 }
 if(id==1||id==2){
  diffuse+=m*.131+fine*.105;
  bump=id==1?.024:.078;
  float chip=smoothstep(.74,.93,grainNoise(q*329.)+m*.4)*smoothstep(.5,.9,grainNoise(q*51.));
  if(id==1)base+=chip*.043;
 }
 if(id==2){
  // Orange-peel finish with overlapping roller passes and low rub marks.
  float stipple=grainNoise(q*384.+m*2.)-.5;
  float roller=grit(q*vec2(5.4,1.12))-.5;
  diffuse+=stipple*.20+roller*.095+.066*(grainNoise(q*90.)-.5);
  bumps+=vec2(stipple,grainNoise(q.yx*310.)-.5);
  float baseboard=1.-smoothstep(.17,.47,P.y);
  float atDesk=(1.-smoothstep(.014,.145,abs(P.y-.789)))*step(.95,an.z);
  vec2 streakUV=vec2(q.x*6.1,153.*q.y+2.7*roller+sin(q.x*6.)*1.4);
  float streak=smoothstep(.51,.89,grainNoise(streakUV))*smoothstep(.48,.79,grainNoise(q*9.7));
  float rub=(baseboard+atDesk)*streak;
  diffuse-=.59*rub;
  base+=vec3(.029,.023,.017)*atDesk*streak;
 }
 if(id==17){
  // Matte return wall. Two rotated, prefiltered noise fields avoid a regular
  // grid. Fade out the subpixel stipple as the projected footprint grows.
  vec2 pt=mat2(.8,.6,-.6,.8)*P.zy;
  vec2 dx=dFdx(pt),dy=dFdy(pt);
  float footprint=max(length(dx),length(dy));
  float coverage=1.-smoothstep(.0013,.0045,footprint);
  vec3 fleck=textureGrad(noiseTex,pt*1.44,dx*1.85,dy*1.85).rgb-.5;
  vec2 tintUV=mat2(.6,-.8,.8,.6)*pt*.193;
  float tint=texture(noiseTex,tintUV).b-.5;
  diffuse=.045*fleck.r*coverage+.014*tint+.019*m;
  bumps=fleck.gb*coverage;
  fine=fleck.r*coverage;
  bump=.014;
  float rub=1.-smoothstep(.14,.35,P.y);
  diffuse-=rub*.16*smoothstep(.5,.81,grainNoise(q*vec2(6.,107.)));
 }
 if(id==3){
  vec2 grain=vec2(q.x*3.,q.y*207.);
  // Vary pore spacing, direction and stain between veneer strips.
  float plank=floor(q.y*6.3);
  float shift=hash(vec2(plank,floor(P.x/1.8)));
  float figure=grit(q*vec2(1.71,9.8)+plank)-.5;
  grain.y+=grit(q*3.)*3.+sin(q.x*6.)*.87+figure*2.5+sin(q.x*2.+shift*16.)*3.3;
  diffuse+=.106*(shift-.5)+.133*figure+.078*sin(grain.y*.75);
  float pore=grainNoise(vec2(41.*q.x,grain.y*2.8));
  diffuse-=.19*smoothstep(.69,.93,pore);
  float line=grit(grain);
  diffuse+=.54*(line-.5)+.31*(grit(grain*vec2(.3,.13))-.5);
  rough+=.154*(line-.5)+.11*m;
  bump=.027;
  float scuff=smoothstep(.79,.91,grainNoise(vec2(12.*q.x+q.y*8.,q.y*1385.-q.x*94.)))*smoothstep(.48,.84,grainNoise(q*13.));
  base+=.075*scuff;
  if(abs(P.y-.733)<.022&&P.z< -1.074){
   float lip=1.-smoothstep(.004,.031,abs(P.z+1.078));
   float worn=lip*smoothstep(.14,.67,grainNoise(vec2(P.x*9.,2.))+.65*m);
   float catchLight=.38+.62*smoothstep(.19,.72,grainNoise(vec2(P.x*49.,P.y*530.)));
   base=mix(base,vec3(.56,.303,.123),.48*worn*catchLight);
   rough+=worn*.154;
  }
 }
 if(id==4||id==10||id==11){
  diffuse+=.36*m+.55*fine+.31*micro+.37*(grainNoise(q*291.)-.5);
  bump=.12;
  if(id==10){
   vec2 tile=(q+vec2(.16,.29))/.5;
   vec2 e=.5-abs(fract(tile)-.5);
   float seam=1.-smoothstep(.0008,.0034+fwidth(P.x)*.42,min(e.x,e.y)*.5);
   vec2 pile=mod(floor(tile.x)+floor(tile.y),2.)<.5?q:q.yx;
   float wear=1.-smoothstep(.19,.63,min(length(q-vec2(-1.08,-.20)),length(q-vec2(.57,-.48)))+.13*m);
   float fibres=grainNoise(pile*vec2(429.,91.))-.5;
   diffuse+=fibres*.31+.23*(hash(floor(tile))-.5)-.36*seam+.26*wear;
   rough-=wear*.21;
   base+=vec3(.013,.014,.016)*wear;
  }
  if(id==11){
   diffuse=diffuse*.48+.038*(grainNoise(q*vec2(317.,6.))-.5);
   diffuse-=.21*smoothstep(.61,.82,grainNoise(q*76.))*smoothstep(.67,.86,grainNoise(q*13.));
  }
 }
 if(id==5&&an.y<.7){
  diffuse+=.55*(grainNoise(vec2(q.x*12.,P.y*1420.))-.5)+.21*(grainNoise(vec2(q.x*3.,P.y*350.))-.5);
 }
 if(id==15&&n.z>.88){
  // Finger pad on the lower bezel by the controls. Mask tiny ridges at distance.
  vec2 pad=vec2((P.x-(P.x<0.?-1.014:.835))/.016,(P.y-.882)/.012);
  pad.x+=pad.y*.41;
  float arch=length(pad+vec2(.19,.37))*105.;
  float ridge=cos(arch)*(1.-smoothstep(1.,3.2,fwidth(arch)));
  float smudge=(1.-smoothstep(.45,1.25,length(pad)))*(.71+.22*ridge+fine*.29);
  rough+=.23*smudge;
  base+=vec3(.022,.021,.018)*smudge;
 }
 if(id==7)base*=mix(vec3(1),vec3(.81,.245,.213),printGrid(U));
 if(id==9){
  diffuse+=.53*fine+.17*m+.26*micro;
  bump=.15;
  base+=.022*pow(1.-max(0.,dot(n,v)),3.);
 }
 if(id==16){
  // Irregular warp and weft in the chair fabric. Mip filtering integrates
  // individual yarns at distance while the broader patches of nap remain.
  vec2 clothUV=mat2(.96,.28,-.28,.96)*q;
  float warp=grainNoise(clothUV*vec2(552.,111.))-.5;
  float weft=grainNoise(clothUV*vec2(123.,609.)+117.)-.5;
  float nap=grit(clothUV*vec2(39.,62.))-.5;
  diffuse+=.49*(warp+weft)+.31*nap+.15*m;
  bumps=vec2(warp,weft)+bumps*.39;
  bump=.21;
  float grazing=pow(1.-clamp(dot(v,n),0.,1.),2.3);
  base+=vec3(.026,.030,.036)*grazing*(1.+nap*.34);
 }
 float edge=1.-max(max(an.x,an.y),an.z);
 if(id==1||id==3||id==0)base+=.039*smoothstep(.05,.32,edge)*smoothstep(.32,.72,grainNoise(q*215.));
 base*=1.+diffuse;
 rough=clamp(rough+.104*fine+.083*m,.125,1.);
 n=normalize(n+bump*vec3(bumps.x,bumps.y,fine));
 float ndl=max(dot(n,sun),0.),ndv=max(.001,dot(v,n));
 float vis=ndl>.001?sunVisibility(P,normalize(N)):0.;
 vec3 bounce=E*vec3(.91,1.,1.17)+vec3(.011,.020,.036);
 if(id==17&&n.x<-.9){
  // Broad diffuse window return, strongest above the archive cabinet.
  vec2 offset=(P.zy-vec2(-.88,1.81))/vec2(1.18,.97);
  float soft=exp(-dot(offset,offset));
  bounce*=.72+.46*soft;
  bounce+=vec3(.035,.035,.032)*soft;
 }
 vec3 color=base*(bounce+sunshine*vis*ndl);
 // Specular lobe from the sun plus a rough reflection of the window
 vec3 h=normalize(v+sun);
 float alpha=rough*rough, a2=alpha*alpha, nh=max(dot(n,h),0.);
 float denom=nh*nh*(a2-1.)+1.;
 float D=a2/max(.000001,denom*denom);
 float k=(rough+1.)*(rough+1.)*.125;
 float masking=ndl/(ndl*(1.-k)+k)/(ndv*(1.-k)+k);
 vec3 f0=id==6?A*.76:vec3(id==16?.012:.037);
 vec3 fres=mix(f0,vec3(1),pow(1.-max(0.,dot(v,h)),5.));
 color+=sunshine*vis*min(vec3(6.),fres*D*masking*.25);
 vec3 refl=reflect(-v,n);
 float t=(-2.44-P.x)/min(-.001,refl.x);
 vec2 hit=P.zy+refl.zy*t;
 float blur=max(.021,t*alpha*.86);
 float win=rect(hit,vec2(0.,1.63),vec2(3.2,1.54),blur)*smoothstep(0.,.1,-refl.x);
 win*=1.-.36*exp(-blur*22.)*cos((hit.y-.94)*95.2);
 vec3 spec=mix(f0,vec3(1.),pow(1.-min(1.,ndv),5.));
 float occ=clamp(dot(E,vec3(3.1,2.7,2.2)),.065,1.);
 color+=spec*(vec3(1.25,1.54,1.95)*win/(1.+blur*1.6)+.049*max(0.,refl.y+.52))*occ;
 if(id==8){
  vec2 ui=P.x>0.?vec2(1.-U.x,U.y):U;
  color=display(ui)*(P.x>0.?vec3(.54,.69,.74):vec3(.78))+color*.13+spec*win*.72;
 }
 if(id==12)color+=vec3(.32,.216,.136);
 if(id==14)color=vec3(.23,1.44,.95);
 gl_FragColor=vec4(color,Z);
}`
const fullVS=`
varying vec2 u;
void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`
const atmosphereFS=shadowCode+`
varying vec2 u;
uniform sampler2D frame;
uniform mat4 viewWorld;
uniform vec2 sensor,px;
uniform float shaftGain;
// Sample two irregular concentrations of airborne dust in the window light.
// In coordinates on the blind, integrate along the view ray across each
// narrow slice. The shadow map clips all samples, including those behind props.
float shafts(vec3 eye,vec3 dir,float endAt,float side,float width,float jitter){
 float slope=sun.z/(-sun.x);
 float velocity=-dir.z-dir.x*slope;
 if(velocity<.15)return 0.;
 float mid=(eye.z+(eye.x+2.417)*slope-side)/velocity;
 if(mid<-.35||mid>endAt+.35)return 0.;
 vec3 c=eye+dir*mid;
 float travel=c.x+2.417;
 float apertureY=c.y+travel*sun.y/(-sun.x);
 float depthWidth=(width+.014*max(0.,travel))/velocity;
 float fade=smoothstep(.015,.19,travel)*(1.-smoothstep(.46,2.95,travel));
 if(fade<.001)return 0.;
 vec3 sc=shadowCoord(c),delta=shadowCoord(c+dir*depthWidth)-sc;
 float energy=0.;
 for(int j=0;j<20;j++){
  float f=2.*(float(j)+jitter)/20.-1.;
  float d=mid+f*depthWidth;
  float soft=smoothstep(.01,.09,endAt-d)*smoothstep(.08,.26,d);
  float offset=(fract(float(j)*.618034+jitter)-.5)*(.0013+.0028*travel);
  float light=visible(sc+delta*f+vec3(0.,offset,0.));
  energy+=soft*light*(1.-f*f);
 }
 // Patchy skylight picks out groups of open slats, with gaps between them.
 float a=(apertureY-(side< -1.?1.994:1.796))/.146;
 float b=(apertureY-(side< -1.?1.554:2.136))/.093;
 float envelope=.13+.93*exp(-a*a)+.59*exp(-b*b);
 return energy*.075*fade*envelope;
}
vec3 world(vec2 uv,float d){return (viewWorld*vec4((uv*2.-1.)*sensor*d,-d,1.)).xyz;}
void main(){
 vec4 sample0=texture(frame,u);
 float z=sample0.a;
 vec3 ray=world(u,1.)-viewWorld[3].xyz;
 vec3 p=viewWorld[3].xyz+ray*z;
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 // Half-float depth steps can repeat across the oblique wall. Its plane is
 // known exactly, so only nearby protrusions should occlude it.
 bool onReturn=ray.x>0.&&abs(p.x-2.5)<.0035;
 if(onReturn){p.x=2.5;n=vec3(-1.,0.,0.);}
 float rnd=hash(gl_FragCoord.xy);
 vec2 disc=vec2(cos(rnd*6.28),sin(rnd*6.28));
 float ao=0.;
 for(int i=0;i<16;i++){
  float s=(float(i)+.5)/16.;
  vec2 uv=u+disc*(s*s*.075/max(.2,z))/sensor;
  vec3 off=world(uv,texture(frame,uv).a)-p;
  float d=length(off);
  float rise=dot(off,n)-(onReturn?.0035:0.);
  ao+=max(0.,rise/max(.0001,d)-.119)*(1.-smoothstep(.015,.17,d));
  disc=mat2(-.73737,.67549,-.67549,-.73737)*disc;
 }
 vec3 mist=vec3(.0015,.0026,.0051);
 vec3 start=shadowCoord(viewWorld[3].xyz);
 vec3 span=shadowCoord(p)-start;
 float beam=0.;
 for(int i=0;i<64;i++)beam+=visible(start+span*((float(i)+rnd)/64.));
 vec3 dir=normalize(ray);
 float facing=max(0.,dot(dir,sun));
 float phase=.47+pow(facing,5.)*4.3;
 mist+=vec3(.023,.013,.005)*beam/64.*phase;
 float dist=length(ray)*z;
 vec3 eye=viewWorld[3].xyz;
 float rays=shafts(eye,dir,dist,-1.307,.049,rnd)+.88*shafts(eye,dir,dist,-.452,.061,1.-rnd);
 vec3 scatter=vec3(.102,.056,.022)*shaftGain*rays;
 gl_FragColor=vec4(sample0.rgb*(1.-min(.56,ao*.092))*exp(-.014*dist)+mist*dist+scatter,z);
}`
const blurFS=`
varying vec2 u;uniform sampler2D inputImage;uniform vec2 strideUV;
void main(){
 vec3 l=vec3(0);float wt=0.;
 for(int i=-8;i<=8;i++){
  float x=float(i);float w=exp(-.047*x*x);
  vec3 c=texture(inputImage,u+x*strideUV).rgb;
  if(strideUV.x>0.)c=max(vec3(0),min(c,vec3(5.))-.48);
  l+=c*w;wt+=w;
 }
 gl_FragColor=vec4(l/wt,1.);
}`
const lensFS=shadowCode+`
varying vec2 u;uniform sampler2D beauty,halo;
uniform vec2 px;
uniform float focus,aperture,exposure;
float coc(float z){return min(.023,aperture*abs(1./max(.07,z)-1./focus));}
vec3 film(vec3 x){
 x=max(vec3(0.),x);
 return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
 vec2 q=u-.5;vec2 uv=u+q*dot(q,q)*.014;
 vec4 c=texture(beauty,uv);
 float rad=coc(c.a);
 vec3 sum=c.rgb;float w=1.;
 float r=hash(gl_FragCoord.xy)*6.283185;
 vec2 dir=vec2(cos(r),sin(r));
 for(int i=0;i<40;i++){
  float s=sqrt((float(i)+.5)/40.);
  float radius=s*max(px.y*.62,rad);
  vec4 tap=texture(beauty,uv+dir*vec2(px.x/px.y,1.)*radius);
  float blur=coc(tap.a);
  float wt=tap.a>c.a+.038?1.:smoothstep(radius-px.y*1.3,radius+px.y*.6,blur);
  wt*=1.+min(1.,dot(tap.rgb,vec3(.2,.46,.08)));
  sum+=tap.rgb*wt;w+=wt;
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 vec3 col=sum/w;
 col+=texture(halo,uv).rgb*vec3(.12,.096,.079);
 col*=exposure*(1.-.71*dot(q,q));
 col=film(col);
 col=mix(col,vec3(dot(col,vec3(.24,.67,.09))),.082);
 col=pow(col,vec3(.4545));
 float grain=(hash(gl_FragCoord.xy+73.41)+hash(gl_FragCoord.yx-.12)-1.)*.026;
 gl_FragColor=vec4(.018+.977*col+grain,1.);
}`
const dustVS=shadowCode+`
uniform float clockTime,height,shaftGain;
varying float dustLight,z;
void main(){
 float seed=hash(position.xy);
 vec3 p=position+vec3(.02*sin(seed*182.+clockTime*.84)+clockTime*.007,
  .022*cos(seed*13.+clockTime*.9)-.007*clockTime,.028*cos(seed*26.+clockTime*.6));
 vec4 mv=viewMatrix*vec4(p,1.);z=-mv.z;
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp((.00155+seed*seed*.0039)*height/max(.2,z),1.25,8.);
 vec3 c=shadowCoord(p);
 float lit=0.;
 for(int i=-1;i<=1;i++)lit+=visible(c+vec3(0.,float(i)*.00059,0.));
 float source=p.z+(p.x+2.417)*sun.z/(-sun.x);
 float inRay=1.-smoothstep(.049,.19,min(abs(source+1.307),abs(source+.452)));
 dustLight=(.021+.87*pow(seed,5.))*lit/3.*smoothstep(.21,.81,z)*(.65+1.5*inRay)*shaftGain;
}`
const dustFS=`
uniform sampler2D frame;
uniform vec2 px;
varying float dustLight,z;
void main(){
 float d=texture(frame,gl_FragCoord.xy*px).a;
 vec2 q=gl_PointCoord*2.-1.;
 float falloff=max(0.,1.-dot(q,q));
 gl_FragColor=vec4(vec3(1.,.71,.38)*falloff*falloff*dustLight*smoothstep(0.,.04,d-z),0.);
}`
