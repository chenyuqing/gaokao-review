import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import leftPage from './assets/pages/p-011.jpg'
import rightPage from './assets/pages/p-012.jpg'

const pi=Math.PI, tau=2*pi, sin=Math.sin,cos=Math.cos
const clamp=a=>Math.min(1,Math.max(0,a))
const ease=a=>{a=clamp(a);return a*a*(3-2*a)}
const ramp=(t,a,b)=>ease((t-a)/(b-a))
const span=(t,a,b,d=.55)=>ramp(t,a,a+d)*(1-ramp(t,b-d,b))
const vector=(...a)=>new T.Vector3(...a)
const cream=0xfff1d7, coral=0xe66442, ink=0x244059, teal=0x168c84, glass=0x70c3df, honey=0xffb836, brown=0xad5c37, white=0xfffcf5
import {makeWildlife} from './wildlife.js'
import {makePlants} from './plants.js'
import p80 from './assets/pages/p-085.jpg'
import p81 from './assets/pages/p-086.jpg'
import p88 from './assets/pages/p-093.jpg'
import p89 from './assets/pages/p-094.jpg'
import p96 from './assets/pages/p-101.jpg'
import p97 from './assets/pages/p-102.jpg'
import p104 from './assets/pages/p-109.jpg'
import p105 from './assets/pages/p-110.jpg'
const spreads={6:[leftPage,rightPage],80:[p80,p81],88:[p88,p89],96:[p96,p97],104:[p104,p105]}
export function createStageFactory(canvas){
  const cache=new Map()
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  return page=>{
    if(!cache.has(page))cache.set(page,makeStage(canvas,renderer,page))
    return cache.get(page)
  }
}
function makeStage(canvas,renderer,page){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.12,200)
  scene.background=new T.Color(0xe0af83)
  const sun=new T.DirectionalLight(0xffefd6,2.05)
  sun.position.set(-7,15,9)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{near:.2,far:45,left:-13,right:13,top:13,bottom:-13})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.normalBias=.015
  sun.shadow.bias=-.0002
  scene.add(sun,new T.HemisphereLight(0xfff9f2,0xffdece,1.83))
  const fill=new T.DirectionalLight(0xc8e6ff,1.02)
  fill.position.set(5,9,-8);scene.add(fill)
  const matCache=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(.5,14,10),bush=new T.IcosahedronGeometry(.5,1)
  const cyl=new T.CylinderGeometry(.5,.5,1,18)
  function material(color){
    if(color?.isMaterial)return color
    if(!matCache.has(color))matCache.set(color,new T.MeshStandardMaterial({color,roughness:.9}))
    return matCache.get(color)
  }
  function put(parent,obj,x=0,y=0,z=0){
    parent.add(obj);obj.position.set(x,y,z);return obj
  }
  const group=(p,...a)=>put(p,new T.Group(),...a)
  function box(p,c,x,y,z,w,h,d,g=cube){
    const o=put(p,new T.Mesh(g,material(c)),x,y,z)
    o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true
    return o
  }
  const oval=(p,c,...args)=>box(p,c,...args,sphere)
  const post=(p,c,...args)=>box(p,c,...args,cyl)
  // Batch static painted parts in each moving assembly.
  function fuse(root){
    let parts=[]
    root.children.slice().forEach(o=>{
      if(!o.isMesh||o.material.map)return
      o.updateMatrix()
      let geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
      geo.applyMatrix4(o.matrix)
      geo.deleteAttribute('uv')
      const a=new Float32Array(geo.attributes.position.count*3)
      for(let i=0;i<a.length;i+=3)o.material.color.toArray(a,i)
      geo.setAttribute('color',new T.BufferAttribute(a,3))
      parts.push(geo);root.remove(o)
    })
    if(!parts.length)return
    const mesh=put(root,new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true})))
    mesh.castShadow=mesh.receiveShadow=true
    parts.forEach(g=>g.dispose())
  }
  let seed=545
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  function texture(w,h,draw){
    const can=document.createElement('canvas');can.width=w;can.height=h
    draw(can.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(can)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
    return tex
  }
  function sign(p,x,y,z,w,h,text,bg='#145e61',font=68){
    const tex=texture(512,128,ctx=>{
      ctx.fillStyle=bg;ctx.fillRect(0,0,512,128)
      ctx.font=`900 ${font}px "Nunito",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle='white';ctx.fillText(text,256,68,475)
    })
    const sign=put(p,new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex})),x,y,z)
    return sign
  }
  const grain=texture(1024,1024,(g,w,h)=>{
    g.fillStyle='#c48d61';g.fillRect(0,0,w,h)
    for(let i=0;i<3000;i++){
      const y=random()*h,amt=4+random()*12
      g.beginPath();g.strokeStyle=random()>.48?'#90422112':'#ffe6bc13'
      g.lineWidth=random()*2
      for(let x=0;x<=w;x+=8)g.lineTo(x,y+amt*sin(x*.008+y*.01)+sin(x*.029+y*.04)*3)
      g.stroke()
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(6,8)
  const desk=box(scene,new T.MeshStandardMaterial({map:grain}),0,-.64,0,120,.26,120)
  const book=group(scene)
  box(book,0x115750,0,-.43,0,30.6,.16,21.65)
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)box(book,i%2?0xfff7e2:0xf7e2c9,side*7.48,-.31+i*.084,0,14.98+.025*i,.084,21.17)
    const tex=new T.TextureLoader().load(spreads[page][side===-1?0:1])
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
    const geo=new T.PlaneGeometry(15.02,21.1,64,1)
    geo.rotateX(-pi/2)
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      const u=Math.abs(side*7.5+pos.getX(i))
      pos.setY(i,.066+.105*sin(pi*u/15)-.052*Math.exp(-u*3))
    }
    geo.computeVertexNormals()
    const leaf=put(book,new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,color:0xf3f3f3})),side*7.5,0,0)
    leaf.receiveShadow=true
  }
  const root=group(scene,0,.19,0),base=group(root,0,-.015,0)
  function student(n,p=root){
    const g=group(p),body=group(g),legs=[],arms=[]
    const skin=[0xffc688,0xe79d64,0xfdb77d,0x965934][n%4],hair=[0x282237,0x4d2f2e,0x241e2a][n%3]
    const shirt=[0x347ccc,0xee5943,0x06a281,0xffa819][n%4]
    const uniform=new T.MeshStandardMaterial({color:shirt})
    box(body,uniform,0,.489,0,.284,.337,.184)
    box(body,white,0,.583,.097,.178,.071,.017)
    box(body,ink,0,.344,0,.28,.096,.186)
    oval(body,skin,0,.789,0,.39,.397,.36)
    oval(body,hair,0,.875,-.034,.413,.298,.395)
    oval(body,hair,-.103,.864,.102,.199,.134,.126)
    if(n%2)oval(body,hair,0,.819,-.215,.209,.29,.225)
    for(let d of [-1,1]){
      oval(body,ink,d*.069,.794,.167,.037,.052,.029)
      oval(body,skin,d*.187,.776,0,.069,.094,.065)
      const a=group(body,d*.166,.605,0),leg=group(body,d*.08,.34,0)
      post(a,shirt,0,-.069,0,.108,.156,.108)
      post(a,skin,0,-.2,0,.079,.171,.079)
      oval(a,skin,0,-.284,0,.095,.11,.095)
      box(leg,ink,0,-.077,0,.118,.185,.138)
      box(leg,white,0,-.218,0,.091,.134,.098)
      oval(leg,ink,0,-.296,.031,.128,.098,.21)
      fuse(a);fuse(leg)
      legs.push(leg);arms.push(a)
    }
    const smile=put(body,new T.Mesh(new T.TorusGeometry(.042,.009,5,12,2.52),material(0x8d4d37)),0,.745,.171)
    smile.rotation.z=3.45
    const focus=group(g)
    const ring=put(focus,new T.Mesh(new T.TorusGeometry(.33,.033,6,24),new T.MeshBasicMaterial({color:0x146aff})),0,.025,0)
    ring.rotation.x=pi/2
    return {g,pose(t,walk=0,jump=0,wave=0,kick=0,lit=false,feed=0){
      const phase=t*9+n*.53
      body.position.y=.057*Math.abs(sin(phase))*walk+.2*jump
      legs.forEach((leg,i)=>{
        const d=i?1:-1
        leg.rotation.x=d*sin(phase)*.72*walk-(i?kick:0)
        leg.rotation.z=d*jump*.49
        arms[i].rotation.z=d*(.22+jump*2.41+(i?wave*(2.15+sin(t*13)*.32):0))
        arms[i].rotation.x=-d*sin(phase)*.78*walk-(i?0:feed*(1.39+.27*sin(t*5)))
      })
      focus.visible=lit
      uniform.emissive.setHex(lit?0x004efe:0)
    }}
  }
  const mix=(a,b,p)=>a+(b-a)*p
  function interpolate(t,rows){
    const i=rows.findIndex(a=>a[0]>t)
    if(i<=0)return rows[i===0?0:rows.length-1]
    const a=rows[i-1],b=rows[i],p=ease((t-a[0])/(b[0]-a[0]))
    return b.map((v,k)=>mix(a[k],v,p))
  }
  let lastW=0,lastH=0
  function frame(t,keys,angle=0,zoom=1,tilt=0){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(w!==lastW||h!==lastH||canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())){
      lastW=w;lastH=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
    }
    const [,x,y,z,r,a,b]=interpolate(t,keys)
    const d=r*Math.max(1,1.25/camera.aspect)/zoom,az=angle+a*pi/180,el=Math.max(.08,Math.min(1.54,tilt+b*pi/180))
    camera.position.set(x+d*sin(az)*cos(el),y+d*sin(el),z+d*cos(az)*cos(el))
    camera.lookAt(x,y,z)
    return true
  }
  const flatten=(o,n)=>{o.visible=n>.003;o.scale.y=Math.max(.001,n)}
  const pop=(o,n)=>{o.visible=n>.003;o.scale.setScalar(Math.max(.001,n))}
  const rig={renderer,scene,camera,root,sun,desk,book,group,put,box,oval,post,fuse,sign,texture,student,random,frame,pop,flatten,ramp,span,mix,clamp}
  if(page===96||page===104)return makePlants(page,rig)
  if(page!==6)return makeWildlife(page,rig)
  box(base,0x67935a,0,.085,0,18,.16,12)
  box(base,0xafd57e,0,.18,0,17.98,.07,11.97)
  box(base,0xf2d8b7,0,.219,-.88,17.98,.038,1.19)
  box(base,0xf2d8b7,4.15,.223,1.91,1.06,.04,8.15)
  box(base,0xf2d8b7,-5.72,.222,1.51,1.02,.04,8.93)
  box(base,0xf2d8b7,-.8,.224,5.47,10.72,.04,.93)
  const landscape=group(base)
  function tree(x,z,r){
    post(landscape,brown,x,r*.43+.2,z,r*.15,r*.86,r*.15)
    const green=[0x238762,0x579f55,0x72b648,0x2b926b][Math.floor(random()*4)]
    box(landscape,green,x,r*1.16+.15,z,r*.98,r*1.49,r*.98,bush)
    box(landscape,0x89c452,x+.25*r,r*1.27+.24,z+.15*r,.62*r,r,.62*r,bush)
  }
  for(let n=0;n<12;n++)tree(-8.3+n*1.51,-5.54,.8+random()*.52)
  for(let n=0;n<6;n++)tree(-8.34,.12+n*1.03,.73+random()*.47)
  for(let n=0;n<4;n++)tree(8.31,-4.66+n*1.17,1.19)
  for(let n=0;n<5;n++)tree(5.1+n*.8,5.35,.7+random()*.2)
  for(const [x,z] of [[-6.8,1],[-6.8,3],[5.2,-.24],[7.5,-.22],[-1.7,-1.75]]){
    post(landscape,ink,x,1,z,.057,1.6,.057);oval(landscape,white,x,1.82,z,.27,.28,.27)
  }
  fuse(landscape);fuse(base)
  const turf=texture(1536,940,g=>{
    g.fillStyle='#90c56d';g.fillRect(0,0,1536,940)
    function rect(x,y,w,h,r,fill,line=3){
      g.beginPath();g.roundRect(x,y,w,h,r)
      if(fill){g.fillStyle=fill;g.fill()}else{g.strokeStyle='#fff9e5';g.lineWidth=line;g.stroke()}
    }
    rect(5,5,1526,930,465,'#df624e')
    for(let i=0;i<5;i++)rect(12+35*i,12+35*i,1512-70*i,916-70*i,458-35*i)
    rect(157,157,1222,626,313,'#5ab783')
    for(let i=0;i<5;i++)rect(311+182*i,215,91,510,0,'#52af75')
    rect(310,215,916,510,0,null,6);rect(310,334,142,272,0,null,5);rect(1084,334,142,272,0,null,5)
    g.beginPath();g.moveTo(768,215);g.lineTo(768,725);g.stroke()
    g.beginPath();g.arc(768,470,94,0,tau);g.stroke()
    for(let i=0;i<5;i++){g.fillStyle='white';g.fillRect(682,10+i*35,6,34)}
  })
  const pitch=group(root,-.8,.23,2.31)
  const field=box(pitch,new T.MeshStandardMaterial({map:turf}),0,.015,0,8.8,.03,5.17)
  for(const side of [-1,1]){
    let x=side*2.65
    for(const z of [-.6,.6])box(pitch,white,x,.43,z,.049,.8,.05)
    box(pitch,white,x,.83,0,.05,.05,1.25)
    for(let k=0;k<=9;k++)box(pitch,0xe4efea,x+side*.13,.43,-.59+k*.13,.014,.85,.013).rotation.z=side*.32
    for(let k=1;k<6;k++)box(pitch,white,x+side*(.26-.042*k),.03+k*.13,0,.016,.015,1.2)
  }
  fuse(pitch)

  function table(room,x,z,col=0xe5a65b){
    box(room,col,x,.43,z,.89,.072,.43)
    for(const dx of [-.34,.34])box(room,ink,x+dx,.235,z,.045,.39,.28)
    box(room,0x457794,x,.238,z+.29,.4,.07,.28)
    box(room,0x457794,x,.345,z+.42,.4,.28,.046)
    box(room,ink,x,.13,z+.29,.11,.24,.11)
  }
  function tower(x,z,id,label,color){
    const g=group(root,x,.23,z),levels=[],fronts=[],roof=group(g,0,4.39,0)
    for(let n=0;n<3;n++){
      let f=group(g,0,1.45*n,0),front=group(f,0,0,1.31)
      levels.push(f);fronts.push(front)
      box(f,cream,0,.07,0,6.38,.14,2.66)
      box(f,0xf5cb8d,0,1.41,0,6.36,.1,2.62)
      box(f,0xffedc4,0,.78,-1.26,6.25,1.4,.12)
      for(const side of [-1,1]){
        box(f,color,side*3.06,.72,0,.17,1.4,2.6)
        for(const j of [-.76,0,.76])box(f,ink,side*3.153,.89,j,.04,.69,.54)
      }
      box(front,color,0,.715,0,6.21,1.43,.1)
      for(let i=-3;i<=3;i++){
        const door=!i&&!n
        box(front,ink,i*.86,door?.61:.81,.055,.71,door?1.19:.8,.065)
        for(const a of [-1,1])box(front,glass,i*.86+a*.15,door?.61:.82,.097,.27,door?1.05:.67,.025)
        box(front,cream,i*.86,door?.07:.385,.135,.79,.075,.21)
      }
      for(let i=-3;i<=4;i++)box(front,cream,i*.86-.43,.75,.096,.075,1.42,.145)
      box(front,cream,0,1.425,.12,6.48,.135,.28)
      if(!n)box(front,color,0,1.27,.31,1.64,.15,.78)
      if(id===1){
        box(f,teal,0,.86,-1.17,3.35,.82,.06)
        sign(f,0,.87,-1.125,2.4,.54,'English   '+(n+1))
        for(let i=-2;i<=2;i++)for(let k=0;k<2;k++){
          table(f,i*1.11,k*.91-.51)
          box(f,i%2?teal:coral,i*1.11,.495,k*.91-.51,.31,.04,.23)
        }
      }else if(!n){
        sign(f,-1.45,.88,-1.14,2.38,.55,'Science lab')
        sign(f,1.45,.88,-1.14,2.38,.55,'Computer lab','#35639b')
        for(let i=-3;i<3;i++){
          let px=i+.5
          table(f,px,.09,0xfff6e6)
          if(i>=0){
            box(f,ink,px,.76,.02,.57,.45,.09);box(f,glass,px,.76,.075,.5,.36,.03)
            box(f,ink,px,.485,.22,.51,.04,.14)
          }else for(let k=0;k<3;k++){
            oval(f,[coral,teal,honey][k],px-.21+k*.22,.62,.06,.189,.23,.189)
            post(f,0x81dcea,px-.21+k*.22,.76,.06,.075,.18,.075)
          }
        }
      }else if(n===1){
        for(let k=0;k<3;k++)sign(f,k*2-2,.95,-1.14,1.67,.42,['Music','Art','Dance'][k],'#965578')
        box(f,ink,-2,.55,0,1.48,.87,.5)
        box(f,white,-2,.64,.37,1.37,.085,.35)
        for(let i=0;i<12;i++)if(i%7!==3&&i%7!==6)box(f,ink,-2.58+.105*i,.7,.32,.052,.047,.24)
        for(const px of [-.42,.42]){
          for(const dir of [-1,1])box(f,brown,px+dir*.18,.6,0,.044,1.01,.09).rotation.z=dir*.22
          box(f,white,px,.77,.07,.64,.68,.05)
          oval(f,honey,px+.12,.9,.11,.19,.19,.04)
          box(f,teal,px,.59,.11,.54,.19,.03)
        }
      }else{
        for(let i=0;i<4;i++){
          const x=i*1.54-2.29
          box(f,brown,x,.65,-.74,1.38,1.16,.3)
          for(let h=0;h<3;h++)for(let k=0;k<10;k++)
            box(f,[coral,honey,white,teal,glass][Math.floor(random()*5)],x-.57+k*.126,.31+h*.355,-.544,.104,.22+.08*random(),.16)
        }
        for(const px of [-2,0,2])table(f,px,.34)
      }
      fuse(f);fuse(front)
    }
    for(const side of [-1,1]){
      const part=box(roof,id===1?0xcf4737:0x286381,0,.24,side*.77,6.7,.18,1.72)
      part.rotation.x=side*.32
      for(let i=-15;i<=15;i++)box(roof,id===1?coral:0x3a83a6,i*.21,.326,side*.77,.055,.04,1.72).rotation.x=side*.32
    }
    box(roof,cream,0,.53,0,6.77,.095,.13)
    box(roof,white,0,.12,1.49,2.81,.69,.24)
    sign(roof,0,.12,1.62,2.72,.58,label,id===1?'#a23a31':'#205673')
    fuse(roof)
    return {g,levels,fronts,roof}
  }
  const school=tower(-5.1,-3.43,1,'Teaching building',0xdc7750)
  const labs=tower(2.73,-3.43,2,'Building 2',0x4789a9)
  const hall=group(root,6.52,.23,2.23),lid=group(hall,0,1.95,0)
  box(hall,0xf2d4a4,0,.07,0,4.15,.14,4.15)
  box(hall,cream,0,1,-1.95,4.15,2,.18)
  for(const side of [-1,1]){
    box(hall,honey,1.96*side,.42,0,.18,.83,4.03)
    for(let i=-1;i<=1;i++)box(hall,teal,1.96*side,1.36,i*1.82,.17,1.36,.18)
    for(let i=0;i<3;i++)table(hall,side*1.02,i*1.11-.84)
  }
  box(lid,coral,0,.04,0,4.48,.26,4.43)
  box(lid,cream,0,.19,0,4.32,.16,4.29)
  for(let i=-6;i<=6;i++)box(lid,i%2?cream:coral,.32*i,-.105,2.29,.319,.13,.67).rotation.x=.23
  sign(lid,0,.26,2.33,2.15,.53,'Dining hall','#a53d33')
  sign(hall,0,1.29,-1.85,1.98,.5,'Lunch time','#b04032')
  const food=group(hall)
  for(let i=0;i<3;i++)for(const x of [-1.02,1.02]){
    const z=i*1.11-.84
    post(food,white,x,.483,z,.365,.038,.365)
    oval(food,white,x-.05,.54,z,.2,.13,.2)
    oval(food,coral,x+.1,.56,z,.115,.117,.115)
    oval(food,0x47a053,x+.08,.54,z+.07,.125,.14,.125)
    post(food,glass,x-.3,.55,z,.12,.175,.12)
  }
  fuse(food);fuse(hall);fuse(lid)
  const gate=group(root,0,.22,5.8)
  for(const d of [-1,1]){
    box(gate,coral,d*1.82,.91,0,.31,1.82,.32)
    box(gate,cream,d*1.82,1.8,0,.39,.16,.46)
    for(let j=0;j<12;j++)box(gate,teal,d*(2.1+.2*j),.39,0,.053,.78,.067)
    box(gate,teal,d*3.18,.71,0,2.45,.08,.087)
  }
  box(gate,cream,0,1.87,0,4.26,.54,.36)
  sign(gate,0,1.87,.19,3.88,.47,'WELCOME')
  fuse(gate)

  const guides=Array.from({length:3},(_,i)=>student(i+1))
  const team=Array.from({length:12},(_,i)=>student(i))
  const dancer=student(1,labs.levels[1]);dancer.g.position.set(1.94,.14,.28)
  const readers=[student(3,labs.levels[2]),student(0,school.levels[0])]
  readers[0].g.position.set(-1.13,.14,.15)
  readers[1].g.position.set(1.66,.14,.71)
  const diners=[student(1,hall),student(2,hall)]
  const ball=group(root)
  oval(ball,white,0,0,0,.357,.357,.357)
  for(let i=0;i<12;i++){
    const a=Math.acos(1-2*(i+.5)/12),b=i*2.4
    oval(ball,ink,.14*sin(a)*cos(b),.14*cos(a),.14*sin(a)*sin(b),.136,.136,.136)
  }
  fuse(ball)
  const token=new T.MeshBasicMaterial({color:0x1072fe,transparent:true,opacity:.32,depthWrite:false})
  const selection=box(root,token,0,0,0,1,1,1)
  selection.castShadow=false
  const venues=[school.g,labs.g,pitch,hall]
  const targets=[...venues,...guides.map(s=>s.g),...team.map(s=>s.g),ball,food]
  const ray=new T.Raycaster()
  function hit(x,y){
    ray.setFromCamera({x,y},camera)
    let o=ray.intersectObjects(targets,true).find(({object})=>{
      for(let p=object;p;p=p.parent)if(!p.visible)return false
      return true
    })?.object
    while(o&&!targets.includes(o))o=o.parent
    if(o===ball)return 'football'
    if(o===food)return 'food'
    if(o===labs.g&&labs.fronts[2].scale.y<.3)return 'library'
    return !o?'':['teaching building','Building 2','playground','dining hall'][venues.indexOf(o)]||'students'
  }

  // One continuous orbit. x,y,z are the gaze point, followed by radius, azimuth and elevation.
  const keys=[
    [0,0,0,0,36,-5,71],[2.9,0,.72,.8,29,-14,53],[6.3,0,1,0,28,14,42],
    [10,0,.8,1,24,22,35],[11.9,0,1,5.8,9,12,19],[14,0,.9,4.9,7,-16,16],
    [16,-2.9,1,5.1,9,-12,27],[17.6,-5.1,2,-2.7,15,-22,25],[19.3,-5.1,2.4,-3,12,0,13],
    [21.4,-5.1,2.6,-3,11,6,9],[23.8,-5.1,1.84,-3,10,-9,12],
    [25.4,2.7,2.47,-3,15,19,19],[27.1,2.73,2,-3,12,6,14],[28.3,2.73,1.15,-3,10,0,7],
    [31.5,2.73,1.15,-3,10,-5,7],[32.4,2.73,2.6,-3,10,0,6],[36.5,2.73,2.6,-3,10,5,6],
    [37.7,2.73,4,-3,9,0,12],[39.3,2.73,4.16,-3,9,-6,11],[41.1,2.73,2.75,-3,12,-9,15],
    [42.95,-.8,.58,2.31,14,14,52],[45,-.8,.57,2.31,10,-15,32],[48.8,-.8,.77,2.31,8,17,23],
    [50,-1.5,.65,2.45,7,-9,18],[51,-.6,.72,2.32,7,-13,16],[52.55,1,.6,2.32,6,-25,19],
    [54,-.8,.65,2.31,11,11,36],[55.6,-.8,.7,2.31,13,17,48],
    [57.35,6.52,1.08,2.23,9,-14,28],[58.8,6.52,1,2.23,8,9,29],[60.5,6.52,1,2.23,7,18,38],
    [61.7,6.52,1.1,2.23,8,-8,31],[63.93,0,1,0,32,-13,50]]
  function draw(t,word='',angle=0,zoom=1,tilt=0){
    if(!frame(t,keys,angle,zoom,tilt))return
    pop(base,ramp(t,.36,1.9))
    pop(gate,ramp(t,1,2.2)*(1-span(t,14,56.7,1.2)))
    pop(pitch,ramp(t,4.3,5.9))
    for(const [u,start,focus,end] of [[school,2.7,19.3,24.9],[labs,3.3,26.9,42.4]]){
      const open=span(t,focus-.52,end,.8)
      u.levels.forEach((f,i)=>{
        const v=ramp(t,start+i*.23,start+i*.23+.62)
        f.position.y=i*1.45*v
        flatten(f,v)
        flatten(u.fronts[i],1-open*ramp(t,focus-.52+i*.21,focus+.3+i*.21))
      })
      const life=ramp(t,start+.91,start+1.42)
      u.roof.position.y=4.39*life+open*1.15
      pop(u.roof,life*(1-open))
    }
    pop(hall,ramp(t,4.03,5.04))
    const eating=span(t,58.05,63.2,.8)
    lid.position.y=1.95+eating*1.26;pop(lid,1-eating)
    pop(food,ramp(t,59.25,60.45))
    const lit=/students|teachers|exercises|run/.test(word)
    guides.forEach((s,i)=>{
      let v=t-i*.23
      const p=ramp(v,8.7,12.95),q=ramp(v,14.25,17.65),walking=span(v,8.7,12.9,.35)+span(v,14.25,17.4,.42)
      s.g.position.set((i-1)*.69-q*5.3,.239,7.38-2.62*p+.69*q)
      s.g.rotation.y=mix(pi,0,ramp(v,11.74,12.8))-pi*.5*ramp(v,14.15,14.75)
      pop(s.g,span(v,8.55,17.85,.62))
      s.pose(v,walking,0,span(v,12.6,14.52,.34),0,lit)
    })
    readers.forEach((s,i)=>s.pose(t,0,0,span(t,i?21.5:37.5,i?24:41,.4),0,lit))
    dancer.g.rotation.y=(t-32)*2.6
    dancer.pose(t,.3,.5-.48*cos(t*6),0,0,lit)
    diners.forEach((s,i)=>{
      const k=ramp(t,57.6+i*.26,60.8+i*.14)
      s.g.position.set((i?1:-1)*.52,.15,2.72-k*2.55)
      s.g.rotation.y=mix(pi,i?1.5:4.75,k)
      pop(s.g,span(t,57.5,62.3,.6))
      s.pose(t,span(t,58,60.7,.35),0,span(t,60.62,62.2,.36),0,lit)
    })
    const play=ramp(t,48.54,49.84),done=ramp(t,52.74,54.14)
    team.forEach((s,i)=>{
      const cx=-2.45+i%4*1.1,cz=1.28+Math.floor(i/4)
      const enter=ramp(t,42.12+.07*i,44.79+.02*i)
      const bob=span(t,44.93,48.91,.35)*(.5-.5*cos((t-44.96)*tau*1.22))
      const run=span(t,49.46,51.01,.26)
      const kick=-.57*span(t,50.55,51,.18)+1.26*span(t,50.83,51.61,.21)
      const kx=i?-3.60+Math.floor((i-1)/2)*1.11:-2.92+1.67*ramp(t,49.4,51)
      const kz=i?(i%2===0?.55:4.12):2.31
      s.g.position.set(mix(cx,kx,play),.26,mix(cz,kz,play)+(1-enter)*2)
      s.g.rotation.y=play*(i?(i%2===0?0:pi):pi/2)*(1-done)
      pop(s.g,.8*enter*(1-ramp(t,55.48,56.75)))
      s.pose(t,(1-enter)*enter*4+span(t,48.54,49.77,.3)+(i?0:run),bob+.83*done*(.5-.5*cos(t*7)),0,i?0:kick,lit)
    })
    const flight=clamp((t-51.005)/.99),bounce=clamp((t-51.995)/.68)
    ball.position.set(-.89+flight*2.91-.31*bounce,.44+2.1*flight*(1-flight)+.54*bounce*(1-bounce),2.31)
    ball.rotation.z=-(flight*15+bounce*2)
    pop(ball,span(t,49.2,56.25,.45))
    const floorMark=interpolate(t,[[19.3,0],[20.15,0],[20.68,1],[21.17,2],[27,0],[31.5,0],[32.4,1],[36.8,1],[37.55,2]])[1]
    const front=t<25?school:labs
    const marker=span(t,19.52,21.8,.24)+span(t,27.55,41.42,.25)
    selection.visible=false
    function mark(x,y,z,w,h,d,energy=1){
      selection.visible=true;selection.position.set(x,y,z);selection.scale.set(w,h,d);token.opacity=.22*energy
    }
    if(marker)mark(front.g.position.x,1.14+floorMark*1.45,-3.42,6.37,1.43,2.77,marker)
    if(/library|third/.test(word))mark(2.73,4.07,-3.43,6.37,1.45,2.78)
    else if(/second|rooms|dance/.test(word)){
      const x=word==='Music rooms'?.73:word==='dance hall'?4.73:2.73
      mark(x,2.6,-3.43,word==='second floor'?6.37:2.04,1.45,2.78)
    }
    else if(/first|science|labs/.test(word)){
      const x=word==='science'?1.21:word==='computer labs'?4.25:2.73
      mark(x,1.15,-3.43,word==='first floor'?6.37:3.11,1.45,2.78)
    }
    else if(/teaching|classroom|floor|building/i.test(word)){
      const p=word==='Building 2'||t>24&&t<42?labs:school
      mark(p.g.position.x,2.57,-3.43,6.68,4.8,3.05)
    }else if(/dining|food/.test(word))mark(6.52,1.38,2.23,4.37,2.43,4.53)
    else if(/ground|football/.test(word))mark(-.8,.29,2.31,8.8,.13,5.24)
    if(t>26&&t<42.7){
      const fold=span(t,26,42.7,.8)
      hall.scale.y=1-fold*.94
    }
    renderer.render(scene,camera)
  }
  return {draw,hit}
  // ROOM MODELS
}
