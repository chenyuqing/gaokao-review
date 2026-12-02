const teacherRoot='http://chemteacher.top/games/';
const topicNames={
  '01':'化学基本概念','02':'元素化合物','03':'有机化合物','04':'化学实验基础','05':'物质结构与性质',
  '06':'电化学','07':'化学平衡思想的应用','08':'化学实验综合题','09':'工艺流程综合题','10':'化学反应原理综合题','11':'有机合成与推断'
};
function teacherLink(path,name,detail){
  const url=teacherRoot+path;
  return '<div class="teacher-link"><a class="source-row" data-teacher href="'+url+'" target="_blank" rel="noopener noreferrer"><span><strong>'+esc(name)+'</strong><small>'+esc(detail)+'</small></span><b aria-hidden="true">↗</b></a></div>';
}
function pastPapers(topic){
  return teacherLink('gaokao-guangdong-training.html#topic-'+topic,'广东高考化学真题分类训练','专题 '+topic+' · '+topicNames[topic]);
}
function galleryLink(){return teacherLink('chemistry-apparatus-gallery.html','化学装置图','按名称或类别查仪器')}
function equationLink(){return teacherLink('high-school-equations.html','高中化学方程式大全','按物质、现象或反应条件查询')}
function resources(html){return '<section class="source-list"><h3>拓展练习 · 化学学习工具站</h3>'+html+'</section>'}
const reactionNotes={
  titration:['H⁺ + OH⁻ → H₂O'],
  ironTest:['Fe²⁺ + 2OH⁻ → Fe(OH)₂↓','4Fe(OH)₂ + O₂ + 2H₂O → 4Fe(OH)₃','Fe³⁺ + 3OH⁻ → Fe(OH)₃↓','Cu²⁺ + 2OH⁻ → Cu(OH)₂↓'],
  cell:['负极　Zn → Zn²⁺ + 2e⁻','正极　Cu²⁺ + 2e⁻ → Cu'],
  plating:['铜阳极　Cu → Cu²⁺ + 2e⁻','镀件阴极　Cu²⁺ + 2e⁻ → Cu']
};
function activityCatalog(kind){
  const mol=kind==='mol',items=Object.entries(mol?molecules:experiments);
  let html='<header class="catalog-cover"><div><p>'+items.length+(mol?' 个可旋转模型':' 项交互实验')+'</p><h1>'+(mol?'分子结构':'化学实验')+'</h1></div></header>';
  for(const group of new Set(items.map(([,item])=>item.group))){
    const part=items.filter(([,item])=>item.group===group);
    html+='<div class="sectionhead"><h2>'+esc(group)+'</h2><span>'+part.length+(mol?' 个模型':' 项实验')+'</span></div>';
    for(const [key,item] of part){
      const thumbnail=mol?'<span class="formula-tile">'+esc(item.formula)+'</span>':
        '<canvas class="lab-thumb" data-lab-thumb="'+key+'" aria-hidden="true"></canvas>';
      html+='<button class="row activity-row" data-activity="'+key+'">'+thumbnail+'<span class="label"><strong>'+esc(item.name)+'</strong>'+
        (mol?'':'<small>'+esc(item.task)+'</small>')+'</span><span class="chev">›</span></button>';
    }
  }
  show(kind,html+resources(mol?pastPapers('05'):galleryLink()+pastPapers('08')));
  if(!mol)showLabThumbnails();
}
function catalogBack(kind){
  return '<button class="back activity-back" data-go="'+kind+'">‹　'+(kind==='mol'?'分子目录':'实验目录')+'</button>';
}
function activityFooter(key){
  const item=interactiveSources[key];
  const model=Object.hasOwn(molecules,key);
  const topic=model?(item.group==='立体异构'?'03':'05'):(item.group==='电化学'?'06':key==='titration'?'08':'04');
  const equations=reactionNotes[key];
  const notes=equations?'<details><summary>本实验的反应式</summary>'+equations.map(line=>'<p>'+esc(line)+'</p>').join('')+'</details>':'';
  const practice = '<button class="secondary" data-practice-activity="'+key+'">练习关联知识点（'+item.cardIds.length+' 题）</button>';
  return practice+notes+sourceLinks(key)+'<div class="source-list"><h3>关联知识点</h3>'+item.cardIds.map(id=>
    '<button class="row activity-card" data-card="'+id+'">'+esc(byId.get(id).name)+'　›</button>').join('')+'</div>'+resources((!model?galleryLink():'')+(equations?equationLink():'')+pastPapers(topic));
}
function activityLinks(cardId){
  const items=Object.entries(interactiveSources).filter(([,v])=>v.cardIds.includes(cardId));
  return items.length?'<div class="source-list"><h3>动手验证</h3>'+items.map(([key,item])=>'<button class="row activity-card" data-related data-activity="'+key+'">'+esc(item.name)+'　›</button>').join('')+'</div>':'';
}
const apparatusPages={
  filtering:['63',3],dialysis:['01',19],extraction:['63',9],distill:['64',4],
  cell:['36',5],titration:['46',44],evaporation:['63',6]
};
function apparatusFigure(key){
  if(!apparatusPages[key])return '';
  const [deck,num]=apparatusPages[key];
  return '<a class="apparatus" data-slide-link href="'+slideRoute(key,deck,num)+'"><img src="apparatus/'+key+'.webp" alt="'+esc(experiments[key].name)+'课件装置图"><span>装置原图 · 课件 '+deck+' 第 '+num+' 页　↗</span></a>';
}
let benchKey='lab',benchScene=null;
function benchSettings(){return Array.from(page.querySelectorAll('[data-setting]'),s=>Number(s.value))}
function labNotes(key,setup){
  return '<details class="bench-notes"><summary>题设与装置资料</summary><p>'+esc(setup)+'</p>'+apparatusFigure(key)+'</details>';
}
function openActivity(key){
  if(Object.hasOwn(molecules,key)){modelKey=key;return molPage()}
  if(!Object.hasOwn(experiments,key))return;
  benchKey=key;
  if(key==='lab'){lab=lab||newLab();return labPage()}
  if(key==='titration'){resetTitration();return titrationPage()}
  const item=experiments[key];
  show('lab',catalogBack('lab')+mast(item.group,item.name,['Lab','⚗'])+sceneFigure(key)+
    '<div class="bench-controls">'+item.controls.map(([label,...options],i)=>'<label>'+esc(label)+'<select data-setting="'+i+'">'+options.map((value,n)=>'<option value="'+n+'">'+esc(value)+'</option>').join('')+'</select></label>').join('')+'</div>'+
    '<button class="primary" data-observe>'+esc(item.run)+'</button><div id="bench-result" role="status"></div>'+labNotes(key,item.setup)+activityFooter(key));
  benchScene=mountLabScene(key,benchSettings());
  benchScene.preview(benchSettings(),item.task);
}
function observeBench(){
  const item=experiments[benchKey],settings=benchSettings();
  const [title,reason,reading]=item.observe(settings);
  benchScene.update(settings,reading,true);
  page.querySelector('#bench-result').innerHTML='<div class="feedback"><h3>'+esc(title)+'</h3><details><summary>为什么？</summary><p>'+esc(reason)+'</p></details></div>';
}
document.addEventListener('change',event=>{
  if(event.target.matches('select[data-setting]')){
    page.querySelector('#bench-result').replaceChildren();
    benchScene.preview(benchSettings(),experiments[benchKey].task);
  }
});
let titration;
function resetTitration(){titration={units:1996,settled:false,stopped:false}}
function titrationPage(action=''){
  const t=titration,item=experiments.titration,v=t.units/100;
  const appearance=t.units<=2000?'无色':t.units===2002?'浅粉红色':'粉红色加深';
  let result='';
  if(t.stopped){
    const heading=t.units<=2000?'提前停滴':!t.settled?'缺少终点观察':t.units===2002?'达到本题终点':'已滴过终点';
    result='<div class="feedback" role="status"><h3>'+heading+'</h3><p>'+(
      t.units<=2000?'酚酞尚未呈现稳定的浅粉红色。':!t.settled?'应摇匀并观察浅粉红色是否保持约半分钟。':t.units===2002?'末次半滴使溶液呈浅粉红色，摇匀后保持约半分钟。':'终点附近继续加碱，颜色变深，标准液消耗量偏大。')+'</p><p>按本次耗量计算，c(HCl) = 0.1000 × '+v.toFixed(2)+' / 20.00 = '+(.1*v/20).toFixed(4)+' mol/L。</p></div>';
  }
  show('lab',catalogBack('lab')+mast(item.group,item.name,['NaOH','mL'])+
    sceneFigure('titration')+
    (t.stopped?result+'<button class="secondary" data-titrate="reset">重新滴定</button>':'<div class="bench-actions"><button data-titrate="2" '+(t.units>=2012?'disabled':'')+'>加半滴 · 0.02 mL</button><button data-titrate="4" '+(t.units>2008?'disabled':'')+'>加一滴 · 0.04 mL</button><button data-titrate="wait">摇匀，观察 30 秒</button><button data-titrate="stop">停滴并记录</button></div>')+
    labNotes('titration','用 0.1000 mol/L NaOH 滴定 20.00 mL 盐酸，指示剂为酚酞。从 19.96 mL 开始。')+'<details><summary>模拟条件</summary><p>本题设盐酸真实浓度为 0.1000 mol/L，每滴 0.04 mL。颜色按终点附近的几个阶段示意。观察按钮推进实验时间 30 秒。</p></details>'+activityFooter('titration'));
  benchScene=mountLabScene('titration',t);
  benchScene.update({...t,action},'已滴入 '+v.toFixed(2)+' mL · '+appearance+(t.settled?' · 已观察 30 秒':''),['2','4','wait'].includes(action));
}
function adjustTitration(action){
  if(action==='reset')resetTitration();
  else if(action==='wait')titration.settled=true;
  else if(action==='stop')titration.stopped=true;
  else {titration.units+=Number(action);titration.settled=false}
  const top=window.scrollY,innerTop=page.scrollTop;
  titrationPage(action);
  page.scrollTop=innerTop;
  window.scrollTo(0,top);
}
