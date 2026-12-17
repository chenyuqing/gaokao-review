import * as T from 'three'

const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos
const ink=0x21374c,wood=0x9a5031,gold=0xffb930,milk=0xfff7df,white=0xfffdf8,leafGreen=0x57a747

function makeHelpers(rig){
  const {group,put,box,oval,post,fuse,sign,random}=rig
  const mesh=(p,geo,color,x=0,y=0,z=0,mat={})=>{
    const o=put(p,new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.9,...mat})),x,y,z)
    o.castShadow=o.receiveShadow=true
    return o
  }
  const bucket=(p,c,x,y,z,rt,rb,h)=>mesh(p,new T.CylinderGeometry(rt,rb,h,32),c,x,y,z)
  const ring=(p,c,x,y,z,r=1,tube=.08,sx=1,sz=1,arc=tau)=>{
    const o=mesh(p,new T.TorusGeometry(r,tube,10,56,arc),c,x,y,z)
    o.rotation.x=-pi/2;o.scale.set(sx,sz,1)
    return o
  }
  const twig=(p,c,a,b,r)=>{
    const v=new T.Vector3(...a),w=new T.Vector3(...b),m=v.clone().lerp(w,.5)
    const o=post(p,c,m.x,m.y,m.z,r,w.distanceTo(v),r)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize())
    return o
  }
  const leaf=(p,c,x,y,z,len,wid,ry=0,rz=0)=>{
    const o=oval(p,c,x,y,z,len,.12,wid)
    o.rotation.y=ry;o.rotation.z=rz
    return o
  }
  const cup=(p,x,y,z,s=1,tea=0xb87428)=>{
    const g=group(p,x,y,z);g.scale.setScalar(s)
    bucket(g,0xfffcf2,0,.16,0,.25,.17,.32)
    ring(g,white,0,.32,0,.25,.033,1,1)
    const surf=mesh(g,new T.CircleGeometry(.224,28),tea,0,.326,0,{roughness:.35})
    surf.rotation.x=-pi/2
    const handle=mesh(g,new T.TorusGeometry(.15,.036,8,22,pi*1.28),0xfffcf2,.265,.17,0)
    handle.rotation.z=-pi*.65
    return g
  }
  function steam(p,x,y,z,n=4,spread=.28){
    return Array.from({length:n},(_,i)=>{
      const material=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.34,depthWrite:false})
      const o=put(p,new T.Mesh(new T.SphereGeometry(.18,12,9),material),x+(i%2?spread:-spread),y+i*.2,z)
      o.renderOrder=5;o.userData.baseX=x;o.userData.baseY=y;o.userData.baseZ=z
      return o
    })
  }
  const co2=(p)=>{
    const g=group(p)
    oval(g,0x53616b,0,0,0,.21,.21,.21)
    for(const d of [-1,1])oval(g,0xe56758,d*.21,0,0,.17,.17,.17)
    fuse(g);return g
  }
  const o2=(p)=>{
    const g=group(p)
    for(const d of [-1,1])oval(g,0x58b9e8,d*.11,0,0,.22,.22,.22)
    fuse(g);return g
  }
  function person(parent,opt={}){
    const {shirt=0x2c7dcc,pants=0x243e54,skin=0xffc88e,hair=0x2d2930,grey=false,cap=null,beard=false,blouse=false,seed=0}=opt
    const g=group(parent),body=group(g),arms=[],legs=[]
    if(blouse)mesh(body,new T.ConeGeometry(.245,.45,20),shirt,0,.4,0)
    else{
      box(body,shirt,0,.49,0,.29,.35,.19)
      box(body,0xfffbee,0,.595,.097,.16,.05,.016)
    }
    box(body,pants,0,.32,0,.27,.1,.18)
    const head=group(body,0,.72,0)
    oval(head,skin,0,.08,0,.39,.39,.36)
    oval(head,hair,0,.18,-.03,.41,.25,.38)
    if(grey)oval(head,0xd8dad4,0,.155,-.145,.39,.28,.25)
    if(cap){oval(head,cap,0,.26,0,.42,.16,.4);box(head,cap,0,.22,.14,.32,.04,.18)}
    if(beard)oval(head,0xe5e6df,0,-.015,.14,.22,.24,.15)
    for(const d of [-1,1]){
      oval(head,ink,d*.069,.09,.168,.034,.048,.025)
      if(beard)oval(head,0xdedfd9,d*.095,-.016,.11,.12,.065,.09)
      const a=group(body,d*.17,.61,0),l=group(g,d*.08,.33,0)
      post(a,shirt,0,-.085,0,.10,.16,.10)
      post(a,skin,0,-.225,0,.076,.17,.076)
      oval(a,skin,0,-.32,0,.09,.10,.09)
      box(l,pants,0,-.075,0,.12,.19,.14)
      box(l,0x2d343a,0,-.235,0,.10,.12,.10)
      oval(l,0x242a2e,0,-.30,.03,.13,.095,.21)
      fuse(a);fuse(l);arms.push(a);legs.push(l)
    }
    const smile=put(body,new T.Mesh(new T.TorusGeometry(.04,.008,5,12,2.5),new T.MeshStandardMaterial({color:0x8b4c38})),0,.022,.17)
    smile.rotation.z=3.45
    fuse(head);fuse(body)
    return {g,body,head,arms,legs,pose(t,walk=0,wave=0,sip=0,hold=0,cheer=0){
      const phase=t*8.4+seed
      body.position.y=.035*Math.abs(sin(phase))*walk
      legs.forEach((leg,i)=>leg.rotation.x=(i?1:-1)*sin(phase)*.65*walk)
      arms.forEach((a,i)=>{
        const d=i?1:-1
        a.rotation.z=d*(.17+wave*(i?2.1:0)+cheer*2.3)
        a.rotation.x=-d*sin(phase)*.58*walk-(i?1:0)*sip*1.42-hold*1.02
      })
      head.rotation.y=.1*sin(t*1.7+seed)
      head.rotation.z=-.08*sip
    }}
  }
  function worker(parent,opt={}){
    const p=person(parent,{shirt:0x278955,pants:0x1a6842,skin:opt.skin??0xffc78a,hair:opt.hair??0x2c2830,cap:opt.cap??0x1a7044,seed:opt.seed??0})
    box(p.body,0xf7d64f,0,.575,0,.295,.042,.198)
    if(opt.badge){
      const badge=group(p.body,0,.47,.102)
      box(badge,0xf6d556,0,0,0,.29,.16,.012)
      sign(badge,0,0,.012,.265,.13,opt.badge,'#175f3c',82)
    }
    return p
  }
  function rabbit(p){
    const g=group(p)
    oval(g,0xd8c4a7,0,.46,0,1.05,.68,.68)
    oval(g,0xe5d3b8,.43,.78,0,.58,.55,.55)
    for(const d of [-1,1]){
      oval(g,0xe5d3b8,.32,d?1.28:1.22,d*.16,.17,.62,.2).rotation.z=d*.14
      oval(g,0xf1a7a7,.32,d?1.28:1.22,d*.16+.026,.09,.42,.045).rotation.z=d*.14
      oval(g,ink,.6,.82,d*.17,.06,.07,.04)
    }
    oval(g,0xf4a4a4,.67,.7,0,.09,.075,.09)
    fuse(g);return g
  }
  return {mesh,bucket,ring,twig,leaf,cup,steam,co2,o2,person,worker,rabbit}
}

const along=(pts,u)=>{
  u=Math.max(0,Math.min(1,u))
  const f=u*(pts.length-1),i=Math.min(pts.length-2,Math.floor(f)),k=f-i,a=pts[i],b=pts[i+1]
  return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]
}

export function plantStory(rig,{overview=false}={}){
  const {group,put,box,oval,post,fuse,sign,texture,student,random,pop,flatten,ramp,span,mix,clamp,frame}=rig
  const h=makeHelpers(rig)
  const targets=[],tag=(o,key,r=.7)=>{o.userData.term=key;o.userData.radius=r;targets.push(o);return o}
  const world=group(rig.root,0,.31,0),island=group(world),floor=group(world)
  post(island,0x3f794f,0,-.26,0,16.5,.38,11.15)
  post(island,0x88c75b,0,-.075,0,16.34,.2,11.02)
  oval(floor,0x42933f,0,.06,0,15.15,.42,9.35)
  oval(floor,0xa4df69,0,.1,0,14.9,.3,9.1)
  oval(floor,0xfff4cf,0,.16,0,13.25,.28,7.6)
  const veinMat=new T.MeshStandardMaterial({color:0x7fc152,roughness:.9})
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const a=-.7+i*.27
      const vein=post(floor,veinMat,0,0,0,.055,3.55,.055)
      vein.position.set(s*1.65*cos(a),.312,s*1.35*sin(a))
      vein.rotation.z=pi/2*s;vein.rotation.y=-a*s
    }
  }
  for(const s of [-1,1]){
    const tip=post(floor,0x5aa444,s*7.25,.02,0,.85,.36,3.1)
    tip.rotation.z=pi/2;tip.rotation.y=pi/2
  }

  const gate=tag(group(world,-5.55,.03,2.55),'workshop',1.5)
  for(const d of [-1,1]){
    box(gate,0x195f43,d*.88,1.12,0,.24,2.24,.24)
    box(gate,0xf1c945,d*.88,2.28,0,.36,.22,.36)
  }
  box(gate,0xf5d868,0,2.38,0,2.5,.55,.26)
  sign(gate,0,2.38,.25,2.46,.5,'GREEN SHIFT','#176745',68)
  const clock=tag(group(gate,0,1.24,.05),'clock',.8)
  h.bucket(clock,0x14553e,0,0,0,.94,.94,.13).rotation.x=pi/2
  h.bucket(clock,0xfff8dd,0,0,.08,.79,.79,.09).rotation.x=pi/2
  box(clock,0x183b33,0,.13,.14,.055,.31,.025).rotation.z=-.52
  box(clock,0x183b33,.2,0,.14,.24,.05,.025)
  post(clock,0xd14b37,0,0,.15,.09,.05,.09).rotation.x=pi/2
  sign(gate,0,3.2,0,1.65,.35,'07:15','#216a4d',72)

  const worker55=h.worker(world,{badge:'55',seed:.4})
  worker55.g.scale.setScalar(2.22)
  tag(worker55.g,'worker55',1.15)
  const restingWorker=h.worker(world,{badge:'55',seed:.7})
  restingWorker.g.scale.setScalar(1.86)

  const factory=tag(group(world,0,.06,-.25),'factory',2.1)
  box(factory,0x1b754b,0,1.22,-2.58,9.4,2.55,.22)
  box(factory,0x8dce5d,0,2.5,-2.58,9.55,.22,.34)
  sign(factory,0,2.18,-2.42,4.7,.58,'LEAF · WORKSHOP 1001','#175e40',60)
  for(const d of [-1,1])box(factory,0x185b40,d*4.55,1.26,-2.52,.22,2.45,.26)
  for(const x of [-2.7,-.9,.9,2.7]){
    const window=group(factory,x,1.58,-2.43)
    box(window,0x15553a,0,0,.02,.9,.64,.08)
    box(window,0xc7f07c,0,0,.075,.72,.47,.025)
    box(window,0x15553a,0,0,.1,.04,.49,.02)
  }
  const tanks=[]
  for(const [x,z,scale] of [[-3.25,-1.25,1],[-2.05,-1.76,.9],[-.82,-1.28,1.05]]){
    const tank=tag(group(factory,x,0,z),'collect',.78)
    h.bucket(tank,0xd5e85e,0,.93,0,.62,.55,1.72)
    h.bucket(tank,0x6eaa40,0,1.84,0,.68,.68,.25)
    h.bucket(tank,0x2e7848,0,1.71,0,.48,.48,.07)
    for(let k=0;k<6;k++){
      const motor=h.worker(tank,{seed:k+1});motor.g.scale.setScalar(1.16);motor.g.position.set(.26*cos(k),.42,-.02)
      tank.add(motor.g)
    }
    h.ring(tank,0xf0cf46,0,.94,.63,.36,.05,1,1)
    tanks.push(tank)
  }
  for(const [a,b] of [[[-3.25,1.85,-1.25],[-2.05,2.02,-1.76]],[[-2.05,2.02,-1.76],[-.82,1.86,-1.28]],[[-.82,1.74,-1.28],[-.2,1.28,-.45]]]){
    h.twig(factory,0x3b8759,a,b,.13)
    h.twig(factory,0xf1d961,a.map((v,i)=>i===1?v-.17:v),b.map((v,i)=>i===1?v-.17:v),.045)
  }
  const mixer=tag(group(factory,.45,0,.16),'mixer',1.3)
  h.bucket(mixer,0x1e6748,0,.79,0,1.12,.92,1.55)
  h.bucket(mixer,0x66b648,0,1.58,0,1.18,1.18,.17)
  h.ring(mixer,0xbeec66,0,1.66,0,1.02,.07,1,1)
  const liquid=meshLiquid(mixer)
  function meshLiquid(p){
    const surf=h.mesh(p,new T.CircleGeometry(1.01,40),0xc9ef4d,0,1.64,0,{roughness:.35})
    surf.rotation.x=-pi/2;return surf
  }
  const paddle=group(mixer,0,1.62,0)
  for(let k=0;k<3;k++){
    const arm=box(paddle,0xf2df6a,0,.1,0,.14,.16,1.02)
    arm.rotation.y=k*tau/3
  }
  post(paddle,0x1a593d,0,.18,0,.18,.55,.18)

  const conveyor=tag(group(factory,2.62,.22,.45),'produce',1.28)
  box(conveyor,0x1b4e46,0,.66,0,4.35,.18,.95)
  box(conveyor,0x78c8a3,0,.77,0,4.15,.04,.72)
  for(const x of [-2.1,-1.05,0,1.05,2.1]){
    const roller=post(conveyor,0x142f33,x,.72,0,.22,.78,.22)
    roller.rotation.x=pi/2
  }
  for(const z of [-.38,.38])box(conveyor,0x2e8764,0,.98,z,4.35,.13,.09)
  const sugarBin=tag(group(factory,4.05,.3,.4),'sugar',1.1)
  h.bucket(sugarBin,0xf2c84b,0,.75,0,.78,.61,1.3)
  h.bucket(sugarBin,0x8d5e27,0,1.41,0,.7,.7,.12)
  sign(sugarBin,0,1.93,.84,1.25,.34,'SUGAR','#9a5a20',74)
  const cubes=Array.from({length:7},(_,i)=>{
    const c=box(factory,i%2?0xfff8e5:0xf8e09c,0,1.04,0,.3,.29,.3)
    c.userData.phase=i/7;return c
  })
  for(const z of [-1.05,.95]){
    const pipe=post(factory,0x3b7f9c,3.7,1.85,z,.17,3.4,.17)
    pipe.rotation.z=pi/2
  }
  const oxygenOutlet=tag(group(factory,5.0,1.45,.42),'oxygen',.95)
  h.bucket(oxygenOutlet,0x4ea8c8,0,0,0,.48,.48,.95).rotation.z=pi/2
  h.ring(oxygenOutlet,0xe9fbff,.42,0,0,.42,.06,1,1).rotation.set(0,pi/2,0)
  for(let i=0;i<4;i++){
    const ov=box(oxygenOutlet,0x9ce8f7,-.4-i*.1,1.1,0,.16,.38,.4)
    ov.rotation.x=Math.PI/2
    h.ring(oxygenOutlet,0x9ce8f7,.2+i*.24,1.1,0,.22,.055,1,1)
  }

  const sunGroup=tag(group(world,-2.05,5.45,-2.4),'sunlight',1.4)
  const sunBall=oval(sunGroup,0xffd842,0,0,0,1.18,1.18,1.18)
  const sunRays=[]
  for(let i=0;i<12;i++){
    const ray=box(sunGroup,0xffe36e,0,0,0,.16,1.08,.16)
    const a=i*tau/12
    ray.position.set(cos(a)*1.64,sin(a)*1.64,-.05)
    ray.rotation.z=a-pi/2;sunRays.push(ray)
  }
  const beams=group(world,-1.5,2.9,-.8)
  for(let i=0;i<3;i++){
    const m=new T.MeshBasicMaterial({color:0xffe66b,transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false})
    const beam=put(beams,new T.Mesh(new T.PlaneGeometry(.52+i*.22,5.8),m),-.74+i*.7,0,0)
    beam.rotation.z=-.42;beam.rotation.y=.2
  }
  const co2s=Array.from({length:7},(_,i)=>{
    const m=h.co2(world);tag(m,'collect',.28);m.userData.phase=i/7;return m
  })

  const rootZone=tag(group(world,.15,.06,3.24),'root',1.35)
  box(rootZone,0x9a5c2d,0,.38,0,4.45,.78,1.7)
  box(rootZone,0xb87636,0,.14,0,4.4,.28,1.7)
  box(rootZone,0x74b14d,0,.83,0,4.52,.12,1.74)
  for(let i=0;i<22;i++){
    const rock=oval(rootZone,i%3?0xbaa58e:0x8d806f,(random()-.5)*3.95,.11+random()*.52,.86+random()*.035,.17+random()*.12,.1+random()*.11,.08+random()*.05)
    rock.rotation.y=random()*pi
  }
  const roots=group(rootZone,0,0,0),rootPts=[[-1.35,.72,.88],[-.46,.5,.88],[.22,.74,.88],[-1.02,.26,.88],[1.28,.28,.88]]
  for(const [x,y] of rootPts){
    h.twig(roots,0xe7b875,[.08,.74,.88],[x,y,.88],.085)
    h.twig(roots,0xd4955b,[x,y,.88],[x+(x<0?-.4:.4),Math.max(.12,y-.15),.92],.052)
    h.twig(roots,0xd4955b,[x,y,.88],[x+(x<0?-.24:.24),Math.min(.7,y+.09),.86],.046)
  }
  fuse(roots)
  const stem=tag(group(world,.15,.06,3.24),'stem',1.25)
  h.twig(stem,0x237d43,[0,.84,.86],[0,2.58,-.65],.125)
  for(let i=0;i<4;i++){
    const s=i?1:-1
    const f=(i+1)/5
    h.leaf(stem,0x58b64e,s*.4,.84+1.74*f,.86-1.51*f,.84,.4,s*.64,s*.42)
  }
  const waterPath=[[.12,.38,4.18],[.2,.88,4.16],[.22,1.45,3.82],[.18,2.05,3.18],[.1,2.52,2.45],[.12,2.62,1.55]]
  const waterPipe=group(world)
  for(let i=1;i<waterPath.length;i++)h.twig(waterPipe,0x67c7e6,waterPath[i-1],waterPath[i],.055)
  fuse(waterPipe)
  const waterGroup=tag(group(world),'water',1.0)
  const drops=Array.from({length:8},(_,i)=>{
    const d=oval(waterGroup,0x77d9f4,0,0,0,.2,.27,.2);d.userData.phase=i/8;return d
  })

  const growth=tag(group(world,-3.02,.14,1.48),'growth',.9)
  h.bucket(growth,0xb96b36,0,.31,0,.62,.45,.62)
  h.bucket(growth,0x704521,0,.63,0,.54,.54,.11)
  const growStem=post(growth,0x3e964a,0,1.18,0,.12,1.22,.12)
  const growLeaves=[]
  for(let i=0;i<4;i++){
    const d=i%2?1:-1
    const g=h.leaf(growth,0x65c357,d*.42,.92+i*.29,0,.86,.42,d>0?-.25:.25,d*.35)
    growLeaves.push(g)
  }
  const bud=oval(growth,0xffd958,0,1.93,0,.46,.46,.46)
  for(let i=0;i<5;i++){
    const petal=oval(growth,0xfff7df,cos(i*tau/5)*.24,1.93,sin(i*tau/5)*.24,.29,.16,.29)
  }
  fuse(growStem);fuse(bud)

  const breath=tag(group(world,4.55,.1,2.22),'breathe',1.35)
  post(breath,0x9ed9bd,0,.04,0,2.55,.12,2.15)
  const kid=student(0,breath);kid.g.scale.setScalar(1.42);kid.g.position.set(-.52,.1,.2);kid.g.rotation.y=.4
  const bunny=h.rabbit(breath);bunny.scale.setScalar(1.18);bunny.position.set(.58,.05,.16);bunny.rotation.y=-.5
  sign(breath,0,2.33,-.22,2.12,.43,'OXYGEN → BREATHE','#1f768c',62)
  const breathBubbles=Array.from({length:5},()=>h.o2(world))

  const rest=tag(group(world,5.55,.12,-2.02),'rest',1.3)
  box(rest,0x21445c,0,.16,-.12,3.85,.24,2.46)
  for(const d of [-1,1]){
    post(rest,0x173249,d*1.35,1.18,0,.12,2.2,.12)
    oval(rest,0xf4c54d,d*1.35,2.35,0,.19,.19,.19)
  }
  const hammock=oval(rest,0x5aa9a2,0,1.08,0,2.65,.28,1.02)
  hammock.rotation.z=.04
  for(let i=0;i<4;i++)oval(rest,0x95d8ca,-.8+i*.53,1.17,.3*sin(i*1.2),.32,.19,.34)
  sign(rest,0,2.78,-.1,1.58,.39,'REST','#1f3c54',76)
  const moon=tag(group(rest,1.58,2.54,-.22),'moon',.7)
  oval(moon,0xfff2ac,0,0,0,.88,.88,.88)
  oval(moon,0x21445c,.27,.14,.17,.5,.58,.22)
  const stars=Array.from({length:6},(_,i)=>{
    const s=oval(rest,0xffeb99,-1.45+i*.52,2.24+.16*sin(i*2),-.55,.14,.14,.14)
    s.userData.phase=i/6;return s
  })

  const earth=tag(group(world,-5.4,.12,-2.35),'earth',1.65)
  const globe=group(earth,0,1.72,0)
  oval(globe,0x2b8bc2,0,0,0,3.25,3.25,3.25)
  for(const [x,y,z,w,d] of [[-.7,.56,1.16,1.15,.65],[.66,.16,1.27,.93,.58],[-.22,-.62,1.18,1.05,.56],[.88,-.42,1.0,.7,.5]]){
    const land=oval(globe,0x66b85d,x,y,z,w,.3,d)
    land.lookAt(x*2,y*2,z*2)
  }
  for(const [x,y,z] of [[-.8,.9,1.08],[.4,-.1,1.36],[.66,.74,.95]])oval(globe,0xf4f7e7,x,y,z,.64,.16,.3)
  const earthTrees=[]
  for(let i=0;i<9;i++){
    const a=i*tau/9,x=cos(a)*2.35,z=sin(a)*2.0
    const tree=group(earth,x,.28,z)
    post(tree,wood,0,.55,0,.15,1.1,.15)
    for(let k=0;k<3;k++)oval(tree,[0x2f8b4d,0x57af50,0x84c755][k],0,1.24+k*.23,0,.88-k*.12,.8-k*.06,.88-k*.12)
    earthTrees.push(tree)
  }
  sign(earth,0,3.72,-.04,2.35,.42,'MILLIONS OF PLANTS','#1f6f48',58)

  const stationWorkers=Array.from({length:6},(_,i)=>{
    const w=h.worker(factory,{seed:i*.7+1})
    w.g.scale.setScalar(1.35)
    const pos=[[-3.18,.26,-.65],[-2.03,.26,-1.15],[-.88,.26,-.7],[-.55,.26,.86],[.95,.26,1.02],[2.08,.26,.78]][i]
    w.g.position.set(...pos);w.g.rotation.y=i<3?0:(i===3?.6:i===4?-.2:1.7)
    return w
  })
  tag(stationWorkers[1].g,'workers',.85)
  stationWorkers.forEach(w=>{w.g.position.y+=.02})

  const keys=[
    [0,0,1.0,0,36,-5,68],[2.7,-5.25,1.45,2.5,9,8,20],[5.6,-5.35,1.45,2.5,7.8,18,20],
    [8.1,-4.15,1.6,1.55,10,8,21],[10.8,0,1.55,0,21,-7,36],[13.2,0,1.45,-.2,12.5,7,23],
    [16.0,.45,1.45,0,14,-10,24],[19.2,-2.15,3.25,-1.9,11.8,8,18],[22.1,.4,1.2,3.1,11.6,-8,23],
    [25.2,.35,1.65,2.75,10,-10,21],[28.5,.35,1.55,1.9,11,16,22],[31.5,.45,1.55,.1,9.5,4,22],
    [34.3,.5,1.48,.16,8.5,-12,22],[37.3,2.55,1.22,.44,9.2,8,22],[40.2,-2.95,1.45,1.45,8.8,-12,19],
    [43.1,.7,1.48,.3,12.5,3,25],[46.0,4.55,1.2,1.56,8.6,18,19],[49.1,4.55,1.05,1.72,7.2,-8,19],
    [52.2,.2,1.42,0,14,12,27],[54.7,0,1.4,0,15,-7,27],[57.4,5.55,1.35,-1.75,9.5,10,22],
    [59.7,-5.35,1.95,-2.2,12.7,-12,27],[62.1,-5.3,1.72,-2.2,10.8,8,34],[64.8,0,1.15,0,30,12,47],[68.4,0,1.2,0,36,-5,68]
  ]

  function animate(t){
    const vpop=(o,n)=>pop(o,overview?1:n),vflat=(o,n)=>flatten(o,overview?1:n)
    const night=span(t,53.8,59.2,2.1)*(1-ramp(t,64.2,68,1.5))
    if(!overview&&rig.scene){
      rig.sun.intensity=2.05-1.4*night
      const bg=new T.Color(0xdcebc5),dusk=new T.Color(0x263c58)
      rig.scene.background.copy(bg).lerp(dusk,night)
    }
    vpop(world,ramp(t,.12,1.55))
    vpop(gate,ramp(t,.35,1.7)*(1-span(t,10.7,13.8,1.1)))
    clock.rotation.z=-.06*sin(t*.8)
    vpop(factory,ramp(t,.85,2.2))
    vpop(sunGroup,ramp(t,.55,1.75)*(1-.55*night))
    sunGroup.rotation.z=.12*t
    sunRays.forEach((r,i)=>r.scale.y=.86+.16*sin(t*2.2+i*.7))
    beams.children.forEach((b,i)=>b.material.opacity=(.13+.055*sin(t*1.2+i))*(1-.8*night))
    tanks.forEach((tk,i)=>{
      const active=span(t,10.2,53.8,.8)
      tk.rotation.y=.02*sin(t*1.4+i)*(1-active*.6)
      tk.scale.y=overview?1:1-.025*sin(t*3+i)
    })
    mixer.rotation.y=.05*sin(t*.8)
    paddle.rotation.y=.25*t+1.2*span(t,28,42,.8)
    liquid.scale.setScalar(.76+.24*ramp(t,28.3,33.2))
    liquid.rotation.z=t*.9
    vpop(conveyor,ramp(t,26,30.5))
    vpop(sugarBin,ramp(t,32.5,36.5))
    vpop(oxygenOutlet,ramp(t,41.8,44.2))
    cubes.forEach((c,i)=>{
      const u=(t*.26+c.userData.phase)%1
      if(overview)c.position.set(-1.25+i*1.05,1.04,.05+i%2*.12)
      else c.position.set(mix(-1.55,2.2,u),1.04,.45+sin(i+u*4)*.1)
      c.rotation.y=t*1.7+i;c.rotation.x=.45*sin(t*2+i)
      vpop(c,span(t,30.8,52,2.2))
    })
    co2s.forEach((m,i)=>{
      const u=(t*.13+m.userData.phase)%1
      const p=along([[-3.1,5.05,-2.15],[-2.65,3.55,-1.5],[-2.2,2.1,-.72],[-1.3,1.62,-.85]],u)
      m.position.set(...p);m.rotation.y=t*1.3+i;m.rotation.z=.4*sin(t*2+i)
      vpop(m,span(t,16.4,34.8,2.3))
    })
    const working=span(t,10.5,54.2,1.4)
    stationWorkers.forEach((w,i)=>{
      w.pose(t,.18*sin(t*2+i),0,0,.55+.25*sin(t*3.4+i),0)
      w.g.position.y=.28+.05*sin(t*4+i)
    })
    const path=[[-4.25,.07,2.2],[-3.45,.09,1.55],[-2.05,.17,.9],[-.1,.29,.15],[.25,.31,-.1],[.4,.31,.8]]
    const walkIn=ramp(t,2.7,10.5),walkFactory=ramp(t,10.5,14,2)
    const wp=along(path,walkIn)
    if(t<52.6){
      worker55.g.position.set(wp[0]+walkFactory*.9,wp[1]+walkFactory*.12,wp[2]+walkFactory*(-.35))
      worker55.g.rotation.y=mix(.15,1.05,ramp(t,4,10.5))
      worker55.pose(t,span(t,2.7,10.5,.45),0,0,working*(.5+.32*sin(t*4.4)),0)
      vpop(worker55.g,2.22*ramp(t,1.3,2.7)*(1-ramp(t,54.2,55.8)))
    }else{
      const rp=along([[1.3,.28,.25],[3.1,.1,-.7],[5.3,1.05,-1.9]],ramp(t,54.2,57.2))
      worker55.g.position.set(...rp);worker55.g.rotation.y=mix(1.05,2.75,ramp(t,54.2,57.2))
      worker55.pose(t,span(t,54.2,57.1,.45),0,0,0,0)
      vpop(worker55.g,2.22*ramp(t,54.2,55.8)*(1-ramp(t,57.2,58.3)))
    }
    if(!overview){
      restingWorker.g.position.set(5.6,1.25,-1.92)
      restingWorker.g.rotation.set(0,1.32,-1.36)
      restingWorker.pose(t,0,0,0,0,0)
      vpop(restingWorker.g,1.86*ramp(t,56.9,57.7))
    }else{
      restingWorker.g.position.set(5.36,1.1,-1.78)
      restingWorker.g.rotation.set(0,1.45,-1.25)
      restingWorker.pose(0,0,0,0,0,0)
      vpop(restingWorker.g,1.86)
    }
    vpop(rootZone,ramp(t,1.1,2.6))
    vpop(stem,ramp(t,1.4,3))
    const stream=span(t,21.5,35.2,2.2)
    drops.forEach((d,i)=>{
      const u=(t*.24+i/drops.length)%1,p=along(waterPath,u)
      d.position.set(p[0]+.07*sin(t*4+i),p[1],p[2])
      const k=(overview?1:Math.max(.001,stream))*(.72+.28*sin(u*pi))
      d.scale.set(.2*k,.27*k,.2*k)
      d.rotation.y=t*2+i
    })
    vpop(growth,ramp(t,37.8,40.2))
    const grow=overview?1:ramp(t,39.2,42.7)
    growth.scale.y=.42+.58*grow
    growLeaves.forEach((l,i)=>{l.rotation.z=(i%2?.32:-.32)+.06*sin(t*2+i);l.scale.x=(.45+.55*grow)*(1+.05*sin(t*2+i))})
    vpop(bud,overview?1:ramp(t,40.8,42.7))
    vpop(breath,ramp(t,42.5,45.6))
    kid.pose(t,0,span(t,45,48,.6),0,0,0)
    kid.g.position.y=.1+.045*sin(t*2.2)
    bunny.scale.y=1.18+.04*sin(t*2.2)
    breathBubbles.forEach((b,i)=>{
      const u=(t*.34+i/breathBubbles.length)%1,p=along([[3.4,1.55,.35],[4.0,1.7,1.1],[4.3,1.9,1.9]],u)
      b.position.set(...p);b.rotation.y=t+i;vpop(b,span(t,45.4,52.4,1.8))
    })
    vpop(rest,ramp(t,53.8,57))
    vpop(moon,ramp(t,54,56.4))
    stars.forEach((s,i)=>{s.scale.setScalar(.14*(.8+.36*sin(t*3+i)));s.position.y=2.24+.15*sin(i*2)+.07*cos(t*2+i)})
    vpop(earth,ramp(t,57.8,60.6))
    globe.rotation.y=.16*sin(t*.45)
    earthTrees.forEach((tr,i)=>{tr.rotation.z=.04*sin(t*1.9+i)})
    if(overview){
      worker55.g.position.set(-2.5,.25,2.2)
      worker55.g.rotation.y=1.1
      worker55.pose(.4,0,0,0,.75,0)
      vpop(worker55.g,2.22)
      tanks.forEach((tk,i)=>{tk.visible=true;tk.scale.y=1})
      vpop(gate,1)
    }
  }
  return {world,keys,animate,aliases:{
    'quarter past seven':'clock',uniform:'worker55',plant:'factory',Workshop:'factory',Leaf:'factory',
    workers:'workers',collect:'collect',sunlight:'sunlight',Root:'root',rise:'water',Stem:'stem',
    mix:'mixer',produce:'produce',sugar:'sugar',growth:'growth',oxygen:'oxygen',breathe:'breathe',
    dark:'moon',rest:'rest','millions of':'earth',earth:'earth','natural world':'earth'
  },targets}
}

export function teaStory(rig,{overview=false}={}){
  const {group,put,box,oval,post,fuse,sign,texture,student,random,pop,flatten,ramp,span,mix,clamp}=rig
  const h=makeHelpers(rig)
  const targets=[],tag=(o,key,r=.7)=>{o.userData.term=key;o.userData.radius=r;targets.push(o);return o}
  const world=group(rig.root,0,.31,0),island=group(world)
  post(island,0x46775d,0,-.27,0,16.7,.38,11.0)
  post(island,0x94cd71,0,-.075,0,16.54,.2,10.86)
  oval(island,0xe2d4ad,0,.08,1.5,15.4,.17,1.65)
  oval(island,0x7fc360,0,.09,-.55,14.6,.16,6.5)
  for(const [x,z,rz] of [[-2.6,-.1,1.3],[-1.35,.65,1.1],[.55,.45,1.35],[1.85,-.15,1.1],[3.6,.55,1.2]])oval(island,0xf2e5c2,x,.185,z,.68,.02,.38).rotation.y=rz

  // Zone 1 — tea garden, giant cup and health/culture boards.
  const garden=group(world,-5.15,.12,-1.7)
  const hill1=oval(garden,0x4c9160,0,.55,0,6.45,1.15,4.15)
  const hill2=oval(garden,0x76b85e,0,.93,-.1,4.95,.75,3.12)
  const hill3=oval(garden,0x9bcf66,0,1.26,-.2,3.2,.55,2.0)
  const bushes=[]
  for(let row=0;row<3;row++){
    for(let k=0;k<6-row;k++){
      const x=-2.4+row*.3+k*(.98-row*.11),z=1.22-row*.73
      const b=group(garden,x,1.06+row*.22,z)
      oval(b,0x2f8150,0,0,0,.54,.52,.54)
      oval(b,0x57aa52,.12,.17,.12,.38,.31,.38)
      oval(b,0x9bd05f,-.13,.18,-.05,.28,.24,.28)
      for(let f=0;f<2;f++)oval(b,f?0xf4a4a8:0xffdc66,sin(k*2+row+f)*.25,.27,.2*cos(k+row),.11,.09,.11)
      fuse(b);bushes.push(b)
    }
  }
  const leafField=[]
  for(let i=0;i<14;i++){
    const l=h.leaf(garden,0x64b252,(random()-.5)*5.7,1.03+random()*.45,(random()-.5)*3.2,.36+random()*.23,.18,.45+random()*1.7,.32)
    leafField.push(l)
  }

  const teaCup=tag(group(world,-3.5,.12,1.62),'tea',1.45)
  h.bucket(teaCup,0xe9f0ec,0,.18,0,1.5,1.34,.14)
  h.ring(teaCup,0x5b9ac4,0,.25,0,1.39,.055,1,1)
  h.bucket(teaCup,0xfffbef,0,1.06,0,1.09,.7,1.57)
  h.ring(teaCup,0x4e8cb7,0,1.86,0,1.04,.085,1,1)
  h.ring(teaCup,0xf6e7c6,0,1.8,0,.91,.05,1,1)
  const teaSurface=h.mesh(teaCup,new T.CircleGeometry(1,44),0xbc7628,0,1.77,0,{roughness:.32})
  teaSurface.rotation.x=-pi/2
  const teaSwirl=h.mesh(teaCup,new T.RingGeometry(.24,.34,36),0xe4a24d,0,1.786,0,{roughness:.3,transparent:true,opacity:.75})
  teaSwirl.rotation.x=-pi/2
  const cupHandle=h.mesh(teaCup,new T.TorusGeometry(.58,.125,12,42,pi*1.32),0xfffbef,1.17,1.04,0)
  cupHandle.rotation.z=-pi*.64
  for(let i=0;i<3;i++){
    const l=h.leaf(teaCup,0x3d964b,.18*cos(i*2.1),1.82,.18*sin(i*2.1),.42,.21,i*.9,.2)
    l.userData.phase=i/3;l.userData.orbit=l
  }
  const cupSteam=h.steam(teaCup,0,2.02,0,5,.28)
  const gardenSign=group(world,-5.98,0,.72)
  box(gardenSign,0xf1c945,0,3.12,0,3.82,.7,.1)
  box(gardenSign,0x1d6952,0,3.12,.015,3.68,.58,.11)
  sign(gardenSign,0,3.12,.08,3.56,.52,'TEA · No. 1 DRINK','#1d6952',54)
  for(const d of [-1,1])post(gardenSign,0x9a6a3b,d*1.36,1.5,0,.11,2.9,.11)

  const healthBoard=tag(group(world,-6.76,.18,1.08),'health',.92)
  post(healthBoard,0xf8f5e8,0,1.38,0,1.58,.16,1.58).rotation.x=pi/2
  post(healthBoard,0x3b9e66,0,1.38,.1,1.22,.16,1.22).rotation.x=pi/2
  box(healthBoard,0xfffbee,0,1.38,.16,.62,.2,.06)
  box(healthBoard,0xfffbee,0,1.38,.16,.2,.62,.06)
  sign(healthBoard,0,2.35,.1,1.56,.36,'HEALTH','#2d8057',70)

  const cultures=tag(group(world,-7.18,.18,-1.7),'cultures',1.05)
  oval(cultures,0x2f8fc3,0,1.34,0,2.06,2.06,2.06)
  for(const [x,y,z,w,d] of [[-.38,.38,.75,.74,.42],[.47,.08,.78,.58,.38],[-.08,-.4,.81,.64,.36]]){
    const land=oval(cultures,0x77be64,x,1.34+y,z,w,.22,d)
    land.lookAt(x*2,1.34+y*2,z*2)
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4+.4
    const c=h.cup(cultures,cos(a)*1.42,1.26,sin(a)*1.42,.62,i%2?0x9a5d25:0x5c9a5f)
    c.rotation.y=-a+pi/2
  }
  sign(cultures,0,2.64,0,1.9,.38,'MANY CULTURES','#236c71',60)

  // Zone 2 — Chengdu teahouse and Feng Tao's story.
  const chengdu=group(world,-.65,.1,.95)
  const teahouse=tag(group(chengdu),'teahouses',1.6)
  box(teahouse,0xd8c9ad,0,.11,0,6.75,.22,4.35)
  box(teahouse,0xf4d79f,0,1.25,-2.05,5.7,2.42,.2)
  box(teahouse,0x8e4d34,0,2.48,-2.22,5.95,.24,.34)
  sign(teahouse,0,2.8,.15,4.45,.52,'CHENGDU TEAHOUSE','#7e3f2c',56)
  for(const x of [-1.8,0,1.8]){
    box(teahouse,0x7b402f,x,1.23,-1.92,1.18,1.42,.12)
    box(teahouse,0xf7e9c2,x,1.23,-1.85,.93,1.16,.08)
    for(const dx of [-.2,0,.2])box(teahouse,0x7b402f,x+dx,1.23,-1.79,.045,1.08,.05)
    for(const dy of [-.27,0,.27])box(teahouse,0x7b402f,x,1.23+dy,-1.79,.97,.045,.05)
  }
  for(const x of [-2.72,2.72]){
    for(const z of [-1.38,.42])post(teahouse,0x8c422d,x,1.42,z,.15,2.75,.15)
  }
  box(teahouse,0x2e6d5b,0,2.94,-1.08,6.35,.24,2.3)
  const roofA=box(teahouse,0x3b7f68,0,3.28,-1.08,5.55,.28,1.85)
  roofA.rotation.x=.04
  const roofCap=h.mesh(teahouse,new T.ConeGeometry(1,1,4),0x285b50,0,3.72,-1.08)
  roofCap.scale.set(3.42,.62,1.8);roofCap.rotation.y=pi/4
  box(teahouse,0xf2c34d,0,4.02,-1.08,2.45,.14,.16)
  for(const [x,z] of [[-2.95,-1.08],[2.95,-1.08]]){
    const tip=post(teahouse,0xf2c34d,x,3.03,z,.09,.72,.09)
    tip.rotation.z=x<0?-.65:.65
  }
  for(const [x,z,sc] of [[-3.65,-1.55,.72],[1.9,-1.95,.58]]){
    const mini=group(teahouse,x,0,z);mini.scale.setScalar(sc)
    box(mini,0xf1d39a,0,.9,0,2.5,1.8,.2)
    box(mini,0x3b7f68,0,2.08,0,3.05,.22,1.12)
    const mr=h.mesh(mini,new T.ConeGeometry(1,1,4),0x2e6257,0,2.52,0);mr.scale.set(1.64,.55,.9);mr.rotation.y=pi/4
  }
  for(let i=0;i<4;i++){
    const lx=i<2?-2.3+i*.45:2.05+(i-2)*.45
    post(teahouse,0x6e3424,lx,2.37,-1.58,.14,.28,.14)
    oval(teahouse,0xe95942,lx,2.18,-1.58,.25,.32,.25)
    oval(teahouse,0xf7ce55,lx,2.01,-1.58,.08,.22,.08)
  }

  const table2=group(chengdu,0,0,1.14)
  h.bucket(table2,0x7c4e2d,0,.64,0,.22,.34,1.05)
  h.bucket(table2,0xa9683d,0,1.22,0,1.18,1.18,.16)
  h.ring(table2,0x704226,0,1.31,0,1.12,.045,1,1)
  for(const [x,z,sc] of [[-1.48,.06,.85],[1.48,.06,.85],[-.92,1.13,.8],[.92,1.13,.8]]){
    const stool=group(table2,x,0,z);stool.scale.setScalar(sc)
    h.bucket(stool,0x8b5a36,0,.28,0,.4,.36,.5)
  }
  const tableCups=[
    h.cup(table2,-.5,1.31,.72,.92,0xa9b54d),
    h.cup(table2,.32,1.31,.7,.9,0xa9b54d),
    h.cup(table2,-.05,1.31,1.06,.82,0xa9b54d)
  ]
  tag(tableCups[0],'green tea',.45)
  const kettle=group(table2,.73,1.31,.58)
  h.bucket(kettle,0xc97835,0,.3,0,.38,.29,.6)
  h.bucket(kettle,0x965320,0,.63,0,.28,.28,.1)
  oval(kettle,0x6f3a1e,0,.74,0,.14,.1,.14)
  h.twig(kettle,0xc97835,[.32,.34,0],[.78,.69,0],.08)
  const handleK=h.mesh(kettle,new T.TorusGeometry(.31,.045,9,28,pi*1.35),0x4a2a19,0,.57,0)
  handleK.rotation.z=-pi*.3
  const stream=box(table2,0xc58d36,0,1.47,0,.07,.72,.07)
  stream.rotation.z=.72;stream.visible=false

  const grandpa=h.person(chengdu,{shirt:0x8a5438,pants:0x4b3a30,grey:true,beard:true,seed:.3})
  grandpa.g.scale.setScalar(2.02);grandpa.g.position.set(-1.05,.25,.35);grandpa.g.rotation.y=.12
  tag(grandpa.g,'grandpa',.78)
  const friendA=h.person(chengdu,{shirt:0x4b7890,pants:0x39444f,grey:true,seed:1.3})
  friendA.g.scale.setScalar(1.86);friendA.g.position.set(-2.03,.25,.42);friendA.g.rotation.y=.25
  const feng=h.person(chengdu,{shirt:0x3b9b68,pants:0x303c48,seed:2.1})
  feng.g.scale.setScalar(1.94);feng.g.position.set(.45,.25,.37);feng.g.rotation.y=-.08
  const friendB=h.person(chengdu,{shirt:0xd4a13d,pants:0x374c5e,seed:2.9})
  friendB.g.scale.setScalar(1.82);friendB.g.position.set(1.48,.25,.42);friendB.g.rotation.y=-.22
  const chengduSteam=h.steam(table2,0,1.57,.86,5,.58)

  const suitcase=tag(group(world,2.25,.22,1.92),'abroad',.82)
  box(suitcase,0xc56b42,0,.54,0,1.12,.78,.44)
  box(suitcase,0x9b492d,0,.54,0,1.15,.1,.47)
  box(suitcase,0x384b58,.42,.54,.24,.12,.78,.035)
  box(suitcase,0x384b58,-.42,.54,.24,.12,.78,.035)
  const suitHandle=h.mesh(suitcase,new T.TorusGeometry(.24,.055,8,20,pi),0x303b45,0,.95,0)
  suitHandle.rotation.z=pi
  sign(suitcase,0,.56,.23,.72,.23,'STUDY','#526d81',66)

  const plane=group(world,0,0,0)
  box(plane,0xfffdf5,0,0,0,1.3,.24,.28)
  box(plane,0xe85d4e,0,.28,0,.62,.72,.12).rotation.z=.2
  box(plane,0x5c9dd1,0,-.02,0,2.25,.1,.64)
  box(plane,0x5c9dd1,0,.08,-.26,.55,.08,.86)
  oval(plane,0x3a769f,0,0,.35,.24,.24,.48)
  fuse(plane)

  const warmHeart=tag(group(chengdu,0,2.48,1.2),'warm',.62)
  oval(warmHeart,0xff6868,-.22,0,0,.53,.53,.28)
  oval(warmHeart,0xff6868,.22,0,0,.53,.53,.28)
  const tip=h.mesh(warmHeart,new T.ConeGeometry(.47,.72,24),0xff6868,0,-.42,0)
  tip.rotation.z=pi
  const warmGlow=h.ring(chengdu,0xffcf66,0,1.35,1.12,.76,.06,1,1)
  warmGlow.material.transparent=true;warmGlow.material.opacity=.6

  // Zone 3 — British house, afternoon tea table and family.
  const british=group(world,5.15,.1,.35)
  const lawn=tag(group(british),'yard',1.5)
  oval(lawn,0x70b55d,0,.18,1.18,5.8,.2,4.3)
  const house=tag(group(british,0,0,-1.78),'Brits',1.7)
  box(house,0xa76547,0,1.62,0,5.55,3.12,1.25)
  for(let y=0;y<5;y++)for(let k=0;k<8;k++)box(house,k%3===0?0xb67756:0x9c5c41,-2.36+k*.67,.36+y*.62,.645,.61,.055,.024)
  const roof=h.mesh(house,new T.ConeGeometry(1,1,4),0x7b3c32,0,3.5,0)
  roof.scale.set(3.75,.86,2.08);roof.rotation.y=pi/4
  box(house,0x7a4035,1.65,4.3,-.2,.54,1.25,.54)
  box(house,0xe0d2b6,1.65,4.96,-.2,.68,.15,.68)
  for(const x of [-1.45,1.35]){
    box(house,0xfff8e4,x,1.82,.67,1.08,1.22,.075)
    box(house,0x9ed3db,x,1.82,.72,.87,1.01,.035)
    box(house,0xfff8e4,x,1.82,.75,.07,1.02,.025)
    box(house,0xfff8e4,x,1.82,.75,.88,.07,.025)
  }
  box(house,0xfff8e4,0,1.12,.665,1.0,2.1,.085)
  box(house,0x487a83,0,1.08,.72,.77,1.9,.05)
  oval(house,0xf3c44c,.36,1.08,.77,.1,.1,.07)
  sign(house,0,2.56,.76,1.55,.34,'HOME','#7d4033',74)
  box(house,0xf1d6a0,0,3.28,2.16,2.55,.58,.1)
  sign(house,0,3.28,2.22,2.39,.45,'AFTERNOON TEA','#3b725e',50)
  for(let i=0;i<8;i++){
    const x=-2.55+i*.72
    if(i!==4)post(lawn,0xfff6df,x,.78,-.64,.085,1.15,.085)
    if(i!==4)oval(lawn,0xfff6df,x,.75,-.64,.32,.48,.12)
  }
  box(lawn,0xfff6df,0,.38,-.64,5.2,.09,.12)
  box(lawn,0xfff6df,0,.91,-.64,5.2,.09,.12)
  for(let i=0;i<12;i++){
    const x=(random()-.5)*5.1,z=-.55+random()*2.35
    if(abs(x)<1.35&&z>.1)continue
    oval(lawn,i%3?0xe87882:0xffd867,x,.29,z,.24,.23,.24)
    post(lawn,0x4f9f54,x,.15,z,.03,.3,.03)
  }
  function abs(v){return Math.abs(v)}

  const teaTable=tag(group(british,0,0,1.14),'afternoon tea',1.42)
  h.bucket(teaTable,0xf7f2df,0,.62,0,.17,.27,1.0)
  h.bucket(teaTable,0xfffaf0,0,1.25,0,1.38,1.38,.15)
  h.ring(teaTable,0xc95b64,0,1.335,0,1.34,.045,1,1)
  const teapot=group(teaTable,-.25,1.33,-.06)
  oval(teapot,0xfffbef,0,.25,0,.62,.58,.62)
  h.bucket(teapot,0x4f91bd,0,.25,0,.295,.295,.17)
  h.bucket(teapot,0xfffbef,0,.55,0,.25,.25,.1)
  oval(teapot,0x4f91bd,0,.66,0,.13,.1,.13)
  h.twig(teapot,0xfffbef,[.24,.31,0],[.62,.52,0],.09)
  const potHandle=h.mesh(teapot,new T.TorusGeometry(.28,.05,8,28,pi*1.35),0x4f91bd,-.03,.38,0)
  potHandle.rotation.z=pi*.4
  const setCup=(slot)=>{
    const a=slot*pi/4
    const c=h.cup(teaTable,.98*cos(a),1.33,.98*sin(a),.78,0x9a5128)
    c.rotation.y=-a
    return c
  }
  for(const slot of [1,3,5,7])setCup(slot)
  const biscuitPlate=tag(group(teaTable,.4,1.34,.12),'biscuits',.63)
  biscuitPlate.scale.setScalar(.68)
  h.bucket(biscuitPlate,0xe8f2ec,0,.04,0,.48,.42,.07)
  for(let i=0;i<6;i++){
    const b=box(biscuitPlate,i%2?0xf0cc7a:0xf7d98d,(i%3-1)*.16,.14+Math.floor(i/3)*.09,.02*sin(i),.5,.12,.22)
    b.rotation.y=i*.19-.2
  }
  const britishSteam=h.steam(teaTable,.04,1.66,.76,5,.48)

  const emma=h.person(british,{shirt:0xd15d5f,pants:0x3e485c,grey:true,blouse:true,seed:3.2})
  emma.g.scale.setScalar(2.02);emma.g.position.set(-1.03,.24,.18)
  const husband=h.person(british,{shirt:0x3c72a0,pants:0x38434e,seed:4.1})
  husband.g.scale.setScalar(2.04);husband.g.position.set(.54,.24,.14)
  tag(husband.g,'husband',.78)
  const husbandCups=[0,2,4,6].map(setCup)
  const kid1=h.person(british,{shirt:0xe7a13b,pants:0x47617a,blouse:true,seed:5.1})
  kid1.g.scale.setScalar(1.92)
  const kid2=h.person(british,{shirt:0x4a9867,pants:0x3f4c5b,seed:6.2})
  kid2.g.scale.setScalar(1.88)
  const kids=tag(group(british),'adults',.8)
  kids.add(kid1.g);kids.add(kid2.g)

  const weekendSign=tag(group(british,-1.92,.28,-.42),'weekend',.58)
  box(weekendSign,0xfffbee,0,.65,0,1.2,.78,.09)
  box(weekendSign,0xce5d55,0,.94,0,1.28,.18,.13)
  sign(weekendSign,0,.64,.07,1.02,.36,'WEEKEND','#b8564f',62)

  const alldaySign=group(british,1.98,.22,-.32)
  post(alldaySign,0x7a4a31,0,.88,0,.065,1.76,.065)
  box(alldaySign,0xfff7e6,0,1.56,0,1.42,.56,.08)
  sign(alldaySign,0,1.56,.05,1.25,.38,'TEA ALL DAY','#9a5b2f',58)
  box(alldaySign,0x8d6d4f,0,1.13,0,.14,.42,.08)
  box(alldaySign,0x8d6d4f,.38,1.02,0,.09,.18,.08)

  const chatBubbles=Array.from({length:4},(_,i)=>{
    const g=tag(group(british),'chat',.38)
    oval(g,0xfffdf4,(i-1.5)*.72,2.72+(i%2)*.16,.58,.5,.38,.24)
    for(let k=0;k<3;k++)oval(g,0xe0a243,(i-1.5)*.72+(k-1)*.1,2.78+(i%2)*.16,.71,.06,.06,.035)
    const tail=h.mesh(g,new T.ConeGeometry(.095,.18,3),0xfffdf4,(i-1.5)*.72,2.47+(i%2)*.16,.61)
    tail.rotation.z=pi
    return g
  })
  const connectingRibbon=tag(group(british,0,0,1.08),'connecting',1.7)
  const ribbon=h.ring(connectingRibbon,0xffc64a,0,1.45,0,2.1,.075,1.06,.88)
  ribbon.material.transparent=true;ribbon.material.opacity=.78
  const ribbon2=h.ring(connectingRibbon,0xf47b86,0,1.5,0,1.72,.065,1.04,.86)
  ribbon2.material.transparent=true;ribbon2.material.opacity=.72

  // Small ambient details bridging the two cultures.
  const flyingLeaves=Array.from({length:10},(_,i)=>{
    const l=h.leaf(world,0x66b65c,(random()-.5)*12,2.2+random()*2.1,(random()-.5)*6.4,.28+random()*.2,.15,.4+random()*2,.25)
    l.userData.phase=i/10;l.userData.baseX=l.position.x;return l
  })

  const keys=[
    [0,0,1.1,0,36,-5,68],[1.8,-4.7,1.45,1.25,8.8,10,17],[5.0,-4.8,1.42,1.2,7.2,-8,19],
    [8.4,-5.7,2.35,-.52,10.5,12,17],[11.7,-5.8,1.58,-.95,9.4,-9,19],[14.4,-.65,1.48,.98,19,8,35],
    [18.1,-.98,1.55,.88,8.8,-9,19],[21.4,-.62,1.43,1.15,7.5,8,20],[24.8,.42,1.4,1.16,8.8,14,22],
    [27.7,-.34,1.42,1.18,8.2,-10,19],[30.8,-.6,1.35,1.22,7.1,10,18],[34.0,-.6,1.34,1.28,7.3,-8,18],
    [36.2,-.52,1.45,1.1,10.4,12,22],[38.5,5.15,1.64,.7,18.5,-8,34],[41.4,5.12,1.48,1.08,8.6,11,20],
    [44.6,5.15,1.47,1.45,7.8,-8,39],[47.4,5.12,1.48,1.33,8.4,6,31],[50.7,5.15,1.54,1.35,10.6,-4,24],
    [53.1,5.15,1.62,1.35,11.4,5,23],[56.4,5.15,1.62,1.32,9.8,-5,19],[59.2,5.15,1.62,1.32,9.6,5,21],
    [61.1,0,1.44,.1,28,0,48],[62.5,0,1.4,0,36,-4,68]
  ]

  function animate(t){
    const vpop=(o,n)=>pop(o,overview?1:n)
    if(!overview&&rig.scene){
      const warmBg=new T.Color(0xf1e2c4),coolBg=new T.Color(0xdce9e1)
      rig.scene.background.copy(warmBg).lerp(coolBg,span(t,37.2,61.6,4.3))
      rig.sun.intensity=2.05
    }
    vpop(world,ramp(t,.1,1.42))
    vpop(garden,ramp(t,.32,1.7))
    teaCup.rotation.y=.02*sin(t*.8)
    teaSwirl.rotation.z=t*.8
    teaCup.children.forEach(o=>{
      if(o.userData.phase!==undefined){
        const p=o.userData.phase
        o.position.x=.35*cos(t*.9+p*tau)
        o.position.z=.35*sin(t*.9+p*tau)
        o.position.y=1.83+.025*sin(t*2+p*tau)
        o.rotation.y=t*.8+p*tau
      }
    })
    cupSteam.forEach((s,i)=>{
      const u=(t*.28+i/cupSteam.length)%1
      s.position.set(s.userData.baseX+sin(t*1.4+i)*.24,s.userData.baseY+u*1.9,s.userData.baseZ)
      s.scale.setScalar(.42+u*1.08)
      s.material.opacity=.37*(1-u)*Math.min(1,u*5)
    })
    bushes.forEach((b,i)=>{b.rotation.z=.035*sin(t*1.5+i*.7);b.scale.y=1+.03*sin(t*2+i)})
    leafField.forEach((l,i)=>{
      l.position.y=1.06+.08*sin(t*1.4+i)
      l.rotation.z=.28+.12*sin(t*1.1+i)
    })
    const healthPulse=1+.06*span(t,5.8,11.8,.8)
    healthBoard.scale.setScalar(overview?1:healthPulse)
    healthBoard.rotation.y=.08*sin(t*.8)
    cultures.rotation.y=.1*sin(t*.7)
    cultures.scale.setScalar(overview?1:1+.03*sin(t*2))
    gardenSign.rotation.y=.02*sin(t*.7)

    vpop(chengdu,ramp(t,12.6,14.7))
    vpop(teahouse,ramp(t,12.7,14.7))
    const pour=overview?.55:span(t,17.8,23.8,.65)
    kettle.rotation.z=.58*pour
    kettle.position.y=1.31+.06*pour
    stream.visible=pour>.15
    stream.position.set(.32+.33*pour,1.44-.12*pour,.46-.16*pour)
    stream.rotation.z=.66
    stream.scale.y=.35+.65*pour
    grandpa.pose(t,0,.18*span(t,20.4,24.6,.8),.55*span(t,21,24.8,.8)+.35*span(t,30.8,34,.8),pour*.5,0)
    friendA.pose(t,0,.22*span(t,20.6,24.5,.7),.45*span(t,21.2,24.8,.6),0,0)
    feng.pose(t,0,.15*span(t,20.8,24.7,.8),.5*span(t,22,25.4,.7)+.42*span(t,30.9,34.2,.8),0,0)
    friendB.pose(t,0,.18*span(t,20.9,24.8,.8),.36*span(t,21.4,25,.6),0,0)
    chengduSteam.forEach((s,i)=>{
      const u=(t*.34+i/chengduSteam.length)%1
      s.position.set(s.userData.baseX+sin(t*1.3+i)*.36,s.userData.baseY+u*1.6,s.userData.baseZ)
      s.scale.setScalar(.34+u*.82)
      s.material.opacity=.32*(1-u)*Math.min(1,u*5)
    })
    vpop(suitcase,ramp(t,23.8,25.1)*(1-ramp(t,26.8,28,.8)))
    suitcase.rotation.y=-.12+.16*sin(t*2)*span(t,24,27,.5)
    const fly=ramp(t,23.7,26.6)
    plane.position.set(mix(-3.4,2.7,fly),mix(4.8,4.1,fly)+.28*sin(fly*pi),-1.8)
    plane.rotation.set(.12,-.52,.08+.2*sin(fly*pi))
    vpop(plane,span(t,23.7,27,.65))
    const warm=overview?1:span(t,31.6,38.2,1.15)
    warmHeart.visible=warm>.003
    warmHeart.position.y=2.52+.07*sin(t*2.4)
    warmHeart.scale.setScalar(Math.max(.001,(overview?.68:.64*warm)*(1+.06*sin(t*4))))
    warmHeart.rotation.y=.16*sin(t*1.7)
    warmGlow.visible=overview||warm>.02
    warmGlow.scale.setScalar(overview?1.06:.65+warm*.45+.05*sin(t*4))
    warmGlow.material.opacity=overview?.34:.6*warm
    tableCups.forEach((c,i)=>{c.position.y=1.31+.025*span(t,29.5+i*.3,33.8,.6)})

    vpop(british,ramp(t,36.7,38.7))
    emma.pose(t,0,.17*span(t,55.3,59.3,.8),.35*span(t,47.2,51.4,.7)+.25*span(t,55.6,59.4,.7),0,0)
    const drink=span(t,44,47.3,.7)
    husband.pose(t,0,.12*span(t,55.4,59.2,.7),.6*drink,.16*span(t,55.6,59.4,.7),0)
    husbandCups.forEach((c,i)=>{
      const v=overview?0:span(t,44.1+i*.42,47.6,.42)
      c.visible=v>.01
      c.scale.setScalar(.78*v)
    })
    const arrive=overview?1:ramp(t,51.2,55.2)
    const k1p=along([[-3.1,.24,2.8],[-2.5,.24,2.3],[-1.91,.27,1.5]],arrive)
    const k2p=along([[3.1,.24,2.7],[2.5,.24,2.15],[1.91,.27,1.5]],arrive)
    kid1.g.position.set(...k1p);kid2.g.position.set(...k2p)
    kid1.g.rotation.y=mix(2.35,1.16,ramp(arrive,.72,1))
    kid2.g.rotation.y=mix(-2.35,-1.16,ramp(arrive,.72,1))
    kid1.g.scale.setScalar(overview?1.92:1.92*ramp(t,50.7,52.2))
    kid2.g.scale.setScalar(overview?1.88:1.88*ramp(t,50.9,52.4))
    const familyChat=span(t,55.2,59.5,.8)
    kid1.pose(t,(1-arrive)*arrive*3+span(t,51.2,55,.45),familyChat*(.4+.25*sin(t*5)),0,0,0)
    kid2.pose(t,(1-arrive)*arrive*3+span(t,51.4,55.1,.45),familyChat*(.35+.22*sin(t*4.6+1)),0,0,0)
    britishSteam.forEach((s,i)=>{
      const u=(t*.3+i/britishSteam.length)%1
      s.position.set(s.userData.baseX+sin(t*1.4+i)*.4,s.userData.baseY+u*1.65,s.userData.baseZ)
      s.scale.setScalar(.36+u*.92)
      s.material.opacity=.33*(1-u)*Math.min(1,u*5)
    })
    weekendSign.rotation.z=.025*sin(t*1.6)
    const bubble=overview?1:span(t,54.8,59.8,1)
    chatBubbles.forEach((b,i)=>{
      vpop(b,bubble)
      b.position.y=.07*sin(t*2.2+i)
      b.rotation.z=.05*sin(t*1.8+i)
    })
    const connect=overview?1:ramp(t,58.7,61.1)
    connectingRibbon.visible=overview||connect>.01
    connectingRibbon.rotation.y=t*.25
    ribbon.material.opacity=.5*connect
    ribbon2.material.opacity=.44*connect
    ribbon.scale.setScalar(.05+.95*connect)
    ribbon2.scale.setScalar(.05+.95*connect)
    ribbon.rotation.z=.12*sin(t*1.5);ribbon2.rotation.z=-.1*sin(t*1.4)
    flyingLeaves.forEach((l,i)=>{
      const p=l.userData.phase
      l.position.y=2.1+.5*sin(t*.8+i)+p*1.5
      l.position.x=l.userData.baseX+.14*sin(t*1.2+i*4)
      l.visible=l.position.x<2||t<38
      l.rotation.y=t*.6+i;l.rotation.z=.25*sin(t*1.4+i)
    })
    if(overview){
      teaCup.scale.setScalar(1);kettle.rotation.z=.3
      suitcase.visible=false
      plane.visible=false
      warmHeart.position.y=2.52;warmHeart.scale.setScalar(.68)
      warmGlow.scale.setScalar(.95);warmGlow.material.opacity=.28
      kid1.g.position.set(-2.06,.24,1.18);kid1.g.rotation.y=pi/2
      kid2.g.position.set(2.04,.24,1.36);kid2.g.rotation.y=-pi/2
      kid1.g.scale.setScalar(1.92);kid2.g.scale.setScalar(1.88)
      kid1.pose(.2,0,.3,0,0,0);kid2.pose(.5,0,.3,0,0,0)
      teaSwirl.rotation.z=.4
    }
  }
  return {world,keys,animate,aliases:{
    popular:'tea',drink:'tea',health:'health','key part':'cultures',cultures:'cultures',
    teahouses:'teahouses','used to':'grandpa',abroad:'abroad',classmates:'abroad',
    prefer:'green tea','green tea':'green tea','more than':'warm',warm:'warm','back home':'warm',
    secret:'all day',Brits:'Brits','afternoon tea':'afternoon tea','all day':'all day',husband:'husband',
    adults:'adults',weekend:'weekend',chat:'chat',relax:'chat',yard:'yard',biscuits:'biscuits',connecting:'connecting'
  },targets}
}
