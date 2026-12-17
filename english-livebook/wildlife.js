import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
const {sin,cos,PI:pi}=Math, tau=2*pi
const ink=0x21374c, wood=0x9a5031, gold=0xffb930, milk=0xfff9dd, white=0xfffdf8, leaf=0x47a477, coral=0xee5a37, navy=0x193950
const palette=[0x266b64,0x55ad67,0x8fc854,0xeda63c]

// Scene objects share the textbook rig, but have separate poses, camera tracks and hit targets.
export function makeWildlife(page,rig){
  const {renderer,scene,camera,root,sun,group,put,box,oval,post,fuse,sign,student,random,frame,pop,flatten,ramp,span,mix,clamp}=rig
  const ray=new T.Raycaster(),targets=[]
  function tag(o,key,r=.65){o.userData.term=key;o.userData.radius=r;targets.push(o);return o}
  function shown(o){for(let n=o;n;n=n.parent)if(!n.visible)return false;return true}
  function hit(x,y){
    ray.setFromCamera({x,y},camera)
    let o=ray.intersectObjects(targets.filter(shown),true).find(i=>shown(i.object))?.object
    while(o&&!o.userData.term)o=o.parent
    return o?.userData.term
  }
  const ring=put(scene,new T.Mesh(new T.TorusGeometry(1,.019,8,80),new T.MeshBasicMaterial({color:0xffd638,depthTest:false})))
  ring.rotation.x=pi/2;ring.renderOrder=30
  function highlight(word){
    ring.visible=false
    const o=targets.find(o=>shown(o)&&o.userData.term===word)
    if(!o)return
    o.getWorldPosition(ring.position);ring.position.y+=.055
    ring.scale.setScalar(o.userData.radius);ring.visible=true
  }
  const twig=(p,c,a,b,r)=>{
    const v=new T.Vector3(...a),w=new T.Vector3(...b),m=v.clone().lerp(w,.5)
    const obj=post(p,c,m.x,m.y,m.z,r,w.distanceTo(v),r)
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize())
    return obj
  }
  const disc=(p,color,w,d,h,y=0)=>post(p,color,0,y-h/2,0,w,h,d)
  const tile=(p,x,y,z,scale)=>{const g=group(p,x,y,z);g.scale.setScalar(scale);return g}
  function tree(parent,x,z,index,palm=false){
    const p=tag(group(parent,x,0,z),palm?'trees':'park',.68)
    const crown=group(p,0,.3,0),h=1.9+random()*.85
    post(p,wood,0,.15,0,.41,.31,.41)
    post(crown,wood,0,h/2,0,.32,h,.32)
    if(palm){
      for(let k=0;k<7;k++){
        const a=k*tau/7+index,u=cos(a),v=sin(a)
        const frond=oval(crown,palette[(k+index)%3],u*.68,h+.15,v*.68,1.94,.19,.52)
        frond.rotation.order='YXZ';frond.rotation.y=-a;frond.rotation.z=.34-.085*k
        oval(crown,0xa9622a,u*.3,h-.15,v*.3,.38,.49,.36)
      }
    }else{
      for(let k=0;k<4;k++){
        const a=k*tau/3,x=k===3?0:.61*cos(a),z=k===3?0:.61*sin(a)
        twig(crown,wood,[0,.77,0],[x,h,z],.19)
        oval(crown,palette[(index+(k===3?1:0))%4],x,h+(k===3?.77:0),z,1.64,1.89,1.59)
      }
    }
    fuse(crown);return {p,crown}
  }
  function groundCover(p,rx,rz,n){
    const bank=group(p)
    for(let k=0;k<n;k++){
      const a=k*2.39996,x=rx*cos(a),z=rz*sin(a),r=random()*.48+.38
      if(z>0&&Math.abs(x)<rx*.67)continue
      oval(bank,palette[k%3],x,.06,z,r*1.55,r,r*1.42)
      if(k%2)for(let i=-1;i<2;i++)oval(bank,[milk,gold,coral][k%3],x+i*.19,r*.51,z+.12,.165,.16,.165)
    }
    fuse(bank);return bank
  }
  // The local +X axis follows the beak. Legs, neck, shoulders and primaries pivot independently.
  function bird(parent,dodo=false,i=0){
    const g=tag(group(parent),dodo?'dodo':'pigeons',dodo?1.07:.72),body=group(g,0,.59,0),head=group(body,.35,.19,0),wings=[],feet=[],eyes=[]
    const feather=dodo?0xa28c7b:[0x8d9fba,0xe2d9c8,0xb57953,0x526887,0xeceff3][i%5]
    const dark=dodo?0x625453:[0x384563,0x797679,0x713e32,0x233552,0x8e9cb1][i%5]
    const foot=dodo?0xf09840:0xde595a
    oval(body,feather,-.06,0,0,dodo?1.63:1.27,dodo?1.08:.82,dodo?1.17:.79).rotation.z=-.15
    if(dodo){
      body.position.y=.86;head.position.set(.5,.25,0)
      oval(body,0xe2d7ba,.16,-.16,0,1.23,.83,1.01)
      for(let j=-1;j<=1;j++)oval(body,milk,-.83,.39,j*.15,.52,.34,.28).rotation.z=-.69+j*.28
    }else{
      for(let j=-2;j<=2;j++)oval(body,dark,-.82,.12,j*.082,.92,.096,.142).rotation.z=-.21
    }
    const neck=dodo?.58:.32
    oval(head,dodo?0xa28c7b:0x217d7b,.064,neck*.4,0,.53,neck+.35,.53).rotation.z=-.23
    if(!dodo)oval(head,0x645083,.08,.043,0,.49,.25,.55).rotation.z=.16
    oval(head,dodo?0x888180:dark,.13,neck+.075,0,.58,.56,.57)
    if(dodo){
      oval(head,0xe0bb7c,.57,neck+.05,0,.77,.31,.34).rotation.z=-.09
      oval(head,0x423d40,.864,neck+.008,0,.37,.34,.32).rotation.z=-.44
      oval(head,0x423d40,.963,neck-.10,0,.14,.28,.25).rotation.z=.24
      oval(head,0xf0953c,.57,neck-.06,0,.56,.11,.31)
    }else{
      oval(head,ink,.477,neck+.034,0,.344,.108,.13).rotation.z=-.21
      oval(head,milk,.386,neck+.109,0,.149,.092,.13)
    }
    for(const d of [-1,1]){
      const eye=group(head,.235,neck+.133,d*.244);eyes.push(eye)
      oval(eye,dodo?milk:gold,0,0,0,.145,.145,.072)
      oval(eye,0x141c32,.013,0,d*.026,.099,.106,.055)
      oval(eye,white,.028,.024,d*.05,.032,.032,.018);fuse(eye)
      const leg=group(g,0,dodo?.5:.33,d*.158);feet.push(leg)
      post(leg,foot,0,dodo?-.225:-.15,0,dodo?.126:.054,dodo?.49:.324,dodo?.126:.054)
      for(let k=-1;k<2;k++)oval(leg,foot,.089,dodo?-.463:-.302,k*.064,.308,dodo?.087:.045,dodo?.083:.047).rotation.y=-k*.31
      fuse(leg)
      const joint=group(body,.17,.166,d*(dodo?.48:.292)),tip=group(joint,-.32,0,d*.57)
      oval(joint,feather,-.28,0,d*.26,.92,.238,.77).rotation.y=d*.34
      for(let j=0;j<6;j++){
        const f=oval(tip,j<2?dark:feather,.42-j*.15,0,d*(.41-j*.042),.213,.102,1.13-j*.06)
        f.rotation.y=d*(.19-j*.16)
      }
      for(let j=0;j<2;j++)oval(joint,dark,-.48-j*.123,.106,d*.28,.068,.042,.52).rotation.y=d*.17
      fuse(joint);fuse(tip);wings.push({joint,tip,d})
    }
    fuse(head);fuse(body)
    return {g,pose(t,flight=0,step=0,peck=0){
      const v=t*8+i*1.61,beat=sin(t*14+i),bob=sin(v)*step
      body.position.y=(dodo?.86:.59)+.047*Math.abs(bob)+.016*cos(t*3+i)+flight*.066*beat
      body.rotation.z=-.28*peck+.04*bob+flight*.06
      head.rotation.z=-peck*1.17-flight*.39+.068*sin(t*3+i)
      head.rotation.y=.29*sin(t*2+i)*(1-flight)
      head.position.x=(dodo?.5:.35)+.068*bob+.13*flight
      for(let k=0;k<2;k++){
        const {joint,tip,d}=wings[k]
        eyes[k].scale.y=1-.92*Math.pow(Math.max(0,cos(t*2.26+i)),90)
        feet[k].rotation.z=d*.47*bob-.99*flight
        joint.rotation.order='YZX';joint.rotation.y=-d*(1-flight)*.4
        joint.rotation.x=d*mix(1.07,-.22-.88*beat,flight)
        joint.scale.set(dodo?.61:1,1,(dodo?.36:.66)+flight*.36)
        tip.rotation.y=d*(1-flight)*-1.32
        tip.rotation.x=-d*(.13+.43*cos(t*14+i))*flight
        tip.visible=!dodo
      }
    }}
  }
  function child(p,i,x,z,size,angle){const s=student(i,p);s.g.position.set(x,0,z);s.g.scale.setScalar(size);s.g.rotation.y=angle;return s}
  function plaques(p,x,y,z,w,message,bg){const q=group(p,x,y,z);box(q,wood,0,0,-.08,w+.12,w*.25+.12,.12);sign(q,0,0,0,w,w*.25,message,bg);return q}
  function pool(p,x,y,z,w,h,water){
    const mirror=put(p,new Reflector(water?new T.CircleGeometry(1,64):new T.PlaneGeometry(w,h),{color:water?0x84c8e5:0xd6eaf4,textureWidth:640,textureHeight:640,multisample:0}),x,y,z)
    if(water){mirror.rotation.x=-pi/2;mirror.scale.set(w,h,1)}
    return mirror
  }
  const {keys,animate,aliases}=page===80?pigeonStory():dodoStory()
  function draw(t,word='',angle=0,zoom=1,tilt=0){
    if(!frame(t,keys,angle,zoom,tilt))return
    animate(t)
    highlight(aliases[word]||word)
    renderer.render(scene,camera)
  }
  return {draw,hit}
  function pigeonStory(){
    const land=group(root,0,.32,0),park=group(land),study=group(land),school=group(study),library=tag(group(study),'library',2.5)
    disc(land,0x4c895e,16,11,.29,-.04);disc(land,0xb7da78,15.99,10.99,.08)
    disc(park,0xeeca90,12.7,7.27,.033,.023);groundCover(park,6.44,4,34)
    const trees=[[-5.5,1],[-4.9,-2.2],[-2.16,-3.52],[2,-3.6],[4.5,-2.6],[5.65,.36]].map(([x,z],i)=>tree(park,x,z,i))
    const bench=group(park,-2.35,0,-1.82)
    for(const d of [-1,1]){box(bench,ink,d*.94,.541,0,.11,1.08,.13);box(bench,ink,d*.94,.26,.5,.11,.52,.12)}
    for(let i=0;i<3;i++){
      box(bench,wood,0,.65+i*.19,0,2.52,.151,.09);box(bench,wood,0,.54,.2*i+.13,2.52,.087,.18)
    }
    fuse(bench)
    const henry=child(land,0,-2.28,-.27,2.54,.79),girl=child(park,1,3.15,-.25,2.44,-.98)
    tag(girl.g,'girl',.8)
    const seeds=Array.from({length:17},()=>oval(park,0xffefbf,0,0,0,.117,.091,.105))
    const drops=group(park,-.15,.047,1.45)
    for(let j=0;j<4;j++)oval(drops,milk,j*.12,0,sin(j)*.11,.22,.08,.2)
    tag(drops,'droppings',.45)
    box(study,0xd9975c,0,.045,0,10,.12,5.4)
    for(let i=0;i<15;i++)box(study,0xf0bb80,i*.66-4.62,.11,0,.654,.026,5.4)
    const board=tag(group(school,0,0,-1.98),'Bird Week',2.35)
    box(board,wood,0,1.9,0,7.09,3.71,.18);box(board,0x116360,0,1.9,.11,6.87,3.5,.08)
    sign(board,0,2.78,.169,4.6,1.14,'Bird Week','#10534f',101)
    for(let i=0;i<4;i++)box(board,milk,-2.6+i*1.58,1.56,.167,1.1,.034,.044)
    const peng=tag(group(school,1,.135,0),'penguins',1.44)
    for(const d of [-1,1]){
      const g=tile(peng,d*.76,0,0,d>0?.85:1.08)
      oval(g,ink,0,.91,0,1.11,1.71,1.08);oval(g,white,0,.82,.226,.884,1.35,.834)
      oval(g,ink,0,1.67,0,1,1,.99);oval(g,gold,0,1.61,.49,.42,.19,.45)
      for(const s of [-1,1]){
        oval(g,ink,s*.55,.91,0,.214,.88,.41).rotation.z=s*.39
        oval(g,gold,s*.251,.085,.18,.4,.17,.68)
        oval(g,white,s*.186,1.786,.423,.145,.164,.131);oval(g,ink,s*.184,1.792,.48,.09,.098,.08)
      }
      fuse(g)
    }
    for(let i=-1;i<=1;i++){
      const shelf=group(library,i*2.95,0,-2.01)
      box(shelf,wood,0,1.6,0,2.89,3.2,.55)
      for(let j=0;j<5;j++){
        box(shelf,0xe8b571,0,j*.6+.18,.29,2.91,.074,.4)
        for(let k=0;k<12;k++){
          let h=random()*.14+.32
          box(shelf,[0xb83927,0xffd35f,0x269d91,0x3894c5,milk,ink][Math.floor(random()*6)],k*.227-1.25,j*.6+.22+h/2,.34,.215,h,.31)
        }
      }
      fuse(shelf)
    }
    plaques(library,0,3.07,-1.42,2.7,'Library','#914230')
    const table=group(study,-1.33,.12,.5)
    box(table,wood,0,1.04,0,2.58,.15,1.35)
    for(const d of [-1,1])box(table,0xc4824d,d*1.076,.5,0,.17,1,.99)
    const book=group(table,0,1.17,0)
    for(const d of [-1,1]){
      box(book,0x296393,.431*d,0,0,.88,.062,.99).rotation.z=d*.099
      box(book,milk,.431*d,.061,0,.814,.09,.962).rotation.z=d*.099
      for(let k=0;k<5;k++)box(book,0x798691,.431*d,.111,k*.13-.27,.557,.01,.019).rotation.z=d*.099
    }
    const pc=tag(group(table),'online research',.84)
    box(pc,ink,0,1.17,0,1.59,.092,.87);box(pc,ink,0,1.69,-.406,1.59,1.06,.072)
    box(pc,0xafeeff,0,1.69,-.363,1.477,.951,.02);sign(pc,0,1.76,-.346,1.36,.34,'Pigeons','#20789b')
    for(let j=0;j<3;j++)box(pc,0x368099,0,1.55-.076*j,-.333,1.1-j*.17,.03,.011)
    const looking=tag(group(study,1.43,.13,-1.46),'mirrors',1.43)
    box(looking,0x17628a,0,1.66,-.07,3.43,3.33,.1)
    pool(looking,0,1.66,0,3.21,3.12,false)
    const pond=tag(group(park,.39,.05,1.89),'water',1.9)
    disc(pond,0x47bfc3,5.57,3.52,.053,.006)
    pool(pond,0,.018,0,2.69,1.67,true)
    const ripples=[0,1,2].map(()=>{
      const r=put(pond,new T.Mesh(new T.RingGeometry(.975,1,50),new T.MeshBasicMaterial({color:0xe4ffff,transparent:true})),.36,.03,-.44)
      r.rotation.x=-pi/2;return r
    })
    const road=group(land,0,0,1.52)
    box(road,0x536775,0,.06,0,13.4,.12,2.9)
    for(let i=-6;i<=6;i++)box(road,milk,i,.13,0,.51,.01,.071)
    const car=tag(group(road),'car',1.4)
    box(car,coral,0,.57,0,2.99,.61,1.36);box(car,coral,-.25,.99,0,1.77,.61,1.26)
    for(const s of [-1,1]){
      for(const d of [-1,1]){
        post(car,ink,d, .38,s*.65,.67,.24,.67).rotation.x=pi/2
        post(car,white,d,.38,s*.79,.35,.05,.35).rotation.x=pi/2
        box(car,0x86d8ec,d*.407-.25,1.05,s*.64,.736,.4,.063)
      }
      box(car,milk,1.51,.58,s*.45,.046,.22,.27)
    }
    fuse(car)
    const speed=plaques(road,0,3.24,-1.48,3,'100+ km/h','#245592')
    const flock=Array.from({length:8},(_,i)=>bird(land,false,i))
    const keys=[
      [0,0,-.82,0,38,-5,70],[2.8,0,1.59,-.6,13,9,26],[5.9,.62,1.39,0,9,-9,14],[8.78,.68,1.12,.44,6.42,19,14],
      [10.94,0,1.1,0,17,16,37],[13.7,-.9,1,.32,10,19,21],[17.41,0,.5,1,7.6,-9,24],[20,-.68,1,.3,10,-12,17],
      [22.6,2.18,1.42,0,8.92,-19,20],[24.46,.41,1.42,0,13,1,22],[26.1,.91,1.68,0,12.14,8,17],[27.74,1.82,1.39,.26,10,15,21],
      [29.95,-1,1.52,0,9.8,18,24],[31.5,.01,1.74,-.2,11.6,8,14],[34.26,1.25,1.31,-.37,7.62,29,17],[37,1.36,1.11,-.36,7.4,41,18],
      [39.26,.01,1.43,0,12.4,16,24],[41.51,0,1,0,15,-8,34],[44.43,.32,.64,.84,6.66,22,22],[47.49,.32,.58,1,6.99,37,24],[49.5,-.4,.9,.62,10,27,26],
      [51.66,-.54,1.51,.09,12.28,12,23],[55.1,.81,1.12,.38,10.78,-8,14],[57.63,0,1.79,0,14,-24,20],[59.8,-1.8,2.36,.38,9,19,19],
      [62.3,1.08,2.49,.01,11.5,33,12],[64.31,1.54,2.19,.48,13.73,16,16],[66.1,-1.61,2.17,1.33,13.28,8,12],[68.63,2.7,2.17,1.37,13.48,19,14],
      [70.51,-.05,1.32,0,14.6,11,21],[73.61,.14,1.6,.14,8.64,24,13],[75.56,0,1.45,.01,17,-12,34],[77.3,0,-.82,0,38,-5,70]]
    function animate(t){
      const intro=1-ramp(t,9.46,10.63),web=span(t,28.08,41.1,1.08),books=span(t,49.72,57.47,1.02)
      const room=intro+web+books,show=1-room,water=span(t,40.47,50.3,.83),fly=span(t,56.42,71.5,1.48),race=span(t,63.24,69.64,.84)
      pop(land,ramp(t,.34,1.93)*(1-ramp(t,75.42,77.23)))
      flatten(study,room);pop(school,intro);pop(library,books);pop(table,web+books);pop(book,books);pop(pc,web);pop(looking,span(t,30.72,40.46,.8))
      flatten(park,show);pop(pond,water);pop(road,race);pop(speed,span(t,63.24,66.1,.62));pop(drops,span(t,16.37,21.58,.56));pop(peng,span(t,3.68,7.59,.76))
      peng.rotation.z=.055*sin(6*t)
      for(const [j,r] of ripples.entries()){const u=(t*.47+j/3)%1;r.scale.setScalar(.17+u*.93);r.material.opacity=.75*(1-u)}
      trees.forEach(({crown},j)=>{crown.rotation.z=.044*sin(j+t*1.43);flatten(crown,1-.74*fly)})
      const step=span(t,9.65,13.6,.54)+span(t,38.86,42.28,.47),feed=span(t,21.09,26.85,.57)
      henry.g.position.set(-2.06+.64*(web+books)-.81*show+step*.57,room*.13,-.78+.97*step)
      henry.g.rotation.y=.81-.65*(web+books)+.22*sin(t*1.39)
      henry.pose(t,step,.49*span(t,23.26,24.04,.39),.62*span(t,72,75.17,.39));pop(henry.g,2.56*(1-fly)*ramp(t,1.1,2.25))
      girl.g.position.x=4.6-1.61*ramp(t,19.53,21.71);girl.pose(t,span(t,19.51,21.66,.39),0,0,0,false,feed)
      pop(girl.g,2.46*span(t,19.35,28.86,.64))
      seeds.forEach((s,i)=>{const u=clamp((t-21.46-i*.079)/.91);s.visible=u>0&&t<27;s.position.set(2.67-u*(1.51+.51*sin(i)),1.42*(1-u)+2.45*u*(1-u)+.067,.16+u*(.88+.64*cos(i*14)))})
      const speedup=ramp(t,64.01,69.21)
      car.position.set(-5+10.62*speedup,.14,.32)
      flock.forEach(({g,pose},i)=>{
        const u=clamp((t-23.38-i*.225)/2.94),air=sin(pi*u),a=i*2.4
        const idleX=i?2.72*cos(a)-.21:0,idleZ=i?1.98*sin(a):.38
        // Stagger the approaches, then turn each bird towards the grain.
        const landing=i*pi/4,turn=ramp(u,.68,1)
        let x=mix(idleX+.42*sin(t*1.53+i),1.05+1.26*cos(landing),u)-air*(i%3)*.63
        let z=mix(idleZ+.27*cos(t*1.56+i),.98+1.32*sin(landing),u)
        let y=.048+air*(.78+.34*(i%4)),yaw=mix(-.24+.36*cos(t+i),pi-landing,turn),size=(i?.76:1.06)*(1-.23*span(t,20.55,28.33,1))
        let flight=air,peck=Math.pow(Math.max(0,sin(t*3+i)),4)*.72*(1-air),walk=.49*(1-peck)
        if(t<10.55){x=.8;z=.28;y=.14+1.96*(1-ramp(t,7.33,8.73));yaw=-2.78;size=1.48;flight=1-ramp(t,8,8.9);peck=0}
        if(t>28.4&&t<40.68){x=1.06;z=.36;y=.14;yaw=1.09+.39*sin(t*2);peck=.3+.24*sin(t*3);size=1.26;walk=0}
        if(t>=40.68&&t<50.28){x=-.25;z=.25;y=.079;yaw=-.87;peck=.19+.54*span(t,43.17,48.63,1.48)+.13*sin(t*3.26);size=1.25;walk=0}
        if(t>=50.28&&t<56.5){x=1.42+(i-1)*1.64;z=.49;y=.14;size=1;peck=0}
        if(t>=56.5){
          const vx=-3.61+6*ramp(t,57,63)-6*ramp(t,63.05,64.95)+7.88*speedup
          const dz=i?1.91*sin(a):.48
          x=mix(i?3.44*cos(a):.16,vx-(i?1.32+i*.47:0),fly);z=mix(i?2.2*sin(a):.8,dz,fly);y=.07+fly*(2.17+.26*sin(t*2+i)+(i?.52*cos(a):0))
          yaw=-.23+.27*sin(1.4*t+i)+pi*span(t,62.56,65.04,.49);flight=fly;peck=0;size=i?.8:1.36
          size*=1-(i?.35:.18)*race
        }
        const groupSize=i?(span(t,10,28.58,.87)+span(t,52.64+i*.12,56.74,.4)*(i<3?1:0)+ramp(t,56.65,57.74)):(span(t,6.86,28.96,.81)+span(t,30.74,40.52,.8)+span(t,41.34,50.3,.67)+ramp(t,52.33,53.5))
        pop(g,size*groupSize);g.position.set(x,y,z);g.rotation.y=yaw;pose(t,flight,walk,peck)
      })
    }
    return {keys,animate,aliases:{birds:'pigeons',pigeon:'pigeons',feeding:'girl',flying:'pigeons',recognise:'mirrors',clever:'mirrors',speeds:'pigeons',amazing:'pigeons','knock around':'pigeons'}}
  }
  function dodoStory(){
    const world=group(root,0,.28,0),hall=tag(group(world),'museums',3.1),land=tag(group(world),'island',4.91)
    disc(hall,0x324957,12,8,.21);disc(hall,0xf3d6a3,11.72,7.76,.09,.08)
    const dais=group(hall,0,.08,0)
    disc(dais,0x1a4c55,4.28,3.38,.66,.66);disc(dais,0xf7bf5e,4.33,3.4,.087,.66);disc(dais,milk,4.25,3.33,.094,.74)
    sign(dais,0,.371,1.709,1.46,.36,'DODO','#16333e',96)
    box(hall,0x1d5255,0,2.38,-2.27,7.36,4.66,.31)
    plaques(hall,0,4,-2.042,4.68,'Natural History','#1a4145')
    for(const d of [-1,1]){
      for(const x of [2.96,3.68]){
        post(hall,0xffe5b5,d*x,2.24,-1.64,.437,4.45,.437)
        for(let y of [.41,4.16])post(hall,gold,d*x,y,-1.64,.638,.18,.638)
      }
      const emblem=group(hall,d*1.99,2.3,-1.99)
      for(let k=0;k<5;k++)oval(emblem,0x6fa984,d*(.22*sin(k)),k*.34-.57,0,.59,.263,.11).rotation.z=d*(k%2?.64:-.52)
      twig(emblem,0x759655,[0,-1,0],[0,1,0],.055)
      for(const z of [-.4,1.9]){post(hall,0xc08a3d,d*2.75,.65,z,.108,1.1,.108);oval(hall,gold,d*2.75,1.26,z,.253,.253,.253)}
      for(let i=0;i<9;i++)twig(hall,0xbd3d38,[d*2.75,1.2-.38*sin(pi*i/9),-.4+2.3*i/9],[d*2.75,1.2-.38*sin(pi*(i+1)/9),-.4+2.3*(i+1)/9],.077)
    }
    fuse(hall)
    const visitors=[child(hall,1,-2.43,2.37,1.99,2.25),child(hall,0,2.43,2.37,1.93,-2.27)]
    const sea=tag(group(land),'Indian Ocean',6.14)
    disc(sea,0x278aa9,17.5,11.87,.224);disc(sea,0x46c6d1,17.5,11.87,.096,.083)
    disc(land,0x8be0cd,13.2,8.95,.07,.134);disc(land,0xf5ce8c,12.06,8.23,.217,.33)
    const grass=group(land,0,.33,0)
    disc(grass,0xabc957,10.96,7.47,.05,.048)
    groundCover(grass,4.79,3.2,26)
    const waves=Array.from({length:32},(_,i)=>{
      const a=i*2.4,x=cos(a)*(6.51+.43*(i%4)),z=sin(a)*(4.55+.31*(i%4))
      return oval(sea,0xbcf9e9,x,.09,z,.34+random()*.49,.029,.092)
    })
    const forest=[[-3.9,.87],[-3.64,-1.29],[-2,-2.54],[.3,-2.84],[2.5,-2.05],[3.99,-.81]].map(([x,z],i)=>tree(grass,x,z,i,true))
    const fruit=tag(group(grass,.37,.12,.52),'food',.62)
    for(let k=0;k<6;k++)oval(fruit,k%2?coral:gold,.28*sin(k*2.46),.11+(k%2)*.19,.39*cos(k*2.46),.31,.36,.33)
    const nest=tag(group(land,1.61,.401,1.49),'eggs',.85),eggs=[]
    for(let k=0;k<16;k++){
      let a=k*tau/16
      oval(nest,k%2?0xa56127:0xe19744,.59*cos(a),.137,.48*sin(a),.17,.23,.6).rotation.y=-a
    }
    for(let i=0;i<3;i++)eggs.push(oval(nest,milk,.26*cos(i*2.09),.281,.2*sin(i*2.09),.388,.55,.392))
    const ship=tag(group(land),'humans',1.68)
    oval(ship,wood,0,.28,0,3.58,.71,1.41);box(ship,0xc37b49,0,.59,0,2.92,.29,1.16)
    post(ship,wood,0,1.98,0,.137,2.91,.137);box(ship,coral,.4,3.39,0,.81,.36,.076)
    for(const j of [0,1]){
      box(ship,wood,0,1.92+j*.937,0,2.71-j*.51,.086,.083)
      const sail=new T.PlaneGeometry(2.39-j*.48,.871,14,9),attr=sail.attributes.position
      for(let k=0;k<attr.count;k++)attr.setZ(k,.28*cos(attr.getY(k)*3.55))
      sail.computeVertexNormals();put(ship,new T.Mesh(sail,new T.MeshStandardMaterial({color:milk,side:T.DoubleSide})),0,1.46+j*.937,0)
    }
    sign(ship,0,1.42,.309,1.16,.32,'1598','#913e31',102)
    const men=[child(land,2,0,0,1.76,-1.2),child(land,3,0,0,1.83,-1.4)]
    men.forEach(m=>tag(m.g,'humans',.5))
    const animals=['pigs','cats','dogs'].map((key,i)=>{
      const p=tag(group(land),key,.65),coat=[0xf1968a,0xf5a340,0xa76732][i],head=group(p,-.52,.78,0),legs=[]
      oval(p,coat,0,.58,0,1.21,.71,.69);oval(head,coat,0,0,0,.67,.68,.68)
      oval(head,i===0?0xe16172:milk,-.288,-.09,0,.34,.232,.346)
      for(const d of [-1,1]){
        oval(head,ink,-.292,.049,d*.145,.079,.085,.081)
        oval(head,ink,-.448,-.08,d*.066,.04,.063,.047)
        if(i<2)box(head,coat,.02,.318,d*.169,.247,.31,.26,new T.ConeGeometry(.5,1,4)).rotation.x=d*.33
        else oval(head,wood,.08,.036,d*.331,.291,.51,.16)
        for(const s of [-1,1]){
          const leg=group(p,d*.36,.47,s*.16);legs.push(leg)
          post(leg,coat,0,-.194,0,.146,.434,.146);oval(leg,ink,0,-.42,0,.19,.12,.165)
        }
      }
      twig(p,coat,[.39,.61,0],[.87,i?1.32:.94,0],.104)
      fuse(p);fuse(head);return {p,head,legs}
    })
    const birds=[bird(world,true),bird(land,true,1),bird(land,true,2)]
    const butterflies=Array.from({length:4},(_,i)=>{
      const obj=tag(group(world),'animals',.31),arms=[]
      for(const d of [-1,1]){let a=group(obj);arms.push(a);oval(a,i%2?gold:0xe95d55,d*.17,0,0,.37,.06,.51);oval(a,milk,d*.188,.031,.022,.135,.024,.155)}
      oval(obj,ink,0,0,0,.078,.081,.39);return {obj,arms}
    })
    const keys=[
      [0,0,-.69,0,38,-4,70],[2.76,0,1.91,0,14,17,21],[5.11,.32,2.17,0,7.78,25,11],[8.22,0,2.03,.07,10,-13,14],
      [12.9,0,1.95,0,12.95,14,19],[16.46,0,1.79,0,16.42,-12,24],[19.11,0,.8,0,23,17,41],[21,.09,1.28,.11,13.2,24,21],
      [23.43,-.35,1.08,.43,7.52,19,17],[25.9,0,1.23,.48,12.46,-9,16],[29.55,.16,1.15,.24,15.48,11,29],
      [31.57,4.78,1.26,.2,13.62,24,24],[33.17,4.58,1.34,.07,13.35,31,17],[35.72,.14,1.26,0,16.11,19,29],[37.6,0,1,0,16.77,-18,29],
      [40.03,-1,1.11,.31,11.9,7,19],[41.73,1.84,.89,1.53,8.44,16,19],[44.41,1.75,1,1.63,7.83,-26,26],[47.38,0,.46,0,18.64,-8,34],
      [49.81,0,1.79,0,15.71,16,19],[53.86,.33,2.18,0,8.46,21,12],[58.41,0,1.92,0,13.96,-15,18],[62.58,0,1.88,0,12.61,10,14],[65.95,0,-.69,0,38,-4,70]]
    function animate(t){
      const past=span(t,16.57,49.35,1.72),museum=1-past,destroy=ramp(t,33.78,37.5),gone=span(t,45,48.94,1.49)
      pop(world,ramp(t,.21,1.89)*(1-ramp(t,63.85,65.88)));flatten(hall,museum);pop(land,past)
      visitors.forEach((s,i)=>{const v=span(t,10.38+i*.5,17.93,.96)+span(t,48.41+i*.32,65.87,1.16);pop(s.g,v*1.95);s.g.position.y=.084;s.pose(t,0,0,span(t,58.6+i,61.42+i,.74))})
      forest.forEach(({crown},i)=>{
        const v=ramp(t,33.6+i*.48,34.68+i*.48)
        crown.rotation.z=(i%2?1.38:-1.38)*v+.046*sin(2.1*t+i);pop(crown,1-v*v)
      })
      flatten(grass,1-destroy*.96);pop(fruit,1-ramp(t,31.4,35.1));fruit.rotation.y=.57*sin(t*4)*span(t,21.13,24.47,.75)
      waves.forEach((wave,i)=>{wave.position.y=.088+.02*sin(t*3+i);wave.scale.z=.082+.047*cos(2*t+i)})
      ship.position.set(11.34-ramp(t,29.44,33.62)*4.87,.19+.063*sin(t*2.9),.47);ship.rotation.z=.059*sin(t*3);ship.rotation.y=-.42
      pop(ship,span(t,29.34,46.21,.85))
      men.forEach(({g,pose},i)=>{const u=ramp(t,32.26+i*.44,41.5+i*.32);g.position.set(4.88-6.5*u+i,.369,-.75-1.18*i);pop(g,1.79*span(t,32.34+i*.37,41.84,.79));pose(t,span(t,32.44,41.84,.56))})
      animals.forEach(({p,head,legs},i)=>{
        const v=ramp(t,40.11+i*.44,42.81+i*.64),a=-.58+i*.59
        p.position.set(4.53-v*1.87,.38,1.44+a*1.54);p.rotation.y=-a;pop(p,(i?.84:1.04)*span(t,40.19+i*.41,46.21,.61))
        head.rotation.z=.63*v*(.8+.29*cos(8*t));legs.forEach((o,k)=>o.rotation.z=.49*sin(11*t+k*pi+i)*(1-v))
      })
      eggs.forEach((egg,i)=>popEgg(egg,1-ramp(t,42.29+i*.66,43.12+i*.66)))
      function popEgg(o,n){o.visible=n>.02;o.scale.set(.388*n,.55*n,.392*n)}
      birds.forEach(({g,pose},i)=>{
        const walk=ramp(t,37.13,41.48),eat=span(t,20.84,24.72,.71),watch=span(t,3.24,6.46,.66)+span(t,50.53,54.09,1.02)
        if(i){
          g.position.set((i===1?-2.56:2.16)+.31*sin(1.36*t+i)-walk*2.23,.37,i===1?1.49:-1.29);g.rotation.y=i===1?-.41:-2.61
          pop(g,(i===1?.68:.83)*span(t,18.21+i*.38,39.52+i*2.04,1.26));pose(t,0,.64,.27+.31*sin(t*3+i))
        }else{
          g.position.set(-.11-past*(.91+2.14*walk)+.23*eat,.821-.441*past,.28*past)
          g.rotation.y=-.4-.62*watch+.19*sin(t*.98)-2.42*ramp(t,36.9,38.11)*(1-ramp(t,46,48.46))
          pop(g,(1.24-.28*past)*(1-gone));pose(t,0,span(t,37.1,41.78,.44),eat*(.74+.17*sin(5*t))+.037*cos(t*3))
        }
      })
      butterflies.forEach(({obj,arms},i)=>{
        obj.position.set(2.74*sin(t*.88+i*2),2.38+.72*cos(1.34*t+i),.31+1.32*cos(t+i))
        obj.rotation.y=sin(t+i);arms[0].rotation.z=sin(17*t+i);arms[1].rotation.z=-sin(17*t+i)
        pop(obj,span(t,23.44,31.35,.83)+span(t,54.86,64.12,.99))
      })
      sun.intensity=2.05-1.05*span(t,34,50,3.27)
    }
    return {keys,animate,aliases:{'died out':'island','cut down':'trees','peaceful':'island','forest':'trees','friendly':'animals','arrived':'humans','plenty of':'food','hunted':'dodo','slow':'dodo','remember':'dodo','help':'animals'}}
  }
}
