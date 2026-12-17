import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const pi=Math.PI, {sin,cos}=Math, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const pos=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
const group=(p,...xyz)=>pos(p,new T.Group(),...xyz);
const vec=(...xyz)=>new T.Vector3(...xyz);
const mesh=(p,g,c,...xyz)=>pos(p,new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial({color:c,roughness:.88})),...xyz);
const ball=(p,c,x,y,z,w,h=w,d=w)=>{const m=mesh(p,new T.SphereGeometry(1,16,10),c,x,y,z);m.scale.set(w,h,d);return m;};
const block=(p,c,x,y,z,w,h,d,r=.07)=>mesh(p,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z);
const tube=(p,c,coords,r=.05)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(coords.map(a=>vec(...a))),16,r,7),c);
const cyl=(p,c,x,y,z,r,h,b=r)=>mesh(p,new T.CylinderGeometry(r,b,h,24),c,x,y,z);
const plain=c=>new T.MeshBasicMaterial({color:c});
const mint=0x68b779,bark=0x8c5032,cream=0xfff4ce,ink=0x22384a,yellow=0xffb632;
const mod=(v,k)=>((v%k)+k)%k;
function bake(g){
  const byColor=new Map();
  g.updateWorldMatrix(true,true);
  const inverse=g.matrixWorld.clone().invert();
  g.traverse(o=>{
    if(!o.isMesh)return;
    const key=o.material.color.getHex();
    if(!byColor.has(key))byColor.set(key,[]);
    const geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
    byColor.get(key).push(geom);
    o.geometry.dispose();o.material.dispose();
  });
  g.clear();
  for(const [c,geos] of byColor)mesh(g,mergeGeometries(geos),c);
  return g;
}
function shade(p,x,z,w,d,y=.018){
  const o=ball(p,new T.MeshBasicMaterial({color:0x194332,transparent:true,opacity:.15,depthWrite:false}),x,y,z,w,.009,d);
  return o;
}
function flower(p,x,y,z,s,color=0xff636a){
  const g=group(p,x,y,z);g.scale.setScalar(s);
  tube(g,0x428247,[[0,0,0],[0,.35,.03],[.05,.64,0]],.026);
  ball(g,0x5eaa41,-.11,.26,0,.16,.065,.075).rotation.z=-.6;
  for(let i=0;i<5;i++)ball(g,color,.05+cos(i*1.257)*.14,.64+sin(i*1.257)*.14,0,.119,.119,.07);
  ball(g,0xffbe22,.05,.64,.075,.1);
}
function tree(p,x,y,z,s,kind='green'){
  const g=group(p,x,y,z);g.scale.setScalar(s);
  const peach=kind==='peach',willow=kind==='willow';
  tube(g,bark,[[0,0,0],[.1,.8,0],[-.1,1.6,0],[.25,2.4,0]],.135);
  for(let k of [-1,1])tube(g,bark,[[0,1,0],[k*.55,1.42,0],[k*.82,2,-.1]],.08);
  for(let j=0;j<9;j++){
    const a=j*2.4,r=j<6?.78:.36;
    const ox=r*sin(a),oz=r*cos(a),oy=2.1+j*.085;
    ball(g,(peach?[0xff89a5,0xffb3c2,0xf16689]:willow?[0x9dd743,0x7abc44,0x61af46]:[0x398a56,0x75c45e,0x54ab60])[j%3],ox,oy,oz,.74,.58,.69);
    if(peach)for(let k=0;k<5;k++)ball(g,k%2?0xffe8e3:0xffc4ce,ox+.49*sin(k*2.2),oy+.41*cos(k*2.2),oz+.44,.094);
  }
  if(willow)for(let i=0;i<23;i++){
    const a=i*2.4,dx=1.1*cos(a),dz=1.1*sin(a),low=.45+sin(i*56)*.34;
    const path=new T.CatmullRomCurve3([vec(dx,2.46,dz),vec(dx*1.3,1.94,dz*1.28),vec(dx*1.35-.15,low,dz*1.3)]);
    mesh(g,new T.TubeGeometry(path,9,.019,5),0x51933a);
    for(let k=1;k<=7;k++){
      const pt=path.getPoint(k/7);
      ball(g,k%2?0x9cd945:0x72b742,pt.x,pt.y,pt.z,.05,.15,.04).rotation.z=k%2?.44:-.38;
    }
  }
  return bake(g);
}
function cloud(p,x,y,z,s){
  const g=group(p,x,y,z);g.scale.setScalar(s);
  for(const [a,b,r] of [[-1,0,.55],[0,.35,.94],[.88,.1,.65],[.07,-.06,.88]])
    ball(g,0xfffdf5,a,b,0,r,r*.74,r*.76);
  return bake(g);
}
function hills(root,night){
  const g=group(root);
  for(let i=-9;i<=9;i++){
    const h=4+2.1*cos(i*8)+1.8*sin(i*14);
    const hill=ball(g,night?0x23537e:i%2?0x76b8b1:0x599e9a,i*3,-2,-14+sin(i)*2,3.8,h+1,4);
    hill.rotation.z=.16*sin(i);
    ball(g,night?0x154768:0x589e7c,i*2.8,-1.6,-9,3.2,2.7+1.2*sin(i*17),2.5);
  }
  bake(g);
}
function stream(root,night=false){
  const water=ball(root,night?0x215388:0x53cbd6,0,-.62,0,23,.62,21);
  const lines=group(root);
  for(let i=0;i<86;i++)ball(lines,night?0xb6dafc:0xc0f9ef,10*sin(i*81),.01,-6+mod(i*7.13,13),.12+.24*(1+cos(i)),.009,.028);
  bake(lines);
  const islands=group(root);
  for(let j of [-1,1]){
    const x=j*6;
    ball(islands,night?0x2b7468:0x9cd360,x,-.7,.3,3.6,1.18,3.2);
    ball(islands,0xc7a37d,x,-1,.3,3.75,1.33,3.32);
    for(let i=0;i<11;i++)ball(islands,i%2?0x7e9692:0x9aa39c,x+3.2*cos(i*2.4),.02,.3+2.75*sin(i*2.4),.37,.25,.3);
    if(!night)for(let i=0;i<19;i++)flower(islands,x+2.45*cos(i*2.4),.26,.2+2.1*sin(i*2.4),.53+i%3*.19,[cream,yellow,0xed5773][i%3]);
  }
  bake(islands);
  const left=tree(root,-5,.3,.5,1.28,'willow');
  const right=tree(root,4.8,.28,.3,1.23,'peach');
  left.userData.word='柳绿';right.userData.word='桃红';water.userData.word='水秀';
  const bridge=group(root,0,0,-3.25);
  for(let i=0;i<=22;i++){
    const a=pi*i/22, x=-4.5*cos(a),y=1.22*sin(a);
    block(bridge,0xf2d6ab,x,y,0,.68,.38,1.25).rotation.z=.38*cos(a);
    if(i%2===0)for(let j of [-1,1])cyl(bridge,0xbf4e32,x,y+.47,j*.52,.066,.7);
  }
  for(let j of [-1,1])tube(bridge,0xa53926,Array.from({length:15},(_,i)=>[-4.5*cos(pi*i/14),.84+1.22*sin(pi*i/14),j*.52]),.07);
  bake(bridge);
  const boat=group(root,0,0,2.4);
  ball(boat,0xaa592e,0,.22,0,1.24,.24,.48);
  ball(boat,0xffc375,0,.32,0,1.19,.16,.48);
  cyl(boat,bark,0,1.24,0,.035,2);
  const sail=new T.Shape();sail.moveTo(.05,.59);sail.lineTo(.05,2.17);sail.quadraticCurveTo(.78,1.5,.97,.65);
  mesh(boat,new T.ExtrudeGeometry(sail,{depth:.034,bevelEnabled:false}),0xfff2bb);
  const small=new T.Shape();small.moveTo(-.08,.59);small.lineTo(-.08,1.84);small.lineTo(-.85,.59);
  mesh(boat,new T.ExtrudeGeometry(small,{depth:.03,bevelEnabled:false}),0xef613e);
  return t=>{
    boat.position.x=1.8*sin(t*.28-.45);boat.rotation.z=.065*sin(t*2.3);boat.rotation.y=-.28+.19*sin(t*.65);
    boat.position.y=.045*sin(t*3);lines.position.x=.35*sin(t);left.rotation.z=.025*sin(t*2);right.rotation.z=.022*cos(t*2.2);
  };
}
function landscape(root,night){
  const move=stream(root,night);
  const moon=ball(root,plain(night?0xfff5cb:0xffd260),1,4.4,-5,1.05);
  const rain=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0x449ace,transparent:true}),130);
  const proxy=new T.Object3D();root.add(rain);rain.frustumCulled=false;
  const bird=group(root);
  ball(bird,0xffa224,0,0,0,.43,.32,.3);ball(bird,0xffcb47,.32,.25,0,.29);
  for(const j of [-1,1])ball(bird,ink,.44,.29,j*.24,.052);
  cyl(bird,0xdc4a1d,.68,.21,0,.005,.26,.12).rotation.z=-pi/2;
  const wings=[-1,1].map(j=>{const w=group(bird,0,.08,0);ball(w,0x126278,-.1,.02,j*.42,.22,.08,.54);return w;});
  const bug=group(root,2.7,.42,2.3);
  bird.userData.word='鸟';bug.userData.word='虫';
  if(night)moon.userData.word='呼作白玉盘。';
  ball(bug,0x519634,0,-.3,0,1,.12,.52);
  for(let i=0;i<5;i++)ball(bug,i%2?0x7cc329:0xcddb31,i*.2-.4,.075*cos(i*1.7),0,.185);
  for(const x of [-.48,-.35])ball(bug,ink,x,.13,.14,.035);
  if(night){
    const sky=group(root);
    for(let i=0;i<80;i++)ball(sky,0xfff2b0,16*sin(5*i),2+mod(i*.927,6),-7,.018+i%3*.009);
    bake(sky);
    bird.visible=bug.visible=rain.visible=false;
  }
  return (t,i,f,view)=>{
    move(t);
    if(night){
      moon.position.set(-2.7+t*.31,3.85+sin(t*.18)*1.2,-4);
      moon.scale.setScalar(1+.25*sin(pi*t/16));
      view.x=moon.position.x*.35;view.y=2.57;view.zoom=.94+.034*sin(pi*t/16);
      return;
    }
    bird.position.set(-3.9+mod(t,11)*.68,2.46+.38*cos(t*1.33),1.5);
    wings.forEach((w,k)=>w.rotation.x=(k?1:-1)*sin(t*11)*.94);
    bug.rotation.z=.16*sin(t*6);
    const snow=t>2.3,petals=t>=5;
    rain.material.color.set(petals?0xff8ea9:snow?0xffffff:0x3281bd);
    rain.material.opacity=petals?(i===2?.02:.86):.84;
    for(let k=0;k<130;k++){
      proxy.position.set(mod(k*13.4+t*(snow?1.3:.22),16)-8,6-mod(k*3.14+t*(snow?1:4),6),4*sin(k*5));
      proxy.scale.set(snow?.047:.015,snow?.047:.138,.024);
      proxy.rotation.z=snow?.7:.15;
      proxy.updateMatrix();rain.setMatrixAt(k,proxy.matrix);
    }
    rain.instanceMatrix.needsUpdate=true;
    const focus=sin(pi*f);
    view.x=[0,1.4,0,1.25][i]*focus;
    view.zoom=1+[.04,.36,.12,.18][i]*focus;
    view.y=2.22-(i===1?.8:0)*focus;
  };
}

function grass(root){
  block(root,0x99ce6f,0,-.4,6,58,.8,32,.3);
  const leaves=group(root);
  for(let i=0;i<55;i++){
    const x=sin(i*37)*11,z=cos(i*28)*6;
    if(Math.abs(x)<4.7&&z>-3)continue;
    flower(leaves,x,0,z,.46+.27*sin(i),[0xf15444,cream,yellow][i%3]);
  }
  bake(leaves);
  for(const x of [-7,7])tree(root,x,0,-3,1.15,x<0?'peach':'green');
}
function boardText(p,text,x,y,z,size,color='#185e52'){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  const c=canvas.getContext('2d');
  c.textAlign='center';c.textBaseline='middle';c.font='158px STKaiti,KaiTi,serif';c.fillStyle=color;c.fillText(text,96,104);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  return mesh(p,new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:tex,transparent:true}),x,y,z);
}
function characters(root){
  grass(root);
  const pieces=['日月明','田力男','小大尖','小土尘','人人从','人人人众','木木林','木木木森'];
  const sets=pieces.map((text,index)=>{
    const g=group(root);
    g.userData.word='merge'+index;
    return {g,tiles:[...text].map((c,i)=>{
      const b=group(g);
      const last=i===text.length-1;
      block(b,last?0xffc044:0xfff5d5,0,0,0,1.71,1.8,.34,.16);
      boardText(b,c,0,0,.174,1.62,last?'#963514':'#175346');
      return b;
    })};
  });
  const woods=[-1,0,1].map(k=>tree(root,k*2.4,0,-2,.55));
  const sun=ball(root,plain(0xffc443),-2.9,4.6,-2,.69),moon=ball(root,plain(0xffffed),2.9,4.6,-2,.6);
  const field=group(root);
  block(field,0xae6d36,0,.025,1.3,8,.15,2.2);
  const grain=group(field,0,.1,1.25);
  for(let j=0;j<38;j++){
    const stalk=group(grain,(j%19-9)*.4,0,j<19?-.46:.48);
    cyl(stalk,0x6b963c,0,.44,0,.032,.88);
    ball(stalk,0x81ac3e,.1,.42,0,.07,.32,.05).rotation.z=-.54;
    for(let k=0;k<6;k++)ball(stalk,0xffbb26,(k%2-.5)*.14,.76+k*.086,0,.065,.133,.06).rotation.z=k%2?-.5:.5;
    stalk.rotation.z=sin(17*j)*.14;
  }
  bake(grain);
  const kids=[-1,0,1].map((side,j)=>{
    const kid=group(root,side*2.4,0,-.54);
    for(const d of [-1,1]){
      cyl(kid,0x2e607e,d*.18,.46,0,.14,.82);
      ball(kid,ink,d*.18,.12,.04,.17,.11,.23);
      tube(kid,0xf7b27e,[[d*.32,1.32,0],[d*.46,1.16,.27],[d*.28,1.12,.56]],.1);
    }
    cyl(kid,[0xde5354,0x3da7af,0xf8aa28][j],0,1.16,0,.31,.72,.42);
    ball(kid,0xffc493,0,1.94,0,.53);
    ball(kid,0x4d3027,0,2.16,-.08,.565,.43,.54);
    for(const d of [-1,1])ball(kid,ink,d*.19,1.93,.486,.048);
    tube(kid,bark,[[-.089,1.75,.49],[0,1.716,.49],[.089,1.75,.49]],.019);
    const can=group(kid,0,1.13,.59);
    cyl(can,0x2888bf,0,0,0,.27,.37);
    tube(can,0x2888bf,[[0,0,0],[0,0,.39],[0,.12,.64]],.066);
    const drops=[0,1,2].map(()=>ball(kid,0x308ef2,0,.8,1.16,.046,.098,.046));
    return {kid,can,drops,side};
  });
  return (t,i,f,view)=>{
    const id=i<4?2*i+Number(f>=.48):i+4;
    const u=i<4?mod(f+.02,.5)*2:f;
    const a=ease((u-.12)*2.7);
    sets.forEach(({g,tiles},k)=>{
      g.visible=id===k;if(!g.visible)return;
      const n=tiles.length-1;
      tiles.forEach((b,j)=>{
        const last=j===n;
        const vertical=k>=1&&k<=3;
        const tx=vertical?0:n===3?[0,-.93,.93][j]:(j-.5)*1.84;
        const ty=n===3?(j===0?4.02:2.15):vertical?4.02-j*1.87:3.1;
        b.position.set(last?2.1:(j-(n-1)*.5)*2.65*(1-a)+(tx-1.65)*a,last?3.1:3.15*(1-a)+ty*a,0);
        b.rotation.set(-.12,sin(t+j)*.12,0);
        b.scale.setScalar(last?.001+1.46*ease((u-.42)*3):1-.12*a);
      });
    });
    field.visible=i>=4;
    grain.visible=t>28;
    grain.scale.y=.001+ease((t-28)*.39);
    grain.rotation.z=.018*sin(4*t);
    for(const {kid,can,drops,side} of kids){
      kid.visible=i>=6||(i===4&&side===0);
      kid.position.x=side*(2.4+3*(1-ease(f*2.4))*Number(i===6));
      can.rotation.x=.4+.3*sin(t*4);
      drops.forEach((drop,j)=>{drop.position.y=.85-mod(t*1.9+j/3,.8);drop.visible=i===6&&f>.32;});
    }
    woods.forEach((m,j)=>{
      m.visible=i===3||i===5&&j===1||i>=6;
      m.scale.setScalar(i===3?ease((t-11-j*1.18)*1.4):i===5?1:.18+.98*ease((t-25-j*.4)/4));
    });
    sun.position.x=-3.7+.4*sin(t);moon.position.x=3.7+.4*cos(t);
    view.y=i>=4?1.68:2.36;
    if(i>=4)view.zoom=1.17;
  };
}
function backpack(root){
  grass(root);
  block(root,0xc88752,0,-.2,0,16,.6,8,.25);
  const bag=group(root);
  bag.userData.word='书包';
  const red=0xef5525;
  for(let j of [-1,1])tube(bag,0x146677,[[j*.83,3.25,-.37],[j*1.35,2,-1.34],[j*1.35,.6,-.45]],.15);
  tube(bag,0x126a76,[[-.46,3.58,0],[-.4,4.17,0],[.4,4.17,0],[.46,3.58,0]],.13);
  block(bag,red,0,2,0,3.45,3.75,1.38,.57);
  block(bag,0xb1331a,0,3.77,0,2.9,.2,1,.1);
  block(bag,0x138a9a,0,1.25,.82,3.01,1.66,.62,.33);
  block(bag,0xffcc4d,0,1.66,1.15,2.74,.088,.07);
  block(bag,0xffaf24,1,1.48,1.22,.1,.39,.1);
  ball(bag,cream,0,2.87,.684,.57,.52,.07);
  boardText(bag,'书',0,2.87,.761,.88);
  shade(root,0,.2,2.5,1.27,.12);
  const supplies=Array.from({length:6},(_,i)=>{
    const o=group(root);
    o.userData.word=['课本','作业本','铅笔','转笔刀','尺子','橡皮'][i];
    if(i<2){
      block(o,0xfdf6d3,0,0,0,1.24,1.66,.24);
      block(o,i?0x49b998:0x3188da,0,0,.15,1.3,1.72,.08);
      block(o,cream,0,.2,.201,1,1,.04);boardText(o,i?'本':'课',0,.2,.23,.94);
    }else if(i===2){
      cyl(o,yellow,0,0,0,.13,2.36);cyl(o,0xffc190,0,1.33,0,.03,.3,.13);
      cyl(o,ink,0,1.54,0,0,.13,.037);cyl(o,0xef6060,0,-1.24,0,.136,.25);
    }else if(i===3){
      block(o,0x7a79cc,0,0,0,.84,.74,.7,.14);ball(o,ink,0,0,.34,.19,.19,.03);
    }else if(i===4){
      block(o,0xffbb31,0,0,0,.55,2.6,.11);
      for(let j=0;j<12;j++)block(o,ink,-.17,j*.2-1,.056,j%3?.15:.22,.025,.02);
    }else{
      block(o,0xffb5aa,0,0,0,.72,1.24,.46);block(o,0x169c9d,0,0,0,.76,.81,.5);
    }
    return o;
  });
  return (t,i,f,view)=>{
    const walk=ease((t-18)/5);bag.position.set(2.6*walk,.12+Math.abs(sin(t*4))*walk*.36,0);
    bag.rotation.y=.34*sin(t*.6)+walk;bag.rotation.z=.08*walk*sin(t*4);
    supplies.forEach((o,k)=>{
      const a=Math.max(o.userData.packed||0,ease((t-[8,9.6,12,13.6,15,16.4][k])/1.55));
      const start=ease((t-1.7-k*.35)*1.1);
      const dx=(k%2?1:-1)*(k<2?4.7:3.2);
      o.position.set(dx*(1-a),(.3+start*(k<2?2.4:k<4?1.06:3.68))*(1-a)+a*2.9+2.46*sin(pi*a),.2);
      o.scale.setScalar(.001+start*(1-ease((a-.67)*3.1)));
      o.rotation.z=-dx*.08*(1-a)+sin(t*1.6+k)*.09;
      o.rotation.y=.27*cos(t+k);
    });
    view.y=2.48;view.x=walk*1.8;view.zoom=1.03+.13*cos(t*.31);
  };
}

function ceremony(root){
  grass(root);
  block(root,0xc29470,0,-.1,0,14,.24,9,.12);
  const school=group(root,0,0,-6);
  block(school,0xffdfac,0,1.7,0,13,3.4,2);
  block(school,0xd75336,0,3.48,0,13.4,.22,2.32);
  for(let x=-5;x<=5;x+=1.4)for(let y of [.92,2.46])block(school,0x43879e,x,y,1,.87,.93,.1);
  bake(school);
  block(root,0xe9e5db,-1.45,.22,0,2,.44,1.8);
  cyl(root,0xc1cdd1,-1.45,3.46,0,.063,6.44,.095);
  ball(root,yellow,-1.45,6.79,0,.115);
  const tex=document.createElement('canvas');tex.width=900;tex.height=600;
  const ctx=tex.getContext('2d');
  ctx.fillStyle='#e6211a';ctx.fillRect(0,0,900,600);
  ctx.fillStyle='#ffde00';
  for(const [x,y,r] of [[5,5,3],[10,2,1],[12,4,1],[12,7,1],[10,9,1]]){
    ctx.beginPath();
    for(let j=0;j<10;j++){
      const a=(r===3?-pi/2:Math.atan2(5-y,5-x))+j*pi/5;
      const l=r*(j%2?.382:1);
      ctx.lineTo(30*(x+cos(a)*l),30*(y+sin(a)*l));
    }
    ctx.fill();
  }
  const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;
  const flag=mesh(root,new T.PlaneGeometry(3.3,2.2,48,15),new T.MeshStandardMaterial({map,side:T.DoubleSide}),.28,2,0);
  const pts=flag.geometry.attributes.position,original=pts.array.slice();
  flag.userData.word='五星红旗';
  const arms=[];
  for(let j=0;j<6;j++){
    const s=j<3?-1:1,g=group(root,s*(2.4+j%3*1.2),0,.6+j%3*.37);
    g.rotation.y=s>0?-1.86:1.86;
    for(const side of [-1,1]){
      cyl(g,0x245981,.145*side,.48,0,.115,.8);
      ball(g,ink,side*.15,.13,.05,.14,.105,.2);
    }
    cyl(g,0xfff9ed,0,1.13,0,.27,.7,.35);
    tube(g,0xe64231,[[-.2,1.43,.15],[0,1.16,.33],[.19,1.43,.15]],.055);
    ball(g,0xffbe88,0,1.83,0,.42);
    ball(g,0x382a28,0,1.99,-.1,.453,.361,.432);
    if(j%2)ball(g,0x382a28,0,1.78,-.5,.23);
    for(const side of [-1,1]){
      const arm=group(g,.28*side,1.4,0);
      cyl(arm,cream,0,-.14,0,.12,.34);cyl(arm,0xffbe88,0,-.46,0,.088,.34);
      ball(arm,0xffbe88,0,-.645,0,.105);
      if(side===1)arms.push(arm);
    }
    shade(root,g.position.x,g.position.z,.53,.32);
  }
  return (t,i,f,view)=>{
    const raised=ease((t-5.8)/3.8);
    flag.position.y=2.02+3.47*raised;
    for(let k=0;k<pts.count;k++){
      const x=original[3*k],y=original[3*k+1],u=(x+1.65)/3.3;
      pts.setXYZ(k,x-.15*u,y+u*.12*sin(t*3-x*2),u*(.32*sin(x*3.4-t*5+y*.32)+.2*cos(x*2.2-t*4)));
    }
    pts.needsUpdate=true;flag.geometry.computeVertexNormals();
    arms.forEach(a=>a.rotation.x=-ease((t-18.4)*1.4)*2.38);
    view.zoom=.93+.22*(1-raised)+.14*sin(pi*clamp((t-10)/4));
    view.y=2.34+raised*1.08;
  };
}
function peanuts(root){
  grass(root);
  const bed=group(root,-1.7,0,0);
  bed.userData.word='花生的果实长在泥土里。';
  block(bed,0x854729,0,.94,0,4.75,1.87,2.27,.21);
  block(bed,0xa5d03e,0,1.86,0,4.76,.2,2.28);
  const blooms=[],pods=[];
  for(let j=-2;j<=2;j++){
    const g=group(bed,j*.85,1.92,0);
    tube(g,0x448e31,[[0,0,0],[.13,.9,0],[0,1.76,0]],.053);
    for(let i=0;i<6;i++)ball(g,i%2?0x62bd41:0x38893e,(i%2?1:-1)*.24,.43+.23*i,0,.34,.146,.18).rotation.z=i%2?.55:-.55;
    const bloom=group(g,0,1.71,0);flower(bloom,0,-.1,0,1.28,yellow);blooms.push(bloom);
    const pod=group(g,0,-.4,1.2);
    tube(pod,0xd7a855,[[.13,.38,-.38],[0,.3,0],[.12,-.4,0]],.04);
    for(let h of [-.32,-.65])ball(pod,0xe8b063,.12,h,0,.21,.28,.15);
    pods.push(pod);
  }
  const cover=block(bed,0xa5623c,0,.91,1.38,4.76,1.82,.32);
  const squirrel=group(root,2.4,0,.8);
  squirrel.userData.word='小松鼠找花生';
  const fur=0xc46623;
  tube(squirrel,fur,[[.38,.61,0],[1.5,.94,0],[1.95,2.39,0],[1.18,2.93,0],[.93,2.36,0]],.44);
  ball(squirrel,fur,0,1,0,.75,.98,.63);ball(squirrel,cream,-.33,.94,.36,.48,.74,.33);
  for(const x of [-.4,.4])ball(squirrel,fur,x,.22,.16,.48,.22,.45);
  const head=group(squirrel,-.36,2.22,0);
  ball(head,fur,0,0,0,.84,.78,.74);
  for(const k of [-1,1]){
    ball(head,fur,k*.48,.68,0,.21,.39,.18);
    ball(head,ink,k*.33,.11,.64,.091);
    ball(head,cream,k*.33-.02,.14,.718,.027);
  }
  ball(head,cream,0,-.26,.57,.48,.32,.25);
  ball(head,ink,0,-.12,.82,.115);
  squirrel.rotation.y=-.7;
  return (t,i,f,view)=>{
    head.rotation.z=.19*cos(t*2);head.rotation.y=.29*sin(t);
    squirrel.position.y=(i===4||i===5)?.34*Math.abs(sin(f*11)):0;
    for(let j=0;j<5;j++){
      blooms[j].scale.setScalar(ease((t-5-j*.34)*.7)*(1-ease((t-46-j*.72)*.8)));
      pods[j].scale.setScalar(ease((t-39)*.6));
    }
    cover.scale.y=1-ease((t-59)/2.4);cover.position.y=.91*cover.scale.y;
    cover.visible=cover.scale.y>.005;
    view.zoom=1+.14*sin(pi*f);view.y=2.23;
  };
}

let renderer;
export function openScene(host,k,onPick){
  renderer??=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
  const canvas=renderer.domElement;
  canvas.id='popbook';canvas.setAttribute('aria-label','三维课文场景');
  host.prepend(canvas);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,125);
  const night=k===4;
  scene.background=new T.Color(night?0x1b3767:0x9fdef5);
  scene.fog=new T.Fog(night?0x173967:0xd2f3ee,16,39);
  scene.add(new T.HemisphereLight(night?0xb8d5ff:0xfff9ed,night?0x45447a:0xffe4ce,night?1.3:1.88));
  pos(scene,new T.DirectionalLight(night?0xc6dbff:0xfff2db,night?1.25:2.22),-6,10,6);
  hills(scene,night);
  const sky=[cloud(scene,-5,5.2,-5,.98),cloud(scene,5,4.3,-4,.82),cloud(scene,-1.3,5,-7,.66)];
  const move=[()=>landscape(scene,false),characters,backpack,ceremony,()=>landscape(scene,true),peanuts][k](scene);
  let x=0,y=0,zoom=1,drag=null,dirty=true,rendered=-1;
  for(const item of sky)item.userData.word='云';
  const targets=[],ray=new T.Raycaster(),packing=new Map();
  scene.traverse(o=>{if(o.userData.word)targets.push(o);});
  const pick=e=>{
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},cam);
    for(const hit of ray.intersectObjects(targets,true)){
      let o=hit.object;
      while(o&&!o.userData.word)o=o.parent;
      if(!o?.visible||o.scale.x<.1)continue;
      if(k===2&&o.userData.word!=='书包')packing.set(o,performance.now());
      onPick(o.userData.word);break;
    }
  };
  canvas.onpointerdown=e=>{if(!e.isPrimary)return;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y,false];};
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    if(!drag[4]&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<7)return;
    drag[4]=true;
    x=clamp(drag[2]-(e.clientX-drag[0])*.004,-.73,.73);
    y=clamp(drag[3]+(e.clientY-drag[1])*.003,-.13,.45);
    dirty=true;
  };
  canvas.onpointerup=e=>{if(!e.isPrimary)return;if(drag&&!drag[4])pick(e);drag=null;};
  canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
  const resize=()=>{
    const w=host.clientWidth||1,h=host.clientHeight||1;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setSize(w,h,false);cam.aspect=w/h;dirty=true;
  };
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  return {
    unpack(){packing.clear();for(const o of targets)delete o.userData.packed;dirty=true;},
    adjust(n){if(!n){x=y=0;zoom=1;}else zoom=clamp(zoom+n,.75,1.85);dirty=true;},
    draw(t,i,f){
      for(const [item,start] of packing){
        item.userData.packed=ease((performance.now()-start)/680);
        dirty=true;
        if(item.userData.packed===1)packing.delete(item);
      }
      if(!dirty&&rendered===t)return;
      dirty=false;rendered=t;
      const view={x:0,y:2.3,zoom:1};
      move(t,i,f,view);
      sky.forEach((o,j)=>o.position.x=[-5,5,-1.3][j]+.93*sin(t*.41+j*1.6));
      const a=x+.1*sin(t*.42),b=y+.196+.027*sin(t*.58);
      const r=Math.max(13.6,23/cam.aspect);
      cam.zoom=zoom*view.zoom;cam.updateProjectionMatrix();
      cam.position.set(view.x+r*sin(a)*cos(b),view.y+r*sin(b),r*cos(a)*cos(b));
      cam.lookAt(view.x,view.y,0);
      scene.fog.near=r+3;scene.fog.far=r+24;
      renderer.render(scene,cam);
    },
    close(){
      observer.disconnect();
      scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose();});
      canvas.onpointermove=canvas.onpointerdown=canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=null;
      renderer.renderLists.dispose();
    }
  };
}
