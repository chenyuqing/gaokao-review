import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// This renderer accepts only already-computed, bounded scene data from the app.
const COLORS={edge:0x7286a2,target:0xb35b46,projection:0x267c70,height:0x566fba,guide:0xb2bdce};
export function mount(host,data,step,{view,onFailure=()=>{}}={}){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label','三维几何模型，可拖动旋转、双指缩放；也可使用下方视角按钮');
  canvas.tabIndex=0;host.append(canvas);
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});}
  catch(error){canvas.remove();throw error;}
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.setClearColor(0xf2f6fb,1);
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-6,6,6,-6,.1,120);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=false;controls.enablePan=false;controls.minZoom=.55;controls.maxZoom=2.5;
  controls.rotateSpeed=.65;controls.zoomSpeed=.7;
  let group=new THREE.Group(),labels=[],disposed=false,raf=0,visible=true,animation=null,last=data,lastStep=step,front=false;
  scene.add(group);
  const layer=document.createElement('div');layer.className='visual-labels';layer.setAttribute('aria-hidden','true');host.append(layer);
  const vec=p=>new THREE.Vector3(...p);
  const materials=new Map();
  function material(color,opacity=1){const key=color+':'+opacity;if(!materials.has(key))materials.set(key,new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,side:THREE.DoubleSide,depthWrite:opacity===1}));return materials.get(key);}
  function line(a,b,color=COLORS.edge,r=.015){const p=vec(a),q=vec(b),d=q.clone().sub(p),length=d.length();if(length<1e-6)return;
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,length,8),material(color));mesh.position.copy(p.add(q).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());group.add(mesh);
  }
  function path(points,color,r=.015){for(let i=1;i<points.length;i++)line(points[i-1],points[i],color,r);}
  function label(text,p,color=''){const el=document.createElement('span');el.textContent=text;if(color)el.style.color=color;layer.append(el);labels.push({el,position:vec(p)});}
  function disposeGroup(){group.traverse(o=>o.geometry?.dispose());scene.remove(group);group=new THREE.Group();scene.add(group);layer.replaceChildren();labels=[];}
  function build(d,s,translation=1){
    disposeGroup();const p=d.points,id=d.spec.templateId;
    const isolated=front&&s>=2;
    (isolated?[]:d.faces).forEach((face,i)=>{const positions=[];for(let j=1;j<face.length-1;j++)for(const name of [face[0],face[j],face[j+1]])positions.push(...p[name]);
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));group.add(new THREE.Mesh(geometry,material(i===0?0x739ab2:0x9f9dcd,id==='dihedral'?.16:i===0?.15:.035)));
    });
    (isolated?(id==='line-plane'?[]:id==='skew'?[['A','B']]:[]):d.edges).forEach(([a,b])=>line(p[a],p[b]));
    d.aux.filter(x=>s>=x.at).forEach(x=>{
      let a=p[x.from],b=p[x.to];
      if(id==='skew'&&x.role==='projection'){
        const h=(1-translation)*d.spec.parameters.separation;a=[a[0],h,a[2]];b=[b[0],h,b[2]];
      }
      if(isolated&&(x.role==='guide'||id==='dihedral'&&x.role==='target'))return;
      if(x.role==='guide'){const v=vec(b).sub(vec(a));for(let i=0;i<10;i+=2)line(vec(a).addScaledVector(v,i/10).toArray(),vec(a).addScaledVector(v,(i+1)/10).toArray(),COLORS.guide,.01);}
      else line(a,b,COLORS[x.role],.032);
    });
    const names=isolated?(id==='line-plane'?['A','O','S']:id==='dihedral'?['O','E','F']:['A','B','O','C′','D′']):id==='line-plane'?['A','B','C','D','S',...(s>=1?['O']:[])]:id==='dihedral'?['A','B',...(s>=1?['O']:[]),...(s>=2?['E','F']:[])]:['A','B','C','D',...(s>=2?['O','C′','D′']:[])];
    for(const name of names){let pos=p[name];if(id==='skew'&&name.includes('′'))pos=[pos[0],(1-translation)*d.spec.parameters.separation,pos[2]];label(name,pos);}
    if(id==='dihedral'&&!isolated){label('半平面 α',[1.35,0,2.5]);label('半平面 β',vec(p.F).multiplyScalar(.85).add(new THREE.Vector3(1.3,0,0)).toArray());}
    if(s>=2){
      const u=vec(d.rays[0]).normalize(),v=vec(d.rays[1]).normalize(),normal=new THREE.Vector3().crossVectors(u,v).normalize(),theta=d.angle*Math.PI/180,origin=vec(d.origin),radius=Math.min(.65,...d.rays.map(x=>vec(x).length()*.27));
      const arc=Array.from({length:33},(_,i)=>u.clone().applyAxisAngle(normal,theta*i/32).multiplyScalar(radius).add(origin).toArray());
      path(arc,COLORS.target,.018);label(s===3?Math.round(d.angle*100)/100+'°':id==='dihedral'?'δ':'θ',u.clone().applyAxisAngle(normal,theta/2).multiplyScalar(radius+0.32).add(origin).toArray(),'#9d4937');
      const right=(o,a,b)=>{const x=vec(a).sub(vec(o)).normalize().multiplyScalar(.22),y=vec(b).sub(vec(o)).normalize().multiplyScalar(.22),v=vec(o);path([v.clone().add(x).toArray(),v.clone().add(x).add(y).toArray(),v.clone().add(y).toArray()],COLORS.height,.014);};
      if(id==='line-plane')right(p.O,p.S,p.A);
      if(id==='dihedral'){right(p.O,p.B,p.E);right(p.O,p.A,p.F);}
    }
  }
  function render(){raf=0;if(disposed||document.hidden||!visible)return;
    if(animation){animation.start??=performance.now();const t=Math.min(1,(performance.now()-animation.start)/500);build(last,lastStep,t*t*(3-2*t));if(t===1)animation=null;}
    renderer.render(scene,camera);
    const w=host.clientWidth,h=host.clientHeight;
    const placed=[];
    for(const item of labels){const p=item.position.clone().project(camera);let x=(p.x+1)*w/2+7,y=(1-p.y)*h/2-14;
      const width=Math.max(20,item.el.textContent.length*13);x=Math.max(4,Math.min(w-width-4,x));y=Math.max(3,Math.min(h-24,y));
      for(let i=0;i<4&&placed.some(r=>Math.abs(y-r.y)<21&&x<r.x+r.width&&x+width>r.x);i++)y=Math.min(h-24,y+22);
      placed.push({x,y,width});item.el.style.transform=`translate(${x}px,${y}px)`;item.el.hidden=p.z<-1||p.z>1;
    }
    if(animation)schedule();
  }
  function schedule(){if(!raf&&!disposed&&!document.hidden&&visible)raf=requestAnimationFrame(render);}
  function fittedPoints(){const id=last.spec.templateId;return (front&&lastStep>=2?(id==='line-plane'?['A','S','O']:id==='dihedral'?['O','E','F']:['A','B','C′','D′']):Object.keys(last.points)).map(k=>vec(last.points[k]));}
  function resize(){if(disposed)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const aspect=w/h;
    const radius=Math.max(...fittedPoints().map(p=>p.distanceTo(controls.target)))+.55;
    const half=radius/Math.min(aspect,1);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();schedule();
  }
  function preset(name){
    front=name==='front';build(last,lastStep);
    const target=new THREE.Box3().setFromPoints(fittedPoints()).getCenter(new THREE.Vector3()),direction=vec(front?last.front:[1,.8,1.2]).normalize();
    camera.up.set(0,1,0);if(Math.abs(direction.y)>.99)camera.up.set(0,0,-1);
    controls.target.copy(target);camera.position.copy(target).addScaledVector(direction,20);camera.zoom=1;camera.updateProjectionMatrix();controls.update();resize();
  }
  function releaseFront(){if(front){front=false;build(last,lastStep);resize();}}
  function turn(delta){releaseFront();const offset=camera.position.clone().sub(controls.target);offset.applyAxisAngle(camera.up,delta);camera.position.copy(controls.target).add(offset);controls.update();schedule();}
  function key(e){if(['ArrowLeft','ArrowRight','+','-'].includes(e.key)){e.preventDefault();if(e.key.startsWith('Arrow'))turn(e.key==='ArrowLeft'?.2:-.2);else{camera.zoom=THREE.MathUtils.clamp(camera.zoom*(e.key==='+'?1.15:1/1.15),.55,2.5);camera.updateProjectionMatrix();schedule();}}}
  function lost(event){event.preventDefault();if(!disposed)onFailure('三维画面已暂停，已切换到分步示意图。');}
  function visibility(){if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}else schedule();}
  controls.addEventListener('change',schedule);controls.addEventListener('start',releaseFront);canvas.addEventListener('keydown',key);canvas.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',visibility);
  const observer=new ResizeObserver(resize);observer.observe(host);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();else if(raf){cancelAnimationFrame(raf);raf=0;}});intersection.observe(host);
  build(data,step);preset('reset');
  if(view){front=Boolean(view.front);build(last,lastStep);camera.position.fromArray(view.position);camera.up.fromArray(view.up);controls.target.fromArray(view.target);camera.zoom=view.zoom;controls.update();}resize();
  host.dataset.renderer='webgl2';
  return {
    update(d,s){const animate=d.spec.templateId==='skew'&&last.spec.templateId==='skew'&&lastStep<2&&s>=2&&!matchMedia('(prefers-reduced-motion: reduce)').matches;last=d;lastStep=s;animation=animate?{start:null}:null;build(d,s,animate?0:1);resize();},
    preset,turn,
    view:()=>({position:camera.position.toArray(),up:camera.up.toArray(),target:controls.target.toArray(),zoom:camera.zoom,front}),
    dispose(){if(disposed)return;disposed=true;if(raf)cancelAnimationFrame(raf);observer.disconnect();intersection.disconnect();controls.dispose();canvas.removeEventListener('keydown',key);canvas.removeEventListener('webglcontextlost',lost);document.removeEventListener('visibilitychange',visibility);disposeGroup();for(const m of materials.values())m.dispose();renderer.dispose();renderer.forceContextLoss();canvas.remove();layer.remove();delete host.dataset.renderer;}
  };
}
