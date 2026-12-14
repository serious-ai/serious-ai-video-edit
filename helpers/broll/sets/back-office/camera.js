'use strict'
window.DUR=5
window.ready=(async()=>{
 const T=THREE, args=new URLSearchParams(location.search)
 const W=+args.get('w')||innerWidth,H=+args.get('h')||innerHeight
 const stillStrip=location.pathname.endsWith('/stills.html')
 let shot=Number(args.get('shot'))
 const V=T.Vector3
 const renderer=new T.WebGLRenderer({alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.setSize(W,H,false)
 document.body.appendChild(renderer.domElement)
 renderer.debug.onShaderError=(gl,program,vs,fs)=>{
  throw Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'))
 }
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,W/H,.026,24)
 const layouts=new Map()
 function geometryFor(clearAisle){
  if(layouts.has(clearAisle))return layouts.get(clearAisle)
  const {data,ind,nv}=flatten(T,clearAisle),geo=new T.BufferGeometry()
  let start=0
  for(let [field,size] of Object.entries({position:3,normal:3,albedo:3,finish:2,uv:2})){
   let a=new Float32Array(nv*size)
   for(let i=0;i<nv;i++)for(let j=0;j<size;j++)a[i*size+j]=data[i*13+start+j]
   geo.setAttribute(field,new T.BufferAttribute(a,size));start+=size
  }
  geo.setIndex(new T.BufferAttribute(ind,1))
  const bytes=atob(clearAisle?window.aisleLight:window.officeLight)
  if(bytes.length!==nv*3)throw Error('Stale light.js. Run node bake.cjs 512.')
  const L=Float32Array.from(bytes,b=>(b.charCodeAt(0)/147)**2)
  geo.setAttribute('irradiance',new T.BufferAttribute(L,3))
  layouts.set(clearAisle,geo)
  return geo
 }
 let seed=4172
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const noise=new T.DataTexture(Uint8Array.from({length:512*512*4},()=>rnd()*256),512,512)
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.generateMipmaps=true
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.needsUpdate=true
 const sun=new V(-1,.395,.72).normalize(),target=new V(0,1.31,.095)
 const light=new T.OrthographicCamera(-3.4,3.4,2.7,-2.7,.1,14.1)
 light.position.copy(target).addScaledVector(sun,7);light.lookAt(target);light.updateMatrixWorld()
 const S=4096
 const shadow=new T.WebGLRenderTarget(S,S,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 shadow.depthTexture=new T.DepthTexture(S,S,T.UnsignedIntType)
 const uni=x=>({value:x})
 const shared={sun:uni(sun),sunMap:uni(shadow.depthTexture),lightVP:uni(new T.Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse))}
 const mat=(vertexShader,fragmentShader,uniforms,params={})=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,...params})
 const depth=mat('attribute vec2 finish;void main(){gl_Position=finish.y==13.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.);}','void main(){gl_FragColor=vec4(1.);}',{},{side:T.DoubleSide,colorWrite:false})
 const surface=mat(surfaceVS,surfaceFS,{...shared,noiseTex:uni(noise)})
 const model=new T.Mesh(geometryFor(!stillStrip&&shot===4),depth)
 scene.add(model)
 function selectLayout(clearAisle){
  const geo=geometryFor(clearAisle)
  if(model.geometry===geo&&model.material===surface)return
  model.geometry=geo
  model.material=depth
  renderer.setRenderTarget(shadow);renderer.render(scene,light)
  model.material=surface
 }
 const makeRT=(w=W,h=H,z=false)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:z,samples:z?4:0})
 const frame=makeRT(W,H,true),beauty=makeRT(),blurA=makeRT(Math.ceil(W/5),Math.ceil(H/5)),blurB=makeRT(blurA.width,blurA.height)
 const px=uni(new T.Vector2(1/W,1/H)),sensor=uni(new T.Vector2())
 const shaftGain=uni(1)
 const atmos=mat(fullVS,atmosphereFS,{...shared,shaftGain,frame:uni(frame.texture),viewWorld:uni(camera.matrixWorld),sensor,px})
 const dustScene=new T.Scene(),dustGeo=new T.BufferGeometry()
 const specks=new Float32Array(3*4360)
 for(let i=0;i<specks.length;i+=3){
  if(i<3*3700){
   specks[i]=rnd()*4.8-2.4;specks[i+1]=rnd()*2.44+.12;specks[i+2]=rnd()*4-1.9
  }else{
   const rear=rnd()<.32, d=rnd()*(rear?.84:2.04)
   specks[i]=d-2.385;specks[i+1]=1.15+rnd()*1.11-d*.395
   specks[i+2]=(rear?-1.307:-.452)-d*.72+(rnd()-.5)*.26
  }
 }
 dustGeo.setAttribute('position',new T.BufferAttribute(specks,3))
 const clockTime=uni(0)
 const particle=mat(dustVS,dustFS,{...shared,shaftGain,frame:uni(frame.texture),clockTime,height:uni(H),px},
  {transparent:true,premultipliedAlpha:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false})
 dustScene.add(new T.Points(dustGeo,particle))
 const blur=mat(fullVS,blurFS,{inputImage:uni(null),strideUV:uni(new T.Vector2())})
 const lens=mat(fullVS,lensFS,{px,beauty:uni(beauty.texture),halo:uni(blurB.texture),focus:uni(2),aperture:uni(.026),exposure:uni(1.24)})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),lens),flat=new T.OrthographicCamera(-1,1,1,-1,0,2)
 quad.frustumCulled=false
 const pass=(to,m)=>{quad.material=m;renderer.setRenderTarget(to);renderer.render(quad,flat)}
 // Time, eye, target, vertical FOV, subject distance, aperture scale.
 const move=[
  [0,1.31,1.39,1.58,-.56,1.116,-1.408,42,3.51,.021],
  [2.5,1.055,1.345,1.34,-.697,1.075,-1.405,42,3.23,.021],
  [5,.742,1.283,1.093,-.844,1.037,-1.41,42,2.93,.021]]
 const angles=[
  [0,.992,1.345,1.408,-1.63,1.082,-1.326,40,3.76,.035],
  [0,-1.81,1.42,.48,1.65,1.145,-1.51,39,3.18,.028],
  [0,.201,1.09,-.167,-1.524,.998,-1.37,39,1.62,.022],
  [0,1.268,1.254,-.427,-.574,1.125,-1.39,46,2.49,.0095]]
 function path(t){
  const a=move[0],b=move[1],c=move[2],v=t/5
  let vals=a.map((x,j)=>x*(1-v)*(1-2*v)+b[j]*4*v*(1-v)+c[j]*v*(2*v-1))
  vals[1]+=.0048*Math.sin(t*3.1);vals[2]+=.0042*Math.sin(t*4.24)+.0013*Math.sin(t*9.42)
  vals[4]+=.0029*Math.cos(t*4.06);vals[5]+=.0035*Math.sin(t*3.65)
  return vals
 }
 function render(){
  const f=Math.tan(camera.fov*Math.PI/360)
  sensor.value.set(f*W/H,f)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  renderer.setRenderTarget(frame);renderer.render(scene,camera)
  pass(beauty,atmos)
  renderer.autoClear=false;renderer.render(dustScene,camera);renderer.autoClear=true
  blur.uniforms.inputImage.value=beauty.texture;blur.uniforms.strideUV.value.set(5/W,0);pass(blurA,blur)
  blur.uniforms.inputImage.value=blurA.texture;blur.uniforms.strideUV.value.set(0,5/H);pass(blurB,blur)
  pass(null,lens)
 }
 let play=0
 window.seek=async t=>{
  t=Math.min(5,Math.max(0,+t||0))
  const index=stillStrip?Math.max(1,Math.min(4,1+Math.round(t))):shot
  const a=angles[index-1]||path(t)
  selectLayout(index===4)
  clockTime.value=index?0:t
  shaftGain.value=[.72,1,.37,1.08,.58][index]??.72
  camera.position.fromArray(a,1);camera.up.set(0,1,0);camera.lookAt(...a.slice(4,7))
  camera.fov=a[7];camera.rotateZ(index?0:.00135*Math.sin(t*2.58))
  lens.uniforms.focus.value=a[8];lens.uniforms.aperture.value=a[9]
  render()
  if(!play)renderer.getContext().finish()
 }
 let el=renderer.domElement
 el.onpointerdown=e=>{play=0;el.setPointerCapture(e.pointerId)}
 el.onpointermove=e=>{
  if(!el.hasPointerCapture(e.pointerId))return
  camera.rotation.reorder('YXZ');camera.rotation.y-=e.movementX*.003
  camera.rotation.x=Math.max(-1.48,Math.min(1.48,camera.rotation.x-e.movementY*.003));render()
 }
 el.onwheel=e=>{play=0;camera.translateZ(e.deltaY*.001);render()}
 onkeydown=e=>{
  if(e.code==='Space'){shot=0;if(play){play=0;return}play=performance.now()
   const tick=now=>{if(!play)return;let t=(now-play)/1000;window.seek(t);if(t<5)requestAnimationFrame(tick);else play=0}
   requestAnimationFrame(tick);return}
  play=0
  if(e.key==='0'){shot=0;window.seek(0);return}
  if('1234'.includes(e.key)){args.set('shot',e.key);location.search=args;return}
  let d=e.shiftKey ? .18 : .055
  switch(e.key.toLowerCase()){case'w':camera.translateZ(-d);break;case's':camera.translateZ(d);break;case'a':camera.translateX(-d);break;case'd':camera.translateX(d);break;case'q':camera.position.y-=d;break;case'e':camera.position.y+=d;break;default:return}
  render()
 }
 await window.seek(0)
})()
