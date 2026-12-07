/* Sync reviewed maps and explicit content bindings. Run from any directory. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const app=path.resolve(__dirname,'..'),root=path.resolve(app,'..');
const C=require('../learning-content.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const source='contents-textbook/02-math/学习图';
const order=read(source+'/阅读顺序.json');
const records=read('docs/verification/2026-12-06-math-reading-order/render-records.json');
// Each row is a concept, its existing method IDs, and an optional coverage note.
const rows=[
 ['sets-conditions','集合与条件','range logic'],['function','函数','domain monotonic symmetry'],
 ['graph-properties','图象与性质','quadratic monotonic symmetry'],['equations-zeros','方程与零点','zeros'],
 ['exponential-model','指数模型','exponential geometric'],['derivative','导数','derivative tangent'],
 ['monotonic-extrema','单调性与极值','monotonic derivative extrema'],['extrema-parameters','最值与参数','extrema parameter quadratic amgm'],
 ['sequence','数列','arithmetic geometric fibonacci','等差、等比与递推是不同的数列模型。'],
 ['arithmetic-sequence','等差数列','arithmetic'],['geometric-sequence','等比数列','geometric'],['sequence-sum','通项与求和','sum arithmetic geometric'],
 ['unit-circle','角与单位圆','trig-transform','先学单位圆定义与弧度，再用三角化简方法训练。'],
 ['trig-graph','三角函数图象','wave symmetry'],['trig-identities','三角恒等关系','trig-transform'],['sine-wave','正弦型函数','wave'],
 ['vector-operations','向量与线性运算','coordinate'],['vector-coordinates','向量坐标','coordinate'],['dot-product','数量积','dot'],
 ['vector-geometry','向量解几何','coordinate dot'],['cosine-rule','余弦定理','triangle','相关方法包含选用定理；现有完整例题专讲正弦定理的两解。'],
 ['sine-rule','正弦定理','triangle'],['triangle-solving','解三角形','triangle'],
 ['spatial-relations','点线面关系','spatial-relation'],['spatial-vectors','空间向量','normal angle'],['normals','方向与法向量','normal angle'],
 ['parallel','空间平行','spatial-relation'],['perpendicular','空间垂直','spatial-relation normal'],
 ['spatial-angle-distance','空间角与距离','angle normal','现有完整例题讲线面角；角度与距离需分别选公式。'],
 ['solid-metric','立体图形与度量','solid-metric'],['sections','截面','solid-metric','知识讲解含平行截面的面积比例；复杂截面作图需逐面找交线。'],
 ['sphere-contact','球的切接','sphere-contact'],['spatial-dynamic','动态与探索','','先用参数表示动点，再把几何条件列成方程并检验位置。'],
 ['plane-coordinates','平面坐标与向量','coordinate dot'],['complex-plane','复数与复平面','complex'],
 ['locus','坐标与轨迹方程','coordinate conic','先复习坐标表示和曲线定义，轨迹综合题需另检验条件。'],
 ['line','直线方程','line-circle vieta','相关训练着重直线与圆的关系和联立方程。'],['circle','圆','line-circle vieta'],
 ['two-lines','两直线关系','dot line-circle','先学习方向与交点条件，再结合数量积判断垂直。'],['line-circle','直线与圆','line-circle vieta'],
 ['ellipse','椭圆','conic'],['hyperbola','双曲线','conic'],['parabola','抛物线','conic'],
 ['quadratic-roots','二次方程的根','vieta quadratic-sign'],['line-conic','直线与圆锥曲线交点','conic vieta','韦达方法可迁移；现有完整弦长例题的对象是圆。'],
 ['fixed-geometry','定值、定点与定线','','先用直线族学习消参；圆锥曲线综合题还需交点条件。'],
 ['function-derivative','函数与导数','derivative extrema parameter'],['geometric-extrema','几何最值与范围','extrema parameter','相关方法提供最值工具，不能替代具体几何约束。'],
 ['sample-space','事件与样本空间','conditional counting'],['counting','计数与排列组合','counting'],
 ['classical-probability','概率与古典概型','conditional counting'],['conditional-total','条件概率与全概率','conditional total-probability','条件概率改变已知范围；全概率按互斥且穷尽的来源分情况。'],
 ['independence','事件独立性','conditional distributions'],['random-distribution','随机变量与分布列','distributions'],
 ['expectation-variance','期望与方差','distributions variance','分布模型与数据波动分别训练，不把样本方差与随机变量方差混为一谈。'],
 ['binomial-theorem','二项式定理','binomial'],['hypergeometric','超几何分布','distributions','先辨认不放回抽样机制，再由组合数计算各取值概率。'],
 ['independent-trials','独立重复试验','distributions'],['binomial-distribution','二项分布','distributions'],
 ['sampling','抽样与统计图表','sample'],['sample-statistics','样本数字特征','variance'],['population-estimation','样本估计总体','sample variance'],
 ['paired-data','成对数据分析','regression'],['function-model','函数模型','regression exponential','相关方法分别讲拟合趋势与指数模型，模型条件需逐题检查。'],
 ['normal-distribution','正态分布','normal-distribution'],['sets-intervals','集合与区间','range'],['logic','命题与逻辑','logic'],
 ['domain','函数与定义域','domain'],['inequality-solutions','不等式解集','range quadratic-sign'],['universal-existence','恒成立与存在性','parameter logic'],
 ['quadratic','二次函数','quadratic'],['equality-inequality','等式与不等式性质','','先核对等价变形与正负条件，再处理不等式和参数。'],
 ['quadratic-sign','一元二次不等式','quadratic-sign'],['intersection','解析几何交点','vieta line-circle'],['amgm','基本不等式','amgm']
];
const concepts=Object.fromEntries(rows.map(([id,title,methods,note])=>[title,{id,methodIds:methods?methods.split(' '):[],note:note||''}]));
const overview=[
 ['foundation','06 07'],['functions','01'],['derivatives','01 07'],['sequences','01'],['vectors-complex','02 04a'],
 ['trigonometry','02'],['spatial','03a 03b'],['analytic','04a 04b'],['probability','05a 05b'],['statistics','05c']
];
const outDir=path.join(app,'assets/learning-maps');fs.mkdirSync(outDir,{recursive:true});
const maps=order.map(entry=>{
 const rec=records.find(r=>r.id===entry.id),bytes=fs.readFileSync(path.join(root,source,entry.filename));
 const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
 if(sha256!==rec.sha256)throw Error('Review geometry against changed image: '+entry.id);
 const [dx,dy]=rec.content_offset,[width,height]=rec.size;
 const nodes=entry.readingSteps.map((step,i)=>{
  const n=rec.nodes.find(x=>x.letter===step.letter);if(n.title!==step.title)throw Error('Node title drift');
  const c=entry.id==='00'?{id:overview[i][0],methodIds:[],note:''}:concepts[step.title];
  if(!c)throw Error('Missing concept '+step.title);
  const [x1,y1,x2,y2]=n.box,[a,b,z,d]=n.badge_bounds;
  const bounds=[Math.min(x1,a)+dx,Math.min(y1,b)+dy,Math.max(x2,z)+dx,Math.max(y2,d)+dy];
  return {id:`map-${entry.id}-${c.id}`,conceptId:c.id,letter:step.letter,title:step.title,methodIds:c.methodIds,note:c.note,targetMaps:entry.id==='00'?overview[i][1].split(' '):[],bounds};
 });
 const file=entry.id+'-'+sha256.slice(0,12)+'.png';fs.writeFileSync(path.join(outDir,file),bytes);
 return {id:entry.id,title:entry.title,file:'assets/learning-maps/'+file,sourceFilename:entry.filename,sha256,bytes:bytes.length,width,height,nodes};
});
const node=(mapId,letter)=>{const n=maps.find(m=>m.id===mapId)?.nodes.find(n=>n.letter===letter);if(!n)throw Error('Missing map node '+mapId+letter);return n.id;};
const refs=s=>s.split(' ').map(s=>{const [m,l]=s.split(':');return node(m,l);});
// Each worked example references its sole existing source; steps only add navigation and exposure metadata.
const specs=[
 ['parameter','求参数 a 的取值范围。','01:B 07:F',[
  ['07:C 07:F','parameter'],['01:F 01:G 01:H','parameter derivative monotonic extrema'],['01:H 07:F 07:H','parameter']]],
 ['amgm','求函数在给定范围内的最小值。','07:G',[
  ['07:G','amgm'],['07:G 07:H','amgm'],['01:F 01:G 07:H','amgm derivative monotonic extrema']]],
 ['quadratic','求最小值，并讨论参数 a 的不同取值。','07:A',[
  ['07:A 01:C','quadratic'],['07:A 01:C','quadratic'],['07:H 01:H','quadratic extrema']]],
 ['conditional','两枚均匀硬币独立投掷。已知至少一次正面，求两次都是正面的概率；H 表示正面，T 表示反面。','05a:A',[
  ['05a:A 05a:C','conditional'],['05a:A 05a:D','conditional'],['05a:C 05a:D','conditional']]],
 ['triangle','在三角形 ABC 中，a、b 分别为角 A、B 的对边。求可能的角 B、C。','02:K',[
  ['02:J 02:K','triangle'],['02:J','triangle'],['02:K','triangle']]],
 ['sum','求前 n 项和 Sₙ。这里的乘积数列本身不是等比数列。','01:L',[
  ['01:K 01:L','sum'],['01:J 01:L','sum'],['01:K 01:L','sum']]],
 ['vieta','求弦 AB 的长度。此题的曲线为圆。','04a:H',[
  ['04a:E 04a:F 04a:H 07:B 07:E','vieta'],['07:B 07:E','vieta'],['04a:H 07:E','vieta']]],
 ['angle','v 是直线方向向量，n 是平面法向量。求这条直线与平面所成的角。','03a:F',[
  ['03a:C 03a:F','angle dot'],['03a:C 03a:F','angle'],['03a:F 03b:F','angle']]],
 ['sphere-contact','求正四面体外接球半径 R 和内切球半径 r。','03b:D',[
  ['03b:D 03b:F','sphere-contact'],['03b:D','sphere-contact'],['03b:D 03b:F','sphere-contact']]],
 ['cauchy','求 3x+4y 的最大值，并给出取到最大值的点。本题使用柯西不等式，是最值工具的拓展。','07:H',[
  ['04a:C 07:H','cauchy dot'],['07:H','cauchy'],['04a:C 07:H','cauchy']]],
 ['fibonacci','每次只能走 1 级或 2 级，求走到第 5 级的不同方法数。本题是递推数列拓展。','01:I',[
  ['01:I 05a:B','fibonacci counting'],['01:I','fibonacci'],['01:I','fibonacci']]]
];
const practice={amgm:'amgm-fixed-sum',quadratic:'quadratic-downward',parameter:'parameter-exists-upper',triangle:'triangle-after-worked',sum:'sum-transfer',vieta:'vieta-transfer',angle:'angle-plane-angle',conditional:'conditional-without-replacement','sphere-contact':'sphere-contact-cube',cauchy:'cauchy-transfer',fibonacci:'fibonacci-after-worked'};
const examples=specs.map(([ownerId,intro,context,steps])=>{
 const w=C.byId[ownerId]?.worked;if(!w||w.steps.length!==steps.length)throw Error('Missing worked '+ownerId);
 const practiceCheckId=practice[ownerId];if(C.byCheck[practiceCheckId]?.nodeId!==ownerId)throw Error('Missing follow-up practice '+ownerId);
 return {id:'worked-'+ownerId+'-01',ownerId,practiceCheckId,title:w.title,intro,contextNodes:refs(context),steps:steps.map(([targets,exposure],i)=>({id:ownerId+'-step-'+(i+1),sourceTitle:w.steps[i][0],nodeIds:refs(targets),exposureMethodIds:exposure.split(' ')}))};
});
for(const m of maps)for(const n of m.nodes)for(const id of n.methodIds)if(!C.byId[id])throw Error('Unknown method '+id);
const data={version:'2026-12-06.2',maps,examples};
fs.writeFileSync(path.join(app,'learning-map-data.js'),'/* Generated by scripts/build-learning-maps.cjs; edit the source mappings there. */\n(function(root,data){if(typeof module===\'object\'&&module.exports)module.exports=data;else root.MathLearningMapData=data;})(typeof globalThis!==\'undefined\'?globalThis:this,'+JSON.stringify(data,null,2)+');\n');
console.log(`Synced ${maps.length} maps, ${maps.reduce((s,m)=>s+m.nodes.length,0)} node positions and ${examples.length} worked examples.`);
