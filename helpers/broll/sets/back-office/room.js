// Metres, Y up. Local +Z is the front of a desk. Shared by browser and baker.
function office(T,clearAisle=false) {
 const root=new T.Group(), V=T.Vector3, pi=Math.PI
 let seed=3121
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296), r=(a,b)=>a+(b-a)*rand(), pick=a=>a[Math.floor(rand()*a.length)]
 const mat=(hex,rough=.55,kind=0)=>({rgb:new T.Color(hex),rough,kind})
 const ink=mat(0x20232a,.43), soft=mat(0x343639,.57), rubber=mat(0x131518,.69), graphite=mat(0x41454a,.45), metal=mat(0xbdb6aa,.24,6), steel=mat(0x676967,.32,6), navy=mat(0x182e4c,.39,1), navyWall=mat(0x233854,.87,2), plaster=mat(0xb3ada2,.84,2), white=mat(0xeae6d9), trim=mat(0xd7d2bf,.37), oak=mat(0x966444,.36,3), walnut=mat(0x663f2b,.45,3), orange=mat(0xff5a1f,.23), cork=mat(0xad7a52,.8,4), paper=mat(0xe6e5da,.7), stack=mat(0xd6cec0,.78,5), manila=mat(0xd6b278,.68), form=mat(0xf1efe6,.67,7), screen=mat(0x7996aa,.22,8), linen=mat(0x373b40,.85,9), carpet=mat(0x605d57,.98,10), card=mat(0xc2ad8b,.8,11), blind=mat(0xe9dec9,.42,12), outside=mat(0xffffff,1,13), led=mat(0x7eecc8,.4,14), memo=mat(0xffde86), ceramic=mat(0xd4d2c5,.19)
 function put(parent,o,x,y,z,ry=0,rx=0,rz=0){parent.add(o);o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');return o}
 function group(p,...a){return put(p,new T.Group(),...a)}
 function add(p,m,geo,...a){let o=new T.Mesh(geo,null);o.userData=m;return put(p,o,...a)}
 // Even planar spacing for irradiance, extra rings for rounded highlights
 function box(p,m,x,y,z,w,h,d,b=0,ry=0,rx=0,rz=0,step=0){
  b=Math.min(b,w*.49,h*.49,d*.49)
  let size=[w,h,d],seg=size.map(v=>Math.max(1,Math.ceil((v-2*b)/(step||(v>2.8?.043:v>.12?.027:.06))))+(b?2:0))
  let geo=new T.BoxGeometry(w,h,d,...seg), {position:P,normal:N}=geo.attributes
  if(b){
   let v=new V(),n=new V()
   for(let i=0;i<P.count;i++){
    let a=[P.getX(i),P.getY(i),P.getZ(i)]
    for(let j=0;j<3;j++){
     let k=Math.round((a[j]/size[j]+.5)*seg[j])
     v.setComponent(j,((Math.max(1,Math.min(k,seg[j]-1))-1)/(seg[j]-2)-.5)*(size[j]-2*b))
     n.setComponent(j,k===0?-1:k===seg[j]?1:0)
    }
    n.normalize();v.addScaledVector(n,b);P.setXYZ(i,v.x,v.y,v.z);N.setXYZ(i,n.x,n.y,n.z)
   }
  }
  return add(p,m,geo,x,y,z,ry,rx,rz)
 }
 // Deform the actual surface so silhouettes, solar shadows and the bake agree.
 function bend(mesh,displace){
  const geo=mesh.geometry, a=geo.attributes.position
  for(let i=0;i<a.count;i++)a.setXYZ(i,...displace(a.getX(i),a.getY(i),a.getZ(i)))
  geo.computeVertexNormals()
  return mesh
 }
 const cyl=(p,m,x,y,z,rad,h,rx=0,rz=0,n=24,bottom=rad)=>add(p,m,new T.CylinderGeometry(rad,bottom,h,n,Math.max(1,Math.ceil(h/.055))),x,y,z,0,rx,rz)
 function ell(p,m,x,y,z,a,b,c,rx=0){let g=new T.SphereGeometry(1,24,14);g.scale(a,b,c);return add(p,m,g,x,y,z,0,rx)}
 const tube=(p,m,pts,rad,num=24,sides=7)=>add(p,m,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),num,rad,sides,false),0,0,0)
 const ring=(p,m,x,y,z,rad,t,rx=0,ry=0)=>add(p,m,new T.TorusGeometry(rad,t,8,36),x,y,z,ry,rx)
 function wall(m,x,y,z,w,h,d){box(root,m,x,y,z,w,h,d,0,0,0,0,.043)}
 wall(carpet,0,-.04,.1,5,.08,4.2);wall(navyWall,0,1.35,-2.05,5,2.7,.1)
 wall(plaster,0,1.35,2.25,5,2.7,.1);wall(mat(0xb3ada2,.95,17),2.55,1.35,.1,.1,2.7,4.2)
 wall(plaster,-2.55,.43,.1,.1,.86,4.2);wall(plaster,-2.55,2.55,.1,.1,.3,4.2)
 for(let z of [-1.8,1.9])wall(plaster,-2.55,1.63,z,.1,1.54,z<0?.4:.6)
 wall(plaster,0,2.74,.1,5,.08,4.2)
 for(let i=-4;i<=4;i++)box(root,trim,i*.6,2.692,.1,.021,.014,4.2)
 for(let i=-3;i<=3;i++)box(root,trim,0,2.692,.1+i*.6,5,.014,.021)
 for(let x of [-1.5,.9]){
  box(root,trim,x,2.677,.1,.593,.034,1.2)
  box(root,mat(0xaaa99e),x,2.656,.1,.54,.01,1.14)
 }
 for(let s of [-1,1]){
  box(root,soft,2.491*s,.052,.1,.018,.104,4.2,.003)
  box(root,soft,0,.052,.1+2.091*s,5,.104,.018,.003)
 }
 // Recessed pair of venetians, tapes, cords and steel window sash
 box(root,outside,-2.68,1.64,0,.01,1.8,3.6,0,0,0,0,1)
 for(let z of [-1.58,0,1.58]){
  box(root,trim,-2.54,1.63,z,.139,1.54,.07,.003)
  box(root,steel,-2.51,1.63,z,.075,1.53,.084,.002)
 }
 for(let y of [.87,2.39])box(root,trim,-2.48,y,0,.245,.05,3.32,.004)
 box(root,trim,-2.53,1.65,0,.073,.042,3.2,.002)
 for(let s of [-1,1]){
  let g=group(root,-2.417,0,s*.8)
  box(g,trim,0,2.355,0,.076,.077,1.58,.005)
  for(let i=0;i<21;i++){
   const sag=r(.002,.007),twist=r(-.068,.068),skew=r(-.003,.003)
   const angle=.196+r(-.047,.047)+(i===8&&s<0?.103:0)
   let slat=box(g,blind,0,2.292-i*.066+r(-.0023,.0023),0,.061,.0015,1.576,0,0,0,angle,.026)
   bend(slat,(x,y,z)=>{
    const bow=-sag*Math.max(0,1-(z/.602)**2)
    const kink=(i===5||i===14)?.005*Math.exp(-((z+.373)**2)/.018):0
    return [x,y+skew*z+bow+x*z*twist+.0017*(1-(x/.0305)**2)+kink,z]
   })
  }
  box(g,trim,0,.928,0,.062,.02,1.57,.003)
  for(let z of [-.601,.601])for(let x of [-.032,.032])box(g,trim,x,1.63,z,.0014,1.42,.009)
  for(let j=0;j<2;j++){let h=1.03+j*.09;cyl(g,white,.041,2.33-h/2,.716+.013*j,.0015,h,0,0,6);cyl(g,trim,.041,2.33-h,.716+.013*j,.006,.037,0,0,10,.009)}
 }
 function drawers(p,x,h,n,w,d){
  const a=group(p,x,0,0)
  box(a,navy,0,h/2,0,w,h,d,.006)
  box(a,rubber,0,.039,0,w-.025,.078,d-.02,.004)
  let dh=(h-.091)/n
  for(let i=0;i<n;i++){
   let y=h-(i+.5)*dh-.01,z=d/2
   box(a,navy,0,y,z+.006,w-.017,dh-.005,.024,.004)
   let handle=y+dh*.17
   box(a,metal,0,handle,z+.02,.113,.046,.006,.002)
   box(a,ink,0,handle,z+.024,.101,.034,.002)
   box(a,paper,0,handle,z+.025,.091,.027,.001,0,0,0,r(-.04,.04))
   tube(a,metal,[[-.062,y-.025,z+.019],[-.058,y-.025,z+.049],[.058,y-.025,z+.049],[.062,y-.025,z+.019]],.006,14)
  }
  cyl(a,metal,w*.39,h-.052,d/2+.021,.012,.009,pi/2);box(a,ink,w*.39,h-.052,d/2+.026,.002,.013,.002)
 }
 // Exposed pages curl up at the unsupported corners. Thickness is in metres.
 function leaf(p,m,x,y,z,ry=0,curl=.003,w=.216,d=.279){
  const sign=rand()>.5?1:-1
  bend(box(p,m,x,y,z,w,.00038,d,0,ry,0,0,.018),(u,v,t)=>{
   const tip=Math.max(0,sign*u/w+t/d-.42)/.58
   return [u,v+curl*tip*tip+.00038*(.5+.5*Math.sin(39*u+24*t)),t]
  })
 }
 function files(p,x,y,z,angle,h=.061,hang=false){
  const f=group(p,x,y,z,angle)
  const count=h>.08?6:h<.044?3:4
  const weights=Array.from({length:count},()=>r(.35,1.8)),total=weights.reduce((a,b)=>a+b)
  let k=0
  for(let i=0;i<count;i++){
   const t=h*weights[i]/total, cover=pick([manila,card,mat(0xc9b28b,.72),mat(0xc0aa83,.81)])
   let q=group(f,r(-.014,.014),k,r(-.016,.016),r(-.145,.145))
   box(q,cover,0,.0005,0,.243,.001,.312)
   box(q,cover,r(-.071,.071),.0005,-.156,.078,.001,.022)
   const blocks=2+Math.floor(rand()*3)
   for(let j=0;j<blocks;j++){
    const dh=t/blocks
    box(q,stack,r(-.003,.003),.001+(j+.5)*dh,r(-.006,.008),.216,dh,.279,0,r(-.029,.029))
   }
   k+=t+.001
   if(i<count-1){
    box(q,cover,r(-.004,.005),t+.00145,0,.242,.0009,.31,0,r(-.026,.026))
    k+=.0009
   }else{
    leaf(q,paper,.006,t+.00125,.008,.044,.001)
    leaf(q,form,-.002,t+.0028,-.003,-.052,.006)
    k+=.003
   }
  }
  if(hang){
   // The projecting lip bends down over the front of the pile.
   const flap=group(f,.019,k+.003,.078,-.109)
   for(let j of [0,1]){
    bend(box(flap,manila,0,j*.0011,0,.241,.00074,.309,0,0,0,0,.011),(u,v,t)=>{
     const out=Math.max(0,t-.090+.14*u)
     return [u,v-4.1*out*out+.0014*Math.cos(20*u),t-1.37*out*out]
    })
   }
   box(flap,manila,-.061,.0009,-.159,.079,.001,.021)
   leaf(flap,form,.004,.004,-.044,.051,.004)
  }
  return k
 }
 function monitor(p,x,z,angle){
  let g=group(p,x,0,z,angle)
  box(g,ink,0,.012,.026,.236,.023,.176,.009)
  box(g,soft,0,.167,-.018,.066,.328,.055,.01)
  box(g,ink,0,.272,.009,.181,.137,.085,.031)
  let a=group(g,0,.284,.064,0,-.082)
  box(a,mat(0x20232a,.43,15),0,0,0,.546,.329,.037,.006)
  box(a,rubber,0,.004,.019,.526,.303,.003,.001)
  box(a,screen,0,.004,.021,.516,.291,.001)
  box(a,led,.241,-.155,.019,.006,.0018,.002)
  for(let i=0;i<5;i++)box(a,soft,.15+i*.016,-.164,.007,.009,.003,.008,.001)
  for(let i=0;i<2;i++)tube(g,rubber,[[.055,.19,0],[.106,.045,-.05],[.13,.004,-.09],[.26+i*.022,.004,-.124],[.3+i*.025,-.17,-.143]],.0035)
 }
 function keys(p,x,z,ang){
  let g=group(p,x,.014,z,ang,.055)
  box(g,ink,0,0,0,.443,.018,.146,.006)
  for(let i=0;i<6;i++)for(let j=0;j<22;j++){
   if((i===5&&j>=3&&j<=8)||(i===0&&[1,6,11,17].includes(j))||(i===3&&j>=15&&j<=17)||(i===4&&[15,17].includes(j)))continue
   let space=i===5&&j===2
   box(g,rand()<.13?graphite:soft,-.201+j*.0191+(space?.0573:0),.012,-.055+i*.021+(i>0?.006:0),space?.131:.0168,.01,.016,.0017)
  }
  box(p,linen,x+.336,.0019,z-.012,.192,.0038,.171,.001,.04)
  ell(p,ink,x+.325,.009,z,.034,.024,.055);ell(p,graphite,x+.325,.015,z-.007,.032,.02,.046)
  cyl(p,rubber,x+.325,.034,z-.023,.006,.006,0,pi/2)
  for(let j of [0,1])tube(p,rubber,[[x+j*.325,.014,z-.055],[x+.03+j*.275,.003,z-.14],[x+.193+j*.026,.003,-.19],[x+.19+j*.047,.003,-.36],[x+.2+j*.04,-.265,-.397]],.0022)
 }
 function mug(p,x,y,z,m,ang){
  let g=group(p,x,y,z,ang)
  let curve=[[0,0],[.03,0],[.037,.003],[.04,.01],[.043,.097],[.042,.1],[.04,.101],[.038,.099],[.036,.02],[0,.014]]
  add(g,m,new T.LatheGeometry(curve.map(a=>new T.Vector2(...a)),48),0,0,0)
  tube(g,m,[[.039,.081,0],[.065,.08,0],[.072,.062,0],[.065,.039,0],[.039,.024,0]],.006,28,10)
  cyl(g,mat(0x291911,.13),0,.073,0,.038,.001)
 }
 function phone(p,x,z,ry){
  let g=group(p,x,.048,z,ry,.298)
  box(g,ink,0,0,0,.223,.035,.208,.011)
  box(g,soft,.023,.018,0,.155,.007,.193,.003)
  box(g,rubber,.022,.023,-.051,.115,.005,.065,.002)
  box(g,mat(0x6f8176,.28),.022,.026,-.052,.1,.002,.048)
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)box(g,j<3?trim:graphite,-.034+j*.022+(j>=3?.008:0),.025,.007+i*.021,.017,.008,.013,.002)
  for(let s of [-1,1])ell(g,rubber,-.078,.044,s*.076,.034,.024,.032)
  tube(g,ink,[[-.078,.057,-.083],[-.078,.074,-.067],[-.078,.079,.057],[-.078,.06,.087]],.019,22,14)
  let pts=[]
  for(let i=0;i<225;i++){let a=i/224*pi;pts.push([-.079-.129*Math.sin(a/2)+.006*Math.cos(i),.044-.075*Math.sin(a/2)+.006*Math.sin(i),.09+.048*Math.sin(a)-.145*a/pi])}
  tube(g,rubber,pts,.0019,240,5)
  box(p,ink,x,.034,z-.064,.18,.066,.051,.006,ry)
 }
 function binder(p,x,y,z,m,rot=0){
  let g=group(p,x,y,z,0,0,rot)
  box(g,stack,0,.154,0,.064,.303,.251)
  for(let s of [-1,1])box(g,m,s*.035,.16,0,.004,.32,.266,.001)
  box(g,m,0,.16,.132,.074,.32,.007,.003)
  box(g,paper,0,.217,.136,.05,.141,.001,0,0,0,.016*Math.sin(x*93))
  cyl(g,ink,0,.063,.136,.013,.002,pi/2)
  ring(g,metal,0,.063,.138,.013,.0018)
 }
 function pens(p,x,z){
  cyl(p,graphite,x,.049,z,.04,.098);cyl(p,rubber,x,.099,z,.037,.002)
  for(let i=-2;i<3;i++){let m=pick([navy,steel,ink,manila]);let g=group(p,x+i*.012,.09,z+r(-.017,.017),0,r(-.28,.28),-i*.157)
   cyl(g,m,0,.014,0,.004,.115,0,0,9);cyl(g,metal,0,.06,0,.0043,.003,0,0,9)}
 }
 const deskX=[-1.162,.644]
 for(let i of [0,1]){
  let g=group(root,deskX[i],0,-1.495),d=group(g,0,.754,0)
  box(g,oak,0,.733,0,1.8,.042,.834,.006)
  box(g,walnut,0,.716,.416,1.789,.006,.003,.001)
  for(let s of [-1,1])box(g,walnut,.864*s,.356,0,.037,.712,.772,.004)
  box(g,walnut,0,.457,-.345,1.717,.454,.024)
  drawers(g,i?.621:-.621,.702,3,.426,.72)
  monitor(d,i?.032:-.062,-.208,i?-.2:.158)
  keys(d,i?.016:-.051,.274,i?-.086:.024)
  files(d,i?.612:.666,0,.164,i?-.2:.071,i?.061:.094,!i)
  files(d,i?-.583:-.68,0,-.191,-.12,.042)
  if(!i){
   phone(d,-.559,.142,.31);mug(d,.451,0,.316,orange,-1.14)
   pens(d,.388,-.208)
   binder(d,.523,.002,-.192,navy,-.056)
   binder(d,.619,0,-.214,graphite)
   binder(d,.7,0,-.201,navy)
   leaf(d,paper,-.327,.0003,.246,-.102,.003)
   leaf(d,form,-.339,.0011,.277,.158,.004)
   leaf(d,paper,.373,.0004,-.004,-.26,.004,.126,.152)
   cyl(d,ink,-.368,.006,.271,.005,.143,pi/2,-.43)
  }else{
   mug(d,-.359,0,.158,ceramic,2.82);pens(d,-.341,-.197);phone(d,.541,-.164,-.29)
   files(d,-.657,0,.176,-.119,.029)
   leaf(d,form,-.423,.0004,.291,.17,.006,.148,.18)
  }
  for(let j of [0,1])tube(g,rubber,[[.31,.69,-.376],[.16,.12,-.398],[-.23,.022,-.351],[-.31,.006,-.114+j*.028],[-.46,.008,-.08],[-.51,.046,-.319]],.004)
 }
 // Upholstery follows a shallow compression profile. Transform the smooth
 // bevel normals with the same displacement, keeping the cushion edge soft.
 const cloth=mat(0x393e45,.94,16), welt=mat(0x21252a,.96,16)
 function cushion(mesh,amount,back=false){
  const {position:p,normal:n}=mesh.geometry.attributes
  const e=.0001
  for(let i=0;i<p.count;i++){
   let u=p.getX(i),v=back?p.getY(i):p.getZ(i),h=back?p.getZ(i):p.getY(i)
   const du=(amount(u+e,v)-amount(u-e,v))/(2*e)
   const dv=(amount(u,v+e)-amount(u,v-e))/(2*e)
   const normal=new V().fromBufferAttribute(n,i)
   const scale=back?normal.z:normal.y
   normal.x-=scale*du
   if(back){normal.y-=scale*dv;p.setZ(i,h+amount(u,v))}
   else {normal.z-=scale*dv;p.setY(i,h+amount(u,v))}
   normal.normalize();n.setXYZ(i,normal.x,normal.y,normal.z)
  }
 }
 // A continuous fabric-covered cord inset just into the centre of the bevel.
 function piping(parent,a,b,radius,point){
  const path=[]
  for(let i=0;i<4;i++){
   const sx=i===0||i===3?1:-1,sy=i<2?1:-1
   for(let k=0;k<=2;k++){
    const t=(i+k*.5)*pi/2
    let u=sx*(a-radius)+radius*Math.cos(t), v=sy*(b-radius)+radius*Math.sin(t)
    if(!k){
     const px=i%2? -u:u,py=i%2?v:-v
     for(let j=1;j<14;j++)path.push(point(px+(u-px)*j/14,py+(v-py)*j/14))
    }
    path.push(point(u,v))
   }
  }
  const curve=new T.CatmullRomCurve3(path.map(a=>new V(...a)),true)
  add(parent,welt,new T.TubeGeometry(curve,192,.00215,7,true),0,0,0)
 }
 function chair(x,z,ang){
  const g=group(root,x,0,z,ang)
  cyl(g,steel,0,.231,0,.027,.32);cyl(g,rubber,0,.328,0,.044,.16)
  for(let i=0;i<5;i++){
   let s=group(g,0,0,0,i*pi*.4)
   box(s,ink,0,.103,.164,.053,.04,.321,.013,0,.126)
   cyl(s,rubber,0,.063,.305,.012,.037)
   for(let sign of [-1,1]){cyl(s,rubber,sign*.014,.031,.314,.031,.021,0,pi/2);cyl(s,soft,sign*.025,.031,.314,.018,.003,0,pi/2)}
  }
  box(g,ink,0,.394,0,.326,.056,.321,.022)
  const seat=(u,v)=>-.014*Math.exp(-((u/.146)**2+((v-.042)/.137)**2))
    -.003*Math.exp(-(((Math.abs(u)-.086)/.052)**2+((v+.014)/.126)**2))
  cushion(box(g,cloth,0,.451,0,.5,.096,.472,.046,0,0,0,.012),seat)
  piping(g,.25,.236,.046,(u,v)=>[u,.451+seat(u,v),v])
  for(let s of [-1,1]){
   tube(g,ink,[[s*.19,.411,.048],[s*.26,.43,.048],[s*.276,.481,.048],[s*.282,.64,.048]],.019)
   box(g,soft,s*.281,.657,.02,.067,.041,.251,.019)
  }
  tube(g,ink,[[0,.388,.118],[0,.395,.245],[0,.473,.292],[0,.72,.327]],.029)
  let b=group(g,0,.739,.248,0,.156)
  const lumbar=(u,v)=>-.014*(u/.24)**2-.007*Math.exp(-(((v+.118)/.087)**2))
  cushion(box(b,mat(0x2d3239,.94,16),0,0,.033,.479,.538,.073,.036,0,0,0,.016),lumbar,true)
  cushion(box(b,cloth,0,0,-.009,.466,.524,.087,.043,0,0,0,.013),lumbar,true)
  piping(b,.2395,.269,.036,(u,v)=>[u,v,.033+lumbar(u,v)])
  for(let s of [-1,1]){
   ell(b,cloth,.188*s,-.034,-.058,.05,.218,.046)
   const seam=[]
   for(let j=0;j<=16;j++){
    const y=-.210+j*.026,x=s*(.144+.008*Math.sin(y*10.))
    seam.push([x,y,-.052+lumbar(x,y)])
   }
   tube(b,welt,seam,.0016,38)
  }
  box(b,graphite,0,-.12,.079,.088,.245,.031,.015)
  tube(g,ink,[[.068,.402,.049],[.249,.361,.077],[.273,.362,.078]],.006);ell(g,ink,.272,.362,.078,.027,.012,.015)
 }
 // Roll the chairs behind the lens for the fourth still only.
 chair(-1.07,clearAisle?1.21:-.288,-.56)
 chair(.573,clearAisle?1.05:-.637,.31)
 // Archive cartons. Keep load-bearing lids nearly level under the next box.
 function banker(p,x,y,z,ang,w,d,h,variant,loaded=false){
  const g=group(p,x,y,z,ang)
  const body=mat([0xae936e,0xd3c5a9,0xb9a585,0xc2ae88,0xb7a078,0xb4a186][variant],.82,11)
  const lid=mat([0xc3ab85,0xd9ceb6,0xb19c7e,0xc9b897,0xc2ad8b,0xbca781][variant],.77,11)
  const lh=[.052,.039,.046,.062,.048,.042][variant]
  box(g,body,0,(h-.014)/2,0,w,h-.014,d,.003)
  const rim=group(g,r(-.003,.003),h-lh/2,r(-.003,.003),r(-.023,.023),loaded?0:r(-.025,.025),loaded?0:r(-.025,.025))
  const dip=loaded?.001:r(.003,.008)
  bend(box(rim,lid,0,0,0,w+.016,lh,d+.017,.002),(u,v,t)=>{
   const bend=dip*(1-(u*2/w)**2)*(.69+.31*Math.sin(9*t))
   return [u,v-bend,t]
  })
  for(let sign of [-1,1]){
   // Recessed grips and folded flap seams on the short and long ends.
   box(g,rubber,0,h*.672,(d/2+.0007)*sign,.097,.026,.002,.0009)
   box(g,mat(0x78654a),0,h*.672+.008,(d/2+.002)*sign,.091,.006,.003)
   box(g,ink,(w/2+.0007)*sign,h*.668,0,.002,.024,.087,.0009)
   box(g,mat(0x866e50),sign*(w/2+.0004),h*.385,-d*.36,.001,.68*h,.0016)
  }
  const tag=variant%3===1?group(g,-w/2-.001,h*.348,d*.056,-pi/2):group(g,w*[.16,0,-.18,.02,-.12,.128][variant],h*(.305+.048*(variant%3)),d/2+.001)
  box(tag,variant===3?manila:paper,0,0,0,r(.109,.169),r(.05,.081),.001,0,0,0,r(-.089,.079))
  if(variant===1||variant===2||variant===4){
   const tape=mat(0xa48a60,.39,11)
   bend(box(rim,tape,-w*.28,lh/2+.0003,0,.045,.0007,d+.016),(u,v,t)=>
    [u,v-dip*(1-((u-w*.28)*2/w)**2)*(.69+.31*Math.sin(9*t)),t])
   box(rim,tape,-w*.28,-.006,d/2+.009,.045,lh+.012,.0007)
  }
  return h
 }
 let cabinet=group(root,2.021,0,-1.538)
 drawers(cabinet,0,1.342,4,.739,.753)
 let baseHeight=banker(cabinet,-.084,1.342,.084,-.077,.458,.361,.286,0,true)
 banker(cabinet,-.102,1.342+baseHeight,.111,.152,.357,.312,.239,1)
 baseHeight=banker(root,1.972,0,-.762,.071,.441,.374,.313,2,true)
 banker(root,1.923,baseHeight,-.744,-.162,.383,.332,.254,3)
 let low=group(root,-2.171,0,clearAisle?1.22:.616,pi/2)
 box(low,navy,0,.323,0,1.53,.646,.581,.007)
 box(low,oak,0,.662,0,1.549,.032,.591,.005)
 for(let s of [-1,1]){box(low,navy,.375*s,.337,.301,.743,.603,.021,.004);box(low,steel,.052*s,.535,.327,.019,.111,.027,.008)}
 banker(low,.494,.678,0,.018,.407,.345,.294,4)
 files(low,.111,.678,0,.13,.108)
 // laser printer
 let printer=group(low,-.365,.678,0)
 box(printer,trim,0,.122,0,.513,.244,.399,.018)
 box(printer,graphite,0,.175,.203,.446,.081,.021,.005)
 box(printer,paper,0,.144,.176,.213,.009,.234)
 box(printer,soft,0,.267,0,.531,.081,.417,.016)
 box(printer,white,0,.325,0,.529,.042,.415,.013)
 box(printer,ink,-.11,.266,.227,.211,.079,.067,.009,0,.39)
 box(printer,screen,-.118,.271,.256,.09,.04,.006,0,.39)
 // Pinned forms, tear-off slips, a rail and an unnumbered wall clock
 const board=group(root,-.083,1.658,-1.967)
 box(board,cork,0,0,0,1.329,.753,.03,.004)
 for(let s of [-1,1]){
  box(board,walnut,0,s*.383,.005,1.393,.031,.052,.004)
  box(board,walnut,s*.681,0,.005,.031,.743,.052,.004)
 }
 function pin(x,y,w,h,m,a,z){
  let g=group(board,x,y,z,0,0,a)
  const lift=r(.002,.014),sign=rand()>.5?1:-1
  bend(box(g,m,0,0,0,w,h,.00065,0,0,0,0,.017),(u,v,t)=>{
   const free=.5-v/h
   return [u,v,t+lift*free*free*(.53+.82*sign*u/w)]
  })
  cyl(g,pick([ink,white,steel,manila]),0,h*.45,.007,.005,.014,pi/2,0,10)
 }
 pin(-.477,.121,.217,.279,form,-.062,.017);pin(-.213,.137,.209,.265,paper,.124,.018)
 pin(-.168,.102,.218,.28,form,.056,.021);pin(.296,.092,.224,.28,form,-.077,.017)
 pin(.49,-.03,.171,.226,paper,.04,.02);pin(.081,.214,.093,.077,memo,-.041,.019)
 pin(-.394,-.099,.104,.092,memo,.082,.02);pin(-.142,-.173,.255,.089,white,-.051,.021)
 pin(.132,-.119,.137,.194,mat(0xb5cbd0),.113,.022)
 let clock=group(root,-1.436,1.911,-1.958)
 cyl(clock,ink,0,0,0,.157,.051,pi/2,0,64);cyl(clock,white,0,0,.027,.143,.004,pi/2,0,64)
 for(let i=0;i<12;i++){let g=group(clock,0,0,.03,0,0,i*pi/6);box(g,ink,0,.125,0,.004,.014,.002)}
 for(let [length,a] of [[.094,-2.79],[.124,-.74]]){
  let g=group(clock,0,0,.033,0,0,a);box(g,ink,0,length*.427,0,.006,length,.002)
 }
 cyl(clock,steel,0,0,.037,.009,.004,pi/2)
 // Foreground return, archive stacks and a glazed inner door
 const ret=group(root,2.061,0,.878,-pi/2)
 box(ret,oak,0,.727,0,1.812,.046,.793,.006)
 for(let s of [-1,1])box(ret,walnut,.864*s,.352,0,.038,.704,.73,.004)
 banker(ret,-.309,.75,.031,.108,.367,.322,.267,5);files(ret,.592,.75,.091,-.12,.125)
 for(let i=0;i<5;i++)binder(ret,.011+i*.078,.75,-.073,[graphite,navy,trim,navy,graphite][i])
 // A single off-white switch on the return wall, near the frame edge of shot 2.
 const plate=group(root,2.499,1.202,.328,-pi/2)
 box(plate,trim,0,0,.004,.074,.118,.009,.003)
 box(plate,soft,0,0,.009,.038,.069,.002,.001)
 box(plate,white,0,0,.012,.035,.066,.007,.002,0,.077)
 for(let sy of [-1,1])cyl(plate,steel,0,sy*.047,.009,.0027,.002,pi/2,0,10)
 let door=group(root,.528,0,2.162,pi)
 box(door,walnut,0,1.061,0,.967,2.122,.057,.003)
 box(door,mat(0x6b7b7e),0,1.562,.033,.703,.715,.009)
 for(let s of [-1,1])box(door,trim,s*.511,1.083,.006,.055,2.166,.075,.004)
 box(door,trim,0,2.147,.006,1.069,.058,.075,.004)
 cyl(door,metal,-.409,.981,.066,.041,.084,pi/2)
 return root
}

function flatten(T,clearAisle=false){
 const root=office(T,clearAisle)
 root.updateMatrixWorld(true)
 let nv=0,nt=0
 root.traverse(o=>{if(o.isMesh){nv+=o.geometry.attributes.position.count;nt+=o.geometry.index.count}})
 const data=new Float32Array(nv*13),ind=new Uint32Array(nt)
 let v=0,k=0,t=0
 root.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry.applyMatrix4(o.matrixWorld),{position:p,normal:n,uv}=geo.attributes,m=o.userData
  for(let i of geo.index.array)ind[t++]=v+i
  for(let i=0;i<p.count;i++){
   data[k++]=p.getX(i);data[k++]=p.getY(i);data[k++]=p.getZ(i)
   data[k++]=n.getX(i);data[k++]=n.getY(i);data[k++]=n.getZ(i)
   data[k++]=m.rgb.r;data[k++]=m.rgb.g;data[k++]=m.rgb.b;data[k++]=m.rough;data[k++]=m.kind
   data[k++]=uv.getX(i);data[k++]=uv.getY(i)
  }
  v+=p.count
 })
 return {data,ind,nv}
}
if(typeof module!=='undefined')module.exports=flatten
