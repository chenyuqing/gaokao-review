// Idealised coordinates for comparing geometry. Optional bond order is drawn explicitly.
const tetrahedron=[[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]];
const trigonal=[0,1,2].map(i=>[1.55*Math.sin(i*2*Math.PI/3),1.55*Math.cos(i*2*Math.PI/3),0]);
const bent=degrees=>[-1,1].map(sign=>[sign*1.55*Math.sin(degrees*Math.PI/360),-1.55*Math.cos(degrees*Math.PI/360),0]);
function centeredModel(center,ligands,positions,orders=[]) {
  return {atoms:[[center,0,0,0],...positions.map((p,i)=>[ligands[i],...p])],
    bonds:positions.map((_,i)=>[0,i+1,orders[i]||1])};
}
function links(deck,span){return [{deck,span}]}
const shapeChoices=['直线形','V 形','平面三角形','三角锥形','正四面体形'];
function geometry(name,formula,structure,correct,reason,span,cardIds=['01-59','01-60']){
  return {group:'空间构型',name,formula,...structure,prompt:'这个分子的空间构型是什么？',options:shapeChoices,correct,reason,sources:links('30',span),cardIds};
}
function alkene(groups){
  return {atoms:[['C',-.8,0,0],['C',.8,0,0],[groups[0],-1.48,1.14,0],[groups[1],-1.48,-1.14,0],
    [groups[2],1.48,1.14,0],[groups[3],1.48,-1.14,0]],bonds:[[0,1,2],[0,2],[0,3],[1,4],[1,5]]};
}
function butene(trans){
  return {group:'立体异构',name:(trans?'反':'顺')+'-2-丁烯',formula:'CH₃CH=CHCH₃',
    ...alkene(['CH₃','H',trans?'H':'CH₃',trans?'CH₃':'H']),prompt:'沿双键比较，两个甲基处在哪一侧？',
    options:['同侧','异侧'],correct:trans?'异侧':'同侧',reason:'每个双键碳各连一个 H 和一个 CH₃。两个甲基在双键'+(trans?'两侧，对应反式。':'同侧，对应顺式。'),
    sources:links('50','39'),cardIds:['03-31']};
}
function benzeneRing(){
  const atoms=[],bonds=[];
  for(const [label,radius] of [['C',1.34],['H',2.52]]){
    for(let i=0;i<6;i++)atoms.push([label,radius*Math.cos(i*Math.PI/3),radius*Math.sin(i*Math.PI/3),0]);
  }
  for(let i=0;i<6;i++)bonds.push([i,(i+1)%6],[i,i+6]);
  return {atoms,bonds,aromatic:true};
}
const molecules={
  methane:geometry('甲烷','CH₄',centeredModel('C',['H','H','H','H'],tetrahedron),'正四面体形','四个成键方向彼此等价，理想键角约为 109.5°。','71–72'),
  ammonia:geometry('氨','NH₃',centeredModel('N',['H','H','H'],[0,1,2].map(i=>[1.5*Math.cos(i*2*Math.PI/3),-.57,1.5*Math.sin(i*2*Math.PI/3)])),'三角锥形','N 形成三个 σ 键，另有一对孤电子对。观察原子的位置，三个 H 在锥底，N 在锥顶。','10'),
  water:geometry('水','H₂O',centeredModel('O',['H','H'],bent(104.5)),'V 形','O 形成两个 σ 键，另有两对孤电子对。H—O—H 键角约为 104.5°。','13–14'),
  co2:geometry('二氧化碳','CO₂',centeredModel('C',['O','O'],[[-1.6,0,0],[1.6,0,0]],[2,2]),'直线形','每个双键只占一个成键方向。C 有两个成键方向，O=C=O 键角为 180°。','9'),
  bf3:geometry('三氟化硼','BF₃',centeredModel('B',['F','F','F'],trigonal),'平面三角形','B 形成三个 σ 键，没有孤电子对。三个 F 与 B 共面，键角为 120°。','9'),
  ccl4:geometry('四氯化碳','CCl₄',centeredModel('C',['Cl','Cl','Cl','Cl'],tetrahedron),'正四面体形','四个 Cl 分布在正四面体的四个顶点。四个 C—Cl 键的偶极矩矢量和为零。','10、72'),
  so2:geometry('二氧化硫','SO₂',centeredModel('S',['O','O'],bent(119)),'V 形','中心 S 有两个成键方向和一对孤电子对，三个电子域呈平面三角形排列。模型中的连线表示成键方向。','72'),
  of2:geometry('二氟化氧','OF₂',centeredModel('O',['F','F'],bent(103)),'V 形','中心 O 有两个成键方向和两对孤电子对。与 SO₂ 同为 V 形，中心原子的电子域数却不同。','72'),
  ethene:{group:'成键与共面',name:'乙烯',formula:'C₂H₄',...alkene(['H','H','H','H']),prompt:'一定处于同一平面的原子有几个？',options:['2 个','4 个','6 个'],correct:'6 个',reason:'双键两端的碳及其直接相连的四个 H 都在同一平面。将模型转到侧面可看到六个原子投影成一条线。',sources:links('53','3'),cardIds:['01-80','03-13','03-33']},
  ethyne:{group:'成键与共面',name:'乙炔',formula:'C₂H₂',atoms:[['H',-2.1,0,0],['C',-.72,0,0],['C',.72,0,0],['H',2.1,0,0]],bonds:[[0,1],[1,2,3],[2,3]],prompt:'碳碳三键含有几个 π 键？',options:['0 个','1 个','2 个'],correct:'2 个',reason:'碳碳三键由一个 σ 键和两个 π 键构成。两个碳均为 sp 杂化，四个原子共线。',sources:[...links('53','5'),...links('28','29')],cardIds:['01-58','01-80','03-14']},
  benzene:{group:'成键与共面',name:'苯',formula:'C₆H₆',...benzeneRing(),prompt:'苯分子中一定共面的原子有几个？',options:['6 个','9 个','12 个'],correct:'12 个',reason:'六个碳和六个氢共面。环内虚线表示离域 π 体系，六个碳碳键等价。',sources:[...links('53','4'),...links('60','39')],cardIds:['03-34','03-33','01-80']},
  formaldehyde:{group:'成键与共面',name:'甲醛',formula:'HCHO',...centeredModel('C',['O','H','H'],trigonal,[2,1,1]),prompt:'以羰基碳为中心，四个原子如何排列？',options:['全部共面','只有三个共面','四个共线'],correct:'全部共面',reason:'羰基碳有三个成键方向。两个 H、一个 O 与中心碳共面。',sources:links('53','5'),cardIds:['03-33','01-60']},
  cisButene:butene(false),transButene:butene(true),
  lac:{group:'立体异构',name:'乳酸',formula:'CH₃CH(OH)COOH',...centeredModel('C',['OH','H','CH₃','COOH'],tetrahedron),
    prompt:'点选乳酸分子中的手性碳。',target:0,reason:'中间的碳分别连接 H、OH、CH₃、COOH，四个取代基各不相同。',sources:[...links('50','40'),...links('55','8')],cardIds:['03-32','03-10']},
  halo:{group:'立体异构',name:'氯溴碘代甲烷',formula:'CHBrClI',...centeredModel('C',['H','Cl','Br','I'],tetrahedron),prompt:'这个中心碳有几个不同的取代基？',options:['2 个','3 个','4 个'],correct:'4 个',reason:'H、Cl、Br、I 四个取代基各不相同。它的镜像与它不能通过旋转完全重合。',sources:links('50','40'),cardIds:['03-32']}
};
function mountMolecule(canvas, model, pick) {
  const ctx=canvas.getContext("2d");
  let yaw=.22, pitch=.16, last=null, projected=[], selection=-1;
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(window.devicePixelRatio||1,3);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const extent=Math.max(...model.atoms.map(([,x,y,z])=>Math.hypot(x,y,z)));
    const scale=Math.min(52,(w/2-23)/(extent*1.12),(h/2-23)/(extent*1.12));
    projected=model.atoms.map(([label,x,y,z],id)=>{
      const rx=x*Math.cos(yaw)+z*Math.sin(yaw), rz=z*Math.cos(yaw)-x*Math.sin(yaw);
      const ry=y*Math.cos(pitch)-rz*Math.sin(pitch),depth=y*Math.sin(pitch)+rz*Math.cos(pitch);
      const perspective=6.8/(6.8-depth*.45);
      return {id,label,depth,x:w/2+rx*scale*perspective,y:h/2-ry*scale*perspective,r:(label.length>2?22:label==="H"?13:18)*perspective};
    });
    const objects=[];
    for(const [from,to,order=1] of model.bonds) {
      const a=projected[from],b=projected[to],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
      if(dist<a.r+b.r)continue;
      objects.push({depth:(a.depth+b.depth)/2,draw:()=>{
        ctx.strokeStyle="#718a7b";ctx.lineWidth=order===1?4:2.3;
        for(let i=0;i<order;i++){
          const gap=(i-(order-1)/2)*5,ox=-dy/dist*gap,oy=dx/dist*gap;
          ctx.beginPath();ctx.moveTo(a.x+dx*a.r/dist+ox,a.y+dy*a.r/dist+oy);
          ctx.lineTo(b.x-dx*b.r/dist+ox,b.y-dy*b.r/dist+oy);ctx.stroke();
        }
      }});
    }
    if(model.aromatic){
      ctx.beginPath();
      for(let i=0;i<=6;i++){
        const p=projected[i%6],x=w/2+(p.x-w/2)*.62,y=h/2+(p.y-h/2)*.62;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.setLineDash([3,3]);ctx.strokeStyle="#748b7a";ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
    }
    for(const atom of projected)objects.push({depth:atom.depth,draw:()=>{
      const {x,y,r,label,id}=atom;
      const shade=label==='H'?['#ffffff','#cbd8c9']:label.startsWith('O')?['#d78a68','#974933']:label==="N"?['#799aca','#3d628f']:['#62877a','#264d40'];
      const grad=ctx.createRadialGradient(x-r*.32,y-r*.4,0,x,y,r);
      grad.addColorStop(0,shade[0]);grad.addColorStop(1,shade[1]);
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=grad;ctx.fill();ctx.lineWidth=selection===id?3:1;ctx.strokeStyle=selection===id?'#aa6228':'#618070';ctx.stroke();
      ctx.font='600 '+(label.length>2?13:15)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=label==='H'?'#254334':'#fff9e7';ctx.fillText(label,x,y+1);
    }});
    objects.sort((a,b)=>a.depth-b.depth).forEach(item=>item.draw());
  }
  function select(i){selection=i;draw();pick(i)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last={x:e.clientX,y:e.clientY,total:0,id:e.pointerId}};
  canvas.onpointermove=e=>{if(!last||last.id!==e.pointerId)return;const dx=e.clientX-last.x,dy=e.clientY-last.y;last.total+=Math.hypot(dx,dy);last.x=e.clientX;last.y=e.clientY;yaw+=dx*.015;pitch+=dy*.015;draw()};
  canvas.onpointercancel=()=>{last=null};
  canvas.onpointerup=e=>{if(!last)return;
    if(last.total<5){const rect=canvas.getBoundingClientRect();const hit=projected.slice().sort((a,b)=>b.depth-a.depth).find(p=>Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)<p.r+3);if(hit)select(hit.id)}
    last=null;
  };
  canvas.onkeydown=e=>{const step=.18;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')yaw-=step;if(e.key==='ArrowRight')yaw+=step;if(e.key==='ArrowUp')pitch-=step;if(e.key==='ArrowDown')pitch+=step;draw()};
  draw();
  const observer=new ResizeObserver(draw);observer.observe(canvas);
  return {select,setView(view){
    yaw=view==='reset'?.22:0;
    pitch=view==='edge'?Math.PI/2:view==='reset'?.16:0;
    draw();
  },dispose:()=>observer.disconnect()};
}

