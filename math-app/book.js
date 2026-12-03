/* Manually checked against the supplied PDF table of contents, PDF pages 4-6.
   Print page 1 = PDF page 7. Adjacent units may share a boundary page. */
const MathBook = (() => {
  const groups = [
    ['sets','集合、常用逻辑用语与不等式',[
      [1,'集合',1,'sets-operations'],[2,'常用逻辑用语',4],[3,'等式性质与不等式性质',7],[4,'基本不等式',9],[5,'基本不等式的应用',11],['微拓展','柯西不等式',13],[6,'二次函数',13,'functions-quadratic'],[7,'一元二次不等式',16],['一题一课','一元二次不等式恒成立问题',19]
    ]],
    ['functions','函数',[
      [1,'函数的概念及其表示',21],[2,'函数的单调性与最值',24,'functions-quadratic'],[3,'函数的奇偶性与周期性',27],[4,'函数的对称性',30],[5,'培优课：函数性质的综合应用',32],['微拓展','破解抽象函数问题的方法',33],[6,'幂函数与指、对数式的运算',34],['一题一课','三类特殊函数',38],[7,'指数函数',40],[8,'对数函数',42],['微拓展','指、对、幂的大小比较',45],[9,'函数的图象',46],[10,'函数与方程',49],['微拓展','嵌套函数的零点问题',51],[11,'函数模型及应用',52]
    ]],
    ['derivatives','一元函数的导数及其应用',[
      [1,'导数的概念及运算',56],['一题一课','公切线问题',59],[2,'导数与函数的单调性',60,'derivatives-monotonic'],[3,'导数与函数单调性的应用',62],[4,'培优课：导数中的函数构造',63],['微拓展','指、对同构',65],[5,'导数与函数的极值',66],[6,'导数与函数的最值',68],['微拓展','三次函数的图象与性质',70],[7,'培优课：不等式的恒（能）成立',71],[8,'培优课：利用导数证明不等式',73],['微拓展','与 eˣ、ln x 有关的不等式',74],[9,'培优课：函数的零点',76],['微拓展','隐零点',78]
    ]],
    ['trigonometry','三角函数与解三角形',[
      [1,'任意角和弧度制、三角函数的概念',79],['微拓展','三角函数线',82],[2,'同角三角函数的基本关系与诱导公式',82],[3,'两角和、差及倍角公式',85],[4,'简单的三角恒等变换',88],[5,'三角函数的图象与性质',91,'trigonometry-sine'],['第1课时','三角函数的图象与性质（一）',92],['第2课时','三角函数的图象与性质（二）',94],[6,'函数 y=A sin(ωx+φ) 的图象及应用',96,'trigonometry-sine'],['一题一课','三角函数解析式中 ω 的求解',99],[7,'正弦定理和余弦定理',101],['微拓展','射影定理的应用',104],[8,'正弦、余弦定理的应用（一）',105],[9,'正弦、余弦定理的应用（二）',108],[10,'培优课：三角函数与解三角形中的最值问题',110]
    ]],
    ['vectors','平面向量、复数',[
      [1,'平面向量的概念及线性运算',112],[2,'平面向量基本定理及坐标表示',115],[3,'平面向量的数量积及应用',117,'vectors-dot'],[4,'平面向量中的综合问题',120],['微拓展','极化恒等式',121],['一题一课','平面向量与三角形的四心',122],[5,'复数',124]
    ]],
    ['sequences','数列',[
      [1,'数列的概念及简单表示法',127],['微拓展','斐波那契数列',129],[2,'等差数列',130,'sequences-arithmetic'],[3,'等比数列',133],['一题一课','构造法求数列的通项公式',136],[4,'数列求和',138],[5,'子数列问题',141],[6,'培优课：数列中的综合问题',143]
    ]],
    ['solid','立体几何与空间向量',[
      [1,'基本立体图形及其表面积与体积',145],[2,'培优课：球的切、接',148],['一题一课','深析球的切、接',150],[3,'空间点、直线、平面之间的位置关系',151],[4,'空间直线、平面的平行',154],['一题一课','空间几何体的截面问题',158],[5,'空间直线、平面的垂直',159],['微拓展','三垂线定理',163],[6,'几何法求空间角与距离',164,'solid-distance'],['微拓展','三余弦定理',166],[7,'空间向量的概念与运算',167,'solid-distance'],[8,'空间向量的应用（一）',170],[9,'空间向量的应用（二）',173],[10,'培优课：翻折、探索、最值（范围）',176],['微拓展','立体几何中的动态问题',179]
    ]],
    ['analytic','平面解析几何',[
      [1,'直线的方程',180],[2,'两直线的位置关系',183],['一题一课','对称问题',185],[3,'圆的方程及位置关系',186,'analytic-circle'],['微拓展','阿氏圆',189],[4,'直线、圆的几何性质',190],[5,'椭圆',192],[6,'双曲线',195],['微拓展','圆锥曲线的第二定义',198],[7,'直线与椭圆、双曲线的位置关系',198],['微拓展','微元重构：特殊曲线',201],[8,'抛物线',202],['一题一课','抛物线中的焦点弦问题',205],[9,'培优课：求值、证明问题',206],[10,'培优课：定值、定点、定线问题',209],[11,'培优课：最值（范围）问题',212]
    ]],
    ['statistics','统计与成对数据的统计分析',[
      [1,'随机抽样、统计图表',215],[2,'用样本估计总体',219,'statistics-mean'],['微拓展','分层随机抽样的方差',221],[3,'成对数据的统计分析',222]
    ]],
    ['probability','计数原理、概率、随机变量及其分布',[
      [1,'两个计数原理、排列与组合',228],[2,'排列与组合的应用',230],[3,'二项式定理',232],['微拓展','杨辉三角',234],[4,'随机事件与概率',235,'probability-basic'],[5,'事件的相互独立性与条件概率、全概率公式',238],['微拓展','条件概率的性质',241],[6,'离散型随机变量的分布列及数字特征',242],[7,'超几何分布、二项分布与正态分布',245],['一题一课','概率中的摸球问题',248],[8,'培优课：统计与概率中的综合问题',250]
    ]],
    ['integrated','融合创新问题',[
      ['融合专题','融合问题（一）',253],['融合专题','融合问题（二）',255],['新定义','新定义问题',257]
    ]]
  ];
  const pageCount=264, offset=6, units=[], chapters=[];
  for(let g=0;g<groups.length;g++) {
    const [id,title,rows]=groups[g],nextStart=groups[g+1]?.[2][0][2]||259;
    const chapter={id,title,no:g<10?String(g+1).padStart(2,'0'):'专题',start:rows[0][2]+offset,end:nextStart+offset-1,unitIds:[]};
    rows.forEach(([number,title,printedStart,practiceId],i)=>{
      const kind=typeof number==='number'?'lecture':'extension',next=rows[i+1]?.[2];
      // Keep shared boundary pages; micro topics sometimes begin on the next lecture's page.
      const end=Math.min(pageCount,(next??nextStart-1)+offset);
      const unit={id:`book-${id}-${String(i+1).padStart(2,'0')}`,chapterId:id,title,kind,label:kind==='lecture'?`第 ${number} 讲`:number,number:kind==='lecture'?number:null,start:printedStart+offset,end:Math.max(end,printedStart+offset),printedStart,practiceId:practiceId||null};
      if(kind==='lecture') {
        const nextLecture=rows.slice(i+1).find(r=>typeof r[0]==='number');
        unit.end=Math.min(pageCount,(nextLecture?.[2]??nextStart-1)+offset);
      }
      units.push(unit);chapter.unitIds.push(unit.id);
    });
    chapter.lectureCount=rows.filter(r=>typeof r[0]==='number').length;
    chapter.extraCount=rows.length-chapter.lectureCount;
    chapters.push(chapter);
  }
  units.forEach(u=>u.volumeId='main');
  const volumes=[
    {id:'main',title:'复习讲义',subtitle:'10 章 · 80 讲 · 37 项拓展',pageCount:264,offset:6,columns:2,path:'book/pages',bytes:0},
    {id:'practice-a',title:'课后达标检测 A',subtitle:'分讲训练与周测',pageCount:112,offset:-258,columns:2,path:'book/practice-a/pages'},
    {id:'practice-b',title:'课后达标检测 B',subtitle:'与 A 册互补的分讲训练',pageCount:112,offset:-370,columns:2,path:'book/practice-b/pages'},
    {id:'answers',title:'参考答案与解析',subtitle:'含讲义答案 · 末尾缺 56 页',pageCount:160,offset:-482,columns:3,path:'book/answers/pages',notice:'当前文件含书页 485—642。目录所列 643—698 未包含：缺少解析几何、统计、概率及融合专题的课后答案，和教材拓展、真题再练答案。'},
    {id:'extension',title:'教材拓展 · 真题再练',subtitle:'20 项拓展 · 10 章真题再练',pageCount:48,offset:2,columns:2,path:'book/extension/pages'}
  ];
  volumes.find(v=>v.id==='main').bytes=50103136;
  volumes.find(v=>v.id==='practice-a').bytes=17656688;
  volumes.find(v=>v.id==='practice-b').bytes=15685614;
  volumes.find(v=>v.id==='answers').bytes=48483590;
  volumes.find(v=>v.id==='extension').bytes=9054194;
  const volume=id=>volumes.find(v=>v.id===id)||volumes[0];
  const findLecture=(c,n)=>units.find(u=>u.volumeId==='main'&&u.chapterId===c&&u.number===n);
  const practices={
    'practice-a':{
      sets:[[1,261],[3,263],[5,265],[6,267],['周测二',269]],
      functions:[[2,271],[4,273],['周测三',275],[7,277],[9,279],[11,281]],
      derivatives:[[1,283],[3,285],[5,287],['周测五',289],[8,291],['周测六',293]],
      trigonometry:[[2,295],[4,297],[5,299,'第1课时'],[6,301],[7,303],[9,305],['周测九',307]],
      vectors:[[2,309],[4,311],['周测十',313]],
      sequences:[[2,315],['周测十一',317],[5,319],['周测十二',321]],
      solid:[[2,323],[4,325],['周测十三',327],[7,329],[9,331],['周测十四',333]],
      analytic:[[2,335],[4,337],[5,339],[7,341],[8,343],[10,345],['周测十七',347]],
      statistics:[[2,349],['周测十八',351]],
      probability:[[2,355],[4,357],['周测十九',359],[7,361],['周测二十',363]],
      integrated:[['融合问题（二）',367]]
    },
    'practice-b':{
      sets:[[2,373],[4,375],['周测一',377],[7,379]],
      functions:[[1,381],[3,383],[5,385],[6,387],[8,389],[10,391],['周测四',393]],
      derivatives:[[2,395],[4,397],[6,399],[7,401],[9,403]],
      trigonometry:[[1,405],[3,407],['周测七',409],[5,411,'第2课时'],['周测八',413],[8,415],[10,417]],
      vectors:[[1,419],[3,421],[5,423]],
      sequences:[[1,425],[3,427],[4,429],[6,431]],
      solid:[[1,433],[3,435],[5,437],[6,439],[8,441],[10,443]],
      analytic:[[1,445],[3,447],['周测十五',449],[6,453],['周测十六',455],[9,457],[11,459]],
      statistics:[[1,461],[3,463]],
      probability:[[1,467],[3,469],[5,471],[6,473],[8,475]],
      integrated:[['融合问题（一）',479],['新定义问题',481]]
    }
  };
  for(const [volumeId,groups] of Object.entries(practices)) {
    const entries=[];
    for(const [chapterId,rows] of Object.entries(groups))for(const [number,printedStart,part] of rows){
      const lecture=typeof number==='number'?findLecture(chapterId,number):null;
      entries.push({id:`${volumeId}-${chapterId}-${entries.length+1}`,volumeId,chapterId,number:lecture?number:null,lectureId:lecture?.id||null,title:lecture?lecture.title+(part?' · '+part:''):number,label:lecture?`第 ${number} 讲`:'专题 / 周测',part:part||null,kind:'practice',printedStart,start:printedStart+volume(volumeId).offset});
    }
    entries.forEach((u,i)=>u.end=(entries[i+1]?.start||volume(volumeId).pageCount+1)-1);
    units.push(...entries);
  }
  const extensionRows=[
    ['sets','集合中元素的个数——容斥原理',1],['functions','互为反函数的两个函数图象间的关系',1],['functions','部分奇偶性',2],['functions','类周期函数',3],['derivatives','对数平均不等式',4],['derivatives','泰勒公式',5],['trigonometry','积化和差与和差化积',6],['trigonometry','声音的合成',7],['trigonometry','三角形中线长公式',8],['vectors','单位圆·向量·三角函数',9],['vectors','等和线定理',11],['sequences','分形几何与数列',12],['solid','可补成长方体的几种四面体模型',13],['solid','祖暅原理及其应用',14],['solid','非坐标系下的法向量问题',15],['analytic','直线的方向向量与参数方程',16],['analytic','将军饮马问题',17],['analytic','动点与两定点斜率关系的轨迹问题',18],['probability','分组分配问题',19],['probability','常见分布的辨析',20]
  ];
  extensionRows.forEach(([chapterId,title,p],i)=>units.push({id:`extension-topic-${i+1}`,volumeId:'extension',chapterId,title,label:`拓展 ${i+1}`,kind:'extension',start:p+2,end:(extensionRows[i+1]?.[2]||21)+2,printedStart:p}));
  const exams=[['sets',22],['functions',23],['derivatives',24],['trigonometry',26],['vectors',29],['sequences',30],['solid',33],['analytic',37],['probability',41],['statistics',44]];
  exams.forEach(([chapterId,p],i)=>units.push({id:`extension-exam-${chapterId}`,volumeId:'extension',chapterId,title:chapters.find(c=>c.id===chapterId).title+' · 真题再练',label:'真题再练',kind:'exam',start:p+2,end:(exams[i+1]?.[1]||47)+1,printedStart:p}));
  const mainAnswers={sets:[485,485,486,487,488,488,489],functions:[490,491,492,493,494,495,496,497,498,499,501],derivatives:[501,503,504,504,506,506,508,508,509],trigonometry:[510,511,512,513,514,516,518,519,520,521],vectors:[521,522,523,524,526],sequences:[527,528,529,530,531,532],solid:[533,533,535,536,537,538,539,540,541,542],analytic:[544,545,547,548,549,550,551,553,555,555,556],statistics:[558,559,559],probability:[560,561,561,562,563,564,565,567]};
  const practiceAnswers={sets:[571,571,572,572,573,575,575],functions:[577,578,579,580,581,583,583,584,585,586,587],derivatives:[589,590,591,591,592,593,596,597,597],trigonometry:[599,600,601,602,604,607,609,610,611,612],vectors:[614,615,616,617,618],sequences:[620,621,622,624,625,626],solid:[628,629,630,631,632,634,635,637,638,640],analytic:[643,644,645,646,649,650,651,653,654,655,656],statistics:[658,659,660],probability:[662,662,663,664,665,666,667,668]};
  const weeklyAnswers={'周测一':574,'周测二':576,'周测三':582,'周测四':588,'周测五':595,'周测六':598,'周测七':603,'周测八':608,'周测九':613,'周测十':619,'周测十一':623,'周测十二':626,'周测十三':633,'周测十四':641,'周测十五':647,'周测十六':652,'周测十七':657,'周测十八':661,'周测十九':665,'周测二十':669,'融合问题（一）':670,'融合问题（二）':672,'新定义问题':673};
  const answerEntries=[];
  function addAnswer(source,p,section) {
    source.answerPrinted=p;
    if(p>642){source.answerMissing=true;return;}
    const a={id:`answer-${source.id}`,volumeId:'answers',chapterId:source.chapterId,title:source.title,label:section+' · '+source.label,kind:'answer',sourceId:source.id,start:p-482,printedStart:p};
    source.answerId=a.id;answerEntries.push(a);
  }
  units.filter(u=>u.volumeId==='main'&&u.kind==='lecture').forEach(u=>addAnswer(u,mainAnswers[u.chapterId][u.number-1],'讲义答案'));
  units.filter(u=>u.volumeId==='main'&&u.chapterId==='integrated').forEach((u,i)=>addAnswer(u,[567,569,570][i],'讲义答案'));
  units.filter(u=>u.kind==='practice').forEach(u=>addAnswer(u,u.part==='第2课时'?605:u.number?practiceAnswers[u.chapterId][u.number-1]:weeklyAnswers[u.title],'检测答案'));
  answerEntries.sort((a,b)=>a.start-b.start);
  answerEntries.forEach((u,i)=>{const next=answerEntries.slice(i+1).find(a=>a.start>u.start);u.end=Math.min(160,next?.start||160);});
  units.push(...answerEntries);
  // Keep original IDs and progress; change only the source used by damaged lectures.
  const replacements = {"book-functions-01": [16, 19], "book-functions-02": [19, 22], "book-functions-03": [22, 25], "book-functions-04": [25, 27], "book-functions-13": [45, 48], "book-functions-14": [47, 48], "book-functions-15": [48, 50], "book-trigonometry-01": [74, 77], "book-trigonometry-02": [76, 76], "book-trigonometry-03": [77, 80], "book-trigonometry-04": [80, 82], "book-trigonometry-05": [82, 84], "book-trigonometry-13": [100, 102], "book-trigonometry-14": [100, 102], "book-trigonometry-15": [103, 106], "book-vectors-01": [107, 110], "book-vectors-02": [110, 112], "book-vectors-03": [112, 115]};
  const damagedPages = [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 56, 57, 58, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123];
  volumes.push({id:'innovation',title:'补充讲义（创新版）',subtitle:'补充损坏讲次 · 按知识点关联',pageCount:272,offset:6,columns:2,path:'book/innovation/pages',bytes:55290764});
  units.forEach(u=>{const range=replacements[u.id];if(range)u.reading={volumeId:'innovation',start:range[0]+6,end:range[1]+6};});
  function reading(u){return u?.reading||{volumeId:u?.volumeId||'main',start:u?.start||1,end:u?.end||264};}
  const unit=id=>units.find(u=>u.id===id);
  const pageAsset=(n,id='main')=>`${volume(id).path}/${String(n).padStart(3,'0')}.webp`;
  const pageLabel=(n,id='main')=>n<= (['main','innovation'].includes(id)?6:2)?`卷首 · PDF ${n}/${volume(id).pageCount}`:`书页 ${n-volume(id).offset} · PDF ${n}/${volume(id).pageCount}`;
  function related(u){
    if(!u)return [];
    const list=[];
    if(u.sourceId)list.push(unit(u.sourceId));
    if(u.lectureId)list.push(unit(u.lectureId));
    if(u.volumeId==='main'&&u.kind==='lecture')list.push(...units.filter(x=>x.lectureId===u.id));
    if(u.answerId&&!u.reading)list.push(unit(u.answerId));
    return list.filter(Boolean);
  }
  return {reading,damagedPages,replacements,title:'优化方案·高考总复习·数学（新高考）2027版',pageCount,offset,chapters,units,unit,volumes,volume,pageAsset,pageLabel,related,lectureCount:80,totalPages:968,sourceNote:'文字与公式重新排版；图形沿原图描绘。主教材损坏讲次使用创新版同知识点内容补充。补充解答单独标记，真题来源以原书标注为准。'};
})();
