(function () {
  const chapters = [
    { id: "sets", no: "01", title: "集合、逻辑与不等式", subtitle: "从条件、范围到关系", count: 7, topics: ["集合与集合运算", "充分条件与必要条件", "等式、不等式", "基本不等式", "二次函数与一元二次不等式"] },
    { id: "functions", no: "02", title: "函数", subtitle: "用性质读懂函数", count: 11, topics: ["函数概念与表示", "单调性、奇偶性与周期性", "对称性与函数图象", "指数函数、对数函数与幂函数", "函数方程、零点与实际模型"] },
    { id: "derivatives", no: "03", title: "导数及其应用", subtitle: "变化率、单调性与最值", count: 9, topics: ["导数概念与运算", "导数的几何意义", "单调性与极值", "恒成立与不等式证明", "函数零点与隐零点"] },
    { id: "trigonometry", no: "04", title: "三角函数与解三角形", subtitle: "图象、周期和边角关系", count: 10, topics: ["三角函数概念与诱导公式", "同角关系与恒等变换", "图象、性质与参数", "正弦定理与余弦定理", "最值与实际应用"] },
    { id: "vectors", no: "05", title: "平面向量与复数", subtitle: "坐标化表示与数量关系", count: 5, topics: ["向量概念与线性运算", "向量基本定理与坐标", "数量积与几何应用", "向量综合问题", "复数运算与几何意义"] },
    { id: "sequences", no: "06", title: "数列", subtitle: "通项、递推与求和", count: 6, topics: ["数列概念与表示", "等差数列", "等比数列", "数列求和", "子数列与综合问题"] },
    { id: "solid", no: "07", title: "立体几何与空间向量", subtitle: "从空间关系走向计算", count: 10, topics: ["几何体结构与体积", "点线面位置关系", "平行与垂直", "空间角与距离", "空间向量与动态问题"] },
    { id: "analytic", no: "08", title: "平面解析几何", subtitle: "几何条件转成代数关系", count: 11, topics: ["直线与圆", "椭圆、双曲线与抛物线", "直线与圆锥曲线", "定点、定值与证明", "最值与范围"] },
    { id: "statistics", no: "09", title: "统计与成对数据分析", subtitle: "从样本解释总体", count: 3, topics: ["随机抽样与统计图表", "用样本估计总体", "成对数据的统计分析"] },
    { id: "probability", no: "10", title: "计数、概率与随机变量", subtitle: "描述可能性及其分布", count: 8, topics: ["计数原理、排列与组合", "二项式定理", "随机事件与条件概率", "离散型随机变量", "常见分布与综合应用"] }
  ];

  const tex = String.raw;
  const source = '原创基础练习 · 非高考真题';
  const lessons = [], questions = [];
  const step = (title, text, formula) => ({title, text, tex: formula});
  function lesson(id, chapterId, title, standard, idea, pitfall, formulas, worked, relatedIds) {
    const value = {id, chapterId, title, standard, idea, pitfall, source: '依十章复习目录编写的基础单元；例题与习题为原创。', formulas: formulas.map(([label, formula]) => ({label, tex: formula})), worked, relatedIds, questionIds: []};
    lessons.push(value); return value;
  }
  function question(l, id, title, prompt, ask, options, answer, explanation, steps, difficulty = '基础') {
    l.questionIds.push(id);
    questions.push({id, lessonId: l.id, chapterId: l.chapterId, title, prompt, ask, type: 'single', difficulty, source,
      options: options.map((label, i) => ({label, correct: i === answer})), explanation, steps,
      errorTags: ['概念混淆', '条件漏看', '方法选择', '计算错误', '其他']});
  }
  const sets = lesson('sets-operations', 'sets', '集合的基本运算', '理解交集、并集与相对于全集的补集。',
    '交集找共有元素，并集合并且去重。求补集前，先圈定全集。', '补集不能加入全集以外的元素，空集也是集合。',
    [['交集', tex`A\cap B`], ['并集', tex`A\cup B`], ['补集', tex`C_U A=U\setminus A`]],
    {title:'从元素出发', prompt:tex`U=\{1,2,3,4,5,6\},\quad A=\{1,3,5\},\quad B=\{3,4\}`, steps:[
      step('找共同元素','3 同时在 A 和 B 中。',tex`A\cap B=\{3\}`),
      step('合并并去重','把两个集合的元素放在一起。',tex`A\cup B=\{1,3,4,5\}`),
      step('从全集删去 A','只取 U 中不属于 A 的元素。',tex`C_U A=\{2,4,6\}`)]}, ['functions-quadratic']);
  question(sets,'sets-complement-01','先看全集',tex`\begin{aligned}U&=\{x\in\mathbb Z\mid 1\le x\le8\},\\A&=\{2,4,6,8\}.\end{aligned}`,'求 A 在 U 中的补集。', [tex`\{1,3,5,7\}`,tex`\{2,4,6,8\}`,tex`\{1,2,3,4\}`,tex`\{3,5,7,9\}`],0,'全集由 1 到 8 的整数构成，去掉偶数即可。',[step('列出全集','先确定边界。',tex`U=\{1,2,3,4,5,6,7,8\}`),step('删除 A 的元素','9 不在全集里。',tex`C_U A=\{1,3,5,7\}`)]);
  question(sets,'sets-intersection-02','两个范围的交集',tex`A=[-1,3),\quad B=(1,5]`,'求 A 与 B 的交集。',[tex`[1,3]`,tex`(1,3)`,tex`[-1,5]`,tex`(1,3]`],1,'同时满足两个区间，两个端点都不能取。',[step('比较边界','下界取较大的 1，上界取较小的 3。',tex`1<x<3`),step('检查端点','1 不在 B，3 不在 A。',tex`A\cap B=(1,3)`)],'变式');
  question(sets,'sets-union-03','合并与去重',tex`A=\{1,2,4\},\quad B=\{2,3\}`,'求 A 与 B 的并集。',[tex`\{2\}`,tex`\{1,3,4\}`,tex`\{1,2,3,4\}`,tex`\{1,2,3\}`],2,'集合中每个元素只出现一次。',[step('合并','收集两个集合中的所有元素。',tex`1,2,4,2,3`),step('去重','重复的 2 只保留一次。',tex`A\cup B=\{1,2,3,4\}`)]);

  const fun = lesson('functions-quadratic','functions','二次函数的区间最值','用配方法与对称轴求闭区间上的最值。','先配方找顶点，再判断顶点是否在所给区间，最后比较端点。','区间最值不一定等于整个定义域上的最值。',
    [['顶点式',tex`f(x)=a(x-h)^2+k\quad(a\ne0)`],['对称轴',tex`x=h`]],
    {title:'顶点在区间内',prompt:tex`f(x)=x^2-4x+5,\quad x\in[0,3]`,steps:[step('配方','把平方项整理出来。',tex`f(x)=(x-2)^2+1`),step('检查顶点','2 在区间内。',tex`f_{\min}=f(2)=1`),step('比较两端','开口向上时，最大值在某个端点。',tex`f(0)=5,\ f(3)=2,\ f_{\max}=5`)]},['derivatives-monotonic']);
  question(fun,'functions-min-01','顶点与最小值',tex`f(x)=x^2-2x,\quad x\in[0,2]`,'函数的最小值是多少？',['0','1','2','-1'],3,'顶点横坐标为 1，落在区间内。',[step('配方','写成非负平方加常数。',tex`f(x)=(x-1)^2-1`),step('取到最小值','x=1 时平方项为零。',tex`f_{\min}=-1`)]);
  question(fun,'functions-outside-02','顶点在区间外',tex`f(x)=(x-3)^2+2,\quad x\in[0,1]`,'函数在这个区间的最小值是多少？',['2','6','11','3'],1,'顶点不在区间内，在 [0,1] 上函数递减。',[step('确定变化趋势','x 越靠近 3，平方项越小。',tex`0\le x\le1<3`),step('取右端点','右端点最靠近对称轴。',tex`f(1)=4+2=6`)],'变式');
  question(fun,'functions-max-03','开口向下',tex`f(x)=-x^2+4x+1,\quad x\in[0,3]`,'函数的最大值是多少？',['1','4','5','6'],2,'开口向下，区间内顶点给出最大值。',[step('配方','保留负号。',tex`f(x)=-(x-2)^2+5`),step('判断顶点','2 位于区间内。',tex`f_{\max}=f(2)=5`)],'变式');

  const der = lesson('derivatives-monotonic','derivatives','用导数判断单调性','求导、找临界点，再按导数符号判断单调区间。','导数描述变化方向。在区间上导数为正，函数递增；为负，函数递减。','导数等于零只给出候选点，必须检查左右符号，不能直接断言极值。',
    [['幂函数求导',tex`(x^n)'=nx^{n-1}\quad(n\in\mathbb N^*)`],['单调性',tex`f'(x)>0\Rightarrow f\text{ 在该区间上递增}`]],
    {title:'先求导，再列表',prompt:tex`f(x)=x^3-3x`,steps:[step('求导','常系数不变，幂次减一。',tex`f'(x)=3x^2-3=3(x-1)(x+1)`),step('判断符号','以 -1、1 分段。',tex`f'(x)>0\iff x<-1\ \text{或}\ x>1`),step('写出区间','递增区间分开写。',tex`(-\infty,-1),\ (1,+\infty)`)]},['functions-quadratic']);
  question(der,'derivatives-sign-01','从导数看变化',tex`f(x)=x^3-3x`,'函数在哪个区间上递减？',[tex`(-\infty,-1)`,tex`(1,+\infty)`,tex`(-1,1)`,tex`(-\infty,+\infty)`],2,'导数在 -1 与 1 之间为负。',[step('求导', '令导数小于零。',tex`f'(x)=3(x^2-1)<0`),step('解不等式','得到递减区间。',tex`-1<x<1`)]);
  question(der,'derivatives-tangent-02','切线的斜率',tex`f(x)=x^2,\quad x_0=2`,'曲线在 x=2 处的切线斜率是多少？',['2','4','0','8'],1,'切线斜率等于该点导数。',[step('求导','斜率随横坐标变化。',tex`f'(x)=2x`),step('代入','代入的是横坐标。',tex`k=f'(2)=4`)]);
  question(der,'derivatives-zero-03','驻点不一定是极值',tex`f(x)=x^3`,'关于 x=0，以下哪项正确？',[tex`f'(0)=0,\quad\text{不是极值点}`,tex`\text{是极大值点}`,tex`\text{是极小值点}`,tex`f'(0)=1`],0,'在 0 左右，函数都递增，零导数没有带来极值。',[step('计算导数', '只有 x=0 时导数为零。',tex`f'(x)=3x^2`),step('检查两侧','左右导数均为正，没有变号。',tex`x\ne0\Rightarrow f'(x)>0`)],'变式');

  const tri = lesson('trigonometry-sine','trigonometry','正弦函数的周期与最值','理解正弦函数的振幅、周期和整体平移。','先看振幅决定上下界，再由自变量的系数决定周期。','纵向平移会改变最大最小值，但不会改变周期。',
    [['周期',tex`y=A\sin(\omega x+\varphi)+b,\quad T=\frac{2\pi}{|\omega|}\ (A\omega\ne0)`],['值域',tex`[b-|A|,b+|A|]`]],
    {title:'分清三个参数',prompt:tex`y=2\sin(2x)+1`,steps:[step('看振幅','正弦本身在 -1 与 1 之间。',tex`-2\le2\sin(2x)\le2`),step('整体上移','上下界都加 1。',tex`-1\le y\le3`),step('看周期','自变量系数为 2。',tex`T=\frac{2\pi}{2}=\pi`)]},['vectors-dot']);
  question(tri,'trigonometry-period-01','读出周期',tex`y=3\sin(2x)`,'最小正周期是多少？',[tex`2\pi`,tex`\pi`,tex`\frac\pi2`,tex`3\pi`],1,'振幅 3 不影响周期。',[step('读系数','ω=2。',tex`\omega=2`),step('代入周期公式','用绝对值。',tex`T=\frac{2\pi}{|2|}=\pi`)]);
  question(tri,'trigonometry-range-02','平移后的最小值',tex`y=2\sin x+1`,'函数的最小值是多少？',['-2','0','1','-1'],3,'先乘 2，再加 1。',[step('正弦下界','sin x 最小为 -1。',tex`\sin x\ge-1`),step('代入','可以在 x=-π/2 处取到。',tex`y_{\min}=2(-1)+1=-1`)]);
  question(tri,'trigonometry-value-03','特殊角',tex`\sin\frac\pi6+\cos\frac\pi3`,'计算式子的值。',['1',tex`\frac12`,tex`\sqrt3`,'0'],0,'两个特殊角函数值都是二分之一。',[step('分别求值','注意角和函数名称。',tex`\sin\frac\pi6=\frac12,\quad\cos\frac\pi3=\frac12`),step('相加','相同分母直接相加。',tex`\frac12+\frac12=1`)],'变式');

  const vec = lesson('vectors-dot','vectors','向量的数量积','用坐标计算数量积，并判断非零向量是否垂直。','数量积的结果是一个数。它同时连接坐标运算和夹角关系。','两个向量垂直的判据用于非零向量；不要把数量积当作向量。',
    [['坐标公式',tex`\mathbf a\cdot\mathbf b=x_1x_2+y_1y_2`],['夹角公式',tex`\mathbf a\cdot\mathbf b=|\mathbf a||\mathbf b|\cos\theta`]],
    {title:'计算与判断',prompt:tex`\mathbf a=(1,2),\quad\mathbf b=(2,-1)`,steps:[step('对应坐标相乘','横坐标乘横坐标，纵坐标乘纵坐标。',tex`\mathbf a\cdot\mathbf b=1\times2+2\times(-1)=0`),step('判断方向','两个向量非零，数量积为零。',tex`\mathbf a\perp\mathbf b`)]},['trigonometry-sine','solid-distance']);
  question(vec,'vectors-dot-01','坐标数量积',tex`\mathbf a=(1,2),\quad\mathbf b=(3,-1)`,'求两向量的数量积。',['5',tex`(3,-2)`,'1','-1'],2,'对应相乘再求和。',[step('代入', '数量积不是坐标对。',tex`\mathbf a\cdot\mathbf b=1\times3+2\times(-1)`),step('计算', '注意负号。',tex`3-2=1`)]);
  question(vec,'vectors-perpendicular-02','垂直条件',tex`\mathbf a=(1,2),\quad\mathbf b=(k,1),\quad\mathbf a\perp\mathbf b`,'求 k。',['2','-2','-1','0'],1,'数量积为零，建立一元一次方程。',[step('列式','两向量都非零。',tex`k+2=0`),step('求解','移项。',tex`k=-2`)],'变式');
  question(vec,'vectors-norm-03','向量的模',tex`\mathbf a=(3,4)`,'向量 a 的模是多少？',['7','25','1','5'],3,'模是长度，平方和后还要开平方。',[step('平方和','使用勾股关系。',tex`|\mathbf a|^2=3^2+4^2=25`),step('取非负平方根','长度非负。',tex`|\mathbf a|=5`)]);

  const seq = lesson('sequences-arithmetic','sequences','等差数列的通项与求和','根据首项和公差求指定项及前 n 项和。','第 n 项比首项多走 n-1 次公差；求和可以把首尾配对。','通项里的次数是 n-1，前 n 项和却有 n 个数。',
    [['通项',tex`a_n=a_1+(n-1)d`],['求和',tex`S_n=\frac{n(a_1+a_n)}2`]],
    {title:'从首项出发',prompt:tex`a_1=2,\quad d=3,\quad n=5`,steps:[step('求第 5 项','从第 1 项到第 5 项走 4 步。',tex`a_5=2+4\times3=14`),step('求前 5 项和','首尾和乘项数后除以 2。',tex`S_5=\frac{5(2+14)}2=40`)]},['functions-quadratic']);
  question(seq,'sequences-term-01','第六项',tex`a_1=2,\quad d=3`,'等差数列的第六项是多少？',['17','20','15','18'],0,'从首项到第六项，共增加五次公差。',[step('套通项','n=6。',tex`a_6=a_1+5d`),step('代入','不要乘 6。',tex`a_6=2+5\times3=17`)]);
  question(seq,'sequences-sum-02','前十项和',tex`a_n=2n-1`,'求前十项的和。',['90','110','100','99'],2,'这是首项 1、公差 2 的等差数列。',[step('求首尾','第十项为 19。',tex`a_1=1,\quad a_{10}=19`),step('求和','共十项。',tex`S_{10}=\frac{10(1+19)}2=100`)]);
  question(seq,'sequences-infer-03','反推公差',tex`a_3=7,\quad a_7=19`,'等差数列的公差是多少？',['2','3','4','6'],1,'相差四个项序，增加四次公差。',[step('作差','首项消去。',tex`a_7-a_3=4d=12`),step('求公差','除以项序之差。',tex`d=3`)],'变式');

  const sol = lesson('solid-distance','solid','空间坐标与距离','用空间直角坐标描述点，并求两点距离。','空间距离就是三个坐标差的平方和开平方。可以分两次使用勾股定理。','先取坐标差；体对角线和面对角线不要混淆。',
    [['两点距离',tex`|AB|=\sqrt{(x_2-x_1)^2+(y_2-y_1)^2+(z_2-z_1)^2}`]],
    {title:'长方体的体对角线',prompt:tex`A=(0,0,0),\quad B=(2,3,6)`,steps:[step('取坐标差','把空间线段分解到三个方向。',tex`\overrightarrow{AB}=(2,3,6)`),step('平方和开根号','空间也使用勾股关系。',tex`|AB|=\sqrt{4+9+36}=7`)]},['vectors-dot','analytic-circle']);
  question(sol,'solid-cube-01','正方体的体对角线',tex`a=2`,'棱长为 2 的正方体，其体对角线长是多少？',[tex`2\sqrt2`,'4',tex`2\sqrt3`,'6'],2,'体对角线沿三个互相垂直的方向各走 2。',[step('选坐标','两个相对顶点。',tex`A=(0,0,0),\quad B=(2,2,2)`),step('计算距离','三个平方相加。',tex`|AB|=\sqrt{2^2+2^2+2^2}=2\sqrt3`)]);
  question(sol,'solid-points-02','空间两点距离',tex`A=(1,0,2),\quad B=(4,4,2)`,'求两点间的距离。',['7','25','4','5'],3,'第三个坐标相同，因此第三个坐标差为 0。',[step('取差','注意先相减。',tex`\overrightarrow{AB}=(3,4,0)`),step('取模','回到平面勾股关系。',tex`|AB|=\sqrt{9+16}=5`)],'变式');
  question(sol,'solid-box-03','长方体对角线',tex`a=1,\quad b=2,\quad c=2`,'三条棱长如上，体对角线长是多少？',['3','5','9',tex`\sqrt5`],0,'把三条互相垂直的棱平方后求和。',[step('平方和','不能直接相加三条棱。',tex`d^2=1+4+4=9`),step('求长度','取正根。',tex`d=3`)]);

  const ana = lesson('analytic-circle','analytic','圆的标准方程','从标准方程读出圆心、半径，并判断点的位置。','圆是一组到定点距离相等的点。标准方程就是距离公式的平方。','圆心坐标与括号中的常数符号相反，右边是半径的平方。',
    [['标准方程',tex`(x-a)^2+(y-b)^2=r^2\quad(r>0)`],['圆心与半径',tex`C=(a,b),\quad r`]],
    {title:'配方读圆心',prompt:tex`x^2+y^2-2x+4y-4=0`,steps:[step('整理','分别对 x、y 配方。',tex`(x-1)^2+(y+2)^2=9`),step('读出参数','看括号内与右边的平方。',tex`C=(1,-2),\quad r=3`)]},['solid-distance','functions-quadratic']);
  question(ana,'analytic-radius-01','读出半径',tex`(x-1)^2+(y+2)^2=9`,'圆的半径是多少？',['9','3','81',tex`\sqrt{10}`],1,'右边的 9 是半径平方。',[step('比较标准式','不要把 r² 当成 r。',tex`r^2=9`),step('取正根','半径必须为正。',tex`r=3`)]);
  question(ana,'analytic-center-02','圆心的符号',tex`(x+2)^2+(y-1)^2=4`,'圆心坐标是什么？',[tex`(2,-1)`,tex`(2,1)`,tex`(-2,1)`,tex`(-2,-1)`],2,'x+2 等于 x-(-2)。',[step('对照标准式','分别读出 a、b。',tex`a=-2,\quad b=1`),step('写坐标','按 x、y 顺序。',tex`C=(-2,1)`)]);
  question(ana,'analytic-point-03','判断点在圆上',tex`x^2+y^2=25`,'下面哪一点在这个圆上？',[tex`(3,4)`,tex`(1,2)`,tex`(5,5)`,tex`(0,4)`],0,'圆上点坐标满足方程。',[step('代入候选点','逐项比较平方和与 25。',tex`3^2+4^2=25`),step('排除其他点','其余三个平方和均不等于 25。',tex`1+4=5,\quad25+25=50,\quad0+16=16`)],'变式');

  const sta = lesson('statistics-mean','statistics','平均数与方差','计算一组数据的平均数和总体形式的方差。','平均数描述中心，方差描述离散程度。每个偏差先平方，再求平均。','这里方差分母为样本数据个数 n；不要与分母 n-1 的无偏估计公式混用。',
    [['平均数',tex`\bar x=\frac1n\sum_{i=1}^n x_i`],['方差',tex`s^2=\frac1n\sum_{i=1}^n(x_i-\bar x)^2`]],
    {title:'从偏差看离散',prompt:tex`2,\ 4,\ 6`,steps:[step('求平均','总和除以数据个数。',tex`\bar x=\frac{2+4+6}3=4`),step('求平方偏差','三个偏差为 -2、0、2。',tex`s^2=\frac{(-2)^2+0^2+2^2}3=\frac83`)]},['probability-basic']);
  question(sta,'statistics-average-01','求平均数',tex`2,\ 4,\ 6,\ 8`,'这组数据的平均数是多少？',['4','6','20','5'],3,'四个数之和为 20。',[step('求和','先算所有数据的总和。',tex`2+4+6+8=20`),step('除以个数','共有 4 个数据。',tex`\bar x=20/4=5`)]);
  question(sta,'statistics-variance-02','求方差',tex`1,\ 3`,'按分母为 n 的公式，这组数据的方差是多少？',['2','1','4','0'],1,'平均数为 2，两个平方偏差都为 1。',[step('求中心','平均数为 2。',tex`\bar x=(1+3)/2=2`),step('平均平方偏差','分母为 2。',tex`s^2=\frac{(1-2)^2+(3-2)^2}2=1`)]);
  question(sta,'statistics-shift-03','平移对方差的影响',tex`s^2=4,\quad y_i=x_i+3`,'每个数据都加 3 后，方差是多少？',['7','16','4','1'],2,'平均数也加 3，每个数据与平均数的差保持不变。',[step('比较偏差','平移量抵消。',tex`y_i-\bar y=(x_i+3)-(\bar x+3)=x_i-\bar x`),step('比较方差','所有平方偏差都不变。',tex`s_y^2=s_x^2=4`)],'变式');

  const pro = lesson('probability-basic','probability','等可能事件的概率','列出等可能结果，再用有利结果数除以总结果数。','先明确一次试验怎样进行，以及每个基本结果是否等可能。','两次投掷有顺序；“一正一反”有正反、反正两种。',
    [['古典概型',tex`P(A)=\frac{|A|}{|\Omega|}`],['对立事件',tex`P(\overline A)=1-P(A)`]],
    {title:'两枚硬币',prompt:tex`\Omega=\{HH,HT,TH,TT\}`,steps:[step('列出结果','两枚均匀硬币独立投掷，四种结果等可能。',tex`|\Omega|=4`),step('找恰好一个正面','HT 与 TH 都算。',tex`P(\text{恰好一正})=\frac24=\frac12`)]},['statistics-mean']);
  question(pro,'probability-die-01','均匀骰子的偶数点',tex`\Omega=\{1,2,3,4,5,6\}`,'掷一枚均匀骰子，点数为偶数的概率是多少？',[tex`\frac12`,tex`\frac13`,tex`\frac16`,tex`\frac23`],0,'2、4、6 共三个有利结果。',[step('计数','六个结果等可能。',tex`|A|=3,\quad|\Omega|=6`),step('作比','有利数除以总数。',tex`P(A)=3/6=1/2`)]);
  question(pro,'probability-coins-02','恰好一个正面',tex`\Omega=\{HH,HT,TH,TT\}`,'两枚均匀硬币独立投掷，恰好一个正面的概率是多少？',[tex`\frac14`,tex`\frac34`,tex`1`,tex`\frac12`],3,'两个有利结果：HT、TH。',[step('选出结果','HH 有两个正面，不符合。',tex`A=\{HT,TH\}`),step('作比','分母为四种等可能结果。',tex`P(A)=2/4=1/2`)]);
  question(pro,'probability-complement-03','至少一个正面',tex`\Omega=\{HH,HT,TH,TT\}`,'两枚均匀硬币独立投掷，至少一个正面的概率是多少？',[tex`\frac12`,tex`\frac34`,tex`\frac14`,tex`1`],1,'用对立事件“两枚都是反面”计算更简洁。',[step('找对立事件','只有 TT 不满足。',tex`P(\text{全反})=1/4`),step('用 1 相减','包含一个或两个正面。',tex`P(\text{至少一正})=1-1/4=3/4`)],'变式');

  const papers = [{id:'foundation-10',title:'十章基础自测',description:'10 道原创单选，检查基础概念。不是高考模拟整卷。',questionIds:lessons.map(l=>l.questionIds[0]),minutes:20,pointsPerQuestion:1,source:'原创自测 · 非高考真题'}];
  const setLesson = {...sets, quiz:questions[0]};
  window.MathAppContent = {chapters, lessons, questions, papers, setLesson, version:'0.11.0'};
})();
