const BiologyWriting=(()=>{
const tasks={
 'meiosis':{prompt:'解释为什么2n=4的细胞在减II后期有4条染色体，却不能说恢复成与体细胞相同的同源染色体组合。',points:['限定一个尚未完成胞质分裂的次级精母细胞。','着丝粒分裂使姐妹染色单体成为染色体，计数暂时加倍。','减I已分开同源染色体，数量相等不意味着组成相同。']},
 'photosynthesis':{prompt:'光照下叶片净产氧8、暗处耗氧5（同单位同时间）。能否直接得总产氧13？写出关系及假设。',points:['净产氧=总产氧−呼吸耗氧。','须假设光下呼吸与所测暗处值相同，材料、温度、单位等可比。','该假设下总量8+5=13，没有假设不能直接等同。']},
 'gene-engineering':{prompt:'PCR检出目的基因后，同学宣布目标蛋白功能验证成功。指出缺口并提出进一步验证。',points:['DNA检出不直接证明表达。','补充转录或蛋白产物层面的检测。','根据研究目的检验蛋白功能并设置对照。']},
 'energy-flow':{prompt:'消费者摄入100、粪便30、呼吸40 kJ。写出能量账本，说明为什么不能把100全算作同化量。',points:['粪便为未被该消费者同化的能量。','同化量=100−30=70 kJ。','扣除呼吸后30 kJ用于生长发育繁殖等；营养级间比较要用同化量。']},
 'experiment-variables':{prompt:'设计温度影响某酶初速的方案，说明自变量、因变量及至少三项控制条件。',points:['设置多个合理温度并保持相同测量时段。','用单位时间产物生成或底物减少等定义初速。','控制pH、酶量与浓度、底物条件等。','适当对照与独立重复，不随意挑选结果。']},
 'experiment-control':{prompt:'甲20℃/pH7，乙40℃/pH5。如何修改才能研究温度？为什么增加同一试管读数次数不能修正混杂？',points:['两个因素同时改变，无法分离效应。','固定pH、酶量等，改变温度。','多读几次不改变处理条件，不能消除混杂。','独立重复评价波动，不把读数重复当新样本。']},
 'experiment-sampling':{prompt:'一片叶测10次，同学写“n=10个独立生物样本，适用于全部植物”。请订正。',points:['独立单位为一片叶，多次读数属于测量重复。','需合理抽样的独立材料并说明层级。','外推限于取样对象与条件，不能涵盖全部植物。']},
 'experiment-expression':{prompt:'处理后净光合下降，能否据此断定叶绿体受损？按“观察—可能机制—补充证据”写出判断。',points:['净交换下降不直接定位损伤部位。','总光合下降或呼吸增加等均可能影响净值。','补测可比较条件下的呼吸、光合及相关结构功能。','保留假设，不把可能机制写为已证实结论。']}
};
const esc=s=>BiologyFormula.escape(s);
function entry(s,id){s.writing??={};return s.writing[id]??={original:'',revision:'',revealed:false,reviewed:false};}
function view(s,id){const t=tasks[id],d=entry(s,id);if(!t)return '';return '<button class="back-button" data-action="node" data-id="'+id+'" data-mode="'+s.view.mode+'">‹ 返回节点</button><header class="page-intro"><p class="eyebrow">实验表达 · 独立保存</p><h1>把依据写完整</h1><p>'+esc(BiologyContent.byId[id].title)+'</p></header><section class="card"><h2>'+esc(t.prompt)+'</h2><label class="work-label" for="writing-original">先写原稿（自动保存）</label><textarea id="writing-original" rows="6" maxlength="3000" '+(d.revealed?'readonly':'')+'>'+esc(d.original)+'</textarea>'+(d.revealed?'<div class="result"><h3>参考要点</h3><ol>'+t.points.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol><p>用于核对与订正，不是官方评分，也不会自动增加掌握次数。</p></div><label class="work-label" for="writing-revision">我的订正稿</label><textarea id="writing-revision" rows="6" maxlength="3000">'+esc(d.revision)+'</textarea><button class="primary full" data-action="writing-reviewed">'+(d.reviewed?'已记录本次自评':'标记已逐项核对')+'</button>':'<button class="primary full" data-action="writing-reveal">保留原稿，查看参考要点</button>')+'</section><p class="fine-print">原稿和订正稿独立保存，基础与迁移选择题不受影响。查看要点会记录提示曝光，隔天再独立检验。</p>';}
return {tasks,entry,view};
})();
